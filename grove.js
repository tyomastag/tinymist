// Trees are inked in local map pixels with their roots at (0, 0).
const TinymistGrove = (() => {
  const ink='#191c21';
  const paths=new Map();
  function paint(c,d,fill,edge=ink,width=1.15) {
    // All contours are constant. Cache the pen paths once, even as the branches sway.
    let p=paths.get(d);
    if (!p) { p=new Path2D(d); paths.set(d,p); }
    if (fill) { c.fillStyle=fill; c.fill(p); }
    if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(p); }
  }
  const shade=(c,d,fill)=>paint(c,d,fill,null);
  const mark=(c,d,color=ink,width=.75)=>paint(c,d,null,color,width);

  function roots(c,seed,snow) {
    if (seed<.52 || snow) {
      paint(c,'M-15 2L-13-2L-9-3L-6 0L-7 3L-12 4Z',snow?'#8aa0aa':'#82746a',ink,.85);
      shade(c,'M-14 1L-12-2L-9-2L-8-1L-11 0L-12 2Z',snow?'#fffefa':'#c5b4a1');
      mark(c,'M-8 0L-10 1L-10 3',ink,.55);
    }
    if (snow) {
      paint(c,'M-18 2Q-14 2-12 0Q-8-2-6 1L-5 3Q-2 2 0 4Q-9 5-18 2M5 2Q9-2 14 2L17 2Q14 5 5 2','#f8f6df','#657b85',.75);
    } else {
      paint(c,'M-8 3Q-13 0-17 0Q-14-1-11 0L-12-5Q-9-3-8 1L-5-3L-6 2','#b9ce53','#443527',.8);
      mark(c,'M8 3L7-1L10 2Q11-2 15-3L12 2L17 0M-4 5L-2 4M13 4L16 3','#3d3826');
      shade(c,'M10 3L12 0L11 3L15 2Z','#dbdf82');
      if (seed<.36) {
        mark(c,'M13 2Q15 0 13-4');
        paint(c,'M13-3Q9-4 11-6Q12-7 13-5Q14-8 16-6Q17-4 13-3','#faca51',ink,.75);
      }
    }
  }

  // The unbroken lower skirt turns up at the tips. Two narrower whorls
  // overlap it, exposing cooler needles on the underside.
  const spruce=['#13242a','#284c3f','#548248','#bdd16c'];
  const silver=['#152635','#28594c','#4f855e','#9cbf71'];
  const amber=['#3e2330','#863534','#c9723c','#ffca63'];
  const winter=['#29454e','#46706d','#85a98c','#cae2c6'];
  function fir(c,tones,snow,slender,wind) {
    const [deep,mid,leaf,sun]=tones;
    paint(c,'M-12 2Q-5 1-4-4L-1-16L-7-21L-7-24L0-20L1-31L6-29L5-12Q2-1 8 0L14 3L5 2L2 1L4 5L-2 2L-7 4L-5 1Z','#8a5032');
    shade(c,'M3-23L5-23L4-12Q1-1 6 1L1-1L2 3L-1 0L-1-9Z','#543630');
    mark(c,'M-6 1Q-3 0-2-6L0-13M1-9L0-3','#d49958',1.05);
    mark(c,'M-1 2L-2-2L0-8M-5-19L0-15L1-18M4-9L2-6');
    c.save();
    c.transform(1,0,wind,1,wind*14,0);
    if (slender) {
      paint(c,'M1-13Q-5-10-10-15Q-8-11-3-10L0-10Z','#9a6534',ink,.85);
      c.translate(-2,-3); c.transform(.81,0,-.088,.97,0,0);
    }
    paint(c,slender ?
      'M4-42Q-3-24-20-23Q-18-19-13-19L-16-16Q-8-17-4-22L-7-14Q-2-16 0-20L1-15L5-19Q13-13 18-14L16-18Q21-18 22-23Q10-20 4-42Z' :
      'M2-44C-3-32-14-20-22-21Q-19-17-14-17L-18-14Q-12-13-7-18L-11-11Q-6-12-1-19L-2-14L2-19Q4-15 9-13L8-17Q14-12 20-13L16-17Q21-16 23-22Q14-18 2-44Z',deep);
    shade(c,'M2-41Q-5-26-18-21L-13-21L-15-18Q-9-19-5-24L-7-19Q-2-22 1-28Q3-23 6-21L6-24Q11-18 17-17L14-21L20-20Q11-23 2-41Z',mid);
    shade(c,'M-16-21Q-7-25 1-38L-1-31L2-35Q0-29-5-25L-5-29Q-10-22-16-21M7-26L10-21L15-20Z',leaf);
    mark(c,'M-12-18L-6-23M7-23L10-20M1-23L3-21',ink,.65);
    if (snow) {
      paint(c,'M-19-22Q-12-22-5-32L9-30Q13-24 20-22Q16-18 13-21L12-18L6-23Q4-22 1-26Q-1-21-3-23L-6-21L-6-24Q-12-18-19-22Z','#dae7ed','#334347',.85);
      shade(c,'M-15-22Q-9-24-5-31L7-28L13-23L5-26L0-24L-2-26L-8-23Z','#fffcef');
    }
    c.transform(1,0,wind*.5,1,0,0);
    paint(c,'M2-52C-4-39-10-31-18-32Q-16-29-12-28L-14-25Q-8-25-3-30L-6-24Q-1-25 2-30L5-26L6-29Q11-25 17-26L14-29Q18-28 20-33Q11-30 2-52Z',mid);
    shade(c,'M-16-31Q-9-30-4-40L2-50Q6-39 14-32L10-33L12-30L5-35L6-31L2-36Q0-32-4-29L-3-34L-10-28L-9-30Z',leaf);
    shade(c,'M-13-31L-8-32L-4-37L-6-32L-9-30ZM0-44L0-38L-4-34Z',sun);
    mark(c,'M-9-27L-6-30M-3-27L0-31M9-30L12-28',ink,.7);
    if (snow) paint(c,'M-16-33Q-10-32-3-44L7-41Q10-34 17-33L12-31L9-32L8-30L2-35L-2-31L-3-34Q-11-29-16-33Z','#f3f5ed','#3d5059',.85);
    if (slender) c.transform(1,0,.24,1,10,0);
    paint(c,'M6-64C2-55-1-50-6-46L-4-46Q-9-41-14-42Q-10-37-4-40L-6-36L0-40L1-36L4-41Q8-36 12-36L10-40Q14-38 17-43Q10-40 6-55Q5-60 6-64Z',leaf);
    shade(c,'M-11-41Q-5-40 1-48L0-43L3-46L5-44L5-49Q9-42 14-42L9-41L10-38L4-43L1-38L1-42L-4-39L-2-42Z',mid);
    shade(c,'M-6-43Q-3-45 4-57L2-49L0-48L0-50L-2-46L-1-46Z',sun);
    mark(c,'M7-48Q8-44 10-43M3-46L2-44M-5-41L-2-43','#191c21ad',.65);
    if (snow) paint(c,'M-12-43Q-5-42 5-64Q7-66 7-61Q7-48 14-44Q11-42 8-44L8-42L4-48Q1-41-1-44Q-8-40-12-43Z','#f5faf2','#394854',.9);
    c.restore();
  }

  const willow=['#2c432f','#638239','#a4b83a','#f1e679'];
  const olive=['#1b3532','#395936','#709545','#b5bf53'];
  function birch(c,tones,wide,wind) {
    const [deep,mid,leaf,sun]=tones;
    c.save();
    c.transform(1,0,wind,1,0,0);
    // Far growth sits behind the pale forks.
    paint(c,'M-19-33C-25-37-22-47-17-48Q-11-51-7-48Q-2-45-3-37Q-4-31-10-32Q-16-30-19-33Z',mid);
    shade(c,'M-21-38Q-17-34-15-37L-14-35L-11-37L-9-35L-3-40Q-4-32-11-33Q-19-31-21-38Z',deep);
    shade(c,'M-21-42Q-20-48-13-48L-15-46L-13-45Q-18-46-21-42Z',leaf);
    paint(c,'M-9 3Q-3 0-3-6C-4-14-1-18-5-23L-12-29L-15-37L-12-37Q-11-29-3-27Q-3-32 0-41L4-42Q0-31 1-29Q8-30 10-39L13-37Q10-29 6-27L0-24Q5-17 2-9Q1 0 8 2L2 1L4 4L-1 2L-5 4L-4 2Z','#eae0bd');
    shade(c,'M1 1L0-6Q3-14-2-22L-7-25L-12-32L-5-28L-2-25L-2-31L1-36L0-29L-1-27Q6-28 9-33Q8-28-1-24Q5-16 1-8Q0-2 5 1Z','#a5977f');
    shade(c,'M-3-8L2-7L2-5L-3-6ZM-3-14L1-13L-3-12ZM-3-20L2-21L2-19L-2-18ZM-12-29L-10-32L-8-30L-11-28ZM-3-31L1-30L1-29L-3-29ZM5-26L4-30L6-30L7-27Z',ink);
    mark(c,'M-3-3L-2-5M3-17L1-16M-7-25L-6-27M-2-23L-1-22',ink,.85);

    c.transform(1,0,wind*.55,1,0,0);
    if (wide) {
      paint(c,'M-16-43C-19-49-15-57-11-58Q-4-62 4-57C14-58 20-52 20-43Q22-34 11-35L5-34Q-3-32-6-38Q-16-36-16-43Z',leaf);
      shade(c,'M-16-44Q-13-42-9-44L-8-42L-5-45Q-1-39 4-43Q10-42 14-50L15-47L18-50Q22-35 12-36L4-35Q-5-33-6-39Q-15-36-16-44Z',mid);
      shade(c,'M-4-39Q1-36 8-40L9-39L14-42Q12-37 5-36Q0-34-4-39Z',deep);
      shade(c,'M-15-49Q-13-58-5-58L-9-55L-6-55Q-11-54-15-49ZM-3-56L-1-58L2-57Z',sun);
    } else {
      paint(c,'M-10-43C-10-54-6-61 2-61Q9-63 13-57C18-54 18-45 16-39Q15-35 8-36Q3-35-2-36Q-12-35-10-43Z',leaf);
      shade(c,'M-10-43Q-7-40-4-42L-4-44Q1-40 5-44Q11-46 12-53L13-50L15-53Q19-38 12-37Q5-35-2-37Q-10-35-10-43Z',mid);
      shade(c,'M-8-49Q-7-57 0-59L-2-56L1-57L-4-53L-5-54ZM1-59L4-61L8-59Z',sun);
      paint(c,'M-6-56Q-10-57-9-61Q-5-60-6-56M-6-56Q-10-54-11-57Q-8-58-6-56',leaf,ink,.85);
    }
    // A small tuft breaks the edge of the large crown.
    paint(c,'M7-38Q7-47 15-46Q22-46 22-38Q24-32 19-30Q13-28 10-31Q5-32 7-38Z',leaf);
    shade(c,'M7-36Q10-32 13-35L14-33Q20-34 21-40Q24-29 14-30Q7-30 7-36Z',mid);
    mark(c,'M-7-38L-9-34M-5-39L-6-35M-15-44L-15-42L-13-43M15-31L17-33M18-32L20-34',ink,.75);
    shade(c,'M-5-49L-4-53L-3-50L0-51L-2-49Z',mid);
    shade(c,'M9-40Q9-45 16-45L13-43L15-42L11-42Z',sun);
    if (wide) paint(c,'M-5-57Q-9-59-7-63Q-4-61-5-57M-4-56Q-3-60 0-60Q0-56-4-56',leaf,ink,.8);
    c.restore();
  }

  function elder(c,moist) {
    paint(c,'M-16 3C-7-1-13-10-4-19L-5-25L-10-29L-9-37L-14-43L-11-45L-7-40L-3-44L-2-42L-6-37L-5-32L-1-30L4-37L3-42L6-49L9-50L8-45L12-41L17-43L12-38L8-39L9-34L3-23L12-24L17-30L18-37L20-36L20-28L14-21L2-19Q-3-14 3-10L6-14L9-14L8-10L4-7Q5-1 16 3L6 2L8 4L-1 2L-4 5L-7 2Z','#724c37');
    shade(c,'M-8 2L-6-5L-1-8L-5-10L-5-16L-2-19L-3-24L-7-31L-8-36L-6-33L-1-28L6-36L5-42L10-40L7-41L8-34L1-22L11-23L15-25L13-22L1-20Q-5-14 3-9L5-11L7-12L4-8L2-6L4-2L9 1L0-1L-2-5L-2 2L-5 3L-6 0Z','#473131');
    shade(c,'M-13 2Q-10 2-9-5L-8-9L-4-10L-7-6L-7-2ZM-8-13L-4-18L-5-14ZM-4-25L-6-29L-2-27L0-29L-1-24ZM1-32L5-35L6-37L6-34Z','#ad7346');
    mark(c,'M-10 1L-8-5L-5-7M0-12L-4-12L-6-14M-4-10L0-7L1-3M-4-29L0-26L-1-20M-9-31L-15-32L-19-38M-15-32L-21-31M14-22L19-21L21-24M11-40L13-46L18-50');
    paint(c,'M-4-13Q-6-8-2-9L1-11L-3-14Z','#302227',ink,.75);
    paint(c,'M-8-7Q-12-10-16-6Q-13-4-8-7ZM-8-10Q-9-13-12-11L-12-10Q-10-9-8-10Z','#c46b39',ink,.9);
    if (moist) {
      paint(c,'M-7-30Q-15-36-19-32L-17-31L-16-26L-14-30L-11-27L-10-31L-8-29ZM4-21Q8-26 14-26L15-28L13-21L12-23L10-17L8-22L6-20Z','#879340',ink,.9);
      shade(c,'M5-22L9-25L13-25L10-23ZM-18-32L-14-33L-11-32L-14-31Z','#c8cf60');
      mark(c,'M-11-30L-10-23M-17-31L-17-24M7-21L7-16','#575c2c');
    }
  }

  function snag(c,moist,seed) {
    // Split limbs, a dark hollow and a shelf of bracket fungus.
    paint(c,'M-15 3L-7 0Q-3-5-4-11L-8-21L-17-25L-18-33L-16-34L-13-27L-8-26L-11-33L-7-40L-5-39L-7-32L-3-25L0-31L-2-40L1-48L4-49L3-42L6-39L9-44L11-43L6-34L7-29L14-32L17-40L20-39L18-31L13-26L7-25L3-19L3-13Q5-5 4-3L10 0L16 0L18 2L12 1L8 3L3 1L5 5L-3 2L-9 5L-8 2Z','#79533d');
    shade(c,'M0 1L-2-5L-1-15L-6-20L-8-26L-3-21L-1-23L2-30L1-40L3-38L5-34L5-27L13-30L18-36L17-31L12-27L6-26L2-19L2-11L3-3L9 2L2-1L3 3Z','#48332f');
    shade(c,'M-7 0L-3-6L-2-11L-2-5L-4-1ZM-2-15L-7-23L-15-26L-16-30L-13-28L-6-25L-4-23ZM-7-29L-10-33L-7-38L-8-33ZM0-39L2-47L1-37Z','#bc8350');
    mark(c,'M-3 2L-1-6L0-9M4-5L1-9L1-12M-4-24L-1-20L3-29M-11-25L-14-23L-15-19M18-34L22-36L23-40M0-42L-3-45L-4-50',ink,1);
    paint(c,'M0-18Q-4-17-2-13Q2-13 0-18Z','#251d22',ink,.65);
    if (moist) {
      paint(c,'M-17-25Q-14-29-9-25L-8-22L-11-23L-12-19L-14-23L-16-21ZM6-27Q7-31 11-31L16-33L14-26L12-29L10-21L9-26Z','#899630',ink,.9);
      shade(c,'M-15-25L-12-26L-10-24L-13-23ZM7-28L10-31L13-31L11-29Z','#c5c849');
      mark(c,'M13-29L13-22M-12-24L-12-17','#4c5828');
    } else {
      mark(c,'M-9-33L-14-38L-15-44M4-40L8-48L13-51M-4-14L-11-16L-13-19',ink,1.3);
    }
    if (seed<.65) {
      paint(c,'M3-9Q6-14 10-11Q8-8 3-9ZM-3-12Q-5-15-9-12Q-8-10-3-12Z','#ce7136',ink,.9);
      mark(c,'M5-10L8-11M-8-12L-6-12','#ffc366');
    }
  }

  function isBirch(t) {
    if (t.prop?.type==='birch') return true;
    if (t.prop?.type!=='pine' || (t.x===-2 && t.y===5)) return false;
    return t.prop.seed<(t.biome.id===8 ? .62 : t.biome.id===6 ? .56 : .26);
  }

  function draw(c,t,cx,cy,time) {
    const seed=t.prop.seed, variant=(seed*29)%1;
    const id=t.biome.id, snow=t.prop.type==='snowpine';
    const oldFir=t.x===-2 && t.y===5;
    const wind=.013*Math.sin(time*1.35+t.x*.45+t.y*.21);
    c.save();
    c.translate(cx,cy+4);
    c.lineJoin='round'; c.lineCap='round';
    shade(c,'M-19 2L-12-2L-9-1L1-5L20-2L17 0L23 2L14 3L16 4L-1 6Z','#25222452');
    c.scale((oldFir || variant>.5 ? 1 : -1)*(oldFir ? 1 : .82+variant*.18),oldFir ? 1 : .77+(seed*13%1)*.27);
    if (t.prop.type==='deadtree') {
      if (seed<.41) elder(c,id<=11);
      else snag(c,id<=11,seed);
    }
    else if (isBirch(t)) birch(c,id===6 ? amber : variant>.46 ? olive : willow,variant>.58,wind);
    else fir(c,snow ? winter : id===6 ? amber : id===7 ? silver : spruce,snow,!oldFir && variant<.36,wind);
    roots(c,oldFir ? 0 : variant,snow);
    c.restore();
  }
  // The crown extends beyond the trunk's tile. Leave the center of the
  // next cell available to walkers even for the tallest fir.
  function crownHit(t,x,y) {
    if (y>=0 || y< -17 || !t.prop) return false;
    const type=t.prop.type;
    if (type!=='pine' && type!=='snowpine') return false;
    return Math.abs(x)<(isBirch(t) ? 14 : 11+y*.32);
  }
  return {draw,isBirch,crownHit};
})();
