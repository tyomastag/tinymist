-- Coordinate-local geometry, shared with block-slopes.js. A cut belongs to
-- the upper band and its first ordinary floor tile is in the band below.
create function tinymist.slope_at(tx integer, ty integer, landing boolean)
returns jsonb language plpgsql immutable strict set search_path = '' as $$
declare
 d integer := tinymist.cave_depth(ty);
 x integer := tx; y integer := ty;
 gx integer; gy integer; cx integer; cy integer; ax integer; ay integer;
 dx integer; dy integer; lx integer; ly integer; u integer; v integer;
 back boolean; clear boolean; sign integer;
 r integer; i integer; first_dir integer; dir integer; fixed boolean; dry boolean;
begin
 if landing then
   if d=0 then return null; end if;
   y := ty-3000000;
   d := d-1;
 end if;
 if d not in (0,1) or tx not between -1000000 and 1000000 or y-3000000*d not between -1000000 and 1000000 then
   return null;
 end if;

 if d=1 then
   -- Keep a walkable ring around the lowest block so existing corridors
   -- still connect even after a chamber gains a way down.
   gx := floor((x+7)::float8/13);
   gy := floor((y-3000000+7)::float8/13);
   fixed := (gx,gy)=(1,1);
   cx := case when fixed then 13 else gx*13-1 end;
   cy := gy*13-1+3000000;
   if abs(x-cx)+abs(y-cy)>1 or abs(cx)>999998 or abs(cy-3000000)>999998 then return null; end if;
   r := floor(tinymist.hash(gx,gy,865)*256);
   if not fixed and not tinymist.cave_stairs(cx,cy) and
      (r>=64 or (abs(cx)<=24 and abs(cy-3000000)<=24) or tinymist.cave_vein(cx,cy) is not null)
      then return null; end if;
   first_dir := case when fixed then 0 else r%4 end;
 else
   -- The northern arm branches off the east road at (12,0).
   if x=12 and y=(case when landing then -2 else -1 end) then
     return jsonb_build_object('x',11,'y',0,'dx',0,'dy',-1,'turn',true,'i',case when landing then 4 else 3 end);
   end if;
   -- One candidate per patch. Both ends stay in the patch after rotation.
   gx := floor((x+2)::float8/6);
   gy := floor((y+2)::float8/6);
   fixed := true;
   if (gx,gy)=(2,0) then cx := 12; cy := 0; first_dir := 0;
   elsif (gx,gy)=(0,2) then cx := 0; cy := 11; first_dir := 1;
   else
     fixed := false;
     r := floor(tinymist.hash(gx,gy,864)*256);
     cx := gx*6+(r&1);
     cy := gy*6+((r>>1)&1);
     if abs(cx)<=16 and abs(cy)<=16 then return null; end if;
     first_dir := (r>>2)%4;
   end if;
   ax := abs(x-cx); ay := abs(y-cy);
   if (ax>0 and ay>0) or (landing and ax+ay<>2) or (not landing and ax+ay>1)
      or abs(cx)>999998 or abs(cy)>999998 then return null; end if;
 end if;

 for k in 0..3 loop
   dir := case when fixed then first_dir else (first_dir+k)%4 end;
   dx := case dir when 0 then 1 when 2 then -1 else 0 end;
   dy := case dir when 1 then 1 when 3 then -1 else 0 end;
   if d=1 then
     if not tinymist.cave_open(cx-2*dx,cy-2*dy) or tinymist.cave_vein(cx-dx,cy-dy) is not null then continue; end if;
   else
     lx := cx+2*dx;
     ly := cy+2*dy+3000000;
     if not tinymist.cave_open(lx,ly) or tinymist.slope_at(lx,ly,false) is not null then continue; end if;
     if not fixed then
       -- All dry biomes outside the village approach have the same 20%
       -- prop roll. Check it before sampling the more expensive elevation.
       if tinymist.hash(cx,cy,909)<0.20 or tinymist.hash(cx-dx,cy-dy,909)<0.20
          or tinymist.hash(cx+dx,cy+dy,909)<0.20
          or tinymist.elevation(cx-2*dx,cy-2*dy)<>1 or tinymist.elevation(lx,ly-3000000)=0
          then continue; end if;
       -- A step backwards now climbs out. Do not remove the only
       -- onward edge of the tunnel or sever a one-block-wide passage.
       back := tinymist.cave_open(lx-dx,ly-dy)
         and tinymist.slope_at(lx-dx,ly-dy,false)->>'i' is distinct from '2';
       clear := not back and tinymist.cave_open(lx+dx,ly+dy)
         and tinymist.slope_at(lx+dx,ly+dy,false)->>'i' is distinct from '2';
       foreach sign in array array[-1,1] loop
         exit when clear;
         u := lx+sign*dy;
         v := ly-sign*dx;
         clear := tinymist.cave_open(u,v) and tinymist.slope_at(u,v,false)->>'i' is distinct from '2'
           and (not back or (tinymist.cave_open(u-dx,v-dy)
             and tinymist.slope_at(u-dx,v-dy,false)->>'i' is distinct from '2'));
       end loop;
       if not clear then continue; end if;
       dry := true;
       for s in -1..1 loop
         u := cx+s*dx; v := cy+s*dy;
         if tinymist.elevation(u,v)=0 or tinymist.elevation(u-dy,v+dx)=0 or tinymist.elevation(u+dy,v-dx)=0 then
           dry := false;
           exit;
         end if;
       end loop;
       if not dry then continue; end if;
     end if;
   end if;
   i := 2+(x-cx)*dx+(y-cy)*dy;
   if x<>cx+(i-2)*dx or y<>cy+(i-2)*dy or landing<>(i=4-d) then return null; end if;
   return jsonb_build_object('x',cx-dx,'y',cy-dy,'dx',dx,'dy',dy,'i',i);
 end loop;
 return null;
end
$$;

create function tinymist.slope(tx integer, ty integer) returns jsonb
language sql immutable strict set search_path = '' as $$
 select tinymist.slope_at(tx,ty,false)
$$;

create function tinymist.slope_landing(tx integer, ty integer) returns boolean
language sql immutable strict set search_path = '' as $$
 select tinymist.slope_at(tx,ty,true) is not null
$$;

revoke all on function tinymist.slope_at(integer,integer,boolean),tinymist.slope(integer,integer),
 tinymist.slope_landing(integer,integer) from public,anon,authenticated;
