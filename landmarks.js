// Local coordinates are relative to the foot of the object. Reuse the pen
// paths across tiles so a pan or a breeze never has to parse them again.
const TinymistLandmarks = (() => {
  const paths = new Map(), ink='#181922', stone='#625d62', pale='#a7a098', shade='#383340';
  function pen(c,d,fill,stroke=ink,width=1.1) {
    if (!paths.has(d)) paths.set(d,new Path2D(d));
    const p=paths.get(d);
    if (fill) { c.fillStyle=fill; c.fill(p); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(p); }
  }
  function dot(c,x,y,r,color) {
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  }
  function moss(c,x,y,k=1) {
    c.save(); c.translate(x,y); c.scale(k,k);
    pen(c,'M-8 1Q-7-2-4-1L-3-3L-2-1Q1-4 3-2L7-2L10 1L7 1Q4 2 4 7Q3 6 2 3L0 2L-2 4L-2 1Q-6 0-7 6Z','#719240','#424128',.9);
    pen(c,'M-6 0L-3-1L-3 0L2-2L6-1L2 0L-1 1Z','#b4c874',null);
    pen(c,'M4 5Q3 9 1 11M-7 5L-7 8',null,'#3f4928',.8);
    c.restore();
  }

  function rubble(c,x,y,size,top=pale) {
    c.save(); c.translate(x,y); c.scale(size,size);
    pen(c,'M-8 1L-7-4L-2-7L5-6L8-1L6 2L-3 3Z',stone,ink,1.3);
    pen(c,'M-7-3L-2-7L5-6L1-2L-4-1Z',top,null);
    pen(c,'M1-2L5-6L8-1L6 2L1 3Z',shade,null);
    pen(c,'M-8 1L-7-4L-2-7L5-6L8-1L6 2L-3 3ZM2 2L1-2L5-6M1-2L-5-1',null,ink,1);
    c.restore();
  }
  function foot(c,s,snow) {
    const cap=snow?'#edf4df':pale;
    rubble(c,-10,2,s>.63?.65:.42,cap);
    rubble(c,7,5,.3,cap);
    c.save(); c.translate(s>.42?9:-6,4);
    pen(c,'M0 0Q-5-1-8-7Q-4-6-2-3L-3-9Q0-8 0-5L2-12L3-6L2-4L7-7L3-1',snow?'#d8edf0':'#b7c461','#51462c',.8);
    pen(c,'M-2-4L0-1L2-5',null,'#637238',1);
    c.restore();
  }

  function arch(c,time) {
    // The recess sits behind two chipped stone jambs and a fan of voussoirs.
    pen(c,'M-17 1L-16-20L-12-30L-14-36L-7-32L1-35L9-31L16-36L14-24L19-21L17 2Z',shade);
    pen(c,'M-14-2L-12-18Q-1-36 11-18L13 1Z','#231f23');
    pen(c,'M-15 2L-17-20L-10-28L-3-30L4-30L12-25L17-17L15-10L17 3L8 4L7-13Q5-21-1-21Q-9-18-8-9L-8 3Z',stone);
    pen(c,'M-16-19L-10-28L-3-30L4-30L9-26L-4-25L-11-21L-15-13Z',pale,null);
    pen(c,'M-8-10L-16-9M-15-15L-9-16M-14-23L-8-19M-8-28L-4-21M6-29L3-20M13-24L7-18M16-15L8-13M16-6L8-7M11-11L13-10L12-7M-13 1L-12-4L-10-6',null,ink,.85);
    pen(c,'M-4-31L4-32L2-20L-2-19Z',pale);
    pen(c,'M-18 2L-17 6L-5 7L4 6L12 7L14 3L0 1Z',shade);
    pen(c,'M-17 1L-14-2L11-1L14 3L-10 4Z',pale);
    pen(c,'M-15 4L-12 3L-2 4L2 3M5 4L8 3',null,ink,.8);
    moss(c,10,-23,.84); moss(c,-13,-10,.6);
    if (time%5<4.8) {
      dot(c,-3.6,-9,1.15,'#99ffe6');dot(c,1,-9,1.15,'#99ffe6');
    }
  }

  function ruins(c,s) {
    pen(c,'M-20 1L-17-24L-7-28L-4-26L-4-33L5-36L10-32L10-21L14-26L19-22L17-10L19 0L6 5Z',shade);
    pen(c,'M-20 1L-17-24L-12-23L-9-15L-7-17L-8-27L-4-26L-4-33L2-32L2-21L7-21L8-15L13-14L13-24L17-22L14 1L2 5Z',stone);
    pen(c,'M-4-33L4-36L10-32L2-31ZM-17-24L-11-27L-7-25L-12-22ZM-20-4L-14-8L13-6L12-2L-14-1Z',pale,ink,.9);
    pen(c,'M-17-17L-10-16M-18-11L-8-11M-12-15L-12-11M-7-24L2-24M-1-25L-2-21L0-18M7-11L14-10M11-10L11-7M6-31L5-26',null,ink,.8);
    pen(c,'M-6-8L-5-17L-1-20L3-16L3-7Z','#332d32');
    pen(c,'M-2-18L-3-9L-5-9L-5-15Z',shade,null);
    pen(c,'M-9-2L5-2L5 1L1 2L-12 2L-12 4L4 5L5 7L-16 7L-16 4Z',stone);
    pen(c,'M-9-2H5L1 0H-10ZM-12 2H1L-2 4H-15Z',pale,null);
    pen(c,'M-11-13L-14-6L-12-4M7-17L10-16L9-13',null,'#3f4040',1.8);
    moss(c,-12,-19,.72);moss(c,7,-6,.8); if(s>.5)moss(c,1,-32,.63);
    rubble(c,12,2,.97);rubble(c,18,4,.4);rubble(c,-16,-4,.59);
  }

  function marker(c,type,s,time,frost) {
    if (type==='runestone') {
      pen(c,'M-11 0L-9-21L-4-29L4-32L11-24L10-14L8-12L11-8L10 2L2 5Z',shade);
      pen(c,'M-11 0L-9-21L-4-29L4-23L6-10L2 5Z','#ab9985');
      pen(c,'M-4-29L4-32L11-24L4-23Z',pale);
      pen(c,'M-7-18L-4-21L-1-18L2-20M-9-5L-4-8L-7-11M9-20L6-11L8-8',null,ink,.85);
      pen(c,'M-4-16L0-13L-4-9M-2-17L-2-6',null,'#3a3b39',2.8);
      pen(c,'M-4-16L0-13L-4-9M-2-17L-2-6',null,'#87ffe0',1.25);
      moss(c,6,-23,.77);
    } else if (type==='cross') {
      c.rotate(-.08-s*.19);
      pen(c,'M-5-5L-4-15L-11-16L-11-22L-4-22L-4-29L2-31L6-29L6-22L12-21L12-14L5-13L5-4Z',shade);
      pen(c,'M-4-4L-4-16L-11-16L-11-22L-4-22L-4-29H2V-21H9V-15H2V-4Z',stone);
      pen(c,'M-11-16V-21H-4V-29H2M-4-10L0-14L-2-17',null,pale,1.3);
      if(frost)pen(c,'M-12-20L-10-24L-2-23L-4-20Z M-5-28L-3-32L4-32L6-29Z M1-21L7-24L13-22L12-19Z','#f1f3ea','#514b45',.9);
    } else if(type==='obelisk') {
      pen(c,'M-10 0L-6-14L-7-20L-3-32L2-41L8-33L11-4L8 3Z','#494548');
      pen(c,'M-3-32L2-41L3-30L1-15L4 0L-9 0L-6-14L-7-20Z','#6f6766','#30282a',.9);
      pen(c,'M2-41L3-31L-3-30Z','#b0a090',null);
      pen(c,'M-2-7L2-15L-2-22L1-24M2-15L8-18',null,'#d99b66',1.3);
      pen(c,'M-18 3L-16-8L-12-14L-9 2M8 3L14-12L16 2Z','#514c50');
    } else if (type==='spire') {
      pen(c,'M-9 2L-5-20L-9-22L-8-29L1-42L9-29L10-22L6-20L9 2Z',shade);
      pen(c,'M-9 2L-5-20L-9-22L-8-29L1-42L3-26L1-20L3 1Z',stone);
      pen(c,'M-9-22L2-20L10-22M-5-14L3-13M6-5L4-7',null,ink,.9);
      pen(c,'M-4-27L0-33L5-27L1-22Z','#ffde89');
      dot(c,0,-27,1.8,'#fffbd9');
    }
    if(type!=='runestone') {
      pen(c,'M-11 1L-10-4L-6-6L7-6L12-3L11 3L-4 4Z',shade);
      pen(c,'M-10-4L-6-6L7-6L12-3L4-1L-10-2Z',pale,ink,.85);
      if(!frost && type!=='obelisk') moss(c,-6,-5,.56);
    }
    foot(c,s,frost);
  }


  function lamp(c,s,time) {
    const glow=c.createRadialGradient(6,-18,0,6,-18,19+Math.sin(time*3+s*3));
    glow.addColorStop(0,'#ffd966b8');glow.addColorStop(1,'#ffb23300');
    c.fillStyle=glow;c.fillRect(-15,-39,42,42);
    pen(c,'M-8 3L-6-18L-8-27L-4-31L-3-27L9-30L10-27L-2-24L-4-19L-2 2Z','#986242');
    pen(c,'M-6-23L-6-28L-5-29M-6-2L-5-16M-3-26L8-29',null,'#cca365',1);
    pen(c,'M-4-16L-5-13L-4-10M-4-21L3-26M6-26L6-23',null,ink,1.3);
    pen(c,'M1-20L6-24L11-20L10-14L7-12L3-13Z','#493833');
    pen(c,'M2-20L10-20L9-14L4-14Z','#ffba4e',ink,.85);
    pen(c,'M4-19H7L6-15H5Z','#fff7a6',null);
    rubble(c,-5,2,.56);
  }

  function herbs(c,type,s,time) {
    if(type==='reeds') {
      c.transform(1,0,Math.sin(time*1.6+s*8)*.07,1,0,0);
      pen(c,'M-7 2Q-8-8-12-12L-7-10L-5-6L-7-19Q-2-15-2-7L1-16L1-3L9-15L6-6L12-9L7 1Z','#879142','#494327',.9);
      pen(c,'M-5-4L-6-9L-1-2L0-10L1-4L6-9L3-1Z','#d4c852',null);
      pen(c,'M-4-2L-3-21M3 0L6-16M-8-1L-12-13',null,'#53402b',1.2);
      pen(c,'M-3-19L-3-24M6-15L7-19M-11-12L-13-15',null,'#583123',3.3);
      pen(c,'M-4-22L-4-24M6-18L7-19M-13-14L-13-15',null,'#da9a45',1.3);
      return;
    }
    const cyan=type==='mushrooms_cyan';
    for (const [x,y,k] of [[-8,0,.7],[6,0,1.1],[-1,5,.62]]) {
      c.save(); c.translate(x,y); c.scale(k,k);
      pen(c,'M-3 0Q1-5-2-11H2Q1-6 3 0Z','#f2dcbc',ink,1.25);
      pen(c,'M-7-9Q-7-16-1-17Q5-18 8-11Q6-8 1-8Z',cyan?'#58d4b8':'#ac75bc',ink,1.25);
      pen(c,'M-5-9Q0-10 7-11L4-8L-2-8Z',cyan?'#3f7876':'#715778',null);
      dot(c,-2,-14,1.6,'#ffefce');dot(c,2,-13,1,'#ffefce');
      c.restore();
    }
  }

  function relic(c,type,s) {
    if (type==='altar') {
      pen(c,'M-11 0L-10-10L10-10L13 2L5 4Z',shade);
      pen(c,'M-14-10L-8-14L11-13L16-9L13-5L0-4L-15-6Z',stone);
      pen(c,'M-14-10L-8-14L11-13L16-9L4-7Z',pale);
      pen(c,'M-6-12L3-13L7-9L6 0L3-2L0 0L0-7Z','#ac4741');
      pen(c,'M-8-16L-12-22Q-7-20-4-18L1-19L5-23L3-17L-1-11L-4-10Z','#ede0bb');
      dot(c,-5,-15,1.25,ink);dot(c,-2,-16,1.05,ink);
    } else {
      for(let i=0;i<4;i++) {
        c.save(); c.translate(i*6-10,Math.abs(i-2)*1.5);
        c.scale(.77,.98-Math.abs(i-1)*.14);
        pen(c,'M-5 2Q-10-11-2-19L6-15Q11-6 7 1L4 0Q9-11 1-14Q-5-10-2 3Z','#dfcfaa',ink,1.4);
        pen(c,'M-4-14L-1-17L3-16',null,'#fff6db',1.2);
        c.restore();
      }
      pen(c,'M-14-15L14-16L15-12L-14-11Z','#bba887');
      pen(c,'M-8-15L-7-12M-1-15V-12M5-15L6-13',null,ink);
    }
    foot(c,s,false);
  }

  function draw(c,t,x,y,time,depleted) {
    const type=t.prop.type, s=t.prop.seed, snow=t.biome.id>=29;
    const tree=type==='deadtree' || type==='pine' || type==='snowpine';
    if(tree && !depleted) return TinymistGrove.draw(c,t,x,y,time);
    c.save(); c.lineJoin='round'; c.lineCap='round';
    c.translate(x,y+3);
    const k=depleted ? .64 : .93+.14*s;
    c.scale(s<.45 ? -k : k,k);
    pen(c,'M-18 3L-10-3L2-1L13-3L23 2L14 3L18 5L2 7L-11 6Z','#34271d45',null);
    if(depleted) {
      if(tree) {
        pen(c,'M-12 4L-6-2L-7-9L5-10L6-2L12 3L4 2L-1 5Z','#835637');
        pen(c,'M-7-9Q-2-13 5-10Q4-6-7-9Z',pale);
      } else rubble(c,0,1,.9);
    } else if(type==='arch') arch(c,time+s*4);
    else if(type==='citadel') ruins(c,s);
    else if(type==='lanternpost') lamp(c,s,time);
    else if(type==='crystals' || type==='cavemouth') {
      rubble(c,-7,3,.6);
      TinymistCaveView.ore(c,-24,-25,time,type==='crystals'?'crystal':'coal',false);
    } else if(type==='ashvent') {
      rubble(c,6,1,1); rubble(c,-6,2,.85);
      pen(c,'M-5-3L6-4L2 0Z','#ffb43c');
    } else if(type==='reeds' || type.startsWith('mushrooms_')) herbs(c,type,s,time);
    else if(type==='altar' || type==='ribcage' || type==='barrier') relic(c,type,s);
    else marker(c,type,s,time,snow);
    c.restore();
  }

  // Low silhouettes at the foot of the crags leave the tile center free.
  function outcrop(c,x,y,k,frost,seed) {
    c.save(); c.translate(x,y); c.scale(k,k); c.lineJoin='round';
    pen(c,'M-23 0L-16-5L2-6L18-4L25 1L12 3L6 6L-19 4Z','#44301942',null);
    pen(c,'M-15 0L-13-10L-6-17L9-16L16-9L14 0L3 4L-6 2Z','#686066',ink,1.15);
    pen(c,'M-13-10L-6-17L9-16L3-10L-7-8Z',frost?'#f2f6ee':'#a69989',null);
    pen(c,'M-6 2L-10-4L-8-7L-3-7L-4-1L1 3ZM3 4L3-10L9-16L16-9L14 0Z','#413b44',null);
    pen(c,'M-13-10L-8-8L3-10L9-16M3-10L2-5L5-2L3 3M5-3L11-5M-11-1L-8-3L-9-5M-7-12L-4-13',null,ink,.88);
    if(!frost) {
      moss(c,-6,-10,.97);
      pen(c,'M-5-16L-12-24L-7-22L-4-18L-5-26L-2-20L1-24L-1-16','#a8b04d','#514932',.94);
      pen(c,'M10-7Q13-13 18-13L14-9Q19-12 22-8Q18-8 15-6L18-5Q14-5 12-1Z','#85973f','#413d2c',.85);
    }
    rubble(c,13,1,.76,frost?'#fff':pale);rubble(c,6,4,.46);rubble(c,-16,1,.55);
    if(seed>.5)rubble(c,-3,6,.24);
    c.restore();
  }

  function brush(c,x,y,k,s) {
    c.save(); c.translate(x,y); c.scale(k,k);
    pen(c,'M-16 0L-9-2L8-2L17 2L7 5L-9 4Z','#30311942',null);
    pen(c,'M-12 0Q-16-10-6-10Q-4-18 2-17Q10-16 8-8Q15-9 14-3Q16 3 3 2L2 0Q-3 4-12 0Z',s>.36?'#425937':'#3f583a','#494124',1);
    pen(c,'M-13-5Q-12-11-6-10L-3-12Q0-19 6-14Q9-11 5-8L3-9L-1-5L-3-7L-7-4L-8-6Z',s>.36?'#779745':'#628853',null);
    pen(c,'M-8-9L-11-13L-7-11M-4-13Q-7-18-4-17L-3-14M-3-3L1-4L4-8M6-4L10-6M2 3L3-3M-14 3L-16-5L-12 0',null,'#464329',1);
    for(const dir of [-1,1]) {
      const px=dir*8, py=dir>0?-4:-7;
      dot(c,px,py,1.7,'#ffecb8'); dot(c,px+2,py-2,1.2,'#ffe58f');
    }
    rubble(c,-10,2,.41);
    c.restore();
  }
  return {draw, outcrop, brush};
})();
