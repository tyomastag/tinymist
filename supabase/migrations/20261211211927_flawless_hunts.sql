-- Eligibility is per hunter and fixed at the start of a timed fight.
-- Existing encounters and Horned Arch summons keep the ordinary loot rules.
alter table tinymist.encounters add column flawless boolean not null default false;

do $flawless$
declare part record; f text;
begin
 for part in select * from (values
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$insert into tinymist.encounters(player_id,x,y,generation,enemy_move,focus)
     values(uid,tx,ty,h.returns_at,tinymist.hunt_move(h.species),tinymist.opening_focus(p.equipped));$s$,
   $s$insert into tinymist.encounters(player_id,x,y,generation,enemy_move,focus,flawless)
     values(uid,tx,ty,h.returns_at,tinymist.hunt_move(h.species),tinymist.opening_focus(p.equipped),
       h.region_x<1000001 and h.hp=h.max_hp and h.level>=2 and p.level-h.level<4);$s$),
  ('tinymist.encounter_snapshot(uuid)',
   $s$'focus',e.focus,$s$,
   $s$'focus',e.focus,'flawless',e.flawless,$s$),
  -- The journal records HP actually lost, so a ward preserves eligibility
  -- and healing never restores it. A draw or retreat ends the challenge.
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$set round=e.round,focus=e.focus,deadline=$s$,
   $s$set round=e.round,focus=e.focus,
   flawless=e.flawless and taken=0 and (e.result is null or e.result->>'outcome'='victory'),
   deadline=$s$),
  -- Select the guaranteed find instead of rolling. The existing lethal-hit
  -- branch credits it once alongside the trophy, XP and normal materials.
  ('tinymist.hunt(uuid,integer,integer,text)',
   $s$rare_find:=tinymist.hunt_rare_reward(h.species,h.level,p.level,h.region_x>=1000001,random());$s$,
   $s$if exists (
          select from tinymist.encounters e where e.player_id=p.id and e.flawless
            and e.result is null and e.deadline>statement_timestamp()-interval '2 minutes'
            and (e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
        ) then
          select r.id into rare_find from tinymist.hunt_rare_profile(h.species) r;
        else
          rare_find:=tinymist.hunt_rare_reward(h.species,h.level,p.level,h.region_x>=1000001,random());
        end if;$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$if rare_find is not null then e.result:=e.result||jsonb_build_object('rareLoot',rare_find); end if;$s$,
   $s$if rare_find is not null then e.result:=e.result||jsonb_build_object('rareLoot',rare_find); end if;
       if e.flawless then e.result:=e.result||'{"flawless":true}'::jsonb; end if;$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(part.signature::regprocedure);
  if length(f)-length(replace(f,part.needle,''))<>length(part.needle) then
   raise exception 'Unexpected flawless hunt function shape: %',part.signature;
  end if;
  execute replace(f,part.needle,part.patch);
 end loop;
end
$flawless$;
