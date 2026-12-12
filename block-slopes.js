// Natural cuts are part of the unedited terrain. Mirrored by tinymist.slope_at.
// x,y is the highest cut block, dx,dy points downhill and i counts from 1.
const TinymistSlopes = (() => {
  const { depth, open, vein, stairs } = TinymistCaves;
  const stride = 3000000;
  const dirs = [[1,0],[0,1],[-1,0],[0,-1]];

  function roll(x, y, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = (h ^ (h >>> 13)) * 1274126177;
    return (h ^ (h >>> 16)) >>> 24;
  }

  function deep(x, y, landing) {
    // Drop the lowest block in a chamber with a full ring of walkable
    // neighbors. Even a narrow passage through that chamber stays connected.
    const sy = y - stride;
    const gx = Math.floor((x + 7) / 13), gy = Math.floor((sy + 7) / 13);
    const starter = gx === 1 && gy === 1;
    const cx = starter ? 13 : gx * 13 - 1, cy = gy * 13 - 1 + stride;
    if (Math.abs(x-cx) + Math.abs(y-cy) > 1 || Math.abs(cx) > 999998 || Math.abs(cy-stride) > 999998) return null;
    const r = roll(gx,gy,865);
    if (!starter && !stairs(cx,cy) &&
        (r >= 64 || (Math.abs(cx) <= 24 && Math.abs(cy-stride) <= 24) || vein(cx,cy))) return null;
    for (let k=0; k<4; k++) {
      const [dx,dy] = dirs[starter ? 0 : (r+k)%4];
      if (!open(cx-2*dx,cy-2*dy) || vein(cx-dx,cy-dy)) continue;
      const i = 2 + (x-cx)*dx + (y-cy)*dy;
      if (x !== cx+(i-2)*dx || y !== cy+(i-2)*dy || landing !== (i === 3)) return null;
      return { x:cx-dx, y:cy-dy, dx, dy, i };
    }
    return null;
  }

  function through(x,y) {
    return open(x,y) && deep(x,y,false)?.i !== 2;
  }

  function top(x, y, surface, landing) {
    // The east road forks at H-1. Both arms share the first two treads.
    // The northern arm remains usable beside the old east-side trenches.
    if (x===12 && y===(landing ? -2 : -1)) {
      return { x:11, y:0, dx:0, dy:-1, i:landing ? 4 : 3, turn:true };
    }
    // One possible cut per patch. Both ends, including the approach and the
    // first underground block, stay inside the patch even after rotation.
    const gx = Math.floor((x+2)/6), gy = Math.floor((y+2)/6);
    const east = gx === 2 && gy === 0;
    const south = gx === 0 && gy === 2;
    const r = roll(gx,gy,864);
    const cx = east ? 12 : south ? 0 : 6*gx + (r & 1);
    const cy = east ? 0 : south ? 11 : 6*gy + ((r>>1) & 1);
    if (!east && !south && Math.abs(cx) <= 16 && Math.abs(cy) <= 16) return null;
    const ax = Math.abs(x-cx), ay = Math.abs(y-cy);
    if ((ax && ay) || (landing ? ax+ay !== 2 : ax+ay > 1) ||
        Math.abs(cx) > 999998 || Math.abs(cy) > 999998) return null;
    for (let k=0; k<4; k++) {
      const [dx,dy] = dirs[east ? 0 : south ? 1 : ((r>>2)+k)%4];
      const lx = cx + 2*dx, ly = cy + 2*dy + stride;
      if (!open(lx,ly) || deep(lx,ly,false)) continue;
      if (!east && !south) {
        // Walking backwards on the bottom block climbs out. If this
        // replaces an open edge, leave a walkable detour around it.
        const back = through(lx-dx,ly-dy);
        let clear = !back && through(lx+dx,ly+dy);
        for (const sign of [-1,1]) {
          if (clear) break;
          const sx = lx + sign*dy, sy = ly - sign*dx;
          clear = through(sx,sy) && (!back || through(sx-dx,sy-dy));
        }
        if (!clear) continue;
        const approach = surface(cx-2*dx,cy-2*dy);
        if (approach.elev !== 1) continue;
        let dry = surface(lx,ly-stride).elev > 0;
        for (let s=-1; s<=1 && dry; s++) {
          const u = cx + s*dx, v = cy + s*dy, t = surface(u,v);
          // Keep the original cave cuts when the forest grows or recedes.
          dry = !(t.slopeObstacle ?? t.prop) && t.elev > 0 &&
            surface(u-dy,v+dx).elev > 0 && surface(u+dy,v-dx).elev > 0;
        }
        if (!dry) continue;
      }
      const i = 2 + (x-cx)*dx + (y-cy)*dy;
      if (x !== cx+(i-2)*dx || y !== cy+(i-2)*dy || landing !== (i === 4)) return null;
      return { x:cx-dx, y:cy-dy, dx, dy, i };
    }
    return null;
  }

  function slope(x,y,surface) {
    const d = depth(y);
    if (!d) return top(x,y,surface,false);
    return d === 1 ? deep(x,y,false) : null;
  }
  function landing(x,y,surface) {
    const d = depth(y);
    if (!d) return false;
    return !!(d === 1 ? top(x,y-stride,surface,true) : deep(x,y-stride,true));
  }
  // Indices start at zero on the first tread. Negative indices extend
  // onto the approach. At a bend dx/dy describe the outgoing direction.
  function block(s,index,get) {
    if (s.turn) return get(s.x+Math.min(index,1),s.y-Math.max(0,index-1));
    return get(s.x+index*s.dx,s.y+index*s.dy);
  }
  function ends(s,n,get) {
    const last=block(s,n-1,get);
    if (s.x===11 && s.y===0 && s.i<3) return [last,get(12,-1)];
    return [last];
  }
  return { slope, landing, block, ends };
})();
