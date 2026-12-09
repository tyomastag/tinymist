-- Optional second reward, rolled once inside the authoritative lethal win.
create function tinymist.hunt_rare_profile(sp int, out id text,out chance int,out item boolean)
returns setof record language sql immutable strict set search_path = '' as $$
 select v.id,v.chance,v.item from (values
 (0,'obsidian',6,false),(1,'crystal',4,false),(2,'iron',5,false),(3,'essence',5,false),
 (4,'crystal',6,false),(5,'pot_small',3,true),(6,'pot_small',4,true),(7,'scr_sight',5,true),
 (8,'iron',5,false),(9,'pot_large',5,true),(10,'scr_shadow',5,true),(11,'obsidian',6,false),
 (12,'essence',5,false)) v(species,id,chance,item) where v.species=sp
$$;

create function tinymist.hunt_rare_reward(sp int,mob_level int,hero_level int,event_hunt boolean,roll double precision)
returns text language sql immutable strict set search_path = '' as $$
 select id from tinymist.hunt_rare_profile(sp) r where not event_hunt and roll>=0
   and roll < (case when hero_level-mob_level>=4 then 1 else r.chance end)/100.0
$$;
revoke all on function tinymist.hunt_rare_profile(int),tinymist.hunt_rare_reward(int,int,int,boolean,double precision)
 from public,anon,authenticated;

do $rare$
declare p record; f text;
begin
 for p in select * from (values
 ('tinymist.hunt(uuid,integer,integer,text)',
  $s$loot_amount int; message text;$s$,
  $s$loot_amount int; rare_find text; message text;$s$),
 ('tinymist.hunt(uuid,integer,integer,text)',
  $s$p:=tinymist.resource(p,species.resource,loot_amount);$s$,
  $s$p:=tinymist.resource(p,species.resource,loot_amount);
        rare_find:=tinymist.hunt_rare_reward(h.species,h.level,p.level,h.region_x>=1000001,random());
        if rare_find is not null then
          if exists(select from tinymist.hunt_rare_profile(h.species) r where r.item) then
            p.items:=tinymist.quantity(p.items,rare_find,1);
          else
            p:=tinymist.resource(p,rare_find,1);
          end if;
        end if;$s$),
 ('tinymist.hunt(uuid,integer,integer,text)',
  $s$message:=format('Победа! %s повержен. +%s ОП. Добыча в сумке: ×%s.',species.name,points,loot_amount);$s$,
  $s$message:=format('Победа! %s повержен. +%s ОП. Добыча в сумке: ×%s.',species.name,points,loot_amount);
        if rare_find is not null then message:=message||' Редкая находка в сумке!'; end if;$s$),
 ('tinymist.encounter_action(uuid,text,jsonb)',
  $s$points int; loot jsonb; out_of_time boolean;$s$,
  $s$points int; loot jsonb; rare_find text; out_of_time boolean;$s$),
 ('tinymist.encounter_action(uuid,text,jsonb)',
  $s$e.result:=jsonb_build_object('outcome','victory','xp',points,'loot',loot,'lootMode','inventory',
         'levelUps',after_move.level-p.level);$s$,
  $s$select r.id into rare_find from tinymist.hunt_rare_profile(h.species) r
       where h.region_x<1000001
         and (case when r.item then coalesce((after_move.items->>r.id)::int,0)-coalesce((p.items->>r.id)::int,0)
                   else coalesce((after_move.resources->>r.id)::int,0)-coalesce((p.resources->>r.id)::int,0) end)=1;
       if rare_find is not null then loot:=loot||jsonb_build_object(rare_find,1); end if;
       e.result:=jsonb_build_object('outcome','victory','xp',points,'loot',loot,'lootMode','inventory',
         'levelUps',after_move.level-p.level);
       if rare_find is not null then e.result:=e.result||jsonb_build_object('rareLoot',rare_find); end if;$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
   raise exception 'Unexpected rare loot function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$rare$;
