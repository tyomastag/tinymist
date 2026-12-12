// The same local axes place the trunk, sweep of the crown and hit area.
const TinymistGrove = (() => {
  const ink='#101413', ivory='#c8c8bc', moss='#8c9969';
  const paths=new Map();
  function paint(c,d,fill,edge=ink) {
    let path=paths.get(d);
    if (!path) { path=new Path2D(d); paths.set(d,path); }
    c.fillStyle=fill; c.fill(path);
    if (edge) { c.strokeStyle=edge; c.lineWidth=1; c.stroke(path); }
  }
  const shade=(c,d,fill)=>paint(c,d,fill,null);

  function fir(c,snow,bent) {
    // Let the two sides of each tree meet at a ragged edge of light.
    paint(c,bent
      ? 'M-12 2Q-8 1-7-5C-6-12 5-13 2-29L7-27C9-14-1-12-1-5Q-1 0 9 2L1 1L4 4L-4 1Z'
      : 'M-12 2Q-5 0-5-7L1-27H6L2-9Q1 1 11 2L2 1L4 4L-2 2L-7 4L-5 1Z','#252729');
    shade(c,bent
      ? 'M-9 1Q-7-1-6-6Q-5-9 2-15Q-3-9-3-6L-4-1Z'
      : 'M-8 1Q-5 0-4-8L0-17L-2-3Z','#918e82');
    if (bent) {
      c.translate(2,-6);
      c.scale(.83,.9);
    }
    const leaf=snow?'#bdc5c6':'#667367';
    paint(c,'M1-41Q-12-15-23-21Q-19-15-11-16L-15-12Q-5-14-1-20L1-15L3-18Q8-13 15-13L12-17Q18-15 23-22Q12-16 1-41Z','#19211f');
    shade(c,'M-21-20Q-11-16 1-40Q12-18 20-20Q14-17 8-22L10-19L2-26L-4-20L-3-24Q-13-16-21-20Z',leaf);
    paint(c,'M3-53Q-9-29-18-33Q-14-27-7-30L-11-25Q-4-26 2-33Q8-26 17-26L13-30Q18-29 20-34Q11-30 3-53Z','#26312c');
    shade(c,'M-16-32Q-9-29 3-52Q11-30 18-33Q13-30 8-34L9-32L3-38L-2-33L-1-37Q-8-30-16-32Z',leaf);
    if (bent) c.transform(1,0,.32,1,13,0);
    paint(c,'M9-66Q2-49-7-50Q-5-47-1-47Q-9-40-14-44Q-9-36 3-43L1-39L6-43Q12-37 18-42Q11-42 9-52Q12-51 14-54Q8-53 9-66Z',leaf);
    shade(c,'M8-60Q7-47 15-41L8-44L4-48L-2-43Q4-49 8-60Z',snow?'#8a9495':'#303933');
  }

  function birch(c,shape) {
    paint(c,shape===1
      ? 'M-8 3Q0 1-2-11L-6-29L-14-41L-8-36L-9-45L-5-46L-4-31L1-21L6-41L9-39L6-30L13-39L15-37L7-26L4-15Q2-1 8 2L1 1L-3 4L-2 2Z'
      : 'M-10 3Q-4 2-4-7Q-4-11-1-15Q2-21-7-27L-14-32L-15-40L-12-39Q-12-32-5-31L-6-41L-2-41L-1-30Q6-30 11-43L13-40Q11-31 1-25Q6-18 3-12Q0-3 8 2L1 1L-4 4L-3 2Z',ivory);
    shade(c,shape===1
      ? 'M-2-6L3-8V-6L-2-5ZM-3-16L4-14L-2-13ZM-5-24L0-22L-4-21Z'
      : 'M-4-6L2-8V-6L-4-5ZM-1-16L4-14L-2-13ZM-5-24L1-23L-3-22Z',ink);
    // One uninterrupted crown, a forked pair, or a low cluster.
    if (shape===0) {
      paint(c,'M-22-35Q-23-45-14-46C-12-62 7-65 16-57Q22-51 20-41Q19-37 16-37Q9-40 3-37Q-4-33-11-34Q-22-30-22-35Z','#77806e');
      shade(c,'M-21-36Q-12-34-5-41L-6-38Q9-41 19-50Q21-40 16-38Q8-41 1-37Q-14-32-21-34Z','#35423a');
    } else if (shape===1) {
      paint(c,'M-20-39C-24-54-19-63-8-62Q5-63 2-38Q-10-34-20-39ZM3-35Q2-55 12-54Q24-55 21-34Q12-30 3-35Z','#89917b');
      shade(c,'M-20-39Q-5-41 2-51L1-38Q-9-35-20-39ZM4-35Q14-35 21-44L20-34Q12-31 4-35Z','#424f45');
    } else {
      paint(c,'M-14-46C-16-57-7-65 4-64C19-64 23-45 16-38Q11-32 1-34Q-13-34-14-46Z','#77806e');
      shade(c,'M-10-42Q6-36 18-48Q18-35 7-35Q-4-34-10-42Z','#344039');
      paint(c,'M-21-40C-21-49-12-51-6-46C1-40-4-33-10-31Q-20-29-21-40Z','#89917b');
      shade(c,'M-20-39Q-15-34-4-42Q-3-34-10-32Q-18-31-20-39Z','#424f45');
    }
  }

  function deadwood(c,elder,moist) {
    if (elder) {
      paint(c,'M-14 3C-7-2-12-8-4-19L-5-25L-10-29V-36L-14-44L-8-38L-3-44L-6-36L-5-31L-1-29L5-37L4-43L9-50L8-43L12-40L18-43L12-37L8-39L9-33L3-23L12-25L18-37L18-28L14-21L2-19Q-3-13 3-10L10-15L4-7Q5-1 15 3L6 2L7 4L-1 2L-6 4L-4 1Z','#222626');
      shade(c,'M-9 1L-7-7L-2-15L-4-21L1-24L6-36L-2-27L-9-32L-4-25L-3-19L-8-10Z','#83827b');
    } else {
      paint(c,'M-13 3Q-3 0-5-12L-9-21L-17-25L-18-34L-14-27L-8-25L-11-33L-6-40L-8-32L-3-25L0-31L-2-40L4-49L2-42L6-39L11-45L6-34L7-29L14-32L19-41L18-31L12-26L6-25L3-19Q1-2 14 2L4 1L6 4L-3 1Z','#242726');
      shade(c,'M-8 1Q-1-6-6-17L-8-24L-3-21L1-31L-2-19L-2-7L-4-1Z','#83827b');
    }
    if (moist) shade(c,elder
      ? 'M2-23L12-25L15-28L12-22L9-23L8-16L6-22Z'
      : 'M-17-25L-14-27L-8-24L-10-23L-12-18L-13-24Z',moss);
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
  // Picking inverts these same transforms, including the bent leader.
  function size(t) {
    if (oldFir(t)) return {sx:1.06,sy:1,variant:.5};
    const seed=t.prop.seed;
    return {
      sx:(seed*41%1>.5 ? 1 : -1)*(.91+(seed*23%1)*.18),
      sy:.82+(seed*13%1)*.23,
      variant:seed*37%1
    };
  }
  function draw(c,t,cx,cy) {
    const {sx,sy,variant}=size(t);
    c.save();
    c.translate(cx,cy+4);
    c.lineJoin='round';
    shade(c,'M-14 2L4-4L21 2L3 5Z','#0a0c0f69');
    c.scale(sx,sy);
    if (t.prop.type==='deadtree') deadwood(c,t.prop.seed<.41,t.biome.id<=11);
    else if (isBirch(t)) birch(c,Math.floor(variant*3));
    else fir(c,t.prop.type==='snowpine',variant<.36);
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
