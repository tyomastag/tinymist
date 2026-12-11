-- Springs persist, currents are a bounded projection of local terrain. The
-- server recomputes them on an edit, never during a movement tick or poll.
insert into tinymist.recipes(id,cost,amount,strength,speed,defense,tier) values
  ('bucket','{"wood":1,"iron":2}',1,0,0,0,0),
  ('water_bucket','{}',1,0,0,0,0),
  ('lava_bucket','{}',1,0,0,0,0);

create table tinymist.pours (
  x int not null, y int not null, kind text not null check (kind in ('water','lava')),
  primary key(x,y)
);
create table tinymist.currents (
  x int not null, y int not null,
  kind text not null check (kind in ('water','lava','stone','obsidian')),
  distance int not null, dx int not null, dy int not null,
  poured boolean not null,
  primary key(x,y)
);
create table tinymist.quarries (
  x int not null, y int not null, ready_at timestamptz not null,
  primary key(x,y)
);
alter table tinymist.pours enable row level security;
alter table tinymist.currents enable row level security;
alter table tinymist.quarries enable row level security;
revoke all on tinymist.pours,tinymist.currents,tinymist.quarries from public,anon,authenticated;

-- The floor height and the presence of a source never depend on the result
-- of a flow calculation. This also keeps fluid queries out of slope sampling.
create type tinymist.flow_site as (
  height int, spring text, channel boolean, blocked boolean
);
create function tinymist.flow_site(tx int,ty int) returns tinymist.flow_site
language plpgsql stable strict set search_path='' as $$
declare t tinymist.tiles; s tinymist.flow_site;
begin
  if tx not between -1000000 and 1000000 or ty not between -1000000 and 1000000
     or tinymist.live_slope(tx,ty) is not null then
    return row(0,null,false,true)::tinymist.flow_site;
  end if;
  select * into t from tinymist.tiles where (x,y)=(tx,ty);
  if not found then t:=tinymist.natural_tile(tx,ty); end if;
  s.height:=tinymist.height(t);
  s.channel:=t.dug>0 and cardinality(t.placed)=0;
  s.blocked:=t.prop is not null or cardinality(t.placed)>0 or tinymist.terrain_protected(tx,ty);
  if t.base=0 and s.height<=0 then
    s.height:=0;
    s.spring:='water';
  elsif t.dug=0 and cardinality(t.placed)=0 and not tinymist.terrain_protected(tx,ty)
      and (t.prop='ashvent' or ((tx,ty)=(-11,1) and t.prop is null)) then
    s.spring:='lava';
  else
    select kind into s.spring from tinymist.pours where (x,y)=(tx,ty);
  end if;
  return s;
end $$;

-- Distances on level ground and downhill are counted in cardinal steps.
-- An edit affects water within six blocks, then heat one block beyond it,
-- then downstream lava up to three more blocks. Only rewrite that square.
-- To reproduce the boundary, consider lava seeds within 10+3, and water
-- seeds within 10+3+1+6. Array subscripts below are world coordinates.
create function tinymist.reflow(mx int,my int) returns void
language plpgsql set search_path='' as $$
declare
  offsets_x constant int[]:='{0,1,0,-1}';
  offsets_y constant int[]:='{-1,0,1,0}';
  -- Include the longest run from the outer seed ring and its neighbors.
  origin constant int[]:=array[mx-27,my-27];
  cells tinymist.flow_site[]:=array_fill(null::tinymist.flow_site,'{55,55}',origin);
  touched boolean[]:=array_fill(false,'{55,55}',origin);
  result tinymist.currents[]:=array_fill(null::tinymist.currents,'{55,55}',origin);
  seen boolean[];
  queue tinymist.currents[];
  q tinymist.currents;
  site tinymist.flow_site;
  neighbor tinymist.flow_site;
  fluid text; poured_run boolean; radius int; reach int; head int; seed record;
  tx int; ty int; cool boolean; seeds tinymist.pours[]; contact tinymist.pours[]:='{}';
