// Pure CPU checks. Guard against smooth shading across hard corners,
// reflections below the wrong plane, and wet patches inside the buildings.
import assert from 'node:assert/strict';
import {Scene,MeshBasicMaterial} from '../vendor/three.module.min.js';
import {seaSurface,shoreField,tide} from '../src/water.mjs';
import {pavementBounds,density,weatherField} from '../src/exposure.mjs';
import {world,materials} from '../src/world.mjs';
import {slopeNormals,batchScene} from '../src/batches.mjs';

const origin=[0,0,0],x=[1,0,0],z=[0,0,1],y=[0,2,0];
const slope=slopeNormals([
  {terrain:true,pos:[origin,z,x],n:[0,1,0]},
  {terrain:true,pos:[origin,y,z],n:[1,0,0]},
  {pos:[origin,x,y],n:[0,0,1]}
]);
assert.equal(slope.size,4);
for(const c of slope.get(origin).slice(0,2))assert.ok(Math.abs(c-Math.SQRT1_2)<1e-6);
assert.equal(slope.get(origin)[2],0);

const wall={pos:[[-2,tide-1,-23],[2,tide-1,-23],[0,tide+1,-23]]};
const dry=shoreField([{pos:[[-1,0,-23],[1,0,-23],[0,2,-23]]}]);
assert.ok(dry.every(c=>c===255));
const distance=shoreField([wall]);
assert.equal(distance.length,512*512);
const height=z=>distance[256+Math.floor((z+99)*512/80)*512];
assert.ok(height(-23)<12 && height(-24)>85 && height(-24)<130 && height(-26)===255);
assert.deepEqual(distance,shoreField([{pos:wall.pos.slice().reverse()}]));
const sample=new Scene(),sea=seaSurface(sample,{},'',[wall]);
assert.equal(sample.children.length,1);
sea.geometry.computeBoundingBox();
assert.equal(sea.geometry.boundingBox.max.y,Math.fround(tide));
assert.ok(sea.geometry.boundingBox.max.z< -18.7);
sea.material.uniforms.shore.value.dispose();sea.geometry.dispose();sea.material.dispose();

const data=world();
const field=weatherField(data,materials.indexOf('roof'));
const index=(x,z)=>2*(Math.floor((x-pavementBounds[0])*density)+field.width*Math.floor((z-pavementBounds[1])*density));
for(const [x,z] of [[-6,2],[-7,7],[8,-5],[7,5]])assert.equal(field.data[index(x,z)],0);
for(const [x,z] of [[0,10],[0,-4],[0,-17]])assert.equal(field.data[index(x,z)],255);
assert.equal(field.data[index(0,0)+1],255);
assert.ok(field.data[index(-3,7.22)+1]<80);
const scene=new Scene(),material=new MeshBasicMaterial();
const stats=batchScene(scene,data.tris,material);
let n=0,seaBatches=0;
for(const m of scene.children){
  const g=m.geometry;
  assert.ok(Number.isFinite(g.boundingSphere.radius));
  assert.equal(g.attributes.normal.count,g.attributes.position.count);
  n+=g.attributes.position.count;
  if(m.layers.isEnabled(3))seaBatches++;
  g.dispose();
}
assert.equal(n,data.tris.length*3);
assert.ok(seaBatches>0 && seaBatches<scene.children.length);
assert.equal(stats.chunks,scene.children.length);
assert.ok(stats.terrainVertices>0 && stats.terrainVertices<3*data.tris.filter(f=>f.terrain).length);
material.dispose();
console.log('Coast, water and pavement OK', {...stats,seaBatches});
