-- Run against an initialized development DB as migration owner. Fixtures roll back.
begin;
do $$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
  duel uuid; state jsonb; other_state jsonb; args jsonb; msg text; before_hp int;
begin
  insert into auth.users(id) values(a),(b),(c);
  insert into tinymist.players(id,name,x,y) values(a,'Нападающий',0,6),(b,'Защитник',0,5),(c,'Наблюдатель',1,5);
  perform tinymist.duel_action(a,'attack',jsonb_build_object('id',b));
  state:=tinymist.duel_snapshot(a); duel:=(state->>'id')::uuid;
  if state->>'status' is distinct from 'active' or not tinymist.duel_active(b) or
    tinymist.duel_peer(a,duel) is distinct from b or tinymist.duel_peer(c,duel) is not null then
    raise exception 'Both participants must see a single exclusive active duel'; end if;
  begin
    perform tinymist.duel_action(c,'attack',jsonb_build_object('id',b));
    raise exception 'Not exclusive';
  exception when raise_exception then if sqlerrm<>'That player is already in a duel' then raise; end if; end;
  args:=jsonb_build_object('id',duel,'round',1,'move','rock');
  begin
    perform tinymist.duel_action(c,'duel_move',args);
    raise exception 'Spectator submitted a move';
  exception when raise_exception then if sqlerrm<>'Duel ended' then raise; end if; end;
  perform tinymist.duel_action(a,'duel_move',args);
  other_state:=tinymist.duel_snapshot(b);
  if other_state::text like '%rock%' or other_state->'opponentReady' is distinct from 'true'::jsonb
    or exists(select from tinymist.players where id in (a,b) and hp<>12) then
    raise exception 'First move must stay hidden and have no combat effect'; end if;
  begin
    perform tinymist.duel_action(a,'duel_move',args||'{"move":"paper"}'::jsonb);
    raise exception 'A locked move was overwritten';
  exception when raise_exception then if sqlerrm<>'You have already made your move' then raise; end if; end;
  perform tinymist.duel_action(b,'duel_move',args);
  state:=tinymist.duel_snapshot(a);
  if state->>'round' is distinct from '2' or state#>>'{lastRound,damage}' is distinct from '0'
    or state#>'{lastRound,won}' is distinct from 'null'::jsonb then raise exception 'Tie not revealed'; end if;
  begin
    perform tinymist.duel_action(a,'duel_move',args);
    raise exception 'Earlier round replayed';
  exception when raise_exception then if sqlerrm<>'This round has already ended' then raise; end if; end;
  args:=args||'{"round":2}'::jsonb;
  update tinymist.players set hp=1 where id=b;
  perform tinymist.duel_action(b,'duel_move',args||'{"move":"scissors"}');
  perform tinymist.duel_action(a,'duel_move',args);
  state:=tinymist.duel_snapshot(a); other_state:=tinymist.duel_snapshot(b);
  if state->>'status' is distinct from 'finished' or state->>'won' is distinct from 'true' or
    other_state->>'won' is distinct from 'false' or other_state#>>'{lastRound,theirs}' is distinct from 'rock' or
    other_state#>>'{opponent,murder}' is distinct from 'true' or
    not exists(select from tinymist.players where id=b and (x,y)=(0,0) and resources='{}') or
    (select count(*) from tinymist.bags where owner=b and (x,y)=(0,5))<>1 then
    raise exception 'Victory, mark, shared results or death not committed'; end if;

  -- A fixed nearby creature isolates the aggression check from generation.
  insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
    values (0,0,0,7,0,1,9,9,'infinity');
  select hp into before_hp from tinymist.players where id=a;
  msg:=tinymist.murder_ambush(a);
  if msg is null or (select hp from tinymist.players where id=a)>=before_hp or tinymist.murder_ambush(a) is not null then
    raise exception 'Marked attacker should receive one nearby monster attack, with cooldown'; end if;
  update tinymist.players set x=0,y=6 where id=b;
  if tinymist.murder_ambush(b) is not null then raise exception 'Unmarked player ambushed'; end if;
  update tinymist.players set next_ambush='-infinity',murder_until=now()-interval '1 second' where id=a;
  if tinymist.murder_ambush(a) is not null then raise exception 'Expired Murder still attracts monsters'; end if;
  perform tinymist.duel_action(c,'attack',jsonb_build_object('id',b));
  duel:=(tinymist.duel_snapshot(b)->>'id')::uuid;
  args:=jsonb_build_object('id',duel,'round',1,'move','rock');
  update tinymist.players set hp=1 where id=c;
  perform tinymist.duel_action(c,'duel_move',args||'{"move":"scissors"}');
  perform tinymist.duel_action(b,'duel_move',args);
  if tinymist.duel_snapshot(c)#>>'{opponent,murder}' is distinct from 'false' then raise exception 'Defender marked for self-defense'; end if;

  perform tinymist.duel_action(b,'attack',jsonb_build_object('id',a));
  duel:=(tinymist.duel_snapshot(b)->>'id')::uuid;
  update tinymist.duels set deadline=statement_timestamp()-interval '1 second' where id=duel;
  if not tinymist.duel_active(a) or tinymist.auto_duel(b) is distinct from duel then
    raise exception 'An unanswered turn must remain eligible for automatic moves'; end if;
  perform tinymist.duel_action(b,'auto',jsonb_build_object('id',duel));
  state:=tinymist.timed_duel_snapshot(a);
  if state->>'round' is distinct from '2' or state#>>'{log,0,autoMine}' is distinct from 'true'
    or state#>>'{log,0,autoTheirs}' is distinct from 'true' then raise exception 'Both missing moves were not picked by the server'; end if;
  perform tinymist.duel_action(a,'auto',jsonb_build_object('id',duel));
  if tinymist.timed_duel_snapshot(a)->>'round' is distinct from '2' then raise exception 'An automatic round was resolved twice'; end if;
  update tinymist.duels set winner=null,deadline=statement_timestamp()-interval '3 minutes' where id=duel;
  if tinymist.duel_active(a) or tinymist.auto_duel(b) is not null or
     tinymist.timed_duel_snapshot(a)#>>'{result,outcome}' is distinct from 'draw' then
    raise exception 'An abandoned duel must release players and report a draw on return'; end if;
end $$;
rollback;
