-- A hostile marsh fly uses ordinary creature movement despite its airborne art.
create function tinymist.marsh_fly_habitat(tx int,ty int) returns boolean
language sql immutable strict set search_path = '' as $$
 select tinymist.mob_level_at(tx,ty)>=2 and tinymist.elevation(tx,ty) in (1,2)
   and not tinymist.terrain_protected(tx,ty) and tinymist.approach(tx,ty) is null
   and tinymist.biome(tinymist.elevation(tx,ty),
     tinymist.fbm(tx*0.052::float8+24.3,ty*0.052::float8-15.1,202),
     tinymist.fbm(tx*0.056::float8-11.4,ty*0.056::float8+37.8,303),
     tinymist.fbm(tx*0.062::float8+63.2,ty*0.062::float8+9.7,404)) in (4,10,11)
$$;
revoke all on function tinymist.marsh_fly_habitat(int,int) from public,anon,authenticated;

do $fly$
declare p record; f text;
begin
 if not (select relrowsecurity from pg_class where oid='tinymist.hunts'::regclass) then
   raise exception 'Expected RLS on tinymist.hunts';
 end if;
 for p in select * from (values
  ('tinymist.hunt_species(integer)',
    $s$(11,'Кремнезуб','#aa7356','stone')$s$,
    $s$(11,'Кремнезуб','#aa7356','stone'),(12,'Жаломуха','#91bc56','herb')$s$),
  ('tinymist.hunt_is_hostile(integer)',
    $s$species in (0,2,4,10,11)$s$,
    $s$species in (0,2,4,10,11,12)$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous in (10,11) then previous$s$,
    $s$when previous in (10,11,12) then previous$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous between 0 and 4 then previous$s$,
    $s$when previous is null and lvl>=2 and tinymist.hash(rx,ry,636)<.42 and tinymist.marsh_fly_habitat(tx,ty) then 12
   when previous between 0 and 4 then previous$s$),
  ('tinymist.respawn_hunts(integer,integer)',
    $s$and (h.species not in (10,11) or tinymist.new_hunt_habitat(h.species,cx,cy))$s$,
    $s$and (h.species not in (10,11) or tinymist.new_hunt_habitat(h.species,cx,cy))
       and (h.species<>12 or tinymist.marsh_fly_habitat(cx,cy))$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
   raise exception 'Unexpected mob function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$fly$;

-- Reserve at most two free, walkable regions with alternate habitat cells.
with free as materialized (
 select rx,ry from generate_series(-8,8) rx cross join generate_series(-8,8) ry
 where not exists(select from tinymist.hunts h where (h.region_x,h.region_y)=(rx,ry))
), candidates as (
 select rx,ry,rx*12+d.dx x,ry*12+v.dy y from free
 cross join (values(2),(6),(9)) d(dx) cross join (values(2),(6),(9)) v(dy)
), eligible as materialized (
 select c.*,tinymist.mob_level_at(x,y) lvl,(x<0)::int+2*(y<0)::int sector
 from candidates c
 where tinymist.marsh_fly_habitat(x,y) and tinymist.hunt_spawn_open(x,y)
   and exists(select from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
     where tinymist.marsh_fly_habitat(c.x+d.dx,c.y+d.dy)
       and tinymist.hunt_spawn_open(c.x+d.dx,c.y+d.dy))
), picks as materialized (
 select * from (select distinct on (sector) * from eligible
    order by sector,lvl,abs(x)+abs(y),x,y) q
 order by lvl,abs(x)+abs(y),x,y limit 2
)
insert into tinymist.hunts(region_x,region_y,x,y,spawn_x,spawn_y,species,level,hp,max_hp,next_step)
 select rx,ry,x,y,x,y,12,lvl,tinymist.hunt_spawn_hp(12,lvl),tinymist.hunt_spawn_hp(12,lvl),now()+interval '6 seconds'
 from picks where pg_try_advisory_xact_lock(x,y) and tinymist.hunt_spawn_open(x,y)
 on conflict do nothing;
