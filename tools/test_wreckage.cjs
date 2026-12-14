// node tools/test_wreckage.cjs. Verify the actual Three.js vertex stream
// against the native boxes, including the compacted tail after removal.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('../src/vendor/three-r128.js');
const source=fs.readFileSync(path.join(__dirname,'../src/environment/wreckage.js'),'utf8');
const library=vm.runInNewContext(source+'\nSalvoWreckage',{THREE});
const scene=new THREE.Scene(),fx=library.create(scene);
assert.equal(scene.children.length,1);
const [mesh]=scene.children,{geometry:g,material:m}=mesh;
const [shadow]=mesh.children,transform=new THREE.Matrix4();
assert(shadow.isInstancedMesh&&shadow.material.transparent&&!shadow.material.depthWrite);
assert.equal(shadow.instanceMatrix.count,32);
assert.equal(shadow.material.map.image.data[3],0);
assert(shadow.material.map.image.data[(32*64+32)*4+3]>248);
const {position,normal,uv,color}=g.attributes;
const buffer=position.data,original=buffer.array;
const bounds={x0:-.6,x1:.6,y0:0,h:.7,z0:-.35,z1:.35};
const expected=new Map();
const vertex=new THREE.Vector3(),n=new THREE.Vector3();
const epsilon=.00001;
const digest=()=>createHash('sha256').update(original.subarray(0,g.drawRange.count*buffer.stride)).digest('hex');

function verify(){
  assert.equal(fx.stats().active,expected.size);
  assert.equal(fx.stats().capacity,32);
  assert.equal(scene.children.length,1);
  assert.equal(mesh.visible,expected.size>0);
  assert.equal(g.drawRange.count,fx.stats().triangles*3);
  assert.equal(position.data.array,original);
  assert.equal(shadow.count,expected.size);
  let start=0,index=0;
  for(const {b,count,kind} of expected.values()){
    shadow.getMatrixAt(index++,transform);
    const t=transform.elements;
    assert(Math.abs(t[12]-(b.x0+b.x1)*.5)<epsilon);
    assert(Math.abs(t[13]-b.y0-.02)<epsilon);
    assert(Math.abs(t[14]-(b.z0+b.z1)*.5)<epsilon);
    assert(t[0]>b.x1-b.x0&&t[10]>b.z1-b.z0);
    const actual=new THREE.Box3();
    let grounded=0,siding=0,oxide=0;
    for(let i=start;i<start+count;i++){
      vertex.fromBufferAttribute(position,i);
      actual.expandByPoint(vertex);
      if(Math.abs(vertex.y-b.y0)<epsilon)grounded++;
      assert(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<.0001);
      assert(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1);
      if(uv.getY(i)>.5){
        if(uv.getX(i)>.5)oxide++;
        else siding++;
      }
      assert(color.getX(i)>0&&color.getY(i)>0&&color.getZ(i)>0);
    }
    assert(grounded>=100,'Loose stones lost ground contact');
    if(kind==='metal')assert(siding>=1000 && oxide>0,'Missing folded panels or torn hems');
    if(kind==='concrete')assert(oxide>0,'No exposed reinforcement');
    assert(actual.min.distanceTo(new THREE.Vector3(b.x0,b.y0,b.z0))<epsilon);
    assert(actual.max.distanceTo(new THREE.Vector3(b.x1,b.h,b.z1))<epsilon);
    start+=count;
  }
  assert.equal(start,g.drawRange.count);
}
function add(id,b,kind,seed){
  const start=g.drawRange.count;
  assert(fx.add(id,b,kind,seed));
  const count=g.drawRange.count-start;
  assert(count>0&&count<=978*3&&count%3===0);
  expected.set(id,{b,count,kind});
}
function remove(id){
  assert(fx.remove(id));
  assert(expected.delete(id));
}
verify();
assert.equal(m.bumpMap,m.roughnessMap);
assert.equal(m.bumpMap,m.metalnessMap);
for(const tex of [m.map,m.bumpMap]){
  assert(tex.isDataTexture&&tex.generateMipmaps);
  assert(tex.image.width===256&&tex.image.height===256);
}
assert(!fx.add(4,bounds,'glass',1));
assert(!fx.add(4,{...bounds,h:NaN},'wood',2));
assert(!fx.add(4,{...bounds,z1:bounds.z0},'metal',3));

// West workshop, quadrant 0. The seed-1123 event settled this pile on
// tick 81 and exhausted the triangle budget while drawing the loose chips.
add(10,{x0:-23.418708049313196,x1:-22.831291950686804,y0:0,h:1.0505490291445863,
  z0:-27.786191269038476,z1:-26.963808730961524},'concrete',589105391);
verify();
remove(10);

for(const kind of ['concrete','wood','metal']){
  add(10,bounds,kind,1123);
  verify();
  const first=digest();
  assert(!fx.add(10,bounds,kind,1123));
  remove(10);
  assert(!fx.remove(10));
  add(10,bounds,kind,1123);
  assert.equal(digest(),first);
  remove(10);
  add(10,bounds,kind,1124);
  assert.notEqual(digest(),first);
  remove(10);
}
for(let i=0;i<32;i++){
  const x=i*.654-11,z=i*.318-9,y=i%3===0?4.2:0;
  const w=i%2?.46:1.38,d=i%2?1.38:.46;
  add(i,{x0:x,x1:x+w,y0:y,h:y+.76+.01*i,z0:z,z1:z+d},'concrete',i*349+1123);
}
verify();
const full=digest();
assert(!fx.add(50,bounds,'wood',5));
assert.equal(digest(),full);
for(const id of [14,0,31,8,6])remove(id);
verify();
for(const id of [8,31,6,14,0])add(id,bounds,id%2?'wood':'metal',1211+id);
verify();
const resources=new Set([g,m,m.map,m.bumpMap,shadow,shadow.geometry,shadow.material,shadow.material.map]);
for(const r of resources)r.addEventListener('dispose',()=>assert(resources.delete(r)));
fx.dispose();
fx.dispose();
assert(!fx.add(0,bounds,'concrete',1123));
assert.equal(fx.stats().active,0);
assert.equal(shadow.count,0);
assert.equal(scene.children.length,0);
assert.equal(resources.size,0);
console.log('Wreckage passed bounds, support, seed 1123, 32 piles, compaction, ID reuse and cleanup.');
