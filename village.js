// Fixed landmarks of the starting settlement. All coordinates are tile coordinates.
const TinymistVillage = (() => {
  const name = 'Duskwatch';
  const labels = {
    wall: 'Rampart', tower: 'Watchtower', gate: 'Duskwatch Gate',
    hearth: 'Spirit Circle', forge: 'Forge', inn: 'Wayfarer’s Rest',
    apothecary: 'Herbalist’s Lodge', hall: 'Keepers’ Hall'
  };
  const descriptions = {
    hearth: 'You return here when you fall. Beyond the south gate, look for a soft bank by the pond on the right and a fir on the left.',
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
    // Test only the silhouette above the tile. The floor remains selectable
    // beside the spires, dormer, and forge chimney.
    if (y >= -22) return false;
    if (kind==='tower') return y>=-51 && Math.abs(x)<=1+(y+51)*.65;
    if (kind==='forge' && y>=-46 && x>=6 && x<=19) return true;
    if (kind==='gate') return y>=-34 && Math.abs(x)<=18;
    if (kind==='apothecary') return y>=-39 && x>=-9-(y+39)*.3 && x<=8+(y+39)*.25;
    if (!['forge','hall','inn'].includes(kind)) return false;
    const rise=y+(kind==='hall' ? 46 : 34);
    return rise>=0 && x>=-8-rise*.5 && x<=12+rise*.35;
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

  const ink='#191922', seam='#393540', gold='#dbad63';
  const face='#595661', shade='#363541', cap='#939097', joint='#2e2c36';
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
    path(c,'M-13 -23L-14 -15 -10 -10 -16 -12 '+(lean-15)+' -4 -18 0 -16 3 -14 2 -12 7 -14 17 -13 23H13L16 11 12 4 16 6 '+(lean+17)+' 1 13 0 12 -5 16 -12 14 -16 13 -23Z','#5f6556',null);
    path(c,'M-10 -23L-12 -14 -7 -12 -10 -6 '+(lean-15)+' -2 -12 0 -10 8 -11 15 -10 23H10L12 12 '+(lean+9)+' 2 11 -3 8 -5 12 -17 10 -23Z','#817362',null);
    const y=s*9;
    oval(c,-6,-10+y,3.8,1.5,'#695c55');
    oval(c,3,14-y,2.6,.9,'#524c4a');
    const worn=(s*47)%1;
    if (Math.abs(tile.x)+Math.abs(tile.y)<6) {
      for (let j=0;j<3;j++) {
        at(c,Math.sin(j*3+s)*1.5,14*j-14,1,c=>{
          path(c,'M-12 -4L-6 -6 9 -5 12 -3 10 5 1 4 -8 6 -12 3Z','#665e5a','#443d40',.85);
          path(c,'M-12 -4L-6 -6 9 -5 10 0 7 3 -5 4 -10 3Z','#94857a',null);
          line(c,'M-11 -3L-6 -5 6 -4','#cab495',.9);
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
    c.fillStyle='#536849'; c.fillRect(-218,-155,436,310);
    // Broken patches of shade beneath parapets, trees, and house eaves.
    for (const sign of [-1,1]) {
      c.save(); c.scale(sign,1);
      path(c,'M8 -136H195V131H-1L24 106 54 103 58 110 112 90 76 90 105 74 61 66 66 49 83 21 146 12 140 -22 91 -12 56 -26 81 -50 58 -57 111 -65 138 -84 32 -78 66 -88 37 -103 46 -111 13 -121Z','#3a5142',null);
      path(c,'M15 -115L64 -96 54 -94 112 -88 155 -97 131 -99 167 -104 183 -113H45Z M184 14L179 58 184 54 166 100 149 93 147 106 95 120 165 136 208 123 206 9Z','#283835',null);
      path(c,'M39 -78Q51 -68 82 -69L65 -63 78 -61 33 -39 48 -54 23 -56Z M27 70Q39 77 63 72L55 78 87 85Q52 84 47 97L18 95Z','#65764c',null);
      c.restore();
    }
    // A broad, soft-edged meeting place and four narrow spokes.
    path(c,'M-13 -155L-16 -125 -11 -109 -20 -84 -17 -80 -22 -74 -26 -51 -40 -54 -53 -37 -72 -39 -84 -28 -115 -21 -151 -16 -155 -9 -162 -18 -171 -15 -178 -18 -216 -13V13L-164 15 -148 8 -154 16 -129 22 -95 13 -63 37 -45 39 -33 62 -29 56 -16 76 -14 106 -19 109 -13 129 -13 155H13L13 125 21 101 12 102 21 86 13 79 25 63 39 61 35 56 60 51 77 29 99 24 134 16 165 18 177 13H217V-13L167 -16 144 -8 146 -14 102 -20 81 -28 65 -23 44 -42 36 -58 21 -62 12 -78 17 -81 14 -111 19 -112 12 -131 13 -155Z','#63674d',null);
    path(c,'M-11 -155L-12 -131 -9 -108 -15 -91 -10 -86 -17 -75 -15 -63 -24 -43 -32 -47 -53 -30 -80 -31 -84 -25 -117 -13 -134 -16 -129 -12 -158 -6 -156 -12 -180 -11 -217 -10V10L-175 11 -143 6 -144 12 -131 15 -95 8 -67 24 -43 34 -23 54 -23 47 -10 72 -12 112 -16 113 -10 136 -10 155H10L9 128 15 108 7 111 13 86 7 76 20 57 31 53 24 50 53 46 69 26 94 18 131 13 158 12 193 9 217 10V-10L165 -10 131 -6 132 -12 103 -13 74 -23 62 -18 31 -39 34 -43 18 -52 9 -78 14 -85 8 -99 13 -107 9 -122 10 -155Z','#817362',null);
    path(c,'M-71 6Q-66 -20 -41 -23L-36 -30 -25 -28 -19 -42 -10 -38 -3 -65 7 -54 4 -40Q57 -32 63 3L44 14 51 19 21 37 8 33 -1 54 -15 29 -41 26 -39 18Z','#92816a',null);
    let seed=5438;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for (let i=0;i<50;i++) {
      const x=rnd()*415-207, y=rnd()*290-145;
      if (Math.abs(x)<20 || Math.abs(y)<17 || (x*x+y*y*1.6<3400)) {
        oval(c,x,y,.7+rnd()*2,.4+rnd()*.6,i%2 ? '#50494488' : '#c6ab86');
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
  function light(c,x,y,r,tint) {
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,tint+'ad');
    glow.addColorStop(.24,tint+'46');
    glow.addColorStop(1,tint+'00');
    c.fillStyle=glow;
    c.fillRect(x-r,y-r,2*r,2*r);
  }

  function courtyard(c) {
    c.save();
    c.scale(1,.74);
    ring(c,33,12,12,.26,['#736b66','#817770','#716d6a'],'#4d4546');
    oval(c,0,0,35,35,'#43414b','#bea376',1.25);
    oval(c,0,0,31,31,'#646069','#1f2229',1.6);
    for(let i=0;i<8;i++) {
      c.rotate(Math.PI/4);
      const r=i%2 ? 52 : 41;
      path(c,'M-5 -32L0 -'+r+' 5 -32 0 -26Z','#50454a','#c5a775',1.25);
      path(c,'M0 -'+(r-4)+'L2 -33 0 -30Z','#ddbd79',null);
    }
    c.restore();
    oval(c,1,3,25,17,'#75614b');
    oval(c,0,1.5,24,16,'#7c7970',ink,1.3);
    oval(c,0,-1,24,16,'#afa28b',ink,1.4);
    c.save(); c.translate(0,-1); c.scale(1,.66);
    ring(c,16,7,10,.12,['#9b9686','#867969','#908070','#b3a78a'],seam);
    c.restore();
    oval(c,0,-1,16.3,11.3,'#305957',ink);
    oval(c,0,.4,14.4,9.3,'#59b8a9','#bbf3d9');
    for (const x of [-109,80,155,-183]) {
      at(c,x,Math.sin(x)*6,.8,c=> {
        path(c,'M-10 0l3 -5 11 -1 6 3 -1 6 -14 1Z','#8e8279','#655654',1);
        line(c,'M-7 -3L3 -5','#b6a48c',1.5);
      });
    }
  }
  function birch(c) {
    oval(c,6,0,20,5,'#3f503889');
    path(c,'M-6 1Q0 -4 -4 -17L-8 -25 -15 -31 -15 -34 -6 -27 -3 -28 0 -41 2 -40 0 -23 4 -20 11 -29 14 -27 8 -19 2 -14 3 -5 7 0 2 -1 -2 1Z','#ebe3c6');
    line(c,'M1 -16L1 -6 3 -3M-5 -24L-1 -17M6 -19L11 -25','#a99975',1.8);
    line(c,'M-3 -5l4 -1M0 -12h2M-5 -18h4M-6 -26l-2 2M0 -30h2',ink,1.7);
    path(c,'M-6 -30Q-21 -23 -25 -32C-30 -44 -18 -54 -11 -52Q-4 -64 11 -57Q23 -51 22 -35Q20 -25 7 -27L3 -29Q-3 -27 -6 -30Z','#758d42','#343625',1.4);
    path(c,'M-26 -34Q-20 -33 -14 -37L-17 -33Q-10 -32 -6 -40Q-5 -34 1 -34L-1 -37Q15 -32 21 -43Q23 -22 4 -30Q-1 -28 -6 -31Q-22 -23 -26 -34Z','#3d5735',null);
    path(c,'M-23 -38Q-23 -51 -12 -51L-10 -48Q-4 -60 7 -56Q1 -54 -4 -46L-6 -49 -13 -44 -13 -47Z','#a0b953',null);
    line(c,'M-8 -34Q-13 -45 -5 -52M10 -31Q16 -31 17 -38M-19 -41l1 -3 1 4M6 -56l-1 -5 3 3','#42552a',.9);
    at(c,-7,0,.9,c=>sprig(c,true));
    at(c,6,1,.75,rubble);
  }

  function poplar(c) {
    oval(c,-3,0,20,4,'#40513270');
    path(c,'M-8 1Q-1 -2 -2 -13L-4 -28 -15 -35 -14 -38 -3 -33 -4 -51H1L0 -29 10 -42 12 -40 6 -29 1 -24Q0 -5 7 -1L0 -2 -2 0Z','#f1e7c9');
    line(c,'M-1 -25L0 -8 3 -2M1 -26L8 -34','#b1a77e',1.8);
    line(c,'M-2 -5l4 -1M-1 -10h2M-2 -17l3 -1M-3 -23h2M1 -28l2 1',ink,1.9);
    path(c,'M-7 -50Q-12 -64 -10 -73Q-4 -85 9 -78C15 -74 15 -62 12 -53Q9 -44 -7 -50Z','#8d9f41');
    path(c,'M-19 -37Q-24 -47 -20 -56Q-18 -62 -7 -62Q5 -61 1 -40Q-5 -32 -19 -37Z','#617e3f');
    path(c,'M-19 -37L-21 -48Q-18 -38 -12 -43L-14 -40Q-8 -39 -1 -48L0 -40Q-9 -34 -19 -37Z','#354834',null);
    path(c,'M5 -36Q3 -57 13 -60C25 -64 24 -54 22 -41Q18 -33 5 -36Z','#688235');
    path(c,'M6 -36L6 -47Q8 -40 16 -43L14 -41 22 -46Q20 -34 6 -36Z','#3e5933',null);
    line(c,'M1 -74L4 -76 3 -71M-16 -57Q-21 -54 -19 -46M19 -56L18 -53 21 -54','#465831',.9);
    at(c,8,0,.8,sprig);
  }

  function fir(c) {
    oval(c,4,0,22,4,'#41533799');
    path(c,'M-16 1Q-7 -1 -6 -9L-4 -28 4 -29Q-2 -1 13 -1L3 1 -6 0Z','#986043');
    line(c,'M-4 -16L-5 -4 -8 -2M0 -16L0 -8 4 -2',ink,1.1);
    path(c,'M-24 -21Q-13 -20 -7 -45L3 -65Q10 -38 17 -39L12 -37Q21 -26 26 -31Q23 -23 15 -24L18 -18Q9 -17 6 -23L6 -15 -2 -24 -8 -15 -8 -22Q-15 -15 -24 -21Z','#244635');
    path(c,'M-22 -21Q-10 -23 -6 -42L7 -42Q13 -28 23 -28L15 -26 15 -29 11 -25 6 -31 5 -20 -3 -34 -8 -21 -7 -26Q-11 -20 -22 -21Z','#456736',null);
    path(c,'M-18 -37Q-8 -32 0 -66L3 -75Q5 -51 17 -48L11 -48 14 -43 9 -44Q12 -37 18 -38Q15 -33 9 -36L11 -31 2 -38 -3 -27 -5 -36 -11 -31 -10 -36Q-14 -34 -18 -37Z','#699244');
    path(c,'M-13 -38Q-3 -48 3 -72L3 -57 7 -53 3 -55 6 -47 1 -52 -3 -40 -3 -46Z','#a1b950',null);
    line(c,'M-8 -49Q-3 -48 1 -64M5 -54Q9 -45 15 -48M-3 -30L0 -40 5 -34M-11 -17L-8 -23','#2b482d');
    at(c,10,2,.75,rubble);
    at(c,-11,0,.7,p=>sprig(p,true));
  }
  function moss(c) {
    path(c,'M-13 0L-8 -3 -6 -1 -2 -5 -3 -2 4 -3 9 -1 13 -2 11 2 7 3 4 9 2 4 -2 3 -4 5 -6 2 -9 2 -11 8Z','#6a873e','#303826',.9);
    path(c,'M-9 0L-4 -1 -6 1 4 -2 2 0 9 0 4 2 -1 1 -5 2Z','#a1ae54',null);
    line(c,'M4 5q-3 5 1 8t-1 6','#313a25',2.4);
    line(c,'M4 5q-3 5 1 8t-1 6','#849d34',.95);
  }
  function lamp(c) {
    oval(c,0,0,9,10,'#ffc54024');
    path(c,'M-3 -3L0 -6 3 -3 2 3 0 5 -2 3Z','#f4ac43');
    line(c,'M-3 -3H3M-2 3H2',seam,1);
    line(c,'M-.6 -1L0 1','#fffac5',2);
  }
  function pennant(c,x,y,time) {
    c.save(); c.translate(x,y);
    line(c,'M0 1L0 -16',ink,1.65);
    c.transform(1,Math.sin(time*2.7+x)*.1,0,1,0,0);
    path(c,'M0 -15C7 -18 13 -10 20 -14L16 -9 19 -6Q14 -4 9 -7Q4 -9 0 -6Z','#9c2c36',ink,1);
    path(c,'M2 -14Q8 -14 13 -11L9 -10 12 -8 3 -11Z','#d95740',null);
    oval(c,0,-16,1.5,1.6,gold,ink,.8);
    c.restore();
  }
  function horizontalWall(c,south) {
    c.save();
    c.beginPath(); c.rect(-174,-32,154,56); c.rect(20,-32,154,56); c.clip();
    path(c,'M-174 -11H174V13L152 14 95 13 67 15 37 13 -29 14 -106 13 -171 14Z',face);
    path(c,'M-174 -9H174V-5L137 -2 103 -5 91 -3 65 -5 44 0 0 -5 -56 -2 -82 -4 -153 -2 -174 -6Z',shade,null);
    for (let i=0;i<18;i++) {
      if (i%4===0) continue;
      const x=-171+19*i;
      at(c,x,0,1,c=>{
        const f=(i*67%7)-3;
        line(c,'M0 4L5 3.5 6 4.5 19 4M'+(10+f)+' 4l1 -5 -1 -4M2 5l-1 5 2 3',seam,.87);
        if (i%3===0) line(c,'M4 6l1 2M14 9l2 1M9 -3v2',joint,.88);
      });
    }
    path(c,'M-174 -15H174V-7H-174Z',cap);
    line(c,'M-174 -10H173',seam,1);
    for (let i=0;i<17;i++) {
      const x=-164+i*20, r=(i*17+(south ? 0 : 44))%13;
      at(c,x,-10,1,c=>{
        line(c,'M9 -5L8 3',joint,.9);
        if (r===3 || r===12) {
          path(c,'M-6 0L-7 -6 -4 -7 -2 -4 3 -3 7 -6 6 0Z',face);
          line(c,'M-7 -6L-5 -8 -3 -6 -2 -4 2 -4',cap,1);
          return;
        }
        c.transform(.94+.12*Math.sin(r),.06*Math.cos(i),.13*Math.sin(r),.64+r*.046,0,0);
        path(c,'M-6 -1L-6 -9 -3 -13 8 -12 8 -5 6 0Z',face);
        path(c,'M-6 -9L-3 -13 8 -12 5 -8Z',cap,joint,.9);
        path(c,'M5 -8L8 -12 8 -5 6 0Z',shade,joint,.8);
        if (r%3===0) line(c,'M-2 -11L0 -9 -2 -6 1 -3',joint,.9);
      });
    }
    const ivy=south ? [[-159,.84],[-89,1.2],[-70,.62],[68,.7],[89,.44],[143,1.14]] :
      [[-116,.76],[-52,.56],[-35,1.12],[56,1.1],[138,.59],[153,.8]];
    for (const [x,s] of ivy) at(c,x,-9,s,moss);
    for (const x of (south ? [-132,-107,-52,32,89,158] : [-152,-75,80,111])) {
      at(c,x,14,.77,rubble);
      if (x%2===0) at(c,x+6,15,.8,sprig);
      if (x%3===0) at(c,x,1,1,c=>line(c,'M-4 -10L0 -7 -2 -1 2 2 1 7 6 12M-2 -1L-6 3',joint,1));
    }
    c.restore();
  }
  function sideWall(c) {
    path(c,'M-9 -125H10V125H-9Z',face);
    path(c,'M-9 -125H-3V125H-9Z',shade);
    for (let i=-5;i<=5;i++) {
      if (!i) continue;
      at(c,0,i*21,1,c=>{
        path(c,'M-8 -10L6 -11 10 -7 9 10 -4 11 -8 9Z',cap,seam,.9);
        path(c,'M-4 -6L-1 -10 10 -10 13 -7 13 3 10 7 -3 6Z',face);
        path(c,'M-3 -6L-1 -10 10 -10 13 -7 10 -4Z','#cfc0a7',joint,.9);
        if (i%3===0) at(c,-4,-1,.7,moss);
      });
    }
    path(c,'M-15 -12L5 -12 7 -15 13 -13V13H-15Z','#817362',null);
    for (const y of [-17,17]) {
      at(c,0,y,1,c=>{
        path(c,'M-13 -7L0 -10 14 -6 12 6 3 9 -12 8Z',shade);
        path(c,'M-13 -7L-11 -10 9 -10 14 -6 11 -3 -12 -2Z',cap);
        at(c,2,0,1,lamp);
      });
    }
  }
  function gate(c) {
    // Tall broken arch, with a clear walkable opening underneath.
    path(c,'M-16 11V-19L-5 -24H15V8L10 12 5 10 0 14 -5 11Z','#855f404f',null);
    line(c,'M-13 -6L-8 -7 0 -6 10 -8 M-13 0L7 -1 13 0M-13 6L-8 5 4 6 13 5M-4 -6V0 M6 -1V6','#76604877',.9);
    path(c,'M-27 16L-25 -9 -26 -19 -20 -27 -12 -28 -8 -33 15 -32 21 -25 26 -18 25 8 28 15 13 16 13 -2Q13 -16 0 -21Q-13 -16 -13 -2V16Z',shade);
    path(c,'M-25 -13L-23 -20 -15 -27 12 -30 20 -24 25 -17 22 -16 22 13 14 14 14 -5Q12 -18 0 -23Q-12 -20 -16 -4V15H-24Z',face);
    path(c,'M-19 -1Q-19 -19 0 -27Q19 -19 19 -1L13 0Q13 -16 0 -21Q-13 -16 -13 0Z',cap);
    line(c,'M-12 -7L-18 -9M-9 -14L-14 -17M12 -7L18 -9M9 -14L14 -17M-24 6L-14 7M14 8L24 7',joint);
    path(c,'M-21 -27L-18 -32 -8 -32 -4 -35 15 -35 20 -30 15 -27 2 -29 -16 -25Z',cap);
    path(c,'M-5 -28L2 -30 6 -28 3 -20 -2 -20Z','#cdb68e');
    line(c,'M0 -26L1 -23 2 -26',joint,1.25);
    for (const x of [-21,21]) {
      c.save(); c.translate(x,0);
      path(c,'M-6 16L-5 11 5 10 6 15 3 18 -6 18Z',face);
      line(c,'M-4 12L4 12',cap,2);
      at(c,0,-4,1.2,lamp);
      c.restore();
    }
    at(c,-17,-24,.72,moss);
    at(c,24,17,.83,sprig);
    at(c,-26,18,.85,rubble);
  }
  function tower(c) {
    path(c,'M-17 17L-14 8 -14 -17 13 -18 15 10 18 17 10 21 -8 21Z',face);
    path(c,'M-13 -14L13 -15 14 7 17 17 8 20 4 20 8 6 6 -8 -12 -11Z',shade,null);
    line(c,'M-14 -5L-6 -4 6 -4 14 -6M-14 4L-8 5 8 5 14 3M-14 11L-6 13 7 13 15 10M5 -4L4 -11M-8 -4V4M6 5V13M-10 5L-9 12',seam);
    path(c,'M-5 5V-2Q-4 -6 -1 -7Q2 -6 2 -2V5Z',ink);
    line(c,'M-2 -2V2','#ffcd72',2.4);
    path(c,'M-17 -15L-18 -21 19 -22 18 -16 10 -12 -8 -12Z',cap);
    path(c,'M-21 -20Q-5 -35 -3 -44L1 -51Q6 -33 21 -21L11 -17 -7 -16Z','#4a6868',ink,1.4);
    path(c,'M1 -48Q5 -30 19 -21L11 -18 2 -17Q6 -28 1 -48Z','#364751',null);
    path(c,'M-18 -21Q-9 -30 -4 -41L-1 -43Q-6 -25 -11 -20Z','#6d9590',null);
    line(c,'M-11 -31L-6 -29 8 -29M-16 -25Q-2 -20 15 -25','#27373f',1.2);
    line(c,'M-17 -20Q-4 -15 17 -20',gold,1.35);
    at(c,12,-14,.72,moss);
    at(c,-14,18,.8,sprig);
  }
  function cottage(c) {
    path(c,'M-19 -12L16 -12 18 12 11 17 -18 15Z','#ad8767');
    path(c,'M10 -12L16 -12 18 12 11 17Z','#936346');
    path(c,'M-19 -12L10 -12 11 -3 4 -5 -8 -2 -19 -4Z','#784e42',null);
    line(c,'M-17 -10L-16 12M10 -10L11 14M-17 10L10 11 17 8M-5 -12L-7 12','#533b32',2.4);
    path(c,'M-4 13V4Q-4 -1 0 -2Q5 -2 5 4V14Z','#653c31');
    line(c,'M-1 2V11M2 3V10','#a06337');
    oval(c,3,7,1,1,gold);
    path(c,'M-19 12L11 13 18 10 18 16 11 19 -20 17Z',face);
    line(c,'M-18 13L9 14M12 14L17 12',cap,1.3);
    path(c,'M-7 13L6 13 7 19 -8 19Z',cap);
    line(c,'M-7 16H6',seam);
    path(c,'M-14 7V0H-9V7Z','#ffb438');
    line(c,'M-12 1V5','#fff5a3',1.8);
    line(c,'M-15 3H-8',ink);
  }
  function hall(c) {
    // Tall library spire with a gilt compass over the doors.
    path(c,'M-19 -14L13 -12 18 12 11 19 -18 17Z',face);
    path(c,'M7 -12L14 -15 18 12 11 19 6 16Z',shade);
    line(c,'M-18 -1L8 0M-17 8L10 10M-12 -1L-14 -7M-10 10V15M11 3L16 2',joint);
    path(c,'M-8 14V2Q-8 -4 -2 -7Q4 -4 4 2V14Z','#4a3330');
    line(c,'M-10 13V3Q-11 -6 -2 -10Q7 -6 6 3V14',cap,2.1);
    line(c,'M-2 -5V11',ink,1.5);
    for (const x of [-14,10]) at(c,x,2,.82,lamp);
    path(c,'M-12 12L6 12 10 20 -15 20Z',cap);
    line(c,'M-13 15L7 15M-14 18H9',seam);
    path(c,'M-25 -9Q-14 -21 -7 -42L-2 -47 11 -42Q13 -21 23 -10L14 -6 5 -8 -2 -12 -13 -6Z','#3f556a',ink,1.5);
    path(c,'M-4 -44L10 -41Q12 -21 21 -10L14 -7 5 -9Q1 -29 -4 -44Z','#242939',null);
    path(c,'M-21 -10Q-13 -21 -7 -40L-4 -43 -11 -17 -16 -10Z','#6c8495',null);
    line(c,'M-10 -32L1 -33 12 -32M-14 -24L2 -26 15 -24M-19 -16L3 -19 18 -17','#253345',1.3);
    line(c,'M-22 -9L-13 -8 -2 -14 8 -9 14 -8 20 -10',gold,1.5);
    path(c,'M-3 -32L5 -25 -2 -16 -10 -24Z','#253b54',gold,1.15);
    path(c,'M-3 -30L-1 -25 2 -25 -2 -23 -2 -19 -4 -23 -7 -24 -4 -26Z','#fff2ab',null);
    at(c,-16,16,.73,sprig);
    at(c,14,18,.85,rubble);
  }
  function forge(c) {
    path(c,'M6 -11L7 -42 18 -43 18 -14Z',face);
    path(c,'M14 -40V-17H18V-43Z',shade);
    line(c,'M7 -34H14L18 -35M11 -34V-39',seam);
    path(c,'M5 -44L20 -45 20 -40 16 -38 5 -39Z',cap);
    path(c,'M6 -44L10 -47 20 -46 15 -43Z',shade);
    path(c,'M-20 15L-17 -16H16L19 13 12 17Z','#986b52');
    path(c,'M-16 -12L17 -13 18 12 7 15 9 -3 -17 -7Z','#6e4740',null);
    line(c,'M-17 -3L12 -2M-18 4L13 5M-19 11L11 12M-14 4V11M7 -3V4','#5b3d34');
    path(c,'M-18 13V3Q-17 -7 -5 -8Q6 -8 7 3V14Z',face);
    path(c,'M-14 12V3Q-13 -4 -5 -4Q3 -3 3 3V13Z','#36272b');
    line(c,'M-14 0L-17 -2M2 1L6 -1M-6 -4L-6 -8',joint);
    path(c,'M-13 11Q-14 6 -10 3L-9 7Q-5 3 -6 -2Q0 1 -2 8L1 5 1 11Z','#f27a28',null);
    path(c,'M-10 12L-7 6 -6 9 -3 4 -1 12Z','#fff096',null);
    path(c,'M-24 -9L-12 -32 -6 -34 11 -30 20 -9 11 -6 -6 -11Z','#892f31',ink,1.5);
    path(c,'M-10 -31L-6 -33 10 -29 18 -10 12 -8 0 -11Z','#4e202b',null);
    line(c,'M-15 -25L-9 -26 13 -23M-20 -17L-6 -20 16 -16',joint,1.35);
    line(c,'M-21 -11L-6 -14 10 -9 17 -11','#ec9b4e',1.7);
    path(c,'M4 19L5 12 16 12 18 19Z','#774531');
    path(c,'M-1 4L12 4 14 2 21 3 21 7 15 8 14 12 18 14 5 14 8 11 6 8 2 7Z','#45454d');
    line(c,'M2 5H11M15 4H20','#bfbcb1',1.5);
    at(c,-18,17,.75,rubble);
  }
  function inn(c) {
    cottage(c);
    path(c,'M-24 -6L-16 -16 -10 -32 -4 -35 15 -32Q17 -16 23 -9L17 -5 1 -9 -12 -4Z','#832735',ink,1.5);
    path(c,'M-7 -32Q2 -21 3 -10L17 -6 21 -9Q16 -18 14 -31Z','#4a1f2c',null);
    line(c,'M-14 -23L-6 -25 16 -22M-19 -15L-8 -18 19 -14','#542c29',1.2);
    line(c,'M-21 -8L-11 -7 -2 -11 16 -8 20 -10M-7 -33L13 -30','#ca7247',1.8);
    path(c,'M-17 -11L-10 -25 1 -11 -1 -6 -15 -5Z','#bd875b');
    line(c,'M-20 -11L-10 -26 3 -11','#673729',2.8);
    oval(c,-9,-13,3.8,4.1,'#ffb748',ink,1.2);
    line(c,'M-9 -16V-10M-12 -13H-6',seam);
    line(c,'M8 1V-7H22M18 -6V-2',ink,2.3);
    path(c,'M11 -3H24L23 7 18 10 12 7Z','#8d5237');
    path(c,'M15 0H19V5H15Z',gold,'#ffe792',.8);
    line(c,'M19 1Q24 1 19 4','#ffe792',1.25);
    at(c,-18,16,.9,p=>sprig(p,true));
  }
  function herbalist(c) {
    cottage(c);
    path(c,'M-24 -6Q-10 -16 -9 -33Q0 -32 8 -40Q6 -23 23 -9L18 -4 3 -7 -13 -3Z','#346260',ink,1.5);
    path(c,'M-4 -31L7 -38Q6 -22 21 -9L16 -6 5 -10Q-4 -17 -4 -31Z','#233b43',null);
    path(c,'M-18 -11Q-10 -18 -8 -31L-5 -29 -8 -15Z','#719181',null);
    line(c,'M-12 -22Q-3 -19 10 -24M-17 -15Q-8 -12 15 -16','#263e39',1.25);
    path(c,'M-3 -26H3V-23H2V-21Q8 -16 3 -13H-2Q-7 -16 -2 -21V-23H-3Z','#c6ffe0',ink,1);
    oval(c,.4,-17,3.1,2.4,'#e47392');
    for (let i=0;i<5;i++) {
      at(c,-21+i*8,-8,1,c=>path(c,'M1 0H8L9 6Q6 10 0 7Z',i%2 ? '#f7dfb4' : '#67936a',ink,.85));
    }
    path(c,'M9 10L22 9 19 17 13 18Z','#ab6140');
    at(c,15,10,1.15,p=>sprig(p,true));
    at(c,-18,16,.85,sprig);
  }
  // The town occupies one flat terrace. Paint its connected paths and walls
  // once, then sample each discovered tile in ordinary world draw order.
  const scale=3, cx=216, cy=248;
  let illustration;
  function town() {
    const canvas=document.createElement('canvas');
    canvas.width=432*scale;
    canvas.height=(cy+154)*scale;
    const c=canvas.getContext('2d');
    c.scale(scale,scale); c.translate(cx,cy);
    c.lineJoin='round'; c.lineCap='round';
    grass(c);
    // Two wind-bent crowns break the northern parapet's silhouette.
    at(c,89,-149,1.21,c=>{ c.transform(1,0,-.17,1,0,0); birch(c); });
    at(c,117,-150,.77,fir);
    courtyard(c);
    for (const x of [-192,192]) {
      c.save(); c.translate(x,0); if (x<0) c.scale(-1,1);
      sideWall(c);
      c.restore();
    }
    for (const y of [-132,132]) {
      at(c,0,y,1,c=>horizontalWall(c,y>0));
      at(c,0,y,1,gate);
      for (const x of [-192,192]) at(c,x,y,1,tower);
    }
    at(c,-144,-49,1.12,birch);
    at(c,148,-38,.98,poplar);
    at(c,-149,91,1.06,fir);
    at(c,141,86,.98,c=>{ c.transform(-1,0,.18,.9,0,0); birch(c); });
    const homes={hall,forge,inn,apothecary:herbalist};
    for (const [key,kind] of buildings) {
      const [x,y]=key.split(',').map(Number);
      oval(c,x*48+3,y*44+15,28,8,'#3b392b60');
      at(c,x*48,y*44,1,homes[kind]);
    }
    // Cache the pools of torchlight with the masonry.
    for (const y of [-132,132]) {
      for (const x of [-1,1]) {
        at(c,x*45,y,1,c=>{
          path(c,'M-6 -15L6 -16 6 6 1 14 -6 7Z','#791f31');
          path(c,'M-6 -15H-2L-2 8 -5 6Z','#471e30',null);
          line(c,'M-8 -15H8M-5 5L1 11 5 5M0 -8L-3 -3 0 2 3 -3Z',gold,1.1);
        });
        light(c,x*21,y-4,38,'#ff912a');
      }
    }
    light(c,91,-37,60,'#ff7125');
    light(c,-106,36,48,'#ffad38');
    light(c,84,48,33,'#ffad38');
    for (const x of [-110,-86]) light(c,x,-42,31,'#ffae43');
    light(c,0,0,48,'#38d3bd');
    return canvas;
  }

  function draw(c,tile,left,top,time) {
    illustration ||= town();
    // A small overdraw covers the subpixel seam of the terrain underlay.
    const l=tile.x===-4 ? 0 : 1, r=tile.x===4 ? 0 : 1;
    const u=tile.y===-3 ? cy-154 : 1, b=tile.y===3 ? 0 : 1;
    const w=48+l+r, h=44+u+b;
    c.drawImage(illustration,(cx+tile.x*48-24-l)*scale,(cy+tile.y*44-22-u)*scale,
      w*scale,h*scale,left-l,top-u,w,h);
    const kind=tile.settlement;
    if (!kind || kind==='wall' || kind==='gate') return;
    c.save(); c.translate(left+24,top+22); c.lineJoin='round'; c.lineCap='round';
    if (kind==='tower') pennant(c,1,-50,time);
    if (kind==='hall') pennant(c,-2,-46,time);
    if (kind==='forge') {
      for (let i=0;i<3;i++) {
        const t=(time*.48+i/3)%1;
        oval(c,12+Math.sin(t*5)*3,-48-t*16,2+t*3,2+t*2,'rgba(249,231,203,'+(1-t)*.65+')');
      }
    }
    if (kind==='hearth') {
      for (const side of [-1,1]) {
        const x=side*20, y=2+Math.sin(time*2.5+side)*2;
        c.save(); c.translate(x,y);
        path(c,'M0 -7L2.5 -1 0 3 -2.5 -1Z','#96ffea','#336558',.8);
        c.restore();
      }
    }
    c.restore();
  }
  return { name, labels, descriptions, contains, gateRoad, terrainProtected, landmark, blocks, roofHit, outskirts, drawRoad, draw };
})();
