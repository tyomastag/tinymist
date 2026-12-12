// Hand-drawn terrain, projected in tile-local pixels. The two strata use different stone and light.
const TinymistCaveView = (() => {
  const ink = '#090b0d';
  const slate = { floor:'#5e5c61', light:'#7b787a', crack:'#43414c', rock:'#26212f',
    face:'#43404e', ridge:'#5e5e6b', edge:'#91909a', moss:'#99a747', glow:'#69dbca', dust:'#d7fff0' };
  const basalt = { floor:'#6a4846', light:'#915f4f', crack:'#4a2d32', rock:'#301e27',
    face:'#57383a', ridge:'#80524b', edge:'#b88264', moss:'#cd762e', glow:'#ff9843', dust:'#ffedab' };
  const pen='#241d24';
  const paths=new Map();
  function paint(c,d,fill,edge,width=1) {
    let path=paths.get(d);
    if (!path) { path=new Path2D(d); paths.set(d,path); }
    if (fill) { c.fillStyle=fill; c.fill(path); }
    if (edge) { c.lineWidth=width; c.strokeStyle=edge; c.stroke(path); }
  }
  const minerals = {
    iron:['#c8714b','#ffbb81','#ffe8cb'], coal:['#21232e','#647187','#b9ceea'],
    obsidian:['#403358','#9770e3','#e6bcff'], crystal:['#226496','#57d9fa','#ebffff'],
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

  // Let neighboring outcrops overlap. Only the accessible side of a wall
  // has a defined lower edge, so the backs fall away into the dark.
  function outcrop(c,t,p,s) {
    if (s*17%1<.5) { c.translate(48,0); c.scale(-1,1); }
    paint(c,'M-1 9L6 0L15 1L26-2L38 2L46 0L49 7L52 29L45 40L28 45L17 43L3 45L-2 37Z',p.rock,pen,1.1);
    if (s<.37) {
      paint(c,'M-2 11L7 1L18 3L25 1L33 8L33 25L21 33L5 30L0 22Z',p.face,pen,1.1);
      paint(c,'M-2 11L7 1L18 3L25 1L33 8L22 14L18 13L16 16L4 17Z',p.ridge,pen,.8);
      paint(c,'M0 10L8 2L15 4L8 5L5 10L4 8ZM18 13L25 11L31 8L22 13Z',p.edge);
      paint(c,'M5 17L9 21L11 29L5 29L1 23L0 14ZM20 16L25 14L25 19L28 20L26 28L21 31Z',p.rock);
      paint(c,'M17 3L14 10L17 13L16 16L19 24L16 29M14 10L8 11M5 13L7 12M21 7L24 6',null,pen,.75);
      paint(c,'M27 21L37 10L46 9L50 16L49 30L43 38L29 37L24 30Z',p.face,pen);
      paint(c,'M27 21L37 10L46 9L50 16L43 20L39 18L36 22Z',p.ridge,pen,.8);
      paint(c,'M32 17L38 11L45 10L38 13ZM29 23L35 24L30 26Z',p.edge);
      paint(c,'M38 20L42 25L40 33M43 24L47 22M22 37L28 36',null,pen,.85);
    } else if (s<.68) {
      paint(c,'M1 22L16 14L48 15L50 31L38 37L24 34L14 39L-2 32Z',p.face,pen);
      paint(c,'M0 26L12 31L24 24L42 26L49 21L48 31L39 36L25 33L14 37L1 32Z',p.rock);
      paint(c,'M-1 6L14 3L17 4L35 0L45 4L49 13L47 21L37 25L21 24L17 27L4 24L-1 18Z',p.face,pen);
      paint(c,'M-1 6L14 3L17 4L35 0L45 4L49 13L35 15L32 14L21 16L10 12L4 13Z',p.ridge,pen,.9);
      paint(c,'M0 7L15 4L11 7L2 8ZM18 14L26 13L37 11L39 13L28 14L21 15Z',p.edge);
      paint(c,'M11 13L15 20L13 24L6 24L1 19L12 21ZM31 15L37 18L47 15L46 21L36 21L35 24Z',p.rock);
      paint(c,'M31 2L25 9L28 11L22 16L21 23L16 26L14 33M25 9L18 8M35 14L34 18M6 17L8 18M42 8L43 10',null,pen,.8);
    } else {
      paint(c,'M1 13L13 1L26 5L34 0L46 4L51 18L44 33L28 35L16 40L4 37L-2 24Z',p.face,pen);
      paint(c,'M1 13L13 1L26 5L30 12L24 22L10 18L5 19Z',p.ridge,pen);
      paint(c,'M27 6L34 0L46 4L50 15L40 16L38 15L33 19L30 12Z',p.ridge,pen);
      paint(c,'M4 13L13 2L23 5L13 6L14 8ZM29 6L35 2L42 4L34 4ZM12 17L21 18L28 14L24 21Z',p.edge);
      paint(c,'M24 23L30 13L32 19L29 26L33 33L24 35L21 38L22 30ZM1 27L6 25L10 29L18 31L17 38L6 36Z',p.rock);
      paint(c,'M12 18L15 23L13 27L17 34M14 23L9 22M41 6L37 8L39 14L37 24L44 28M37 24L34 27M17 10L20 9',null,pen,.85);
    }

    if (s*41%1<.45) rubble(c,p,8+(s*77%21),37,1+s*.45);
    if (t.vent) return;
    if (s*53%1<.27) moss(c,p,10+(s*44%24),s<.37 ? 14 : 16,s<.6);
    else if (s*73%1<.22) {
      halo(c,18,23,17,p.glow);
      paint(c,'M12 30L11 24M16 28L19 20M23 32L25 26',null,pen,2.4);
      paint(c,'M12 30L11 24M16 28L19 20M23 32L25 26',null,p.dust,1.1);
      paint(c,'M6 25Q9 17 15 23Q12 26 6 25ZM13 20Q19 11 25 21Q18 22 13 20ZM21 25Q26 20 29 27Q25 28 21 25Z',p.glow,pen,.9);
      paint(c,'M8 23L11 21M16 18L19 16L21 18M24 25L26 24',null,p.dust,1);
    } else if (s*47%1<.13) {
      halo(c,26,22,18,p.glow);
      paint(c,'M9 34L21 27L20 24L30 18L34 8M20 24L14 20L10 20',null,pen,2.2);
      paint(c,'M11 33L21 27L20 24L30 18L33 11M20 24L15 21',null,p.glow,1);
    }
  }

  function floor(c,t,p,s) {
    c.fillStyle=p.floor; c.fillRect(-.65,-.65,49.3,45.3);
    const k=7+22*s;
    if (s<.31) {
      shape(c,'#ede1b91f',[0,k,9,k+1,19,k-5,34,k-5,42,k+1,39,k+6,30,k+5,28,k+7,20,k+6,12,k+9]);
      shape(c,null,[2,k,10,k+2,20,k-4,33,k-5],p.crack,.8);
      shape(c,null,[10,k+2,13,k+8,19,k+9],p.crack,.65);
      shape(c,null,[14,k+6,20,k+8,27,k+6],p.light,.85);
    } else if (s>.88) {
      paint(c,'M4 23Q12 22 15 18L29 16L41 20L38 26L29 28L13 27Z',p.crack);
      paint(c,'M8 24L16 20L23 20L29 17L40 20L37 25L27 27L12 26Z',p.face);
      paint(c,'M9 25L16 26L20 25M27 22L34 22M24 28L30 27',null,p.edge,.85);
      paint(c,'M34 22L36 21M22 24L26 24',null,p.glow,.75);
    } else if (s>.63) {
      paint(c,'M6 25L15 19L18 21L34 21L39 25L30 30L25 29L20 31L9 30Z','#2e20241c');
      paint(c,'M10 28L17 24L27 24L34 22L37 25L31 27L21 28L20 30Z','#dec4a92e');
    }
    if (!t.vein && s*43%1<.44) rubble(c,p,8+s*119%31,8+s*281%27,.48+s*.28);
    for (let i=0;i<2;i++) {
      const x=5+s*(197+i*31)%36,y=4+s*(227+i*157)%33;
      shape(c,null,[x+1,y,x+3,y+1,x+5,y],p.crack,.95);
      shape(c,null,[x,y-1,x+3,y-1],p.light,.85);
    }
    for (const [dx,dy,angle,w] of [[0,-1,0,48],[1,0,1,44],[0,1,2,48],[-1,0,3,44]]) {
      if (TinymistCaves.open(t.x+dx,t.y+dy)) continue;
      c.save(); c.translate(24,22); c.rotate(angle*Math.PI/2); c.translate(-w/2,w/2-46);
      const n=9+s*(71+angle*17)%23;
      shape(c,'#271d254f',[0,0,w,0,w,7,n+10,7,n,angle===0?13:8,n-3,8,2,6]);
      shape(c,p.rock,[-.5,-2,w+.5,-2,w,2,n+9,4,n+6,3,n+1,6,n-3,6,6,3,0,4],pen,1);
      shape(c,p.face,[0,-2,n+5,-1,n+3,2,n,4,0,1]);
      if (n>24) rubble(c,p,n-8,5,.53);
      c.restore();
    }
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

  // Wider strata emerge farther down. The overhanging soil stays at the lip.
  function face(c,x,y,width,height,depth) {
    if (width<=0 || height<=0) return;
    const p=depth ? basalt : slate;
    c.save(); c.translate(x,y); c.scale(width/48,1);
    c.fillStyle=p.rock; c.fillRect(-.5,-.5,49,height+1);
    c.beginPath(); c.rect(0,0,48,height); c.clip();
    c.lineJoin='round'; c.lineCap='round';
    const rows=Math.max(1,Math.round(height/17)), h=height/rows;
    for (let i=0;i<rows;i++) {
      const s=Math.abs(Math.sin(x*3+y+i*17)), seam=8+29*s;
      const soil=!depth && !i && height>15;
      const base=soil?'#735544':p.face, rim=soil?'#a38463':p.ridge;
      c.save(); c.translate(0,i*h);
      if (s>.5) { c.translate(48,0); c.scale(-1,1); }
      shape(c,base,[0,0,48,0,48,h-2,41,h-1,seam+3,h-2,seam-1,h,4,h-1,0,h-2]);
      shape(c,rim,[0,0,48,0,48,2,seam+7,2,seam+1,4,8,2,0,3]);
      shape(c,p.rock,[seam-3,0,seam+1,h*.5,seam+9,h*.53,seam+3,h*.61,seam+4,h-1,seam+1,h,seam+2,h*.75,seam-2,h*.46]);
      shape(c,'#26171f55',[0,h-4,seam-2,h*.7,seam+2,h,33,h-4,48,h-7,48,h,0,h]);
      shape(c,null,[4,h*.58,8,h*.58,11,h*.46],rim,.85);
      if (s<.85 && h>9) {
        shape(c,null,[39,1,35,h*.36,37,h*.67,34,h-1],pen,.8);
        shape(c,null,[37,h*.67,42,h*.55],pen,.75);
      }
      if (soil && h>10 && s<.5) moss(c,p,seam,1,true);
      c.restore();
    }
    c.fillStyle='#22171b55'; c.fillRect(0,0,48,Math.min(height/3,3));
    c.strokeStyle=pen; c.lineWidth=1.2; c.strokeRect(0,0,48,height);
    c.restore();
  }

  // All treads face local south. Rotate the whole flight, including its
  // chipped rails, so the worn front edges lead downhill through bends.
  function slope(c,t,left,top,time=0,grid=false) {
    const {dx,dy,i}=t.slope;
    const p=t.caveDepth ? basalt : slate;
    const stone=t.caveDepth ? ['#a57662','#905f50'] : ['#c5ad8d','#a19480','#857d71'];
    const s=t.detailSeed ?? .43;
    c.save(); c.translate(left+24,top+22); c.rotate(Math.atan2(-dx,dy));
    if (dx) c.scale(44/48,48/44);
    c.translate(-24,-22); c.lineJoin='round'; c.lineCap='round';
    c.fillStyle=p.rock; c.fillRect(-.5,-.5,49,45);
    for (let j=0;j<3;j++) {
      const k=9+(s*71+j*19)%22;
      c.save(); c.translate(0,j*15);
      shape(c,p.face,[4,1,43,0,43,13,39,14,k+6,15,k+3,14,11,15,4,13],pen,.75);
      shape(c,stone[i-1]||p.floor,[5,0,17,-1,29,0,42,-1,41,9,38,12,k+4,11,k+3,9,k+1,11,9,12,4,11],pen,.9);
      shape(c,'#ffffff51',[9,10,k-2,9,k+1,10,k,11,9,11]);
      shape(c,'#33202726',[6,0,43,0,41,8,34,10,36,6,26,4,18,5,6,7]);
      shape(c,null,[k-2,0,k+1,4,k-1,7,k+3,10,k+2,14],'#37272793',.8);
      shape(c,null,[k+1,4,k+6,4],'#46323b92',.6);
      if (j===0) shape(c,null,[11,7,14,6,16,6],'#f4e3bf9e',1);
      c.restore();
    }
    for (const flip of [false,true]) {
      c.save();
      if (flip) { c.translate(48,0); c.scale(-1,1); }
      paint(c,'M0 0L6 0L9 8L6 14L7 21L5 27L8 31L6 40L8 44L0 44Z',p.face,pen);
      paint(c,'M0 0L6 0L8 8L6 11L0 9ZM0 17L6 14L7 21L3 25L0 25ZM0 29L5 28L8 32L6 37L1 35Z',p.ridge,pen,.75);
      paint(c,'M1 1L5 1L5 3L2 5ZM1 18L5 16L4 19L1 21ZM1 30L5 29L6 31L2 32Z',p.edge);
      if (i===1 && !t.caveDepth) {
        paint(c,'M-1 0L6 0L10 3L9 11L5 14L-1 12Z','#736758',pen,1.1);
        paint(c,'M-1 0L6 0L10 3L6 7L-1 6Z','#c2b49c',pen,.8);
        paint(c,'M0 1L5 1L7 3L3 2L1 4Z','#e2ccb3');
        c.save(); c.translate(4,8); c.scale(.75,.75); moss(c,p,0,0,flip); c.restore();
      }
      if (flip===(s<.5)) {
        const y=20+s*13;
        halo(c,6,y,10+Math.sin(time*1.6+i),p.glow);
        shape(c,null,[4,y+1,6,y-2,8,y-1],p.glow,1.5);
        oval(c,5,y+5,1.2,1,p.glow); oval(c,10,y+2,1,.85,p.dust);
      }
      c.restore();
    }
    if (!t.caveDepth && i<3) {
      c.save(); c.translate(s<.5 ? 43 : 4,25); c.scale(.72,.72); moss(c,p,0,0,s<.5); c.restore();
    }
    if (i===1) {
      // An ochre trail mark on the first tread points down the flight.
      paint(c,'M19 4L24 7L29 4',null,'#463429',3.3);
      paint(c,'M19 4L24 7L29 4',null,'#ffe394',1.8);
    }
    rubble(c,p,s<.5?11:35,37,.58);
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
