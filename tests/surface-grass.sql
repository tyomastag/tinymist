begin;
do $$
declare stamp timestamptz; t tinymist.tiles; p tinymist.players; entry jsonb;
begin
  insert into tinymist.tiles(x,y,base,placed) values (100,100,1,'{earth}') returning * into t;
  stamp:=t.earth_since;
  if stamp is null then raise exception 'Earth requires a growth timestamp'; end if;
  update tinymist.tiles set seed=0.25 where (x,y)=(100,100) returning * into t;
  if t.earth_since is distinct from stamp then raise exception 'Unrelated updates must not reset growth'; end if;
  p.x:=100; p.y:=100; p.equipped:='{}';
  select e into entry from jsonb_array_elements(tinymist.map_snapshot(p,false,null)->'edits') e
   where (e->>'x',e->>'y')=('100','100');
  if (entry#>>'{terrain,earthSince}')::bigint is distinct from floor(extract(epoch from stamp)*1000)::bigint
    then raise exception 'Shared snapshot must publish the same earth clock'; end if;
  update tinymist.tiles set placed='{earth,stone}' where (x,y)=(100,100) returning * into t;
  if t.earth_since is not null then raise exception 'Covered earth must lose its clock'; end if;
  update tinymist.tiles set placed='{earth}' where (x,y)=(100,100) returning * into t;
  if t.earth_since is null or t.earth_since<stamp then raise exception 'Re-exposed earth must restart'; end if;
  update tinymist.tiles set dug=3 where (x,y)=(100,100) returning * into t;
  if t.earth_since is not null then raise exception 'Earth below water level must not grow'; end if;
end $$;
rollback;
