-- Add a ruin-dwelling mummy in unused hunting regions; do not replace living mobs.
create function tinymist.shelesten_habitat(tx int,ty int) returns boolean
language sql immutable strict set search_path = '' as $$
 select not tinymist.terrain_protected(tx,ty) and tinymist.approach(tx,ty) is null
   and tinymist.biome(tinymist.elevation(tx,ty),
     tinymist.fbm(tx*0.052::float8+24.3,ty*0.052::float8-15.1,202),
     tinymist.fbm(tx*0.056::float8-11.4,ty*0.056::float8+37.8,303),
     tinymist.fbm(tx*0.062::float8+63.2,ty*0.062::float8+9.7,404)) in (3,20,21,23)
$$;
revoke all on function tinymist.shelesten_habitat(int,int) from public,anon,authenticated;

do $shelesten$
declare p record; f text;
begin
 for p in select * from (values
  ('tinymist.hunt_species(integer)',
    $s$(6,'Клеверорог','#eee0bf','herb')$s$,
    $s$(6,'Клеверорог','#eee0bf','herb'),(7,'Шелестень','#d7c6a5','bone')$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous=6 and tinymist.cloverhorn_habitat(tx,ty) then 6$s$,
    $s$when previous=7 then 7
   when previous=6 and tinymist.cloverhorn_habitat(tx,ty) then 6$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous between 0 and 4 then previous$s$,
    $s$when previous is null and lvl>=3 and tinymist.hash(rx,ry,631)<.35
        and tinymist.shelesten_habitat(tx,ty) then 7
   when previous between 0 and 4 then previous$s$),
  ('tinymist.respawn_hunts(integer,integer)',
    $s$where h.x is null or (cx,cy)<>(h.x,h.y)$s$,
    $s$where (h.x is null or (cx,cy)<>(h.x,h.y))
       and (h.species<>7 or (tinymist.mob_level_at(cx,cy)>=3 and tinymist.shelesten_habitat(cx,cy)))$s$),
  ('tinymist.murder_ambush(uuid)',
    $s$h.species not in (5,6)$s$,
    $s$h.species not in (5,6,7)$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
    raise exception 'Unexpected mob function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$shelesten$;

-- A few immediately findable ruin inhabitants, with a bounded search.
with free_regions as materialized (
  select rx,ry from generate_series(-7,7) rx cross join generate_series(-7,7) ry
   where not exists(select from tinymist.hunts h where (h.region_x,h.region_y)=(rx,ry))
), candidates as (
  select rx,ry,rx*12+dx x,ry*12+dy y
   from free_regions cross join (values(2),(6),(9)) u(dx) cross join (values(2),(6),(9)) v(dy)
), suitable as materialized (
  select rx,ry,x,y,tinymist.mob_level_at(x,y) lvl,(x<0)::int+2*(y<0)::int sector
   from candidates where tinymist.mob_level_at(x,y)>=3
    and tinymist.shelesten_habitat(x,y) and tinymist.hunt_spawn_open(x,y)
), ranked as (
  select *,row_number() over(partition by sector order by lvl,abs(x)+abs(y),x,y) rank
    from suitable
), picks as materialized (
  select * from ranked where rank=1 order by lvl,abs(x)+abs(y),x,y limit 3
)
insert into tinymist.hunts(region_x,region_y,x,y,spawn_x,spawn_y,species,level,hp,max_hp,next_step)
  select rx,ry,x,y,x,y,7,lvl,tinymist.hunt_spawn_hp(7,lvl),tinymist.hunt_spawn_hp(7,lvl),now()+interval '6 seconds'
  from picks where pg_try_advisory_xact_lock(x,y) and tinymist.hunt_spawn_open(x,y)
  on conflict do nothing;
