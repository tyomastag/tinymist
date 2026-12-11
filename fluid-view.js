// Liquid surfaces share the landscape's 48 by 44 pixel projection.
const TinymistFluidView = (() => {
  const ink='#090b0d', tau=2*Math.PI;

  function shard(c,color,points) {
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fillStyle=color; c.fill();
  }
  function oval(c,color,x,y,w,h) {
    c.fillStyle=color;
    c.beginPath(); c.ellipse(x,y,w,h,0,0,tau); c.fill();
  }
  function line(c,color,w,points) {
    c.strokeStyle=color; c.lineWidth=w; c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.stroke();
  }
  function glow(c,x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,'#e28d5000');
    c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r);
  }
  function liquid(t) {
    return t?.liquid?.kind || (t?.biome?.water && t.elev<=0 ? 'water' : null);
  }

  // Ink only the outside of a pool. A low bank casts a much smaller shadow
  // than the north face of a cut in the ground.
  function bank(c,side,s,hot,wall) {
    const w=side%2 ? 44 : 48, k=9+s*23;
    const h=wall ? 10 : hot ? 5 : side===0 ? 6 : 3;
    c.save(); c.translate(24,22); c.rotate(side*Math.PI/2); c.translate(-w/2,-(46-w/2));
    shard(c,hot ? '#282327' : '#10202a59',[0,0,w,0,w,h,k+7,h+1,k,h+3,k-5,h,0,h+1]);
    if (hot) {
      line(c,'#17171b',1.25,[0,h+1,k-5,h,k,h+3,k+7,h+1,w,h]);
      line(c,'#a560457a',1.4,[k-5,h+2,k,h+5,k+8,h+3]);
    } else if (s>.47) {
      line(c,'#a4cdc637',1.15,[k-7,h+3,k-2,h+4,k+8,h+3]);
    }
    line(c,ink,1.9,[0,.8,w,.8]);
    c.restore();
  }

  function water(c,t,s,time) {
    const f=t.liquid;
    const wave=Math.sin(time*1.35+t.x*.93+t.y*1.18);
    const x=12+s*91%22, y=12+s*157%19;
    if (f?.poured) {
      oval(c,'#192e33a6',24,23,9,3.8);
      const r=10+Math.sin(time*2)*2;
      c.strokeStyle='#abdbce95'; c.lineWidth=1.2;
      c.beginPath(); c.ellipse(24,22,r,r*.44,0,.24,3.7); c.stroke();
      line(c,'#bfdaca88',1.2,[21,21,26,21]);
    } else if (f || wave>.12) {
      // Sparse reflections drift along the incoming current.
      const offset=f ? ((time*.32+s)%1-.5)*16 : 0;
      const u=x+(f?.dx||0)*offset, v=y+(f?.dy||0)*offset;
      line(c,`rgba(177,211,198,${.23+.14*wave})`,1.25,[u-7,v,u+3,v,u+6,v-.4]);
      if (s<.44) line(c,'#a8c8c333',1,[u-2,v+3,u+3,v+3]);
    }
    if (!f && s<.08 && t.biome.id!==2 && !t.prop) {
      const v=y+wave*.5;
      oval(c,'#1d3035',x,v+1,7,3.3);
      shard(c,'#71865a',[x-7,v,x-4,v-3,x+4,v-3,x+7,v-1,x+1,v,x+6,v+1,x-3,v+3]);
      if (s<.035) shard(c,'#c79e94',[x-3,v-2,x-4,v-5,x-1,v-4,x,v-7,x+2,v-4,x+4,v-5,x+2,v-2]);
    }
  }

  // Every branch meets its upstream neighbor at the same point on the edge.
  // Leave dark basalt between seams, with the most light at the spring.
  function magma(c,t,neighbors,s,time) {
    const f=t.liquid, source=!f.distance;
    const x=19+(s*109)%10, y=17+(s*63)%10;
    const pulse=Math.sin(time*1.55+5*s);
    glow(c,x,y,source ? 26 : 20,source ? '#dc653ea1' : '#bd452e6c');
    const branches=[];
    for (const [n,dx,dy] of [[neighbors.n,0,-1],[neighbors.e,1,0],[neighbors.s,0,1],[neighbors.w,-1,0]]) {
      if (n?.liquid?.kind!=='lava' || t.rock) continue;
      if ((n.liquid.dx!==dx || n.liquid.dy!==dy) && (f.dx!==-dx || f.dy!==-dy)) continue;
      const shift=((dx ? t.y : t.x)*7+Math.min(t.x,n.x)*3+Math.min(t.y,n.y)*5)%9;
      const u=24+25*dx+dy*dy*shift, v=22+23*dy+dx*dx*shift;
      const mx=(u+x)*.5+(s-.46)*14*dy, my=(v+y)*.5+(s-.51)*16*dx;
      branches.push([x,y,mx,my,u,v]);
    }
    if (branches.length<2) {
      const sign=x>24 ? -1 : 1;
      branches.push([x,y,x+8*sign,y-4,x+11*sign,y-3,x+15*sign,y-7]);
    }
    // Cool basalt juts into the stream from alternating sides. A wide,
    // irregular core narrows to a hairline as each branch dies out.
    for (const [, ,mx,my,u,v] of branches) {
      const length=Math.hypot(u-x,v-y);
      const nx=(v-y)/length, ny=-(u-x)/length;
      const end=(u<=0 || v<=0 || u>=48 || v>=44) ? 4 : .35;
      const w=2.2+s*3+.4*pulse;
      const band=[x+nx*7,y+ny*7,mx+nx*w,my+ny*w,u+nx*end,v+ny*end,
        u-nx*end,v-ny*end,mx-nx*(8-w*.6),my-ny*(8-w*.6),x-7*nx,y-7*ny];
      shard(c,'#a24e35',band);
      line(c,'#241f23',1.45,band.slice(0,6));
      line(c,'#302027',1.15,band.slice(6));
      shard(c,'#d5723d',[x+3*nx,y+3*ny,mx+nx,my+ny,u,v,mx-nx*3,my-ny*3,x-3*nx,y-3*ny]);
      if (end>1) {
        const f=(time*.24+s)%1;
        const a=(x+mx)*.5,b=(y+my)*.5;
        line(c,'#f4b661',1.45,[a,b,mx-nx,my-ny,mx+(u-mx)*f,my+(v-my)*f]);
      }
    }
    if (source) {
      // A broken ring of stones frames a small molten pool.
      const m=y+pulse;
      shard(c,'#211d21',[x-14,y+3,x-11,y-6,x-3,y-9,x+9,y-7,x+14,y+2,x+7,y+9,x-7,y+8]);
      shard(c,'#a6462c',[x-12,m+2,x-5,y-7,x+7,y-5,x+11,y+2,x+5,m+6,x-6,y+5]);
      shard(c,'#df783b',[x-10,m+2,x-3,y-4,x+6,y-3,x+9,m+2,x+3,y+1,x-3,m+4]);
      line(c,'#ffcb78',1.6,[x-7,m+2,x-1,m,x+3,m+1]);
      line(c,'#806054',1.6,[x-12,y-6,x-4,y-9,x+1,y-8]);
      glow(c,x,y,16,'#f498482e');
    } else {
      shard(c,'#c16038',[x-6,y-2,x-1,y-5,x+6,y-2,x+4,y+3,x-3,y+4]);
      shard(c,'#ef9e50',[x-5,y+1,x,y-2+pulse,x+3,y+2,x,y]);
      const h=y+6+4*s;
      shard(c,'#36282c',[x-3,h+3,x+4,h-1,x+10,h+1,x+5,h+5,x-6,h+7]);
      line(c,'#211d21',1.35,[x-3,h+3,x+4,h-1,x+10,h+1]);
      line(c,'#92604b',1,[x-2,h+4,x+4,h+1,x+7,h+2]);
    }
    const a=(time*.48+s*17)%1;
    if (source || s<.35) oval(c,'#ffd18a',x+5*Math.sin(5*a),y-6-12*a,1.35*(1-a),2*(1-a));
  }

  function crust(c,obsidian,s,time) {
    const k=16+s*12;
    const top=obsidian ? '#494658' : '#647171';
    const gleam=obsidian ? '#958fa4' : '#a9b5b1';
    c.fillStyle=obsidian ? '#2b2834' : '#3a4549'; c.fillRect(-.5,-.5,49,45);
    shard(c,top,[0,7,k,2,47,10,47,31,34,36,k,31,6,36,0,27]);
    shard(c,'#15141e70',[0,17,k-6,13,k+4,18,47,12,32,28,21,26,14,34,0,26]);
    line(c,ink,1.4,[0,10,k-6,14,k+3,18,k,26,31,32,29,44]);
    line(c,gleam,1.2,[k-9,11,k+5,17,k+2,26]);
    line(c,ink,1.2,[k+3,18,37,11,48,13]);
    c.strokeStyle=ink; c.lineWidth=1.6; c.strokeRect(.8,.8,46.4,42.4);
    for (let i=0;i<2;i++) {
      const f=(s+time*.4+i/2)%1;
      oval(c,`rgba(228,222,210,${(1-f)*.28})`,17+i*9+Math.sin(f*7+i)*3,27-19*f,2+4*f,3+5*f);
    }
  }

  function draw(c,t,left,top,width,height,time,neighbors={}) {
    const kind=liquid(t), s=t.detailSeed ?? .5;
    c.save(); c.translate(left,top); c.scale(width/48,height/44);
    c.beginPath(); c.rect(-.5,-.5,49,45); c.clip();
    c.lineJoin='round'; c.lineCap='round';
    if (kind==='stone' || kind==='obsidian') crust(c,kind==='obsidian',s,time);
    else {
      const hot=kind==='lava';
      c.fillStyle=hot ? '#4b3232' : t.biome.water ? t.biome.top : '#35565b';
      c.fillRect(-.5,-.5,49,45);
      if (hot) magma(c,t,neighbors,s,time);
      else water(c,t,s,time);
      const sides=[neighbors.n,neighbors.e,neighbors.s,neighbors.w];
      for (let i=0;i<4;i++) {
        if (t.rock || liquid(sides[i])!==kind) bank(c,i,(s*17+i*.27)%1,hot,t.rock);
      }
    }
    c.restore();
  }

  function fall(c,left,top,width,height,time,kind) {
    if (width<=0 || height<=0) return;
    const hot=kind==='lava';
    c.save(); c.translate(left,top); c.scale(width/48,1);
    c.beginPath(); c.rect(0,0,48,height); c.clip();
    c.fillStyle=hot ? '#382629' : '#213a42'; c.fillRect(0,0,48,height);
    shard(c,hot ? '#94412c' : '#446c72',[9,0,36,0,38,height,7,height]);
    for (const x of [13,26,32]) {
      const y=(time*(hot ? 13 : 33)+x*7)%(height+12)-10;
      line(c,hot ? '#e19a53' : '#85ada5',1.3,[x,y,x+1,y+10]);
    }
    line(c,hot ? '#e68545' : '#a3c4b878',1.6,[8,height-2,28,height-1,39,height-2]);
    c.restore();
  }

  // The atlas and inventory use the same ironwork at different sizes.
  function parts(kind) {
    const hot=kind==='lava', full=hot || kind==='water';
    const liquid=hot ? '#bf6535' : '#41747b', gleam=hot ? '#f4c96b' : '#a7c7bb';
    const paths=[
      ['M7 16Q4 2 16 2Q28 2 25 16',null,ink,4],
      ['M7 16Q4 2 16 2Q28 2 25 16',null,'#b8cacd',1.4],
      ['M3 11L7 27Q16 32 25 27L29 11Z','#67788a',ink,2],
      ['M5 13L9 26L14 28L12 14Z','#b6c8ce'],
      ['M21 13L19 28L24 26L27 12Z','#344358'],
      ['M3 11Q16 4 29 11Q30 18 16 18Q2 18 3 11Z','#d4e5e9',ink,2],
      ['M6 12Q16 7 26 12Q23 16 16 16Q9 16 6 12Z','#273542']
    ];
    if (full) {
      paths.push(['M6 13Q10 10 14 12T26 12Q24 15 21 15L20 21L17 23L15 16Q9 16 6 13Z',liquid,ink,1]);
      paths.push(['M9 13Q12 11 15 13L19 14L18 19L16 14Z',gleam]);
    }
    return paths;
  }
  function bucket(c,x,y,size,kind) {
    c.save(); c.translate(x-size/2,y-size/2); c.scale(size/32,size/32);
    c.lineJoin='round';
    for (const [d,fill,stroke,width] of parts(kind)) {
      const path=new Path2D(d);
      if (fill) { c.fillStyle=fill; c.fill(path); }
      if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(path); }
    }
    c.restore();
  }
  function icon(kind,size=32) {
    const body=parts(kind).map(([d,fill,stroke,width])=>
      `<path d="${d}" fill="${fill || 'none'}" stroke="${stroke || 'none'}" stroke-width="${width || 0}"/>`
    ).join('');
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" stroke-linejoin="round">${body}</svg>`;
  }
  return {draw,fall,bucket,icon};
})();
