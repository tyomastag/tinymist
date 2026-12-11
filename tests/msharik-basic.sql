-- A fresh player can learn the tells and win without any consumable.
begin;
do $$
declare uid uuid:=gen_random_uuid(); s jsonb; e_id text; r int; expected text; move text;
begin
  insert into auth.users(id) values(uid);
  insert into tinymist.tiles(x,y,base) values(10,0,1),(11,0,1);
  insert into tinymist.players(id,name,x,y,items,resources) values(uid,'Проверка',10,0,'{}','{}');
  insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
    values(0,0,11,0,5,1,6,6,'infinity');
  perform tinymist.encounter_action(uid,'battle_start','{"x":11,"y":0,"id":"mob:0:0"}');
  s:=tinymist.encounter_snapshot(uid); e_id:=s->>'id';
  for r in 1..4 loop
    expected:=case when r%2=1 then 'lunge' else 'guard' end;
    move:=case when r%2=1 then 'paper' else 'scissors' end;
    if s#>>'{opponent,cue}' is distinct from expected then raise exception 'Missing tell %',expected; end if;
    perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',r,'move',move));
    s:=tinymist.encounter_snapshot(uid);
    if s#>>'{result,outcome}'='victory' then exit; end if;
  end loop;
  if s#>>'{result,outcome}' is distinct from 'victory' or s#>>'{result,loot,herb}' is distinct from '1'
    or s#>>'{result,loot,bloom}' is distinct from '1'
    or not exists(select from tinymist.players p where p.id=uid and p.resources='{"herb":1,"bloom":1}'::jsonb
      and p.items=case when s#>>'{result,rareLoot}'='pot_small' then '{"pot_small":1}' else '{}' end::jsonb
      and p.hp=12 and p.streak=1)
  then raise exception 'Ordinary opening and reward regression: %',s;end if;
end $$;
rollback;
