// Offline tests for Pier 07 profile packing, loading order and map reuse.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=key=>fs.readFileSync(__dirname+'/../src/environment/'+key+'.js','utf8');
const rng32=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/game.js','utf8')
  .match(/^function rng32\(seed\).*$/m)[0]+'\nrng32');
const queues=[],rects=[],SHARED_TEX=new Set(),SHARED_MATS=new Set();
const tex=()=>new THREE.Texture();
const FOLIAGE_DEPTH=new THREE.MeshDepthMaterial({map:tex()});
const std=opts=>new THREE.MeshStandardMaterial({vertexColors:true,...opts});
const finish=()=>std({map:tex(),normalMap:tex()});
const MAT={valeStone:finish(),valeLime:finish(),valeTimber:std({map:tex()}),
  rivieraPlaster:finish(),rivieraCobble:finish(),
  vellaraWeave:std({map:tex()}),
  wood:std({map:tex(),normalMap:tex(),roughnessMap:tex()}),
  foliage:std({map:FOLIAGE_DEPTH.map})};
const original={stone:MAT.valeStone.map,wood:MAT.wood.map,normal:MAT.wood.normalMap,rough:MAT.wood.roughnessMap,leaf:MAT.foliage.map};
const BK={},cuts=[],scans=[];
MAT.valeLime.userData.coating=MAT.rivieraPlaster.map;
MAT.valeLime.userData.coatRelief=MAT.rivieraPlaster.normalMap;
const bindings=()=>[MAT.valeLime,MAT.rivieraCobble,MAT.rivieraPlaster,MAT.valeTimber].flatMap(m=>[m.map,m.normalMap]).filter(Boolean);
const compact=bindings();
function canvasTex(w,h,draw){
  cuts.push([w,h,draw.name]);
  return tex();
}
function loadSurfaceTexture(path,normal=false){
  assert.equal(path.endsWith('_nor_gl.webp@@'),normal);
  scans.push(path);
  return tex();
}
class Image {
  constructor(){this.width=1254;queues.push(this);}
}
const ctx={
  drawImage(i,...rect){rects.push([queues.indexOf(i),...rect]);},
  getImageData(){
    const d=new Uint8ClampedArray(512*512*4);
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      const k=(y*512+x)*4;
      d[k]=8+7*rects.length;d[k+1]=x>>1;d[k+2]=y>>1;d[k+3]=255;
    }
    return {data:d};
  }
};
const kit=vm.runInNewContext([read('pier-layers'),read('vellara-surfaces'),'vellaraSurfaces'].join('\n'),
  {THREE,Image,MAT,BK,SHARED_TEX,SHARED_MATS,FOLIAGE_DEPTH,std,console,rng32,
   Batch:class {},canvasTex,valeTimberCut:function valeTimberCut(){},loadSurfaceTexture,reliefMaps:()=>({n:tex(),r:tex()}),
   document:{createElement:()=>({getContext:()=>ctx})}});
