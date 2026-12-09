/* Frame metadata and calibrated head/body sizes come from the original RGBA sheets. */
const AtlasFieldCreatures = (() => {
  const images = new Map(), profiles = new Map();
  const fit = (w,y)=>Math.min(73/w,64/Math.max(1,y));
  function profile(kind) {
    if(profiles.has(kind)) return profiles.get(kind);
    const d=FieldCreatureFrames[kind];
    const poses=[d.portraitIdle,...d.attack,...d.feint,...d.hit,...d.defend,...d.alert];
    const size=Math.min(27,...poses.map(key=>{
      const [,,w,, ,y,landmark]=d.frames[key];
      return landmark*fit(w,y);
    }));
    profiles.set(kind,size);
    return size;
  }
  function placement(frame,scale) {
    const [,,w,,x]=frame;
    return Math.max(-37+x*scale,Math.min(37-(w-x)*scale,0));
  }
  function pick(kind,state,direction,progress,portrait=false) {
    const set=FieldCreatureFrames[kind];
    const d=(Math.trunc(direction)%8+8)%8;
    const p=Math.min(1,Math.max(0,Number(progress)||0));
    const moving=state==='crawl';
    const seq=moving ? ([1,2,6,7].includes(d)?set.walk:null) : state==='idle'?null:set[state];
    const key=seq?.length ? seq[Math.min(seq.length-1,Math.floor(p*seq.length))] : portrait ? set.portraitIdle : set.idle[d];
    const mirror=(!!seq||portrait) && d>=5;
    const [,,w,, ,y,landmark]=set.frames[key];
    const size=profile(kind);
    const scale=portrait && !moving && state!=='death' ? size/landmark : Math.min(size/landmark,fit(w,y));
    return {key,mirror,scale,verticalTravel:moving&&!seq?1.6*Math.abs(Math.sin(p*Math.PI*2)):0};
  }
  function draw(c,kind,{state='idle',direction=0,progress=0,portrait=false,reduced=false,time=0}={}) {
    let image=images.get(kind);
    if(!image){ image=new Image();image.src='assets/field-'+kind+'.webp?v=1';images.set(kind,image); }
    if(!image.complete||!image.naturalWidth)return;
    const pose=pick(kind,state,direction,progress,portrait);
    const raw=FieldCreatureFrames[kind].frames[pose.key];
    const [sx,sy,sw,sh,ax,ay]=raw, s=pose.scale, side=pose.mirror?-1:1;
    c.save();c.globalAlpha*=.25;c.fillStyle='#171416';c.beginPath();
    c.ellipse(32,60,state==='death'&&progress>.6?17:11,2,0,0,Math.PI*2);c.fill();c.restore();
    const hover=kind==='fly' && state!=='death' ? 3.2+(!reduced&&!portrait ? 1.15*Math.sin(time*8) : 0) : 0;
    c.save();c.translate(32+side*placement(raw,s),60-hover-(reduced?0:pose.verticalTravel));
    if(pose.mirror)c.scale(-1,1);
    c.drawImage(image,sx,sy,sw,sh,-ax*s,-ay*s,sw*s,sh*s);
    c.restore();
  }
  return {draw,pick,placement};
})();
