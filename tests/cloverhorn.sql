begin;
do $$
declare uid uuid:=gen_random_uuid(); s jsonb; e_id text; h tinymist.hunts; t timestamptz;
  rx int:=-1; ry int:=1; tx int:=-11; ty int:=21; i int;
  tries text[]:=array['rock','scissors','paper']; cue text[]:=array['headbutt','feint','brace'];
begin
  if not tinymist.cloverhorn_habitat(tx,ty) or tinymist.cloverhorn_habitat(0,0)
     or tinymist.hunt_spawn_species(tx,ty,2,rx,ry)<>6
     or tinymist.hunt_spawn_species(tx,ty,1,rx,ry)<>5
     or tinymist.hunt_spawn_species(0,0,2,rx,ry,6) not between 0 and 4
     or tinymist.hunt_spawn_hp(6,2)<>10 or tinymist.hunt_spawn_hp(6,3)<>13 then
    raise exception 'Field habitat, starter priority or cloverhorn strength regressed';
  end if;
  insert into auth.users(id) values(uid);
  insert into tinymist.players(id,name,x,y,items,murder_until,resources)
    values(uid,'Проверка',tx+1,ty,'{}',clock_timestamp()+interval '10 minutes','{}');
  insert into tinymist.tiles(x,y,base,prop)
    select x,y,1,null from generate_series(-12,-1) x cross join generate_series(12,23) y;
  insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
    values(rx,ry,tx,ty,6,2,10,10,'infinity');
  if tinymist.murder_ambush(uid) is not null then raise exception 'Cloverhorn attacked unprovoked'; end if;
  perform tinymist.encounter_action(uid,'battle_start',jsonb_build_object('x',tx,'y',ty,'id','mob:-1:1'));
  s:=tinymist.encounter_snapshot(uid); e_id:=s->>'id';
  if s#>>'{opponent,species}' is distinct from '6' or s#>>'{opponent,name}' is distinct from 'Клеверорог'
    then raise exception 'Missing field mob identity'; end if;
  for i in 1..3 loop
    if s#>>'{opponent,cue}' is distinct from cue[i] then raise exception 'Wrong cue in round %',i;end if;
    perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',i,'move',tries[i]));
    s:=tinymist.encounter_snapshot(uid);
    if s#>>array['log',(i-1)::text,'theirs'] is distinct from tries[i] then raise exception 'Wrong move in round %',i;end if;
  end loop;
  if s#>>'{opponent,cue}' is distinct from 'headbutt' then raise exception 'Actual exchange did not cycle'; end if;
  if not exists(select from tinymist.hunts q where (q.region_x,q.region_y)=(rx,ry) and q.hp=10)
     or (select p.hp from tinymist.players p where p.id=uid)<>12 then raise exception 'Ties must not damage either side'; end if;
  update tinymist.hunts set hp=1 where (region_x,region_y)=(rx,ry);
  perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',4,'move','paper'));
  s:=tinymist.encounter_snapshot(uid);
  select * into strict h from tinymist.hunts where (region_x,region_y)=(rx,ry);
  t:=h.returns_at;
  if s#>>'{result,outcome}' is distinct from 'victory' or s#>>'{result,loot,herb}' is distinct from '1'
     or not h.respawn_pending or t-now()<>interval '45 seconds' then raise exception 'Bad loot or respawn delay'; end if;
  perform tinymist.respawn_hunts(tx,ty);
  if not (select respawn_pending from tinymist.hunts where (region_x,region_y)=(rx,ry)) then
    raise exception 'Mob appeared during cooldown'; end if;
  update tinymist.hunts set returns_at=clock_timestamp()-interval '1 second',next_step=clock_timestamp()-interval '1 second'
    where (region_x,region_y)=(rx,ry);
  perform tinymist.respawn_hunts(tx,ty);
  select * into strict h from tinymist.hunts where (region_x,region_y)=(rx,ry);
  if h.respawn_pending or (h.x,h.y)=(tx,ty) or h.species<>6 or not tinymist.cloverhorn_habitat(h.x,h.y)
     or h.hp<>tinymist.hunt_spawn_hp(6,h.level) or tinymist.height_at(h.x,h.y)<=0
     or h.steps<>'[]'::jsonb then raise exception 'Expected relocated field mob on valid terrain: %',h; end if;
end $$;
rollback;