begin
  -- Natural pools and vents only feed excavated channels. Unchanged
  -- coastlines cost nothing to store. The queue order matches the client.
  select array_agg(row(x,y,null)::tinymist.pours order by x,y) into seeds
    from (
      select distinct t.x+d.dx as x,t.y+d.dy as y from tinymist.tiles t
      cross join (values (0,-1),(1,0),(0,1),(-1,0)) d(dx,dy)
      where t.x between mx-21 and mx+21 and t.y between my-21 and my+21
        and t.dug>0 and cardinality(t.placed)=0
    ) candidates;

  foreach fluid in array array['water','lava'] loop
    radius:=case when fluid='water' then 20 else 13 end;
    reach:=case when fluid='water' then 6 else 3 end;
    -- Poured streams have a wider terrain rule and cannot be pruned by
    -- a shorter path that belongs to a confined natural stream.
    foreach poured_run in array array[true,false] loop
      queue:='{}'; head:=1;
      seen:=array_fill(false,'{55,55}',origin);
      for seed in
        select x,y from tinymist.pours
          where poured_run and kind=fluid and x between mx-radius and mx+radius and y between my-radius and my+radius
        union
        select n.x,n.y from unnest(seeds||contact) n
          where not poured_run and n.x between mx-radius and mx+radius and n.y between my-radius and my+radius
            and not exists(select from tinymist.pours p where (p.x,p.y)=(n.x,n.y))
        order by 1,2
      loop
        site:=cells[seed.x][seed.y];
        if site.height is null then
          site:=tinymist.flow_site(seed.x,seed.y);
          cells[seed.x][seed.y]:=site;
        end if;
        if site.spring is distinct from fluid then continue; end if;
        seen[seed.x][seed.y]:=true;
        queue:=array_append(queue,row(seed.x,seed.y,fluid,0,0,0,poured_run)::tinymist.currents);
      end loop;
      while head<=cardinality(queue) loop
        q:=queue[head]; head:=head+1;
        site:=cells[q.x][q.y];
        cool:=false;
        if fluid='lava' then
          cool:=touched[q.x][q.y];
          for i in 1..4 loop
            exit when cool;
            tx:=q.x+offsets_x[i]; ty:=q.y+offsets_y[i];
            if touched[tx][ty] then cool:=true;
            elsif q.distance>0 or poured_run then
              if (cells[tx][ty]).height is null then cells[tx][ty]:=tinymist.flow_site(tx,ty); end if;
              cool:=coalesce((cells[tx][ty]).spring='water',false);
            end if;
          end loop;
          if cool then q.kind:=case when q.distance=0 then 'obsidian' else 'stone' end; end if;
        elsif q.distance>0 or poured_run then
          touched[q.x][q.y]:=true;
        end if;
        if (poured_run or q.distance>0 or cool) and abs(q.x-mx)<=10 and abs(q.y-my)<=10
            and ((result[q.x][q.y]).kind is null or (fluid='lava' and (result[q.x][q.y]).kind='water')
                 or (result[q.x][q.y]).distance>q.distance) then
          result[q.x][q.y]:=q;
        end if;
        if cool then continue; end if;
        for i in 1..4 loop
          tx:=q.x+offsets_x[i]; ty:=q.y+offsets_y[i];
          if seen[tx][ty] then continue; end if;
          neighbor:=cells[tx][ty];
          if neighbor.height is null then
            neighbor:=tinymist.flow_site(tx,ty);
            cells[tx][ty]:=neighbor;
          end if;
          -- Even the last wet cell can quench a neighboring vent.
          if fluid='water' and touched[q.x][q.y] and neighbor.spring='lava' then
            contact:=array_append(contact,row(tx,ty,'lava')::tinymist.pours);
          end if;
          if q.distance>=reach or neighbor.blocked or neighbor.spring is not null or
             neighbor.height>site.height or (not poured_run and not neighbor.channel) then continue; end if;
          seen[tx][ty]:=true;
          queue:=array_append(queue,row(tx,ty,fluid,q.distance+1,offsets_x[i],offsets_y[i],false)::tinymist.currents);
        end loop;
      end loop;
    end loop;
  end loop;

  delete from tinymist.currents where x between mx-10 and mx+10 and y between my-10 and my+10;
  insert into tinymist.currents select * from unnest(result) r where r.kind is not null;
end $$;

