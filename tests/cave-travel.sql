-- Run on a migrated test database. Exercise the public RPC with real tickets.
begin;
create function pg_temp.travel(action text, args jsonb default '{}') returns jsonb
language sql as $$
 select public.tm_world(action,args,next_request) from tinymist.players where id=auth.uid()
$$;

create function pg_temp.blocked(action text,args jsonb,reason text) returns void
language plpgsql as $$
begin
 perform pg_temp.travel(action,args);
 raise exception 'Unexpected success: % %',action,args;
exception when raise_exception then if sqlerrm<>reason then raise; end if;
end $$;

-- Clear only the movement clock between scripted single-tile inputs.
create function pg_temp.walk(dx int,dy int) returns jsonb language plpgsql as $$
begin
 update tinymist.players set next_move='-infinity' where id=auth.uid();
 return pg_temp.travel('move',jsonb_build_object('dx',dx,'dy',dy));
end $$;

do $test$
declare
 uid uuid:=gen_random_uuid(); peer uuid:=gen_random_uuid(); ticket uuid; bag_id uuid;
 state jsonb; retry jsonb; args jsonb; action text; p tinymist.players;
begin
 if tinymist.in_bounds(0,1000001) or tinymist.in_bounds(0,4999999) or tinymist.in_bounds(0,7000001)
    or tinymist.in_bounds(-1000001,3000000) or not tinymist.in_bounds(-1000000,2000000)
    then raise exception 'Invalid layer boundary'; end if;
 insert into auth.users(id,raw_app_meta_data)
   values(uid,'{"tinymist_name":"Explorer","tinymist_telegram_id":"895"}'),(peer,'{}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','895'))::text,true);
 -- Avoid incidental surface battles while inspecting the entrance.
 insert into tinymist.players(id,name,x,y,level) values(uid,'Explorer',10,0,50);
 perform pg_temp.blocked('cave_down','{"x":11,"y":0}','Unknown action');
 perform pg_temp.blocked('cave_up','{"x":11,"y":0}','Unknown action');
 perform pg_temp.blocked('cave_mine','{"x":11,"y":0}','There is no vein here');
 perform pg_temp.blocked('cave_escape','{}','You can only climb out of a pit or cave');
 perform pg_temp.blocked('move','{"dx":1,"dy":3000000}','Invalid move');
 perform pg_temp.blocked('dig','{"x":11,"y":0}','Keep the slope clear');
 perform pg_temp.blocked('build','{"x":11,"y":0,"id":"stone"}','Keep the slope clear');

 -- The east road runs down four actual one-block edges and back.
 for i in 1..4 loop
   state:=pg_temp.walk(1,0);
   select * into p from tinymist.players where id=uid;
   if p.x<>10+i or p.y<>(case when i=4 then 3000000 else 0 end)
      or tinymist.height_at(p.x,p.y)<>1-i or tinymist.water(p.x,p.y)
      or not exists(select from tinymist.visits where player_id=uid and (x,y)=(p.x,p.y))
      then raise exception 'Missing east step %',i; end if;
 end loop;
 if not state->'player' @> '{"x":14,"y":3000000,"caveOrigin":{"x":10,"y":0}}'
    or jsonb_array_length(p.steps)<>4 or (p.steps->-1)-0<>'[13,0,14,3000000]'::jsonb
    or tinymist.safe(0,3000000) then raise exception 'Missing trail or anchor'; end if;
 foreach action in array array['build','dig','harvest'] loop
   perform pg_temp.blocked(action,'{"x":14,"y":3000000}','Underground, you can only mine veins');
 end loop;
 perform pg_temp.blocked('cave_mine','{"x":12,"y":3000000}','Move closer to that tile');

 -- The first bare-handed pick, request replay and another player sharing the vein.
 ticket:=(state->>'nextRequest')::uuid;
 args:='{"x":13,"y":3000000,"id":"heart","amount":999}';
 state:=public.tm_world('cave_mine',args,ticket);
 retry:=public.tm_world('cave_mine',args,ticket);
 if not state->'player' @> '{"x":14,"y":3000000,"xp":6,"resources":{"iron":2}}'
    or state#>'{player,resources}' ? 'heart' or not state->'discovered' ? 'iron'
    or not state->'edits' @> '[{"x":13,"y":3000000,"prop":{"type":"cave_vein"}}]'
    or retry->'player' is distinct from state->'player'
    or not exists(select from tinymist.tiles where (x,y)=(13,3000000)
      and cooldown between clock_timestamp()+interval '175 seconds' and clock_timestamp()+interval '180 seconds')
    then raise exception 'Mining state or receipt mismatch'; end if;
 insert into tinymist.players(id,name,x,y,level) values(peer,'Miner',13,3000000,50) returning * into p;
 begin
   perform tinymist.cave_action(p,'cave_mine',13,3000000);
   raise exception 'A second player took the same ore';
 exception when raise_exception then if sqlerrm<>'This vein is depleted' then raise; end if; end;
 update tinymist.tiles set cooldown=now()-interval '1 second' where (x,y)=(13,3000000);
 p:=tinymist.cave_action(p,'cave_mine',13,3000000);
 if p.resources->>'iron' is distinct from '2' then raise exception 'Vein failed to replenish'; end if;

 perform pg_temp.travel('poke',jsonb_build_object('id',peer));
 if not exists(select from tinymist.visits where player_id=peer and (x,y)=(12,3000000))
    then raise exception 'Cave nudge failed to record a visit'; end if;
 state:=pg_temp.walk(-1,0);
 if not state->'player' @> '{"x":13,"y":0,"caveOrigin":null}'
    or not state->'previewPlayers' @> '[{"x":12,"y":3000000}]' or state->'players'<>'[]'::jsonb
    then raise exception 'Failed to walk out or inspect a lower floor'; end if;
 perform pg_temp.blocked('attack',jsonb_build_object('id',peer),'Move next to the player');
 for i in 1..3 loop state:=pg_temp.walk(-1,0); end loop;
 if not state->'player' @> '{"x":10,"y":0}' then raise exception 'Lost upper road'; end if;

 -- A legacy trench covers the last eastbound step in the shared world.
 insert into tinymist.tiles(x,y,base,dug) values(13,0,1,2);
 perform pg_temp.walk(1,0);
 perform pg_temp.walk(1,0);
 perform pg_temp.walk(0,-1);
 state:=pg_temp.walk(0,-1);
 if not state->'player' @> '{"x":12,"y":2999998,"caveOrigin":{"x":10,"y":0}}'
    or tinymist.height_at(13,0)<>-1 then raise exception 'Trench bypass failed'; end if;
 perform pg_temp.walk(0,1);
 state:=pg_temp.walk(0,1);
 if not state->'player' @> '{"x":12,"y":0,"caveOrigin":null}' then raise exception 'Missing fork'; end if;

 -- Dig the actual ground underfoot until the side of a tunnel is exposed.
 update tinymist.players set x=-1,y=8,equipped='{"tool":"pick_stone"}',owned='{pick_stone}' where id=uid;
 for i in 1..3 loop perform pg_temp.travel('dig','{"x":-1,"y":8}'); end loop;
 if tinymist.surface_cut(-1,8) then raise exception 'Cut opened too soon'; end if;
 perform pg_temp.travel('dig','{"x":-1,"y":8}');
 if not tinymist.surface_cut(-1,8) then raise exception 'Cut not exposed'; end if;
 perform pg_temp.walk(1,0);
 state:=public.tm_world('join');
 if not state->'player' @> '{"x":0,"y":3000008,"caveOrigin":{"x":-1,"y":8,"cut":true}}'
    or not state->'edits' @> '[{"x":-1,"y":8,"terrain":{"dug":4}}]'
    or not state->'edits' @> '[{"x":13,"y":3000000,"elev":-3,"prop":{"type":"cave_vein"}}]'
    then raise exception 'Exit, anchor or vein missing after reconnect'; end if;
 state:=pg_temp.walk(-1,0);
 if not state->'player' @> '{"x":-1,"y":8,"caveOrigin":null}' then raise exception 'Cut did not lead back'; end if;
 perform pg_temp.travel('dig','{"x":-1,"y":8}');
 state:=pg_temp.walk(1,0);
 if not state->'player' @> '{"x":0,"y":3000008}' then raise exception 'Level tunnel failed'; end if;
 update tinymist.tiles set placed='{earth}' where (x,y)=(-1,8);
 if tinymist.surface_cut(-1,8) then raise exception 'Filled cut stayed open'; end if;
 state:=pg_temp.travel('cave_escape','{"x":4242,"y":4242}');
 select * into p from tinymist.players where id=uid;
 if greatest(abs(p.x+1),abs(p.y-8))<>1 or tinymist.water(p.x,p.y)
    or tinymist.height_at(p.x,p.y)<=0 or p.cave_origin is not null then raise exception 'Unsafe cut landing'; end if;
 insert into tinymist.tiles(x,y,base,dug) values(12,-13,1,3),(0,0,1,3),(9,0,1,3),(9,7,2,5);
 if not tinymist.water(12,-13) or tinymist.surface_cut(12,-13) or tinymist.surface_cut(0,0)
    or tinymist.surface_cut(9,0) or not tinymist.surface_cut(9,7)
    then raise exception 'Flooded, protected or blocked cut accepted'; end if;
 delete from tinymist.tiles where (x,y)=(0,0);

 -- Rock at (9,6) blocks walking, mining and climbing across the corner.
 update tinymist.players set x=10,y=3000006,next_move='-infinity' where id=uid;
 perform pg_temp.blocked('move','{"dx":-1,"dy":0}','The path is blocked');
 perform pg_temp.blocked('move','{"dx":-1,"dy":1}','The path is blocked');
 perform pg_temp.blocked('cave_mine','{"x":9,"y":3000007}','The path is blocked');
 update tinymist.players set x=9,y=3000007 where id=peer;
 perform pg_temp.blocked('attack',jsonb_build_object('id',peer),'Something blocks the way');

 -- Walk to each consecutive block right through the second stratum.
 update tinymist.players set x=11,y=3000012,cave_origin='{"x":10,"y":0}' where id=uid;
 for i in 1..3 loop
   state:=pg_temp.walk(1,0);
   select * into p from tinymist.players where id=uid;
   if p.x<>11+i or tinymist.height_at(p.x,p.y)<>-3-i then raise exception 'Missing deep step %',i; end if;
 end loop;
 if not state->'player' @> '{"x":14,"y":6000012,"caveOrigin":{"x":10,"y":0}}'
    then raise exception 'Incorrect second floor'; end if;
 state:=pg_temp.travel('cave_mine','{"x":14,"y":6000011}');
 if state#>>'{player,resources,obsidian}' is distinct from '4' then raise exception 'Wrong deep vein yield'; end if;
 state:=pg_temp.walk(-1,0);
 if not state->'player' @> '{"x":13,"y":3000012,"caveOrigin":{"x":10,"y":0}}' then raise exception 'Lost anchor on slope'; end if;
 update tinymist.players set next_move='-infinity' where id=uid;
 perform pg_temp.blocked('move','{"dx":0,"dy":1}','The path is blocked');
 perform pg_temp.walk(1,0);
 insert into tinymist.tiles(x,y,base,built,prop) values(10,0,1,true,'barrier');
 state:=pg_temp.travel('cave_escape');
 if not state->'player' @> '{"x":0,"y":0,"caveOrigin":null}' then raise exception 'Rope landed in a barrier'; end if;

 -- Death and a return scroll preserve underground bag recovery, but cannot
 -- restore a stale rope anchor. A surface digger can also climb out unaided.
 update tinymist.players set x=12,y=6000012,cave_origin='{"x":11,"y":0}' where id=uid returning * into p;
 p:=tinymist.respawn(p);
 if p.cave_origin is not null then raise exception 'Death retained an anchor'; end if;
 p.items:='{"scr_return":1}';
 perform tinymist.update_player(p);
 select id into strict bag_id from tinymist.bags where owner=uid and (x,y)=(12,6000012);
 -- The owner sees the latest distant drop ahead of older nearby bags.
 -- Other distant bags (even an older one of our own) remain private.
 insert into tinymist.bags(owner,name,x,y,resources,items,owned,created_at) values
   (uid,'Explorer',11,3000000,'{}','{}','{}',now()-interval '2 minutes'),
   (uid,'Explorer',9,0,'{}','{}','{}',now()-interval '1 minute'),
   (peer,'Miner',12,6000012,'{}','{}','{}',now()),
   (peer,'Miner',10,0,'{}','{}','{}',now()-interval '3 minutes');
 state:=public.tm_world('join');
 if jsonb_array_length(state->'lootBags')<>3 or state#>>'{lootBags,0,id}' is distinct from bag_id::text
    or not state->'lootBags' @> '[{"x":9,"y":0},{"x":10,"y":0}]'
    then raise exception 'Compass did not preserve bag visibility'; end if;
 perform pg_temp.blocked('loot',jsonb_build_object('id',bag_id),'Move closer to the bag');
 state:=pg_temp.travel('return');
 if not state->'player' @> '{"x":12,"y":6000012,"caveOrigin":null}' then raise exception 'Scroll missed the bag'; end if;
 state:=pg_temp.travel('loot',jsonb_build_object('id',bag_id));
 if state#>>'{player,resources,obsidian}' is distinct from '4' then raise exception 'Lost underground loot'; end if;
 state:=pg_temp.travel('cave_escape');
 if not state->'player' @> '{"x":0,"y":0,"caveOrigin":null}' then raise exception 'No fallback without an anchor'; end if;
 update tinymist.players set x=-1,y=8 where id=uid;
 state:=pg_temp.travel('cave_escape');
 if state#>>'{player,y}' is null or greatest(abs((state#>>'{player,x}')::int+1),abs((state#>>'{player,y}')::int-8))<>1
    then raise exception 'Surface pit exit failed'; end if;

 -- The south road also has a vertical axis change on its final step.
 update tinymist.players set x=0,y=9 where id=uid;
 for i in 1..4 loop state:=pg_temp.walk(0,1); end loop;
 if not state->'player' @> '{"x":0,"y":3000013,"caveOrigin":{"x":0,"y":9}}' then raise exception 'South descent'; end if;
 state:=pg_temp.walk(0,-1);
 if not state->'player' @> '{"x":0,"y":12,"caveOrigin":null}' then raise exception 'South ascent'; end if;
 state:=pg_temp.travel('cave_escape');
 if not state->'player' @> '{"x":0,"y":9}' then raise exception 'Rope failed on a slope'; end if;

 -- Recreate a staircase, walking onto each successive tread before digging.
 delete from tinymist.tiles where (x,y)=(-1,8);
 update tinymist.players set x=0,y=8,equipped='{"tool":"pick_stone"}',owned='{pick_stone}' where id=uid;
 for i in 1..3 loop
   for j in 1..i+1 loop
     perform pg_temp.travel('dig',jsonb_build_object('x',-i,'y',8));
   end loop;
   state:=pg_temp.walk(-1,0);
   if tinymist.height_at(-i,8)<>1-i or state#>>'{player,y}'<>'8' then raise exception 'Missing tread %',i; end if;
 end loop;
 state:=pg_temp.walk(-1,0);
 if not state->'player' @> '{"x":-4,"y":3000008}' then raise exception 'Missing tunnel'; end if;
 for i in 1..4 loop state:=pg_temp.walk(1,0); end loop;
 if not state->'player' @> '{"x":0,"y":8,"caveOrigin":null}' then raise exception 'Failed stair climb'; end if;
 -- Extending the trench above the tunnel closes the side opening.
 -- At tunnel height the block to the east is solid rock.
 insert into tinymist.tiles(x,y,base,dug) values(-4,8,2,4);
 update tinymist.players set x=-4,y=3000008,next_move='-infinity' where id=uid;
 perform pg_temp.blocked('move','{"dx":1,"dy":0}','The path is blocked');
end
$test$;
rollback;
