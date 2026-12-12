// The landscape stays in its own backing store. Reuse it while only the
// characters move. Ripples and lamp light still advance at rest.
const TinymistScene = (() => {
  function create(land, actors) {
    const back=land.getContext('2d',{alpha:false});
    const front=actors.getContext('2d');
    let previous=null;

    function frame(view, now) {
      const {width,height,x,y,zoom,level}=view;
      const dpr=Math.min(view.dpr,2);
      const w=Math.floor(width*dpr), h=Math.floor(height*dpr);
      const resize=actors.width!==w || actors.height!==h;
      if (resize) {
        land.width=actors.width=w;
        land.height=actors.height=h;
      }
      // Subpixel camera easing never settles to exactly zero. Use the same
      // transform for both layers, and replace it before they diverge by 1/4 px.
      const last=previous;
      const repaint=resize || !last || now-last.time>=100 ||
        Math.abs(x-last.x)*zoom*dpr>.25 || Math.abs(y-last.y)*zoom*dpr>.25 ||
        Math.abs(zoom-last.zoom)*Math.max(w,h)>.25 || Math.abs(level-last.level)>.001 ||
        view.tile!==last.tile || view.mode!==last.mode || view.selection!==last.selection ||
        view.path!==last.path || view.steps!==last.steps ||
        view.grid!==last.grid || view.roof!==last.roof || view.dpr!==last.dpr;
      if (repaint) previous={...view,time:now};
      const scale=dpr*previous.zoom;
      const a=width*dpr/2-previous.x*scale, b=height*dpr/2-previous.y*scale;
      front.setTransform(1,0,0,1,0,0);
      front.clearRect(0,0,w,h);
      front.setTransform(scale,0,0,scale,a,b);
      if (repaint) {
        back.setTransform(1,0,0,1,0,0);
        back.fillStyle=view.tile.caveDepth ? '#161819' : '#101214';
        back.fillRect(0,0,w,h);
        back.setTransform(scale,0,0,scale,a,b);
      }
      return repaint;
    }
    function invalidate() { previous=null; }
    return {back,front,frame,invalidate};
  }
  return {create};
})();
