begin;
do $test$
declare uid uuid:=gen_random_uuid(); p tinymist.players; s jsonb; e tinymist.encounters;
  tx int:=41; ty int:=40; first_seed float8; candidate float8; b text; f int;
begin
 insert into auth.users(id,raw_app_meta_data) values(uid,'{"tinymist_telegram_id":"77551","tinymist_name":"Проверка арки"}');
 perform set_config('request.jwt.claim.sub',uid::text,true);
 perform set_config('request.jwt.claims','{"app_metadata":{"tinymist_telegram_id":"77551"}}',true);
 insert into tinymist.players(id,name,x,y,resources) values(uid,'Проверка',40,40,'{}') returning * into p;
 insert into tinymist.tiles(x,y,base,prop)
   select x,y,2,case when (x,y)=(tx,ty) then 'arch' when (x,y)=(40,41) then 'altar' end
   from generate_series(38,43) x cross join generate_series(38,43) y;
 -- A failed/cooldown harvest can't introduce an encounter. Other objects remain ordinary.
 update tinymist.tiles set cooldown=clock_timestamp()+interval '60 seconds'
   where (x,y) in ((tx,ty),(40,41));
 if tinymist.arch_ambush(p,tx,ty,.20) is not null or tinymist.arch_ambush(p,40,41,0) is not null then
   raise exception 'Ambush roll boundary or prop filter failed';
 end if;
 begin
   perform tinymist.world('harvest',jsonb_build_object('x',tx,'y',ty),p.next_request);
   raise exception 'Expected cooldown rejection';
 exception when raise_exception then
   if sqlerrm<>'This resource is unavailable' then raise; end if;
 end;
 if tinymist.encounter_active(uid) then raise exception 'Rejected harvest created a fight'; end if;
 update tinymist.tiles set cooldown=null where (x,y)=(tx,ty);
 -- One random draw is the normal resource cooldown, the next is the ambush roll.
 for f in 1..100 loop
  candidate:=f*.01;
  perform setseed(candidate);perform random();
  if random()<.20 then first_seed:=candidate;exit;end if;
 end loop;
 if first_seed is null then raise exception 'No deterministic test seed'; end if;
 perform setseed(first_seed);
 s:=tinymist.world('harvest',jsonb_build_object('x',tx,'y',ty),p.next_request);
 select * into e from tinymist.encounters where player_id=uid;
 if e.ambush_region_x is null or s#>>'{battle,opponent,name}' is distinct from 'Shroudwight'
    or s#>>'{battle,status}' is distinct from 'active' or (e.x,e.y)<>(tx,ty) then
    raise exception 'Harvest did not immediately start this mob on the arch: %',s->'battle';
 end if;
 s:=tinymist.world('harvest',jsonb_build_object('x',tx,'y',ty),p.next_request);
 if s#>>'{battle,id}' is distinct from e.id::text then raise exception 'Retry restarted the ambush'; end if;
 if (select resources->>'essence' from tinymist.players where id=uid) is distinct from '2' then raise exception 'Arch loot missing or duplicated'; end if;
 s:=tinymist.world('sync','{}',null);
 if s#>>'{battle,id}' is distinct from e.id::text or s#>>'{battle,status}' is distinct from 'active' then
   raise exception 'Sync did not resume the same ambush';
 end if;
 -- Kill it with Paper against the opening Rock; leave the result visible and release the cell.
 update tinymist.hunts set hp=1 where (region_x,region_y)=(e.ambush_region_x,e.region_y);
 perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e.id,'round',1,'move','paper'));
 perform tinymist.cleanup_arch_ambushes(tx,ty);
 s:=tinymist.encounter_snapshot(uid);
 if s#>>'{result,outcome}' is distinct from 'victory' or s#>>'{result,loot,bone}' is distinct from '1'
    or exists(select from tinymist.hunts where region_x=e.ambush_region_x and x is not null) then
    raise exception 'Combat, loot or position cleanup failed: %',s;
 end if;
 -- Force the other branch at a second arch, then retry with a hit seed.
 -- The accepted request must remember its no-encounter outcome and not roll again.
 select * into p from tinymist.players where id=uid;
 update tinymist.tiles set prop='arch',cooldown=null where (x,y)=(40,41);
 for f in 1..100 loop
  candidate:=-f*.01;
  perform setseed(candidate);perform random();
  if random()>=.20 then exit;end if;
 end loop;
 perform setseed(candidate);
 perform tinymist.world('harvest','{"x":40,"y":41}',p.next_request);
 if tinymist.encounter_active(uid) then raise exception 'Miss started a battle';end if;
 perform setseed(first_seed);
 perform tinymist.world('harvest','{"x":40,"y":41}',p.next_request);
 if tinymist.encounter_active(uid) or
    (select resources->>'essence' from tinymist.players where id=uid) is distinct from '4' then
   raise exception 'Retry of miss rerolled the ambush or duplicated the harvest';
 end if;
end
$test$;
rollback;
