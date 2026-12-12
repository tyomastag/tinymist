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
    const bloom=s<.075 || (id===12 && s>.24);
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
      if (s<.07) gleam(c,6,2,3.8,'#fff');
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

  // The paint is anchored to the map. Broad bands of light continue
  // across tile boundaries and remain still under a moving camera.
  let washes;
  function wash(c,x,y) {
    if (!washes) {
      const canvas=document.createElement('canvas');
      canvas.width=48*11; canvas.height=44*11;
      const p=canvas.getContext('2d');
      for (let i=0;i<36;i++) {
        const u=(i*163.7)%528, v=(i*83.3)%484, r=28+(i*31.7)%67;
        const tint=i%3 ? '#0c1027' : '#f0d483';
        for(const dx of [-528,0,528]) for(const dy of [-484,0,484]) {
          const a=u+dx,b=v+dy;
          if(a<-r || b<-r || a>528+r || b>484+r) continue;
          const g=p.createRadialGradient(a,b,0,a,b,r);
          g.addColorStop(0,tint+(i%3 ? '39' : '21'));
          g.addColorStop(1,tint+'00');
          p.fillStyle=g;
          p.fillRect(a-r,b-r,r*2,r*2);
        }
      }
      // Glancing strokes follow the contours between the larger washes.
      for (let i=0;i<110;i++) {
        const x=12+(i*673.3)%502, y=8+(i*397.23)%466;
        const w=2+i%8;
        patch(p, i%3 ? '#14142b26' : '#f6d79d1c',[x-w,y+1,x,y-2,x+w,y-2,x+1,y+1]);
      }
      washes=c.createPattern(canvas,'repeat');
    }
    c.fillStyle=washes;
    c.fillRect(x-.5,y-.5,49,45);
  }

  // Every material keeps the same square footprint and northwest bevel.
  const veins={ iron:'#eca566', crystal:'#87faf0', coal:'#23232c', obsidian:'#b49af5' };
  function block(c,t,x,y,id) {
    const s=t.detailSeed, shadow='#161625a8', glint='#fff1cf4a';
    c.save(); c.translate(x,y);
    c.lineJoin='round';
    patch(c,'#21152d26',[0,0,48,0,48,44,0,44]);
    patch(c,shadow,[0,43,33,40,36,41,46,40,47,19,44,17,47,0,48,0,48,44,0,44]);
    patch(c,glint,[0,44,0,0,48,0,41,3,28,2,23,4,19,2,3,3,2,23,4,26]);
    if (id==='bld_glass') {
      patch(c,'#97fff73d',[2,18,18,2,34,2,3,33]);
      patch(c,'#c7ffef47',[9,40,44,5,45,9,13,40]);
      patch(c,'#d7fff13d',[24,9,35,22,24,35,13,22]);
      c.lineWidth=1.5; c.strokeStyle='#284345'; c.stroke();
      gleam(c,24,22,6,'#ddfff7');
    } else if (id.startsWith('bld_')) {
      const boards=id==='bld_board', brick=id==='bld_brick', h=brick ? 11 : 44/3;
      for(let row=0; row<(brick?4:3); row++) {
        const a=row*h, k=15+(row%2)*16;
        if (row) {
          patch(c,shadow,[0,a-1,k-6,a-1,k,a-3,k+3,a,48,a-.8,48,a+1,0,a+1]);
          patch(c,glint,[0,a+1,43,a+1,k,a+2,0,a+3]);
        }
        if(boards) {
          const n=7+((s*107+row*13)%31);
          patch(c,'#391d2299',[3,a+7,n,a+4,n+6,a+6,44,a+6,n+6,a+7,n,a+6]);
          c.fillStyle=shadow; c.fillRect(row===1?41:5,a+5,2,2);
        } else {
          patch(c,shadow,[k-1,a,k+1,a,k+2,a+h-3,k,a+h,k-2,a+h]);
          patch(c,glint,[k+1,a+2,k+4,a+2,k+2,a+h]);
          if (row%2) patch(c,'#131a2a27',[1,a+1,k-1,a+1,k,a+h-1,2,a+h-2]);
        }
      }
    } else {
      if(s>.5) { c.translate(48,0); c.scale(-1,1); }
      const h=10+s*12;
      patch(c,'#20152852',[3,h+7,15,h+3,23,h+4,35,h-6,43,h-3,36,h-3,24,h+9,13,h+6]);
      patch(c,glint,[3,h+6,12,h+2,21,h+3,11,h+4]);
      if (veins[id]) {
        patch(c,veins[id],[13,h+4,22,h+4,34,h-5,29,h+2,25,h+2,21,h+7]);
        patch(c,veins[id],[26,h+10,33,h+5,38,h+6,31,h+8]);
      } else {
        patch(c,'#291c2c75',[13,h+6,18,h+11,16,h+13,22,h+16,18,h+13,20,h+10]);
      }
    }
    c.restore();
  }

  function ground(c,t,left,top,width,height,time) {
    const id=t.biome.id, s=t.detailSeed;
    // Keep silhouettes and loot legible. Leave most of the ground quiet,
    // with broad patches of lichen and a few clustered details.
    if (t.prop || s>.54 || (s<.07 && (s*157)%1>.6)) return;
    c.save(); c.translate(left,top); c.scale(width/48,height/44);
    const x=12+s*379%24, y=19+s*173%17;
    if (s*31%1<.5) { c.translate(48,0); c.scale(-1,1); }
    if ((masonry.has(id) || id===3) && s>.41) {
      // Flagstones worn flush with the road.
      c.translate(x,y);
      patch(c,'#100d2059',[-12,-5,-3,-9,6,-6,5,-2,0,1,-9,1,-12,-1]);
      patch(c,'#c7bea636',[-12,-6,-3,-9,6,-7,4,-3,1,-1,-10,-2]);
      patch(c,'#f1e4c331',[-12,-6,-3,-9,6,-7,-4,-7,-10,-4]);
      patch(c,'#15112355',[2,3,7,-4,12,0,10,5,4,6]);
      patch(c,'#c7bea632',[2,2,7,-4,12,-1,9,3,4,4]);
    } else if (s<.19) {
      patch(c,'#1512222b',[0,27,6,25,11,26,17,19,15,23,29,17,45,21,34,25,39,26,17,34,8,33]);
      if (s>.108 && s<.151 && !parched.has(id) && (s*31)%1<.63) {
        TinymistLandmarks.outcrop(c,x*.4+11,y,.64+(s*53)%.28,id>=29,s);
      } else if (meadow.has(id) && s>.057 && s<.11 && (s*47)%1<.58) {
        TinymistLandmarks.brush(c,22,28,.76+s*1.5,s*6);
      } else {
        c.translate(x,y);
        if (meadow.has(id)) tuft(c,t,time,s);
        else stones(c,id,s);
      }
    } else if (s<.31) {
      c.translate(x,y);
      const size=.68+(s*113%.39);
      c.scale(size,size);
      if (meadow.has(id)) tuft(c,t,time,s);
      else stones(c,id,s);
    } else {
      const color=id>=29 ? '#e5f7f84a' : meadow.has(id) ? '#c1c97824' : '#f3e7d51a';
      patch(c,color,[x-12,y+1,x-5,y-3,x+1,y-2,x+10,y-4,x+6,y-2,x+13,y-1,x+2,y+2]);
      if (s<.42) {
        patch(c,shadow,[x-4,y,x-1,y-3,x+5,y,x,y+1]);
        patch(c,light,[x-4,y-1,x-1,y-3,x+1,y-2,x-1,y-1]);
      }
    }
    c.restore();
  }

  // A continuous dark seam separates each exposed layer. Frost overhangs stone,
  // while roots cut through the upper band of grassy soil.
  function face(c,t,left,top,width,depth,noise) {
    if (depth<5) return;
    const s=t.detailSeed, id=t.biome.id;
    const rows=Math.max(1,Math.round(depth/12)), h=depth/rows;
    c.save(); c.translate(left,top); c.scale(width/48,1);
    for (let i=0;i<rows;i++) {
      const x=11+(s*97+i*17)%24;
      const material=t.terrain ? TinymistTerrain.layerAt(t,i,noise).id : null;
      if (material) {
        c.fillStyle=TinymistTerrain.materials[material].side;
        c.fillRect(0,0,48,h);
        if (material==='bld_board') {
          patch(c,'#301e2377',[1,4,27,3,33,5,45,5,28,6,24,4]);
        } else if (material==='bld_brick' || material==='bld_block') {
          const k=i%2 ? 31 : 15;
          patch(c,'#16132166',[k-2,0,k+1,0,k,h,k-1,h,k-2,h*.56]);
        } else if (material==='bld_glass') {
          patch(c,'#a4fff350',[8,0,20,0,13,h,2,h]);
        }
      }
      patch(c,'#bdbbd32c',[0,1,x,0,48,2,48,h*.53,x+4,h*.3,x-12,h*.52,0,h*.36]);
      if (!material?.startsWith('bld_')) {
        patch(c,'#090b0d7a',[x-4,0,x+1,h*.46,x+9,h*.31,x+2,h*.6,x+4,h,x,h,x-1,h*.6]);
      }
      c.fillStyle='#090b0da8'; c.fillRect(0,h-1.6,48,1.6);
      if (!i && !material && id>=29) patch(c,'#acc7d7a5',[0,1,48,1,48,4,x+6,3,x+4,h*.83,x+2,4,12,3,9,h*.6,5,3,0,4]);
      if (!i && !material && meadow.has(id)) patch(c,t.biome.lip,[x-9,1,x+8,1,x+7,4,x+3,3,x+1,h*.75,x-1,4,x-6,5]);
      c.translate(0,h);
    }
    c.restore();
  }
  // The upper and left neighbors have already been painted. Carry their
  // colors across the join in irregular tongues of grass, sand or snow.
  function rim(c,t,x,y,{n,s,w,e}) {
    const dry=u=>u && !(u.flooded || u.liquid || (u.biome.water && u.elev<=0));
    const a=t.detailSeed, b=(a*17)%1;
    c.save(); c.translate(x,y);
    c.lineJoin='round';
    function bank(u,vertical) {
      if (!dry(u) || (vertical ? u.elev!==t.elev : u.elev>t.elev) || u.biome===t.biome || t.terrain || u.terrain || u.slope || u.settlement) return;
      c.save();
      if (vertical) c.transform(0,44/48,1,0,0,0);
      const h=5+11*(vertical ? b : a), r=vertical ? a : b;
      patch(c,u.biome.top,[-.4,-1,48,-1,48,3,41,4,36+r*3,h*.75,31,6,24,h,11+8*r,h*.73,15,h*.48,5,7,0,4]);
      patch(c,'#e7e2bb12',[2,5,17,h*.45,12,h*.8,24,h,35,6,30,h+2,12,h*.9,8,7]);
      c.restore();
    }
    bank(w,true); bank(n,false);
    if (dry(n) && n.elev<t.elev && !t.terrain && !n.terrain && !n.slope) {
      patch(c,'#1a172040',[0,0,15,1,25,4,36,2,48,1,48,3,33,5,21,8,12,4,0,2]);
    }
    if (dry(n) && n.elev>t.elev) {
      patch(c,'#100e224d',[0,0,48,0,48,6,33,9,23,6,18,11,0,8]);
    }
    if (dry(e) && e.elev>t.elev) {
      patch(c,'#10142548',[48,0,40,1,39,12,33,20,37,20,34,37,39,44,48,44]);
    }
    if (dry(e) && e.elev<t.elev) {
      patch(c,'#4e322e4d',[48,0,44,3,45,17,43,22,45,24,44,40,47,44,48,44]);
    }
    if (dry(w) && w.elev<t.elev) {
      patch(c,'#c0c6b74a',[0,0,4,4,3,14,5,23,3,21,2,38,0,44]);
    } else if (dry(w) && w.elev>t.elev) {
      patch(c,'#3c262546',[0,0,7,0,4,10,7,17,2,29,6,34,4,44,0,44]);
    }
    const ink='#191824';
    c.lineWidth=1.05; c.strokeStyle=ink;
    if (dry(w) && w.elev!==t.elev) {
      c.beginPath(); c.moveTo(0,0); c.lineTo(1,11); c.lineTo(-.5,17+a*6);
      c.lineTo(1.5,33+b*5); c.lineTo(0,44); c.stroke();
    }
    if (dry(e) && e.elev!==t.elev) {
      c.beginPath(); c.moveTo(48,0); c.lineTo(47.5,17); c.lineTo(48,44); c.stroke();
    }
    if (s && s.elev<t.elev && t.biome.lip && !s.slope && !s.terrain && !t.terrain) {
      const k=10+b*28;
      patch(c,'#19172b3d',[3,40,9,34,k,39,k+2,37,48,41,47,44,1,44]);
      patch(c,t.biome.top,[0,40,48,40,48,45,k+5,45,k,48,k-4,45,5,46,0,44]);
      patch(c,t.biome.lip,[0,42,k-4,42,k,40,k+5,44,44,42,48,44,48,45,k+5,45,k,48,k-4,45,5,46,0,44]);
      c.beginPath(); c.moveTo(0,44); c.lineTo(5,46); c.lineTo(k-4,45); c.lineTo(k,48); c.lineTo(k+5,45); c.lineTo(48,45); c.stroke();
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
  function atlas(player,lookup,isLiquid,isCut) {
    const map=document.createElement('canvas');
    map.width=660; map.height=460; map.className='cave-chart';
    map.setAttribute('role','img');
    map.setAttribute('aria-label','Known terrain around you. North is up. Gold chevrons mark cave trails.');
    const c=map.getContext('2d');
    c.scale(2,2);
    c.fillStyle='#0f1419'; c.fillRect(0,0,330,230);
    const routes=[], markers=[];
    for (let dy=-11;dy<=11;dy++) for (let dx=-16;dx<=16;dx++) {
      const t=lookup(player.x+dx,player.y+dy);
      if (!t?.discovered) continue;
      const x=160+dx*10, y=110+dy*10;
      const pool=isLiquid(t);
      c.fillStyle=t.liquid?.kind==='lava' ? '#a95936' : pool ? '#3fbac4' : t.road ? '#dfbd84' : t.settlement ? '#6d5645' : t.biome.top;
      c.fillRect(x,y,10,10);
      if (t.liquid?.kind==='lava' && !t.liquid.distance) {
        patch(c,'#ffeaa1',[x+5,y+1,x+9,y+5,x+5,y+9,x+1,y+5]);
      }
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
        const kind=t.prop?.type;
        if (kind==='pine' || kind==='snowpine' || kind==='citadel' || kind==='arch' || t.settlement==='hearth') {
          markers.push([x+5,y+5,kind]);
        }
        if (t.slope?.i===1 || isCut(t)) routes.push([x,y]);
      }
    }
    c.lineJoin='round';
    for (const [x,y,kind] of markers) {
      if (kind==='pine' || kind==='snowpine') {
        patch(c,'#17242b',[x-4,y+3,x-2,y,x-3,y,x,y-5,x+4,y+3]);
        patch(c,kind==='snowpine'?'#dce4db':'#86a86a',[x-2,y,x,y-4,x+2,y]);
      } else {
        patch(c,'#252432',[x-4,y+4,x-4,y-4,x-2,y-2,x,y-5,x+2,y-2,x+4,y-4,x+4,y+4]);
        patch(c,'#cca773',[x-2,y+4,x-1,y,x+1,y,x+2,y+4]);
      }
    }
    for (const [x,y] of routes) {
      c.fillStyle='#151719'; c.fillRect(x,y,10,10);
      patch(c,'#f4c96b',[x+1,y+2,x+5,y+5,x+9,y+2,x+9,y+5,x+5,y+9,x+1,y+5]);
    }
    c.save(); c.translate(165,115);
    c.strokeStyle='#14121b'; c.lineWidth=1.5;
    for(let i=0;i<4;i++) {
      patch(c,'#ffe7a4',[-2,6,0,12,2,6]);
      c.stroke(); c.rotate(Math.PI/2);
    }
    c.fillStyle='#b8fff0';
    c.beginPath(); c.arc(0,0,5,0,Math.PI*2); c.fill(); c.stroke();
    c.restore();
    return map;
  }

  return { wash, block, ground, face, rim, drift, atlas };
})();
