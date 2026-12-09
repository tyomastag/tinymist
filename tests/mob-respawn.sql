-- Test against a migrated disposable database. All fixtures roll back.
begin;
do $$
declare uid uuid:=gen_random_uuid(); h tinymist.hunts; mobs jsonb; generation timestamptz;
begin
  if tinymist.mob_level_at(0,0)<>1 or tinymist.mob_level_at(17,-2)<>1
     or not(tinymist.mob_level_at(25,0)<tinymist.mob_level_at(55,0)
         and tinymist.mob_level_at(55,0)<tinymist.mob_level_at(115,0)) then
    raise exception 'Distance progression does not preserve a forgiving starter area';
  end if;
  insert into auth.users(id) values(uid);
  insert into tinymist.players(id,name,x,y,items) values(uid,'Проверка',21,22,'{"scr_ash":1}');
  -- Script a short active fight and leave all tiles dry, flat and predictable.
  insert into tinymist.tiles(x,y,base,prop)
    select x,y,1,null from generate_series(12,24) x cross join generate_series(12,24) y;
  insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
    values (1,1,22,22,0,1,1,9,'infinity');
  perform tinymist.encounter_action(uid,'battle_start','{"x":22,"y":22,"id":"mob:1:1"}');
  perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object(
    'id',(select id from tinymist.encounters where player_id=uid),'round',1,'move','scr_ash'));
  if tinymist.encounter_snapshot(uid)#>>'{result,outcome}' is distinct from 'victory' then
    raise exception 'Relocation cannot erase the timed victory or its reward';
  end if;
  select * into strict h from tinymist.hunts where (region_x,region_y)=(1,1);
  if not h.respawn_pending or (h.x,h.y)<>(22,22) or tinymist.mob_at(22,22) then
    raise exception 'Defeated creature should remain invisible at original coordinates until expiry';
  end if;
  perform tinymist.respawn_hunts(21,22);
  if (select not respawn_pending from tinymist.hunts where (region_x,region_y)=(1,1)) then
    raise exception 'Respawn before cooldown expiry';
  end if;

  -- Leave only one valid neighboring opening, plus one tile occupied by the
  -- active player. Old position and all other tiles are excluded.
  update tinymist.tiles set prop='barrier',built=true
    where x between 12 and 23 and y between 12 and 23
      and (x,y) not in ((22,22),(21,22));
  update tinymist.hunts set returns_at=clock_timestamp()-interval '1 second',next_step=clock_timestamp()-interval '1 second'
    where (region_x,region_y)=(1,1) returning returns_at into generation;
  mobs:=tinymist.nearby_mobs(21,22);
  if exists(select from jsonb_array_elements(mobs) e where e->>'id'='mob:1:1')
    or not (select respawn_pending and next_step>clock_timestamp() from tinymist.hunts where (region_x,region_y)=(1,1)) then
    raise exception 'Fully blocked habitat must stay hidden and back off';
  end if;
  update tinymist.tiles set prop=null,built=false where (x,y)=(22,23);
  update tinymist.hunts set next_step=clock_timestamp()-interval '1 second' where (region_x,region_y)=(1,1);
  mobs:=tinymist.nearby_mobs(21,22);
  select * into strict h from tinymist.hunts where (region_x,region_y)=(1,1);
  if h.respawn_pending or (h.x,h.y)<>(22,23) or (h.spawn_x,h.spawn_y)<>(22,23)
     or h.returns_at<>generation or h.steps<>'[]'::jsonb or h.hp<>h.max_hp
     or not exists(select from jsonb_array_elements(mobs) e where e->>'id'='mob:1:1' and e->>'y'='23') then
    raise exception 'Expected a live creature at a reachable new tile with the same region ID';
  end if;
end $$;
rollback;
