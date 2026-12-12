// Local coordinates are relative to the foot of the object. Reuse the pen
// paths across tiles so a pan or a breeze never has to parse them again.
const TinymistLandmarks = (() => {
  const paths=new Map(), ink='#171b1c', stone='#6d6c6d', pale='#9c978e', shade='#424146';
  function pen(c,d,fill,stroke=ink,width=.88) {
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
    pen(c,'M-8 1Q-6-2-4-1L-2-3L-2-1Q1-4 3-2L7-2L10 1L7 1Q4 2 4 8Q3 6 2 3L0 2L-2 4L-2 1Q-7 0-7 6Z','#657b43','#263022',.72);
    pen(c,'M-6 0L-3-1L-3 0L2-2L6-1L2 0L-1 1Z','#899558',null);
    c.restore();
  }

  function rubble(c,x,y,size,top=pale) {
    c.save(); c.translate(x,y); c.scale(size,size);
    pen(c,'M-8 1L-7-4L-2-7L5-6L8-1L6 2L-3 3Z',stone,ink,1.1);
    pen(c,'M-7-4L-2-7L5-6L1-2L-4-1Z',top,null);
    pen(c,'M1-2L5-6L8-1L6 2L1 3Z',shade,null);
    pen(c,'M-8 1L-7-4L-2-7L5-6L8-1L6 2L-3 3ZM2 2L1-2L5-6M1-2L-5-1',null,ink,.82);
    c.restore();
  }
  function foot(c,s,snow) {
    rubble(c,-10,2,s>.63?.65:.42,snow?'#cad6d0':pale);
    c.save(); c.translate(s>.42?9:-6,4);
    pen(c,'M0 0Q-5-1-8-7Q-4-6-2-3L-3-9Q0-8 0-5Q1-11 5-12L2-4Q5-7 8-7L3-1',snow?'#c0cecf':'#808a50','#262925',.66);
    c.restore();
  }

  function arch(c,time) {
    // Tall broken horns, a pointed vault and a pair of eyes in the dark.
    pen(c,'M-17 1L-18-22L-13-29L-16-40L-5-32L2-37L11-32L19-39L17-27L21-21L20 0L13 5Z',shade);
    pen(c,'M-14-2L-12-15Q-11-24-2-26Q9-23 10-10L10 2Z','#181c1d');
    pen(c,'M-19 0L-19-20L-13-28L-16-40L-7-31L-2-35L6-31L14-37L12-25L16-20L14 5L6 4L6-12Q6-19-3-24Q-11-20-11-12L-11 1Z',stone);
    pen(c,'M-19-20L-13-28L-7-31L-2-35L6-31L12-25L16-20L9-22Q5-26-3-30Q-15-26-17-15Z',pale,null);
    pen(c,'M-19-9L-11-8M-18-16L-11-15M-14-24L-9-20M-9-29L-5-23M4-30L1-22M10-25L5-18M15-15L6-15M15-5L6-6M10-11L12-10L11-6M-16 0L-16-4L-14-6',null,ink,.68);
    pen(c,'M-5-34L1-34L0-24L-3-21L-5-24Z',pale);
    pen(c,'M-20 1L-15-3L12 1L15 5L5 8L-20 5Z',shade);
    pen(c,'M-20 1L-15-3L12 1L5 5L0 4L-2 5Z',pale,ink,.71);
    moss(c,10,-23,.94);
    rubble(c,16,5,.64);
    if (time%5<4.8) {
      dot(c,-5.1,-11,1.2,'#a2dfc5'); dot(c,-.7,-11,1.2,'#a2dfc5');
    }
  }

  function ruins(c) {
    // The treads and capstones follow the two axes of the ground diamond.
    pen(c,'M-22-5L-21-36L-13-40L-7-37L-6-44L2-48L10-44L10-34L17-31L21-33L23-27L22-4L12 2Z',shade);
    pen(c,'M-22-5L-21-36L-14-33L-14-28L-6-25L-6-44L2-40L2-30L6-28L6-24L12-27L13 4Z',stone);
    pen(c,'M-21-36L-13-40L-6-37L-14-33ZM-6-44L2-48L10-44L2-40ZM2-30L10-34L17-31L6-27ZM12-27L20-31L23-27L13-23Z',pale,ink,.72);
    pen(c,'M-2-30L-2-36Q0-39 1-35L1-29ZM-14-4L-13-13Q-13-20-7-21Q0-18 1-9L1 0Z','#303032');
    pen(c,'M-9-2L-9-12Q-9-17-6-20Q0-16 1-8L1 0Z','#181c1d',null);
    pen(c,'M-17-5L-17-14Q-16-23-8-25Q4-20 5-9L5 0L1-1L1-9Q0-17-7-21Q-13-20-13-13L-14-4Z','#8a8782',ink,.77);
    pen(c,'M-21-23L-16-21L-16-24M-17-14L-13-13M-15-20L-12-18M-9-25L-7-21M-1-20L-3-17M3-16L0-14M5-9H1M5-12L12-9L22-14M15-15L18-18L17-23L20-26M-20-30L-18-27L-19-25M-5-32L-3-31',null,ink,.66);
    pen(c,'M-21-4L-12-8L6-1L6 3L2 5L2 7L-3 10L-21 2Z',shade);
    pen(c,'M-17-5L-12-8L6-1L1 2ZM-21 0L-17-2L2 5L-3 8Z',pale,ink,.67);
    pen(c,'M-17-2V-5M-3 8V10M1 2V5M-9-2L-7-4M-12 3L-10 2',null,ink,.65);
    moss(c,9,-25,.92); moss(c,-17,-27,.58);
    rubble(c,13,2,.85); rubble(c,-21,-4,.56);
  }

  function marker(c,type,s,frost) {
    if (type==='runestone') {
      pen(c,'M-13 0L-11-17L-13-21L-8-30L2-34L11-29L10-23L12-13L9-9L12-1L1 5Z',shade);
      pen(c,'M-13 0L-11-17L-13-21L-8-30L3-26L5-16L3-12L4 3L1 5Z','#807771');
      pen(c,'M-8-30L2-34L11-29L3-26Z',pale);
      pen(c,'M-12-18L-9-19L-8-23L-6-25M-10-3L-7-6L-8-9M4-16L8-18L8-21M10-8L7-7L6-4',null,ink,.7);
      pen(c,'M-6-18L-1-14L-6-10M-4-20L-4-7',null,'#2e4242',2.55);
      pen(c,'M-6-18L-1-14L-6-10M-4-20L-4-7',null,'#98d9c9',1.14);
      moss(c,6,-25,.78);
    } else if (type==='cross') {
      c.rotate(-.08-s*.19);
      pen(c,'M-5-5L-4-15L-11-16L-11-22L-4-22L-4-29L2-31L6-29L6-22L12-21L12-14L5-13L5-4Z',shade);
      pen(c,'M-4-4L-4-16L-11-16L-11-22L-4-22L-4-29H2V-21H9V-15H2V-4Z',stone);
      pen(c,'M-11-16V-21H-4V-29H2',null,pale,1.12);
      pen(c,'M-4-10L0-14L-2-17M2-29L6-29M9-21L12-21M-9-18L-8-16',null,ink,.65);
      if(frost)pen(c,'M-12-20L-10-24L-2-23L-4-20Z M-5-28L-3-32L4-32L6-29Z M1-21L7-24L13-22L12-19Z','#c9d1c9','#383e41',.75);
    } else if(type==='obelisk') {
      pen(c,'M-10 0L-6-14L-7-20L-3-32L2-41L8-33L11-4L8 3Z','#35343a');
      pen(c,'M-3-32L2-41L3-30L1-15L4 0L-9 0L-6-14L-7-20Z','#56565b');
      pen(c,'M2-41L3-31L-3-30Z',pale,null);
      pen(c,'M-3-6L2-15L-2-22L1-24M2-15L8-18',null,'#31241f',2.25);
      pen(c,'M-3-6L2-15L-2-22L1-24M2-15L8-18',null,'#cf9460',1.18);
      pen(c,'M-17 3L-16-7L-12-13L-9 2M8 3L14-12L16 2Z','#46454b');
    } else if (type==='spire') {
      pen(c,'M-9 2L-5-20L-9-22L-8-29L1-42L9-29L10-22L6-20L9 2Z',shade);
      pen(c,'M-9 2L-5-20L-9-22L-8-29L1-42L3-26L1-20L3 1Z',stone);
      pen(c,'M-9-22L2-20L10-22M-5-14L3-13M6-5L4-7M-2-16L-1-11L-3-8',null,ink,.68);
      pen(c,'M-4-27L0-33L5-27L1-22Z','#dba95b');
      dot(c,0,-27,1.8,'#f0daa6');
    }
    if(type!=='runestone') {
      pen(c,'M-11 1L-10-4L-6-6L7-6L12-3L11 3L-4 4Z',shade);
      pen(c,'M-10-4L-6-6L7-6L12-3L4-1L-10-2Z',pale,ink,.73);
      if(!frost && type!=='obelisk') moss(c,-6,-5,.56);
    }
    foot(c,s,frost);
  }
  function lamp(c,s,time) {
    const glow=c.createRadialGradient(6,-18,0,6,-18,17+Math.sin(time*3+s*3));
    glow.addColorStop(0,'#ffd89085'); glow.addColorStop(1,'#ffd89000');
    c.fillStyle=glow; c.fillRect(-14,-38,40,40);
    pen(c,'M-8 3L-6-18L-8-27L-4-31L-3-27L9-30L10-27L-2-24L-4-19L-2 2Z','#704e39');
    pen(c,'M-6-23L-6-28L-5-29M-6-2L-5-16M-3-26L8-29',null,'#a27b59',1);
    pen(c,'M-4-16L-5-13L-4-10M-4-21L3-26M6-26L6-23',null,ink,1);
    pen(c,'M1-20L6-24L11-20L10-14L7-12L3-13Z','#43362c');
    pen(c,'M2-20L10-20L9-14L4-14Z','#e8ad56',ink,.78);
    pen(c,'M4-19H7L6-15H5Z','#f9e4b1',null);
    rubble(c,-5,2,.56);
  }

  function herbs(c,type,s,time) {
    if(type==='reeds') {
      c.transform(1,0,Math.sin(time*1.6+s*8)*.07,1,0,0);
      pen(c,'M-7 2Q-8-8-14-13Q-9-13-5-6Q-8-13-6-19Q-2-15-2-7Q-2-14 3-18Q0-8 1-3Q5-15 13-16Q7-10 6-6Q10-10 15-10Q9-6 7 1Z','#6b7b46','#262d21',.78);
      pen(c,'M-6 1Q-7-6-9-8L-4-3L-5-10L-1-2L1-8L1-3L7-8L4 1Z','#95974a',null);
      pen(c,'M-3 1L-3-22M4 1Q4-8 7-18M-7 0L-11-15',null,'#342820',.89);
      pen(c,'M-3-19L-3-24M6-15L7-19M-11-13L-12-16',null,'#4a3224',3);
      pen(c,'M-3.6-22L-3.6-24M6-18L7-19M-12-15L-12-16',null,'#ad8052',1);
      return;
    }
    const cyan=type==='mushrooms_cyan';
    for (const [x,y,k] of [[-8,0,.7],[6,0,1.1],[-1,5,.62]]) {
      c.save(); c.translate(x,y); c.scale(k,k);
      pen(c,'M-3 0Q1-5-2-11H2Q1-6 3 0Q-1 1-3 0Z','#c9bea5',ink,.95);
      pen(c,'M-8-9Q-7-16-1-17Q5-18 8-11Q6-8 1-8Q-4-7-8-9Z',cyan?'#72aca0':'#8e728c',ink,.97);
      pen(c,'M-7-9Q0-11 7-11L4-9L-2-8Z',cyan?'#365a4d':'#624859',null);
      dot(c,-2,-14,1.6,'#d7d3b8'); dot(c,2,-13,1,'#d7d3b8');
      c.restore();
    }
  }

  function relic(c,type,s) {
    if (type==='altar') {
      pen(c,'M-11 0L-10-10L10-10L13 2L5 4Z',shade);
      pen(c,'M-14-10L-8-14L11-13L16-9L13-5L0-4L-15-6Z',stone);
      pen(c,'M-14-10L-8-14L11-13L16-9L4-7Z',pale);
      pen(c,'M-6-12L3-13L7-9L6 0L3-2L0 0L0-7Z','#854c3b');
      pen(c,'M-8-16L-12-22Q-7-20-4-18L1-19L5-23L3-17L-1-11L-4-10Z','#c5b697');
      dot(c,-5,-15,1.25,ink); dot(c,-2,-16,1.05,ink);
    } else {
      for(let i=0;i<4;i++) {
        c.save(); c.translate(i*6-10,Math.abs(i-2)*1.5);
        c.scale(.77,.98-Math.abs(i-1)*.14);
        pen(c,'M-5 2Q-10-11-2-19L6-15Q11-6 7 1L4 0Q9-11 1-14Q-5-10-2 3Z','#b2a58c',ink,1.05);
        pen(c,'M-4-14L-1-17L3-16',null,'#d6cabb',1.2);
        c.restore();
      }
      pen(c,'M-14-15L14-16L15-12L-14-11Z','#897b63');
      pen(c,'M-8-15L-7-12M-1-15V-12M5-15L6-13',null,ink);
    }
    foot(c,s,false);
  }

  function depletedNode(c,t,tree) {
    const type=t.prop.type;
    if(tree) {
      const birch=TinymistGrove.isBirch(t);
      pen(c,'M-13 4Q-4 0-7-9L5-10Q5-2 13 3L4 2L-1 5L-6 2Z',birch?'#c6bbaa':'#765745');
      pen(c,'M-7-9Q-2-13 5-10Q4-5-7-9Z','#ac8e66');
      pen(c,'M-4-9Q-1-10 2-9M-2-1L0-4M2-1L5-3',null,ink,.68);
      if (birch) pen(c,'M-6-5L-2-4L-6-3M5-7L5-5L2-6Z',ink,null);
    } else if (type==='reeds' || type.startsWith('mushrooms_')) {
      pen(c,'M-6 2L-9-4L-4-1L-2-5L-1 0L4-6L4-1L8-2L6 1Z','#707e4f',ink,.82);
    } else {
      rubble(c,-5,1,.92); rubble(c,6,2,.5);
    }
  }

  // Only test the upright part of a prop. The normal diamond picker owns
  // the ground, including the stubble left by a recent harvest.
  function hit(t,x,y,depleted) {
    if (!t.prop || depleted || y>=0 || y< -70 || Math.abs(x)>28) return false;
    const {type,seed}=t.prop;
    if (TinymistGrove.isTree(t)) return TinymistGrove.crownHit(t,x,y);
    const k=.93+.14*seed;
    x/=(seed<.45 ? -k : k);
    const h=(3-y)/k;
    switch (type) {
      case 'citadel': return h<48 && (h<34 ? Math.abs(x)<22 : x>-21 && x<10);
      case 'arch': return h<39 && Math.abs(x)<(h<26 ? 19 : 16);
      case 'runestone': return h<34 && Math.abs(x)<12;
      case 'cross': return h<31 && Math.abs(x+h*(.08+seed*.19))<(h>23 ? 5 : 12);
      case 'spire':
      case 'obelisk': return h<42 && Math.abs(x)<Math.min(10,3+(42-h)*.68);
      case 'lanternpost': return h<31 && x>-8 && x<11;
      case 'reeds': return h<26 && (h>21 ? Math.abs(x+3)<4 : Math.abs(x)<13);
      case 'altar': return h<23 && x>-12 && x<6;
      case 'crystals':
      case 'cavemouth':
      case 'ashvent': return h<10 && Math.abs(x)<14;
      default: return h<19 && Math.abs(x)<14;
    }
  }

  function draw(c,t,x,y,time,depleted) {
    const type=t.prop.type, s=t.prop.seed, snow=t.biome.id>=29;
    const tree=TinymistGrove.isTree(t);
    if(tree && !depleted) return TinymistGrove.draw(c,t,x,y,time);
    c.save(); c.lineJoin='round'; c.lineCap='round';
    c.translate(x,y+3);
    const k=depleted ? .75 : .93+.14*s;
    c.scale(s<.45 ? -k : k,k);
    pen(c,'M-18 3L-10-3L2-1L13-3L23 2L14 3L18 5L2 7L-11 6Z','#0a111652',null);
    if(depleted) depletedNode(c,t,tree);
    else if(type==='arch') arch(c,time+s*4);
    else if(type==='citadel') ruins(c);
    else if(type==='lanternpost') lamp(c,s,time);
    else if(type==='crystals' || type==='cavemouth') {
      rubble(c,-7,3,.6);
      TinymistCaveView.ore(c,-24,-25,time,type==='crystals'?'crystal':'coal',false);
    } else if(type==='ashvent') {
      rubble(c,6,1,1); rubble(c,-6,2,.85);
      pen(c,'M-5-3L6-4L2 0Z','#de9044');
    } else if(type==='reeds' || type.startsWith('mushrooms_')) herbs(c,type,s,time);
    else if(type==='altar' || type==='ribcage' || type==='barrier') relic(c,type,s);
    else marker(c,type,s,snow);
    c.restore();
  }

  // Keep the decorative outcrops low and unlit beside harvestable ore.
  function outcrop(c,x,y,k,frost,seed) {
    c.save(); c.translate(x,y); c.scale(seed*47%1>.5?k:-k,k); c.lineJoin='round';
    pen(c,'M-23 0L-16-5L2-6L18-4L25 1L12 3L6 6L-19 4Z','#0a111652',null);
    pen(c,'M-15 0L-14-9Q-13-13-8-16L-3-18L8-16L15-10L14 0L4 4L-7 2Z','#646161');
    pen(c,'M-14-9Q-13-13-8-16L-3-18L8-16L5-10L-7-8Z',frost?'#c8d4d4':'#8d847b',null);
    pen(c,'M4 4L5-10L8-16L15-10L14 0Z','#454045',null);
    pen(c,'M-14-9L-7-8L5-10L8-16M5-10L3-6L6-3L4 3M5-3L11-5M-11-1L-8-3L-9-5M-7-12L-4-13',null,ink,.69);
    if(!frost) {
      moss(c,-6,-10,.81);
      pen(c,'M-7-15Q-7-19-11-22L-7-21L-5-18Q-6-22-3-24L-2-20L1-22L-1-17','#718049','#292e27',.74);
      pen(c,'M10-7Q13-13 18-13L14-9Q19-12 22-8Q18-8 15-6L18-5Q14-5 12-1Z','#667943','#28301e',.68);
    }
    rubble(c,13,1,.76,frost?'#c8d4d4':pale); rubble(c,6,4,.46); rubble(c,-16,1,.55);
    c.restore();
  }

  function brush(c,x,y,k,s) {
    c.save(); c.translate(x,y); c.scale(k,k);
    pen(c,'M-16 0L-9-2L8-2L17 2L7 5L-9 4Z','#0a111652',null);
    pen(c,'M-12 0Q-16-10-6-10Q-4-18 2-17Q10-16 8-8Q15-9 14-3Q16 3 3 2L2 0Q-3 4-12 0Z',s>.36?'#3b5034':'#324a39');
    pen(c,'M-13-5Q-12-11-6-10L-3-12Q0-19 6-14Q9-11 5-8L3-9L-1-5L-3-7L-7-4L-8-6Z',s>.36?'#657749':'#586e45',null);
    for(const dir of [-1,1]) {
      const px=dir*8, py=dir>0?-4:-7;
      dot(c,px,py,1.7,'#c5b791'); dot(c,px+2,py-2,1.2,'#c6a167');
    }
    rubble(c,-10,2,.41);
    c.restore();
  }
  return {draw, hit, outcrop, brush};
})();
