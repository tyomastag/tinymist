-- Use a disposable migrated world. Exercise the same tickets as a shared client.
begin;
create function pg_temp.mine(action text, args jsonb) returns jsonb language sql as $$
  select public.tm_world(action,args,next_request) from tinymist.players where id=auth.uid()
$$;

do $test$
declare
  uid uuid := gen_random_uuid();
  ticket uuid;
  s jsonb;
  shaft jsonb := '{"x":-1,"y":8}';
begin
  if has_function_privilege('authenticated','tinymist.deposit(int,int,int)','execute')
     or has_function_privilege('anon','tinymist.deposit(int,int,int)','execute') then
    raise exception 'Direct access to the private deposit function';
  end if;
  if tinymist.deposit(1,8,2) <> 'raw_iron' or tinymist.deposit(-1,8,3) <> 'coal'
     or tinymist.deposit(-1000000,999890,8) <> 'raw_iron'
     or tinymist.deposit(90003,-39800,12) <> 'crystal'
     or tinymist.deposit(-3,8,18) <> 'obsidian' then
    raise exception 'Unexpected seed or negative coordinate rounding';
  end if;
  insert into auth.users(id,raw_app_meta_data)
    values(uid,'{"tinymist_name":"Miner","tinymist_telegram_id":"986"}');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
    jsonb_build_object('tinymist_telegram_id','986'))::text,true);
  insert into tinymist.players(id,name,x,y,resources)
    values(uid,'Miner',0,8,'{"wood":6,"stone":2}');

  perform pg_temp.mine('dig',shaft);
  perform pg_temp.mine('dig',shaft);
  begin
    perform pg_temp.mine('dig',shaft);
    raise exception 'Mined coal without a tool';
  exception when raise_exception then
    if sqlerrm <> 'You need a stronger tool' then raise; end if;
  end;
  perform pg_temp.mine('craft','{"id":"pick_stone"}');
  for i in 1..4 loop s:=pg_temp.mine('dig',shaft); end loop;
  if not s#>'{player,resources}' @> '{"raw_iron":2,"coal":2}' then raise exception 'Starter seam'; end if;
  -- Keep the shared block vocabulary compatible with older map renderers.
  begin
    perform pg_temp.mine('build',shaft || '{"id":"raw_iron"}');
    raise exception 'Unrefined ore is not a building block';
  exception when raise_exception then
    if sqlerrm <> 'You cannot place this block here' then raise; end if;
  end;
  perform pg_temp.mine('build',shaft || '{"id":"coal"}');
  s:=pg_temp.mine('dig',shaft);
  if s#>>'{player,resources,coal}' is distinct from '2'
     or not exists(select from tinymist.tiles where x=-1 and y=8 and dug=6 and placed='{}') then
    raise exception 'Placed coal did not refund exactly one block';
  end if;
  ticket:=(s->>'nextRequest')::uuid;
  perform public.tm_world('craft','{"id":"smelt_iron"}',ticket);
  s:=public.tm_world('craft','{"id":"smelt_iron"}',ticket);
  if not s#>'{player,resources}' @> '{"iron":3,"coal":1}'
     or s#>'{player,resources}' ? 'raw_iron' or not s->'discovered' ? 'iron' then
    raise exception 'Smelting must spend materials and discover iron exactly once';
  end if;
  begin
    perform pg_temp.mine('craft','{"id":"smelt_iron"}');
    raise exception 'Smelting worked without ore';
  exception when raise_exception then
    if sqlerrm <> 'Not enough materials' then raise; end if;
  end;
  perform pg_temp.mine('craft','{"id":"pick_iron"}');
  s:=pg_temp.mine('craft','{"id":"charcoal"}');
  if s#>>'{player,equipped,tool}' is distinct from 'pick_iron'
     or s#>>'{player,resources,coal}' is distinct from '1'
     or s#>'{player,resources}' ?| array['wood','iron']
     or s#>'{player,items}' ?| array['smelt_iron','charcoal'] then
    raise exception 'Refined materials must feed existing tool recipes';
  end if;
end
$test$;
rollback;
