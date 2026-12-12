// Local map pixels. Each trunk stays anchored at the origin as its canopy sways.
const TinymistGrove = (() => {
  const ink='#171b1c', bark='#d4cbbc', barkShade='#9d998e';
  const paths=new Map();
  function paint(c,d,fill,edge=ink,width=.88) {
    let path=paths.get(d);
    if (!path) { path=new Path2D(d); paths.set(d,path); }
    if (fill) { c.fillStyle=fill; c.fill(path); }
    if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(path); }
  }
  const shade=(c,d,fill)=>paint(c,d,fill,null);
  const mark=(c,d,color=ink,width=.59)=>paint(c,d,null,color,width);

  function roots(c,seed,snow) {
    if (snow) {
      paint(c,'M-17 3Q-14 3-12 0Q-8-2-6 1L-5 3Q-2 2 0 4Q-9 5-17 3M5 2Q9-2 14 2L17 2Q14 5 5 2','#c2d0ce','#465558',.65);
      return;
    }
    if (seed<.28) {
      paint(c,'M-15 2Q-15-2-12-3L-9-3L-6 0L-7 3L-12 4Z','#676364',ink,.73);
      shade(c,'M-14 1Q-14-2-11-2.6L-9-2L-8-1L-11 0L-12 2Z','#958e82');
      mark(c,'M-8 0L-10 1L-10 3');
    }
    if (seed<.63) paint(c,'M7 3Q7 0 5-2Q9-2 10 2Q11-4 14-5Q14-1 12 2Q15 0 18 1L12 4','#76814f',ink,.67);
    if (seed<.09) {
      mark(c,'M11 3Q10-2 7-5');
      paint(c,'M8-4Q3-4 4-6Q4-8 6-7Q7-10 9-8L9-7Q12-7 10-5Z','#c6bc99',ink,.64);
      shade(c,'M6-6L8-7L9-5L7-5Z','#ab8556');
    }
  }

  // The underside peeks out where the branches curl upwards.
  const spruce=['#1d2b29','#344a3c','#586c4d','#7a8862'];
  const silver=['#1c2b2c','#344b48','#546e5c','#829381'];
  const amber=['#43322b','#684d35','#947446','#b49054'];
  const winter=['#253131','#374b49','#607570','#778880'];
  function fir(c,tones,snow,bent,wind) {
    const [deep,mid,leaf,sun]=tones;
    if (bent) {
      paint(c,'M-15 2Q-8 1-7-6Q-6-10-1-14Q4-18 2-23L-6-27L-8-33L-5-29L2-27L1-39L7-40Q5-33 7-26C10-13 0-11-1-6Q-3 1 11 2L16 4L6 3L-1 2L-6 4L-4 1Z','#775745');
      shade(c,'M-9 1Q-2-2-4-6C-4-11 7-13 5-23L4-36L7-39Q5-33 7-26C10-13 0-11-1-6Q-3 1 8 2L-2 1L-5 3L-4 0Z','#47372f');
      mark(c,'M-6 2Q-2 0-3-7M-2-10Q4-14 5-18M-7-29L-11-29L-14-32M-7-26L-11-23');
    } else {
      paint(c,'M-15 2Q-5 1-5-8L-1-19L-7-23L-8-27L0-23L1-33L6-32Q5-21 2-12Q1-1 9 1L15 3L8 3L2 1L4 5L-2 2L-7 4L-5 1Z','#775745');
      shade(c,'M3-25L5-24L2-12Q1-2 7 1L2 0L2 3L-1 0L-1-9Z','#47372f');
      mark(c,'M-6 1Q-3 0-2-6L0-13','#9d785c',.9);
      mark(c,'M-1 2L-2-2L0-8M-5-22L0-19L1-21M3-10L1-7');
    }

    c.save();
    c.transform(1,0,wind,1,wind*16,0);
    if (bent) {
      c.translate(2,-6);
      c.scale(.83,.9);
    }
    paint(c,'M1-41C-2-32-14-14-23-21Q-20-15-13-16L-17-13Q-11-13-6-19L-8-13Q-4-14 0-20L1-14L4-18Q8-13 11-13L9-17Q17-11 22-18Q17-16 14-21Q21-18 24-25C17-20 8-29 1-41Z',deep);
    shade(c,'M-21-19C-12-15-2-34 1-40C9-28 15-21 22-23Q17-20 12-24Q13-21 17-17L12-19L8-23L9-20L3-24L1-20L0-25Q-2-21-6-18L-4-24L-10-19L-8-22Q-15-16-21-19Z',mid);
    shade(c,'M-16-18Q-7-24 0-38L-1-31L3-34L-4-24L-4-28Q-11-19-16-18M7-26L10-21L15-20Z',leaf);
    if (snow) {
      paint(c,'M-20-20Q-13-20-5-32L9-30Q13-24 20-23Q16-18 13-21L12-18L6-23Q4-22 1-26Q-1-21-3-23L-6-21L-6-24Q-12-17-20-20Z','#9badac','#34413f',.73);
      shade(c,'M-15-21Q-9-24-5-31L7-28L13-23L5-26L0-24L-2-26L-8-23Z','#c2d0ce');
    }
    c.transform(1,0,wind*.5,1,0,0);
    paint(c,'M4-53Q-2-39-11-36L-7-36Q-12-29-19-33Q-16-28-11-29L-15-25Q-8-25-3-32Q-3-28-7-24Q-1-25 2-32L6-26L6-30Q12-24 18-27L14-31Q19-29 21-35Q14-30 4-53Z',mid);
    shade(c,'M-17-32Q-10-29-3-41L4-51Q9-40 16-33L11-35L13-31L6-36L7-32L3-38Q1-33-2-31L-1-36Q-5-30-10-28L-8-32Q-14-30-17-32Z',leaf);
    if (snow) paint(c,'M-16-33Q-10-32-3-44L7-41Q10-34 17-33L12-31L9-32L8-30L2-35L-2-31L-3-34Q-11-29-16-33Z','#c2d0ce','#34413f',.72);

    // Curl the leader to one side on the sparse, wind-bent trees.
    if (bent) c.transform(1,0,.32,1,13,0);
    paint(c,'M9-66C5-60 2-47-6-50Q-4-47-1-47C-6-39-12-42-14-44Q-12-38-5-39L-8-36Q-2-36 1-41L1-36L5-42Q9-36 13-37L11-40Q16-39 18-44C13-40 8-48 8-51Q11-49 14-52Q7-52 9-66Z',leaf);
    shade(c,'M-12-42Q-6-39 1-48L0-43L4-47L5-44L5-49Q9-42 15-42L9-42L11-39L5-44L2-39L2-43L-4-38L-1-43Q-9-38-12-42Z',mid);
    shade(c,'M-6-43Q2-48 8-62L6-53L4-49L4-52L1-47L2-47Z',sun);
    if (snow) paint(c,'M-12-44Q-5-43 8-66Q10-67 9-62Q9-48 16-45Q11-42 9-44L9-42L5-48Q1-41-1-44Q-8-40-12-44Z','#d1d9d4','#34413f',.73);
    c.restore();
  }

  const willow=['#3f4a36','#5d6e4a','#808954','#939a63'];
  const olive=['#303a2d','#475636','#697443','#828955'];
  // Use three distinct branching patterns. Keep the low sunlit side of a
  // crown smooth and leave a narrow rim of shadow under its overhang.
  function birch(c,tones,shape,wind) {
    const [deep,mid,leaf,sun]=tones;
    c.save();
    c.transform(1,0,wind,1,0,0);
    if (shape===0) {
      paint(c,'M-12 3Q-4 2-4-7Q-4-11-1-15Q3-20-6-26L-14-32L-15-40L-12-39L-12-34Q-10-31-5-31L-7-44L-2-45L-1-30Q4-31 6-36L10-48L14-47L10-34Q8-29 3-27L1-25Q7-18 3-12Q0-8 3-2L9 2L3 1L5 4Q0 3-2 2L-7 4L-6 2Z',bark);
      shade(c,'M-3-6Q-4-11-1-15Q3-20-6-26L-14-32L-14-36L-11-33Q-5-30-4-28L-6-39L-3-37L-2-30Q6-30 8-36L7-32L-1-26Q4-20 1-15Q-2-10-3-6M1-12L2-5L5 1Q-1-1 1-12',barkShade);
      shade(c,'M-4-7L2-6L2-4L-4-5ZM-1-15L4-14L4-12L-2-14ZM0-19L4-20L0-18ZM-4-31L0-31L-3-29ZM-7-27L-3-31L-4-28L-6-26ZM4-31L9-28L8-30L4-32Z',ink);
      c.transform(1,0,wind*.5,1,wind*17,0);
      paint(c,'M-22-35Q-23-45-14-46C-12-63 7-65 16-57Q22-51 20-41Q19-37 16-37Q8-40 3-37Q-4-33-11-34Q-16-31-21-33Z',leaf);
      shade(c,'M-22-39Q-18-36-16-39L-15-38Q-9-38-8-42L-8-40Q-3-40 0-43Q3-40 7-44Q15-41 19-50Q22-39 16-37Q8-40 3-37Q-4-33-11-34Q-16-31-21-33Z',mid);
      paint(c,'M-21-33Q-17-37-11-34Q-16-31-21-33M3-37Q8-42 16-37Q8-40 3-37',deep,ink,.55);
      mark(c,'M-14-46Q-11-47-8-46M12-46L12-44L10-45L9-43');
      shade(c,'M-11-50Q-8-58 1-59L-4-57L-2-57Q-8-54-11-50',sun);
    } else if (shape===1) {
      paint(c,'M-9 3Q0 0-2-9L-6-29L-14-40L-12-42L-7-36L-9-49L-6-49L-3-31L1-21Q3-27 4-36L6-46L9-47L6-30L13-40L15-38L7-26L4-15Q2-2 8 2L3 2L4 3L-2 2L-5 4L-4 2Z',bark);
      shade(c,'M-7-40L-5-31L1-21L2-17L5-36L6-28L10-33L6-26L3-15L3-3L6 2L1 0L1-14L-4-27Z',barkShade);
      shade(c,'M-2-8L4-9L3-7L-1-6ZM-3-17L4-14L-3-15ZM-5-23L0-25L-1-26L-5-25ZM-7-32L-4-33L-4-31L-6-30ZM3-28L7-27L6-25L3-26ZM1-19L5-20L5-22L2-21Z',ink);
      c.transform(1,0,wind*.5,1,wind*16,0);
      paint(c,'M-20-39C-24-54-19-63-8-62C-1-63 4-57 3-47L2-38Q-10-34-20-39Z',leaf);
      shade(c,'M-21-46Q-20-42-12-45L-10-43Q-4-44-2-48L-1-45L2-50L2-38Q-10-34-20-39Z',mid);
      paint(c,'M-20-39Q-7-43 2-38Q-10-34-20-39Z',deep,ink,.57);
      paint(c,'M3-35C2-43 2-55 12-54C22-55 24-42 21-34Q12-30 3-35Z',leaf);
      shade(c,'M3-42Q7-38 12-41L13-39Q19-40 22-45L21-34Q12-30 3-35Z',mid);
      paint(c,'M3-35Q13-38 21-34Q12-30 3-35Z',deep,ink,.56);
      mark(c,'M-17-56L-17-53L-15-54M15-50L15-48L17-49');
      paint(c,'M-5-61Q-5-65-2-65Q-2-62-5-61M-5-61Q-1-61 0-59Q-4-58-5-61',mid,ink,.67);
    } else {
      paint(c,'M-8 3Q0 2-2-9L-4-27L-14-36L-12-39L-5-32L-6-44L-2-42L-1-32L7-44L10-44L-1-26L2-7Q2 1 8 2L4 2L5 3L-1 2L-4 4L-4 2Z',bark);
      shade(c,'M-5-39L-4-30L-11-35L-4-28L-1-12L-2-26L6-40L-2-30L-4-40Z',barkShade);
      shade(c,'M-2-7L2-7L2-5L-2-6ZM-3-17L1-15L1-13L-3-15ZM-4-23L0-25L0-23L-4-22ZM-9-31L-7-33L-5-31L-8-30ZM1-33L4-33L3-32L0-32Z',ink);
      c.transform(1,0,wind*.5,1,wind*18,0);
      paint(c,'M-14-46C-16-57-7-65 4-64C19-64 23-45 16-38Q11-32 1-34Q-13-34-14-46Z',leaf);
      shade(c,'M-14-47Q-10-44-6-46L-4-43Q-2-43 0-46Q5-40 11-43L11-41Q17-43 19-50Q20-32 1-34Q-13-34-14-47Z',mid);
      paint(c,'M-21-40C-21-49-12-51-6-46C1-40-4-33-10-31Q-20-29-21-40Z',leaf);
      shade(c,'M-20-39Q-17-35-12-38L-11-36L-5-41Q-3-34-10-31Q-19-30-20-39Z',mid);
      paint(c,'M-11-55Q-16-56-15-59Q-12-59-11-55M-12-54Q-16-53-17-56Q-14-57-12-54M8-35Q12-34 11-31Q8-31 8-35',mid,ink,.66);
      mark(c,'M-10-44L-9-42L-8-44M1-53L2-56L3-54');
      shade(c,'M-7-59Q-2-64 6-63L3-62L5-61Q0-62-7-59',sun);
    }
    c.restore();
  }
  function elder(c,moist) {
    paint(c,'M-16 3C-7-1-13-10-4-19L-5-25L-10-29L-9-37L-14-43L-11-45L-7-40L-3-44L-2-42L-6-37L-5-32L-1-30L4-37L3-42L6-49L9-50L8-45L12-41L17-43L12-38L8-39L9-34L3-23L12-24L17-30L18-37L20-36L20-28L14-21L2-19Q-3-14 3-10L6-14L9-14L8-10L4-7Q5-1 16 3L6 2L8 4L-1 2L-4 5L-7 2Z','#755e4d');
    shade(c,'M-8 2L-6-5L-1-8L-5-10L-5-16L-2-19L-3-24L-7-31L-8-36L-6-33L-1-28L6-36L5-42L10-40L7-41L8-34L1-22L11-23L15-25L13-22L1-20Q-5-14 3-9L5-11L7-12L4-8L2-6L4-2L9 1L0-1L-2-5L-2 2L-5 3L-6 0Z','#493931');
    shade(c,'M-13 2Q-10 2-9-5L-8-9L-4-10L-7-6L-7-2ZM-8-13L-4-18L-5-14ZM-4-25L-6-29L-2-27L0-29L-1-24ZM1-32L5-35L6-37L6-34Z','#957962');
    mark(c,'M-10 1L-8-5L-5-7M0-12L-4-12L-6-14M-4-10L0-7L1-3M-4-29L0-26L-1-20M-9-31L-15-32L-19-38M-15-32L-21-31M14-22L19-21L21-24M11-40L13-46L18-50');
    paint(c,'M-4-13Q-6-8-2-9L1-11L-3-14Z','#231f20',ink,.75);
    paint(c,'M-8-7Q-12-10-16-6Q-13-4-8-7ZM-8-10Q-9-13-12-11L-12-10Q-10-9-8-10Z','#966a42',ink,.9);
    if (moist) {
      paint(c,'M-7-30Q-15-36-19-32L-17-31L-16-26L-14-30L-11-27L-10-31L-8-29ZM4-21Q8-26 14-26L15-28L13-21L12-23L10-17L8-22L6-20Z','#687745',ink,.9);
      shade(c,'M5-22L9-25L13-25L10-23ZM-18-32L-14-33L-11-32L-14-31Z','#899056');
      mark(c,'M-11-30L-10-23M-17-31L-17-24M7-21L7-16','#374331');
    }
  }

  function snag(c,moist,seed) {
    // Split limbs, a dark hollow and a shelf of bracket fungus.
    paint(c,'M-15 3L-7 0Q-3-5-4-11L-8-21L-17-25L-18-33L-16-34L-13-27L-8-26L-11-33L-7-40L-5-39L-7-32L-3-25L0-31L-2-40L1-48L4-49L3-42L6-39L9-44L11-43L6-34L7-29L14-32L17-40L20-39L18-31L13-26L7-25L3-19L3-13Q5-5 4-3L10 0L16 0L18 2L12 1L8 3L3 1L5 5L-3 2L-9 5L-8 2Z','#755e4d');
    shade(c,'M0 1L-2-5L-1-15L-6-20L-8-26L-3-21L-1-23L2-30L1-40L3-38L5-34L5-27L13-30L18-36L17-31L12-27L6-26L2-19L2-11L3-3L9 2L2-1L3 3Z','#493931');
    shade(c,'M-7 0L-3-6L-2-11L-2-5L-4-1ZM-2-15L-7-23L-15-26L-16-30L-13-28L-6-25L-4-23ZM-7-29L-10-33L-7-38L-8-33ZM0-39L2-47L1-37Z','#957962');
    mark(c,'M-3 2L-1-6L0-9M4-5L1-9L1-12M-4-24L-1-20L3-29M-11-25L-14-23L-15-19M18-34L22-36L23-40M0-42L-3-45L-4-50',ink,1);
    paint(c,'M0-18Q-4-17-2-13Q2-13 0-18Z','#231f20',ink,.65);
    if (moist) {
      paint(c,'M-17-25Q-14-29-9-25L-8-22L-11-23L-12-19L-14-23L-16-21ZM6-27Q7-31 11-31L16-33L14-26L12-29L10-21L9-26Z','#687745',ink,.9);
      shade(c,'M-15-25L-12-26L-10-24L-13-23ZM7-28L10-31L13-31L11-29Z','#899056');
      mark(c,'M13-29L13-22M-12-24L-12-17','#374331');
    } else {
      mark(c,'M-9-33L-14-38L-15-44M4-40L8-48L13-51M-4-14L-11-16L-13-19',ink,1.3);
    }
    if (seed<.65) {
      paint(c,'M3-9Q6-14 10-11Q8-8 3-9ZM-3-12Q-5-15-9-12Q-8-10-3-12Z','#966a42',ink,.9);
      mark(c,'M5-10L8-11M-8-12L-6-12','#b99060');
    }
  }

  const treeTypes=new Set(['pine','snowpine','birch','deadtree']);
  const isTree=t=>treeTypes.has(t.prop?.type);
  const oldFir=t=>t.x===-2 && t.y===5;
  function isBirch(t) {
    if (t.prop?.type==='birch') return true;
    if (t.prop?.type!=='pine' || oldFir(t)) return false;
    return t.prop.seed<(t.biome.id===8 ? .62 : t.biome.id===6 ? .56 : .26);
  }

  // Keep the handedness and silhouette of a tree independent of its color.
  // Picking inverts these same transforms, allowing for a pixel of wind.
  function size(t) {
    if (oldFir(t)) return {sx:1.06,sy:1,variant:.5};
    const seed=t.prop.seed;
    return {
      sx:(seed*41%1>.5 ? 1 : -1)*(.91+(seed*23%1)*.18),
      sy:.82+(seed*13%1)*.23,
      variant:seed*37%1
    };
  }
  function draw(c,t,cx,cy,time) {
    const seed=t.prop.seed, {sx,sy,variant}=size(t);
    const id=t.biome.id, snow=t.prop.type==='snowpine';
    const wind=.013*Math.sin(time*1.35+t.x*.45+t.y*.21);
    c.save();
    c.translate(cx,cy+4);
    c.lineJoin='round'; c.lineCap='round';
    shade(c,'M-19 2L-12-2L-9-1L1-5L20-2L17 0L23 2L14 3L16 4L-1 6Z','#0a111652');
    c.scale(sx,sy);
    if (t.prop.type==='deadtree') {
      if (seed<.41) elder(c,id<=11);
      else snag(c,id<=11,seed);
    }
    else if (isBirch(t)) birch(c,id===6 ? amber : seed*17%1>.28 ? olive : willow,Math.floor(variant*3),wind);
    else fir(c,snow ? winter : id===6 ? amber : id===7 ? silver : spruce,snow,variant<.36,wind);
    roots(c,oldFir(t) ? 0 : seed*19%1,snow);
    c.restore();
  }

  // x and y are relative to the center of the isometric tile. Ignore the
  // gaps beside the narrow trunk so a player can tap the path behind it.
  function crownHit(t,x,y) {
    if (y>=0 || y< -70 || Math.abs(x)>28 || !isTree(t)) return false;
    const {sx,sy,variant}=size(t);
    x/=sx;
    let h=(4-y)/sy;
    if (h<19) return false;
    if (t.prop.type==='deadtree') {
      if (h>51) return false;
      if (t.prop.seed<.41) return h>37 ? Math.abs(x-5)<10 : Math.abs(x-2)<18;
      return h>39 ? Math.abs(x-2)<9 : Math.abs(x)<19;
    }
    if (isBirch(t)) {
      if (h<31) return Math.abs(x)<6;
      if (variant<1/3) return h<63 && Math.abs(x-2)<Math.min(22,4+2*(63-h));
      if (variant<2/3) return (h<64 && Math.abs(x+9)<12) || (h<56 && Math.abs(x-12)<10);
      return (h<66 && Math.abs(x-3)<Math.min(17,4+2*(66-h))) || (h<49 && Math.abs(x+12)<10);
    }
    if (variant<.36) {
      x=(x-2)/.83;
      h=(h-6)/.9;
      if (h>42) x+=.32*h-13;
    }
    if (h>47) return h<68 && Math.abs(x-(h-47)*.44)<2+(68-h)*.42;
    return h>15 && Math.abs(x)<Math.min(22,12+(47-h)*.56);
  }
  return {draw,isTree,isBirch,crownHit};
})();
