-- Add distinct hostile species without changing any existing hunt row.
create function tinymist.new_hunt_habitat(species int,tx int,ty int) returns boolean
language sql immutable strict set search_path = '' as $$
 select case species
   when 10 then tinymist.mob_level_at(tx,ty)>=3 and tinymist.shelesten_habitat(tx,ty)
   when 11 then tinymist.mob_level_at(tx,ty)>=4 and tinymist.kamnerog_habitat(tx,ty)
   else false end
$$;

create function tinymist.hunt_is_hostile(species int) returns boolean
language sql immutable strict set search_path = '' as $$
 select species in (0,2,4,10,11)
$$;

revoke all on function tinymist.new_hunt_habitat(int,int,int),tinymist.hunt_is_hostile(int)
 from public,anon,authenticated;

do $hunters$
declare p record; f text;
begin
 if not (select relrowsecurity from pg_class where oid='tinymist.hunts'::regclass) then
   raise exception 'Expected RLS on tinymist.hunts';
 end if;
 for p in select * from (values
  ('tinymist.hunt_species(integer)',
    $s$(9,'Бамбуковая панда','#7fb66b','herb')$s$,
    $s$(9,'Бамбуковая панда','#7fb66b','herb'),(10,'Тленыш','#a1b65c','bone'),(11,'Кремнезуб','#aa7356','stone')$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous=9 then 9$s$,
    $s$when previous in (10,11) then previous
   when previous=9 then 9$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous is null and lvl>=3 and tinymist.hash(rx,ry,631)<.35$s$,
    $s$when previous is null and lvl>=3 and tinymist.hash(rx,ry,634)<.27 and tinymist.new_hunt_habitat(10,tx,ty) then 10
   when previous is null and lvl>=3 and tinymist.hash(rx,ry,631)<.35$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous is null and lvl>=2 and tinymist.hash(rx,ry,633)<.50$s$,
    $s$when previous is null and lvl>=4 and tinymist.hash(rx,ry,635)<.30 and tinymist.new_hunt_habitat(11,tx,ty) then 11
   when previous is null and lvl>=2 and tinymist.hash(rx,ry,633)<.50$s$),
  ('tinymist.respawn_hunts(integer,integer)',
    $s$and (h.species<>9 or (tinymist.mob_level_at(cx,cy)>=2 and tinymist.panda_habitat(cx,cy)))$s$,
    $s$and (h.species<>9 or (tinymist.mob_level_at(cx,cy)>=2 and tinymist.panda_habitat(cx,cy)))
       and (h.species not in (10,11) or tinymist.new_hunt_habitat(h.species,cx,cy))$s$),
  ('tinymist.tick_mob_aggro(tinymist.players)',
    $s$q.species in (0,2,4)$s$,
    $s$tinymist.hunt_is_hostile(q.species)$s$),
  ('tinymist.nearby_mobs(integer,integer)',
    $s$'aggro',h.species in (0,2,4)$s$,
    $s$'aggro',tinymist.hunt_is_hostile(h.species)$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
   raise exception 'Unexpected mob function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$hunters$;

-- Reserve at most two of each in four distinct unused ordinary regions.
with free as materialized (
 select rx,ry from generate_series(-8,8) rx cross join generate_series(-8,8) ry
 where not exists(select from tinymist.hunts h where (h.region_x,h.region_y)=(rx,ry))
), candidates as (
 select rx,ry,rx*12+dx x,ry*12+dy y from free
 cross join (values(2),(6),(9)) u(dx) cross join (values(2),(6),(9)) v(dy)
), open_cells as materialized (
 select c.*,tinymist.mob_level_at(x,y) lvl,(x<0)::int+2*(y<0)::int sector
 from candidates c where tinymist.mob_level_at(x,y)>=3 and tinymist.hunt_spawn_open(x,y)
), eligible as materialized (
 select c.*,s.sp from open_cells c cross join (values(10),(11)) s(sp)
 where tinymist.new_hunt_habitat(s.sp,x,y)
   and exists(select from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
     where tinymist.new_hunt_habitat(s.sp,c.x+d.dx,c.y+d.dy)
       and tinymist.hunt_spawn_open(c.x+d.dx,c.y+d.dy))
), ruin as materialized (
 select * from (select distinct on (sector) * from eligible where sp=10
   order by sector,lvl,abs(x)+abs(y),x,y) q
 order by lvl,abs(x)+abs(y),x,y limit 2
), ridge as (
 select * from (select distinct on (sector) e.* from eligible e where sp=11
   and not exists(select from ruin r where (r.rx,r.ry)=(e.rx,e.ry))
   order by sector,lvl,abs(x)+abs(y),x,y) q
 order by lvl,abs(x)+abs(y),x,y limit 2
), picks as (
 select * from ruin union all select * from ridge
)
insert into tinymist.hunts(region_x,region_y,x,y,spawn_x,spawn_y,species,level,hp,max_hp,next_step)
 select rx,ry,x,y,x,y,sp,lvl,tinymist.hunt_spawn_hp(sp,lvl),tinymist.hunt_spawn_hp(sp,lvl),now()+interval '6 seconds'
 from picks where pg_try_advisory_xact_lock(x,y) and tinymist.hunt_spawn_open(x,y)
 on conflict do nothing;
