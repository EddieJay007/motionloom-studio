(function(){
  'use strict';
  const M=window.MotionLoom,$=id=>document.getElementById(id);
  let p=M.editorial(),selected='headline',prop='y',time=1.25,playing=false,loop=true,busy=false,startClock=0,raf=0,counter=0;
  const canvas=$('canvas'),ctx=canvas.getContext('2d');
  const status=(text,error=false)=>{$('status').textContent=text;$('status').classList.toggle('error',error);};
  const chosen=()=>p.layers.find(l=>l.id===selected);
  const precision=n=>Math.round(n*1000)/1000;
  const format=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');
  const safe=fn=>{try{fn();}catch(e){status(e.message,true);}};
  function button(text,handler,cls){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=handler;if(cls)b.className=cls;return b;}
  function draw(){if(canvas.width!==p.width)canvas.width=p.width;if(canvas.height!==p.height)canvas.height=p.height;M.draw(ctx,p,time);}
  function position(){
    $('timecode').textContent=format(time);$('scrub').value=String(time);
    document.querySelectorAll('.playhead').forEach(e=>e.style.left=(time/p.duration*100)+'%');
    draw();
  }
  function updateKeyValue(){
    const l=chosen(); if(!l)return;
    const v=M.pose(l,time)[prop];
    $('keyValue').value=precision(v); const bounds=M.BOUNDS[prop];$('keyValue').min=bounds[0];$('keyValue').max=bounds[1];
    const exact=(l.tracks[prop]||[]).find(k=>Math.abs(k.t-time)<.0005);
    if(exact)$('ease').value=exact.ease;
  }
  function seek(t){time=M.clamp(Number(t),0,p.duration);if(playing)startClock=performance.now()-time*1000;position();updateKeyValue();}
  function stop(){playing=false;cancelAnimationFrame(raf);$('play').textContent='▶';$('play').setAttribute('aria-label','Play');}
  function tick(now){
    if(!playing)return;let t=(now-startClock)/1000;
    if(t>=p.duration){if(loop){t=t%p.duration;startClock=now-t*1000;}else{time=p.duration;stop();position();updateKeyValue();return;}}
    time=t;position();updateKeyValue();raf=requestAnimationFrame(tick);
  }
  function toggle(){if(busy)return;if(playing){stop();return;}if(time>=p.duration)time=0;playing=true;startClock=performance.now()-time*1000;$('play').textContent='❚❚';$('play').setAttribute('aria-label','Pause');raf=requestAnimationFrame(tick);}
  function select(id){selected=id;renderUI();}
  function selectProp(value){prop=value;renderInspector();renderTracks();}
  function renderLayers(){
    const list=$('layerList');list.replaceChildren();$('layerCount').textContent=p.layers.length;
    if(!p.layers.length){const node=document.createElement('div');node.className='empty';node.textContent='Add a layer to start.';list.append(node);}
    [...p.layers].reverse().forEach(l=>{
      const row=document.createElement('div');row.className='layer-row'+(l.id===selected?' selected':'');row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-label','Select '+l.name);row.onclick=()=>select(l.id);row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(l.id);}};
      const type=document.createElement('span');type.className='layer-type';type.textContent=l.type==='text'?'T':l.type==='rect'?'■':'●';
      const name=document.createElement('b');name.textContent=l.name;
      const eye=button(l.visible?'◉':'○',e=>{e.stopPropagation();l.visible=!l.visible;renderUI();},'eye');eye.setAttribute('aria-label',l.visible?'Hide '+l.name:'Show '+l.name);
      row.append(type,name,eye);list.append(row);
    });
    const idx=p.layers.findIndex(l=>l.id===selected);
    $('layerUp').disabled=idx<0||idx===p.layers.length-1;$('layerDown').disabled=idx<=0;
    $('deleteLayer').disabled=idx<0;$('duplicateLayer').disabled=idx<0||p.layers.length>=50;
  }
  function renderInspector(){
    $('projectName').value=p.name;const size=p.width+'x'+p.height;
    $('size').value=[...$('size').options].some(o=>o.value===size)?size:'custom';
    $('duration').value=p.duration;$('fps').value=p.fps;$('background').value=p.background||'#101b22';$('transparent').checked=p.background===null;$('background').disabled=p.background===null;
    $('projectMeta').textContent=p.width+' × '+p.height+' · '+p.fps+' FPS';
    $('resolution').textContent=p.width+' × '+p.height;
    $('scrub').max=p.duration;$('timelineMeta').textContent=p.duration+' s · '+p.layers.length+' layers';
    const l=chosen();$('layerInspector').hidden=!l;$('animationInspector').hidden=!l;
    if(!l)return;
    $('layerName').value=l.name;$('fill').value=l.style.fill;$('layerWidth').value=precision(l.style.width);$('layerHeight').value=precision(l.style.height);$('radius').value=l.style.radius;
    $('textFields').hidden=l.type!=='text';$('textContent').value=l.style.text;$('fontSize').value=precision(l.style.size);$('font').value=l.style.font;$('fontWeight').value=l.style.weight;
    $('property').value=prop;updateKeyValue();
    const keyList=$('keyList');keyList.replaceChildren();
    for(const k of l.tracks[prop]||[]){
      const line=document.createElement('div');line.className='key-entry';
      line.append(button(format(k.t)+' · '+precision(k.v)+' · '+k.ease,()=>{stop();seek(k.t);$('ease').value=k.ease;}),button('×',()=>{M.removeKey(l,prop,k.t);renderUI();},'danger'));
      keyList.append(line);
    }
    if(!keyList.children.length){const empty=document.createElement('span');empty.className='empty';empty.textContent='No keyframes on this property.';keyList.append(empty);}
  }
  function addHead(parent){const h=document.createElement('span');h.className='playhead';parent.append(h);}
  function barSeek(e,bar){const rect=bar.getBoundingClientRect();stop();seek((e.clientX-rect.left)/rect.width*p.duration);}
  function renderTracks(){
    const ruler=$('ruler');ruler.replaceChildren();
    const rulerLabel=document.createElement('div');rulerLabel.className='track-label';rulerLabel.textContent='TIME / SEC';
    const rb=document.createElement('div');rb.className='ruler-bar';rb.onclick=e=>barSeek(e,rb);const ticks=5;
    for(let i=0;i<=ticks;i++){const t=document.createElement('span');t.className='tick';t.style.left=i/ticks*100+'%';t.textContent=precision(i/ticks*p.duration)+'s';rb.append(t);}addHead(rb);ruler.append(rulerLabel,rb);
    const tracks=$('tracks');tracks.replaceChildren();
    for(const l of [...p.layers].reverse()){
      const row=document.createElement('div');row.className='track'+(l.id===selected?' selected':'');
      const label=document.createElement('div');label.className='track-label';label.textContent=l.name;label.onclick=()=>select(l.id);
      const bar=document.createElement('div');bar.className='track-bar';bar.onclick=e=>{selected=l.id;barSeek(e,bar);renderUI();};
      const visibleProps=l.id===selected?[prop]:M.PROPS;
      for(const keyProp of visibleProps)for(const k of l.tracks[keyProp]||[]){
        const marker=button('',e=>{e.stopPropagation();stop();selected=l.id;prop=keyProp;time=k.t;renderUI();$('ease').value=k.ease;},'diamond'+(l.id===selected?' active':''));
        marker.style.left=(k.t/p.duration*100)+'%';marker.title=keyProp+' '+k.t+'s · '+k.v;marker.setAttribute('aria-label',marker.title);bar.append(marker);
      }
      addHead(bar);row.append(label,bar);tracks.append(row);
    }
  }
  function renderUI(){renderLayers();renderInspector();renderTracks();position();}
  function validateMutation(fn){const backup=M.clone(p);try{fn();p=M.project(p);renderUI();status('Project updated.');}catch(e){p=backup;renderUI();status(e.message,true);}}
  function addLayer(type){if(p.layers.length>=50){status('Maximum 50 layers.',true);return;}const id='layer-'+Date.now()+'-'+(++counter);p.layers.push(M.newLayer(type,id,p));selected=id;renderUI();status('Layer added.');}
  function moveLayer(direction){const i=p.layers.findIndex(l=>l.id===selected),j=i+direction;if(i<0||j<0||j>=p.layers.length)return;[p.layers[i],p.layers[j]]=[p.layers[j],p.layers[i]];renderUI();}
  function loadTemplate(name){stop();p=name==='lower'?M.lowerThird():M.editorial();selected=p.layers[p.layers.length-1].id;prop='opacity';time=1.25;renderUI();status('Template loaded.');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  function filename(){return (p.name.trim().replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'motionloom').toLowerCase();}
  function exportVideo(){
    if(busy)return;
    if(!window.MediaRecorder||!canvas.captureStream){status('Video export is unavailable in this browser. Use PNG frames or a supported Chromium browser.',true);return;}
    const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'].find(v=>MediaRecorder.isTypeSupported(v));
    if(!mime){status('No supported video recording format found.',true);return;}
    stop();const previous=time;busy=true;$('busy').hidden=false;$('exportProgress').value=0;
    let stream,recorder,animation=0,failed=false,completed=false;
    const finish=()=>{if(completed)return;completed=true;cancelAnimationFrame(animation);if(stream)stream.getTracks().forEach(t=>t.stop());busy=false;$('busy').hidden=true;time=previous;renderUI();};
    try{
      // Encoded video uses a solid black base when the composition is transparent.
      const out=document.createElement('canvas');out.width=p.width;out.height=p.height;const output=out.getContext('2d');
      function frame(t){M.draw(ctx,p,t);output.fillStyle='#000000';output.fillRect(0,0,p.width,p.height);output.drawImage(canvas,0,0);}
      frame(0);stream=out.captureStream(p.fps);recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000});const parts=[];
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      recorder.onerror=()=>{failed=true;finish();status('Video recorder reported an error.',true);};
      recorder.onstop=()=>{if(!failed){const blob=new Blob(parts,{type:recorder.mimeType||mime});if(blob.size){download(blob,filename()+(mime.includes('mp4')?'.mp4':'.webm'));status('Video exported.');}else status('Video recorder returned an empty file.',true);}finish();};
      recorder.start();const start=performance.now();
      function step(now){if(failed||completed)return;const t=Math.min(p.duration,(now-start)/1000);frame(t);$('exportProgress').value=t/p.duration;$('progressText').textContent=t.toFixed(1)+' / '+p.duration+' seconds';if(t>=p.duration){if(recorder.state!=='inactive')recorder.stop();}else animation=requestAnimationFrame(step);}
      animation=requestAnimationFrame(step);
    }catch(e){failed=true;if(recorder&&recorder.state!=='inactive')recorder.stop();finish();status(e.message,true);}
  }
  document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>addLayer(b.dataset.add));
  document.querySelectorAll('[data-template]').forEach(b=>b.onclick=()=>{if(confirm('Replace the current composition with this template? Save JSON first if needed.'))loadTemplate(b.dataset.template);});
  $('layerUp').onclick=()=>moveLayer(1);$('layerDown').onclick=()=>moveLayer(-1);
  $('deleteLayer').onclick=()=>{p.layers=p.layers.filter(l=>l.id!==selected);selected=p.layers.length?p.layers[p.layers.length-1].id:null;renderUI();status('Layer removed.');};
  $('duplicateLayer').onclick=()=>{const l=chosen();if(!l||p.layers.length>=50)return;const copy=M.clone(l);copy.id='layer-'+Date.now()+'-'+(++counter);copy.name=(copy.name+' copy').slice(0,100);p.layers.push(copy);selected=copy.id;renderUI();};
  $('projectName').onchange=()=>validateMutation(()=>p.name=$('projectName').value);
  $('size').onchange=()=>{if($('size').value==='custom')return;const [w,h]=$('size').value.split('x').map(Number);validateMutation(()=>M.resize(p,w,h));};
  $('duration').onchange=()=>validateMutation(()=>{M.setDuration(p,Number($('duration').value));time=Math.min(time,p.duration);});
  $('fps').onchange=()=>validateMutation(()=>p.fps=Number($('fps').value));
  $('transparent').onchange=()=>validateMutation(()=>p.background=$('transparent').checked?null:$('background').value);
  $('background').onchange=()=>validateMutation(()=>p.background=$('background').value);
  $('layerName').onchange=()=>validateMutation(()=>chosen().name=$('layerName').value);
  const styleFields={fill:['fill',false],layerWidth:['width',true],layerHeight:['height',true],radius:['radius',true],textContent:['text',false],fontSize:['size',true],font:['font',false],fontWeight:['weight',true]};
  Object.entries(styleFields).forEach(([id,[field,isNumber]])=>{$(id).onchange=()=>validateMutation(()=>chosen().style[field]=isNumber?Number($(id).value):$(id).value);});
  $('property').onchange=()=>selectProp($('property').value);
  $('setKey').onclick=()=>{stop();safe(()=>{M.upsert(chosen(),prop,time,Number($('keyValue').value),$('ease').value,p.duration);renderUI();status('Keyframe saved at '+format(time)+'.');});};
  $('setBase').onclick=()=>{stop();validateMutation(()=>chosen().base[prop]=Number($('keyValue').value));if((chosen().tracks[prop]||[]).length)status('Base updated; keyframes override base.');};
  $('clearTrack').onclick=()=>{const l=chosen();l.base[prop]=M.pose(l,time)[prop];l.tracks[prop]=[];renderUI();status('Track cleared; current value retained.');};
  $('scrub').oninput=()=>{stop();seek($('scrub').value);};$('play').onclick=toggle;$('toStart').onclick=()=>{stop();seek(0);};$('toEnd').onclick=()=>{stop();seek(p.duration);};
  $('loop').onclick=()=>{loop=!loop;$('loop').setAttribute('aria-pressed',String(loop));};
  $('saveProject').onclick=()=>{download(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),filename()+'.json');status('Project JSON exported.');};
  $('importProject').onclick=()=>$('fileInput').click();
  $('fileInput').onchange=async()=>{const file=$('fileInput').files[0];$('fileInput').value='';if(!file)return;try{if(file.size>2_000_000)throw new Error('Project file exceeds 2 MB');const next=M.project(JSON.parse(await file.text()));stop();p=next;time=0;selected=p.layers.at(-1)?.id||null;prop='x';renderUI();status('Project loaded.');}catch(e){status('Cannot import: '+e.message,true);}};
  $('exportPNG').onclick=()=>{stop();draw();canvas.toBlob(blob=>{if(blob){download(blob,filename()+'-'+time.toFixed(2)+'s.png');status('PNG frame exported.');}else status('Frame export failed.',true);},'image/png');};
  $('exportVideo').onclick=exportVideo;
  window.addEventListener('keydown',e=>{if(e.code==='Space'&&!['INPUT','TEXTAREA','SELECT','BUTTON'].includes(e.target.tagName)&&!busy){e.preventDefault();toggle();}});
  renderUI();
})();
