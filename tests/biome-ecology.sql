-- The corresponding solo fixtures are in biome-ecology.test.mjs.
begin;
do $test$
declare
  uid uuid:=gen_random_uuid(); h tinymist.hunts; cell record;
begin
  if has_function_privilege('authenticated','tinymist.resident(int,float8)','execute')
     or has_function_privilege('anon','tinymist.surface_biome(int,int,int)','execute') then
    raise exception 'Direct access to internal world functions';
  end if;
  for cell in select * from (values
    (-2,5,'pine'), (-1,6,'runestone'), (-2,6,'mushrooms_cyan'),
    (4,-5,'pine'), (6,-3,'pine'), (9,-9,'reeds'), (18,23,'cavemouth'),
    (-25,29,'cavemouth'), (9,-35,'crystals'), (24,-18,null)
  ) as fixtures(x,y,kind) loop
    if (tinymist.natural_tile(cell.x,cell.y)).prop is distinct from cell.kind then
      raise exception 'Wrong resource at %, %',cell.x,cell.y;
    end if;
  end loop;
  if tinymist.slope(24,-18)->>'i' is distinct from '2'
     or tinymist.resident(8,.25)<>3 or tinymist.resident(10,.25)<>1 or tinymist.resident(19,.25)<>0
     or tinymist.resident(16,.8)<>4 or tinymist.resident(22,.25)<>2 then
    raise exception 'Slope or common resident mismatch';
  end if;

  insert into auth.users(id) values(uid);
  insert into tinymist.players(id,name,x,y,resources) values(uid,'Shepherd',44,40,'{"herb":3}');
  insert into tinymist.tiles(x,y,base,prop)
    select x,y,1,case when (x,y)=(42,40) then 'pine' end
    from generate_series(39,44) x cross join generate_series(39,41) y;
  insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
    values(3,3,40,40,5,1,6,6,'-infinity');
  for step in 1..5 loop
    if step=3 then update tinymist.tiles set prop=null where x=42 and y=40; end if;
    update tinymist.hunts set next_step='-infinity' where region_x=3 and region_y=3;
    perform tinymist.roam_hunts(44,40);
    select * into strict h from tinymist.hunts where region_x=3 and region_y=3;
    if h.x<>(array[41,41,42,43,43])[step] or h.y<>40 or h.aggro_target is not null then
      raise exception 'Unexpected grazer step % at %, %',step,h.x,h.y;
    end if;
  end loop;
  if (select resources->>'herb' from tinymist.players where id=uid) is distinct from '3' then
    raise exception 'Luring a grazer consumed herbs';
  end if;
end
$test$;
rollback;
