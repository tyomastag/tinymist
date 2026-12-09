begin;
do $$
declare uid uuid:=gen_random_uuid(); s jsonb; e_id text; hit text;
begin
  insert into auth.users(id) values(uid);
  insert into tinymist.tiles(x,y,base) values(10,0,1),(11,0,1);
  insert into tinymist.players(id,name,x,y,items,murder_until,resources)
    values(uid,'Проверка',10,0,'{"scr_ash":1}',clock_timestamp()+interval '10 minutes','{}');
  insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
    values(0,0,11,0,5,1,6,6,'infinity');
  hit:=tinymist.murder_ambush(uid);
  if hit is not null then raise exception 'Timid starter mob unexpectedly ambushed'; end if;
  perform tinymist.encounter_action(uid,'battle_start','{"x":11,"y":0,"id":"mob:0:0"}');
  s:=tinymist.encounter_snapshot(uid); e_id:=s->>'id';
  if s#>>'{opponent,species}' is distinct from '5'
     or s#>>'{opponent,cue}' is distinct from 'lunge'
     or s#>>'{opponent,name}' is distinct from 'Mossling' then
    raise exception 'Missing starter mob identity or opening tell';
  end if;
  perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',1,'move','rock'));
  s:=tinymist.encounter_snapshot(uid);
  if s#>>'{opponent,cue}' is distinct from 'guard' or s#>>'{log,0,theirs}' is distinct from 'rock' then
    raise exception 'Expected lunge followed by visible guard';
  end if;
  perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',2,'move','paper'));
  s:=tinymist.encounter_snapshot(uid);
  if s#>>'{opponent,cue}' is distinct from 'lunge' or s#>>'{log,1,theirs}' is distinct from 'paper' then
    raise exception 'Expected guard followed by visible lunge';
  end if;
  if not exists(select from jsonb_array_elements(tinymist.nearby_mobs(10,0)) m
    where m->>'id'='mob:0:0' and m->>'species'='5' and m->>'level'='1') then
    raise exception 'Missing starter species on the map';
  end if;
  perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',3,'move','scr_ash'));
  s:=tinymist.encounter_snapshot(uid);
  if s#>>'{result,outcome}' is distinct from 'victory' or s#>>'{result,loot,herb}' is distinct from '1'
     or not exists(select from tinymist.players p where p.id=uid and p.resources->>'herb'='1')
     or not exists(select from tinymist.hunts h where (h.region_x,h.region_y)=(0,0) and h.respawn_pending) then
    raise exception 'Starter reward or respawn registration incorrect: % %', (select p.resources from tinymist.players p where p.id=uid), (select to_jsonb(h) from tinymist.hunts h where (h.region_x,h.region_y)=(0,0));
  end if;
end $$;
rollback;
