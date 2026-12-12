// A single projection for the surface, cut faces, and tunnels. The same draw
// list is used for picking, including exposed blocks on the far side of a slope.
const TinymistWindow = (() => {
  const clamp = x => Math.min(1,Math.max(0,x));
  const ease = x => clamp(x)**2 * (3 - 2*clamp(x));

  function depthAt(t) {
    const { cut, inPit } = TinymistDelve;
    if (t.caveDepth) return -t.elev/3;
    if (t.slope || cut(t)) return clamp((1-t.elev)/4);
    if (inPit(t) && !t.flooded) return Math.min(.45,clamp((1-t.elev)/5));
    return 0;
  }

  // The top of a tall column can project several rows away from its foot.
  // Pin a target to each exposed wall, leaving open tunnels directly tappable.
  function pitWalls(hero, lookup, offset, width, height) {
    const { stride, cut, inPit } = TinymistDelve;
    const walls=[];
    if (hero.caveDepth || !inPit(hero)) return walls;
    const floor=hero.y*height+height/2-offset(hero);
    for (const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
      const t=lookup(hero.x+dx,hero.y+dy);
      if (!t?.discovered || !TinymistDelve.pitStep(hero,t)?.remaining) continue;
      const cave=cut(hero) && lookup(t.x,t.y+stride);
      const tunnel=cave?.discovered && TinymistDelve.joins(hero,cave,dx,dy,lookup);
      // Share the edge between tunnel tiles without covering either center.
      const radius=tunnel ? 1.5 : 1;
      const x=(hero.x+.5+dx*radius)*width;
      const y=floor+dy*radius*height+(tunnel ? offset(hero)-offset(cave) : 0);
      const half=tunnel ? 18 : height/2;
      // The north face is visible from its rim all the way down to the player.
      const top=dy<0 && !tunnel ? t.y*height-offset(t) : y-half;
      walls.push({t,radius,x,y,top,bottom:y+half,halfWidth:tunnel ? 18 : width/2});
    }
    return walls;
  }

  function wallAt(walls, x, y) {
    return walls.find(w=>Math.abs(x-w.x)<w.halfWidth && y>=w.top && y<w.bottom)?.t;
  }
  function frame({player,level,x0,x1,y0,y1,lookup,roof,crossRange}) {
    const { stride, localY, length, cut, openings, inPit, stairway } = TinymistDelve;
    const layers=[[],[],[]], rims=[], holes=new Map(), caps=new Map();
    const seen=new Set(), hero=lookup(player.x,player.y);
    const distance = t => Math.hypot(t.x-player.renderX,localY(t.y)-player.renderY);
    // Keep both ends in view near a descent. Distant cuts stay small, so
    // exploring one tunnel doesn't disclose others through intact ground.
    function expose(t) {
      const above=t.caveDepth || 0;
      if (above>(hero.caveDepth||0) && !hero.slope) return;
      const s=t.slope, n=s ? length(s) : 1;
      const last=s ? TinymistSlopes.block(s,n-1,lookup) : t;
      if (!last?.discovered || (s && !last.slope) || seen.has(last)) return;
      const approach=above ? ease((level-above+.6)/.6)*ease((level*13-distance(t))/3) : 1;
      if (!approach) return;
      seen.add(last);
      const centers=openings(last,lookup);
      const handCut=s ? null : stairway(t,lookup);
      const near=Math.max(...centers.map(b=>b ? 1-ease((distance(b)-1)/3.3) : 0),0);
      const retreat=ease(level-above-1);
      const visible=approach*(1-retreat)*Math.max(near,1-ease(level-above));
      if (visible<=.01) return;
      for (let i=s?-2:0; i<(s?n:handCut.length); i++) {
        const part=s ? TinymistSlopes.block(s,i,lookup) : handCut[i];
        if (!part?.discovered || (i>=0 && s && !part.slope)) continue;
        // Don't cover the hero when the tunnel also passes under the cut.
        const under=(hero.caveDepth||0)>above && distance(part)<.8 && !hero.slope;
        const strength=i===-2 ? .72 : 1;
        const alpha=strength*(under ? visible*ease(distance(part)/.8) : visible);
        if (alpha>.02) caps.set(part,Math.max(caps.get(part)||0,alpha));
      }
      for (const b of centers) {
        if (!b?.discovered || b.rock) continue;
        for (let dy=-2;dy<=2;dy++) for (let dx=-2;dx<=2;dx++) {
          const u=lookup(b.x+dx,b.y+dy);
          if (!u?.discovered) continue;
          const forward=s ? dx*s.dx+dy*s.dy : 0;
          if (forward<0) continue;
          const r=Math.hypot(dx,dy);
          const light=r===0 ? 1 : r<=1 ? (forward>0 ? .72 : .34) : r<=2 ? .14 : 0;
          if (light) holes.set(u, Math.max(holes.get(u)||0,light*approach*(1-retreat)));
        }
      }
    }

    // At fixed sum = x + sy, screen x is proportional to sum - 2*sy.
    // Walk the diagonals back to front, breaking ties by ascending local y
    // just as a stable sort of the old row scan did. The caller pads both
    // horizontal edges for tall props and the light around cave entrances.
    const min=crossRange?.min ?? x0-y1, max=crossRange?.max ?? x1-y0;
    for (let d=0;d<=2;d++) {
      if (d>level+1.01 && d>(hero.caveDepth||0)+1) break;
      const entrances=[];
      let edgePit=false;
      for (let sum=x0+y0;sum<=x1+y1;sum++) {
        const from=Math.max(y0,sum-x1,Math.ceil((sum-max)/2));
        const to=Math.min(y1,sum-x0,Math.floor((sum-min)/2));
        for (let sy=from;sy<=to;sy++) {
          const x=sum-sy, t=lookup(x,sy+stride*d);
          if (!t) continue;
          if (!d && crossRange && (x-sy===min || x-sy===max) && inPit(t)) edgePit=true;
          if (!t.discovered) continue;
          layers[d].push(t);
          if (t.slope || cut(t)) entrances.push(t);
        }
      }
      // Hand-dug stairs can be longer than the padding. If a trench crosses
      // the edge, find its lower end without drawing the offscreen columns.
      if (edgePit) {
        for (let sy=y0;sy<=y1;sy++) for (let x=x0;x<=x1;x++) {
          if (x-sy>=min && x-sy<=max) continue;
          const t=lookup(x,sy);
          if (t?.discovered && cut(t)) entrances.push(t);
        }
      }
      // The first tread encountered controls a slope's fade during descent.
      entrances.sort((a,b)=>a.y-b.y || a.x-b.x);
      for (const t of entrances) expose(t);
    }
    const items=[], solid=new Set(), pickable=new Set();
    function add(t,alpha) {
      if (alpha<=.02) return;
      items.push({t,alpha});
      const reachable=(t.caveDepth||0)===(hero.caveDepth||0) &&
        Math.max(Math.abs(t.x-hero.x),Math.abs(t.y-hero.y))<=1;
      if (alpha>.48 || t===hero) solid.add(t);
      if (alpha>.48 || reachable) pickable.add(t);
    }
    for (let d=0;d<layers.length;d++) {
      const fade=ease(level-d);
      const fill=1-fade*(roof ? .85 : 1);
      for (const t of layers[d]) {
        const cap=caps.get(t);
        // Raised foreground columns must not hide a dug step or intercept
        // a tap on it. Keep exposed footholds opaque as the roof fades.
        if (d===0 && inPit(t) && !t.flooded && !hero.caveDepth && distance(t)<5) {
          rims.push({t,alpha:1});
          continue;
        }
        if (cap && (t.slope || cut(t) || level>d+.3)) {
          rims.push({t,alpha:cap});
          continue;
        }
        let alpha=fill;
        if (d>level) {
          const progress=clamp(level-d+1);
          // The roof peels back around the moving character rather than
          // fading the entire explored underground map in at once.
          const reveal=ease((progress-.19)*1.55)*ease((progress*13-distance(t))/3);
          alpha=Math.max(holes.get(t)||0,reveal);
        }
        if (cap) alpha=Math.max(alpha,cap);
        if (t===hero) alpha=1;
        if (d<(hero.caveDepth||0) && !cap && !roof && level>=d+1) alpha=0;
        // Translucent foreground blocks leave the trench visible.
        if (d===(hero.caveDepth||0) && t.elev>hero.elev+1 && t.x+localY(t.y)>hero.x+localY(hero.y) &&
            Math.abs(t.x-hero.x)<=1 && localY(t.y)-localY(hero.y)<=2) alpha*=.35;
        add(t,alpha);
      }
    }
    for (const {t,alpha} of rims) add(t,alpha);
    return { items,solid,pickable,holes,caps };
  }
  return { depthAt, frame, pitWalls, wallAt };
})();
