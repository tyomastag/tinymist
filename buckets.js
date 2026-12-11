// Buckets live in the regular bag and follow the same loot and trade rules.
// Only the empty one is craftable. Save sources, never the derived currents.
const TinymistBuckets = (() => {
  const recipe = { id:'bucket', cat:'tool', rank:'C', stars:1, icon:'bucket', name:'Iron Bucket',
    desc:'Carry water or lava. Try the south pond or the spring at −11, 1.', cost:{iron:2,wood:1}, unlock:[] };
  const full = {
    water_bucket:{id:'water_bucket', name:'Water Bucket', rank:'C',
      desc:'Pour on bare ground. Water spreads up to six blocks and cools lava.'},
    lava_bucket:{id:'lava_bucket', name:'Lava Bucket', rank:'B',
      desc:'Pour on bare ground. Lava spreads up to three blocks. Cool the source with water to form obsidian.'}
  };
  const icon = id => id==='bucket' ? 'empty' : id==='water_bucket' ? 'water' : id==='lava_bucket' ? 'lava' : null;
  const wet = kind => kind==='water' || kind==='lava';
  const cooled = t => t.liquid?.kind==='stone' || t.liquid?.kind==='obsidian';
  const key = t => t.x+','+t.y;
  function natural(t) {
    return t.vent ? 'lava' : TinymistFluid.source(t);
  }
  function spring(t) {
    const kind=natural(t);
    t.liquid=kind==='lava' ? {kind,distance:0,dx:0,dy:0,poured:false} : null;
    t.flooded=kind==='lava';
  }
  function kindAt(t) {
    return t.liquid?.kind || natural(t);
  }
  function canPour(t) {
    return !t.slope && !t.caveDepth && !t.prop && !kindAt(t) && !t.terrain?.placed?.length &&
      !TinymistVillage.terrainProtected(t.x,t.y);
  }
  function canScoop(t) {
    return wet(kindAt(t)) && !t.liquid?.distance;
  }

  function create(get) {
    const pours=new Map(), cooldowns=new Map();
    const active=new Set();
    function save() {
      const now=Date.now();
      for (const [k,until] of cooldowns) if (until<=now) cooldowns.delete(k);
      return {pours:[...pours.values()],cooldowns:[...cooldowns]};
    }
    function load(data) {
      for (const row of data?.pours || []) pours.set(key(row),row);
      for (const [k,until] of data?.cooldowns || []) cooldowns.set(k,until);
    }

    // Shared sessions use the authoritative footprint even when its source is
    // outside the explored map. Keep an existing wave's clock across polls.
    function apply(rows,animate) {
      const next=new Set(), now=performance.now();
      for (const row of rows) {
        const t=get(row.x,row.y), prior=t.liquid;
        const same=prior && prior.kind===row.kind && prior.distance===row.distance;
        const delay=row.kind==='water' ? 115 : 230;
        t.liquid={...row,readyAt:row.readyAt || 0,
          start:same ? prior.start : animate ? now+row.distance*delay : 0};
        t.flooded=wet(row.kind);
        next.add(t);
      }
      for (const t of active) if (!next.has(t)) spring(t);
      active.clear();
      for (const t of next) active.add(t);
    }
    function solve(edited,animate) {
      const rows=TinymistFluid.solve({edited,pours:pours.values(),get});
      for (const row of rows) row.readyAt=cooldowns.get(key(row)) || 0;
      apply(rows,animate);
    }
    function dam(t) {
      pours.delete(key(t));
      spring(t);
    }
    function act(t,action,id,player,tier,grant) {
      const k=key(t), kind=kindAt(t);
      const distance=Math.max(Math.abs(player.x-t.x),Math.abs(player.y-t.y));
      if (distance>1) return false;
      const bag=player.items;
      const swap=(from,to)=>{
        bag[from]--;
        bag[to]=(bag[to]||0)+1;
      };
      if (action==='scoop' && bag.bucket>0 && canScoop(t)) {
        swap('bucket',kind+'_bucket');
        pours.delete(k);
      } else if (action==='pour' && distance===1 && canPour(t) && Object.hasOwn(full,id) && bag[id]>0) {
        swap(id,'bucket');
        pours.set(k,{x:t.x,y:t.y,kind:icon(id)});
      } else if (action==='quarry' && cooled(t) && tier>=(kind==='stone' ? 1 : 2) &&
          !(cooldowns.get(k)>Date.now())) {
        cooldowns.set(k,Date.now()+45000);
        if (t.liquid.poured) pours.delete(k);
        grant(kind,1);
      } else return false;
      return true;
    }
    return {save,load,solve,apply,dam,act};
  }

  // Propagation is immediate for collision checks. Only the leading edge
  // is animated, so different frame rates never change a stream's reach.
  function progress(t,time) {
    const f=t.liquid;
    if (!time || !f?.start) return 1;
    return Math.max(0,Math.min(1,(time*1000-f.start)/(f.kind==='water' ? 125 : 245)));
  }
  function draw(c,t,left,top,w,h,time,neighbors) {
    const fraction=progress(t,time);
    if (!fraction) return;
    if (fraction<1) {
      const {dx,dy}=t.liquid;
      c.save();
      c.beginPath();
      c.rect(left+(dx<0 ? 1-fraction : 0)*w,top+(dy<0 ? 1-fraction : 0)*h,
        w*(dx ? fraction : 1),h*(dy ? fraction : 1));
      c.clip();
      c.globalAlpha*=Math.min(1,fraction*3);
    }
    TinymistFluidView.draw(c,t,left,top,w,h,time,neighbors);
    if (fraction<1) c.restore();
  }

  return {recipe,full,icon,cooled,kindAt,canScoop,canPour,create,spring,progress,draw};
})();
