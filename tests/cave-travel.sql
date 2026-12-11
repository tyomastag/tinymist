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

do $test$
declare
 uid uuid:=gen_random_uuid(); peer uuid:=gen_random_uuid(); ticket uuid; bag_id uuid;
 state jsonb; retry jsonb; args jsonb; action text; p tinymist.players;
begin
 if not tinymist.cave_entrance(11,0) or not tinymist.cave_entrance(0,10)
    or not tinymist.cave_entrance(-66,-15) or tinymist.cave_entrance(-79,-70)
    then raise exception 'Natural entrances disagree with the cave floor'; end if;
 if tinymist.in_bounds(0,1000001) or tinymist.in_bounds(0,4999999) or tinymist.in_bounds(0,7000001)
    or tinymist.in_bounds(-1000001,3000000) or not tinymist.in_bounds(-1000000,2000000)
    then raise exception 'Invalid layer boundary'; end if;
 insert into auth.users(id,raw_app_meta_data)
   values(uid,'{"tinymist_name":"Explorer","tinymist_telegram_id":"895"}'),(peer,'{}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','895'))::text,true);
 -- Avoid incidental surface battles while inspecting the entrance.
 insert into tinymist.players(id,name,x,y,level) values(uid,'Explorer',10,0,50);
 perform pg_temp.blocked('cave_down','{"x":11,"y":3000000}','Move closer to that tile');
 perform pg_temp.blocked('cave_down','{"x":10,"y":0}','There is no open shaft here');
 perform pg_temp.blocked('cave_mine','{"x":11,"y":0}','There is no vein here');
 perform pg_temp.blocked('cave_escape','{}','You can only climb out of a pit or cave');
 state:=pg_temp.travel('cave_down','{"x":11,"y":0,"caveOrigin":{"x":2000,"y":0}}');
 if not state->'player' @> '{"x":11,"y":3000000,"caveOrigin":{"x":10,"y":0},"steps":[]}'
    or tinymist.height_at(11,3000000)<>1 or tinymist.safe(0,3000000)
    or not exists(select from tinymist.visits where player_id=uid and (x,y)=(11,3000000))
    then raise exception 'Descent or visit failed'; end if;
 foreach action in array array['build','dig','harvest'] loop
   perform pg_temp.blocked(action,'{"x":11,"y":3000000}','Underground, you can only mine veins');
 end loop;
 perform pg_temp.blocked('cave_down','{"x":11,"y":3000000}','There are no stairs down here');
 perform pg_temp.blocked('cave_mine','{"x":13,"y":3000000}','Move closer to that tile');

 -- The first bare-handed pick, request replay and another player sharing the vein.
 state:=pg_temp.travel('move','{"dx":1,"dy":0}');
 ticket:=(state->>'nextRequest')::uuid;
 args:='{"x":13,"y":3000000,"id":"heart","amount":999}';
 state:=public.tm_world('cave_mine',args,ticket);
 retry:=public.tm_world('cave_mine',args,ticket);
 if not state->'player' @> '{"x":12,"y":3000000,"xp":6,"resources":{"iron":2}}'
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
 update tinymist.players set x=11 where id=peer;
 perform pg_temp.travel('poke',jsonb_build_object('id',peer));
 if not exists(select from tinymist.visits where player_id=peer and (x,y)=(10,3000000))
    then raise exception 'Cave nudge failed to record a visit'; end if;
 state:=pg_temp.travel('cave_up','{"x":11,"y":3000000}');
 if not state->'player' @> '{"x":11,"y":0,"caveOrigin":null,"steps":[]}' then raise exception 'Failed to climb out'; end if;
 perform pg_temp.blocked('attack',jsonb_build_object('id',peer),'Move next to the player');

 -- Dig a new shaft beside the entrance. Four layers are too shallow.
 update tinymist.players set equipped='{"tool":"pick_stone"}',owned='{pick_stone}' where id=uid;
 for i in 1..4 loop perform pg_temp.travel('dig','{"x":12,"y":0}'); end loop;
 perform pg_temp.blocked('cave_down','{"x":12,"y":0}','There is no open shaft here');
 perform pg_temp.travel('dig','{"x":12,"y":0}');
 perform pg_temp.travel('cave_down','{"x":12,"y":0}');
 state:=public.tm_world('join');
 if not state->'player' @> '{"x":12,"y":3000000,"caveOrigin":{"x":11,"y":0}}'
    or not state->'edits' @> '[{"x":12,"y":0,"terrain":{"dug":5}}]'
    or not state->'edits' @> '[{"x":13,"y":3000000,"prop":{"type":"cave_vein"}}]'
    then raise exception 'Lost exit, rope or vein after reconnect'; end if;
 state:=pg_temp.travel('cave_up','{"x":12,"y":3000000}');
 select * into p from tinymist.players where id=uid;
 if greatest(abs(p.x-12),abs(p.y))<>1 or tinymist.water(p.x,p.y)
    or tinymist.height_at(p.x,p.y)<=0 or p.cave_origin is not null then raise exception 'Unsafe shaft landing'; end if;
 perform pg_temp.travel('cave_down','{"x":12,"y":0}');
 update tinymist.tiles set placed='{earth}' where (x,y)=(12,0);
 perform pg_temp.blocked('cave_up','{"x":12,"y":3000000}','No open shaft above. Use your rope.');
 state:=pg_temp.travel('cave_escape','{"x":4242,"y":4242}');
 if not state->'player' @> jsonb_build_object('x',p.x,'y',p.y,'caveOrigin',null) then raise exception 'Rope missed the origin'; end if;
 insert into tinymist.tiles(x,y,base,dug) values(12,-13,1,5),(0,0,1,5),(9,0,1,5),(9,7,2,5);
 if not tinymist.water(12,-13) or tinymist.cave_entrance(12,-13) or tinymist.cave_entrance(0,0)
    or tinymist.cave_entrance(9,0) or not tinymist.cave_entrance(9,7)
    then raise exception 'Flooded, protected or blocked shaft accepted'; end if;
 delete from tinymist.tiles where (x,y)=(0,0);

 -- Rock at (9,6) blocks walking, mining and climbing across the corner.
 update tinymist.players set x=10,y=3000006,next_move='-infinity' where id=uid;
 perform pg_temp.blocked('move','{"dx":-1,"dy":0}','The path is blocked');
 perform pg_temp.blocked('move','{"dx":-1,"dy":1}','The path is blocked');
 perform pg_temp.blocked('cave_mine','{"x":9,"y":3000007}','The path is blocked');
 perform pg_temp.blocked('cave_up','{"x":9,"y":3000007}','The path is blocked');
 update tinymist.players set x=9,y=3000007 where id=peer;
 perform pg_temp.blocked('attack',jsonb_build_object('id',peer),'Something blocks the way');

 -- The lower stairs preserve the first anchor. A tool adds its tier to the
 -- larger yield. Stepping back upstairs retains access to the emergency rope.
 update tinymist.players set x=12,y=3000012,cave_origin='{"x":11,"y":0}' where id=uid;
 state:=pg_temp.travel('cave_down','{"x":12,"y":3000012}');
 if not state->'player' @> '{"x":12,"y":6000012,"caveOrigin":{"x":11,"y":0}}'
    or state->'edits' @> '[{"x":12,"y":0}]' then raise exception 'Incorrect second floor'; end if;
 perform pg_temp.blocked('cave_down','{"x":12,"y":6000012}','There are no stairs down here');
 perform pg_temp.travel('move','{"dx":1,"dy":0}');
 state:=pg_temp.travel('cave_mine','{"x":14,"y":6000011}');
 if state#>>'{player,resources,obsidian}' is distinct from '4' then raise exception 'Wrong deep vein yield'; end if;
 state:=pg_temp.travel('cave_up','{"x":12,"y":6000012}');
 if not state->'player' @> '{"x":12,"y":3000012,"caveOrigin":{"x":11,"y":0}}' then raise exception 'Lost anchor on stairs'; end if;
 perform pg_temp.travel('cave_down','{"x":12,"y":3000012}');
 insert into tinymist.tiles(x,y,base,built,prop) values(11,0,1,true,'barrier');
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
 update tinymist.players set x=12,y=0 where id=uid;
 state:=pg_temp.travel('cave_escape');
 if state#>>'{player,y}' is null or greatest(abs((state#>>'{player,x}')::int-12),abs((state#>>'{player,y}')::int))<>1
    then raise exception 'Surface pit exit failed'; end if;
end
$test$;
rollback;
