// Hand-drawn terrain, projected in tile-local pixels. The two strata use different stone and light.
const TinymistCaveView = (() => {
  const ink = '#090b0d';
  const slate = { floor:'#46575b', light:'#637679', crack:'#344347', rock:'#1c252e',
    face:'#303f48', ridge:'#4a626b', glow:'#7ff3d8', dust:'#b7f9e6' };
  const basalt = { floor:'#675053', light:'#87635a', crack:'#48343d', rock:'#281e2a',
    face:'#47303b', ridge:'#73505a', glow:'#ff9861', dust:'#ffe098' };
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

  function ground(c, t, left, top, grid) {
    const p=t.caveDepth===1 ? slate : basalt, s=t.detailSeed;
    c.save(); c.translate(left,top); c.lineJoin='round'; c.lineCap='round';
    c.fillStyle=t.rock ? p.rock : p.floor;
    c.fillRect(-.5,-.5,49,45);
    if (t.rock) {
      // Split strata rather than regular bricks. An occasional seam lights the wall.
      if (s*47%1 < .5) { c.translate(48,0); c.scale(-1,1); }
      const k=12+s*19;
      if (s*53%1 < .55) {
        shape(c,p.face,[-.5,8,k,3,48,8,48,33,k+3,42,0,35],ink,1.3);
        shape(c,p.rock,[k,3,k+7,15,k+3,30,k+3,42,0,35,0,23,11,17]);
        shape(c,p.ridge,[0,8,k,3,48,8,42,13,k+2,9,10,16,0,15]);
        shape(c,null,[k+3,42,k+6,30,k+15,26,k+11,22],ink,1.1);
      } else {
        shape(c,p.face,[0,3,27,6,36,13,48,15,48,31,20,39,0,30],ink,1.4);
        shape(c,p.rock,[0,15,18,16,30,11,22,25,11,29,0,27]);
        shape(c,p.ridge,[0,3,26,6,32,12,16,9,0,12]);
        shape(c,null,[0,30,21,24,29,12,37,8,48,9],ink,1.2);
        shape(c,p.ridge,[19,36,25,27,31,24,27,33]);
      }
      if (s>.73) {
        halo(c,16,20,19,p.glow);
        for (let i=0;i<3;i++) {
          const x=8+i*7,y=21+(i%2)*6;
          shape(c,null,[x+1,y+6,x,y],ink,2.4);
          shape(c,p.glow,[x-4,y,x-2,y-4,x+2,y-5,x+5,y,x+1,y+1],ink,1);
          oval(c,x-1,y-3,1.1,.8,p.dust);
        }
      } else if (s<.18) {
        // Backlit fissures in the face of the stone.
        halo(c,27,25,17,p.glow);
        shape(c,null,[11,36,23,28,21,24,30,18,34,8],ink,3.8);
        shape(c,null,[15,33,23,28,21,24,30,18,33,11],p.glow,1.3);
        shape(c,null,[21,24,15,20,8,21],p.glow,.8);
      }
    } else {
      const k=7+19*s;
      if (s < .35) {
        shape(c,p.crack,[0,k,9,k+1,19,k-5,29,k-4,19,k-3,10,k+2,14,k+6,7,k+2]);
        shape(c,p.light,[31,k+7,39,k+4,44,k+6,40,k+6]);
      } else if (s > .84) {
        shape(c,p.crack,[7,31,15,24,32,21,41,26,27,32]);
        shape(c,p.face,[10,30,16,25,30,23,37,25,25,30]);
        shape(c,null,[17,26,23,25,29,25],p.ridge,1.4);
        shape(c,null,[22,28,25,28],p.glow,.9);
      } else if (s > .6) {
        shape(c,p.light,[4,31,9,24,18,29,14,32]);
        shape(c,p.crack,[4,31,14,32,18,29,16,34,7,34]);
        shape(c,p.light,[35,9,37,5,45,9,42,12]);
      }
      for (let i=0;i<4;i++) {
        const x=4+(s*(128+i*71))%39,y=4+(s*(241+i*53))%35;
        oval(c,x,y,1+i*.36,1+i*.12,p.crack);
        oval(c,x-.5,y-.9,1+i*.24,.7,p.light);
      }
      // Irregular ledges cast shadows onto open ground.
      for (const [dx,dy,angle,w] of [[0,-1,0,48],[1,0,1,44],[0,1,2,48],[-1,0,3,44]]) {
        if (TinymistCaves.open(t.x+dx,t.y+dy)) continue;
        c.save(); c.translate(24,22); c.rotate(angle*Math.PI/2); c.translate(-w/2,w/2-46);
        shape(c,'#090b0d55',[0,0,w,0,w,7,18,angle===0?13:8,0,6]);
        shape(c,p.rock,[0,-1,w,-1,w,3,k+8,2,k,6,6,4,0,2],ink,1.2);
        shape(c,null,[5,1,k,3,k+6,1],p.ridge,1.2);
        c.restore();
      }
    }
    if (grid) {
      c.strokeStyle='#e2e8e41c'; c.lineWidth=1; c.strokeRect(.5,.5,47,43);
    }
    c.restore();
  }

  function crystals(c, id, depleted, time) {
    const [base,side,tip]=minerals[id];
    oval(c,0,8,17,6,'#090b0d77');
    if (!depleted) halo(c,0,0,23,side);
    for (const [x,y,a,h] of [[-8,8,-.52,17],[8,9,.54,20],[0,11,.05,28]]) {
      c.save(); c.translate(x,y);
      if (depleted) {
        shape(c,'#71777c',[-5,0,-3,-5,2,-6,5,-2,4,1],ink);
      } else {
        c.rotate(a);
        shape(c,base,[-5,0,-6,6-h,0,-h,5,7-h,4,-1,0,2],ink,2);
        shape(c,side,[-5,5-h,0,9-h,-1,0,-4,-1]);
        shape(c,tip,[-5,6-h,0,1-h,4,7-h,0,9-h]);
        shape(c,null,[-4,8-h,-3,13-h],tip,1.2);
      }
      c.restore();
    }
    if (!depleted) {
      c.translate(9,-9+2*Math.cos(time*2));
      shape(c,tip,[0,-6,1,-1,5,0,1,1,0,6,-1,1,-5,0,-1,-1]);
    }
  }

  function ore(c, left, top, time, vein, depleted) {
    c.save(); c.translate(left+24,top+22); c.lineCap='round'; c.lineJoin='round';
    if (vein) crystals(c,vein,depleted,time);
    c.restore();
  }

  // A cut exposes the same stone as the next floor, with a thin cap of soil above it.
  function face(c, x, y, width, height, depth) {
    if (width <= 0 || height <= 0) return;
    const p = depth ? basalt : slate;
    c.save(); c.translate(x,y);
    c.fillStyle=p.rock; c.fillRect(-.5,-.5,width+1,height+1);
    c.beginPath(); c.rect(0,0,width,height); c.clip();
    c.lineJoin='round'; c.lineCap='round';
    const rows=Math.max(1,Math.round(height/11));
    const h=height/rows;
    for (let row=0; row<rows; row++) {
      const soil=!depth && row===0;
      const base=soil ? '#604f42' : p.face;
      const rim=soil ? '#86705a' : p.ridge;
      const seam=width*(.23+Math.abs(x*13+y+row*27)%50/100);
      c.save(); c.translate(0,row*h);
      shape(c,base,[0,0,width,0,width,h-2,seam+3,h-1,0,h-2]);
      shape(c,rim,[0,0,width,0,width,1,seam+6,3,seam-6,1,0,2]);
      shape(c,null,[seam-4,0,seam+1,h*.46,seam-1,h*.64,seam+3,h],p.rock,1.6);
      shape(c,p.rock,[seam+1,h*.46,seam+11,h*.52,seam+4,h*.58]);
      c.restore();
    }
    c.fillStyle='#090b0d66'; c.fillRect(0,0,width,Math.min(height/3,4));
    c.strokeStyle=ink; c.lineWidth=1.6; c.strokeRect(0,0,width,height);
    c.restore();
  }

  // Each walkable block has one worn tread. The uphill lip catches the light,
  // while chips at either side expose more of the rock as the path descends.
  function slope(c, t, left, top, time=0, grid=false) {
    const {dx,dy,i} = t.slope;
    const p=t.caveDepth ? basalt : slate;
    const stone=t.caveDepth ? ['#6c6163','#674c50'] : ['#827b69','#626d69','#485c60'];
    const s=t.detailSeed ?? .43;
    c.save(); c.translate(left+24,top+22);
    c.rotate(Math.atan2(-dx,dy));
    if (dx) c.scale(44/48,48/44);
    c.translate(-24,-22); c.lineJoin='round'; c.lineCap='round';
    if (i%2===0) { c.translate(48,0); c.scale(-1,1); }
    c.fillStyle=stone[i-1] || p.floor;
    c.fillRect(-.5,-.5,49,45);
    const wash=c.createLinearGradient(0,0,0,44);
    wash.addColorStop(0,'#090b0d77');
    wash.addColorStop(.3,'#090b0d25');
    wash.addColorStop(.8,'#090b0d00');
    wash.addColorStop(1,'#ffe7bc2e');
    c.fillStyle=wash; c.fillRect(0,0,48,44);
    const k=14+10*s;
    shape(c,null,[0,0,12,1,k+3,4,36,1,48,0],ink,2);
    shape(c,null,[12,1,18,7,16,12,21,17],'#090b0d73',1.2);
    shape(c,null,[16,12,10,14],'#090b0d73',1);
    shape(c,'#090b0d55',[27,k+2,37,k-1,38,k+2,32,k+3]);
    shape(c,'#ffeac35e',[29,k+1,36,k-2,37,k+1]);
    shape(c,'#090b0d61',[15,30,17,28,22,32,14,33]);
    shape(c,'#ffeac35e',[15,30,17,28,20,30]);
    shape(c,null,[3,41,14,40,k+4,42,37,39,45,41],'#f4e3bf77',2);
    shape(c,p.rock,[0,0,6,0,9,9,6,14,10,k+2,5,33,7,44,0,44],ink,1.5);
    shape(c,p.ridge,[0,1,5,1,7,9,2,6]);
    shape(c,p.face,[0,16,6,15,9,k+2,4,31,0,29]);
    shape(c,p.ridge,[0,16,6,15,7,19,3,18,0,22]);
    shape(c,p.rock,[48,0,43,0,38,10,43,17,40,k+8,44,32,41,44,48,44],ink,1.5);
    shape(c,p.ridge,[47,2,43,3,39,10,44,9]);
    shape(c,p.face,[48,20,43,22,42,k+8,46,31,48,27]);
    // Small seams of luminous lichen flank the route without resembling mineable veins.
    const y=18+11*s;
    halo(c,7,y,10+i+Math.sin(time*2+i),p.glow);
    shape(c,null,[4,y+1,6,y-2,9,y-1],p.glow,2);
    oval(c,5,y+5,1.4,1,p.glow);
    oval(c,10,y+2,1,.85,p.dust);
    if (i>1) {
      halo(c,42,12,9,p.glow);
      oval(c,40,12,2,1.3,p.glow); oval(c,44,10,1,1,p.dust);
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
