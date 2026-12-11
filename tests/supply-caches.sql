-- Roll back the inventory, terrain and actors after this scenario.
begin;
do $test$
declare
 uid uuid:=gen_random_uuid(); ticket uuid; state jsonb; retry jsonb;
 kit record; args jsonb; supplies jsonb; cache jsonb:='{"x":1325,"y":1324}';
begin
 insert into auth.users(id,raw_app_meta_data)
   values(uid,'{"tinymist_name":"Forager","tinymist_telegram_id":"873"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','873'))::text,true);
 insert into tinymist.players(id,name,x,y,resources,items)
   values(uid,'Forager',1324,1323,'{}','{}');
 -- Keep generated patrols clear of the test site.
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
   values(110,110,1328,1328,5,1,9,9,'infinity');

 -- Exactly the listed cost, no kit left in the bag, and no duplicate on replay.
 for kit in select * from (values
   ('kit_dawn','{"bloom":1,"herb":2}'::jsonb,'{"pot_small":2,"scr_sight":1}'::jsonb),
   ('kit_ember','{"cinder":1,"wood":2}','{"scr_ash":2}'),
   ('kit_bone','{"marrow":1,"herb":2}','{"pot_large":1,"scr_shadow":1}'),
   ('kit_mist','{"wisp":1,"wood":2}','{"scr_return":1,"scr_sight":1}')
 ) v(id,cost,contents) loop
   update tinymist.players set resources=kit.cost,items='{}' where id=uid returning next_request into ticket;
   args:=jsonb_build_object('id',kit.id);
   state:=public.tm_world('craft',args,ticket);
   retry:=public.tm_world('craft',args,ticket);
   if state#>'{player,items}' is distinct from kit.contents
      or state#>'{player,resources}' is distinct from '{}'::jsonb
      or retry->'player' is distinct from state->'player' then raise exception 'Wrong kit: %',kit.id; end if;
   begin
     perform public.tm_world('craft',args,(state->>'nextRequest')::uuid);
     raise exception 'Crafted a free kit';
   exception when raise_exception then if sqlerrm<>'Not enough materials' then raise; end if; end;
 end loop;

 if tinymist.hash(1325,1324,883)>=0.035 or tinymist.hash(1324,1322,883)>=0.035
    or tinymist.hash(1324,1324,883)<0.035 then raise exception 'Invalid cache test site'; end if;
 insert into tinymist.tiles(x,y,base,prop)
    values(1325,1324,3,'pine'),(1324,1322,0,null),(1324,1324,3,null);
 update tinymist.players set resources='{"earth":1}',items='{}' where id=uid returning next_request into ticket;
 state:=public.tm_world('dig',cache,ticket);
 if state#>>'{player,resources,wood}' is null or state#>'{player,items}' is distinct from '{}'::jsonb
    then raise exception 'Clearing a prop opened a cache'; end if;
 state:=public.tm_world('build',cache||'{"id":"earth"}',(state->>'nextRequest')::uuid);
 state:=public.tm_world('dig',cache,(state->>'nextRequest')::uuid);
 state:=public.tm_world('dig','{"x":1324,"y":1322}',(state->>'nextRequest')::uuid);
 state:=public.tm_world('dig','{"x":1324,"y":1324}',(state->>'nextRequest')::uuid);
 if state#>'{player,items}' is distinct from '{}'::jsonb or state#>>'{player,resources,earth}' is distinct from '2'
    then raise exception 'Placed block, water or ordinary tile opened a cache'; end if;

 ticket:=(state->>'nextRequest')::uuid;
 state:=public.tm_world('dig',cache,ticket);
 supplies:=state#>'{player,items}';
 retry:=public.tm_world('dig',cache,ticket);
 if not exists(select from tinymist.recipes where contents=supplies)
    or state#>>'{player,resources,earth}' is distinct from '3' or retry->'player' is distinct from state->'player'
    then raise exception 'First natural dig must give normal loot and one kit once'; end if;
 state:=public.tm_world('dig',cache,(state->>'nextRequest')::uuid);
 if state#>'{player,items}' is distinct from supplies or (select dug from tinymist.tiles where (x,y)=(1325,1324))<>2
    then raise exception 'Cache repeated or terrain depth mismatch'; end if;
end
$test$;
rollback;
