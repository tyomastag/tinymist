-- Kits are recipes, not inventory stacks. Crafting and discovery unpack the
-- same contents into ordinary potions and scrolls the player can use or trade.
alter table tinymist.recipes add column contents jsonb;
insert into tinymist.recipes (id,cost,contents,amount,strength,speed,defense,tier) values
 ('kit_dawn', '{"bloom":1,"herb":2}',  '{"pot_small":2,"scr_sight":1}', 1,0,0,0,0),
 ('kit_ember','{"cinder":1,"wood":2}', '{"scr_ash":2}',                 1,0,0,0,0),
 ('kit_bone', '{"marrow":1,"herb":2}', '{"pot_large":1,"scr_shadow":1}',1,0,0,0,0),
 ('kit_mist', '{"wisp":1,"wood":2}',   '{"scr_return":1,"scr_sight":1}',1,0,0,0,0);

create function tinymist.unpack_kit(items jsonb,contents jsonb) returns jsonb
language plpgsql immutable strict set search_path = '' as $$
declare part record;
begin
 for part in select * from jsonb_each_text(contents) loop
   items:=tinymist.quantity(items,part.key,part.value::int);
 end loop;
 return items;
end $$;
revoke all on function tinymist.unpack_kit(jsonb,jsonb) from public,anon,authenticated;

-- Only the branch that removes a natural layer increments dug. Its existing
-- tile lock and the world receipt protect the random roll from double claims.
do $caches$
declare change record; source text;
begin
 for change in select * from (values
  ('tinymist.manage_item(tinymist.players,text,text)',
   $s$else p.items:=tinymist.quantity(p.items,id,r.amount); end if;$s$,
   $s$elsif r.contents is not null then p.items:=tinymist.unpack_kit(p.items,r.contents);
   else p.items:=tinymist.quantity(p.items,id,r.amount); end if;$s$),
  ('tinymist.terrain_action(tinymist.players,text,integer,integer,text)',
   $s$t.dug:=t.dug+1; p:=tinymist.reward(p,2);$s$,
   $s$if t.dug=0 and t.base>0 and tinymist.hash(tx,ty,883)<0.035 then
         p.items:=tinymist.unpack_kit(p.items,(
           select contents from tinymist.recipes where contents is not null order by random() limit 1
         ));
       end if;
       t.dug:=t.dug+1; p:=tinymist.reward(p,2);$s$)
 ) edits(signature,needle,patch)
 loop
   source:=pg_get_functiondef(change.signature::regprocedure);
   if length(source)-length(replace(source,change.needle,''))<>length(change.needle) then
     raise exception 'Unexpected supply function shape: %',change.signature;
   end if;
   execute replace(source,change.needle,change.patch);
 end loop;
end
$caches$;
