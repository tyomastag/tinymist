-- Unclaimed spoils stay with the hunter across sessions, separately from
-- materials in the bag. Only the player sees their streak in a snapshot.
alter table tinymist.players add column streak integer not null default 0
  check (streak between 0 and 4);

create function tinymist.hunt_trophy(species integer) returns text
language sql immutable strict set search_path = '' as $$
 select (array['cinder','wisp','marrow','bloom','cinder','bloom','bloom',
               'wisp','marrow','bloom','wisp','cinder','cinder'])[species+1]
$$;

-- The client confirms the tier it saw. It cannot provide a loot table,
-- redeem a different tier, or spend an empty streak.
create function tinymist.claim_spoils(inout p tinymist.players, expected jsonb, out message text)
language plpgsql immutable set search_path = '' as $$
declare part record;
begin
 if p.streak=0 or expected is distinct from to_jsonb(p.streak) then
   raise exception 'Your hunt streak has changed. Check your rewards.';
 end if;
 message:='Claimed';
 for part in select * from (values
    (1,'iron',1),
    (2,'iron',2),(2,'coal',1),
    (3,'crystal',2),(3,'essence',1),
    (4,'heart',1),(4,'crystal',2),(4,'essence',2)
 ) rewards(tier,id,amount) where tier=p.streak loop
   p:=tinymist.resource(p,part.id,part.amount);
   message:=message||format(' · %s ×%s',
     case when part.id='heart' then 'Mistheart' else initcap(part.id) end,part.amount);
 end loop;
 p.streak:=0;
end $$;

revoke all on function tinymist.hunt_trophy(integer),tinymist.claim_spoils(tinymist.players,jsonb)
 from public,anon,authenticated;

-- Reuse the locked, single-use world request and the common lethal hit path
-- for both timed encounters and legacy hunts. Arch summons keep event loot.
do $spoils$
declare change record; source text;
begin
 for change in select * from (values
  ('tinymist.update_player(tinymist.players)',
   $s$resources=p.resources,items=p.items,$s$,
   $s$streak=p.streak,resources=p.resources,items=p.items,$s$),
  ('tinymist.map_snapshot(tinymist.players,boolean,text)',
   $s$'resources',p.resources,'items',p.items,$s$,
   $s$'streak',p.streak,'resources',p.resources,'items',p.items,$s$),
  ('tinymist.respawn(tinymist.players)',
   $s$p.x:=0; p.y:=0;$s$,
   $s$p.streak:=0;
 p.x:=0; p.y:=0;$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
   $s$p:=tinymist.resource(p,species.resource,loot_amount);$s$,
   $s$p:=tinymist.resource(p,species.resource,loot_amount);
        if h.region_x<1000001 then
          p:=tinymist.resource(p,tinymist.hunt_trophy(h.species),1);
          p.streak:=least(4,p.streak+1);
        end if;$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$if rare_find is not null then loot:=loot||jsonb_build_object(rare_find,1); end if;$s$,
   $s$if rare_find is not null then loot:=loot||jsonb_build_object(rare_find,1); end if;
       if h.region_x<1000001 then
         loot:=loot||jsonb_build_object(tinymist.hunt_trophy(h.species),1);
       end if;$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$elsif action='battle_flee' and not out_of_time then$s$,
   $s$elsif action='battle_flee' and not out_of_time then
   update tinymist.players set streak=0 where id=uid;$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$'join','sync','move','craft',$s$,
   $s$'join','sync','move','claim_spoils','craft',$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$elsif p_action='loot' then$s$,
   $s$elsif p_action='claim_spoils' then
   declare claim record;
   begin
     select * into claim from tinymist.claim_spoils(p,p_args->'streak');
     p:=claim.p;
     msg:=claim.message;
   end;
 elsif p_action='loot' then$s$)
 ) edits(signature,needle,patch)
 loop
   source:=pg_get_functiondef(change.signature::regprocedure);
   if length(source)-length(replace(source,change.needle,''))<>length(change.needle) then
     raise exception 'Unexpected hunt function shape: %',change.signature;
   end if;
   execute replace(source,change.needle,change.patch);
 end loop;
end
$spoils$;
