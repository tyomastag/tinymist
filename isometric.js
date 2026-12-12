// One set of world coordinates for the camera, picking, entities and terrain.
// The map's north points up and right. Only the ground art is foreshortened.
const TinymistIso = (() => {
  const w = 36, h = 19, step = 11;
  function lift(z) {
    // Compress the ends of very deep shafts and very tall towers.
    if (z < -6) return -6*step - 18*(1-Math.exp((z+6)/5));
    if (z > 9) return 9*step + 17*(1-Math.exp((9-z)/5));
    return z*step;
  }
  function project(x, y, z) {
    return { x:(x-y)*w, y:(x+y)*h-lift(z) };
  }
  function bounds(camera, halfW, halfH) {
    const a = camera.x/w, b = camera.y/h;
    const r = (halfW/w + halfH/h)/2;
    const lo = Math.floor(-r + lift(-48)/(2*h)) - 2;
    const hi = Math.ceil(r + (lift(48)+92)/(2*h)) + 2;
    const x = Math.floor((b+a)/2), y = Math.floor((b-a)/2);
    return { x0:x+lo, x1:x+hi, y0:y+lo, y1:y+hi };
  }
  function inside(dx, dy) {
    return Math.abs(dx)/w + Math.abs(dy)/h <= 1;
  }
  function plane(c,x,y) {
    c.transform(w/48,h/48,-w/44,h/44,x,y-h);
  }
  function outline(c,x,y,scale=1) {
    const a=w*scale, b=h*scale;
    c.beginPath();
    c.moveTo(x,y-b); c.lineTo(x+a,y); c.lineTo(x,y+b); c.lineTo(x-a,y); c.closePath();
  }
  // Trench controls stay level with the miner, even if the top of the
  // adjacent column projects onto another tile. Preserve the tunnel exit.
  function wallTargets(walls,hero) {
    return walls.map(({t,radius:r})=>{
      const p=project(hero.x+r*(t.x-hero.x),hero.y+r*(t.y-hero.y),hero.elev);
      return { t,...p };
    });
  }
  return { w,h,step,lift,project,bounds,inside,plane,outline,wallTargets };
})();
