-- Run on a disposable migrated development database.
begin;
do $$
declare p tinymist.players; a text; dx int; dy int; x_old int; y_old int; x_new int; y_new int; step_no int;
begin
  if not (tinymist.terrain_protected(8,7) and tinymist.terrain_protected(-8,-7)
    and tinymist.terrain_protected(-10,0) and tinymist.terrain_protected(0,9))
    or tinymist.terrain_protected(9,1) or tinymist.terrain_protected(1,8)
    or tinymist.terrain_protected(11,0) or tinymist.safe(8,7) then
    raise exception 'Unexpected terrain protection bounds';
  end if;
  p.x:=8; p.y:=7; p.strength:=4; p.speed:=4; p.defense:=4;
  p.equipped:='{}'; p.resources:='{"earth":1}'; p.items:='{}'; p.discovered:='{}';
  foreach a in array array['dig','build'] loop
    p.x:=case when a='build' then 9 else 8 end;
    begin
      perform tinymist.terrain_action(p,a,8,7,'earth');
      raise exception 'Protected terrain edit was accepted';
    exception when raise_exception then
      if sqlerrm<>'Digging and building are blocked on the approaches to Duskwatch' then raise; end if;
    end;
  end loop;
  p.x:=9; p.y:=7;
  insert into tinymist.tiles select (tinymist.natural_tile(9,7)).* on conflict do nothing;
  update tinymist.tiles set prop=null where (x,y)=(9,7);
  p:=tinymist.terrain_action(p,'dig',9,7,null);
  if not exists(select from tinymist.tiles t where (t.x,t.y)=(9,7) and t.dug=1)
    then raise exception 'Unprotected terrain did not accept dig'; end if;

  -- Simulate a continuous perimeter trench except where protected roads cross it.
  insert into tinymist.tiles(x,y,base,dug)
  select xx,yy,1,3 from generate_series(-9,9) xx cross join generate_series(-8,8) yy
  where (abs(xx)=9 or abs(yy)=8) and not tinymist.gate_road(xx,yy)
  on conflict(x,y) do update set base=1,dug=3,placed='{}',prop=null,built=false;
  for dx,dy in select * from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy) loop
    for step_no in 1..case when dx=0 then 9 else 10 end loop
      x_old:=(step_no-1)*dx; y_old:=(step_no-1)*dy;
      x_new:=step_no*dx; y_new:=step_no*dy;
      if not tinymist.walkable(x_new,y_new,tinymist.height_at(x_old,y_old))
        or not tinymist.walkable(x_old,y_old,tinymist.height_at(x_new,y_new)) then
        raise exception 'Blocked route from (%,%) to (%,%)',x_old,y_old,x_new,y_new;
      end if;
    end loop;
  end loop;
end $$;
rollback;
