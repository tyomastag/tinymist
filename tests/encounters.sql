-- Run against an initialized Tinymist DB as its migration owner. Fixtures roll back.
begin;
do $$
declare
  uid uuid:=gen_random_uuid(); p tinymist.players; mobs jsonb; msg text; before_hp int;
begin
  insert into auth.users(id) values(uid);
  insert into tinymist.players(id,name,x,y,items) values(uid,'Проверка охоты',0,6,
    '{"scr_sight":1,"scr_shadow":1,"scr_ash":1}');
  -- A fixed creature makes the combat checks independent of spawn selection.
  insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
    values (0,0,0,7,0,1,9,9,'infinity');
  mobs:=tinymist.nearby_mobs(0,6);
  if not exists (select from jsonb_array_elements(mobs) m where (m->>'x',m->>'y')=('0','7')) then
    raise exception 'Missing south-gate encounter';
  end if;
  update tinymist.hunts set next_move='scissors' where (x,y)=(0,7);
  msg:=tinymist.hunt(uid,0,7,'scr_sight');
  if position('Scissors' in msg)=0 then raise exception 'Sight did not reveal the next move'; end if;
  update tinymist.players set next_attack='-infinity' where id=uid;
  msg:=tinymist.hunt(uid,0,7,'scr_shadow');
  select hp into before_hp from tinymist.hunts where (x,y)=(0,7);
  update tinymist.players set next_attack='-infinity' where id=uid;
  msg:=tinymist.hunt(uid,0,7,'paper');
  select * into p from tinymist.players where id=uid;
  if p.hp<>12 or exists (select from tinymist.hunt_wards where player_id=uid)
    or before_hp <= (select hp from tinymist.hunts where (x,y)=(0,7)) then
    raise exception 'Ward did not reflect the incoming hit';
  end if;
  update tinymist.players set next_attack='-infinity' where id=uid;
  update tinymist.hunts set hp=1 where (x,y)=(0,7);
  msg:=tinymist.hunt(uid,0,7,'scr_ash');
  select * into p from tinymist.players where id=uid;
  if tinymist.mob_at(0,7) or p.xp<20 or p.items<>'{}'::jsonb then raise exception 'Reward, respawn timer or scroll debit mismatch'; end if;
  update tinymist.hunts set returns_at='-infinity',next_move='paper',respawn_pending=false where (x,y)=(0,7);
  update tinymist.players set hp=1,next_attack='-infinity' where id=uid;
  msg:=tinymist.hunt(uid,0,7,'rock');
  if not exists(select from tinymist.bags where owner=uid and (x,y)=(0,6))
    or not exists(select from tinymist.players where id=uid and (x,y)=(0,0) and resources='{}') then
    raise exception 'PvE death did not transfer inventory and return to settlement';
  end if;
end $$;
rollback;
