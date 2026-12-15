// Shadow the plaster from real indexed geometry, in the four wall frames.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),THREE=require('./three-classic.cjs');
const shared=new Set(),light=new Function('THREE','SHARED_TEX',
  fs.readFileSync(__dirname+'/../src/environment/vellara-mount-light.js','utf8')+
  '\nreturn vellaraMountLight;')(THREE,shared);
const size=256,material=new THREE.MeshStandardMaterial();
function panel(id,q,w,h,d,paint=material){
  const g=new THREE.PlaneGeometry(w,h);
  g.translate(0,0,d).rotateY(q).translate(-3,7,5);
  g.setAttribute('bid',new THREE.BufferAttribute(new Float32Array(4).fill(id),1));
  return new THREE.Mesh(g,paint);
}
const lining=new THREE.MeshStandardMaterial();
for(const q of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  const wall=panel(84,q,2,2,0),coat=wall.geometry,prop=panel(84,q,.736,.252,.153,new THREE.MeshStandardMaterial());
  const at=(x,y)=>Math.round(4+(x+1)*64)+size*Math.round(4+(y+1)*64);
  const a=light.bake(coat,[wall,prop],size);
  assert.equal(a.count,1);
  assert.equal(a.scale,64);
  assert(a.data[at(0,0)]>128,'contact too faint');
  assert(a.data[at(0,-.19)]>a.data[at(0,.19)]+30,'lost ceiling occlusion');
  assert(a.data[at(.31,0)]>a.data[at(.375,0)]&&a.data[at(.375,0)]>a.data[at(.41,0)]);
  assert(!a.data[at(.61,0)],'excessive reach');
  assert.deepEqual(light.bake(coat,[wall,prop,prop],size).data,a.data,'doubled shadows');
  assert.deepEqual(light.bake(coat,[prop],size).data,a.data,'order dependent');
  // No shade from neighbouring supports, glazing, flush decals, backed
  // paper, anything outside the wall or across the room.
  for(const [id,d,transparent] of [[85,.06],[84,.06,true],[84,.003],[84,-.178],[84,.55]]){
    const skip=panel(id,q,1,1,d,new THREE.MeshBasicMaterial({transparent:!!transparent}));
    assert(!light.bake(coat,[wall,skip],size).data.some(Boolean));
  }
  const stock=panel(84,q,2,2,.0065,lining);
  const group=new THREE.Group();group.add(wall,prop,stock);
  light.finish(group,material,size,lining);
  const coords=stock.geometry.attributes.mountUV;
  assert.equal(coords.itemSize,3);
  for(let i=0;i<4;i++){
    assert(Math.abs(coords.getX(i)-a.uv[i*2])<1e-6);
    assert(Math.abs(coords.getY(i)-a.uv[i*2+1])<1e-6);
    assert(Math.abs(coords.getZ(i)-.84)<1e-5);
  }
  assert.deepEqual(coat.attributes.mountUV.array,a.uv);
  assert.equal(shared.size,1,'leak on change of room');
  const tex=[...shared][0];
  assert.equal(tex.format,THREE.RedFormat);
  assert.deepEqual(tex.image.data,a.data);
  const before=tex.version;
  light.finish(group,material,size);
  assert.equal(tex.version,before,'already attached');
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,
    fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uMountContact.value,tex);
  assert.equal(shader.vertexShader.split('vMountUV=mountUV').length,2);
  assert.equal(shader.fragmentShader.split('reflectedLight.indirectDiffuse*=1.-texture2D(uMountContact').length,2);
  const finish={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,
    fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  lining.onBeforeCompile(finish);
  assert.equal(finish.uniforms.uMountContact.value,tex);
  assert.equal(finish.fragmentShader.split('.r*vMountUV.z').length,2);

  const lifted=panel(84,q,1,1,.04,lining);
  const copy=new THREE.Group();copy.add(panel(84,q,2,2,0),lifted);
  light.finish(copy,material,size,lining);
  for(let i=0;i<4;i++)assert.equal(lifted.geometry.attributes.mountUV.getZ(i),0);

}
console.log('Vellara wall light: four jamb orientations, penumbra, depth, ownership and reuse passed');
