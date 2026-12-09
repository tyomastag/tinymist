-- The map and test accounts are restored on rollback.
begin;
create temporary table tm_patrol_accounts(n int primary key,id uuid default gen_random_uuid());
insert into tm_patrol_accounts(n) values (1),(2);
insert into auth.users(id,raw_app_meta_data)
  select id,jsonb_build_object('tinymist_name','Тест карты '||n,'tinymist_telegram_id',n::text) from tm_patrol_accounts;
insert into tinymist.players(id,name,x,y)
  select id,'Тест карты '||n,999600,999606 from tm_patrol_accounts;
grant select on tm_patrol_accounts to authenticated;

create function pg_temp.patrol_check(ok boolean, why text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Patrol check failed: %',why; end if; end $$;
create function pg_temp.play(n int, act text default 'sync',args jsonb default '{}',ticket uuid default null)
returns jsonb language plpgsql as $$
begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a.id,'app_metadata',
    jsonb_build_object('tinymist_telegram_id',a.n::text))::text,true) from tm_patrol_accounts a where a.n=play.n;
  return public.tm_world(act,args,case when act not in ('join','sync') then coalesce(ticket,(public.tm_world()->>'nextRequest')::uuid) end);
end $$;

-- Work in a remote unused region and give the patrol one initial exit.
insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
  values(83300,83300,999600,999607,1,1,9,9,'infinity');
insert into tinymist.tiles(x,y,base,prop,built) values
  (999600,999606,1,null,false),
  (999601,999606,1,null,false),
  (999600,999607,1,null,false),
  (999601,999607,1,null,false),
  (999600,999608,1,'barrier',true),
  (999599,999607,1,null,false),
  (999601,999608,1,null,false);
set local role authenticated;
do $$
declare s jsonb; replay jsonb; req uuid; arg jsonb:='{"x":999600,"y":999607,"move":"rock"}';
begin
  req:=(pg_temp.play(1)->>'nextRequest')::uuid;
  s:=pg_temp.play(1,'hunt',arg,req);
  replay:=pg_temp.play(1,'hunt',arg,req);
  perform pg_temp.patrol_check(replay->'message'=s->'message' and replay->'player'=s->'player','legacy attack retry is idempotent');
end $$;
reset role;
select pg_temp.patrol_check((select next_step>clock_timestamp()+interval '20 seconds'
  from tinymist.hunts where (region_x,region_y)=(83300,83300)),'legacy attack keeps coordinate stable');
update tinymist.hunts set next_step=clock_timestamp()-interval '1 second' where (region_x,region_y)=(83300,83300);
set local role authenticated;
do $$
declare s jsonb; b jsonb; h jsonb;
begin
  s:=pg_temp.play(1);
  select m into h from jsonb_array_elements(s->'mobs') m where m->>'id'='mob:83300:83300';
  perform pg_temp.patrol_check(h->>'x'='999601' and h->>'y'='999607'
    and h#>'{steps,0,1}'='999600' and h#>'{steps,0,2}'='999607' and h#>'{steps,0,3}'='999601'
    and h#>'{steps,0,4}'='999607','snapshot advances one cardinal step with stable id and trail');
  select m into b from jsonb_array_elements(pg_temp.play(2)->'mobs') m where m->>'id'='mob:83300:83300';
  perform pg_temp.patrol_check(h=b,'two immediate polls agree on the global patrol state');
  s:=pg_temp.play(1,'battle_start','{"x":999600,"y":999607,"id":"mob:83300:83300"}');
  perform pg_temp.patrol_check(s#>>'{battle,opponent,id}'='mob:83300:83300','stable targeting accepts a recent coordinate after a step');
end $$;
reset role;
update tinymist.hunts set next_step=clock_timestamp()-interval '1 second' where (region_x,region_y)=(83300,83300);
set local role authenticated;
do $$
declare s jsonb; h jsonb;
begin
  s:=pg_temp.play(2);
  select m into h from jsonb_array_elements(s->'mobs') m where m->>'id'='mob:83300:83300';
  perform pg_temp.patrol_check(h->>'x'='999601' and h->>'y'='999607','active battle keeps mob in place for every observer');
  s:=pg_temp.play(1);
  perform pg_temp.play(1,'battle_flee',jsonb_build_object('id',s#>>'{battle,id}'));
  s:=pg_temp.play(1);
  perform pg_temp.patrol_check(s#>>'{battle,result,outcome}'='fled','roaming cannot erase the end of battle');
end $$;
reset role;
select pg_temp.patrol_check((select jsonb_array_length(steps)=2 from tinymist.hunts where (region_x,region_y)=(83300,83300)),
  'patrol resumes when battle ends');
update tinymist.players set x=999598,y=999605 where id=(select id from tm_patrol_accounts where n=1);
insert into tinymist.tiles(x,y,base,prop,built) values(999598,999605,1,'pine',false)
  on conflict(x,y) do update set prop='pine',built=false,cooldown=null;
set local role authenticated;
do $$
declare s jsonb;
begin
  s:=pg_temp.play(1,'harvest','{"x":999598,"y":999605}');
  perform pg_temp.patrol_check((s#>>'{player,resources,wood}')::int>2,'harvest under self');
  s:=pg_temp.play(1,'dig','{"x":999598,"y":999605}');
  perform pg_temp.patrol_check(exists(select from jsonb_array_elements(s->'edits') e
    where (e->>'x',e->>'y')=('999598','999605') and e->'prop'='null'),'clear prop under self');
  s:=pg_temp.play(1,'dig','{"x":999598,"y":999605}');
  perform pg_temp.patrol_check(s#>>'{player,resources,earth}'='1','dig material under self');
  begin
    perform pg_temp.play(1,'build','{"x":999598,"y":999605,"id":"earth"}');
    raise exception 'Construction under self was accepted';
  exception when raise_exception then
    if sqlerrm<>'You cannot do that on this tile' then raise; end if;
  end;
end $$;
reset role;
update tinymist.players set x=999598,y=999605 where id=(select id from tm_patrol_accounts where n=2);
set local role authenticated;
do $$
begin
  begin
    perform pg_temp.play(1,'dig','{"x":999598,"y":999605}');
    raise exception 'Mining under another player was accepted';
  exception when raise_exception then
    if sqlerrm<>'This tile is occupied' then raise; end if;
  end;
end $$;
rollback;
