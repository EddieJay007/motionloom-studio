/* MotionLoom deterministic project model and Canvas renderer. MIT. */
(function(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MotionLoom = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const PROPS = ['x','y','scale','rotation','opacity'];
  const EASINGS = ['linear','easeIn','easeOut','easeInOut','hold'];
  const BOUNDS = {x:[-8000,8000],y:[-8000,8000],scale:[0.01,12],rotation:[-3600,3600],opacity:[0,1]};
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const clone = data => JSON.parse(JSON.stringify(data));
  function num(value, min, max, name) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
      throw new Error(name + ' must be a finite number between ' + min + ' and ' + max);
    return value;
  }
  function text(value,max,name) {
    if (typeof value !== 'string' || value.length > max) throw new Error(name + ' must be text of at most ' + max + ' characters');
    return value;
  }
  function color(value,name) {
    if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(name + ' must be #RRGGBB');
    return value.toLowerCase();
  }
  function object(value,name) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(name + ' must be an object');
    return value;
  }
  function properties(layer) {
    const base = object(layer.base,'base transform');
    const out = {};
    PROPS.forEach(p => { out[p] = num(base[p], BOUNDS[p][0], BOUNDS[p][1], p); });
    return out;
  }
  function project(raw) {
    object(raw,'Project');
    if (raw.version !== 1) throw new Error('Only project version 1 is supported');
    const width = num(raw.width, 320, 3840, 'Width');
    const height = num(raw.height, 240, 2160, 'Height');
    const fps = num(raw.fps, 12, 60, 'Frame rate');
    if (![width,height,fps].every(Number.isInteger)) throw new Error('Dimensions and FPS must be integers');
    const duration = num(raw.duration,.5,30,'Duration');
    if (!Array.isArray(raw.layers) || raw.layers.length > 50) throw new Error('Expected up to 50 layers');
    const ids = new Set();
    const layers = raw.layers.map((layer,index) => {
      object(layer,'Layer');
      const id = text(layer.id,64,'Layer id');
      if (!id || ids.has(id)) throw new Error('Layer ids must be non-empty and unique');
      ids.add(id);
      if (!['rect','ellipse','text'].includes(layer.type)) throw new Error('Unknown layer type');
      const style = object(layer.style,'Layer style');
      const tracks = {};
      const source = object(layer.tracks || {},'Tracks');
      for (const key of Object.keys(source)) {
        if (!PROPS.includes(key)) throw new Error('Unknown animatable property: '+key);
        if (!Array.isArray(source[key]) || source[key].length > 200) throw new Error('Too many keyframes');
        tracks[key] = source[key].map(k => {
          object(k,'Keyframe');
          if (!EASINGS.includes(k.ease)) throw new Error('Unknown easing');
          return {t:num(k.t,0,duration,'Keyframe time'),v:num(k.v,...BOUNDS[key],key),ease:k.ease};
        }).sort((a,b)=>a.t-b.t);
        for(let i=1;i<tracks[key].length;i++) if(tracks[key][i].t===tracks[key][i-1].t) throw new Error('Duplicate keyframe times');
      }
      const font = style.font || 'sans-serif';
      if (!['sans-serif','serif','monospace'].includes(font)) throw new Error('Unsupported font family');
      return {id,name:text(layer.name,100,'Layer name'),type:layer.type,
        visible:layer.visible !== false,base:properties(layer),tracks,
        style:{fill:color(style.fill,'Fill'),width:num(style.width,1,8000,'Layer width'),
          height:num(style.height,1,8000,'Layer height'),radius:num(style.radius || 0,0,1000,'Corner radius'),
          text:text(style.text || '',500,'Text'),size:num(style.size || 48,8,1000,'Font size'),
          font, weight:style.weight===400?400:700}};
    });
    return {version:1,name:text(raw.name,100,'Project name'),width,height,fps,duration,
      background:raw.background===null?null:color(raw.background,'Background'),layers};
  }
  function easing(name,t) {
    t=clamp(t,0,1);
    if(name==='easeIn') return t*t;
    if(name==='easeOut') return 1-(1-t)*(1-t);
    if(name==='easeInOut') return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
    if(name==='hold') return t===1?1:0;
    return t;
  }
  function sampleTrack(base,track,t) {
    if(!track || !track.length) return base;
    if(t<=track[0].t) return track[0].v;
    if(t>=track[track.length-1].t) return track[track.length-1].v;
    for(let i=1;i<track.length;i++) {
      const a=track[i-1],b=track[i];
      if(t<=b.t) return a.v+(b.v-a.v)*easing(a.ease,(t-a.t)/(b.t-a.t));
    }
    return base;
  }
  function pose(layer,t) {
    const result={};
    PROPS.forEach(p=>{result[p]=sampleTrack(layer.base[p],layer.tracks[p],t);});
    return result;
  }
  function upsert(layer,prop,time,value,ease,duration) {
    if(!PROPS.includes(prop) || !EASINGS.includes(ease)) throw new Error('Invalid property or easing');
    const t=Math.round(num(time,0,duration,'Time')*1000)/1000;
    const v=num(value,...BOUNDS[prop],prop);
    const track=layer.tracks[prop] || [];
    const filtered=track.filter(k=>Math.abs(k.t-t)>.0005);
    if(filtered.length>=200) throw new Error('Maximum 200 keys per property');
    layer.tracks[prop]=filtered.concat([{t:Math.min(duration,t),v,ease}]).sort((a,b)=>a.t-b.t);
    return layer.tracks[prop];
  }
  function removeKey(layer,prop,time) {
    if(!PROPS.includes(prop)) throw new Error('Invalid property');
    layer.tracks[prop]=(layer.tracks[prop]||[]).filter(k=>Math.abs(k.t-time)>.0005);
  }
  function resize(p,width,height) {
    num(width,320,3840,'Width'); num(height,240,2160,'Height');
    if(!Number.isInteger(width)||!Number.isInteger(height)) throw new Error('Dimensions must be integers');
    const sx=width/p.width,sy=height/p.height;
    const scalar=Math.min(sx,sy);
    for(const l of p.layers) {
      for(const [prop,scale] of [['x',sx],['y',sy]]) {
        l.base[prop]=clamp(l.base[prop]*scale,...BOUNDS[prop]);
        (l.tracks[prop]||[]).forEach(k=>k.v=clamp(k.v*scale,...BOUNDS[prop]));
      }
      l.style.width=clamp(l.style.width*sx,1,8000); l.style.height=clamp(l.style.height*sy,1,8000);
      l.style.size=clamp(l.style.size*scalar,8,1000); l.style.radius=clamp(l.style.radius*scalar,0,1000);
    }
    p.width=width; p.height=height;
  }
  function setDuration(p,duration) {
    num(duration,.5,30,'Duration');
    for(const l of p.layers) for(const prop of PROPS) {
      if(!l.tracks[prop] || !l.tracks[prop].length) continue;
      const old=l.tracks[prop];
      if(old.some(k=>k.t>duration)) {
        const val=sampleTrack(l.base[prop],old,duration);
        const kept=old.filter(k=>k.t<duration);
        l.tracks[prop]=kept.concat([{t:duration,v:val,ease:'linear'}]);
      }
    }
    p.duration=duration;
  }
  function rounded(ctx,x,y,w,h,r) {
    r=clamp(r,0,Math.min(w,h)/2);
    ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);
    ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);
    ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
  }
  function draw(ctx,p,t) {
    const time=clamp(t,0,p.duration);
    ctx.clearRect(0,0,p.width,p.height);
    if(p.background!==null){ctx.fillStyle=p.background;ctx.fillRect(0,0,p.width,p.height);}
    for(const layer of p.layers) {
      if(!layer.visible) continue;
      const v=pose(layer,time),s=layer.style;
      if(v.opacity<=0) continue;
      ctx.save();ctx.translate(v.x,v.y);ctx.rotate(v.rotation*Math.PI/180);ctx.scale(v.scale,v.scale);
      ctx.globalAlpha=v.opacity;ctx.fillStyle=s.fill;
      if(layer.type==='rect'){rounded(ctx,-s.width/2,-s.height/2,s.width,s.height,s.radius);ctx.fill();}
      else if(layer.type==='ellipse'){ctx.beginPath();ctx.ellipse(0,0,s.width/2,s.height/2,0,0,2*Math.PI);ctx.fill();}
      else {
        ctx.font=s.weight+' '+s.size+'px '+s.font;ctx.textAlign='center';ctx.textBaseline='middle';
        const lines=s.text.split('\n');const lineHeight=s.size*1.18;
        lines.forEach((line,i)=>ctx.fillText(line,0,(i-(lines.length-1)/2)*lineHeight,s.width));
      }
      ctx.restore();
    }
  }
  const key=(t,v,ease='easeOut')=>({t,v,ease});
  function layer(id,type,name,base,style,tracks={}) {
    return {id,type,name,visible:true,base:{x:640,y:360,scale:1,rotation:0,opacity:1,...base},
      style:{fill:'#ffffff',width:600,height:100,radius:0,text:'',size:48,font:'sans-serif',weight:700,...style},tracks};
  }
  function editorial() {
    return project({version:1,name:'Editorial opener',width:1280,height:720,fps:30,duration:5,
      background:'#101b22',layers:[
        layer('disc','ellipse','Amber disc',{x:1010,y:210,scale:1},{fill:'#dba15d',width:520,height:520},
          {scale:[key(0,.65),key(1.3,1.05,'easeInOut'),key(5,1.16)],opacity:[key(0,0),key(.8,1)]}),
        layer('panel','rect','Deep teal panel',{x:280,y:520},{fill:'#224b4d',width:1000,height:500,radius:40},
          {x:[key(0,-500),key(1,280)]}),
        layer('line','rect','Accent rule',{x:170,y:230},{fill:'#f3c78d',width:220,height:7},
          {scale:[key(.25,.02),key(1.1,1)]}),
        layer('kicker','text','Small title',{x:210,y:190},{text:'FIELD NOTES / 01',size:26,fill:'#f3c78d',width:440},
          {opacity:[key(.2,0),key(.95,1)]}),
        layer('headline','text','Main title',{x:475,y:363},{text:'Make every\nframe matter.',size:94,font:'serif',fill:'#f6f2e7',width:850},
          {y:[key(.3,420),key(1.25,363)],opacity:[key(.3,0),key(1.25,1)]}),
        layer('sub','text','Subtitle',{x:400,y:588},{text:'A MOTIONLOOM ORIGINAL TEMPLATE',size:21,fill:'#cbdad6',width:650},
          {opacity:[key(1.1,0),key(1.8,1),key(4.3,1,'easeIn'),key(5,0)]})
      ]});
  }
  function lowerThird() {
    return project({version:1,name:'Interview lower third',width:1280,height:720,fps:30,duration:6,
      background:null,layers:[
        layer('band','rect','Name panel',{x:370,y:560},{fill:'#18242c',width:600,height:132,radius:12},
          {x:[key(0,-340),key(.8,370),key(5,370,'easeIn'),key(6,-340)]}),
        layer('stripe','rect','Highlight',{x:79,y:560},{fill:'#ecc46e',width:10,height:132,radius:3},
          {opacity:[key(.3,0),key(.85,1),key(5,1),key(5.6,0)]}),
        layer('name','text','Name',{x:367,y:540},{text:'YOUR NAME',size:42,width:550,fill:'#ffffff'},
          {opacity:[key(.45,0),key(1,1),key(5,1),key(5.6,0)]}),
        layer('role','text','Role',{x:367,y:583},{text:'DIRECTOR / CREATOR',size:22,width:550,fill:'#ecc46e',weight:400},
          {opacity:[key(.6,0),key(1.15,1),key(5,1),key(5.6,0)]})
      ]});
  }
  function newLayer(type,id,p) {
    return layer(id,type,type==='text'?'Text layer':type==='rect'?'Rectangle':'Ellipse',
      {x:p.width/2,y:p.height/2},{text:type==='text'?'Your text':'',fill:'#efc477',width:Math.min(500,p.width/2),height:100,size:54,radius:12});
  }
  return {PROPS,EASINGS,BOUNDS,clone,clamp,project,easing,sampleTrack,pose,upsert,removeKey,resize,setDuration,draw,editorial,lowerThird,newLayer};
});
