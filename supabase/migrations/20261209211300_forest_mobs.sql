-- Three catalog refreshes keep the same hunt IDs, levels, drops and combat rules.
-- Panda is a new neutral inhabitant, not a conversion of existing hunts.
create function tinymist.panda_habitat(tx int,ty int) returns boolean
language sql immutable strict set search_path = '' as $$
 select tinymist.elevation(tx,ty)>0
   and not tinymist.terrain_protected(tx,ty) and tinymist.approach(tx,ty) is null
   and tinymist.biome(tinymist.elevation(tx,ty),
     tinymist.fbm(tx*0.052::float8+24.3,ty*0.052::float8-15.1,202),
     tinymist.fbm(tx*0.056::float8-11.4,ty*0.056::float8+37.8,303),
     tinymist.fbm(tx*0.062::float8+63.2,ty*0.062::float8+9.7,404)) in (6,8)
$$;
revoke all on function tinymist.panda_habitat(int,int) from public,anon,authenticated;

do $forest$
declare p record; f text;
begin
 if not (select relrowsecurity from pg_class where oid='tinymist.hunts'::regclass) then
   raise exception 'Expected RLS on tinymist.hunts';
 end if;
 for p in select * from (values
  ('tinymist.hunt_species(integer)',
    $s$(1,'Болотный дух','#6be8d4','herb')$s$,
    $s$(1,'Синетень','#6fb9ed','herb')$s$),
  ('tinymist.hunt_species(integer)',
    $s$(2,'Костяной гончий','#e6dec8','bone')$s$,
    $s$(2,'Листвокост','#a7aa65','bone')$s$),
  ('tinymist.hunt_species(integer)',
    $s$(3,'Кристальный голем','#63c5eb','crystal')$s$,
    $s$(3,'Корнеголем','#927349','crystal')$s$),
  ('tinymist.hunt_species(integer)',
    $s$(8,'Камнерог','#a69b83','stone')$s$,
    $s$(8,'Камнерог','#a69b83','stone'),(9,'Бамбуковая панда','#7fb66b','herb')$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous=8 then 8$s$,
    $s$when previous=9 then 9
   when previous=8 then 8$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous between 0 and 4 then previous$s$,
    $s$when previous is null and lvl>=2 and tinymist.hash(rx,ry,633)<.50 and tinymist.panda_habitat(tx,ty) then 9
   when previous between 0 and 4 then previous$s$),
  ('tinymist.respawn_hunts(integer,integer)',
    $s$and (h.species<>8 or (tinymist.mob_level_at(cx,cy)>=5 and tinymist.kamnerog_habitat(cx,cy)))$s$,
    $s$and (h.species<>8 or (tinymist.mob_level_at(cx,cy)>=5 and tinymist.kamnerog_habitat(cx,cy)))
       and (h.species<>9 or (tinymist.mob_level_at(cx,cy)>=2 and tinymist.panda_habitat(cx,cy)))$s$),
  ('tinymist.roam_hunts(integer,integer)',
    $s$and tinymist.mob_can_roam_to(h.x+d.dx,h.y+d.dy,origin_height)$s$,
    $s$and (h.species<>9 or tinymist.panda_habitat(h.x+d.dx,h.y+d.dy))
        and tinymist.mob_can_roam_to(h.x+d.dx,h.y+d.dy,origin_height)$s$),
  ('tinymist.murder_ambush(uuid)',
    $s$h.species not in (5,6,7,8)$s$,
    $s$h.species not in (5,6,7,8,9)$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
   raise exception 'Unexpected mob function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$forest$;

-- Reserve at most three ready habitats in distinct free ordinary regions.
with free as materialized (
 select rx,ry from generate_series(-8,8) rx cross join generate_series(-8,8) ry
 where not exists(select from tinymist.hunts h where (h.region_x,h.region_y)=(rx,ry))
), candidates as (
 select rx,ry,rx*12+dx x,ry*12+dy y from free
 cross join (values(2),(6),(9)) u(dx) cross join (values(2),(6),(9)) v(dy)
), eligible as materialized (
 select c.*,tinymist.mob_level_at(x,y) lvl,(x<0)::int+2*(y<0)::int sector
 from candidates c
 where tinymist.mob_level_at(x,y)>=2 and tinymist.panda_habitat(x,y)
   and tinymist.hunt_spawn_open(x,y)
   and exists(select from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
     where tinymist.mob_level_at(c.x+d.dx,c.y+d.dy)>=2
       and tinymist.panda_habitat(c.x+d.dx,c.y+d.dy)
       and tinymist.hunt_spawn_open(c.x+d.dx,c.y+d.dy))
), ranked as (
 select *,row_number() over(partition by sector order by lvl,abs(x)+abs(y),x,y) rank from eligible
), picks as materialized (
 select * from ranked where rank=1 order by lvl,abs(x)+abs(y),x,y limit 3
)
insert into tinymist.hunts(region_x,region_y,x,y,spawn_x,spawn_y,species,level,hp,max_hp,next_step)
 select rx,ry,x,y,x,y,9,lvl,tinymist.hunt_spawn_hp(9,lvl),tinymist.hunt_spawn_hp(9,lvl),now()+interval '6 seconds'
 from picks where pg_try_advisory_xact_lock(x,y) and tinymist.hunt_spawn_open(x,y)
 on conflict do nothing;
