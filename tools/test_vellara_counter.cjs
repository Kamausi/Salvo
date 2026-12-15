// Check the actual Old Town shop/bedside paint callbacks without a browser.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const rng=read('game').split('\n').find(line=>line.startsWith('function rng32('));
const maps={},done=new Error('assembled');
function register(key,w,h,draw){
  assert.ok(!maps[key],key+' painted twice');
  maps[key]={w,h,draw};
  if(key==='vellaraAlarm'||key==='vellaraEwer')throw done;
}
// Stop at map creation. Geometry and prop placement are checked separately.
const api=new Function('THREE','register',[
  rng,...['counter','vellara-bedside','props'].map(n=>read('environment/'+n)),
  `const BK={},MAT={};
   function shopFinish(){} function vellaraBottleMaterial(){} function fbox(){} function fput(){}
   function freightMaterial(key,w,h,draw){BK[key]=MAT[key]={};register(key,w,h,draw);}
   function canvasTex(w,h,draw){register('vellaraEwer',w,h,draw);}
   return {counter:vellaraCounterMaterials,bedside:vellaraBedside,ewer:vellaraEwer};`
].join('\n'))(THREE,register);
api.counter();
assert.throws(()=>api.bedside({},0,0,1),e=>e===done);
assert.throws(()=>api.ewer({},0,0,0),e=>e===done);
for(const [name,width] of Object.entries({
  ewerBrass:1536,ewerMarble:2048,ewerDial:512,vellaraEwer:1024,vellaraAlarm:512
}))assert.deepEqual([maps[name].w,maps[name].h],[width,512],name);

function paint({w,h,draw}){
  const pixels=new Uint8ClampedArray(w*h*4);
  const trace={ticks:[],labels:[],petals:0,handle:false};
  const gradient=()=>({addColorStop(){}});
  draw({
    createLinearGradient:gradient,createRadialGradient:gradient,
    createImageData(){return {data:pixels};},
    // Stand in for painted clay to isolate the glaze grain from Canvas rasterization.
    getImageData(){pixels.fill(128);return {data:pixels,width:w,height:h};},
    putImageData(image){trace.pixels=image.data;},
    fillRect(x,y,width,height){
      if(y===-234||y===-228)trace.ticks.push(height);
      if(x===.806*w&&width===.194*w&&height===h&&this.fillStyle==='#164d72')trace.handle=true;
    },
    fillText(label){trace.labels.push(String(label));},
    ellipse(){trace.petals++;},scale(){},translate(){},rotate(){},save(){},restore(){},
    arc(){},beginPath(){},rect(){},fill(){},stroke(){},clip(){},moveTo(){},lineTo(){},quadraticCurveTo(){}
  },w,h);
  return trace;
}
const clock=paint(maps.vellaraAlarm),dial=paint(maps.ewerDial);
assert.equal(clock.ticks.length,60);
assert.deepEqual(clock.labels,'12 1 2 3 4 5 6 7 8 9 10 11 VELLARA'.split(' '));
assert.equal(dial.ticks.filter(t=>t===11).length,40);
assert.ok(dial.labels.includes('10 kg'));
for(const key of ['ewerBrass','ewerMarble','vellaraEwer']){
  const map=maps[key],first=paint(map),p=first.pixels;
  assert.deepEqual(p,paint(map).pixels,key+' must be seeded');
  let across=0,down=0;
  for(let y=0;y<map.h;y+=2)for(let x=0;x<map.w;x+=2){
    const i=4*(y*map.w+x);
    if(p[i]!==p[i+4])across++;
    if(p[i]!==p[i+4*map.w])down++;
  }
  const blocks=map.w*map.h/4;
  assert.ok(Math.min(across,down)>.8*blocks,key+' must have native fine grain on both axes');
  if(key==='vellaraEwer'){
    assert.equal(first.petals,60);
    assert.ok(first.handle,'preserve the cobalt UV strip for the handle');
    for(let y=0;y<map.h;y++){
      const k=4*y*map.w;
      assert.deepEqual(p.subarray(k,k+96),p.subarray(k+3200,k+3296),'wheel and its two gutters must repeat');
    }
  }
}
console.log('Old Town counter, balance dial, alarm clock and painted ewer passed native grain and UV detail checks');
