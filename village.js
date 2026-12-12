// Fixed landmarks of the starting settlement. All coordinates are tile coordinates.
const TinymistVillage = (() => {
  const name = 'Duskwatch';
  const labels = {
    wall: 'Rampart', tower: 'Watchtower', gate: 'Duskwatch Gate',
    hearth: 'Spirit Circle', forge: 'Forge', inn: 'Wayfarer’s Rest',
    apothecary: 'Herbalist’s Lodge', hall: 'Keepers’ Hall'
  };
  const descriptions = {
    hearth: 'You return here when you fall. Take the lower left gate to find a fir and the first seams of coal and iron.',
    gate: 'Protection ends beyond the gates. The roads and the four tiles nearest the walls are protected from digging and building.',
    wall: 'The ramparts stop spirits from passing. Use one of the settlement’s four gates.',
    tower: 'The watch lanterns are visible from afar. You are safe inside the walls.',
    forge: 'Forge your first pickaxe here. An Iron Pickaxe can reach crystal in deeper layers.',
    apothecary: 'Brew healing potions from herbs found beyond the south gate.',
    inn: 'Wayfarers prepare for expeditions here. Check your supplies before you set out.',
    hall: 'The Keepers record discoveries and chart the lands beyond the walls.'
  };
  const buildings = new Map([
    ['-2,-1', 'hall'], ['2,-1', 'forge'], ['-2,1', 'inn'], ['2,1', 'apothecary']
  ]);

  function contains(x, y) { return Math.abs(x) <= 4 && Math.abs(y) <= 3; }
  function gateRoad(x, y) {
    return !contains(x, y) && ((y === 0 && Math.abs(x) <= 10) || (x === 0 && Math.abs(y) <= 9));
  }
  function terrainProtected(x, y) {
    return (Math.abs(x) <= 8 && Math.abs(y) <= 7) || gateRoad(x, y);
  }
  function landmark(x, y) {
    if (!contains(x, y)) return null;
    const edgeX = Math.abs(x) === 4, edgeY = Math.abs(y) === 3;
    if (edgeX && edgeY) return 'tower';
    if (edgeX || edgeY) return x === 0 || y === 0 ? 'gate' : 'wall';
    if (x === 0 && y === 0) return 'hearth';
    return buildings.get(x + ',' + y) || null;
  }
  function blocks(kind) { return !!kind && kind !== 'hearth' && kind !== 'gate'; }

  function roofHit(kind, x, y) {
    if (y >= -9) return false;
    if (kind==='tower') return y>=-52 && Math.abs(x)<18;
    if (kind==='gate') return y>=-36 && Math.abs(x)<16;
    if (!['forge','hall','inn','apothecary'].includes(kind)) return false;
    return y>=-50 && Math.abs(x)<Math.min(25,11+(y+50)*.75);
  }

  // A walkable apron connects every gate to the generated landscape. The southern
  // road passes a pond and reaches diggable ground beyond the apron.
  function outskirts(x, y) {
    if (contains(x, y)) return null;
    if (gateRoad(x, y)) return 'bank';
    if ((y === 5 && (x === 2 || x === 3)) ||
        (y === 6 && x >= 2 && x <= 4) || (y === 7 && x === 3)) return 'pond';
    if (x === -2 && y === 5) return 'pine';
    if (x === -1 && y === 6) return 'runestone';
    if (x === -2 && y === 6) return 'mushrooms_cyan';
    if ((Math.abs(x) <= 5 && Math.abs(y) <= 4) ||
        (Math.abs(x) <= 1 && Math.abs(y) <= 7) ||
        (Math.abs(y) <= 1 && Math.abs(x) <= 8) ||
        (x >= -2 && x <= 4 && y >= 4 && y <= 7)) return 'bank';
    return null;
  }

  const ink='#14191c', seam='#303237', gold='#bb9356';

  function paint(c,p,fill,stroke,width) {
    if (fill) { c.fillStyle=fill; c.fill(p); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(p); }
  }
  function path(c,d,fill,stroke=ink,width=1.15) {
    paint(c,new Path2D(d),fill,stroke,width);
  }
  function line(c,d,stroke=ink,width=.9) {
    path(c,d,null,stroke,width);
  }
  function oval(c,x,y,rx,ry,fill,stroke,width=1) {
    const p=new Path2D();
    p.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    paint(c,p,fill,stroke,width);
  }
  function at(c,x,y,size,fn) {
    c.save(); c.translate(x,y); c.scale(size,size);
    fn(c);
    c.restore();
  }

  function rubble(c,size=1) {
    c.save(); c.scale(size,size);
    path(c,'M-5 0l2 -3 5 -1 3 3 -2 2 -6 1z','#625e61',seam,.8);
    path(c,'M-5 0l2 -3 5 -1 1 1 -2 2z','#9b9285',null);
    oval(c,7,1,1.3,1.1,'#85796e',seam,.7);
    c.restore();
  }
  function sprig(c,flowers=false) {
    path(c,'M-4 0q-2 -3 -5 -5q4 0 7 3l-2 -7q3 1 4 6q1 -6 6 -7l-4 8q2 -2 6 -2l-5 5','#829746','#354030',.8);
    line(c,'M-2 0l-2 -5M1 0l2 -5','#aebd6c',1.25);
    if (flowers) {
      oval(c,-3,-5,2.1,2.4,'#ffe074','#734d2c',.75);
      oval(c,3,-7,1.8,2,'#fff3b3','#69502f',.75);
      oval(c,0,-3,1.6,1.8,'#ffb74b','#69502f',.6);
    }
  }

  // The paths meet at the gate centers. A few old flagstones break through
  // the dust where the watch road leads out into the grass.
  function drawRoad(c,tile) {
    const horizontal=tile.y===0, s=tile.detailSeed;
    c.save();
    if (horizontal) c.rotate(Math.PI/2);
    c.scale(s<.5 ? -1 : 1,(horizontal ? 24/22 : 1)*(s>.7 || s<.3 ? -1 : 1));
    const lean=3*Math.sin(s*40);
    path(c,'M-13 -23L-14 -15 -10 -10 -16 -12 '+(lean-15)+' -4 -18 0 -16 3 -14 2 -12 7 -14 17 -13 23H13L16 11 12 4 16 6 '+(lean+17)+' 1 13 0 12 -5 16 -12 14 -16 13 -23Z','#57563f',null);
    path(c,'M-10 -23L-12 -14 -7 -12 -10 -6 '+(lean-15)+' -2 -12 0 -10 8 -11 15 -10 23H10L12 12 '+(lean+9)+' 2 11 -3 8 -5 12 -17 10 -23Z','#69634f',null);
    const y=s*9;
    oval(c,-6,-10+y,3.8,1.5,'#575042');
    oval(c,3,14-y,2.6,.9,'#49433a');
    const worn=(s*47)%1;
    if (Math.abs(tile.x)+Math.abs(tile.y)<6) {
      for (let j=0;j<3;j++) {
        at(c,Math.sin(j*3+s)*1.5,14*j-14,1,c=>{
          path(c,'M-12 -4L-6 -6 9 -5 12 -3 10 5 1 4 -8 6 -12 3Z','#585454','#383331',.85);
          path(c,'M-12 -4L-6 -6 9 -5 10 0 7 3 -5 4 -10 3Z','#817863',null);
          line(c,'M-11 -3L-6 -5 6 -4','#9e8d70',.9);
          if (j===1) line(c,'M0 -5L-2 0 1 4M-2 0L-6 2','#524a49',.9);
        });
      }
    } else if (worn<.22) {
      c.save(); c.translate((worn-.2)*10,y*2.7-5); c.rotate(.33*Math.sin(s*22));
      path(c,'M-8 -11l7 -1 3 2 -1 5 -9 1 -2 -3z','#998777','#514843',.85);
      line(c,'M-9 -8l2 -2 6 -1','#c0af94');
      path(c,'M4 -7l6 -1 1 3 -5 1z','#86766b','#49454a',.7);
      c.restore();
    } else if (worn>.8) {
      oval(c,7,3,2,1.2,'#907552');
      oval(c,6,2,1.8,.85,'#ffe7b0');
      oval(c,1,-1,.88,.6,'#907552');
    }
    if (s<.3) line(c,'M-16 5l-3 -5 4 3 1 -6 1 6 3 -2M14 -10l3 -4 1 3','#3b493a',.9);
    c.restore();
  }
  function grass(c) {
    c.fillStyle='#485746'; c.fillRect(-218,-155,436,310);
    // Broken patches of shade beneath parapets, trees, and house eaves.
    for (const sign of [-1,1]) {
      c.save(); c.scale(sign,1);
      path(c,'M8 -136H195V131H-1L24 106 54 103 58 110 112 90 76 90 105 74 61 66 66 49 83 21 146 12 140 -22 91 -12 56 -26 81 -50 58 -57 111 -65 138 -84 32 -78 66 -88 37 -103 46 -111 13 -121Z','#3b493d',null);
      path(c,'M15 -115L64 -96 54 -94 112 -88 155 -97 131 -99 167 -104 183 -113H45Z M184 14L179 58 184 54 166 100 149 93 147 106 95 120 165 136 208 123 206 9Z','#313d36',null);
      path(c,'M39 -78Q51 -68 82 -69L65 -63 78 -61 33 -39 48 -54 23 -56Z M27 70Q39 77 63 72L55 78 87 85Q52 84 47 97L18 95Z','#515e46',null);
      c.restore();
    }
    // A broad, soft-edged meeting place and four narrow spokes.
    path(c,'M-13 -155L-16 -125 -11 -109 -20 -84 -17 -80 -22 -74 -26 -51 -40 -54 -53 -37 -72 -39 -84 -28 -115 -21 -151 -16 -155 -9 -162 -18 -171 -15 -178 -18 -216 -13V13L-164 15 -148 8 -154 16 -129 22 -95 13 -63 37 -45 39 -33 62 -29 56 -16 76 -14 106 -19 109 -13 129 -13 155H13L13 125 21 101 12 102 21 86 13 79 25 63 39 61 35 56 60 51 77 29 99 24 134 16 165 18 177 13H217V-13L167 -16 144 -8 146 -14 102 -20 81 -28 65 -23 44 -42 36 -58 21 -62 12 -78 17 -81 14 -111 19 -112 12 -131 13 -155Z','#525643',null);
    path(c,'M-11 -155L-12 -131 -9 -108 -15 -91 -10 -86 -17 -75 -15 -63 -24 -43 -32 -47 -53 -30 -80 -31 -84 -25 -117 -13 -134 -16 -129 -12 -158 -6 -156 -12 -180 -11 -217 -10V10L-175 11 -143 6 -144 12 -131 15 -95 8 -67 24 -43 34 -23 54 -23 47 -10 72 -12 112 -16 113 -10 136 -10 155H10L9 128 15 108 7 111 13 86 7 76 20 57 31 53 24 50 53 46 69 26 94 18 131 13 158 12 193 9 217 10V-10L165 -10 131 -6 132 -12 103 -13 74 -23 62 -18 31 -39 34 -43 18 -52 9 -78 14 -85 8 -99 13 -107 9 -122 10 -155Z','#69634f',null);
    path(c,'M-71 6Q-66 -20 -41 -23L-36 -30 -25 -28 -19 -42 -10 -38 -3 -65 7 -54 4 -40Q57 -32 63 3L44 14 51 19 21 37 8 33 -1 54 -15 29 -41 26 -39 18Z','#766d57',null);
    let seed=5438;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for (let i=0;i<50;i++) {
      const x=rnd()*415-207, y=rnd()*290-145;
      if (Math.abs(x)<20 || Math.abs(y)<17 || (x*x+y*y*1.6<3400)) {
        oval(c,x,y,.7+rnd()*2,.4+rnd()*.6,i%2 ? '#50494488' : '#867459');
      } else {
        const color=i%3 ? '#53613f99' : '#778756';
        if (i%4) oval(c,x,y,1+rnd()*4,.4+rnd(),color);
        else line(c,'M'+x+' '+y+'l-3 -3 4 1 1 -4 1 4 3 -2',color,1.1);
      }
    }
    for (const [x,y] of [[-176,-72],[84,92],[113,-101],[-42,-68],[-60,43]]) {
      at(c,x,y,.85,rubble);
      at(c,x+6,y,.8,p=>sprig(p,x%3===0));
    }
  }

  // Old cut stones fan out from the circle. Different lengths keep adjacent
  // joints staggered as the ring turns.
  function ring(c,r,w,n,start,stone,grout) {
    const da=Math.PI*2/n;
    for (let i=0;i<n;i++) {
      const a=i*da+start, end=a+da-.018;
      const p=new Path2D();
      p.arc(0,0,r+w-.8*Math.cos(i*25),a,end);
      p.arc(0,0,r,end,a,true);
      p.closePath();
      paint(c,p,stone[i%stone.length],grout,.8);
    }
  }
  function pennant(c,x,y,time) {
    c.save(); c.translate(x,y);
    line(c,'M0 1L0 -16',ink,1.65);
    c.transform(1,Math.sin(time*2.7+x)*.1,0,1,0,0);
    path(c,'M0 -15C7 -18 13 -10 20 -14L16 -9 19 -6Q14 -4 9 -7Q4 -9 0 -6Z','#7d3634',ink,1);
    path(c,'M2 -14Q8 -14 13 -11L9 -10 12 -8 3 -11Z','#ae5949',null);
    oval(c,0,-16,1.5,1.6,gold,ink,.8);
    c.restore();
  }
  // Paint the uninterrupted paths once in map space. Walls and buildings
  // are upright silhouettes, sorted with the rest of the landscape.
  let paving;
  function ground(c,t) {
    if (!paving) {
      paving=document.createElement('canvas');
      paving.width=436*2; paving.height=312*2;
      const p=paving.getContext('2d');
      p.scale(2,2); p.translate(218,156);
      p.lineJoin='round'; p.lineCap='round';
      grass(p);
      ring(p,22,10,12,.26,['#6a6660','#5f5b52','#746e63'],'#363336');
      oval(p,0,0,22,22,'#27444b',ink);
      oval(p,0,2,20,19,'#527b77');
      line(p,'M-13 9L-6 10M8 -10L13 -7','#7ba29a',2);
    }
    c.drawImage(paving,2*(193+t.x*48),2*(133+t.y*44),100,92,-1,-1,50,46);
  }

  function glow(c,x,y,r) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#ffb55772'); g.addColorStop(.34,'#f1953740'); g.addColorStop(1,'#f57d2400');
    c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
  }

  function wall(c,t) {
    // All lengths along a curtain wall follow one edge of the diamond.
    if (Math.abs(t.x)===4) c.scale(-1,1);
    c.transform(1,19/36,0,1,0,0);
    const gate=t.settlement==='gate';
    if (gate) {
      path(c,'M-21 2L-21-26Q-11-43 11-42L19-34V-6L11 3L6-2V-17Q-1-26-11-17L-12 0Z','#303039');
      path(c,'M-22 4V-24Q-17-35 0-35Q17-35 21-24V4H11V-12Q10-24 0-25Q-10-24-11-12V4Z','#67686a');
      path(c,'M-22-24Q-9-45 19-37L21-24Q2-45-22-24Z','#98938a');
      line(c,'M-17 3V-15Q-14-29 0-30Q14-29 16-15V3M-21-9H-11M11-9H20M0-34V-25M-11-32L-6-23M10-32L6-23',seam,.8);
      path(c,'M-4-34L4-34 3-27 0-23-3-26Z',gold);
      for (const x of [-16,16]) {
        path(c,'M'+(x-1.8)+'-14h3.6v6h-3.6Z','#ffcf7e',ink,.85);
        glow(c,x,-11,19);
      }
      return;
    }
    const a=10+t.detailSeed*5, k=t.detailSeed*14-9;
    path(c,'M-18.5 4V-13H18.5V4Z',t.detailSeed>.42?'#515353':'#59595b',seam,.85);
    path(c,'M-18.5-13L-11-21H25L18-13Z','#7c7d7a',seam,.9);
    line(c,'M-18-5H1M7-5H18M'+k+'-13v8M-10-5v7M8-5v5',seam,.75);
    if (t.detailSeed<.68) {
      path(c,'M-12-13V-19H1V-13Z','#636569');
      path(c,'M-12-19L-5-26H7L1-19Z','#8c8f89');
      path(c,'M1-13L7-20V-26L1-19Z','#404447');
    }
    if (a>12) path(c,'M-20 4L-13-1-15 2-7 0 2 4H12L6 6-13 7Z','#515f3b',null);
    if (a>13) path(c,'M5-13L11-20 19-19 14-16 17-17 14-12 10-13 9-5 7-11 3-11Z','#647640',seam,.65);
  }

  function tower(c,time) {
    oval(c,4,4,23,9,'#080b105c');
    path(c,'M-16 4L-14-35H14L17 4Q2 14-16 4Z','#696a67');
    path(c,'M2 8L4-31 13-34 16 4Q9 8 2 8Z','#474949',null);
    line(c,'M-15-6Q-5-2 2-3M-14-20Q-5-16 14-19M-9-19V-10M9-9V-3M-1-2V8M5-25V-19',seam,.85);
    path(c,'M-7-10V-19Q-5-25-3-18V-9Z',ink);
    path(c,'M-17-32L-19-39Q-2-45 19-39L17-32Q0-24-17-32Z','#494c4b');
    path(c,'M-22-36Q-12-42 0-63Q10-43 22-36Q-2-27-22-36Z','#3b4949');
    path(c,'M0-62Q3-45 0-33Q14-33 20-36Q9-43 0-62Z','#243133',null);
    line(c,'M-15-42Q-7-38 4-39M-9-49L-5-48','#708078');
    pennant(c,0,-61,time);
    at(c,-14,5,1,sprig);
  }

  const roofs={
    hall:['#374b4c','#293539'], inn:['#764337','#502f2f'],
    forge:['#4b4648','#373439'], apothecary:['#4e5e48','#324035']
  };
  function cottage(c,kind,time) {
    const [roof,shade]=roofs[kind];
    const forge=kind==='forge', hall=kind==='hall', inn=kind==='inn';
    if (inn || hall) c.scale(-1,1);
    path(c,'M-28 1L0-10 34-4 44 3 22 8 10 15-7 14Z','#0b0c165f',null);
    path(c,'M-25 1V-23L-9-45 5-15V14Z','#a09478');
    path(c,'M5 14V-15L28-26V2Z','#675947');
    path(c,'M-25 1V-5L5 8 28-4V2L5 14Z','#625f57');
    line(c,'M-24-19L5-6 27-17M-22-19V0M3-10V11M26-24V2M-10-34V-16',seam,2);
    path(c,'M-16 5V-6Q-15-16-6-9V9Z','#48392e');
    line(c,'M-13-8V5M-15-1L-7 2',ink,.85);
    oval(c,-8,2,1.3,1.3,gold,ink,.65);
    path(c,'M12 1V-9L20-13V-3Z',forge?'#ef9250':'#f9d68b');
    line(c,'M16-11V-2M11-4L21-9',seam,1.2);
    path(c,'M-31-18L-12-48 12-60Q18-38 34-23L5-10Q-6-19-13-39L-25-17Z',roof,ink,1.45);
    path(c,'M-12-48L12-60Q18-38 34-23L5-10Q8-13 5-18L0-26 5-24Q-7-35-12-48Z',shade,null);
    line(c,'M-30-18L-12-48 12-60M-12-48Q-9-31 6-12L32-24',ink,1.35);
    line(c,'M-6-34L10-42M2-23L21-32M13-29L16-26','#ede2c182',1.15);
    if (forge) {
      path(c,'M9-38V-59L17-62 23-59V-43L15-39Z','#71675d');
      path(c,'M8-54V-60L16-64 24-60V-54L16-51Z','#8b8175');
      line(c,'M11-60L16-62 21-60 16-58Z',seam,1.65);
      for (let i=0;i<3;i++) {
        const u=(time*.48+i/3)%1;
        oval(c,16+u*7+Math.sin(u*6)*2,-63-u*26,2+u*5,3+u*4,'rgba(202,204,192,'+(1-u)*.37+')');
      }
      path(c,'M9 10L8 4 2 0H25L18 5 19 9 21 11H7Z','#595654');
    } else if (hall) {
      pennant(c,12,-58,time);
      path(c,'M-16-24L-10-29-5-21-10-16Z',gold);
    } else if (inn) {
      line(c,'M-22-15L-34-21V-14',ink,1.8);
      path(c,'M-39-15L-28-11V1L-39-3Z','#af7546');
      line(c,'M-36-10V-6L-32-5V-9','#fff1bb',2);
    } else {
      path(c,'M-17-19Q-7-16-3-12L-7-8-20-13Z','#849048');
      at(c,17,5,1.2,p=>sprig(p,true));
    }
    glow(c,16,-6,forge ? 38 : 25);
    at(c,-22,2,.75,sprig);
  }

  const saplings=new Map([['-3,1',.14],['3,-2',.08],['-2,-2',.73],['-2,2',.04],['2,2',.62]]);
  function draw(c,t,x,y,time) {
    const kind=t.settlement, seed=saplings.get(t.x+','+t.y);
    if (!kind && seed===undefined) return;
    c.save(); c.translate(x,y); c.lineJoin='round'; c.lineCap='round';
    if (seed!==undefined) {
      c.scale(.89,.89);
      TinymistGrove.draw(c,{...t,prop:{type:'pine',seed}},0,1,time);
    } else if (kind==='tower') tower(c,time);
    else if (kind==='wall' || kind==='gate') wall(c,t);
    else if (roofs[kind]) cottage(c,kind,time);
    c.restore();
  }
  return { name, labels, descriptions, contains, gateRoad, terrainProtected, landmark, blocks, roofHit, outskirts, drawRoad, ground, draw };
})();
