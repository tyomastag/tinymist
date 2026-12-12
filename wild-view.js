// Paper-light edges and a few clustered ink marks keep the slopes legible.
const TinymistWild = (() => {
  function patch(c,color,points) {
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fillStyle=color;
    c.fill();
  }

  function gleam(c,x,y,r,color) {
    patch(c,color,[x,y-r,x+.8,y-.6,x+r*.85,y,x+.8,y+.6,x,y+r,x-.8,y+.6,x-r*.85,y,x-.8,y-.6]);
  }

  // Keep the two early ores distinguishable by shape as well as value.
  function trace(c,t,id) {
    c.save();
    c.translate(24,22);
    c.rotate((t.detailSeed-.5)*.8);
    if (id==='coal') {
      patch(c,'#131517',[-12,2,-7,-4,-1,-1,-4,4]);
      patch(c,'#131517',[0,-2,4,-7,11,-4,8,-1,4,0]);
      patch(c,'#bfc4bd',[-11,1,-7,-4,-2,-2,-7,-2]);
      patch(c,'#131517',[3,5,7,3,11,6,6,8]);
    } else {
      const color=id==='raw_iron' ? '#e2c49b' : '#c5d8d9';
      for(const [x,y,w] of [[-9,1,7],[0,-3,8],[4,4,5]]) {
        patch(c,color,[x,y,x+w,y-4,x+w-2,y+1,x-2,y+4]);
        c.strokeStyle='#141617'; c.lineWidth=1.1; c.stroke();
      }
    }
    c.restore();
  }

  // Every material keeps the same square footprint and northwest bevel.
  const veins={ raw_iron:'#ddbf99', iron:'#d8c6b3', crystal:'#bcd9d6', coal:'#17191b', obsidian:'#988fa3' };
  function block(c,t,x,y,id) {
    const s=t.detailSeed, shadow='#3b312f99', glint='#fff1cf4a';
    c.save(); c.translate(x,y);
    c.lineJoin='round';
    patch(c,'#21152d26',[0,0,48,0,48,44,0,44]);
    patch(c,shadow,[0,43,33,40,36,41,46,40,47,19,44,17,47,0,48,0,48,44,0,44]);
    patch(c,glint,[0,44,0,0,48,0,41,3,28,2,23,4,19,2,3,3,2,23,4,26]);
    if (id==='bld_glass') {
      patch(c,'#97fff73d',[2,18,18,2,34,2,3,33]);
      patch(c,'#c7ffef47',[9,40,44,5,45,9,13,40]);
      patch(c,'#d7fff13d',[24,9,35,22,24,35,13,22]);
      c.lineWidth=1.5; c.strokeStyle='#284345'; c.stroke();
      gleam(c,24,22,6,'#ddfff7');
    } else if (id.startsWith('bld_')) {
      const boards=id==='bld_board', brick=id==='bld_brick', h=brick ? 11 : 44/3;
      for(let row=0; row<(brick?4:3); row++) {
        const a=row*h, k=15+(row%2)*16;
        if (row) {
          patch(c,shadow,[0,a-1,k-6,a-1,k,a-3,k+3,a,48,a-.8,48,a+1,0,a+1]);
          patch(c,glint,[0,a+1,43,a+1,k,a+2,0,a+3]);
        }
        if(boards) {
          const n=7+((s*107+row*13)%31);
          patch(c,'#391d2299',[3,a+7,n,a+4,n+6,a+6,44,a+6,n+6,a+7,n,a+6]);
          c.fillStyle=shadow; c.fillRect(row===1?41:5,a+5,2,2);
        } else {
          patch(c,shadow,[k-1,a,k+1,a,k+2,a+h-3,k,a+h,k-2,a+h]);
          patch(c,glint,[k+1,a+2,k+4,a+2,k+2,a+h]);
          if (row%2) patch(c,'#131a2a27',[1,a+1,k-1,a+1,k,a+h-1,2,a+h-2]);
        }
      }
    } else {
      if(s>.5) { c.translate(48,0); c.scale(-1,1); }
      const h=10+s*12;
      patch(c,'#20152852',[3,h+7,15,h+3,23,h+4,35,h-6,43,h-3,36,h-3,24,h+9,13,h+6]);
      patch(c,glint,[3,h+6,12,h+2,21,h+3,11,h+4]);
      if (veins[id]) {
        patch(c,veins[id],[13,h+4,22,h+4,34,h-5,29,h+2,25,h+2,21,h+7]);
        patch(c,veins[id],[26,h+10,33,h+5,38,h+6,31,h+8]);
      } else {
        patch(c,'#291c2c75',[13,h+6,18,h+11,16,h+13,22,h+16,18,h+13,20,h+10]);
      }
    }
    c.restore();
  }

  function ground(c,t,x,y) {
    if (t.detailSeed>.055) return;
    c.save();
    c.translate(x+21,y+23);
    if (t.x%2) c.scale(-1,1);
    if (t.biome.id<=13) {
      patch(c,'#1b211e',[-5,1,-9,-5,-3,-1,-2,-9,0,-1,6,-6,3,1]);
      patch(c,'#808864',[-5,0,-8,-4,-3,0,-2,-7,-1,0,4,-4,2,0]);
    } else {
      patch(c,'#1d202180',[-9,0,-5,-2,-3,0,6,-2,0,1,-5,1]);
    }
    c.restore();
  }

  function face(c,t,left,top,width,depth,noise) {
    if (depth<5) return;
    const k=10+t.detailSeed*23;
    c.save(); c.translate(left,top); c.scale(width/48,1);
    if (t.terrain) {
      const rows=Math.max(1,Math.round(depth/11)), h=depth/rows;
      for(let i=0;i<rows;i++) {
        const id=TinymistTerrain.layerAt(t,i,noise).id;
        c.fillStyle=TinymistTerrain.materials[id].side;
        c.fillRect(0,i*h,48,h);
        c.fillStyle='#11131696';
        c.fillRect(0,i*h+h-1,48,1);
      }
    } else if (t.detailSeed<.19) {
      patch(c,'#141619a6',[k,0,k+2,4,k+1,7,k+6,depth,k,7,k+1,4,k-3,0]);
    }
    c.fillStyle='#13151696'; c.fillRect(0,depth-1,48,1);
    c.restore();
  }

  // Snow thins out over the margin of each drift. Do not draw a false
  // ledge when a strip of snow meets dry ground at the same elevation.
  function driftEdge(c,t,near) {
    const seed=t.detailSeed;
    for (const [u,x,y,turn,w] of [[near.n,0,0,0,48],[near.e,48,0,1,44],
                                  [near.s,48,44,2,48],[near.w,0,44,3,44]]) {
      if (!u || u.biome.id>=29 || u.biome.water || u.terrain || u.liquid || u.slope || u.elev>t.elev) continue;
      c.save();
      c.translate(x,y);
      c.rotate(turn*Math.PI/2);
      const k=10+(seed*83+turn*11)%16,h=5+(seed*51+turn*3)%10;
      patch(c,u.biome.top,[-1,-1,w+1,-1,w+1,3,w-7,5,k+8,h,k+3,h-2,k-1,h+1,2,4,0,4]);
      patch(c,'#d7dcde48',[3,5,k,h+1,k+3,h-2,k+8,h,k+2,h+2]);
      c.restore();
    }
  }

  function rim(c,t,near) {
    const {n,s,w,e}=near;
    if (t.biome.id>=29 && !t.terrain) driftEdge(c,t,near);
    if (!t.terrain && (n?.elev<t.elev || w?.elev<t.elev)) {
      c.fillStyle='#111418a8';
      if (n?.elev<t.elev) c.fillRect(0,-.8,48,1.3);
      if (w?.elev<t.elev) c.fillRect(-.8,0,1.3,44);
    }
    // A continuous contour only where the land changes height.
    if (n?.elev>t.elev || w?.elev>t.elev) {
      c.fillStyle='#1013133d';
      if (n?.elev>t.elev) c.fillRect(0,0,48,5);
      if (w?.elev>t.elev) c.fillRect(0,0,5,44);
    }
    const east=e && e.elev<t.elev, south=s && s.elev<t.elev;
    if (!east && !south) return;
    c.fillStyle='#c9ccc239';
    if (south) c.fillRect(0,41,48,2);
    if (east) c.fillRect(45,0,2,44);
    c.fillStyle='#191b1d';
    if (south) c.fillRect(0,43,48,1.3);
    if (east) c.fillRect(47,0,1.3,44);
    if (south && t.biome.id>=3 && t.biome.id<=13 && !t.terrain && t.detailSeed<.16) {
      patch(c,'#849260',[8,44,13,39,22,40,26,38,38,44,31,44,28,47,24,44,16,44,13,50,12,44]);
      c.strokeStyle='#1b1e19'; c.lineWidth=.9; c.stroke();
    }
  }

  // A shaded relief map, clipped to known cells. Lighting from the northwest
  // makes the direction of a climb visible even within a single biome.
  function atlas(player,lookup,isLiquid,isCut) {
    const map=document.createElement('canvas');
    map.width=660; map.height=460; map.className='cave-chart';
    map.setAttribute('role','img');
    map.setAttribute('aria-label','Known terrain around you. North is up. Gold chevrons mark cave trails.');
    const c=map.getContext('2d');
    c.scale(2,2);
    c.fillStyle='#0f1419'; c.fillRect(0,0,330,230);
    const routes=[], markers=[];
    for (let dy=-11;dy<=11;dy++) for (let dx=-16;dx<=16;dx++) {
      const t=lookup(player.x+dx,player.y+dy);
      if (!t?.discovered) continue;
      const x=160+dx*10, y=110+dy*10;
      const pool=isLiquid(t);
      c.fillStyle=t.liquid?.kind==='lava' ? '#a95936' : pool ? '#3fbac4' : t.road ? '#dfbd84' : t.settlement ? '#6d5645' : t.biome.top;
      c.fillRect(x,y,10,10);
      if (t.liquid?.kind==='lava' && !t.liquid.distance) {
        patch(c,'#ffeaa1',[x+5,y+1,x+9,y+5,x+5,y+9,x+1,y+5]);
      }
      if (!pool) {
        const north=lookup(t.x,t.y-1), west=lookup(t.x-1,t.y);
        c.fillStyle='rgba(243,249,255,'+Math.min(.3,Math.max(0,t.elev-1)*.04)+')';
        c.fillRect(x,y,10,10);
        if (north?.discovered && north.elev!==t.elev) {
          c.fillStyle=north.elev>t.elev ? '#050816a1' : '#fffad880';
          c.fillRect(x,y,10,2);
        }
        if (west?.discovered && west.elev!==t.elev) {
          c.fillStyle=west.elev>t.elev ? '#050816a1' : '#fffad880';
          c.fillRect(x,y,2,10);
        }
        const kind=t.prop?.type;
        if (kind==='pine' || kind==='snowpine' || kind==='citadel' || kind==='arch' || t.settlement==='hearth') {
          markers.push([x+5,y+5,kind]);
        }
        if (t.slope?.i===1 || isCut(t)) routes.push([x,y]);
      }
    }
    c.lineJoin='round';
    for (const [x,y,kind] of markers) {
      if (kind==='pine' || kind==='snowpine') {
        patch(c,'#17242b',[x-4,y+3,x-2,y,x-3,y,x,y-5,x+4,y+3]);
        patch(c,kind==='snowpine'?'#dce4db':'#86a86a',[x-2,y,x,y-4,x+2,y]);
      } else {
        patch(c,'#252432',[x-4,y+4,x-4,y-4,x-2,y-2,x,y-5,x+2,y-2,x+4,y-4,x+4,y+4]);
        patch(c,'#cca773',[x-2,y+4,x-1,y,x+1,y,x+2,y+4]);
      }
    }
    for (const [x,y] of routes) {
      c.fillStyle='#151719'; c.fillRect(x,y,10,10);
      patch(c,'#f4c96b',[x+1,y+2,x+5,y+5,x+9,y+2,x+9,y+5,x+5,y+9,x+1,y+5]);
    }
    c.save(); c.translate(165,115);
    c.strokeStyle='#14121b'; c.lineWidth=1.5;
    for(let i=0;i<4;i++) {
      patch(c,'#ffe7a4',[-2,6,0,12,2,6]);
      c.stroke(); c.rotate(Math.PI/2);
    }
    c.fillStyle='#b8fff0';
    c.beginPath(); c.arc(0,0,5,0,Math.PI*2); c.fill(); c.stroke();
    c.restore();
    return map;
  }

  return { trace, block, ground, face, rim, atlas };
})();
