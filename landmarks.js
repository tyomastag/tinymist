// Local coordinates are relative to the foot of the object. Reuse the pen
// paths across tiles so a camera pan never has to parse them again.
const TinymistLandmarks = (() => {
  const paths=new Map(), ink='#101314', stone='#777978', pale='#a8aaa4', shade='#333739';
  const ivory='#e9e3cb', lichen='#8c9969';
  function pen(c,d,fill,stroke=ink,width=1) {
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
    pen(c,'M-8 1L-4-2L-2-1Q1-4 3-2L7-2L10 1Q5 0 4 8L2 2L-2 4L-2 1Q-6 0-7 6Z',lichen,ink,.68);
    c.restore();
  }

  function rubble(c,x,y,size,top=pale) {
    c.save(); c.translate(x,y); c.scale(size,size);
    pen(c,'M-8 1L-7-4L-2-7L5-6L8-1L6 2L-3 3Z',shade,ink,1.15);
    pen(c,'M-7-4L-2-7L5-6L1-2L-4-1Z',top,null);
    c.restore();
  }

  function arch(c,time) {
    // A black opening and two horn tips set this apart from a castle gate.
    pen(c,'M-19 0L-19-20L-13-28L-16-40L-5-32L2-37L11-32L19-39L17-27L21-21L20 0L13 5Z',shade);
    pen(c,'M-19 0L-19-20L-13-28L-16-40L-7-31L-2-35L6-31L14-37L12-25L16-20L14 5Z',stone);
    pen(c,'M-18-20L-13-27L-7-30L-2-34L6-30L12-25L15-20L9-22Q5-26-3-30Q-15-26-17-15Z',pale,null);
    pen(c,'M-12 0V-12Q-12-21-3-25Q7-21 7-12V3Z',ink);
    pen(c,'M-13-28L-10-19L-12-21ZM12-25L4-17L7-22ZM-18-8L-11-6L-18-7Z',ink,null);
    pen(c,'M-20 1L-15-2L13 1L15 5L5 7L-20 5Z',shade);
    pen(c,'M-20 1L-15-2L13 1L5 4Z',pale,null);
    moss(c,10,-23,.9);
    if (time%5<4.8) {
      dot(c,-5.7,-11,1.25,ivory); dot(c,-.3,-11,1.25,ivory);
    }
  }

  function ruins(c) {
    // A single slit, a pointed arch and steps cut across the stone.
    pen(c,'M-22-5L-21-36L-13-40L-7-37L-6-44L2-48L10-44L10-34L17-31L21-33L23-27L22-4L12 2Z',shade);
    pen(c,'M-22-5L-21-36L-14-33L-14-28L-6-25L-6-44L2-40L2-30L6-28L6-24L12-27L13 4Z',stone);
    pen(c,'M-21-36L-13-40L-6-37L-14-33ZM-6-44L2-48L10-44L2-40ZM2-30L10-34L17-31L6-27ZM12-27L20-31L23-27L13-23Z',pale,ink,.8);
    pen(c,'M-3-30L-3-36Q-1-40 0-35L0-29ZM-14-4L-13-13Q-13-20-7-21Q0-18 1-9L1 0Z',ink);
    pen(c,'M-17-5L-17-14Q-16-23-8-25Q4-20 5-9L5 0L1-1L1-9Q0-17-7-21Q-13-20-13-13L-14-4Z',pale);
    pen(c,'M-15-20L-12-18M-9-25L-7-21M3-16L0-14M18-7L16-11L19-14L17-20',null,ink,.8);
    pen(c,'M-21-4L-12-8L6-1L6 3L2 5L2 7L-3 10L-21 2Z',shade);
    pen(c,'M-17-5L-12-8L6-1L1 2ZM-21 0L-17-2L2 5L-3 8Z',pale,ink,.75);
    moss(c,9,-25);
  }

  function marker(c,type,s,frost) {
    if (type==='runestone') {
      pen(c,'M-13 0L-11-17L-13-21L-8-30L2-34L11-29L10-23L12-13L9-9L12-1L1 5Z',shade);
      pen(c,'M-13 0L-11-17L-13-21L-8-30L3-26L5-16L3-12L4 3L1 5Z',stone);
      pen(c,'M-8-30L2-34L11-29L3-26Z',pale);
      pen(c,'M-6-21V-7M-6-18L0-14L-6-10',null,ink,2.6);
      pen(c,'M-6-21V-7M-6-18L0-14L-6-10',null,ivory,1);
      moss(c,6,-25,.8);
    } else if (type==='cross') {
      c.rotate(-.08-s*.19);
      pen(c,'M-5-1L-4-15L-11-16L-11-22L-4-22L-4-29L2-31L6-29L6-22L12-21L12-14L5-13L5 1Z',shade);
      pen(c,'M-4 1L-4-16L-11-16L-11-22L-4-22L-4-29H2V-21H9V-15H2V2Z',stone);
      pen(c,'M-11-16V-21H-4V-29H2',null,pale,1);
      pen(c,'M-4-9L1-14L-2-17L-1-14Z',ink,null);
      if(frost) pen(c,'M-12-20L-10-24L-2-23L-4-20Z M-5-28L-3-32L4-32L6-29Z M1-21L7-24L13-22L12-19Z',ivory,ink,.75);
      else moss(c,2,-1,.75);
    } else if(type==='obelisk') {
      pen(c,'M-10 0L-6-14L-7-20L-3-32L2-41L8-33L11-4L8 3Z','#242629');
      pen(c,'M-3-32L2-41L3-30L1-15L4 0L-9 0L-6-14L-7-20Z','#56585d');
      pen(c,'M2-41L3-31L-3-30Z',pale,null);
      pen(c,'M-4-3L2-15L-2-22L2-25L-4-22L0-15L-5-4Z','#c6b59b',null);
      pen(c,'M-15 2L-13-11L-8 2M8 3L14-12L16 2Z',shade);
    } else if (type==='spire') {
      pen(c,'M-9 2L-5-20L-9-22L-8-29L1-42L9-29L10-22L6-20L9 2Z',shade);
      pen(c,'M-9 2L-5-20L-9-22L-8-29L1-42L3-26L1-20L3 1Z',stone);
      pen(c,'M-9-22L2-20L10-22',null,ink);
      pen(c,'M-4-27L0-34L5-27L1-22Z',ivory);
    }
  }

  function lamp(c,s,time) {
    const glow=c.createRadialGradient(6,-18,0,6,-18,17+Math.sin(time*3+s*3));
    glow.addColorStop(0,'#efe5c860'); glow.addColorStop(1,'#efe5c800');
    c.fillStyle=glow; c.fillRect(-14,-38,40,40);
    pen(c,'M-8 3L-6-18L-8-27L-4-31L-3-27L9-30L10-27L-2-24L-4-19L-2 2Z',shade);
    pen(c,'M-6-22L-6-28L-5-29M-6-2L-5-16M-3-26L8-29',null,pale,1);
    pen(c,'M6-26L6-23M1-20L6-24L11-20L10-14L7-12L3-13Z',ink);
    pen(c,'M2-20L10-20L9-14L4-14Z',ivory,ink,.75);
  }

  function herbs(c,type) {
    if(type==='reeds') {
      pen(c,'M-7 2Q-8-8-14-13Q-9-13-5-6Q-8-13-6-19Q-2-15-2-7Q-2-14 3-18Q0-8 1-3Q5-15 13-16Q7-10 6-6Q10-10 15-10Q9-6 7 1Z',lichen);
      pen(c,'M-3 1V-22M4 1Q4-8 7-18M-7 0L-11-15',null,ink,1);
      pen(c,'M-3-19V-24M6-15L7-19M-11-13L-12-16',null,ivory,2.5);
    } else {
      const cyan=type==='mushrooms_cyan';
      for (const [x,y,k] of [[-7,1,.75],[6,0,1.1]]) {
        c.save(); c.translate(x,y); c.scale(k,k);
        pen(c,'M-3 0Q1-5-2-11H2Q1-6 3 0Q-1 1-3 0Z',ivory);
        pen(c,cyan
          ? 'M-8-9Q-7-16-1-17Q5-18 8-11Q0-7-8-9Z'
          : 'M-8-9Q-5-15 0-19Q5-17 8-9Q0-7-8-9Z',cyan?'#9db4ae':'#746675');
        dot(c,-2,-13,1.45,ivory);
        c.restore();
      }
    }
  }

  function relic(c,type) {
    if (type==='altar') {
      pen(c,'M-11 0L-10-10L10-10L13 2L5 4Z',shade);
      pen(c,'M-14-10L-8-14L11-13L16-9L13-5L0-4L-15-6Z',stone);
      pen(c,'M-14-10L-8-14L11-13L16-9L4-7Z',pale);
      pen(c,'M-6-12L3-13L7-9L6 0L3-2L0 0L0-7Z','#383437');
      pen(c,'M-8-16L-12-22Q-7-20-4-18L1-19L5-23L3-17L-1-11L-4-10Z',ivory);
      dot(c,-5,-15,1.25,ink); dot(c,-2,-16,1.05,ink);
    } else {
      for(let i=0;i<4;i++) {
        c.save(); c.translate(i*6-10,Math.abs(i-2)*1.5);
        c.scale(.77,.98-Math.abs(i-1)*.14);
        pen(c,'M-5 2Q-10-11-2-19L6-15Q11-6 7 1L4 0Q9-11 1-14Q-5-10-2 3Z','#adaca5',ink,1.05);
        pen(c,'M-4-14L-1-17L3-16',null,ivory,1.2);
        c.restore();
      }
      pen(c,'M-14-15L14-16L15-12L-14-11Z',stone);
    }
  }

  function depletedNode(c,t,tree) {
    const type=t.prop.type;
    if(tree) {
      const birch=TinymistGrove.isBirch(t);
      pen(c,'M-13 4Q-4 0-7-9L5-10Q5-2 13 3L4 2L-1 5L-6 2Z',birch?pale:shade);
      pen(c,'M-7-9Q-2-13 5-10Q4-5-7-9Z','#8f8c83');
      if (birch) pen(c,'M-6-5L-2-4L-6-3M5-7L5-5L2-6Z',ink,null);
    } else if (type==='reeds' || type.startsWith('mushrooms_')) {
      pen(c,'M-6 2L-9-4L-4-1L-2-5L-1 0L4-6L4-1L8-2L6 1Z','#727a64',ink,.82);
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
    pen(c,'M-17 2L0-3L20 2L3 6Z','#0a0c0f69',null);
    if(depleted) depletedNode(c,t,tree);
    else if(type==='arch') arch(c,time+s*4);
    else if(type==='citadel') ruins(c);
    else if(type==='lanternpost') lamp(c,s,time);
    else if(type==='crystals' || type==='cavemouth') {
      TinymistCaveView.ore(c,-24,-25,time,type==='crystals'?'crystal':'coal',false);
    } else if(type==='ashvent') {
      rubble(c,6,1,1); rubble(c,-6,2,.85);
      pen(c,'M-5-3L6-4L2 0Z','#c2a789');
    } else if(type==='reeds' || type.startsWith('mushrooms_')) herbs(c,type);
    else if(type==='altar' || type==='ribcage' || type==='barrier') relic(c,type);
    else marker(c,type,s,snow);
    c.restore();
  }
  return {draw, hit};
})();
