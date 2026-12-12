// Hand-drawn terrain, projected in tile-local pixels. The two strata use different stone and light.
const TinymistCaveView = (() => {
  const ink = '#090b0d';
  const slate={floor:'#505559',rock:'#1e2326',face:'#313537',ridge:'#606568',edge:'#969b99',moss:'#7d8b63',glow:'#9bc1bb'};
  const basalt={floor:'#494444',rock:'#201d20',face:'#312e31',ridge:'#605857',edge:'#a19a91',moss:'#856957',glow:'#d6a674'};
  const pen='#101214';
  const paths=new Map();
  function paint(c,d,fill,edge,width=1) {
    let path=paths.get(d);
    if (!path) { path=new Path2D(d); paths.set(d,path); }
    if (fill) { c.fillStyle=fill; c.fill(path); }
    if (edge) { c.lineWidth=width; c.strokeStyle=edge; c.stroke(path); }
  }
  const minerals = {
    iron:['#c8714b','#ffbb81','#ffe8cb'], coal:['#21232e','#647187','#b9ceea'],
    obsidian:['#363342','#7d7494','#cfbedb'], crystal:['#395c65','#78acb3','#c1dcda'],
    essence:['#186962','#55e4b7','#e7ffc7']
  };

  function shape(c, fill, points, stroke, weight=1.6) {
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    if (fill) { c.closePath(); c.fillStyle=fill; c.fill(); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=weight; c.stroke(); }
  }
  function oval(c, x,y,w,h, color) {
    c.fillStyle=color;
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fill();
  }
  function halo(c, x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+'96'); g.addColorStop(1,color+'00');
    oval(c,x,y,r,r,g);
  }

  function wallPick(c,x,y,selected,blocked) {
    c.save();
    c.translate(x,y);
    c.lineJoin='round';
    c.lineCap='round';
    oval(c,0,1.5,13,13,ink);
    oval(c,0,0,12,12,selected ? '#f4c96b' : '#242a2e');
    c.strokeStyle=ink;
    c.lineWidth=1.6;
    c.stroke();
    shape(c,null,[-6,7,3,-4],ink,4.6);
    shape(c,null,[-6,7,3,-4],'#c38f56',2);
    shape(c,selected ? '#ede9df' : '#f4c96b',[-7,-6,-2,-8,3,-6,7,-2,8,4,4,0,-1,-4],ink,1.4);
    if (blocked) {
      shape(c,null,[-8,-8,8,8],ink,4.6);
      shape(c,null,[-8,-8,8,8],'#dc5c5c',2.2);
    }
    c.restore();
  }

  function moss(c,p,x,y,flip) {
    c.save(); c.translate(x,y);
    if (flip) c.scale(-1,1);
    paint(c,'M-8 2L-5-1L-2 0L0-2L5-2L9 0L6 2L5 5L3 2L1 3L-1 8L-2 3L-4 4L-5 2Z',p.moss,pen,.75);
    paint(c,'M-6 1L-2 1L1-1L5-1L1 0L-1 2Z','#efea96');
    paint(c,'M-1 7L-1 10M5 5L4 7',null,p.moss,.9);
    c.restore();
  }

  function rubble(c,p,x,y,scale=1) {
    c.save(); c.translate(x,y); c.scale(scale,scale);
    paint(c,'M-6 0L2-1L9 2L3 4L-5 3Z','#261d2647');
    paint(c,'M-5-1L-2-4L3-3L5 0L4 2L-2 3L-5 1Z',p.face,pen,.85);
    paint(c,'M-5-1L-2-4L3-3L2-1L-3 0Z',p.edge);
    paint(c,'M3-2L2 0L-3 1M-2 1L-1 2M7 1L8 0L10 1',null,pen,.6);
    c.restore();
  }

  // One split slab per wall tile. The flat passages stay clear for ore.
  function outcrop(c,t,p,s) {
    c.fillStyle=p.rock; c.fillRect(-1,-1,50,46);
    if (s<.5) { c.translate(48,0); c.scale(-1,1); }
    paint(c,'M-1 14L9 2L22 4L32 0L45 4L50 17L45 34L34 40L14 38L0 33Z',p.face,pen);
    if (s*5%1<.52) {
      paint(c,'M-1 14L9 2L22 4L32 0L45 4L50 17L37 19L32 23L13 19L4 22Z',p.ridge,pen);
      paint(c,'M2 14L10 3L22 5L12 6ZM23 4L32 1L41 4L32 3Z',p.edge);
      paint(c,'M21 4L28 12L24 15L27 22L26 27M27 12L35 11',null,pen,1.1);
    } else {
      paint(c,'M-1 14L9 2L22 4L32 0L45 4L50 17L40 14L22 19L12 16L4 18Z',p.ridge,pen);
      paint(c,'M0 26L21 23L30 26L39 23L48 25L40 27L30 30L22 25Z',p.rock);
      paint(c,'M1 14L9 2L19 5L10 5Z',p.edge);
    }
    if (!t.vent && s<.14) moss(c,p,16,18,s<.06);
  }

  function floor(c,t,p,s) {
    c.fillStyle=p.floor; c.fillRect(-1,-1,50,46);
    if (s<.1 && !t.vein) paint(c,'M12 19L19 18L25 20L30 16L24 22L19 19Z',p.face);
    if (!TinymistCaves.open(t.x,t.y-1)) paint(c,'M0 0H48V4L30 6L20 4L15 7L0 5Z','#1316185e');
    if (!TinymistCaves.open(t.x-1,t.y)) paint(c,'M0 0H6L4 26L7 36L5 44H0Z','#1316185e');
  }

  function ground(c,t,left,top,grid) {
    const p=t.caveDepth===1 ? slate : basalt, s=t.detailSeed;
    c.save(); c.translate(left,top); c.lineJoin='round'; c.lineCap='round';
    if (t.rock) outcrop(c,t,p,s);
    else floor(c,t,p,s);
    if (grid) {
      c.strokeStyle='#e2e8e41c'; c.lineWidth=1; c.strokeRect(.5,.5,47,43);
    }
    c.restore();
  }

  function ore(c,left,top,time,vein,depleted) {
    if (!vein) return;
    const [base,side,tip]=minerals[vein];
    c.save(); c.translate(left+24,top+22); c.lineCap='round'; c.lineJoin='round';
    paint(c,'M-19 6L-14 3L8 3L19 7L16 11L7 12L4 14L-12 12Z','#25182275');
    if (!depleted) halo(c,0,0,21,side);
    if (!depleted && (vein==='iron' || vein==='coal')) {
      // Copper-colored streaks run through the host rock. Coal breaks into flakes.
      const iron=vein==='iron';
      paint(c,'M-14 5L-10-8L-2-14L6-12L12-5L14 3L6 10L0 9L-4 12L-11 10Z',iron?'#854c38':base,pen,1.3);
      paint(c,'M-13 3L-10-8L-2-14L6-12L9-6L-1-2L-5 2Z',iron?'#c88051':side,pen,.9);
      paint(c,'M-13 4L-8-3L-7-8L-1-12L4-12L-4-7L-4-3L-10 3Z',iron?side:'#92a3ae');
      paint(c,'M-9-9L-4-7L0-1L-2 2L1 9M-2 2L-10 7M-2-13L-3-10M10-7L6-2L8 1L4 6',null,pen,1.2);
      paint(c,'M-8 5L-3 1L-1-3L4-4L7-9L6-3L2-1L0 2Z',iron?side:'#8795ac');
      paint(c,'M2-8L5-10M-10-2L-8-5M4-3L0-1M-5 4L-2 2',null,tip,1.2);
      paint(c,'M6 9L4 4L9 0L16 2L17 7L13 11Z',base,pen);
      paint(c,'M5 4L9 1L15 2L12 5L7 6Z',side);
      paint(c,'M8 3L11 2L13 3',null,tip,.95);
      if (!iron) paint(c,'M-15 2L-12-3L-5-4L-3 5L-6 10L-14 8ZM-12-2L-6-3L-7 0L-14 2Z',base,pen,1.1);
    } else if (!depleted) {
      const dark=vein==='obsidian';
      for (const [x,y,a,h] of [[-8,8,-.52,17],[8,9,.54,20],[0,11,.05,28]]) {
        c.save(); c.translate(x,y); c.rotate(a);
        shape(c,base,[-5,0,-6,6-h,0,-h,5,7-h,4,-1,0,2],pen,1.25);
        shape(c,side,[-5,6-h,0,9-h,-1,0,-4,-1]);
        shape(c,tip,[-5,6-h,0,1-h,4,7-h,0,9-h]);
        shape(c,null,[-4,8-h,-3,13-h],tip,1.1);
        if (dark) shape(c,'#311f3e',[-5,9-h,-1,10-h,3,7-h,1,14-h,-4,4]);
        c.restore();
      }
    }
    rubble(c,slate,-11,8,.75);
    if (depleted) {
      rubble(c,slate,0,5,1.25); rubble(c,slate,10,9,.85);
    } else {
      rubble(c,slate,1,11,.48);
      const pulse=.5+.5*Math.cos(time*2.7+left+top);
      if (pulse>.45) {
        c.translate(7,-9); c.scale(pulse,pulse);
        shape(c,tip,[0,-5,1,-1,4,0,1,1,0,5,-1,1,-4,0,-1,-1]);
      }
    }
    c.restore();
  }

  function face(c,x,y,width,height,depth) {
    const p=depth ? basalt : slate;
    c.fillStyle=p.rock; c.fillRect(x-.5,y-.5,width+1,height+1);
    c.fillStyle=p.face; c.fillRect(x,y+1,width,height-1);
    c.fillStyle=pen; c.fillRect(x,y+height-1,width,1);
  }

  function slope(c,t,left,top,time,grid) {
    const {dx,dy,i}=t.slope;
    const p=t.caveDepth ? basalt : slate;
    c.save(); c.translate(left+24,top+22); c.rotate(Math.atan2(-dx,dy));
    if (dx) c.scale(44/48,48/44);
    c.translate(-24,-22); c.lineJoin='round'; c.lineCap='round';
    c.fillStyle=p.rock; c.fillRect(-1,-1,50,46);
    const topColor=(!t.caveDepth ? ['#a09f95','#898a83','#797a77'] : ['#82776b','#736b61'])[i-1] || p.ridge;
    for (let j=0;j<3;j++) {
      c.save(); c.translate(0,j*15);
      paint(c,'M2 0H46V14H2Z',p.face,pen);
      paint(c,'M2 0H46L45 10L32 11L29 9L25 11L2 10Z',topColor,pen);
      paint(c,'M2 10H20',null,'#ffffff68',1);
      if (j===1) paint(c,'M14 0L16 4L12 6L15 10',null,p.face,.86);
      c.restore();
    }
    if (i===1) {
      paint(c,'M19 3L24 7L29 3',null,pen,3.8);
      paint(c,'M19 3L24 7L29 3',null,'#f1e8ca',1.8);
      moss(c,p,4,10,true);
    }
    if (grid) {
      c.strokeStyle='#e2e8e41c'; c.lineWidth=1; c.strokeRect(.5,.5,47,43);
    }
    c.restore();
  }

  // A floor plan of explored passages only, oriented the same way as the map.
  function chart(player, lookup, passage, enemyAt, bagAt) {
    const canvas = document.createElement('canvas');
    canvas.className='cave-chart';
    canvas.width=660; canvas.height=300;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','Explored tunnels with your position at the center');
    const c=canvas.getContext('2d');
    c.scale(2,2);
    c.lineJoin='round'; c.lineCap='round';
    c.fillStyle='#10151a'; c.fillRect(0,0,330,150);
    const cells=[];
    let here=null;
    for (let dy=-7;dy<=7;dy++) for (let dx=-16;dx<=16;dx++) {
      const t=lookup(player.x+dx, player.y+dy);
      if (!t?.discovered || !t.caveDepth || t.rock) continue;
      const x=165+dx*10,y=75+dy*10;
      cells.push({t,x,y});
      c.fillStyle=t.caveDepth===1 ? '#40555b' : '#654646';
      c.fillRect(x-5,y-5,10,10);
    }
    for (const {t,x,y} of cells) {
      const kind=passage(t);
      if (x===165 && y===75) here=kind;
      c.save(); c.translate(x,y);
      if (bagAt(t.x,t.y)) shape(c,'#f4c96b',[-4,-3,4,-3,4,4,-4,4],ink,1);
      else if (kind) {
        const sign=kind==='up' ? -1 : 1;
        shape(c,null,[-3,-sign,0,2*sign,3,-sign],kind==='up' ? '#9ef7c8' : '#f4c96b',2.4);
      } else if (enemyAt(t.x,t.y)) shape(c,'#f4817c',[0,-4,4,3,-4,3],ink,1);
      else if (t.vein && !(t.prop?.depletedUntil>performance.now())) shape(c,minerals[t.vein][2],[0,-3,3,0,0,3,-3,0],ink,1);
      c.restore();
    }
    // Keep an ascent or descent underfoot visible beneath the player's dot.
    oval(c,165,75,6,6,ink);
    if (here) {
      const sign=here==='up' ? -1 : 1;
      oval(c,165,75,5,5,sign<0 ? '#9ef7c8' : '#f4c96b');
      shape(c,null,[162.5,75-sign,165,75+1.5*sign,167.5,75-sign],ink,1.8);
    } else oval(c,165,75,4,4,'#fff9e0');
    return canvas;
  }
  return { ground, slope, face, wallPick, ore, chart };
})();
