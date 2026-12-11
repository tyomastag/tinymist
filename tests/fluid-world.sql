-- Run on a migrated disposable database. Use actual world tickets and
-- observe the same snapshots that a second player would receive.
begin;

create function pg_temp.liquid(action text,args jsonb default '{}') returns jsonb language sql as $$
  select public.tm_world(action,args,next_request) from tinymist.players where id=auth.uid()
$$;
create function pg_temp.deny(action text,args jsonb,reason text) returns void language plpgsql as $$
begin
  perform pg_temp.liquid(action,args);
  raise exception 'Unexpected success: % %',action,args;
exception when raise_exception then if sqlerrm<>reason then raise; end if;
end $$;

do $test$
declare
  uid uuid:=gen_random_uuid(); ticket uuid; state jsonb; other jsonb; p tinymist.players;
begin
  if has_table_privilege('authenticated','tinymist.pours','insert')
     or has_function_privilege('anon','tinymist.reflow(int,int)','execute')
     or has_function_privilege('authenticated','tinymist.fluid_action(tinymist.players,text,int,int,text)','execute')
    then raise exception 'Direct access to liquid actions'; end if;

  insert into auth.users(id,raw_app_meta_data)
    values(uid,'{"tinymist_name":"Miner","tinymist_telegram_id":"897"}');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
    jsonb_build_object('tinymist_telegram_id','897'))::text,true);
  insert into tinymist.players(id,name,x,y,level,resources)
    values(uid,'Miner',2,4,50,'{"wood":1,"iron":2}');
  perform pg_temp.deny('craft','{"id":"lava_bucket"}','Use an empty bucket at a source');
  perform pg_temp.deny('craft','{"id":"water_bucket"}','Use an empty bucket at a source');
  state:=pg_temp.liquid('craft','{"id":"bucket"}');
  if not state->'player' @> '{"items":{"bucket":1},"resources":{}}'
     or (state#>'{player,resources}') ?| array['wood','iron'] then raise exception 'Bucket crafting'; end if;
  perform pg_temp.deny('scoop','{"x":-11,"y":1}','Move closer to that tile');
  state:=pg_temp.liquid('scoop','{"x":2,"y":5}');
  if not state->'player' @> '{"items":{"water_bucket":1}}' or not tinymist.water(2,5)
    then raise exception 'Pond must remain a source'; end if;
  perform pg_temp.deny('pour','{"x":1,"y":4,"id":"water_bucket"}','Choose a clear, dry tile beside you');
  perform pg_temp.deny('scoop','{"x":2,"y":5}','Not enough materials');
  update tinymist.players set x=-12,y=2 where id=uid returning next_request into ticket;
  perform pg_temp.deny('pour','{"x":-12,"y":2,"id":"water_bucket"}','Choose a clear, dry tile beside you');
  perform pg_temp.deny('pour','{"x":-12,"y":1,"id":"bucket"}','Choose a full bucket');
  perform pg_temp.deny('pour','{"x":-12,"y":1,"id":"lava_bucket"}','Not enough materials');
  if tinymist.walkable(-11,1,1) then raise exception 'Walked into natural lava'; end if;
  state:=public.tm_world('pour','{"x":-12,"y":1,"id":"water_bucket"}',ticket);
  other:=public.tm_world('pour','{"x":-12,"y":1,"id":"water_bucket"}',ticket);
  if state->'fluids' is distinct from other->'fluids'
     or not other->'player' @> '{"items":{"bucket":1}}'
     or not state->'fluids' @> '[{"kind":"obsidian","x":-11,"y":1,"poured":false},
          {"kind":"water","x":-12,"y":1,"distance":0,"poured":true},
          {"kind":"water","x":-12,"y":0,"distance":1,"dx":0,"dy":-1}]'
     or not tinymist.walkable(-11,1,1) or tinymist.walkable(-12,1,1)
     or tinymist.water(-10,0) or (select max(distance) from tinymist.currents)<>6
    then raise exception 'Water flow, replay or cooling mismatch'; end if;
  perform pg_temp.deny('dig','{"x":-12,"y":1}','Scoop the source or quarry the cooled rock first');
  perform pg_temp.deny('dig','{"x":-11,"y":1}','Scoop the source or quarry the cooled rock first');
  perform pg_temp.deny('scoop','{"x":-12,"y":2}','Fill your bucket at a water or lava source');
  perform pg_temp.deny('scoop','{"x":-11,"y":1}','Fill your bucket at a water or lava source');
  perform pg_temp.deny('quarry','{"x":-11,"y":1}','You need a stronger tool');
  update tinymist.players set owned='{pick_iron}',equipped='{"tool":"pick_iron"}' where id=uid;
  state:=pg_temp.liquid('quarry','{"x":-11,"y":1}');
  if not state->'player' @> '{"resources":{"obsidian":1}}'
    or not exists(select from tinymist.quarries where (x,y)=(-11,1) and ready_at>now()+interval '40 seconds')
    then raise exception 'Missing quenched obsidian or cooldown'; end if;
  perform pg_temp.deny('quarry','{"x":-11,"y":1}','The rock is still cooling');
  state:=pg_temp.liquid('scoop','{"x":-12,"y":1}');
  if state->'fluids'<>'[]'::jsonb or not tinymist.water(-11,1) then raise exception 'Stale current'; end if;

  -- A solid vent in the Cinderdeep can refill a bucket but not flood a cave.
  update tinymist.players set x=14,y=6000007,items='{"bucket":1}' where id=uid;
  state:=pg_temp.liquid('scoop','{"x":15,"y":6000007}');
  if not state->'player' @> '{"items":{"lava_bucket":1}}' then raise exception 'Deep vent'; end if;
  perform pg_temp.deny('pour','{"x":15,"y":6000007,"id":"lava_bucket"}','Find a lava vent in the Cinderdeep');
  update tinymist.players set x=-12,y=2 where id=uid;
  state:=pg_temp.liquid('pour','{"x":-12,"y":1,"id":"lava_bucket"}');
  if not state->'fluids' @> '[{"x":-12,"y":1,"kind":"lava","poured":true}]'
      or (select max(distance) from tinymist.currents)<>3 then raise exception 'Lava range'; end if;
  -- The lava stream meets water at a distance. Only the terminal cell cools.
  insert into tinymist.pours values(-19,-2,'water');
  perform tinymist.reflow(-19,-2);
  if not tinymist.fluid_view(-12,2) @> '[{"x":-14,"y":0,"kind":"stone","distance":3}]'
    then raise exception 'Stone at stream contact'; end if;

  -- Close water contact cools the poured source itself. Quarrying consumes it.
  delete from tinymist.pours where x=-19;
  insert into tinymist.pours values(-15,0,'water');
  perform tinymist.reflow(-15,0);
  state:=pg_temp.liquid('quarry','{"x":-12,"y":1}');
  if not state->'player' @> '{"resources":{"obsidian":2}}'
    or exists(select from tinymist.pours where kind='lava')
    then raise exception 'Quarry did not consume poured lava'; end if;
  perform pg_temp.deny('quarry','{"x":-12,"y":1}','There is no cooled rock here');

  -- A descending trench carries water, a rise or a placed dam stops it.
  insert into tinymist.tiles(x,y,base,dug) values (12,-13,1,1),(11,-13,1,2),(10,-13,1,1);
  if not tinymist.water(12,-13) or not tinymist.water(11,-13) or tinymist.water(10,-13)
    then raise exception 'Water flowed uphill'; end if;
  update tinymist.tiles set placed='{earth}' where (x,y)=(12,-13);
  if tinymist.water(11,-13) then raise exception 'A placed dam leaked'; end if;
  update tinymist.tiles set placed='{}' where (x,y)=(12,-13);
  if not tinymist.water(11,-13) then raise exception 'A removed dam blocked water'; end if;
end
$test$;
rollback;
