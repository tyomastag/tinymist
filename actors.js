// The map and encounter portraits share these inked miniatures, authored in a 64 × 64 frame.
const AtlasActors = (() => {
  const ink = '#11131a';
  const cache = new Map();
  const wanderers = {
    Vex:   { hood: '#813d4b', light: '#d48483', metal: '#e8b895', eye: '#ffc080', crest: 'ram' },
    Kael:  { hood: '#4d6249', light: '#96ab76', metal: '#e8dbc1', eye: '#b7eee0', crest: 'stag' },
    Nyx:   { hood: '#493b66', light: '#a18bbd', metal: '#e5cdaa', eye: '#efb9f4', crest: 'hare' },
    Mora:  { hood: '#783934', light: '#d77f54', metal: '#f5d490', eye: '#ffcb68', crest: 'sun' },
    Sable: { hood: '#324f62', light: '#83a2ad', metal: '#bed5d7', eye: '#99edff', crest: 'rook' },
    Dusk:  { hood: '#4a4257', light: '#9c8197', metal: '#e7dce0', eye: '#fdafc8', crest: 'fox' },
    Orin:  { hood: '#80603b', light: '#ceb274', metal: '#afa9a4', eye: '#e2ffae', crest: 'helm' }
  };

  function drawArt(c, ent) {
    c.lineJoin = 'round';
    c.lineCap = 'round';
    function shape(d, fill, stroke = ink, width = 2.4) {
      const path = new Path2D(d);
      if (fill) { c.fillStyle = fill; c.fill(path); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(path); }
    }
    function ellipse(x, y, rx, ry, fill) {
      c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      c.fillStyle = fill; c.fill();
    }
    function robe(dark, light) {
      shape('M22 35 Q15 39 13 48 L8 55 Q15 58 22 56 Q24 60 32 57 Q38 61 43 56 Q48 58 54 54 L48 43 Q45 37 40 35Z', dark);
      shape('M21 42 Q21 48 16 53 M40 44 L45 53', null, light, 2);
      shape('M25 42 L33 45 L40 41 L38 49 L31 54 L25 49Z', light);
      shape('M31 46 L34 48 L31 51 L29 48Z', '#ffedca', null);
    }
    function eyes(color) {
      shape('M20 31 Q25 31 30 35 Q27 39 22 36Z M35 35 Q40 31 45 31 L43 36 Q38 39 35 35Z', color, null);
    }
    function hornPair(d, fill, width = 2.3) {
      shape(d, fill, ink, width);
      c.save(); c.translate(64, 0); c.scale(-1, 1);
      shape(d, fill, ink, width); c.restore();
    }

    if (ent.kind === 'shadow') {
      const { hood, light, metal, eye, crest } = wanderers[ent.name] || wanderers.Sable;
      robe(hood, light);
      shape('M13 37 Q12 24 20 17 Q24 11 31 10 Q42 11 49 23 L53 38 L46 36 Q43 43 32 44 Q22 44 17 38Z', hood);
      shape('M17 33 Q19 21 29 16 L34 14 L30 19 Q24 20 19 29Z', light, null);
      shape('M17 33 Q23 28 31 25 Q39 27 47 33 L43 39 Q35 46 25 40Z', '#1d1b26');
      switch (crest) {
        case 'ram':
          hornPair('M19 24 Q9 24 7 15 Q5 8 13 5 Q10 12 16 13 L23 15Z', metal);
          break;
        case 'stag':
          hornPair('M20 21 L13 16 L10 10 L7 8 L9 6 L13 9 L14 4 L17 3 L16 12 L22 16Z', metal);
          break;
        case 'hare':
          hornPair('M20 19 Q11 13 12 2 Q19 3 25 14 L25 19Z', hood);
          hornPair('M19 14 L15 6 L21 12Z', light, 0.6);
          break;
        case 'sun':
          shape('M17 23 L13 10 L22 16 L25 6 L30 12 L35 3 L38 13 L47 9 L45 19 L51 17 L47 27 L39 22 L31 26 L25 20Z', metal);
          shape('M28 17 L33 12 L36 17 L32 21Z', '#ef7d45');
          break;
        case 'rook':
          shape('M15 27 Q14 19 17 14 L14 7 L24 11 L24 4 L33 11 Q39 13 44 18 L38 24 L28 22 L23 28Z', metal);
          shape('M27 27 L34 22 L42 25 L33 37Z', metal);
          break;
        case 'fox':
          shape('M14 30 L12 8 L26 18 Q32 15 38 18 L52 8 L50 30 L42 39 L32 43 L21 39Z', metal);
          shape('M17 16 L23 22 L17 24Z M47 16 L46 24 L41 22Z M22 29 L28 32 L26 34 L19 32Z M42 29 L45 32 L37 34 L36 32Z', hood, null);
          shape('M29 36 L35 36 L32 39Z', ink, null);
          break;
        case 'helm':
          hornPair('M19 23 Q8 21 9 10 L16 16 L21 14Z', metal);
          shape('M18 29 Q20 16 32 13 Q45 17 47 29 L34 27 L32 32 L29 27Z', metal);
          shape('M30 14 L32 9 L35 14 L33 24Z', light);
          break;
      }
      if (crest !== 'fox') eyes(eye);
      return;
    }

    switch (ent.drop) {
      case 'coal':
        // Ember spirit, with a split coal shell and flames visible through its mouth.
        shape('M12 38 Q7 30 12 23 L10 15 L19 20 Q17 11 23 5 Q24 13 30 13 Q38 10 39 3 Q46 10 42 17 Q49 17 51 12 Q55 18 51 25 Q58 31 54 41 L47 52 L38 55 L28 53 L20 56 L14 50Z', '#342c35');
        shape('M13 23 Q18 28 23 23 Q24 18 23 15 Q29 18 33 16 Q38 14 40 10 Q43 19 34 23 L24 30 L16 30Z', '#ce6950', null);
        shape('M18 37 L30 40 L43 34 L41 43 L34 49 L22 46Z', '#f4a44b');
        shape('M23 39 L24 43 L27 40 M34 39 L35 42 L38 37', null, ink, 2);
        shape('M17 30 L27 32 L24 36 L18 35Z M34 31 L46 26 L42 33 L36 34Z', '#ffe59a', null);
        shape('M15 40 L18 45 L17 49 M46 38 L49 35 L49 29', null, '#87707c', 1.6);
        break;
      case 'herb':
        // A round marsh familiar carries two lantern buds on a crooked stalk.
        shape('M32 21 Q28 13 32 6 Q35 3 41 6 M33 8 Q27 7 24 11', null, '#586b57', 3.2);
        shape('M40 5 Q48 4 49 12 L46 16 L39 14 L38 8Z M24 8 Q18 7 16 14 L18 18 L25 17 L28 12Z', '#73cfb4');
        shape('M13 48 Q7 52 7 44 Q8 39 13 37 Q11 24 23 20 Q28 16 38 19 Q51 22 52 37 Q58 42 55 47 Q53 50 49 47 Q45 55 38 53 L35 58 L30 54 L24 56 L21 52 L16 53Z', '#343947');
        shape('M16 32 Q18 22 28 22 Q30 23 31 26 Q21 26 16 32Z', '#6d6f82', null);
        ellipse(25, 38, 5, 5.8, '#b9f9e3'); ellipse(40, 35, 4.7, 5.1, '#b9f9e3');
        ellipse(26, 39, 2.2, 3.1, '#2f5657'); ellipse(41, 36, 2.1, 2.9, '#2f5657');
        shape('M29 44 Q33 47 35 42', null, ink, 1.8);
        break;
      case 'bone':
        // Hunched hound with a long muzzle, tail, and an exposed ivory skull.
        shape('M13 43 Q5 40 5 31 L8 25 Q8 33 14 32 Q21 28 29 32 L36 39 Q46 40 46 47 L45 54 L40 55 L37 48 L26 49 L23 56 L17 55 L18 48 L12 50Z', '#4b4143');
        shape('M25 34 L24 19 L33 23 L38 13 L44 22 Q50 20 53 24 L53 32 L60 36 L57 43 L49 45 L40 42 L33 45 L27 42Z', '#d7cdb5');
        shape('M28 28 L29 22 L34 28 L32 34Z M42 27 Q47 23 51 26 L49 32 L44 34 L40 32Z M55 36 L59 36 L56 40Z', ink, null);
        ellipse(46, 29, 1.7, 1.4, '#faad7d');
        shape('M42 40 L44 44 L47 40 L49 45 L52 40', '#eee7d4', ink, 1.4);
        shape('M17 36 L19 42 M22 34 L24 39', null, '#baa68e', 2);
        break;
      case 'crystal':
        shape('M14 35 L12 25 L17 15 L23 19 L28 7 L35 14 L43 5 L47 18 L52 18 L50 33 L55 40 L54 49 L45 50 L41 55 L30 52 L20 55 L16 48 L9 49 L7 41Z', '#494c68');
        shape('M14 26 L17 15 L23 21 L20 30Z M24 24 L28 7 L34 16 L31 23Z M34 23 L43 5 L47 18 L41 26Z', '#85c5dc');
        shape('M28 10 L29 20 L25 22Z M42 9 L41 21 L36 23Z M16 20 L17 26 L15 25Z', '#e1f4ec', null);
        shape('M18 33 L29 29 L42 30 L49 26 L46 40 L37 45 L24 44Z', '#2c3145');
        shape('M20 32 L29 33 L27 37 L22 37Z M36 32 L44 30 L42 35 L36 36Z', '#a8f3fa', null);
        shape('M10 40 L16 35 L20 39 L16 45 L11 46Z M47 38 L53 34 L57 41 L53 46 L47 46Z M28 46 L35 42 L39 46 L33 51Z', '#77b9d1');
        break;
      default:
        robe('#443747', '#9c7d9d');
        shape('M9 35 L15 24 Q16 11 28 9 L40 8 L36 14 Q46 18 49 34 L45 33 Q45 43 34 45 L21 42 L16 36Z', '#443d58');
        shape('M17 32 Q23 23 30 22 Q38 23 44 28 L42 36 L36 41 L23 38Z', '#201d29');
        shape('M20 30 L28 32 L26 35 L21 34Z M34 32 L42 27 L40 33 L35 35Z', '#e6b4ff', null);
        shape('M48 54 L54 19', null, ink, 4.6); shape('M48 54 L54 19', null, '#967556', 2.1);
        shape('M56 19 Q50 8 39 8 Q51 7 57 11 L60 17Z', '#d7c7d6');
    }
  }

  function sprite(ent) {
    const key = ent.kind === 'shadow' ? ent.name : ent.drop;
    if (!cache.has(key)) {
      const art = document.createElement('canvas');
      art.width = art.height = 192;
      const c = art.getContext('2d');
      c.scale(3, 3);
      drawArt(c, ent);
      cache.set(key, art);
    }
    return cache.get(key);
  }

  const isMsharik = ent => ent?.kind === 'mob' && (ent.species === 5 || ent.name === 'Мшарик');

  function msharikDirection(dx,dy,previous=0) {
    return Math.hypot(dx,dy)<.025 ? previous : (Math.round(Math.atan2(dx,dy)*4/Math.PI)+8)%8;
  }

  function msharikPose(state, progress) {
    const p = Math.min(1,Math.max(0,progress));
    const wave = Math.sin(p*Math.PI*2), pulse = Math.sin(p*Math.PI);
    const f = {ground:60, width:1, height:1, reach:0, gait:0, sprout:0, flare:0};
    if(state==='crawl') {
      f.width=1+.09*wave; f.height=1-.10*wave; f.gait=wave; f.sprout=-.18*wave;
    } else if(state==='idle') {
      f.width=1+.035*wave; f.height=1-.025*wave; f.sprout=.06*wave;
    } else if(state==='attack') {
      const windup=p<.28 ? Math.sin(p/.28*Math.PI/2) : 0;
      const charge=p>.28 ? Math.sin((p-.28)/.72*Math.PI) : 0;
      f.width=1+.21*pulse; f.height=1-.19*windup-.1*charge;
      f.reach=-3*windup+9*charge; f.sprout=-.38*charge; f.flare=charge;
    } else if(state==='hit') {
      f.width=1+.14*pulse; f.height=1-.16*pulse;
      f.reach=-Math.sin(p*4*Math.PI)*4*(1-p); f.sprout=.38*Math.sin(5*Math.PI*p)*(1-p);
    } else if(state==='defend') {
      f.width=1+.13*pulse; f.height=1-.26*pulse; f.sprout=.30*pulse; f.flare=pulse;
    } else if(state==='alert') {
      f.width=1-.07*pulse; f.height=1+.07*pulse; f.sprout=.26*wave;
    } else if(state==='death') {
      const sink=1-(1-p)**3;
      f.melt=sink; f.width=1+.25*sink; f.height=1-.24*sink;
    }
    return f;
  }

  const msharikRound = [10,40,
    10,28,20,19,32,19, 44,19,54,28,54,40, 54,44,52,47,50,50,
    47,55,42,57,38,57, 34,59,29,59,25,58, 21,58,16,55,13,51, 10,48,9,44,10,40];
  const msharikPuddle = [11,46,
    9,35,18,26,32,27, 44,27,52,34,53,44, 54,47,61,46,61,51,
    60,54,54,51,51,56, 48,61,41,61,34,58, 24,54,11,62,5,58, 1,53,12,52,11,46];

  function drawMsharikDeath(c,f,path,oval) {
    const m=f.melt;
    const points=msharikRound.map((v,i)=>v+(msharikPuddle[i]-v)*m);
    const curves=[];
    for(let i=2;i<points.length;i+=6) curves.push('C'+points.slice(i,i+6).map(v=>v.toFixed(2)).join(' '));
    c.save(); c.globalAlpha*=.27; oval(32,59.7,22*f.width,2.4,'#0c0b11'); c.restore();
    path('M'+points.slice(0,2).join(' ')+curves.join('')+'Z','#342737',ink,2.45);
    path(`M15 ${36+4*m} C20 ${23+8*m} 39 ${20+9*m} 48 ${34+6*m}
      C51 ${44+2*m} 39 ${40+6*m} 34 ${44+5*m}
      C26 ${40+4*m} 18 ${48+3*m} 15 ${36+4*m}Z`,'#4a3952',null);
    oval(23,31+6*m,6.1,3.8,'#67506d');
    if(m>.15) {
      c.save(); c.globalAlpha*=m;
      for(const [x,y,rx,ry] of [[4,46,3.1,2.2],[58,39,2.2,1.8],[5,39,1.2,1.1],
        [60,60,3.4,1.7],[29,62,2.4,1.3],[60,33.9,1.1,1.0]]) {
        const px=32+(x-32)*(.76+.24*m), py=55+(y-55)*m;
        oval(px,py,rx,ry,'#201824');oval(px-.45,py-.38,rx*.55,ry*.45,'#65506c');
      }
      c.restore();
    }
    const ey=44+5*m;
    path(`M21 ${ey-4}l7 7m-7 0 7-7m8 0 7 7m-7 0 7-7`,null,'#f7f9f4',2.45);
    // Fold each leaf independently; the sprout lies on the mound rather than shrinking.
    c.save(); c.translate(33,21+9*m);
    c.save(); c.rotate(.82*m);
    path('M0 0 C-8 3 -16 -3 -12 -7 C-9 -10 -4 -6 0 0Z','#a0bd67',ink,1.8); c.restore();
    c.save(); c.rotate(1.05*m);
    path('M0 0 C-2 -8 3 -18 8 -14 C13 -10 8 -3 0 0Z','#9bbb68',ink,2); c.restore();
    c.save(); c.rotate(-.97*m);
    path('M1 0 C-6 -4 -11 -14 -7 -17 C-3 -21 7 -10 4 -3Z','#f3c854',ink,2.1);
    path('M1 -3 C-4 -6 -6 -12 -5 -14',null,'#ffec95',1.8); c.restore();
    if(m>.35) {
      c.save();c.globalAlpha*=(m-.35)/.65;
      path('M0 0 C-6 7 -4 13 0 11 C4 8 4 2 0 0Z','#9bbb68',ink,1.7);c.restore();
    }
    c.restore();
  }

  // Feet and the bottom of the body share a fixed baseline. Sway happens above it.
  function drawMsharik(c,motion) {
    const {state='idle',direction=0,progress=0}=motion;
    const d=((direction%8)+8)%8;
    const right=d>=1&&d<=3 ? 1 : d>=5&&d<=7 ? -1 : 0;
    const front=d===0 || d===1 || d===7, profile=d===2||d===6, back=d===4;
    const f=msharikPose(state,progress), attack=state==='attack';
    const facing=right || 1, ground=f.ground;
    function path(d,fill,line=ink,width=2.2) {
      const p=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(p);}
      if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke(p);}
    }
    function oval(x,y,rx,ry,fill) {
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
    }
    c.lineJoin='round'; c.lineCap='round';
    if(state==='death') { drawMsharikDeath(c,f,path,oval); return; }
    c.save(); c.globalAlpha*=.25; oval(32,ground+.4,19*f.width,2.4,'#0c0b11'); c.restore();
    // Four alternating, stubby paws. At least one pair always rests on the ground.
    for(const [x,side,far] of [[18,1,true],[43,-1,true],[23,-1,false],[43,1,false]]) {
      const stride=f.gait*side, footX=32+(x-32)*f.width+f.reach*facing+stride*2.7;
      const lift=Math.max(0,stride)*1.8;
      oval(footX,ground-(far?3:2)-lift,far?3.3:4,far?2.9:3.1,ink);
    }
    c.save(); c.translate(32+f.reach*facing,ground); c.scale(f.width,f.height); c.translate(-32,-ground);
    path('M10 40 C10 28 20 19 32 19 C44 19 54 28 54 40 C55 53 44 58 32 58 C19 58 9 52 10 40Z','#322638');
    path('M13 38 C15 28 23 22 32 22 C43 22 49 29 51 35 C52 42 46 46 39 45 C30 44 27 49 20 45 C15 44 13 42 13 38Z','#4a3952',null);
    oval(24+right*2,30,7.3,4.7,'#67506d');
    const eyeSpecs = back ? [] : profile ? [[32+right*16,43,5.6,6.6]] :
      front ? [[24+right*6,44,6.6,6.5],[41+right*6,42,6.4-(right>0?1.4:0),6.2]]
        : [[32+right*20,42,2.2,5.6]];
    for(const [x,y,rx,ry] of eyeSpecs) {
      if(state==='hit') {
        const sign=x<32 ? 1 : -1;
        path(`M${x-sign*4} ${y-4} l${sign*7} 4 l${-sign*7} 4`,null,'#f6fcf9',2.3);
      } else if(state==='defend') {
        path(`M${x-rx} ${y-1} q${rx} 5 ${rx*2} 0`,null,'#f6fcf9',2.3);
      } else {
        const squash=attack ? .72 : 1;
        oval(x,y,rx,ry*squash,'#fbfff7');
        oval(x+right*.55,y+.4,rx*.74,ry*.74*squash,'#43afd1');
        oval(x-1,y-1.6,rx*.23,ry*.2,'#90dcf0');
        if(attack) path(`M${x-rx} ${y-4.9} l${2*rx} ${x<32 ? 2 : -2}`,null,'#322638',2.4);
      }
    }
    c.save(); c.translate(32-right*2,20); c.rotate(f.sprout + (back?-.12:0));
    if(!back) path('M1 0 C-9 3 -16 -3 -12 -7 C-9 -10 -4 -6 1 0Z','#a0bd67',ink,2.1);
    path('M0 0 C-2 -8 3 -18 8 -14 C13 -10 8 -3 0 0Z','#9bbb68',ink,2.1);
    path('M1 0 C-6 -4 -11 -14 -7 -17 C-3 -21 7 -10 4 -3Z','#f3c854',ink,2.2);
    path('M1 -3 C-4 -6 -6 -12 -5 -14',null,'#ffec95',1.8);
    c.restore(); c.restore();
    if(f.flare>0.1 && (attack || state==='defend')) {
      c.save(); c.globalAlpha*=f.flare*.85;
      for(let i=0;i<3;i++) {
        const x=attack?32+facing*(21+i*3):10+i*20;
        oval(x,ground-1-i%2*4,2+i%2,1.3,'#81634e');
      }
      c.restore();
    }
    if(state==='alert') path('M51 15l4-6m0 11 7-3',null,'#f3c854',2.1);
    if(state==='hit') path('M47 13l6-5m-2 9 7 0',null,'#ecc582',2.1);
  }

  const isCloverhorn = ent => ent?.kind==='mob' && (ent.species===6 || ent.name==='Клеверорог');
  const isUgleglaz = ent => ent?.kind==='mob' && (ent.species===4 || ent.name==='Углеглаз' || ent.name==='Теневой жнец');
  const isZharokryl = ent => ent?.kind==='mob' && (ent.species===0 || ent.name==='Жарокрыл' || ent.name==='Пепельный страж');
  const isShelesten = ent => ent?.kind==='mob' && (ent.species===7 || ent.name==='Шелестень');
  const isKamnerog = ent => ent?.kind==='mob' && (ent.species===8 || ent.name==='Камнерог');
  const fieldIdentity = [
    [1,'shadow','Синетень','Болотный дух'],
    [2,'skull','Листвокост','Костяной гончий'],
    [3,'wood','Корнеголем','Кристальный голем'],
    [9,'panda','Бамбуковая панда'],
    [10,'zombie','Тленыш'],
    [11,'flint','Кремнезуб'],
    [12,'fly','Жаломуха'],
  ];
  const fieldKind = ent => {
    if(ent?.kind!=='mob') return null;
    const type=fieldIdentity.find(([id, ,name,old])=>ent.species===id || ent.name===name || (old && ent.name===old));
    return type?.[1]??null;
  };
  const groundedKind = ent => isMsharik(ent) ? 'msharik' : isCloverhorn(ent) ? 'cloverhorn' : isUgleglaz(ent) ? 'ugleglaz' : isZharokryl(ent) ? 'zharokryl' : isShelesten(ent) ? 'shelesten' : isKamnerog(ent) ? 'kamnerog' : fieldKind(ent);
  const nextCreatureMove = (ent,move) => isCloverhorn(ent) ?
    ({rock:'scissors',scissors:'paper',paper:'rock'}[move]||'rock') :
    isMsharik(ent) ? (move==='rock' ? 'paper' : 'rock') : null;
  const creatureCue = (ent,move) => isCloverhorn(ent) ?
    ({rock:'headbutt',scissors:'feint',paper:'brace'}[move]||null) :
    isMsharik(ent) ? (move==='paper' ? 'guard' : 'lunge') : null;

  function cloverPose(state,progress) {
    const p=Math.max(0,Math.min(1,progress)), pulse=Math.sin(Math.PI*p), wave=Math.sin(p*Math.PI*2);
    const f={w:1,h:1,tilt:0,reach:0,lift:0,stride:0,dust:0};
    if(state==='crawl') {
      f.stride=wave; f.h=1+.025*Math.cos(p*Math.PI*4);
      f.lift=1.8*Math.max(0,Math.cos(p*Math.PI*4)); f.tilt=.075*wave;
    } else if(state==='idle') {
      f.h=1+.025*wave;
    } else if(state==='attack') {
      if(p<.32) {
        const wind=Math.sin((p/.32)*Math.PI/2);
        f.reach=-4*wind; f.tilt=.28*wind; f.h=1-.10*wind;
      } else {
        const rush=Math.sin(((p-.32)/.68)*Math.PI);
        f.reach=10*rush; f.tilt=.24*rush; f.dust=rush;
      }
    } else if(state==='hit') {
      f.reach=-4*pulse; f.tilt=-.18*pulse; f.h=1-.09*pulse;
    } else if(state==='defend') {
      f.h=1-.19*pulse; f.w=1+.10*pulse;
    } else if(state==='alert') {
      f.tilt=-.13*pulse; f.h=1+.04*pulse;
    } else if(state==='feint') {
      f.reach=-6*pulse; f.tilt=-.16*wave; f.stride=wave;
    } else if(state==='death') {
      const down=1-(1-p)**3;
      f.h=1-.31*down; f.w=1+.21*down; f.dust=down; f.tilt=.06*down;
    }
    return f;
  }

  // Pixel regions in the lossless atlas made from the supplied model sheet.
  // Keep the baked silhouette, proportions and original effects; only the
  // paper matte and captions were removed when packaging the atlas.
  const cloverFrames = {
    s0:[0,0,182,169,93,166], s1:[320,0,173,172,82,168],
    s2:[640,0,155,172,79,167], s3:[960,0,154,173,80,169],
    s4:[1280,0,170,171,87,166], s5:[0,260,160,173,81,165],
    s6:[320,260,161,170,83,165], s7:[640,260,175,171,87,164],
    i0:[960,260,192,167,96,163], i1:[1280,260,181,199,90,179],
    m0:[0,520,208,193,91,180], m1:[320,520,186,189,85,163],
    m2:[640,520,220,203,104,182], m3:[960,520,206,189,85,170],
    attack:[1280,520,286,195,109,189], hit:[0,780,218,256,93,220],
    defend:[320,780,311,240,165,224], death:[640,780,283,150,137,131],
    alert:[960,780,257,244,107,225]
  };
  let cloverAtlas;
  function selectCloverFrame(state,direction,progress) {
    const d=((direction%8)+8)%8, p=Math.min(1,Math.max(0,progress));
    const neutral={key:'s'+d,mirror:false};
    const left=d>=5;
    if(state==='death') return {key:p<.15?'hit':'death',mirror:false};
    if(state==='hit'||state==='defend'||state==='alert') return {key:state,mirror:state!=='defend'&&left};
    if(state==='attack') return p<.30||p>.95 ? neutral : {key:'attack',mirror:left};
    if(state==='feint') return {key:'m'+Math.min(3,Math.floor(p*4)),mirror:left};
    if(state==='crawl' && (d===1 || d===7)) return {key:'m'+Math.min(3,Math.floor(p*4)),mirror:left};
    if(state==='idle' && d===0) return {key:p>.58?'i1':'i0',mirror:false};
    return neutral;
  }

  function drawCloverhorn(c,motion) {
    if(!cloverAtlas) {
      cloverAtlas=new Image();
      cloverAtlas.src='assets/cloverhorn-reference.webp?v=clean-outline-2';
    }
    if(!cloverAtlas.complete||!cloverAtlas.naturalWidth) return;
    const {state='idle',direction=0,progress=0}=motion;
    const f=cloverPose(state,progress), frame=selectCloverFrame(state,direction,progress);
    const [sx,sy,sw,sh,anchorX,anchorY]=cloverFrames[frame.key];
    const scale=.285, facing=direction>=5 ? -1 : 1;
    c.save(); c.globalAlpha*=.25; c.fillStyle='#17121b'; c.beginPath();
    c.ellipse(32+f.reach*facing,60,15,2.1,0,0,Math.PI*2);c.fill();c.restore();
    // Movement translates the whole source frame. No procedural stretching
    // of the wool, horns, hooves or final death artwork.
    c.save();c.translate(32+f.reach*facing,60-(state==='crawl'?f.lift:0));if(frame.mirror)c.scale(-1,1);
    c.drawImage(cloverAtlas,sx,sy,sw,sh,-anchorX*scale,-anchorY*scale,sw*scale,sh*scale);
    c.restore();
  }

  // Unredrawn poses packed from the supplied model sheet.
  const ugleglazFrames = {
    s0:[0,0,180,186,93,179], s1:[320,0,170,186,92,179],
    s2:[640,0,154,185,83,177], s3:[960,0,161,185,78,177],
    s4:[1280,0,159,185,80,177], s5:[0,260,177,185,95,178],
    s6:[320,260,152,187,75,178], s7:[640,260,174,186,79,180],
    i0:[960,260,187,190,93,188], i1:[1280,260,188,199,97,213],
    m0:[0,520,173,187,93,175], m1:[320,520,166,189,95,180],
    m2:[640,520,171,193,88,183], m3:[960,520,172,190,90,172],
    attack:[1280,520,275,220,154,197], hit:[0,780,215,207,101,203],
    defend:[320,780,289,243,148,228], death:[640,780,255,204,138,195],
    alert:[960,780,243,219,94,213]
  };
  let ugleglazAtlas;
  function selectUgleglazFrame(state,direction,progress) {
    const d=((direction%8)+8)%8, p=Math.min(1,Math.max(0,progress));
    const neutral={key:'s'+d,mirror:false}, left=d>=5;
    if(state==='death') return {key:p<.17?'hit':'death',mirror:false};
    if(state==='hit'||state==='defend'||state==='alert') return {key:state,mirror:state!=='defend'&&left};
    if(state==='attack') return p<.2||p>.95 ? neutral : {key:'attack',mirror:left};
    if(state==='crawl' && [1,2,6,7].includes(d)) return {key:'m'+Math.min(3,Math.floor(p*4)),mirror:left};
    if(state==='idle' && d===0) return {key:p>.6?'i1':'i0',mirror:false};
    return neutral;
  }

  // Stable ember origins and lifetimes: the ash isn't tied to the sprite frame.
  const ugleglazAshSeeds = [
    [0,20,23,1.56,0.12,12,1.12], [1,43,23,1.31,0.58,13,1.35],
    [0,15,34,1.46,0.40,13,.83], [1,49,32,1.69,0.81,10,1.16],
    [1,35,18,1.72,0.31,13,.86], [0,26,18,1.43,0.65,11,.75],
    [0,18,41,1.8,0.91,17,.91], [1,44,39,1.52,0.16,18,.91],
  ];
  function ugleglazAsh(time=0,reduced=false,defeatAge=null) {
    if(defeatAge!==null && (reduced||defeatAge>=1.8)) return [];
    return ugleglazAshSeeds.slice(0,reduced?4:8).flatMap(([side,x,y,life,phase,rise,r],i)=>{
      const sign=side?1:-1;
      const p=reduced ? .36 : defeatAge===null ? ((time/life+phase)%1+1)%1 :
        (defeatAge-(i%4)*.085)/(1.08+phase*.47);
      if(p<0||p>=1)return [];
      const height=defeatAge===null ? y : 34+(i%3)*3;
      const drift=sign*(p*7)+Math.sin(p*5+phase*6)*p*1.9;
      return [{x:x+drift,y:height-(rise+(defeatAge===null?0:8))*p,
        r:r*(1.12-.65*p),alpha:Math.min(1,p*8)*(1-p)**.85*.93}];
    });
  }

  function drawUgleglaz(c,{state='idle',direction=0,progress=0,time=0,reduced=false,age=null}) {
    if(!ugleglazAtlas) {
      ugleglazAtlas=new Image();
      ugleglazAtlas.src='assets/ugleglaz-reference.webp?v=ash-1';
    }
    if(!ugleglazAtlas.complete||!ugleglazAtlas.naturalWidth) return;
    const frame=selectUgleglazFrame(state,direction,progress);
    const [sx,sy,sw,sh,ax,ay]=ugleglazFrames[frame.key];
    const scale=.285, p=Math.max(0,Math.min(1,progress)), pulse=Math.sin(Math.PI*p);
    const lateral=direction<4 ? 1 : -1;
    const offset=state==='attack' ? lateral*7*pulse : state==='hit' ? -lateral*4*pulse : 0;
    const lift=state==='crawl' && frame.key[0]==='s' ? 1.4*Math.abs(Math.sin(p*2*Math.PI)) : 0;
    c.save();c.globalAlpha*=.25;c.fillStyle='#141015';c.beginPath();
    c.ellipse(32+offset,60,15,2.1,0,0,Math.PI*2);c.fill();c.restore();
    c.save();c.fillStyle='#08090b';
    const opacity=c.globalAlpha;
    for(const a of ugleglazAsh(time,reduced,state==='death' ? (age??0) : null)) {
      c.globalAlpha=opacity*a.alpha;c.beginPath();
      c.ellipse(a.x+offset,a.y-lift,a.r*.86,a.r,0,0,Math.PI*2);c.fill();
    }
    c.restore();
    c.save();c.translate(32+offset,60-lift);if(frame.mirror)c.scale(-1,1);
    c.drawImage(ugleglazAtlas,sx,sy,sw,sh,-ax*scale,-ay*scale,sw*scale,sh*scale);
    c.restore();
  }

  // The cut-out artwork preserves the original horn curls, wings and fire poses.
  const zharokrylFrames = {
    s0:[0, 0, 182, 163, 87, 153],
    s1:[340, 0, 171, 163, 84, 154],
    s2:[680, 0, 146, 163, 75, 154],
    s3:[1020, 0, 174, 164, 84, 155],
    s4:[1360, 0, 183, 164, 90, 156],
    s5:[0, 260, 172, 165, 86, 155],
    s6:[340, 260, 153, 164, 78, 154],
    s7:[680, 260, 182, 164, 92, 156],
    i0:[1020, 260, 195, 161, 99, 159],
    i1:[1360, 260, 188, 161, 96, 171],
    m0:[0, 520, 176, 174, 94, 166],
    m1:[340, 520, 169, 178, 88, 171],
    m2:[680, 520, 173, 174, 87, 165],
    m3:[1020, 520, 172, 183, 89, 175],
    attack:[1360, 520, 322, 184, 146, 181],
    hit:[0, 780, 215, 213, 107, 195],
    defend:[340, 780, 289, 242, 146, 216],
    death:[680, 780, 247, 191, 123, 185],
    alert:[1020, 780, 236, 212, 100, 209],
  };
  let zharokrylAtlas;
  function drawZharokryl(c,{state='idle',direction=0,progress=0,reduced=false}) {
    if(!zharokrylAtlas) {
      zharokrylAtlas=new Image();
      zharokrylAtlas.src='assets/zharokryl-reference.webp';
    }
    if(!zharokrylAtlas.complete||!zharokrylAtlas.naturalWidth) return;
    const frame=selectUgleglazFrame(state,direction,progress);
    const [sx,sy,sw,sh,ax,ay]=zharokrylFrames[frame.key];
    // Center the full flame slash so the portrait canvas doesn't crop the fire.
    const flame=frame.key==='attack',scale=flame?.234:frame.key==='defend'?.253:.285;
    const offset=flame?(ax-sw/2)*scale*(frame.mirror?-1:1):0;
    const p=Math.max(0,Math.min(1,progress));
    const lift=!reduced && state==='crawl' && frame.key[0]==='s' ? 2.8*Math.abs(Math.sin(p*2*Math.PI)) : 0;
    c.save();c.globalAlpha*=.25;c.fillStyle='#160c0a';c.beginPath();
    c.ellipse(32,60,14,2.1,0,0,Math.PI*2);c.fill();c.restore();
    c.save();c.translate(32+offset,60-lift);if(frame.mirror)c.scale(-1,1);
    c.drawImage(zharokrylAtlas,sx,sy,sw,sh,-ax*scale,-ay*scale,sw*scale,sh*scale);
    c.restore();
  }

  // Preserve the supplied bandage silhouette, ribbon lash and empty shroud.
  const shelestenFrames = {
    s0:[0, 0, 189, 170, 94, 162],
    s1:[330, 0, 171, 169, 93, 162],
    s2:[660, 0, 156, 169, 86, 163],
    s3:[990, 0, 157, 169, 75, 162],
    s4:[1320, 0, 177, 169, 83, 163],
    s5:[0, 260, 159, 169, 81, 161],
    s6:[330, 260, 157, 170, 75, 163],
    s7:[660, 260, 185, 170, 93, 163],
    i0:[990, 260, 195, 177, 104, 174],
    i1:[1320, 260, 192, 202, 96, 215],
    m0:[0, 520, 187, 176, 94, 170],
    m1:[330, 520, 180, 178, 96, 172],
    m2:[660, 520, 180, 178, 95, 171],
    m3:[990, 520, 191, 177, 99, 174],
    attack:[1320, 520, 278, 199, 118, 195],
    hit:[0, 780, 245, 220, 120, 214],
    defend:[330, 780, 283, 227, 136, 224],
    death:[660, 780, 268, 207, 140, 198],
    alert:[990, 780, 248, 216, 118, 216],
  };
  let shelestenAtlas;
  function drawShelesten(c,{state='idle',direction=0,progress=0,reduced=false}) {
    if(!shelestenAtlas) {
      shelestenAtlas=new Image();
      shelestenAtlas.src='assets/shelesten-reference.webp';
    }
    if(!shelestenAtlas.complete||!shelestenAtlas.naturalWidth) return;
    const frame=selectUgleglazFrame(state,direction,progress);
    const [sx,sy,sw,sh,ax,ay]=shelestenFrames[frame.key];
    const lash=frame.key==='attack',scale=lash?.263:frame.key==='defend'?.259:.285;
    const offset=lash?(ax-sw/2)*scale*(frame.mirror?-1:1):0;
    const p=Math.max(0,Math.min(1,progress));
    const lift=!reduced && state==='crawl' && frame.key[0]==='s' ? 1.8*Math.abs(Math.sin(p*2*Math.PI)) : 0;
    c.save();c.globalAlpha*=.25;c.fillStyle='#211b14';c.beginPath();
    c.ellipse(32,60,14.4,2.1,0,0,Math.PI*2);c.fill();c.restore();
    c.save();c.translate(32+offset,60-lift);if(frame.mirror)c.scale(-1,1);
    c.drawImage(shelestenAtlas,sx,sy,sw,sh,-ax*scale,-ay*scale,sw*scale,sh*scale);
    c.restore();
  }

  // Turns, four-stage cleave, charge and five-stage fall from the original sheet.
  const kamnerogFrames = {
    s0:[0, 0, 201, 200, 88, 193],
    s1:[300, 0, 192, 200, 88, 193],
    s2:[600, 0, 161, 201, 79, 193],
    s3:[900, 0, 180, 203, 78, 195],
    s4:[1200, 0, 180, 200, 95, 193],
    s5:[0, 260, 159, 198, 88, 190],
    s6:[300, 260, 160, 201, 88, 193],
    s7:[600, 260, 163, 201, 84, 193],
    i0:[900, 260, 190, 194, 86, 191],
    i1:[1200, 260, 191, 208, 95, 206],
    i2:[0, 520, 183, 194, 91, 191],
    m0:[300, 520, 209, 190, 101, 186],
    m1:[600, 520, 212, 194, 99, 189],
    m2:[900, 520, 199, 195, 92, 192],
    m3:[1200, 520, 219, 188, 105, 185],
    a0:[0, 780, 171, 194, 80, 182],
    a1:[300, 780, 184, 169, 76, 157],
    a2:[600, 780, 200, 207, 101, 197],
    a3:[900, 780, 169, 175, 72, 163],
    hit:[1200, 780, 183, 188, 78, 178],
    defend:[0, 1040, 222, 182, 99, 174],
    rush:[300, 1040, 293, 154, 155, 146],
    d0:[600, 1040, 176, 205, 89, 193],
    d1:[900, 1040, 181, 210, 84, 199],
    d2:[1200, 1040, 205, 171, 95, 159],
    d3:[0, 1300, 222, 142, 106, 131],
    d4:[300, 1300, 243, 201, 121, 191],
    q:[600, 1300, 194, 240, 101, 229],
    alert:[900, 1300, 216, 241, 96, 232],
  };
  // Calibrate the screen scale to the near horn, not the sprite rectangle:
  // spear sweeps, dust, and alert marks change the rectangle independently.
  const kamnerogHornWidth = {
    i0:107,a0:92,a1:93,a2:93,a3:91,hit:90,defend:97,rush:100,
    q:104,alert:105,d0:98,d1:96,d2:91,d3:110,
  };
  let kamnerogAtlas;
  function kamnerogFrame(state,direction,progress) {
    const d=((direction%8)+8)%8, p=Math.min(1,Math.max(0,progress));
    const mirror=d>=5;
    if(state==='attack') return {key:'a'+Math.min(3,Math.floor(p*4)),mirror};
    if(state==='death') return {key:'d'+Math.min(4,Math.floor(p*5)),mirror};
    if(state==='feint') return p<.18||p>.91?{key:'s'+d,mirror:false}:{key:'rush',mirror};
    if(state==='alert') return {key:p<.24?'q':'alert',mirror};
    if(state==='hit'||state==='defend') return {key:state,mirror};
    if(state==='crawl' && [1,2,6,7].includes(d)) return {key:'m'+Math.min(3,Math.floor(p*4)),mirror};
    if(state==='idle' && (d===1 || d===7) && p>0.1) return {key:'i'+Math.min(2,Math.floor(p*3)),mirror};
    return {key:'s'+d,mirror:false};
  }

  function drawKamnerog(c,{state='idle',direction=0,progress=0,reduced=false,portrait=false}) {
    if(!kamnerogAtlas) {
      kamnerogAtlas=new Image();
      kamnerogAtlas.src='assets/kamnerog-reference.webp?v=clean-2';
    }
    if(!kamnerogAtlas.complete||!kamnerogAtlas.naturalWidth) return;
    const frame=portrait && (state==='idle' || (state==='feint' && (progress<.18||progress>.91)))
      ? {key:'i0',mirror:direction>=5} : kamnerogFrame(state,direction,progress);
    const [sx,sy,sw,sh,ax,ay]=kamnerogFrames[frame.key];
    const horn=kamnerogHornWidth[frame.key];
    const scale=portrait ? (horn ? 23.5/horn : .235) : Math.min(.258,74/sw,70/sh);
    const half=portrait ? 37 : 36;
    const offset=Math.max(-half+ax*scale,Math.min(half-(sw-ax)*scale,0))*(frame.mirror?-1:1);
    const p=Math.max(0,Math.min(1,progress));
    const lift=!reduced && state==='crawl' && frame.key[0]==='s' ? 1.6*Math.abs(Math.sin(p*Math.PI*2)) : 0;
    c.save();c.globalAlpha*=.25;c.fillStyle='#171416';c.beginPath();
    c.ellipse(32,60,state==='death'&&p>.6?19:13.8,2.1,0,0,Math.PI*2);c.fill();c.restore();
    c.save();c.translate(32+offset,60-lift);if(frame.mirror)c.scale(-1,1);
    c.drawImage(kamnerogAtlas,sx,sy,sw,sh,-ax*scale,-ay*scale,sw*scale,sh*scale);
    c.restore();
  }

  function draw(c, ent, centerX, feetY, size, motion) {
    const grounded=groundedKind(ent);
    if(grounded) {
      c.save(); c.translate(centerX-size/2,feetY-size*60/64); c.scale(size/64,size/64);
      if(fieldKind(ent)) { AtlasFieldCreatures.draw(c,grounded,motion||{}); c.restore(); return; }
      (grounded==='msharik' ? drawMsharik : grounded==='cloverhorn' ? drawCloverhorn : grounded==='ugleglaz' ? drawUgleglaz : grounded==='zharokryl' ? drawZharokryl : grounded==='shelesten' ? drawShelesten : drawKamnerog)(c,motion||{}); c.restore(); return;
    }
    c.drawImage(sprite(ent), centerX - size / 2, feetY - size, size, size);
  }

  return { draw, isMsharik, isCloverhorn, isZharokryl, isShelesten, isKamnerog, fieldKind, groundedKind, nextCreatureMove, creatureCue, msharikDirection, msharikPose, cloverPose, selectCloverFrame, selectUgleglazFrame, ugleglazAsh, kamnerogFrame };
})();