const compile=m=>{
  const {vertexShader,fragmentShader}=THREE.ShaderLib.standard;
  const sh={vertexShader,fragmentShader,uniforms:{}};
  m.onBeforeCompile(sh);
  return sh;
};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  kit.bind(1);
  assert.equal(queues.length,0);
  assert.equal(kit.floor(),'vellaraPavers');
  assert(BK.vellaraPavers && SHARED_MATS.has(MAT.vellaraPavers));
  kit.bind(0);kit.bind(0);
  assert.equal(queues.length,2);
  assert(!kit.ready());
  const varnish=MAT.wood.map;
  const detailed=bindings();
  assert(detailed.every((slot,i)=>slot!==compact[i]));
  assert.deepEqual(cuts,[[1024,1024,'walnut'],[1024,1024,'valeTimberCut'],[512,512,'sprig']]);
  assert.equal(scans.filter(file=>file.includes('/fontana/')).length,6);
  // A second layout can introduce the parapet after the first bind.
  MAT.vellaraAshlar=finish();
  kit.bind(0);
  assert.equal(MAT.vellaraAshlar.map,MAT.valeLime.map);
  assert.equal(MAT.vellaraAshlar.normalMap,MAT.valeLime.normalMap);
  const wool=MAT.vellaraWeave.normalMap;
  assert.equal(wool,MAT.vellaraWeave.aoMap);
  assert.notEqual(wool,MAT.vellaraWeave.map);
  assert(SHARED_TEX.has(wool)&&wool.channel===2&&wool.generateMipmaps);
  assert.equal(wool.wrapS,THREE.RepeatWrapping);
  assert.deepEqual([wool.image.width,wool.image.height],[512,512]);
  const sample=wool.image.data;
  for(const channel of [0,1,2,3]){
    let lo=255,hi=0,sum=0;
    for(let i=channel;i<sample.length;i+=4){
      lo=Math.min(lo,sample[i]);hi=Math.max(hi,sample[i]);sum+=sample[i];
    }
    assert(hi-lo>20,'Empty packed wool channel');
    if(channel>=2)assert(Math.abs(sum*4/sample.length-128)<.1,'Unbalanced pile slopes');
  }
  assert.notEqual(varnish,original.wood);
  assert.notEqual(MAT.valeStone.map,original.stone);
  assert.equal(MAT.valeStone.map,MAT.vellaraPavers.map);
  assert.equal(MAT.foliage.map,FOLIAGE_DEPTH.map);
  queues[1].onload();
  await flush();
  assert.equal(rects.length,0);
  // Leaving in the middle of the first decode cannot taint another map.
  kit.bind(4);
  queues[0].onload();
  await flush();
  assert.equal(MAT.wood.map,original.wood);
  assert.equal(MAT.valeStone.map,original.stone);
  assert.equal(MAT.wood.normalMap,original.normal);
  assert.equal(MAT.wood.roughnessMap,original.rough);
  assert.equal(FOLIAGE_DEPTH.map,original.leaf);
  assert(!compile(MAT.valeStone).fragmentShader.includes('uPierPictures'));
  assert.deepEqual(rects[8],[0,839,839,412,412,0,0,512,512]);
  assert.deepEqual(rects[9],[1,3,3,1248,1248,0,0,512,512]);
  kit.bind(0);
  assert(kit.ready());
  const {uPierPictures:{value:pic},uPierProfiles:{value:rel}}=compile(MAT.wood).uniforms;
  for(const tex of [pic,rel]){
    assert(SHARED_TEX.has(tex)&&tex.isDataArrayTexture&&tex.generateMipmaps);
    assert.equal(tex.image.depth,10);
    assert.equal(tex.image.width,512);
    assert.equal(tex.image.height,512);
    assert.equal(tex.image.data.length,10485760);
    assert.equal(tex.wrapS,THREE.RepeatWrapping);
    assert.equal(tex.wrapT,THREE.RepeatWrapping);
    assert.equal(tex.minFilter,THREE.LinearMipmapLinearFilter);
    assert.equal(tex.colorSpace,THREE.NoColorSpace);
  }
  const pixels=pic.image.data,profile=rel.image.data;
  for(let layer=0;layer<10;layer++){
    const index=(x,y)=>4*(layer*512*512+(y&511)*512+(x&511));
    const h=(x,y)=>{
      const i=index(x,y);
      return (.22*pixels[i]+.67*pixels[i+1]+.11*pixels[i+2])/255;
    };
    assert.equal(pixels[index(32,35)],8+7*(layer+1));
    assert.equal(pixels[index(32,35)+2],238); // flipped once
    for(const [x,y] of [[0,0],[511,14],[52,511],[80,85],[3,10]]){
      const i=index(x,y),dx=h(x-1,y)-h(x+1,y),dy=h(x,y-1)-h(x,y+1);
      const g=layer===9?.95:layer===2?.63:.46;
      const packed=[128+dx*g*176,128+dy*g*176,210-h(x,y)*100+Math.abs(dx*83),h(x,y)*255];
      assert.deepEqual(Array.from(profile.slice(i,i+4)),packed.map(v=>Math.max(0,Math.min(255,v))|0));
    }
  }
  assert(kit.pavingMean().every(v=>v>0&&v<1));
  const floor=compile(MAT.vellaraPavers);
  assert.equal(floor.uniforms.uPierPictures.value,pic);
  const shader=compile(MAT.valeStone).fragmentShader;
  assert(shader.indexOf('vec3 chisel')>shader.indexOf('#include <normal_fragment_maps>'));
  assert(shader.indexOf('vec3 chisel')<shader.indexOf('#include <lights_physical_fragment>'));
  assert(!floor.fragmentShader.includes('#include <map_fragment>'));
  // Low and high taps must not both hit the magnified mineral base level.
  const minLod='3.+log2(max(1.,max(span.x,span.y)))';
  assert(shader.includes(minLod));
  assert(shader.includes('textureLod(uPierPictures,pierCoord,lowMip)'));
  assert(!floor.fragmentShader.includes(minLod));
  for(const map of [6,0,4,0]){
    kit.bind(map);
    assert.equal(wool,MAT.vellaraWeave.normalMap);
    const rug=compile(MAT.vellaraWeave);
    assert.equal(MAT.vellaraWeave.defaultAttributeValues.woolWear[0],0);
    assert.equal(rug.vertexShader.split('attribute float woolWear;').length,2);
    assert(rug.vertexShader.includes('vWoolWear=woolWear;'));
    assert.equal(rug.fragmentShader.split('vec4 wool=').length,2);
    assert(rug.fragmentShader.includes('1.-.35*vWoolWear'));
    assert(rug.fragmentShader.includes('wool.g-.045*vWoolWear,nap'));
    assert.equal(compile(MAT.valeLime).fragmentShader.includes('#define VELLARA_LIME'),map===0);
    assert.equal(compile(MAT.valeLime).fragmentShader.includes(minLod),map===0);
    const sh=compile(MAT.wood);
    assert.equal(sh.fragmentShader.includes(minLod),map===0);
    const expected=map===0?detailed:compact;
    assert(bindings().every((slot,i)=>slot===expected[i]));
    assert.equal(MAT.valeLime.userData.coating,MAT.rivieraPlaster.map);
    assert.equal(MAT.valeLime.userData.coatRelief,MAT.rivieraPlaster.normalMap);
    assert.equal(scans.length,8,'reloaded the same scan');
    assert(!sh.fragmentShader.includes('#define VELLARA_LIME'));
    assert.equal((sh.fragmentShader.match(/vec2 pierSlope=/g)||[]).length,map===0?1:0);
    assert.equal(sh.uniforms.uPierPictures.value,pic);
    assert.equal(sh.uniforms.uPierProfiles.value,rel);
    assert.equal(sh.fragmentShader.includes('sampler2DArray uPierPictures'),map===0);
    assert.equal(MAT.wood.map,map===0?varnish:original.wood);
    assert.equal(MAT.foliage.map,FOLIAGE_DEPTH.map);
    assert.equal(queues.length,2);
  }
  console.log('Pier 07 surface layers, paving, late decode and shared material changes passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
