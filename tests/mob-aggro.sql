-- Deterministic isolated fixtures, never apply to production.
begin;
do $test$
declare
 uid uuid:='00000000-0000-0000-0000-000000000221';
 p tinymist.players; h tinymist.hunts; a record; msg text; snap jsonb; old_id uuid;
begin
 select * into strict a from tinymist.mob_aggro_profile(8,5,false);
 if (a.radius,a.step_ms)<>(6,900) then raise exception 'strong aggro profile'; end if;
 select * into strict a from tinymist.mob_aggro_profile(4,5,false);
 if (a.radius,a.step_ms)<>(2,2400) then raise exception 'weak aggro profile'; end if;
 select * into strict a from tinymist.mob_aggro_profile(1,5,true);
 if a.radius<>0 then raise exception 'too weak even at contact'; end if;
 select * into strict a from tinymist.mob_aggro_profile(5,5,true);
 if a.radius<>5 then raise exception 'Murder increases detection'; end if;
 insert into auth.users(id,raw_app_meta_data) values(uid,'{"tinymist_name":"Aggro Test","tinymist_telegram_id":"221"}');
 insert into tinymist.players(id,name,x,y,level) values(uid,'Aggro Test',1205,1205,5);
 select q.* into p from tinymist.players q where id=uid;
 insert into tinymist.tiles(x,y,base,prop)
 select x,y,3,null from generate_series(1201,1210) x cross join generate_series(1201,1210) y;
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
 values(100,100,1210,1205,0,8,30,30,clock_timestamp()+interval '3 seconds');
 update tinymist.hunts set next_step=clock_timestamp()+interval '30 seconds' where (region_x,region_y)=(100,100);
 perform tinymist.tick_mob_aggro(p);
 if (select aggro_target from tinymist.hunts where (region_x,region_y)=(100,100)) is not null then
   raise exception 'honor legacy coordinate hold';
 end if;
 update tinymist.hunts set next_step=clock_timestamp()+interval '3 seconds' where (region_x,region_y)=(100,100);
 msg:=tinymist.tick_mob_aggro(p);
 select q.* into h from tinymist.hunts q where (region_x,region_y)=(100,100);
 if h.aggro_target is distinct from uid or h.x<>1210 or msg is not null then raise exception 'warn first from 5 tiles'; end if;
 update tinymist.hunts set next_step='-infinity' where (region_x,region_y)=(100,100);
 update tinymist.tiles set prop='barrier',built=true where (x,y)=(1209,1205);
 msg:=tinymist.tick_mob_aggro(p);
 if (select x from tinymist.hunts where (region_x,region_y)=(100,100))<>1210 then raise exception 'cannot step through barrier'; end if;
 update tinymist.tiles set prop=null,built=false where (x,y)=(1209,1205);
 update tinymist.hunts set next_step='-infinity' where (region_x,region_y)=(100,100);
 msg:=tinymist.tick_mob_aggro(p);
 select q.* into h from tinymist.hunts q where (region_x,region_y)=(100,100);
 if h.x<>1209 or h.y<>1205 or jsonb_array_length(h.steps)<>1 or msg is not null then raise exception 'one real cardinal chase step'; end if;
 if h.next_step-clock_timestamp() not between interval '500 ms' and interval '900 ms' then raise exception 'strong cadence not applied'; end if;
 update tinymist.hunts set x=1206,y=1205,next_step='-infinity' where (region_x,region_y)=(100,100);
 perform set_config('request.jwt.claim.sub',uid::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',jsonb_build_object('tinymist_telegram_id','221'))::text,true);
 snap:=tinymist.world('sync','{}',null);
 if coalesce(snap#>>'{battle,kind}','')<>'pve' or coalesce(snap#>>'{battle,status}','')<>'active'
   or coalesce(snap#>>'{battle,opponent,species}','')<>'0' then raise exception 'auto encounter must be in the actual sync response: %',snap->'battle'; end if;
 if (snap#>>'{player,hp}')::int<>p.hp then raise exception 'no damage before a round'; end if;
 old_id:=(snap#>>'{battle,id}')::uuid;
 snap:=tinymist.world('sync','{}',null);
 if (snap#>>'{battle,id}')::uuid is distinct from old_id then raise exception 'repeat sync created a second battle'; end if;
 snap:=tinymist.world('battle_flee',jsonb_build_object('id',old_id),(snap->>'nextRequest')::uuid);
 if snap#>>'{battle,result,outcome}'<>'fled' then raise exception 'flee outcome missing'; end if;
 msg:=tinymist.tick_mob_aggro(p);
 if msg is not null or tinymist.encounter_active(uid) then raise exception 'immediate repeat after flee'; end if;
 delete from tinymist.encounters where player_id=uid;
 update tinymist.hunts set level=1,aggro_target=null,next_step='-infinity' where (region_x,region_y)=(100,100);
 perform tinymist.tick_mob_aggro(p);
 if (select aggro_target from tinymist.hunts where (region_x,region_y)=(100,100)) is not null then raise exception 'ignores enemy 4 levels below'; end if;
 update tinymist.hunts set level=8,species=8 where (region_x,region_y)=(100,100);
 perform tinymist.tick_mob_aggro(p);
 if (select aggro_target from tinymist.hunts where (region_x,region_y)=(100,100)) is not null then raise exception 'neutral species cannot auto attack'; end if;
end
$test$;
rollback;
