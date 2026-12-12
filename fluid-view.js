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

  const outline='#493331';
  // Worn stone shelves protrude into the shallows. All light comes from
  // the upper left, even along the far bank.
  function ledge(c,x,y,size,hot,s) {
    c.save(); c.translate(x,y); c.scale(size,size);
    const k=2+s*3;
    oval(c,hot ? '#2c171a77' : '#13547760',1,2,10,4);
    shard(c,hot ? '#67443f' : '#90705f',[-9,1,-7,-k,0,-6,6,-4,9,0,6,4,-3,5]);
    c.lineWidth=1.1; c.strokeStyle=hot ? '#36242a' : outline; c.stroke();
    shard(c,hot ? '#4a3031' : '#604444',[1,-1,6,-4,9,0,6,4,0,4]);
    shard(c,hot ? '#a4654c' : '#ceab88',[-9,1,-6,-k,0,-5.7,6,-4,4,-2,-1,.3]);
    line(c,hot ? '#e18858' : '#efd5ab',.95,[-7,-1,-5,-k+.4,-1,-4.7]);
    line(c,hot ? '#4c302d' : '#61443b',.85,[4,-2,1,-.4,0,3]);
    if (!hot) {
      line(c,'#eefffc',1.25,[-10,1,-8,3,-4,4.6,-1,4.7]);
      if (s>.5) {
        shard(c,'#446738',[-5,-2,-12,-5,-13,-10,-9,-8,-7,-6,-7,-13,-4,-10,-4,-6,1,-9,-1,-5]);
        c.strokeStyle='#424227'; c.lineWidth=.85; c.stroke();
        shard(c,'#a9c74d',[-6,-4,-12,-9,-8,-8,-6,-5,-6,-11,-4,-8]);
      }
    }
    c.restore();
  }

  // Neighboring tiles agree on the width of a shelf at either end. Where
  // two banks meet we cut the corner back, leaving room for a larger rock.
  function shore(c,t,neighbors,hot,s) {
    const around=[neighbors.n,neighbors.e,neighbors.s,neighbors.w];
    const corners=[neighbors.nw,neighbors.ne,neighbors.se,neighbors.sw];
    const kind=hot ? 'lava' : 'water';
    const wet=around.map(u=>liquid(u)===kind);
    const [n,e,south,w]=wet;
    if (n && e && south && w && corners.every(u=>liquid(u)===kind)) return;
    // The front bank can cover part of the water in this projection.
    const rise=u=>Math.min(20,Math.max(0,((u?.elev ?? 0)-(t.biome.water ? 0 : t.elev))*12));
    const bottom=44-(south ? 0 : rise(neighbors.s));
    const outer=[[-1,-1],[49,-1],[49,45],[-1,45]];
    const k=7+s*4;
    const rim=[
      [w ? -1 : n ? 5 : k,n ? -1 : w ? 5 : 8],
      [e ? 49 : n ? 43 : 48-k,n ? -1 : e ? 5 : 8],
      [e ? 49 : south ? 43 : 48-k,south ? 45 : bottom-(e ? 5 : 7)],
      [w ? -1 : south ? 5 : k,south ? 45 : bottom-(w ? 5 : 7)]
    ];
    const land=u=>u?.biome?.top || '#a78c69';
    const rocks=[];
    for (let i=0;i<4;i++) {
      const j=(i+1)%4, prev=(i+3)%4;
      const [x0,y0]=outer[i], [x1,y1]=outer[j];
      const dx=Math.sign(x1-x0), dy=Math.sign(y1-y0);
      if (wet[i]) {
        if (wet[prev] && corners[i] && liquid(corners[i])!==kind) {
          const h=i>=2 ? rise(corners[i]) : 0;
          const a=x0+dx*6,b=y0+dy*(6+h),u=x0-dy*6,v=y0+dx*(6+h);
          const edge=[a,b,(a+u)/2-dx*1.6,(b+v)/2+dy*1.6,u,v];
          line(c,hot ? '#723c36' : '#228aab',5,edge);
          shard(c,land(corners[i]),[x0,y0,...edge]);
          line(c,outline,1.3,edge);
        }
        continue;
      }
      const [ax,ay]=rim[i], [bx,by]=rim[j];
      const f=(s*47+i*.37)%1;
      const inner=i===2 ? bottom : i===1 ? 48 : 0;
      const at=(p,depth)=>{
        const x=ax+(bx-ax)*p, y=ay+(by-ay)*p;
        return [dx ? x : inner-dy*depth,dy ? y : inner+dx*depth];
      };
      const a=at(.23+f*.08,3+f*3), m=at(.41+f*.18,2.4+f*6), b=at(.8-f*.1,6-f*3);
      c.beginPath(); c.moveTo(ax,ay);
      c.quadraticCurveTo(...a,...m); c.lineTo(...b); c.lineTo(bx,by);
      c.strokeStyle=hot ? '#391d22' : '#278fad'; c.lineWidth=i===0 ? 10 : 5; c.stroke();
      if (!hot) {
        c.strokeStyle=i===0 || f<.42 ? '#39bbcc' : '#cbfff1';
        c.lineWidth=i===0 ? 8 : 3.8; c.stroke();
      }
      const earth=i===0 && rise(around[i]) ? '#836254' : land(around[i]);
      c.lineTo(x1,y1); c.lineTo(x0,y0); c.closePath();
      c.fillStyle=earth; c.fill(); c.strokeStyle=earth; c.lineWidth=1; c.stroke();
      c.save(); c.translate(dy*1.25,-dx*1.25);
      line(c,hot ? '#73473e' : '#cda581',2.4,[ax,ay,...a,...m,...b,bx,by]);
      c.restore();
      c.beginPath(); c.moveTo(ax,ay);
      c.quadraticCurveTo(...a,...m); c.lineTo(...b); c.lineTo(bx,by);
      c.strokeStyle=hot ? '#513033' : outline; c.lineWidth=1.2; c.stroke();
      const r=(s*113+i*.29)%1;
      if (r<.28) rocks.push([m[0],m[1],.54+f*.64,(s*7+i*.37)%1]);
      else if (!wet[prev] && f<.36) rocks.push([ax,ay,.74+f*.6,s]);
    }
    for (const [x,y,size,f] of rocks) ledge(c,x,y,size,hot,f);
  }

  function spume(c,y,time) {
    for (let i=0;i<6;i++) {
      const wave=Math.sin(time*5+i*4);
      oval(c,'#cffff3',13+i*4.4,y+wave*.6,3.8,2+1.1*wave);
    }
    line(c,'#efffff',1.15,[11,y,16,y+.8,19,y-.6,26,y+.2,32,y-.5]);
  }

  function water(c,t,neighbors,s,time) {
    // Broad ribbons repeat in world space so they continue across a channel.
    const u=((t.x%3)+3)%3*48, v=((t.y%3)+3)%3*44;
    c.save(); c.translate(-u,-v);
    shard(c,'#90ffe57a',[4,40,59,23,71,26,118,15,108,32,89,34,41,49,26,44]);
    shard(c,'#118ec637',[23,107,51,95,64,100,78,94,113,97,139,92,114,108,72,109,66,106,38,116]);
    shard(c,'#148fba29',[1,66,16,63,29,69,55,64,37,77,21,76]);
    c.restore();
    const f=t.liquid;
    const wave=Math.sin(time*1.35+t.x*.93+t.y*1.18);
    // Offset reflections in the direction of flow. The dark eddy at the
    // head of a channel marks the one tile a bucket can collect.
    if (f?.poured) {
      oval(c,'#197ba9ab',24,23,9,3.8);
      const r=10+Math.sin(time*2)*2;
      c.strokeStyle='#e7ffff'; c.lineWidth=1.45;
      c.beginPath(); c.ellipse(24,22,r,r*.44,0,.24,4.6); c.stroke();
      line(c,'#e7ffff',1.4,[21,21,26,21]);
    } else {
      const offset=f ? ((time*.32+s)%1-.5)*12 : 0;
      const x=13+s*91%22+(f?.dx||0)*offset, y=12+s*157%15+(f?.dy||0)*offset;
      if (s<.042 && !f && !t.prop) {
        const v=y+wave*.5;
        oval(c,'#1b7785',x,v+1,7,3.3);
        shard(c,'#86ae47',[x-7,v,x-4,v-3,x+4,v-3,x+7,v-1,x+1,v,x+6,v+1,x-3,v+3]);
        if (s<.016) shard(c,'#ffe2c8',[x-3,v-2,x-4,v-5,x-1,v-4,x,v-7,x+2,v-4,x+4,v-5,x+2,v-2]);
      } else if (f || s<.7) {
        const w=4+s*8+wave*1.6;
        shard(c,'#1089b335',[x-w,y+1,x+3,y,x+w,y-2,x+4,y+.7,x+2,y+2]);
        line(c,'#ccfff6b8',1.1,[x-w,y-1,x-2,y-2,x+1,y-1.6,x+6,y-2.3]);
        if (s>.38) line(c,'#cefffa99',1,[x+3,y+3,x+7,y+2.6]);
      }
    }
    if (liquid(neighbors.n)==='water' && neighbors.n.elev>t.elev) {
      oval(c,'#1685ab88',24,1,16,6.2);
      spume(c,1.5,time);
    }
  }

  // Every branch meets its upstream neighbor at the same point on the edge.
  // Leave dark basalt between seams, with the most light at the spring.
  function magma(c,t,neighbors,s,time) {
    const f=t.liquid, source=!f.distance;
    const x=19+(s*109)%10, y=17+(s*63)%10;
    const pulse=Math.sin(time*1.55+5*s);
    glow(c,x,y,source ? 26 : 20,source ? '#fc693da1' : '#bd452e6c');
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
      shard(c,'#bd5230',band);
      line(c,'#241f23',1.45,band.slice(0,6));
      line(c,'#302027',1.15,band.slice(6));
      shard(c,'#ea7737',[x+3*nx,y+3*ny,mx+nx,my+ny,u,v,mx-nx*3,my-ny*3,x-3*nx,y-3*ny]);
      if (end>1) {
        const f=(time*.24+s)%1;
        const a=(x+mx)*.5,b=(y+my)*.5;
        line(c,'#ffcb72',1.45,[a,b,mx-nx,my-ny,mx+(u-mx)*f,my+(v-my)*f]);
      }
    }
    if (source) {
      // A broken ring of stones frames a small molten pool.
      const m=y+pulse;
      shard(c,'#211d21',[x-14,y+3,x-11,y-6,x-3,y-9,x+9,y-7,x+14,y+2,x+7,y+9,x-7,y+8]);
      shard(c,'#a6462c',[x-12,m+2,x-5,y-7,x+7,y-5,x+11,y+2,x+5,m+6,x-6,y+5]);
      shard(c,'#ff8945',[x-10,m+2,x-3,y-4,x+6,y-3,x+9,m+2,x+3,y+1,x-3,m+4]);
      line(c,'#ffcb78',1.6,[x-7,m+2,x-1,m,x+3,m+1]);
      line(c,'#806054',1.6,[x-12,y-6,x-4,y-9,x+1,y-8]);
      glow(c,x,y,16,'#f498482e');
    } else {
      shard(c,'#c16038',[x-6,y-2,x-1,y-5,x+6,y-2,x+4,y+3,x-3,y+4]);
      shard(c,'#ffbd5b',[x-5,y+1,x,y-2+pulse,x+3,y+2,x,y]);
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

  // A spring emerges through the split stone on the south path from the keep.
  function spring(c,time) {
    oval(c,'#2786aab0',22,15,12,4);
    shard(c,'#7a5444',[2,-3,8,-11,19,-13,28,-11,39,-4,40,4,36,9,20,7,5,8]);
    c.lineWidth=1.2; c.strokeStyle=outline; c.stroke();
    shard(c,'#b5866c',[4,-3,8,-10,18,-12,14,-3,9,-1]);
    shard(c,'#d4ad8c',[24,-11,29,-10,38,-4,31,-1,25,-2]);
    shard(c,'#503434',[12,6,14,-3,18,-12,18,-4,23,-7,26,0,31,-2,29,8]);
    line(c,outline,1.1,[7,7,10,-1,15,-3,18,-12]);
    ledge(c,9,6,.86,false,.4);
    ledge(c,34,8,1,false,.8);
    shard(c,'#693e36',[12,0,25,-2,29,1,25,4,16,5,12,2]);
    shard(c,'#20a6bd',[13,1,18,-2,26,0,27,2,25,4,26,15,19,15,20,4,16,4,15,16,13,16,14,3]);
    shard(c,'#82fff2',[13,1,19,-1,26,1,24,3,22,10,20,14,21,3,16,3,14,9]);
    const y=2+time*11%9;
    line(c,'#e1fff6',1,[22,y,21,y+3]);
    c.save(); c.translate(5,0); c.scale(.69,1);
    spume(c,15,time);
    c.restore();
    const w=10+Math.sin(time*2)*2;
    c.strokeStyle='#cffff5'; c.lineWidth=1.1;
    c.beginPath(); c.ellipse(22,16,w,w*.4,0,.2,2.7); c.stroke();
  }

  function draw(c,t,left,top,width,height,time,neighbors={}) {
    const kind=liquid(t), s=t.detailSeed ?? .5;
    c.save(); c.translate(left,top); c.scale(width/48,height/44);
    c.save();
    // Extend beneath the edge of the next cell to avoid dark hairlines at
    // fractional zoom, where Canvas antialiases both the fill and its clip.
    c.beginPath(); c.rect(-1.1,-1.1,50.2,46.2); c.clip();
    c.lineJoin='round'; c.lineCap='round';
    if (kind==='stone' || kind==='obsidian') crust(c,kind==='obsidian',s,time);
    else if (t.rock) magma(c,t,neighbors,s,time);
    else {
      const hot=kind==='lava';
      c.fillStyle=hot ? '#623834' : '#51d6da';
      c.fillRect(-2,-2,52,48);
      if (hot) magma(c,t,neighbors,s,time);
      else water(c,t,neighbors,s,time);
      shore(c,t,neighbors,hot,s);
    }
    c.restore();
    if (kind==='water' && t.x===3 && t.y===5 && t.biome.water && neighbors.n?.elev===1) spring(c,time);
    c.restore();
  }

  function fall(c,left,top,width,height,time,kind) {
    if (width<=0 || height<=0) return;
    const hot=kind==='lava', k=Math.abs(left+top*3)%11/11;
    c.save(); c.translate(left,top); c.scale(width/48,1);
    c.lineJoin='round'; c.lineCap='round';
    shard(c,'#795145',[0,0,48,0,48,height,0,height]);
    shard(c,'#533632',[2,0,14,0,11,height,6,height,9,height*.6]);
    shard(c,'#4d3431',[27,0,47,0,39,height*.55,44,height,25,height]);
    ledge(c,7,0,.7+.3*k,hot,.3);
    ledge(c,40,1,1-.28*k,hot,k);
    shard(c,hot ? '#d34c20' : '#157998',[11,0,36,0,38,height,8,height]);
    shard(c,hot ? '#ff8b3c' : '#319dc0',[13,0,34,0,33,height,13,height]);
    shard(c,hot ? '#ffb657' : '#4bd8e6',[14,0,24,0,25,height*.6,22,height,13,height]);
    for (const x of [13,20,29,33]) {
      const y=(time*(hot ? 13 : 33)+x*7)%(height+12)-10;
      if (y<height && y>-9) line(c,hot ? '#fff29f' : '#adffff',1.3,[x,Math.max(0,y),x+1,Math.min(height,y+9)]);
    }
    if (!hot) spume(c,.5,time);
    c.restore();
  }

  // The atlas and inventory use the same ironwork at different sizes.
  function parts(kind) {
    const hot=kind==='lava', full=hot || kind==='water';
    const liquid=hot ? '#ec773b' : '#37c7d9', gleam=hot ? '#f4c96b' : '#bafff3';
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
