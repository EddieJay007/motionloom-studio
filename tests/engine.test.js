/* Run with Node.js or JavaScriptCore jsc from the repository root. */
if(typeof require==='function') globalThis.MotionLoom=require('../engine.js');
else if(typeof MotionLoom==='undefined') load('engine.js');
const M=MotionLoom;
let passed=0;
function assert(ok,msg){if(!ok)throw new Error(msg||'Assertion failed');}
function test(name,fn){fn();passed++;if(typeof console!=='undefined')console.log('PASS '+name);else print('PASS '+name);}
function throws(fn){let fail=false;try{fn();}catch(e){fail=true;}assert(fail,'Expected rejection');}
test('template validates',()=>{const p=M.editorial();assert(p.layers.length===6);assert(M.lowerThird().background===null);});
test('midpoint interpolation',()=>assert(M.sampleTrack(0,[{t:0,v:0,ease:'linear'},{t:2,v:8,ease:'linear'}],1)===4));
test('hold edges',()=>{const t=[{t:1,v:2,ease:'hold'},{t:3,v:10,ease:'linear'}];assert(M.sampleTrack(0,t,0)===2);assert(M.sampleTrack(0,t,2.9)===2);assert(M.sampleTrack(0,t,3)===10);});
test('easing acceleration',()=>{assert(M.easing('easeIn',.5)===.25);assert(M.easing('easeOut',.5)===.75);assert(M.easing('easeInOut',.5)===.5);});
test('keyframe replace and sort',()=>{const p=M.editorial(),l=p.layers[0];M.upsert(l,'x',2,333,'linear',p.duration);M.upsert(l,'x',1,111,'linear',p.duration);M.upsert(l,'x',2,444,'hold',p.duration);assert(l.tracks.x.length===2);assert(l.tracks.x[1].v===444);M.removeKey(l,'x',1);assert(l.tracks.x.length===1);});
test('reject invalid key values',()=>{const p=M.editorial();throws(()=>M.upsert(p.layers[0],'opacity',1,2,'linear',p.duration));throws(()=>M.upsert(p.layers[0],'x',6,1,'linear',p.duration));});
test('static base fallback',()=>assert(M.sampleTrack(3,[],1)===3));
test('duplicate id rejected',()=>{const p=M.editorial();p.layers.push(M.clone(p.layers[0]));throws(()=>M.project(p));});
test('out-of-range key rejected',()=>{const p=M.editorial();p.layers[0].tracks.x=[{t:9,v:50,ease:'linear'}];throws(()=>M.project(p));});
test('duplicate keyframe rejected',()=>{const p=M.editorial();p.layers[0].tracks.x=[{t:0,v:2,ease:'linear'},{t:0,v:3,ease:'linear'}];throws(()=>M.project(p));});
test('resize scales base and tracks',()=>{const p=M.editorial(),old=p.layers[0].base.x;M.resize(p,640,360);assert(p.layers[0].base.x===old/2);assert(p.width===640);assert(M.project(p).width===640);});
test('shortening retains interpolated endpoint',()=>{const p=M.editorial(),l=p.layers[0];const end=M.pose(l,.75).scale;M.setDuration(p,.75);assert(Math.abs(M.pose(l,.75).scale-end)<1e-8);assert(M.project(p).duration===.75);});
test('reject injection as color',()=>{const p=M.editorial();p.layers[0].style.fill='url(http://example.com)';throws(()=>M.project(p));});
test('roundtrip JSON',()=>{const p=M.lowerThird();assert(JSON.stringify(M.project(JSON.parse(JSON.stringify(p))))===JSON.stringify(p));});
test('draw uses canvas operations',()=>{const calls=[];const ctx=new Proxy({}, {get:(_,k)=> (...args)=>calls.push([k,...args]),set:()=>true});const p=M.editorial();M.draw(ctx,p,2);assert(calls.some(a=>a[0]==='fillText'));assert(calls.filter(a=>a[0]==='save').length===calls.filter(a=>a[0]==='restore').length);});
if(typeof console!=='undefined')console.log(passed+' tests passed');else print(passed+' tests passed');
