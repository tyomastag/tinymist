create function tinymist.kamnerog_habitat(tx int,ty int) returns boolean
language sql immutable strict set search_path = '' as $$
 select tinymist.elevation(tx,ty)>=3 and not tinymist.terrain_protected(tx,ty)
   and tinymist.approach(tx,ty) is null
$$;
revoke all on function tinymist.kamnerog_habitat(int,int) from public,anon,authenticated;

do $kamn$
declare p record; f text;
begin
 for p in select * from (values
  ('tinymist.hunt_species(integer)',
    $s$(7,'Шелестень','#d7c6a5','bone')$s$,
    $s$(7,'Шелестень','#d7c6a5','bone'),(8,'Камнерог','#a69b83','stone')$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous=7 then 7$s$,
    $s$when previous=8 then 8
   when previous=7 then 7$s$),
  ('tinymist.hunt_spawn_species(integer,integer,integer,integer,integer,integer)',
    $s$when previous between 0 and 4 then previous$s$,
    $s$when previous is null and lvl>=5 and tinymist.hash(rx,ry,632)<.40
        and tinymist.kamnerog_habitat(tx,ty) then 8
   when previous between 0 and 4 then previous$s$),
  ('tinymist.respawn_hunts(integer,integer)',
    $s$and (h.species<>7 or (tinymist.mob_level_at(cx,cy)>=3 and tinymist.shelesten_habitat(cx,cy)))$s$,
    $s$and (h.species<>7 or (tinymist.mob_level_at(cx,cy)>=3 and tinymist.shelesten_habitat(cx,cy)))
       and (h.species<>8 or (tinymist.mob_level_at(cx,cy)>=5 and tinymist.kamnerog_habitat(cx,cy)))$s$),
  ('tinymist.murder_ambush(uuid)',
    $s$h.species not in (5,6,7)$s$,
    $s$h.species not in (5,6,7,8)$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
   raise exception 'Unexpected mob function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$kamn$;

-- Reserve only free ordinary regions, so no established monster is overwritten.
with free as materialized (
 select rx,ry from generate_series(-8,8) rx cross join generate_series(-8,8) ry
 where not exists(select from tinymist.hunts h where (h.region_x,h.region_y)=(rx,ry))
), candidates as (
 select rx,ry,rx*12+dx x,ry*12+dy y from free
 cross join (values(2),(6),(9)) u(dx) cross join (values(2),(6),(9)) v(dy)
), eligible as materialized (
 select rx,ry,x,y,tinymist.mob_level_at(x,y) lvl,(x<0)::int+2*(y<0)::int sector
 from candidates where tinymist.mob_level_at(x,y)>=5 and tinymist.kamnerog_habitat(x,y)
   and tinymist.hunt_spawn_open(x,y)
), ranked as (
 select *,row_number() over(partition by sector order by lvl,abs(x)+abs(y),x,y) rank from eligible
), picks as materialized (
 select * from ranked where rank=1 order by lvl,abs(x)+abs(y),x,y limit 3
)
insert into tinymist.hunts(region_x,region_y,x,y,spawn_x,spawn_y,species,level,hp,max_hp,next_step)
 select rx,ry,x,y,x,y,8,lvl,tinymist.hunt_spawn_hp(8,lvl),tinymist.hunt_spawn_hp(8,lvl),now()+interval '6 seconds'
 from picks where pg_try_advisory_xact_lock(x,y) and tinymist.hunt_spawn_open(x,y)
 on conflict do nothing;
