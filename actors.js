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

  function draw(c, ent, centerX, feetY, size) {
    c.drawImage(sprite(ent), centerX - size / 2, feetY - size, size, size);
  }

  return { draw };
})();
