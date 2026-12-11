-- Focus belongs to one hunter's timed encounter, never to the shared creature.
alter table tinymist.encounters add column focus smallint not null default 0
 check (focus between 0 and 2);

create function tinymist.opening_focus(equipped jsonb) returns smallint
language sql immutable strict set search_path = '' as $$
 select case when equipped->>'artifact' in ('art_spark','art_echo') then 1 else 0 end::smallint
$$;
revoke all on function tinymist.opening_focus(jsonb) from public,anon,authenticated;

-- Keep the existing turn deadlines, creature patterns and single lethal-hit
-- payout path. Abort the migration if any targeted definition has changed.
do $focus$
declare part record; f text;
begin
 for part in select * from (values
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$insert into tinymist.encounters(player_id,x,y,generation,enemy_move)
     values(uid,tx,ty,h.returns_at,tinymist.hunt_move(h.species));$s$,
   $s$insert into tinymist.encounters(player_id,x,y,generation,enemy_move,focus)
     values(uid,tx,ty,h.returns_at,tinymist.hunt_move(h.species),tinymist.opening_focus(p.equipped));$s$),
  ('tinymist.arch_ambush(tinymist.players,integer,integer,double precision)',
   $s$insert into tinymist.encounters(player_id,x,y,generation,enemy_move,ambush_region_x)
      values(p.id,cell.x,cell.y,statement_timestamp(),'rock',rx);$s$,
   $s$insert into tinymist.encounters(player_id,x,y,generation,enemy_move,ambush_region_x,focus)
      values(p.id,cell.x,cell.y,statement_timestamp(),'rock',rx,tinymist.opening_focus(p.equipped));$s$),
  ('tinymist.encounter_snapshot(uuid)',
   $s$'allowed',jsonb_build_array('rock','scissors','paper','flee')||($s$,
   $s$'focus',e.focus,
   'allowed',jsonb_build_array('rock','scissors','paper','flee')||
     case when e.focus=2 and e.result is null and e.deadline>statement_timestamp() then
       case when p.hp<stats.max_hp then '["burst","mend"]' else '["burst"]' end::jsonb
       else '[]'::jsonb end||($s$),
  -- A poll can resolve the timed-out turn while a flee request is in
  -- flight. Older clients sent only the battle ID for this action.
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$if action='battle_move' and (args->>'round')::int is distinct from e.round then$s$,
   $s$if (action='battle_move' or (action='battle_flee' and args ? 'round'))
     and (args->>'round')::int is distinct from e.round then$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$if chosen is null or chosen not in ($s$,
   $s$if chosen is null or chosen not in ('burst','mend',$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$if chosen in ('pot_small','pot_large') then$s$,
   $s$if chosen in ('burst','mend') then
     if e.focus<2 then raise exception 'You need 2 Focus'; end if;
     e.focus:=0;
   end if;
   if chosen='mend' then
     after_move:=p;
     after_move.hp:=least((tinymist.stats(p)).max_hp,p.hp+6
       +case when p.equipped->>'armor'='arm_briar' then 3 else 0 end
       +case when p.equipped->>'artifact'='art_echo' then 3 else 0 end);
     if after_move.hp<=p.hp then raise exception 'Already at full health'; end if;
     perform tinymist.update_player(after_move);
     message:=format('Mend restored %s HP.',after_move.hp-p.hp);
   elsif chosen in ('pot_small','pot_large') then$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$if chosen<>'scr_shadow' then
       enemy:=e.enemy_move;$s$,
   $s$if chosen not in ('scr_shadow','burst') then
       enemy:=e.enemy_move;
       if chosen=enemy or (chosen,enemy) in (('rock','scissors'),('paper','rock'),('scissors','paper')) then
         e.focus:=least(2,e.focus+1);
       end if;$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$set round=e.round,deadline=$s$,
   $s$set round=e.round,focus=e.focus,deadline=$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
   $s$move not in ('rock','scissors','paper','scr_sight','scr_ash','scr_shadow')$s$,
   $s$move not in ('rock','scissors','paper','scr_sight','scr_ash','scr_shadow','burst')$s$),
  -- The legacy hunt action only runs outside an active encounter. Require
  -- the matching, fully charged turn before the shared damage path can fire.
  ('tinymist.hunt(uuid,integer,integer,text)',
   $s$select * into stats from tinymist.stats(p);$s$,
   $s$if move='burst' and not exists (
    select from tinymist.encounters e where e.player_id=p.id and e.result is null and e.focus=2
      and e.deadline>statement_timestamp()
      and (coalesce(e.ambush_region_x,e.region_x),e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
  ) then raise exception 'Burst requires a charged battle turn'; end if;
  select * into stats from tinymist.stats(p);$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
   $s$elsif move='scr_ash' then$s$,
   $s$elsif move='burst' then
      damage:=greatest(4,round(stats.str*0.75)::int+2)
        +case when p.equipped->>'weapon'='wep_ember' then 3 else 0 end
        +case when p.equipped->>'artifact'='art_echo' then 3 else 0 end;
    elsif move='scr_ash' then$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(part.signature::regprocedure);
  if length(f)-length(replace(f,part.needle,''))<>length(part.needle) then
   raise exception 'Unexpected combat function shape in %: %',part.signature,part.needle;
  end if;
  execute replace(f,part.needle,part.patch);
 end loop;
end
$focus$;
