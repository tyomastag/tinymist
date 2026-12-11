// Storage keeps old tile keys. All movement and rendering use local x, y and a block height.
const TinymistDelve = (() => {
  const { depth, localY, open, vein } = TinymistCaves;
  const stride = 3000000;
  const floors = [
    { name: 'Surface' },
    { name: 'Glowstone Hollows', top: '#5d9896' },
    { name: 'The Cinderdeep', top: '#da845b' }
  ];
  const directions = [[0,-1],[1,0],[0,1],[-1,0]];
  const inPit = t => (t.terrain?.dug || 0) > (t.terrain?.placed?.length || 0);
  function pitStep(from,t) {
    if (!inPit(from) || from.caveDepth || t.caveDepth || t.slope || t.elev<=from.elev ||
        t.flooded || t.biome.water || t.liquid || TinymistVillage.terrainProtected(t.x,t.y)) return null;
    const dx=t.x-from.x, dy=t.y-from.y;
    if (Math.abs(dx)+Math.abs(dy)!==1) return null;
    const side=dx ? (dx>0 ? 'East' : 'West') : (dy>0 ? 'South' : 'North');
    return {side,goal:from.elev+1,remaining:t.elev-from.elev-1};
  }
  const length = s => depth(s.y) ? 2 : 3;
  function tile(x, y, seed) {
    const caveDepth = depth(y);
    return { x, y, elev: -3*caveDepth, caveDepth, biome: floors[caveDepth], detailSeed: seed,
      discovered: false, rock: !open(x, y), vein: vein(x, y), prop: null };
  }
  function shape(t, surface) {
    // Mined ore may have a legacy elevation of 1 in the save. Edits to surface
    // columns, on the other hand, always take precedence over new terrain.
    t.slope = !t.terrain && !t.prop?.playerBuilt ? TinymistSlopes.slope(t.x,t.y,surface) : null;
    if (t.caveDepth) t.elev = -3*t.caveDepth - (t.slope?.i || 0);
    else if (t.slope) t.elev = 1 - t.slope.i;
    return t;
  }
  function cut(t) {
    return !t.caveDepth && (t.elev === -2 || t.elev === -3) && t.terrain?.dug > 0 &&
      !TinymistVillage.terrainProtected(t.x,t.y) &&
      !t.terrain.placed?.length && !t.prop && !t.flooded && !t.biome.water;
  }
  function joins(upper, lower, dx, dy, get) {
    if (!upper || !lower || lower.rock || lower.slope || !lower.caveDepth || Math.abs(upper.elev-lower.elev)>1) return false;
    const s = upper.slope;
    if (s) return s.i === length(s) && dx === s.dx && dy === s.dy;
    if (!cut(upper)) return false;
    // When the trench continues on this level the tunnel still has a roof.
    // Test the same edge from both directions, including after a new dig.
    const neighbor=get(upper.x+dx,upper.y+dy);
    return !!neighbor && (neighbor.flooded || neighbor.biome.water || neighbor.prop?.type==='barrier' ||
      Math.abs(neighbor.elev-upper.elev)>1);
  }
  function exits(t, get) {
    if (!t.caveDepth || t.rock || t.slope) return [];
    const result = [];
    for (const [dx,dy] of directions) {
      const above = get(t.x-dx,t.y-dy-stride);
      if (joins(above,t,dx,dy,get)) result.push(above);
    }
    return result;
  }
  function landing(t, get) {
    return !!t.slope || exits(t,get).length > 0;
  }
  function openings(t, get) {
    if (t.slope) {
      const s=t.slope, n=length(s);
      const bottoms=[];
      for (const end of TinymistSlopes.ends(s,n,get)) {
        if (end?.slope?.i!==n) continue;
        const {dx,dy}=end.slope;
        const lower=get(end.x+dx,end.y+dy+stride);
        if (joins(end,lower,dx,dy,get)) bottoms.push(lower);
      }
      return bottoms;
    }
    if (!cut(t)) return [];
    return directions.flatMap(([dx,dy])=>{
      const next=get(t.x+dx,t.y+dy+stride);
      return joins(t,next,dx,dy,get) ? [next] : [];
    });
  }
  function canTunnel(t,get) {
    return !t.caveDepth && !t.slope && !t.biome.water && !t.flooded && !t.terrain?.placed?.length &&
      t.elev>=-3 && !TinymistVillage.terrainProtected(t.x,t.y) && directions.some(([dx,dy]) => {
        if (!open(t.x+dx,t.y+dy+stride)) return false;
        return !get(t.x+dx,t.y+dy+stride).slope;
      });
  }
  // Trace a dug staircase uphill, including bends. Recompute from the actual
  // columns so filling or flooding a step changes the route immediately.
  function stairway(t,get) {
    const seen=new Set([t]);
    const queue=[[t]];
    for (const path of queue) {
      const current=path.at(-1);
      if (current.elev>0 && !inPit(current)) return path;
      for (const [dx,dy] of directions) {
        const next=get(current.x+dx,current.y+dy);
        if (!next || seen.has(next) || next.elev!==current.elev+1 || next.biome.water ||
            next.flooded || next.prop?.type==='barrier' || next.slope || TinymistVillage.blocks(next.settlement)) continue;
        seen.add(next);
        queue.push([...path,next]);
      }
    }
    return queue.at(-1);
  }
  function lip(t,get) {
    const s=t.slope;
    return s ? TinymistSlopes.block(s,-1,get) : stairway(t,get).at(-1);
  }

  // At the seam, one ordinary cardinal step always changes one horizontal
  // coordinate and at most one block of height. Diagonals stay on the same stratum.
  function step(t,dx,dy,get,canStep) {
    if (Math.max(Math.abs(dx),Math.abs(dy)) !== 1) return null;
    const x=t.x+dx, y=t.y+dy, straight=!dx || !dy;
    if (straight && t.caveDepth && !t.slope) {
      const up=get(x,y-stride);
      if (joins(up,t,-dx,-dy,get)) return up.discovered ? up : null;
    }
    if (straight && t.slope && t.slope.i===length(t.slope) && dx===t.slope.dx && dy===t.slope.dy) {
      const down=get(x,y+stride);
      return down.discovered && joins(t,down,dx,dy,get) ? down : null;
    }
    if (canStep(t,dx,dy)) return get(x,y);
    if (straight && cut(t)) {
      const down=get(x,y+stride);
      if (down.discovered && joins(t,down,dx,dy,get)) return down;
    }
    return null;
  }

  // Light follows open tunnel cells. Discover the near wall, never a room behind it.
  function reveal(x, y, get, radius=10, visit=null) {
    const queue = [get(x, y)];
    const seen = new Set(queue);
    queue[0].discovered = true;
    if (visit) visit(queue[0]);
    for (let i=0,end=1;radius;radius--,end=queue.length) {
      for (;i<end;i++) {
        const t=queue[i];
        for (const [dx,dy] of directions) {
          const n=get(t.x+dx,t.y+dy);
          if (!n.caveDepth || seen.has(n)) continue;
          seen.add(n);
          n.discovered=true;
          if (!n.rock) {
            queue.push(n);
            if (visit) visit(n);
          }
        }
      }
    }
  }

  // Expose the continuous run of blocks in either direction, including the
  // first part of the tunnel. This makes its floor selectable from the rim.
  function survey(t,get,mark) {
    const links=t.slope || cut(t) ? [t] : exits(t,get);
    for (const u of links) {
      if (u.slope) {
        const s=u.slope;
        for (let i=-2;i<length(s);i++) mark(TinymistSlopes.block(s,i,get));
        for (const end of TinymistSlopes.ends(s,length(s),get)) mark(end);
      } else for (const step of stairway(u,get)) mark(step);
      if (u===t) {
        for (const bottom of openings(u,get)) reveal(bottom.x,bottom.y,get,2);
      }
    }
  }
  function hunterGround(t, get) {
    if (t.rock || t.vein || landing(t, get)) return false;
    const y = localY(t.y);
    return !(Math.abs(t.x-12) <= 1 && Math.abs(y-12) <= 1) &&
      !(t.caveDepth === 1 && ((Math.abs(t.x-11) <= 1 && Math.abs(y) <= 1) ||
        (Math.abs(t.x) <= 1 && Math.abs(y-10) <= 1)));
  }
  function scent(start, get) {
    const distance = new Map([[start,0]]);
    const queue = [start];
    for (let i=0;i<queue.length;i++) {
      const t=queue[i], n=distance.get(t)+1;
      if (n>(start.caveDepth===1 ? 6 : 7)) break;
      for (const [dx,dy] of directions) {
        const next=get(t.x+dx,t.y+dy);
        if (!next.caveDepth || distance.has(next) || !hunterGround(next,get)) continue;
        distance.set(next,n);
        queue.push(next);
      }
    }
    return distance;
  }
  function bonus(d) {
    return d === 1 ? { id:'crystal', count:1 } : { id:'obsidian', count:2 };
  }
  return { stride,depth,localY,floors,length,inPit,pitStep,tile,shape,cut,joins,landing,exits,openings,stairway,
    canTunnel,lip,step,reveal,survey,hunterGround,scent,bonus };
})();
