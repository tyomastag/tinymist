create or replace function tinymist.hunt_species(i integer, out name text, out color text, out resource text)
language sql immutable strict set search_path = '' as $$
 select s.name,s.color,s.resource from (values
  (0,'Пепельный страж','#d95d5d','coal'),(1,'Болотный дух','#6be8d4','herb'),
  (2,'Костяной гончий','#e6dec8','bone'),(3,'Кристальный голем','#63c5eb','crystal'),
  (4,'Теневой жнец','#c084fc','essence'),(5,'Мшарик','#57435e','herb'),
  (6,'Клеверорог','#eee0bf','herb')
 ) s(id,name,color,resource) where s.id=i
$$;

-- The existing biome roster has no named meadow. Low Mossy Ruins and
-- Blood Heather are its open-ground equivalents. Never use Watch outskirts.
create function tinymist.cloverhorn_habitat(tx int,ty int) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare e int; b int;
begin
 if tinymist.terrain_protected(tx,ty) or tinymist.approach(tx,ty) is not null then return false; end if;
 e:=tinymist.elevation(tx,ty);
 if e not in (1,2) then return false; end if;
 b:=tinymist.biome(e,
   tinymist.fbm(tx*0.052::float8+24.3,ty*0.052::float8-15.1,202),
   tinymist.fbm(tx*0.056::float8-11.4,ty*0.056::float8+37.8,303),
   tinymist.fbm(tx*0.062::float8+63.2,ty*0.062::float8+9.7,404));
 return b=12 or (b=3 and e=1);
end $$;

create function tinymist.hunt_spawn_species(tx int,ty int,lvl int,rx int,ry int,previous int default null)
returns int language sql immutable set search_path = '' as $$
 select case when lvl=1 then 5
   when previous=6 and tinymist.cloverhorn_habitat(tx,ty) then 6
   when tinymist.hash(rx,ry,628)<0.70 and tinymist.cloverhorn_habitat(tx,ty) then 6
   when previous between 0 and 4 then previous
   else floor(tinymist.hash(rx,ry,627)*5)::int end
$$;

create function tinymist.hunt_spawn_hp(species int,lvl int) returns int
language sql immutable strict set search_path = '' as $$
 select case species when 5 then 6 when 6 then 10+(lvl-2)*3 else 6+lvl*3 end
$$;

create function tinymist.hunt_move(species int,previous text default null)
returns text language sql volatile set search_path = '' as $$
 select case species
  when 5 then case previous when 'rock' then 'paper' else 'rock' end
  when 6 then case previous when 'rock' then 'scissors' when 'scissors' then 'paper' else 'rock' end
  else tinymist.random_move() end
$$;

create function tinymist.hunt_cue(species int,move text)
returns text language sql immutable strict set search_path = '' as $$
 select case species
  when 5 then case move when 'rock' then 'lunge' when 'paper' then 'guard' end
  when 6 then case move when 'rock' then 'headbutt' when 'scissors' then 'feint' when 'paper' then 'brace' end
 end
$$;

