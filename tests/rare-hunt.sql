begin;
do $check$
begin
 if (select count(*) from generate_series(0,12) sp cross join lateral tinymist.hunt_rare_profile(sp))<>13
   or tinymist.hunt_rare_reward(0,8,8,false,.059) is distinct from 'obsidian'
   or tinymist.hunt_rare_reward(0,8,8,false,.060) is not null
   or tinymist.hunt_rare_reward(9,8,12,false,.009) is distinct from 'pot_large'
   or tinymist.hunt_rare_reward(9,8,12,false,.010) is not null
   or tinymist.hunt_rare_reward(7,8,8,true,0) is not null then
   raise exception 'rare reward profile, chance, or event rule incorrect';
 end if;
end
$check$;
-- Force the boundary without dependence on how many random() calls combat makes.
create or replace function tinymist.hunt_rare_reward(sp int, mob_level int, hero_level int, event_hunt boolean, roll double precision)
returns text language sql immutable strict set search_path = '' as $$
 select id from tinymist.hunt_rare_profile(sp) where not event_hunt
$$;
do $check$
declare uid uuid:=gen_random_uuid(); s jsonb; token uuid; args jsonb; b uuid; p tinymist.players;
begin
 insert into auth.users(id,raw_app_meta_data) values(uid,'{"tinymist_name":"Редкая добыча","tinymist_telegram_id":"582"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','582'))::text,true);
 insert into tinymist.players(id,name,x,y,level,resources,items)
 values(uid,'Редкая добыча',1324,1324,4,'{}','{"pot_large":2}') returning * into p;
 insert into tinymist.tiles(x,y,base,prop)
 select x,y,3,null from generate_series(1323,1329) x cross join generate_series(1323,1329) y;
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step,next_move)
 values(110,110,1325,1324,9,4,1,18,'infinity','rock');
 s:=tinymist.world('battle_start','{"x":1325,"y":1324}',p.next_request);
 b:=(s#>>'{battle,id}')::uuid;
 update tinymist.encounters set enemy_move='rock' where id=b;
 token:=(s->>'nextRequest')::uuid; args:=jsonb_build_object('id',b,'round',1,'move','paper');
 s:=tinymist.world('battle_move',args,token);
 if s#>>'{battle,result,rareLoot}' is distinct from 'pot_large'
   or s#>>'{battle,result,loot,pot_large}' is distinct from '1'
   or s#>>'{battle,result,loot,herb}' is distinct from '2'
   or s#>>'{player,items,pot_large}' is distinct from '3' then
   raise exception 'Rare potion was not credited or shown once';
 end if;
 s:=tinymist.world('battle_move',args,token);
 if s#>>'{player,items,pot_large}' is distinct from '3' then raise exception 'Rare find repeated on retry'; end if;

 update tinymist.players set next_attack='-infinity' where id=uid;
 update tinymist.hunts set hp=1,species=3,next_step='infinity',
   returns_at=clock_timestamp()-interval '1 second',respawn_pending=false,next_move='rock' where (region_x,region_y)=(110,110);
 token:=(s->>'nextRequest')::uuid; args:='{"x":1325,"y":1324,"move":"paper"}';
 s:=tinymist.world('hunt',args,token);
 if s#>>'{player,resources,essence}' is distinct from '1' or coalesce(s->>'message','') not like '%Редкая находка%' then
    raise exception 'Legacy rare material missing';
 end if;
end
$check$;
rollback;