-- A terrain change and a bucket action may both change the same stream.
-- Lock affected 32x32 chunks in a fixed order before testing a site.
create function tinymist.lock_flow(tx int,ty int) returns void
language plpgsql strict set search_path='' as $$
begin
  for cx in ((tx-10)>>5)..((tx+10)>>5) loop
    for cy in ((ty-10)>>5)..((ty+10)>>5) loop
      -- Keep the lock namespace clear of physical tile coordinates.
      perform pg_advisory_xact_lock(2000000+cx,cy);
    end loop;
  end loop;
end $$;

-- Keep tile edits, barriers, the projected currents and the inventory
-- transaction atomic. Mere changes to a harvest clock have no effect.
create function tinymist.update_currents() returns trigger
language plpgsql set search_path='' as $$
declare tx int:=coalesce(new.x,old.x); ty int:=coalesce(new.y,old.y);
begin
  if tinymist.cave_depth(ty)>0 or (tg_op='UPDATE' and
       (new.base,new.dug,new.placed,new.prop,new.built) is not distinct from
       (old.base,old.dug,old.placed,old.prop,old.built)) then return null; end if;
  perform tinymist.lock_flow(tx,ty);
  if cardinality(new.placed)>0 or new.built then
    delete from tinymist.pours where (x,y)=(tx,ty);
  end if;
  perform tinymist.reflow(tx,ty);
  return null;
end $$;
create trigger update_currents after insert or update or delete on tinymist.tiles
for each row execute function tinymist.update_currents();

-- Initialize channels that already existed at the time of this migration.
do $$
declare t record;
begin
  for t in select x,y from tinymist.tiles where dug>0 and cardinality(placed)=0 and tinymist.cave_depth(y)=0 loop
    perform tinymist.reflow(t.x,t.y);
  end loop;
end $$;

-- All movement, cave cuts and building checks share the same liquid mask.
-- Cooled lava is a solid, walkable surface.
create or replace function tinymist.water(tx int,ty int) returns boolean
language plpgsql stable strict set search_path='' as $$
declare liquid text;
begin
  if tinymist.cave_depth(ty)>0 then return false; end if;
  select kind into liquid from tinymist.currents where (x,y)=(tx,ty);
  if found then return liquid in ('water','lava'); end if;
  return (tinymist.flow_site(tx,ty)).spring is not null;
end $$;

create function tinymist.fluid_action(p tinymist.players,action text,tx int,ty int,item text)
returns tinymist.players language plpgsql set search_path='' as $$
declare site tinymist.flow_site; r tinymist.currents; tier int; stamp timestamptz;
begin
  if tx is null or ty is null or not tinymist.in_bounds(tx,ty)
     or tx not between p.x-1 and p.x+1 or ty not between p.y-1 and p.y+1 then
    raise exception 'Move closer to that tile';
  end if;
  if tinymist.cave_depth(ty)>0 then
    if action<>'scoop' or tinymist.cave_depth(ty)<>2 or tinymist.cave_open(tx,ty)
       or tinymist.hash(tx,ty,942)>=0.2 then raise exception 'Find a lava vent in the Cinderdeep'; end if;
    site.spring:='lava';
  else
    perform tinymist.lock_flow(tx,ty);
    perform pg_advisory_xact_lock(tx,ty);
    site:=tinymist.flow_site(tx,ty);
    select * into r from tinymist.currents where (x,y)=(tx,ty);
  end if;
  stamp:=clock_timestamp();
  if action='scoop' then
    if site.spring is null or r.kind in ('obsidian','stone') then
      raise exception 'Fill your bucket at a water or lava source';
    end if;
    p.items:=tinymist.quantity(p.items,'bucket',-1);
    p.items:=tinymist.quantity(p.items,site.spring||'_bucket',1);
  elsif action='pour' then
    if item is null or item not in ('water_bucket','lava_bucket') then raise exception 'Choose a full bucket'; end if;
    if (p.x,p.y)=(tx,ty) or site.blocked or site.spring is not null or r.kind is not null then
      raise exception 'Choose a clear, dry tile beside you';
    end if;
    if tinymist.mob_at(tx,ty) or exists(select from tinymist.bags where (x,y)=(tx,ty))
       or exists(select from tinymist.players where (x,y)=(tx,ty) and seen>stamp-interval '30 seconds') then
      raise exception 'This tile is occupied';
    end if;
    p.items:=tinymist.quantity(p.items,item,-1);
    p.items:=tinymist.quantity(p.items,'bucket',1);
    insert into tinymist.pours values(tx,ty,split_part(item,'_',1));
    perform tinymist.reflow(tx,ty);
  elsif action='quarry' then
    if r.kind is null or r.kind not in ('stone','obsidian') then raise exception 'There is no cooled rock here'; end if;
    select s.tier into tier from tinymist.stats(p) s;
    if tier<1 or (r.kind='obsidian' and tier<2) then raise exception 'You need a stronger tool'; end if;
    insert into tinymist.quarries values(tx,ty,stamp+interval '45 seconds')
      on conflict(x,y) do update set ready_at=excluded.ready_at where tinymist.quarries.ready_at<=stamp;
    if not found then raise exception 'The rock is still cooling'; end if;
    p:=tinymist.resource(p,r.kind,1);
  else raise exception 'Unknown fluid action';
  end if;
  -- A quenched poured source yields its obsidian once and is then gone.
  if action in ('quarry','scoop') and r.poured then
    delete from tinymist.pours where (x,y)=(tx,ty);
    perform tinymist.reflow(tx,ty);
  end if;
  return p;
