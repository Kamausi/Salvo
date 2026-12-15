// Offline consumer test. Decode the Blender output with the real Classic
// loader, including its normals, quantization, index type and texture seams.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file));
const manifest=JSON.parse(read('src/assets/props/vellara/ewer.json'));
const model=read('src/assets/props/vellara/ewer.bin');
const {readPropGeometry:geometry,splitLightUV}=vm.runInNewContext(
  read('src/environment/props.js')+'\n({readPropGeometry,splitLightUV})',{THREE,atob});
const source=model.toString('base64');
const mesh=geometry(source);
assert.throws(()=>geometry(source.slice(0,-4)),/Invalid prop geometry header/);
mesh.computeBoundingBox();
const {position,normal,uv}=mesh.attributes;
assert.equal(position.count,manifest.vertices);
assert.equal(mesh.index.count,manifest.indices);
assert.equal(normal.count,position.count);
assert.equal(uv.count,position.count);
for(const a of [position,normal,uv])assert(a.array.every(Number.isFinite));
assert.ok(uv.array.every(x=>x>=0&&x<=1));
assert.equal(mesh.boundingBox.min.y,0);
assert.ok(Math.abs(mesh.boundingBox.max.y-.278)<1e-5);
const a=new THREE.Vector3(),b=a.clone(),c=a.clone(),n=a.clone();
for(let t=0;t<mesh.index.count;t+=3){
  const i=mesh.index.array[t],j=mesh.index.array[t+1],k=mesh.index.array[t+2];
  a.fromBufferAttribute(position,i);
  b.fromBufferAttribute(position,j);
  c.fromBufferAttribute(position,k);
  b.sub(a).cross(c.sub(a));
  assert(b.lengthSq()>1e-18,'Collapsed triangle '+t/3);
  n.fromBufferAttribute(normal,i);
  assert.ok(Math.abs(n.length()-1)<.00004,'Unnormalized vertex '+i);
}
// Cast through the decoded bowl from its wheel axis. The handle is on
// its own paint chart. At both ends the entire cross-section must finish
// INSIDE the clay, well clear of the inside glaze and the outside air.
{
  const wheel=[],point=i=>new THREE.Vector3().fromBufferAttribute(position,i);
  const order=mesh.index.array;
  for(let i=0;i<order.length;i+=3){
    if(uv.getX(order[i])>.80)continue;
    const face=[point(order[i]),point(order[i+1]),point(order[i+2])];
    if(face.some(p=>p.x>0))wheel.push(face);
  }
  const ray=new THREE.Ray(),hit=new THREE.Vector3();
  ray.direction.set(1,0,0);
  const ends=[0,0];
  for(let i=0;i<position.count;i++){
    if(uv.getX(i)<.80)continue;
    const p=point(i),end=uv.getY(i);
    ray.origin.set(0,p.y,p.z);
    let inside=Infinity,outside=-Infinity;
    for(const [a,b,c] of wheel)if(ray.intersectTriangle(a,b,c,false,hit)){
      inside=Math.min(inside,hit.x);outside=Math.max(outside,hit.x);
    }
    assert(p.x-inside>.002,'handle shows through the glazed liner');
    if(end===0||end===1){
      assert(outside-p.x>.002,'handle ends outside the clay');
      ends[end]++;
    }
  }
  assert.deepEqual(ends,[13,13]);
}
// Check the real split-UV loader, including a corrupt sidecar.
const atlas=read('src/assets/props/vellara/ewer.uv2');
const apply=bytes=>splitLightUV(mesh,bytes.toString('base64'));
assert.throws(()=>apply(atlas.subarray(0,7)),/dimensions/);
assert.throws(()=>apply(atlas.subarray(0,-2)),/dimensions/);
const outOfRange=Buffer.from(atlas),badCorner=Buffer.from(atlas);
outOfRange.writeUInt16LE(65535,8);
badCorner.writeUInt16LE(65535,atlas.length-2);
assert.throws(()=>apply(outOfRange),/vertex out of bounds/);
assert.throws(()=>apply(badCorner),/topology changed/);
const split=apply(atlas);
assert.equal(split.index.count,mesh.index.count);
assert.ok(split.attributes.uv2.count>uv.count);
assert.ok(split.attributes.uv2.array.every(x=>x>=0&&x<=1));
for(const [key,attr] of Object.entries(mesh.attributes)){
  const next=split.attributes[key];
  for(let i=0;i<mesh.index.count;i++){
    const a=mesh.index.getX(i)*attr.itemSize,b=split.index.getX(i)*attr.itemSize;
    for(let k=0;k<attr.itemSize;k++)assert.equal(next.array[b+k],attr.array[a+k]);
  }
}

