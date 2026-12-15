// No browser. Use r187's scene, page builder and frustum with a small draw stub.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const THREE=require('./three-classic.cjs');
const pages=vm.runInNewContext(read('src/environment/vellara-pages.js')+';vellaraPages',{THREE});
const camera=new THREE.PerspectiveCamera(42,16/9,.05,900);
camera.position.set(2,1.62,3);
camera.updateMatrixWorld();
const pose=()=>[...camera.matrixWorld.elements,...camera.quaternion.toArray(),...camera.projectionMatrix.elements];
const before=pose(),scene=new THREE.Scene(),worldGroup=new THREE.Group(),MAT={};
scene.add(worldGroup);
const atlas=new THREE.DataTexture(new Uint8Array(16*8*4),16,8);
function batch(name,z){
  const material=MAT[name]=new THREE.MeshStandardMaterial({map:atlas});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(),material);
  mesh.position.copy(camera.position);mesh.position.z+=z;
  mesh.geometry.computeBoundingSphere();
  worldGroup.add(mesh);
  return mesh;
}
const shelf=batch('shelf',-4),market=batch('market',4);
batch('hidden',4).visible=false;
scene.updateMatrixWorld();
pages.bind(worldGroup,0);

let draws=0,begins=0,fault='',inside=false;
const POST={enabled:true,on(){return this.enabled},
  begin(){assert(!inside);inside=true;begins++;},
  restore(){assert(inside);inside=false;}};
const properties=new WeakMap();
const renderer={properties,capabilities:{maxTextureSize:8192},domElement:{width:640,height:360},
  getContext:()=>({getError:()=>fault==='gl'?1282:0,isContextLost:()=>fault==='lost'}),
  clear(){assert.equal(inside,POST.enabled);},
  render(s,c){
    if(fault==='throw')throw Error('Draw failed');
    if(fault==='stall')return;
    draws++;
    const clip=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
    s.traverseVisible(o=>{
      if(!o.isMesh||!clip.intersectsObject(o))return;
      const m=Array.isArray(o.material)?o.material[0]:o.material;
      const sh={uniforms:{},fragmentShader:'#include <map_fragment>'};
      m.onBeforeCompile(sh,this);
      assert.match(sh.fragmentShader,/uniform highp sampler2DArray town_map/);
      const page=sh.uniforms.town_map.value;
      properties.set(m,{__version:m.version,uniforms:sh.uniforms,
        currentProgram:{getUniforms:()=>({map:{town_map:{}}})}});
      properties.set(page,{__version:page.version,__webglTexture:{}});
    });
  }};
const scope={THREE,MAT,worldGroup,scene,camera,renderer,POST,MAPID:0,qLevel:3};
const cover=vm.runInNewContext('('+read('tools/cover_surfaces.js')+')',scope);
const inspect=vm.runInNewContext('('+read('tools/inspect_surfaces.js')+')',scope);
renderer.render(scene,camera);
// Only the first material is drawn. A second group is outside drawRange,
// and the third slot is unused. A late mesh can also lack computed bounds.
shelf.material=[MAT.shelf,new THREE.MeshStandardMaterial(),new THREE.MeshStandardMaterial()];
shelf.geometry.addGroup(0,3,0);
shelf.geometry.addGroup(3,3,1);
shelf.geometry.setDrawRange(0,3);
market.geometry.boundingSphere=null;
assert.equal(inspect().counts.surfaceTextures,2); // Shelf page plus untouched market source.
const report=cover();
assert.deepEqual(Array.from(report.initial),['market']);
assert.equal(report.turns.length,1);
assert.deepEqual(Array.from(report.turns[0].eye),camera.position.toArray());
const audit=inspect();
assert.equal(audit.counts.surfaceTextures,1);
assert.equal(audit.counts.pagedTextures,1);
assert(audit.textures[0].uploaded&&audit.materials.every(m=>m.compiled));
assert.equal(cover().turns.length,0);
assert.equal(draws,2);assert.equal(begins,1);
assert(!inside);assert.deepEqual(pose(),before);

POST.enabled=false;
MAT.market.needsUpdate=true;
assert.equal(cover().turns.length,1); // Known program with stale material revision.
assert.equal(begins,1);
POST.enabled=true;
for(const [mode,re] of [['stall',/Undrawn.*market/],['throw',/Draw failed/],
                      ['gl',/WebGL failure 1282/],['lost',/WebGL failure/]]){
  fault=mode;
  MAT.market.needsUpdate=true;
  assert.throws(cover,re);
  assert(!inside);
  assert.deepEqual(pose(),before);
}
properties.get(MAT.market).uniforms.town_map.value=null;
assert.throws(inspect,/market lost town_map/);
console.log('Old Town material coverage, shared pages, revision refresh and failure cleanup passed.');