end $$;

create function tinymist.fluid_view(px int,py int) returns jsonb
language sql stable strict set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'x',r.x,'y',r.y,'kind',r.kind,'distance',r.distance,'dx',r.dx,'dy',r.dy,
    'poured',r.poured,'readyAt',coalesce(floor(extract(epoch from q.ready_at)*1000),0)
  ) order by r.x,r.y),'[]'::jsonb)
  from tinymist.currents r left join tinymist.quarries q using(x,y)
  where r.x between px-32 and px+32 and r.y between tinymist.cave_local_y(py)-32 and tinymist.cave_local_y(py)+32
$$;
revoke all on function tinymist.flow_site(int,int),tinymist.reflow(int,int),tinymist.lock_flow(int,int),
 tinymist.update_currents(),tinymist.fluid_action(tinymist.players,text,int,int,text),
 tinymist.fluid_view(int,int) from public,anon,authenticated;

-- Reuse the existing world RPC's request receipts, battle, trade and
-- authentication checks. Fail the migration if a patch loses its anchor.
do $patch$
declare change record; source text;
begin
 for change in select * from (values
   ('tinymist.manage_item(tinymist.players,text,text)',
     $s$if action='craft' then$s$,
     $s$if action='craft' then
   if id in ('water_bucket','lava_bucket') then raise exception 'Use an empty bucket at a source'; end if;$s$),
   ('tinymist.terrain_action(tinymist.players,text,int,int,text)',
     $s$perform pg_advisory_xact_lock(tx,ty);$s$,
     $s$perform tinymist.lock_flow(tx,ty);
 perform pg_advisory_xact_lock(tx,ty);$s$),
   ('tinymist.terrain_action(tinymist.players,text,int,int,text)',
     $s$if action='harvest' then$s$,
     $s$if action='dig' and exists(
   select from tinymist.currents c where (c.x,c.y)=(tx,ty) and
    (c.poured or (c.kind in ('stone','obsidian') and t.prop is null))
 ) then raise exception 'Scoop the source or quarry the cooled rock first'; end if;
 if action='harvest' then$s$),
   ('tinymist.world(text,jsonb,uuid)',
     $s$'build','dig','harvest','hunt'$s$,
     $s$'build','dig','harvest','hunt','scoop','pour','quarry'$s$),
   ('tinymist.world(text,jsonb,uuid)',
     $s$elsif p_action in ('build','dig','harvest') then$s$,
     $s$elsif p_action in ('scoop','pour','quarry') then
   p:=tinymist.fluid_action(p,p_action,(p_args->>'x')::int,(p_args->>'y')::int,p_args->>'id');
 elsif p_action in ('build','dig','harvest') then$s$),
   ('tinymist.map_snapshot(tinymist.players,boolean,text)',
     $s$'edits',coalesce($s$,
     $s$'fluids',tinymist.fluid_view(p.x,p.y),
   'edits',coalesce($s$)
 ) a(signature,needle,patch)
 loop
   source:=pg_get_functiondef(change.signature::regprocedure);
   if length(source)-length(replace(source,change.needle,''))<>length(change.needle) then
     raise exception 'Unexpected fluid action function shape: %',change.signature;
   end if;
   execute replace(source,change.needle,change.patch);
 end loop;
end
$patch$;
