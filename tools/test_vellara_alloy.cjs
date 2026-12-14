// Verify Old Town turned metal, without a browser or GPU.
// node tools/test_vellara_alloy.cjs
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const game=read('game.js');
const js=read('environment/vellara-alloy.js')+'\n'+read('environment/vellara-furnishings.js');
const MAT={metal:{envMap:new THREE.Texture()}},BK={},SHARED_MATS=new Set(),SHARED_TEX=new Set();
const api=vm.runInNewContext([
  game.split('\n').find(s=>s.startsWith('function rng32(')),
  game.slice(game.indexOf('const std = (o,'),game.indexOf('const MAT = {')),
  'const WEATHER=0,WET_MATS=new Set(); class Batch{}',
  'function wetInject(){} function atmosphereSurface(sh){sh.atmosphere=true}',
  js, '({paint:vellaraAlloyPixels,profile:vellaraAlloyProfile,install:vellaraAlloy})'
].join('\n'),{THREE,MAT,BK,SHARED_MATS,SHARED_TEX,canvasTex(w,h,draw){
  const canvas={width:w,height:h};
  draw({createImageData(){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(im){canvas.data=im.data}},w,h);
  const t=new THREE.CanvasTexture(canvas);
  t.colorSpace=THREE.SRGBColorSpace;
  return t;
}});
for(const key of ['vellaraClockwork','vellaraBrass','vellaraClockwork']){
  assert.equal(api.install(key),key);
  assert.ok(BK[key]);
}
assert.equal(SHARED_TEX.size,2);
assert.equal(SHARED_MATS.size,2);
const material=MAT.vellaraClockwork;
assert.equal(material.map,MAT.vellaraBrass.map);
assert.equal(material.normalMap,MAT.vellaraBrass.normalMap);
assert.equal(material.envMap,MAT.metal.envMap);
const sh={fragmentShader:THREE.ShaderLib.standard.fragmentShader};
material.onBeforeCompile(sh);
assert.ok(sh.atmosphere && sh.fragmentShader.includes('roughnessFactor*=metalRelief.z'));
assert.ok(sh.fragmentShader.includes('metalnessFactor*=mix('));
assert.ok(material.customProgramCacheKey().includes('vellara-alloy-profile'));

const {map,normalMap}=material;
for(const texture of [map,normalMap]){
  assert.equal(texture.image.width,512);
  assert.equal(texture.image.height,512);
}
assert.equal(map.colorSpace,THREE.SRGBColorSpace);
assert.equal(normalMap.colorSpace,THREE.NoColorSpace);
assert.equal(normalMap.wrapS,THREE.RepeatWrapping);
assert.equal(normalMap.wrapT,THREE.RepeatWrapping);
assert.equal(normalMap.generateMipmaps,true);
assert.equal(normalMap.minFilter,THREE.LinearMipmapLinearFilter);
const a=map.image.data,p=normalMap.image.data;
assert.equal(a.length,512*512*4);
assert.deepEqual(a,Uint8ClampedArray.from(api.paint()));
assert.deepEqual(Uint8Array.from(p),Uint8Array.from(api.profile(a)));
for(let i=0;i<512;i++)for(let c=0;c<3;c++){
  assert.equal(a[i*4+c],a[(511*512+i)*4+c],'top and bottom seam');
  assert.equal(a[i*512*4+c],a[(i*512+511)*4+c],'left and right seam');
}
let scratches=0, patina=0, polished=0, relief=0;
for(let i=0;i<a.length;i+=4) {
  if(a[i]<135) scratches++;
  if(a[i+2]-a[i]>46) patina++;
  if(p[i+2]<124) polished++;
  if(p[i+2]>165) relief++;
  assert.equal(a[i+3],255);
}
assert.ok(scratches>500 && patina>5000 && polished>1000 && relief>100,'insufficient alloy variation');
const h=(x,y)=>{
  const i=4*((x&511)+(y&511)*512);
  return (.22*a[i]+.67*a[i+1]+.11*a[i+2])/255;
};
for (const x of [0,91,255,511]) for (const y of [0,84,272,511]){
  const i=4*((511-y)*512+x);
  const dx=h(x-1,y)-h(x+1,y),dy=h(x,y+1)-h(x,y-1);
  assert.ok(Math.abs(p[i]-128-dx*.46*176)<1);
  assert.ok(Math.abs(p[i+1]-128-dy*.46*176)<1);
  assert.ok(Math.abs(p[i+2]-(210-h(x,y)*100+Math.abs(dx*83)))<1);
  assert.ok(Math.abs(p[i+3]-h(x,y)*255)<1);
}
console.log('Old Town brass passed 512² albedo, wrapped profiles, sharing and shader checks.');
