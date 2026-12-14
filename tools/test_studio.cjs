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
// Every painted corner must be identical after the lighting seams split.
// Check the actual runtime loader, including how it handles a corrupt sidecar.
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
const rapier=JSON.parse(read('licenses/Rapier-PROVENANCE.json'));
require('../src/vendor/rapier.js');
(async()=>{
  assert.equal(THREE.ColorManagement.enabled,false);
  assert.equal((await import('../modes/pier-07/vendor/three.module.min.js')).REVISION,THREE.REVISION);
  await SALVO_RAPIER.init();
  assert.equal(SALVO_RAPIER.version(),rapier.version);
  console.log('Three r187 (Classic and Pier 7), Rapier '+rapier.version+', Blender asset '+manifest.indices/3+' triangles.');
})().catch(e=>{console.error(e);process.exitCode=1;});
