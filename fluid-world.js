// The same bounded flood fills run in PostgreSQL for shared worlds. Rebuild
// from the live heights after a dig, dam or scoop, never from an old flow.
const TinymistFluid = (() => {
  const directions = [[0,-1],[1,0],[0,1],[-1,0]];
  const key = (x,y) => x + ',' + y;

  function source(t) {
    if (!t || t.caveDepth || t.slope) return null;
    if (t.biome.water && t.elev<=0) return 'water';
    const vent=t.prop?.type==='ashvent' || (t.x===-11 && t.y===1 && !t.prop);
    if (vent && !t.terrain && !TinymistVillage.terrainProtected(t.x,t.y)) return 'lava';
    return null;
  }

  function solve({edited, pours, get}) {
    const springs=new Map(), buckets=new Map();
    const at=(x,y)=>Math.abs(x)<=1000000 && Math.abs(y)<=1000000 ? get(x,y) : null;
    for (const p of pours) {
      const t=at(p.x,p.y);
      if (t && !t.caveDepth && !t.slope && !source(t)) buckets.set(key(p.x,p.y),p);
    }

    // Undisturbed pools stay inside their banks. Only springs next to a
    // channel or exposed to cooling water need to be visited.
    function findSprings({x,y}) {
      for (const [dx,dy] of directions) {
        const t=at(x+dx,y+dy);
        const kind=source(t);
        if (kind) springs.set(key(t.x,t.y),{x:t.x,y:t.y,kind});
      }
    }
    for (const t of edited) {
      if (t.terrain?.dug && !t.terrain.placed?.length) findSprings(t);
    }

    const water=new Map(), lava=new Map();
    function touchesWater(cell) {
      if (water.has(key(cell.x,cell.y))) return true;
      return directions.some(([dx,dy])=>{
        const x=cell.x+dx, y=cell.y+dy;
        if (water.has(key(x,y))) return true;
        // Natural vents have a rim separating them from the sea.
        return (cell.poured || cell.distance>0) && source(at(x,y))==='water';
      });
    }

    function spread(kind, poured, result) {
      const limit=kind==='water' ? 6 : 3;
      const queue=[], seen=new Set();
      const origins=poured ? buckets : springs;
      for (const p of origins.values()) {
        if (p.kind!==kind) continue;
        queue.push({x:p.x,y:p.y,kind,distance:0,dx:0,dy:0,poured});
        seen.add(key(p.x,p.y));
      }
      queue.sort((a,b)=>a.x-b.x || a.y-b.y);
      for (const cell of queue) {
        const {x,y,distance}=cell, id=key(x,y);
        const cooled=kind==='lava' && touchesWater(cell);
        if (cooled) cell.kind=distance ? 'stone' : 'obsidian';
        const previous=result.get(id);
        if ((distance || poured || cooled) && (!previous || previous.distance>distance)) result.set(id,cell);
        if (cooled || distance===limit) continue;
        const h=kind==='water' && !distance && !poured ? 0 : at(x,y).elev;
        for (const [dx,dy] of directions) {
          const nx=x+dx, ny=y+dy, next=key(nx,ny);
          if (seen.has(next) || buckets.has(next) || TinymistVillage.terrainProtected(nx,ny)) continue;
          const t=at(nx,ny);
          if (!t || t.caveDepth || t.elev>h || t.prop || t.slope || t.terrain?.placed?.length || source(t)) continue;
          if (!poured && !t.terrain?.dug) continue;
          seen.add(next);
          queue.push({x:nx,y:ny,kind,distance:distance+1,dx,dy,poured:false});
        }
      }
    }

    // A poured stream can continue over bare ground after sharing a stretch
    // of channel with a natural stream. Keep their searches independent.
    spread('water',true,water);
    spread('water',false,water);
    for (const t of water.values()) findSprings(t);
    spread('lava',true,lava);
    spread('lava',false,lava);
    return [...new Map([...water,...lava]).values()];
  }

  return { source, solve };
})();
