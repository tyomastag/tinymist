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

  const ink='#0e1012', slate='#262b2f', moss='#7d8c57';
  const limestone='#838684', stone='#565a5a', shade='#34383b';
  const paper='#efe0ad', road='#575958';

  // These are fixed silhouettes. Cache their outlines lazily so the map
  // rules also work in environments without a drawing context.
  const outlines=new Map();
  function path(c,d,fill,stroke=ink,width=1.15) {
    let shape=outlines.get(d);
    if (!shape) {
      shape=new Path2D(d);
      outlines.set(d,shape);
    }
    if (fill) { c.fillStyle=fill; c.fill(shape); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(shape); }
  }
  function line(c,d,stroke=ink,width=.9) {
    path(c,d,null,stroke,width);
  }

  // The paths meet at the gate centers. Extend past the edge of each tile
  // by a pixel to keep the surface continuous at fractional camera scales.
  function drawRoad(c,tile) {
    c.save();
    if (tile.y===0) {
      c.rotate(Math.PI/2);
      c.scale(22/24,24/22);
    }
    if (tile.detailSeed<.5) c.scale(-1,-1);
    path(c,'M-12 -23Q-10 -6 -13 7L-12 23H12L11 9Q14 -4 12 -23Z',road,null);
    c.restore();
  }

  // One uninterrupted courtyard in map space. The four paths curve into
  // the spirit circle, leaving the space between the houses empty.
  let paving;
  function ground(c,t) {
    if (!paving) {
      paving=document.createElement('canvas');
      paving.width=436*2; paving.height=312*2;
      const p=paving.getContext('2d');
      p.scale(2,2); p.translate(218,156);
      p.fillStyle='#343837'; p.fillRect(-218,-156,436,312);
      path(p,'M-192 -132H192V132H-192Z M-175 -108L-173 114 173 116 171 -112Z','#15191a42',null);
      path(p,'M-12 -156Q-9 -84 -14 -52Q-17 -12 -61 -12L-218 -11V11L-58 12Q-13 12 -12 54V156H12L13 54Q13 11 57 11H218V-11L61 -12Q11 -12 12 -55V-156Z',road,null);
      const light=p.createRadialGradient(0,0,14,0,0,136);
      light.addColorStop(0,'#ece6cf21'); light.addColorStop(1,'#ece6cf00');
      p.fillStyle=light; p.fillRect(-136,-136,272,272);
      p.fillStyle='#24282a'; p.beginPath(); p.arc(0,0,31,0,2*Math.PI); p.fill();
      p.strokeStyle='#888b83'; p.lineWidth=3;
      p.beginPath(); p.arc(0,0,28,0,2*Math.PI); p.stroke();
      p.fillStyle='#444b49'; p.beginPath(); p.arc(0,0,23,0,2*Math.PI); p.fill();
    }
    c.drawImage(paving,2*(193+t.x*48),2*(133+t.y*44),100,92,-1,-1,50,46);
  }

  function gate(c) {
    // A pointed opening in a chipped slab. Leave the road visible through it.
    path(c,'M-21 3V-26L-14 -39H-5L-2 -43H15L23 -34 24 -3 17 4H7V-11Q7 -18 -3 -25Q-13 -17 -13 -10V3Z',shade);
    path(c,'M-21 3L-20 -29 -16 -32H-9L-8 -36H10L11 -31H18L19 3H10V-11Q10 -23 0 -29Q-11 -22 -11 -11V3Z',stone);
    path(c,'M-20 -29L-14 -39H-5L-2 -43H16L10 -36 -8 -36 -9 -32H-16Z',limestone);
    path(c,'M10 -36L16 -43L17 -38H24L18 -31H11Z',limestone);
    path(c,'M-15 3V-12Q-15 -23 0 -33Q14 -24 14 -11V3H10V-11Q10 -23 0 -29Q-11 -22 -11 -11V3Z','#93948a',ink,.8);
    path(c,'M-3 -35H3L1 -28H-1Z',paper,ink,.8);
    line(c,'M-13 -31L-15 -26 -13 -23 -16 -16',slate,.85);
  }

  function wall(c,t) {
    if (Math.abs(t.x)===4) c.scale(-1,1);
    c.transform(1,19/36,0,1,0,0);
    if (t.settlement==='gate') return gate(c);
    // Extend the two back sections under the footing of the far tower.
    if ((t.x===-4 && t.y===-2) || (t.x===-3 && t.y===-3)) {
      path(c,'M-27 3V-10H-15V3Z','#45494a',null);
      path(c,'M-27 -10L-20 -17H-10L-17 -10Z','#747977',null);
      line(c,'M-27 3H-17M-27 -10H-17M-20 -17H-10');
    }
    // No vertical outlines at tile boundaries. The parapet reads as one wall.
    path(c,'M-19 3V-10H19V3Z','#45494a',null);
    path(c,'M-19 -10L-12 -17H26L19 -10Z','#747977',null);
    line(c,'M-19 3H19M-19 -10H19M-12 -17H26');
    if (t.detailSeed<.36) {
      path(c,'M-11 -10V-17H1V-10Z',stone);
      path(c,'M-11 -17L-4 -24H8L1 -17Z',limestone);
      path(c,'M1 -10V-17L8 -24V-17Z',shade);
    } else if (t.detailSeed>.75) {
      path(c,'M-14 -10L-9 -15H8L6 -11 7 -8 3 -9 2 -7 0 -10 -4 -9 -6 -1 -9 -10Z',moss,ink,.68);
      line(c,'M-12 -2L-15 -4 -14 -7M7 -8L11 -4 9 -2',ink,.8);
    }
  }

  function tower(c) {
    path(c,'M-17 1L0 -9 33 0 11 10 -7 10Z','#10131670',null);
    path(c,'M-20 1Q-17 -11 -16 -33H16Q16 -11 20 1L0 11Z',stone);
    path(c,'M0 11L1 -32H16Q16 -11 20 1Z',shade);
    path(c,'M-17 -36L-16 -28 0 -21 16 -28 18 -36Z','#24282a');
    path(c,'M-18 -32V-46L-10 -42V-37L-4 -34V-40L4 -37V-30L10 -34V-42L18 -46V-32L0 -24Z',stone);
    path(c,'M0 -24V-38L4 -37V-30L10 -34V-42L18 -46V-32Z',shade,null);
    path(c,'M-18 -46L-3 -53 8 -48 2 -45 -3 -47 -10 -42Z',limestone);
    path(c,'M-10 -42L-3 -47 8 -42 10 -42V-34L4 -30V-37L-4 -40V-34L-10 -37Z',slate);
    path(c,'M-4 -40L2 -43 10 -40 4 -37Z M10 -42L6 -44 14 -48 18 -46Z',limestone);
    path(c,'M-11 -10V-17L-8 -21 -6 -16V-8Z',paper);
    line(c,'M-16 -23L-12 -24M5 -12L12 -14M-4 9L-6 4 -5 1 -10 -3',ink,.85);
    path(c,'M5 -26L8 -31L10 -30L12 -34L17 -33L15 -30L15 -24L13 -26L11 -19L9 -25Z',moss,ink,.74);
  }

  function cottage(c,kind) {
    const hall=kind==='hall', forge=kind==='forge', inn=kind==='inn';
    path(c,'M-23 0L-3 -13 42 -4 44 2 7 15 -3 13Z','#10131670',null);
    if (inn || hall) c.scale(-1,1);
    if (forge) c.scale(1,.86);
    if (hall) c.scale(1,1.08);

    // Gable, recessed door and one bright window under an overhanging roof.
    path(c,'M-23 0Q-21 -7 -22 -21L-9 -43 5 -12V12Z','#757874');
    path(c,'M5 12V-15L25 -25 26 2Z','#424648');
    path(c,'M-14 3V-6Q-14 -10 -10 -12Q-5 -9 -5 -4V7Z',slate);
    const light=c.createRadialGradient(15,-5,2,15,-5,18);
    light.addColorStop(0,'#eddba84f'); light.addColorStop(1,'#eddba800');
    c.fillStyle=light; c.fillRect(-3,-23,36,36);
    path(c,'M11 1V-8L18 -12V-2Z',paper);
    path(c,'M-28 -18Q-16 -29 -11 -45Q1 -48 10 -56Q16 -36 32 -21Q20 -18 5 -8Q-4 -17 -10 -37L-22 -18Z',slate);
    path(c,'M-11 -45Q1 -48 10 -56Q15 -37 29 -23Q19 -21 6 -12Q-4 -25 -11 -45Z','#373e41');
    line(c,'M-26 -19Q-17 -27 -11 -45Q1 -48 10 -56','#818682',1.25);
    if (forge) {
      path(c,'M10 -33V-56L16 -59 22 -56V-39L16 -36Z',stone);
      path(c,'M16 -36V-53L22 -56V-39Z',shade);
      path(c,'M8 -56L16 -60 24 -56 16 -52Z',limestone);
    } else if (hall) {
      path(c,'M-14 -22L-10 -29 -6 -20 -10 -17Z',paper);
    } else if (inn) {
      line(c,'M-21 -15L-30 -19V-13',ink,1.7);
      path(c,'M-35 -14L-25 -10V0L-35 -4Z',slate);
      path(c,'M-32 -11Q-32 -6 -28 -6Q-34 -4 -32 -11Z',paper,null);
    } else {
      path(c,'M7 -13L2 -19 6 -19Q11 -24 13 -20L19 -21 17 -17 14 -15 12 -11 10 -14Z',moss,null);
    }
  }

  function draw(c,t,x,y,time) {
    const kind=t.settlement;
    if (!kind || kind==='hearth') return;
    c.save(); c.translate(x,y); c.lineJoin='round'; c.lineCap='round';
    if (kind==='tower') tower(c);
    else if (kind==='wall' || kind==='gate') wall(c,t);
    else cottage(c,kind);
    c.restore();
  }
  return { name, labels, descriptions, contains, gateRoad, terrainProtected, landmark, blocks, roofHit, outskirts, drawRoad, ground, draw };
})();
