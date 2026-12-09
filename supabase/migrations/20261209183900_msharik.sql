create or replace function tinymist.hunt_species(i integer, out name text, out color text, out resource text)
language sql immutable strict set search_path = '' as $$
 select s.name,s.color,s.resource from (values
  (0,'Пепельный страж','#d95d5d','coal'),(1,'Болотный дух','#6be8d4','herb'),
  (2,'Костяной гончий','#e6dec8','bone'),(3,'Кристальный голем','#63c5eb','crystal'),
  (4,'Теневой жнец','#c084fc','essence'),(5,'Мшарик','#57435e','herb')
 ) s(id,name,color,resource) where s.id=i
$$;

-- Preserve deployed logic and fail atomically if a dependency changed.
do $msharik$
declare p record; f text;
begin
 for p in select * from (values
  ('tinymist.populate_hunts(integer,integer)',
   $s$floor(tinymist.hash(r.rx,r.ry,627)*5)::int,lvl,6+lvl*3,6+lvl*3)$s$,
   $s$case when lvl=1 then 5 else floor(tinymist.hash(r.rx,r.ry,627)*5)::int end,lvl,
          case when lvl=1 then 6 else 6+lvl*3 end,case when lvl=1 then 6 else 6+lvl*3 end)$s$),
  ('tinymist.respawn_hunts(integer,integer)',
   $s$level=lvl,hp=6+lvl*3,max_hp=6+lvl*3,next_move=null,steps='[]',$s$,
   $s$species=case when lvl=1 then 5 when h.species=5 then floor(tinymist.hash(h.region_x,h.region_y,627)*5)::int else h.species end,
       level=lvl,hp=case when lvl=1 then 6 else 6+lvl*3 end,
       max_hp=case when lvl=1 then 6 else 6+lvl*3 end,next_move=null,steps='[]',$s$),
  ('tinymist.nearby_mobs(integer,integer)',
   $s$'x',h.x,'y',h.y,'name',s.name,$s$,
   $s$'x',h.x,'y',h.y,'species',h.species,'name',s.name,$s$),
  ('tinymist.roam_hunts(integer,integer)',
   $s$set next_step=stamp+interval '3 seconds'$s$,
   $s$set next_step=stamp+case when h.species=5 then interval '4.5 seconds' else interval '3 seconds' end$s$),
  ('tinymist.murder_ambush(uuid)',
   $s$and tinymist.mob_at(h.x,h.y)$s$,
   $s$and h.species<>5 and tinymist.mob_at(h.x,h.y)$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
   $s$enemy_move := coalesce(h.next_move,(array['rock','paper','scissors'])[1+floor(random()*3)::int]);$s$,
   $s$enemy_move := coalesce(h.next_move,case when h.species=5 then 'rock' else (array['rock','paper','scissors'])[1+floor(random()*3)::int] end);$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$values(uid,tx,ty,h.returns_at,tinymist.random_move());$s$,
   $s$values(uid,tx,ty,h.returns_at,case when h.species=5 then 'rock' else tinymist.random_move() end);$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$e.enemy_move:=tinymist.random_move();$s$,
   $s$e.enemy_move:=case when h.species=5 then case when enemy='rock' then 'paper' else 'rock' end else tinymist.random_move() end;$s$),
  ('tinymist.encounter_snapshot(uuid)',
   $s$'color',species.color,'drop',species.resource),$s$,
   $s$'color',species.color,'drop',species.resource,'species',h.species,
     'cue',case when h.species=5 and e.result is null then case e.enemy_move when 'rock' then 'lunge' when 'paper' then 'guard' end end),$s$)
 ) z(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
   raise exception 'Unexpected mob function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end $msharik$;

update tinymist.hunts h set species=5,hp=6,max_hp=6,next_move=null
where h.x is not null and h.level=1 and tinymist.mob_level_at(h.x,h.y)=1
 and not h.respawn_pending and h.hp=h.max_hp and h.next_step<=clock_timestamp()+interval '8 seconds'
 and not exists(select from tinymist.encounters e
   where (e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
   and e.result is null and e.deadline>statement_timestamp()-interval '2 minutes');
