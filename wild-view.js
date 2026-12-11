// The same trail of flowers and pebbles greets a returning explorer.
const TinymistWild = (() => {
  const meadow = new Set([3,4,5,6,7,8,9,10,11,12,13]);
  const marsh = new Set([4,5,10,11,13]);
  const masonry = new Set([20,22,23]);
  const parched = new Set([17,18,21]);
  const blossom = {
    3:'#ffd277', 4:'#ffdbc1', 5:'#73f7d8', 6:'#ffad57', 7:'#c8f2ef', 8:'#d0b3f8',
    9:'#e5786c', 10:'#cec279', 11:'#ff9d87', 12:'#ff867e', 13:'#a5eefb'
  };
  const shadow='#1018205c', light='#fff5d674';

  function patch(c,color,points) {
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fillStyle=color;
    c.fill();
  }

  function gleam(c,x,y,r,color) {
    patch(c,color,[x,y-r,x+.8,y-.6,x+r*.85,y,x+.8,y+.6,x,y+r,x-.8,y+.6,x-r*.85,y,x-.8,y-.6]);
  }

  function tuft(c,t,time,s) {
    const id=t.biome.id, wind=Math.sin(time*1.9+t.x*.8+t.y*.35);
    const stem=1.6*wind;
    const leaf=id===6 || id===12 ? '#dbab57' : marsh.has(id) ? '#80bf9b' : '#a9ce71';
    const bloom=s<.145 || (id===12 && s>.5);
    patch(c,shadow,[-7,1,-1,-1,8,1,3,3,-4,2]);
    patch(c,'#172728ab',[-3,1,-7+stem,-5,-3,-4,-1,-2,stem-1,-9,2,-3,7+stem,-5,3,1]);
    patch(c,leaf,[-3,0,-6+stem,-6,-2,-3,-1,0,stem,-8,1,0,5+stem,-4,3,0]);
    if (bloom) {
      patch(c,blossom[id],[stem-3,-8,stem-3,-11,stem,-10,stem+3,-12,stem+3,-8,stem,-6]);
      c.fillStyle='#ffefb0'; c.fillRect(stem-1,-9,2,2);
    }
    if (marsh.has(id) && s<.23) {
      const x=5+wind*3, y=-11+Math.sin(time*1.4+t.x)*2.5;
      c.fillStyle='#80ffe52e'; c.beginPath(); c.arc(x,y,3.8,0,Math.PI*2); c.fill();
      c.fillStyle='#cffff0'; c.fillRect(x-1,y-1,2,2);
    } else if (bloom && s<.05 && !t.prop) {
      // A tiny moth hovers above a few flower heads.
      const x=3*Math.sin(time*1.7+t.y), y=-14+2*Math.cos(time*2.7+t.x);
      const wing=1.5+Math.sin(time*11+t.y);
      patch(c,'#ffe8a6',[x,y,x-wing-1,y-3,x-wing,y,x,y+1,x+wing,y,x+wing+1,y-3]);
      c.fillStyle='#594837'; c.fillRect(x-.65,y-.8,1.3,2.4);
    }
  }

  function coast(c,neighbor,x,y,angle,length,wave) {
    if (!neighbor || neighbor.elev<=0) return;
    c.save(); c.translate(x,y); c.rotate(angle);
    const h=5+wave, k=5+(neighbor.detailSeed*61%17);
    patch(c,'#75ead33d',[0,0,length,0,length,6,k+18,h+3,k+9,h,k,h+4,0,6]);
    patch(c,'#d7fdea88',[k-3,h,k+8,h-2,k+20,h,k+12,h+1,k+8,h,k,h+2]);
    c.restore();
  }

  function water(c,t,time,s,neighbors) {
    const wave=1.4*Math.sin(time*1.7+t.x*.9+t.y*1.1);
    coast(c,neighbors.n,0,0,0,48,wave);
    coast(c,neighbors.e,48,0,Math.PI/2,44,wave);
    coast(c,neighbors.s,48,44,Math.PI,48,wave);
    coast(c,neighbors.w,0,44,-Math.PI/2,44,wave);
    c.translate(13+s*153%21,14+s*237%17+wave*.6);
    if (t.biome.id!==2 && s<.17 && !t.prop) {
      // Cupped lily pads with a notch and a floating blossom.
      patch(c,shadow,[-10,1,-4,-3,5,-3,9,1,5,6,-5,5]);
      patch(c,'#78a965',[-10,0,-5,-4,4,-4,8,-1,1,0,7,2,3,4,-6,3]);
      patch(c,'#a8cd74',[-10,0,-5,-4,4,-4,0,-2,-4,-2]);
      if (s<.09) patch(c,'#ffc6cd',[-5,-1,-7,-5,-4,-4,-2,-8,0,-4,3,-5,1,-1,-2,0]);
    } else if (s<.67) {
      const k=5+(s*35%8);
      patch(c,'#98e6dc6b',[-k,0,-3,-1,2,0,k,-1,k-3,1,1,2,-4,1]);
      if (s<.32 && wave>0) gleam(c,4,-4,1+wave*1.6,'#defff5c9');
    }
  }

  function stones(c,id,s) {
    if (parched.has(id) && s<.11) {
      patch(c,shadow,[-9,0,-1,-1,7,0,4,2,-6,2]);
      patch(c,'#664236',[-2,1,-7,-4,-7,-7,-5,-4,-1,-2,-2,-9,1,-4,7,-7,4,-3,1,1]);
      patch(c,'#efc37a',[-4,-3,-9,-5,-5,-5,-2,-4,-4,-8,0,-5,2,-8,1,-2,7,-4,2,0]);
    } else if (parched.has(id)) {
      patch(c,'#ffecb856',[-10,-4,-1,-5,9,-3,1,-3,-3,-2]);
      patch(c,shadow,[-4,1,5,0,12,2,5,2]);
      if (id===18 && s<.28) gleam(c,-5,0,3,'#fff6d0');
    } else if (masonry.has(id)) {
      patch(c,shadow,[-10,-3,-2,-6,9,-4,7,3,-8,3]);
      patch(c,'#d2d3b56b',[-10,-4,-2,-7,8,-5,5,0,-7,1]);
      patch(c,shadow,[1,-6,-3,-2,0,-3,0,2,2,-3,0,-3]);
    } else if (id>=29) {
      // Low blue hollows on the lee side of a drift.
      patch(c,'#44608855',[-10,-1,-4,-1,2,-5,10,-4,2,-2,-1,1,-8,1]);
      patch(c,'#f3ffffab',[-10,-2,-5,-5,1,-6,9,-5,1,-5,-4,-2]);
      if (s<.2) gleam(c,6,2,3.8,'#fff');
    } else if (s<.27) {
      patch(c,shadow,[-11,-2,-6,-3,-2,0,7,-4,11,-4,2,1,7,6,0,2,-3,3,-7,-2]);
      if (id===19 || id===24) patch(c,'#ff8b57',[-9,-2,-6,-3,-2,0,6,-3,-3,2,-6,-2]);
      if (id===16 || id===26) gleam(c,3,-3,3,'#a4efff');
    } else {
      patch(c,shadow,[-10,0,-7,-5,0,-6,3,0,-1,3,-9,2]);
      patch(c,light,[-10,-1,-7,-6,-1,-6,1,-4,-6,-3,-7,0]);
      patch(c,shadow,[4,1,7,-2,11,1,8,3]);
      patch(c,light,[4,1,7,-3,10,-1,7,-1]);
    }
  }

  function ground(c,t,left,top,width,height,time,neighbors) {
    const id=t.biome.id, s=t.detailSeed;
    if (!t.biome.water && s>.85) return;
    c.save(); c.translate(left,top); c.scale(width/48,height/44);
    if (t.biome.water) {
      water(c,t,time,s,neighbors);
    } else {
      // Offset the cluster from the prop anchor, keeping the center free on busy tiles.
      const x=t.prop ? 12 : 13+(s*373%22);
      const y=t.prop ? 34 : 20+(s*179%16);
      if (s*31%1<.5) { c.translate(48,0); c.scale(-1,1); }
      if (!t.prop && meadow.has(id) && s<.25) {
        const k=x<24 ? 30 : 14, h=y<27 ? 33 : 17;
        const leaf=marsh.has(id) ? '#80bf9b' : '#d7e18899';
        patch(c,'#17142727',[k-14,h,k-3,h-5,k+12,h-2,k+13,h+3,k-5,h+5]);
        patch(c,leaf,[k-7,h,k-10,h-4,k-7,h-3,k-5,h-7,k-6,h,k+4,h+1,k+1,h-3,k+4,h-1,k+8,h-3,k+6,h+1]);
      } else if (s<.52) {
        const k=x<24 ? 35 : 9, h=y<27 ? 35 : 10;
        patch(c,'#09101a30',[k-6,h,k-1,h-2,k+4,h,k,h+1]);
        c.fillStyle='#fff7bd57'; c.fillRect(k+5,h-3,3,1.5);
      }
      if (s>.62) {
        patch(c,shadow,[x-4,y,x-1,y-2,x+4,y,x,y+1]);
        c.fillStyle=light; c.fillRect(x-2,y-2,3,1.5);
      } else {
        c.translate(x,y);
        const size=.68+(s*113%.39);
        c.scale(size,size);
        if (meadow.has(id)) tuft(c,t,time,s);
        else stones(c,id,s);
      }
    }
    c.restore();
  }

  // A continuous dark seam separates each exposed layer. Frost overhangs stone,
  // while roots cut through the upper band of grassy soil.
  function face(c,t,left,top,width,depth) {
    if (depth<5) return;
    const s=t.detailSeed, id=t.biome.id;
    const rows=Math.max(1,Math.round(depth/12)), h=depth/rows;
    c.save(); c.translate(left,top); c.scale(width/48,1);
    for (let i=0;i<rows;i++) {
      const x=11+(s*97+i*17)%24;
      patch(c,'#ffedcb32',[0,1,x,0,48,2,48,h*.53,x+4,h*.3,x-12,h*.52,0,h*.36]);
      patch(c,'#090b0d7a',[x-4,0,x+1,h*.46,x+9,h*.31,x+2,h*.6,x+4,h,x,h,x-1,h*.6]);
      c.fillStyle='#090b0da8'; c.fillRect(0,h-1.6,48,1.6);
      if (!i && id>=29) patch(c,'#c7eaf0b5',[0,1,48,1,48,4,x+6,3,x+4,h*.83,x+2,4,12,3,9,h*.6,5,3,0,4]);
      if (!i && meadow.has(id)) patch(c,t.biome.lip,[x-9,1,x+8,1,x+7,4,x+3,3,x+1,h*.75,x-1,4,x-6,5]);
      c.translate(0,h);
    }
    c.restore();
  }
  // Three tiers of branches. A gentle bend near the crown leaves the
  // trunk rooted even on steep slopes and when the camera is zoomed in.
  function pine(c,t,x,y,time) {
    const seed=t.prop.seed, snow=t.prop.type==='snowpine', autumn=t.biome.id===6;
    const dark=autumn ? '#62372c' : '#173332';
    const needles=autumn ? '#bd632f' : snow ? '#476572' : '#30704f';
    const tips=autumn ? '#ffc25e' : snow ? '#eafaff' : '#7fb269';
    c.save();
    c.translate(x,y);
    const scale=.9+.26*seed;
    c.scale(scale,scale);
    c.strokeStyle='#101b1c'; c.lineWidth=1.8;
    c.fillStyle='#755039'; c.fillRect(-3,-13,6,18); c.strokeRect(-3,-13,6,18);
    c.transform(1,0,.033*Math.sin(time*1.6+t.y*.3+t.x*.7),1,0,0);
    for (let i=0;i<3;i++) {
      const w=16-i*3;
      c.translate(0,i ? -10 : -2);
      patch(c,dark,[0,-19,w,-1,w*.62,-2,w*.68,1,1,-1,-5,2,-5,-1,-w,0]);
      c.stroke();
      patch(c,needles,[0,-17,w*.78,-4,w*.36,-6,1,-3,2,-6,-5,-3,-5,-5,-w*.75,-3]);
      patch(c,tips,[0,-17,w*.6,-7,w*.08,-9,-3,-6,-3,-8,-w*.63,-5]);
      if (snow) patch(c,'#bcdde8',[-w*.84,-3,-5,-6,0,-9,4,-7,w*.78,-4,4,-4,1,-6,-5,-3]);
    }
    c.restore();
  }

  // Local climate changes the direction, color and weight of the particles.
  function drift(c,particles,t,w,h,time) {
    const id=t.biome.id;
    const frost=id>=29, embers=id===19 || id===24 || t.caveDepth===2;
    const leaves=id===6 || id===8 || id===12;
    const color=frost ? '#f5ffff' : embers ? '#ffae57' : leaves ? '#ffc15d' : '#bcf9b4';
    c.save();
    c.fillStyle=color;
    for (const p of particles) {
      const phase=time*(.7+p.size*.28)+p.phase;
      const wind=Math.sin(phase*1.4);
      const x=((p.x+time*p.vx+2)%1+1)%1*w+wind*(leaves ? 15 : 6);
      const rate=frost ? .068 : embers ? -.035 : leaves ? .033 : p.vy;
      const y=((p.y+time*rate*(p.size*.5+.35))%1+1)%1*h;
      c.globalAlpha=(frost ? .77 : leaves || embers ? .6 : .32)*(.64+.36*Math.sin(phase));
      if (leaves) {
        const a=3*Math.cos(phase*2);
        patch(c,color,[x-a,y-2,x+a,y-1,x+a,y+3,x,y+1]);
      } else {
        c.beginPath(); c.arc(x,y,p.size*(frost ? .9 : .7),0,Math.PI*2); c.fill();
      }
    }
    c.restore();
  }

  // A shaded relief map, clipped to known cells. Lighting from the northwest
  // makes the direction of a climb visible even within a single biome.
  function atlas(player,lookup,isWater,isCut) {
    const map=document.createElement('canvas');
    map.width=660; map.height=460; map.className='cave-chart';
    map.setAttribute('role','img');
    map.setAttribute('aria-label','Known terrain around you. North is up. Gold chevrons mark cave trails.');
    const c=map.getContext('2d');
    c.scale(2,2);
    c.fillStyle='#0f1419'; c.fillRect(0,0,330,230);
    const routes=[];
    for (let dy=-11;dy<=11;dy++) for (let dx=-16;dx<=16;dx++) {
      const t=lookup(player.x+dx,player.y+dy);
      if (!t?.discovered) continue;
      const x=160+dx*10, y=110+dy*10;
      const pool=isWater(t);
      c.fillStyle=pool ? '#3594ad' : t.road ? '#d3b784' : t.settlement ? '#4b4d57' : t.biome.top;
      c.fillRect(x,y,10,10);
      if (!pool) {
        const north=lookup(t.x,t.y-1), west=lookup(t.x-1,t.y);
        c.fillStyle='rgba(243,249,255,'+Math.min(.3,Math.max(0,t.elev-1)*.04)+')';
        c.fillRect(x,y,10,10);
        if (north?.discovered && north.elev!==t.elev) {
          c.fillStyle=north.elev>t.elev ? '#050816a1' : '#fffad880';
          c.fillRect(x,y,10,2);
        }
        if (west?.discovered && west.elev!==t.elev) {
          c.fillStyle=west.elev>t.elev ? '#050816a1' : '#fffad880';
          c.fillRect(x,y,2,10);
        }
        if (t.prop?.type==='pine' || t.prop?.type==='snowpine') patch(c,'#173332',[x+2,y+8,x+5,y+2,x+8,y+8]);
        if (t.slope?.i===1 || isCut(t)) routes.push([x,y]);
      }
    }
    for (const [x,y] of routes) {
      c.fillStyle='#151719'; c.fillRect(x,y,10,10);
      patch(c,'#f4c96b',[x+1,y+2,x+5,y+5,x+9,y+2,x+9,y+5,x+5,y+9,x+1,y+5]);
    }
    c.strokeStyle='#090b0d'; c.lineWidth=2; c.fillStyle='#fff9e0';
    c.beginPath(); c.arc(165,115,5,0,2*Math.PI); c.fill(); c.stroke();
    return map;
  }

  return { ground, face, pine, drift, atlas };
})();
