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
    // Test the part above the tile. The main hit test already covers its base.
    if (y >= -22) return false;
    if (kind === 'tower') return y >= -46 && Math.abs(x) <= (y+46)*0.63+1;
    if (kind === 'forge' && y >= -39 && x >= 6 && x <= 16) return true;
    if (!['forge','hall','inn','apothecary'].includes(kind)) return false;
    const ridge = kind==='hall' ? -44 : (kind==='apothecary' ? -24 : -33);
    return y >= ridge && x >= -8-(y-ridge)*0.45 && x <= 12+(y-ridge)*0.32;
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

  const ink = '#161c23', stone = '#6f7e82', cap = '#97a5a1', gold = '#e2b363';
  function poly(c, points, fill, stroke = ink, width = 1.4) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) {
      if (i === 0) c.moveTo(points[i], points[i+1]);
      else c.lineTo(points[i], points[i+1]);
    }
    c.closePath();
    c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function line(c, points, color, width = 1) {
    c.beginPath(); c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function rect(c, x,y,w,h,fill) { c.fillStyle = fill; c.fillRect(x,y,w,h); }
  function ellipse(c, x,y,rx,ry,fill,stroke,width = 1) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function drawRoad(c, tile) {
    const horizontal = tile.y === 0;
    if (horizontal) c.rotate(Math.PI / 2);
    const half = horizontal ? 24 : 22;
    rect(c,-13,-half,26,half*2,'#626563');
    for (let row=0; row<4; row++) {
      const y = -half + row * (half/2);
      line(c,[-13,y,13,y],'#515653',0.8);
      const x = row % 2 ? -4 : 5;
      line(c,[x,y,x,y+half/2],'#515653',0.8);
    }
    line(c,[-13,-half,-13,half],'#938573');
    line(c,[13,-half,13,half],'#938573');
  }
  function ground(c, tile) {
    const road = tile.x === 0 || tile.y === 0;
    const courtyard = Math.abs(tile.x) <= 1 && Math.abs(tile.y) <= 1;
    const paved = road || courtyard;
    rect(c,-24,-22,48,44,paved ? '#626563' : '#485d52');
    if (paved) {
      // Broken courses of slate. Offsets continue across tile boundaries.
      for (let row = 0; row < 4; row++) {
        const y = -22 + row * 11;
        line(c, [-24,y,24,y], '#565b59', 0.8);
        for (let j = 0; j < 2; j++) {
          const x = -24 + j * 24 + (row % 2 ? 6 : 17);
          line(c,[x,y+1,x,y+10], '#535957',0.85);
          line(c,[x+2,y+2,Math.min(x+8,23),y+2], '#757975',0.75);
        }
      }
      if (!courtyard && tile.y === 0) {
        line(c, [-24,-19,24,-19], '#938573');
        line(c, [-24,19,24,19], '#938573');
      } else if (!courtyard && tile.x === 0) {
        line(c, [-20,-22,-20,22], '#938573'); line(c, [20,-22,20,22], '#938573');
      }
    } else {
      for (let k=0;k<6;k++) {
        const x = -22 + ((tile.detailSeed*161 + k*19) % 42);
        const y = -18 + ((tile.detailSeed*97 + k*13) % 37);
        line(c,[x-1,y-2,x,y,x+2,y-3],k%2 ? '#60765e':'#354c43',0.9);
      }
    }
  }

  function lamp(c, x,y, time) {
    const glow = c.createRadialGradient(x,y,0,x,y,10);
    glow.addColorStop(0,'rgba(255,195,103,0.42)'); glow.addColorStop(1,'rgba(255,195,103,0)');
    rect(c,x-10,y-10,20,20,glow);
    poly(c,[x-2.6,y-2,x-1.6,y+3,x+1.6,y+3,x+2.6,y-2,x,y-4], '#ecac59');
    rect(c,x-0.8,y-1.5,1.8,2.7+Math.sin(time*3+x)*0.45,'#fff2b0');
  }
  function pennant(c,x,y, time) {
    line(c,[x,y+3,x,y-14], '#202932',1.8);
    const w = Math.sin(time*2.7+x)*1.5;
    poly(c,[x,y-13,x+9,y-12+w,x+13,y-13+w,x+9,y-8+w,x+10,y-6+w,x,y-7], '#9b5255',ink,0.9);
    line(c,[x+2,y-12,x+2,y-8],gold,1);
  }
  function tower(c,time) {
    ellipse(c,2,16,19,5,'rgba(17,24,25,.4)');
    poly(c,[-12,-15,11,-15,12,13,7,17,-8,17,-12,14],stone);
    poly(c,[5,-15,11,-15,12,13,7,17,5,16], '#4c5961',null);
    line(c,[-11,-2,7,-2,11,-4],'#47555a');
    line(c,[-11,8,7,8,11,6],'#47555a');
    for (const [x,y] of [[-5,-2],[2,8],[-4,17]]) line(c,[x,y-6,x,y], '#47555a');
    poly(c,[-15,-14,-13,-20,12,-20,16,-14,8,-11,-8,-11],'#7a8a8b');
    poly(c,[-17,-19,-4,-40,1,-46,7,-33,17,-19,8,-16,-8,-16], '#376565');
    poly(c,[1,-44,7,-32,17,-19,8,-16,3,-17], '#284b53',null);
    line(c,[-14,-20,-4,-37], '#79a7a0',1.6);
    line(c,[-16,-19,-8,-16,8,-16,16,-19],gold,1.5);
    pennant(c,1,-44,time);
    poly(c,[-5,6,-5,0,-2,-4,1,0,1,6],ink);
    rect(c,-3.7,0,2.6,4.7,'#f2bd72');
  }
  function wall(c, vertical) {
    if (vertical) {
      rect(c,-7,-22,15,44,ink); rect(c,-6,-22,11,44,'#798788'); rect(c,5,-22,6,44,'#45545a');
      for (const y of [-20,-8,4,16]) {
        rect(c,-7,y,12,7,'#536168'); rect(c,-7,y,12,3,cap);
        line(c,[-7,y+7,4,y+7],ink);
      }
    } else {
      rect(c,-24,-8,48,22,ink); rect(c,-24,-5,48,17,'#5e6e72');
      line(c,[-24,4,24,4],'#425156');
      for (const x of [-18,1,19]) {
        line(c,[x,-5,x,3],'#425156'); line(c,[x+4,5,x+4,12],'#425156');
      }
      rect(c,-24,-8,48,4,'#a2aaa0');
      for (const x of [-22,-6,10]) {
        rect(c,x,-16,10,9,ink); rect(c,x+1,-15,8,6,stone); rect(c,x+1,-15,8,2,cap);
      }
    }
  }
  function gate(c, vertical,time) {
    if (vertical) {
      for (const y of [-19,19]) {
        poly(c,[-7,y-7,7,y-7,7,y+4,3,y+7,-7,y+6],stone);
        lamp(c,-1,y-3,time);
      }
    } else {
      for (const x of [-20,20]) {
        poly(c,[x-4,-11,x+4,-11,x+4,12,x-4,12],stone);
        poly(c,[x-5,-11,x-3,-17,x+3,-17,x+5,-11],cap);
        lamp(c,x,-5,time);
      }
    }
  }
  function hearth(c,time) {
    ellipse(c,0,2,22,15,'#3b4549',ink,1.4);
    ellipse(c,0,0,22,15,'#767e78', '#abb4a5',1.4);
    ellipse(c,0,0,17,11,'#385358', '#9ec8b8',1.4);
    ellipse(c,0,0,12,7,'#527271', '#dfc893',1);
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      const x=Math.cos(a)*19.5, y=Math.sin(a)*13;
      line(c,[x-1,y,x,y-1.5,x+1,y], '#e1d49e',1);
    }
    for (const side of [-1,1]) {
      const x = side*17, y = 2+Math.sin(time*2.5+side)*2;
      poly(c,[x,y-6,x+2,y,x,y+3,x-2,y], '#a6e2d6',null);
    }
  }

  const roofs = {
    hall: ['#536381','#36455e','#92a3ae'], forge: ['#9b6150','#70483e','#c49173'],
    inn: ['#8c5055','#623f4b','#b87975'], apothecary: ['#447878','#2e565b','#83a39a']
  };
  function house(c,kind,time) {
    const [roof,shade,edge] = roofs[kind];
    ellipse(c,1,13,21,5,'rgba(17,24,25,.45)');
    poly(c,[-16,-13,15,-13,15,12,10,16,-16,14], '#b4aa91');
    poly(c,[8,-11,15,-13,15,12,10,16,8,14], '#827a69');
    poly(c,[-17,10,10,12,16,9,16,14,10,18,-17,16], '#748080');
    for (const x of [-14,3,13]) line(c,[x,-11,x,12], '#4d4140',2.4);
    line(c,[-14,7,-4,-3], '#6b5b4b',2);
    if (kind === 'forge') {
      poly(c,[7,-17,7,-38,15,-38,15,-14], '#687175');
      poly(c,[6,-39,16,-39,17,-35,6,-35], '#92958a');
      for (let i=0;i<3;i++) {
        const t = (time*0.55+i/3)%1;
        ellipse(c,11+Math.sin(t*5)*3,-42-t*16,2+t*3,2+t*2,'rgba(189,194,188,'+(1-t)*0.45+')');
      }
    }
    const ridge = kind==='hall' ? -42 : (kind==='apothecary' ? -22 : -31);
    poly(c,[-21,-8,-10,ridge,-6,ridge-2,13,ridge+2,21,-10,14,-6,-3,-9,-14,-6],roof);
    poly(c,[-8,ridge,-4,ridge-1,4,-10,15,-7,21,-10,13,ridge+2],shade,null);
    for (let i=0;i<3;i++) {
      const y = ridge+7+i*6;
      line(c,[-10-i*2.6,y,-5,y-1,13+i*1.6,y+1],edge,0.8);
    }
    line(c,[-20,-9,-14,-7,-4,-10,14,-7,20,-10],edge,1.5);
    if (kind==='hall') {
      pennant(c,-8,ridge,time);
      poly(c,[-3,-25,2,-31,7,-25,2,-18],shade,gold,1);
      line(c,[2,-28,2,-21],gold);
    }
    if (kind==='forge') {
      poly(c,[-8,10,-8,3,-5,-2,0,-3,4,1,4,10], '#323a3b');
      line(c,[-10,10,-10,2,-6,-4,0,-5,6,0,6,10], '#ad785a',2);
      poly(c,[-5,10,-4,4,-2,6,0,1,1,7,2,8,2,10], '#f4a05f',null);
      poly(c,[8,7,21,7,17,10,14,11,14,14,17,15,10,15,11,11], '#4a565d');
    } else {
      poly(c,[-5,11,-5,1,-2,-3,1,1,1,12], '#3c3b39');
      rect(c,-12,-2,4,6,'#edc17c'); line(c,[-10,-2,-10,4], '#746351',0.8);
      rect(c,6,-2,4,6,'#edc17c');
      if (kind==='inn') {
        poly(c,[-11,-17,-4,-27,4,-17,2,-13,-10,-14], '#aa9e88');
        line(c,[-12,-17,-4,-28,5,-17],shade,2.4);
        ellipse(c,-4,-18,2.4,2.7,'#efca86',ink,1);
        line(c,[12,-10,19,-10,19,-5],ink,1.8);
        poly(c,[15,-5,22,-5,22,0,19,3,15,0], '#c89863',ink,1);
      }
      if (kind==='apothecary') {
        for (let i=0;i<5;i++) {
          const x=-19+i*7;
          poly(c,[x,-8,x+7,-8,x+9,-2,x+7,0,x+2,0,x,-2],
            i%2 ? '#749782' : '#cbb995',ink,0.65);
        }
        poly(c,[11,10,19,10,18,16,13,16], '#9d6555');
        for (const [x,y] of [[12,5],[16,2],[20,5]]) {
          line(c,[15,11,x,y],'#5d805f',1.8);
          ellipse(c,x,y,2,1.6,'#a798b4');
        }
      }
    }
  }

  function draw(c,tile,left,top,time) {
    c.save();
    c.translate(left+24,top+22); c.lineJoin='round'; c.lineCap='round';
    ground(c,tile);
    const kind = tile.settlement;
    if (kind === 'tower') tower(c,time);
    else if (kind === 'wall') wall(c,Math.abs(tile.x)===4);
    else if (kind === 'gate') gate(c,Math.abs(tile.x)===4,time);
    else if (kind === 'hearth') hearth(c,time);
    else if (kind) house(c,kind,time);
    c.restore();
  }
  return { name, labels, descriptions, contains, gateRoad, terrainProtected, landmark, blocks, roofHit, outskirts, drawRoad, draw };
})();