-- Preserve concurrent gameplay paths; abort atomically if definitions differ.
do $cloverhorn$
declare p record; f text;
begin
 for p in select * from (values
  ('tinymist.populate_hunts(integer,integer)',
   $s$lvl int; spawn_found boolean;$s$,
   $s$lvl int; sp int; spawn_found boolean;$s$),
  ('tinymist.populate_hunts(integer,integer)',
   $s$case when lvl=1 then 5 else floor(tinymist.hash(r.rx,r.ry,627)*5)::int end,lvl,
          case when lvl=1 then 6 else 6+lvl*3 end,case when lvl=1 then 6 else 6+lvl*3 end)$s$,
   $s$sp,lvl,tinymist.hunt_spawn_hp(sp,lvl),tinymist.hunt_spawn_hp(sp,lvl))$s$),
  ('tinymist.populate_hunts(integer,integer)',
   $s$lvl:=tinymist.mob_level_at(sx,sy);$s$,
   $s$lvl:=tinymist.mob_level_at(sx,sy);
      sp:=tinymist.hunt_spawn_species(sx,sy,lvl,r.rx,r.ry);$s$),
  ('tinymist.respawn_hunts(integer,integer)',
   $s$lvl int; stamp timestamptz$s$,
   $s$lvl int; sp int; stamp timestamptz$s$),
  ('tinymist.respawn_hunts(integer,integer)',
   $s$order by case when abs(cx-h.spawn_x)+abs(cy-h.spawn_y)<=5 then 0 else 1 end,random()$s$,
   $s$order by case when h.species=6 and tinymist.mob_level_at(cx,cy)>1
                    and tinymist.cloverhorn_habitat(cx,cy) then 0 else 1 end,
       case when abs(cx-h.spawn_x)+abs(cy-h.spawn_y)<=5 then 0 else 1 end,random()$s$),
  ('tinymist.respawn_hunts(integer,integer)',
   $s$lvl:=tinymist.mob_level_at(cell.cx,cell.cy);$s$,
   $s$lvl:=tinymist.mob_level_at(cell.cx,cell.cy);
     sp:=tinymist.hunt_spawn_species(cell.cx,cell.cy,lvl,h.region_x,h.region_y,h.species);$s$),
  ('tinymist.respawn_hunts(integer,integer)',
   $s$species=case when lvl=1 then 5 when h.species=5 then floor(tinymist.hash(h.region_x,h.region_y,627)*5)::int else h.species end,
       level=lvl,hp=case when lvl=1 then 6 else 6+lvl*3 end,
       max_hp=case when lvl=1 then 6 else 6+lvl*3 end,next_move=null,steps='[]',$s$,
   $s$species=sp,level=lvl,hp=tinymist.hunt_spawn_hp(sp,lvl),
       max_hp=tinymist.hunt_spawn_hp(sp,lvl),next_move=null,steps='[]',$s$),
  ('tinymist.murder_ambush(uuid)',
   $s$h.species<>5$s$, $s$h.species not in (5,6)$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
   $s$case when h.species=5 then 'rock' else (array['rock','paper','scissors'])[1+floor(random()*3)::int] end$s$,
   $s$tinymist.hunt_move(h.species)$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$case when h.species=5 then 'rock' else tinymist.random_move() end$s$,
   $s$tinymist.hunt_move(h.species)$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$case when h.species=5 then case when enemy='rock' then 'paper' else 'rock' end else tinymist.random_move() end$s$,
   $s$tinymist.hunt_move(h.species,enemy)$s$),
  ('tinymist.encounter_snapshot(uuid)',
   $s$'cue',case when h.species=5 and e.result is null then case e.enemy_move when 'rock' then 'lunge' when 'paper' then 'guard' end end$s$,
   $s$'cue',case when e.result is null then tinymist.hunt_cue(h.species,e.enemy_move) end$s$)
 ) z(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
   raise exception 'Unexpected mob function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end $cloverhorn$;

-- Existing field inhabitants are reseeded only if untouched and out of battle.
update tinymist.hunts h set
 species=6,hp=tinymist.hunt_spawn_hp(6,h.level),max_hp=tinymist.hunt_spawn_hp(6,h.level),next_move=null
where h.species between 0 and 4 and h.level>1 and h.x is not null
 and not h.respawn_pending and h.hp=h.max_hp and h.next_move is null
 and h.next_step<=clock_timestamp()+interval '8 seconds'
 and tinymist.height_at(h.x,h.y)>0 and tinymist.cloverhorn_habitat(h.x,h.y)
 and tinymist.hunt_spawn_species(h.spawn_x,h.spawn_y,h.level,h.region_x,h.region_y,h.species)=6
 and not exists(select from tinymist.encounters e
   where (e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
   and e.result is null and e.deadline>statement_timestamp()-interval '2 minutes');

revoke all on function tinymist.cloverhorn_habitat(int,int),
 tinymist.hunt_spawn_species(int,int,int,int,int,int),tinymist.hunt_spawn_hp(int,int),
 tinymist.hunt_move(int,text),tinymist.hunt_cue(int,text) from public,anon,authenticated;