// Mixing shared and split atlases must survive an allocation change on
// either side of the pitcher. Other batches keep their single UV stream.
const game=read('src/game.js').toString();
const Batch=vm.runInNewContext([
  ...['const _v =','const COLC =','function lin('].map(prefix=>game.split('\n').find(l=>l.startsWith(prefix))),
  'const CUR_BID=41;',
  game.slice(game.indexOf('class Batch {'),game.indexOf('let BK = {}')),
  'Batch'
].join('\n'),{THREE});
const batch=new Batch(),transform=new THREE.Matrix4(),material=new THREE.MeshStandardMaterial({aoMap:new THREE.Texture()});
// In r187 the AO sampler selects UVs through the texture channel.
material.aoMap.channel=2;
const add=g=>batch.add(g,transform,'#ffffff',false);
add(mesh);
const simple=batch.mesh(material).geometry.attributes;
assert.equal(simple.uv2,simple.uv);
add(split);
add(mesh);
const {uv:paint,uv2:shadows}=batch.mesh(material).geometry.attributes;
assert.notEqual(paint,shadows);
const same=(a,b,off)=>assert.ok(a.every((v,i)=>v===b[off+i]));
let offset=0;
for(const {attributes:{uv,uv2}} of [mesh,split,mesh]){
  same(uv.array,paint.array,offset);
  same((uv2||uv).array,shadows.array,offset);
  offset+=uv.array.length;
}
assert.equal(offset,shadows.array.length);
// Compile the ewer finish through the same wet and array-texture hooks as
// the browser. Only the painted UVs may feed the periodic glaze pattern.
const stage=vm.runInNewContext([
  game.slice(game.indexOf('function wetInject('),game.indexOf('// The roughness cutoff')),
  read('src/environment/vellara-pages.js'),
  read('src/environment/props.js').toString()
    .replace('@@SALVO_ASSET:assets/props/vellara/ewer.bin@@',source)
    .replace('@@SALVO_ASSET:assets/props/vellara/ewer.uv2@@',atlas.toString('base64')),
  `const MAT={},BK={},SHARED_MATS=new Set(),SHARED_TEX=new Set();
   const window={},SalvoShelter={uniforms:{}},WET={},WET_SKY={};
   let WEATHER=0;
   const canvasTex=()=>new THREE.DataTexture(new Uint8Array(64*32*4),64,32);
   const reliefMaps=()=>({n:canvasTex(),r:canvasTex()});
   const loadSurfaceTexture=()=>new THREE.Texture();
   const std=opts=>Object.assign(new THREE.MeshStandardMaterial(opts),{
     onBeforeCompile:wetInject,customProgramCacheKey:()=>'wet'+WEATHER
   });
   function shopFinish(m,k){m.envMapIntensity=k;}
   function fput(){}
   vellaraEwer();vellaraEwer();
   const m=MAT.vellaraEwer;
   vellaraPages.bind(new THREE.Mesh(propSources.get('vellaraEwer'),m),0);
   ({m,vellaraGlazeWrap,compile(rain){
     WEATHER=rain;
     const sh={fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
     m.onBeforeCompile(sh);
     return sh;
   }})`
].join('\n'),{THREE,Batch,atob});
assert.equal(stage.m.envMapIntensity,.46);
assert.equal(stage.m.aoMap.channel,2);
// Two independently coloured rows, including both edges of the wheel
// and the untouched charts to the right. Exercise overlap of copy ranges.
const scratch=Uint8ClampedArray.from({length:1024*2*4},(_,i)=>i%251);
const sourcePixels=scratch.slice();
stage.vellaraGlazeWrap({width:1024,height:2,data:scratch});
for(let row=0;row<2;row++)for(let x=0;x<1024;x++){
  const from=x<824?(x+800-12)%800:x;
  for(let c=0;c<4;c++)assert.equal(scratch[4*(row*1024+x)+c],sourcePixels[4*(row*1024+from)+c]);
}
for(const rain of [0,1,0]){
  const {uniforms,fragmentShader:code}=stage.compile(rain);
  assert.match(stage.m.customProgramCacheKey(),new RegExp('wet'+rain+'\\|maiolica\\|town-pages'));
  assert(uniforms.town_map&&uniforms.town_normalMap&&uniforms.town_roughnessMap);
  assert.equal(code.split('vec3 ewerFissure(').length,2,'duplicated glaze');
  assert.equal(code.includes('uniform float uWet;'),!!rain);
  assert(code.indexOf('fwidth(wheel)')<code.indexOf('if(closeUp>0.)'));
  assert(code.includes('wheel=vec2((vMapUv.x*1024.-12.)/800.,height)*')&&code.includes('float height=vMapUv.y;')&&
    code.includes('read_roughnessMap('));
  assert(code.includes('vAoMapUv'),'lost baked occlusion');
}
const rapier=JSON.parse(read('licenses/Rapier-PROVENANCE.json'));
require('../src/vendor/rapier.js');
(async()=>{
  assert.equal(THREE.ColorManagement.enabled,false);
  assert.equal((await import('../modes/pier-07/vendor/three.module.min.js')).REVISION,THREE.REVISION);
  await SALVO_RAPIER.init();
  assert.equal(SALVO_RAPIER.version(),rapier.version);
  console.log('Three r187 (Classic and Pier 7), Rapier '+rapier.version+', Blender asset '+manifest.indices/3+' triangles.');
})().catch(e=>{console.error(e);process.exitCode=1;});
