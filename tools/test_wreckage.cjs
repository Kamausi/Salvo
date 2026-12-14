// node tools/test_wreckage.cjs. Verify the actual Three.js vertex stream
// against the native boxes, including the compacted tail after removal.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const source=fs.readFileSync(path.join(__dirname,'../src/environment/wreckage.js'),'utf8');
const library=vm.runInNewContext(source+'\nSalvoWreckage',{THREE});
// Pin representative post-fracture vertex streams including normals, UVs and tints.
const ferro={
  concrete:'6152ffec241be740f577c7b276ef88764eeabfcc6b26c7fd017460a7176617f5',
  wood:'dde6cc13f9ae97f06c8ab7557b0ba4a09a5cdd9175ee86232239980fc09053ec',
  metal:'c40908b2d282683f4b750f33129029c8fe0fcc96f7172603fa7b60f1386bda1e'
};

function check(map){
  const town=map===0;
  const scene=new THREE.Scene(),fx=library.create(scene,map);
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
  const barCounts=new Set();
  const digest=()=>createHash('sha256').update(original.subarray(0,g.drawRange.count*buffer.stride)).digest('hex');

  // The second ring of each rod sits exactly on a torn stone face. Check
  // this in world coordinates after nonuniform fitting and axis swaps.
  function anchored(start,rod){
    const ring=new THREE.Vector3(),face=new THREE.Triangle(),near=new THREE.Vector3();
    for(let j=0;j<5;j++)ring.add(near.fromBufferAttribute(position,rod+30+6*j));
    ring.multiplyScalar(.2);
    for(let i=start;i<rod;i+=3){
      if(uv.getX(i)>.5||uv.getY(i)>.5)continue;
      face.a.fromBufferAttribute(position,i);
      face.b.fromBufferAttribute(position,i+1);
      face.c.fromBufferAttribute(position,i+2);
      if(face.closestPointToPoint(ring,near).distanceTo(ring)<epsilon)return true;
    }
    return false;
  }

  function verify(){
    assert.equal(fx.stats().active,expected.size);
    assert.equal(fx.stats().capacity,32);
    assert.equal(scene.children.length,1);
    assert.equal(mesh.visible,expected.size>0);
    assert.equal(g.drawRange.count,fx.stats().triangles*3);
    assert.equal(position.data.array,original);
    // r187 tracks component ranges until upload. A second edit before
    // rendering must replace the previous range, including on compaction.
    if(g.drawRange.count){
      const {updateRanges,stride}=position.data;
      assert.equal(updateRanges.length,1);
      assert.equal(updateRanges[0].start,0);
      assert.equal(updateRanges[0].count,g.drawRange.count*stride);
    }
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
      const faces=[0,0,0,0];
      let grounded=0,clayFeet=0,steel=0;
      for(let i=start;i<start+count;i++){
        vertex.fromBufferAttribute(position,i);
        actual.expandByPoint(vertex);
        if(Math.abs(vertex.y-b.y0)<epsilon)grounded++;
        assert(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<.0001);
        assert(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1);
        const tile=(uv.getY(i)>.5?2:0)+(uv.getX(i)>.5?1:0);
        faces[tile]++;
        if(!town&&tile===3&&uv.getY(i)<176/256){
          if(steel%(43*3)===0)assert(anchored(start,i),'Floating rod at the split face');
          steel++;
        }
        if(town&&tile===2){
          assert(color.getX(i)>1.6*color.getY(i),'Missing fired clay tint');
          if(Math.abs(vertex.y-b.y0)<epsilon)clayFeet++;
        }
        assert(color.getX(i)>0&&color.getY(i)>0&&color.getZ(i)>0);
      }
      assert(grounded>=100,'Loose stones lost ground contact');
      if(kind==='wood'){
        assert(faces[1]>500&&faces[2]+faces[3]===0,'Timber mixed with roof tiles or metal');
      }else if(town){
        const [stone,timber,pans,plaster]=faces;
        assert(stone>1000&&timber>120&&pans>500&&plaster>=72,'Incomplete town finish');
        assert(clayFeet>0,'Loose terracotta off the ground');
      }else{
        if(kind==='metal')assert(faces[2]>=1000&&faces[3]>0,'Missing folded panels or torn hems');
      }
      if(!town&&kind==='concrete'&&(b.x1-b.x0)*(b.z1-b.z0)>=.44&&b.h-b.y0>=.42){
        const bars=steel/(43*3); // Four five-sided segments and a single cut end.
        assert(bars===2||bars===3,'Missing or partial reinforcement');
        barCounts.add(bars);
      }else assert.equal(steel,0,'Exposed steel outside a large concrete slab');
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
  assert.equal(g.attributes.position.data.array.length,32*1024*3*11);
  assert.equal(mesh.children.length,1,'Extra wreckage draw');
  const properties=m.bumpMap.image.data;
  const hasMetal=properties.some((v,i)=>i%4===2&&v>0);
  assert.equal(hasMetal,!town,'Old Town plaster and clay must be nonmetallic');
  const sample=(x,y,channel)=>properties[4*(y*256+x)+channel];
  const matrix=[];
  for(let y=0;y<128;y++)for(let x=0;x<128;x++)matrix.push([sample(x,y,0),sample(x,y,1)]);
  assert(matrix.some(([height,rough])=>height<65&&rough>220),'Missing rough cavities');
  assert(matrix.some(([height,rough])=>height>163&&rough<184),'Missing raised aggregate');
  if(!town){
    const ribs=Array.from({length:115},(_,i)=>sample(i+134,151,0));
    const peaks=ribs.filter((r,i)=>r>165&&r>ribs[i-1]&&r>ribs[i+1]);
    assert(peaks.length>=12,'Steel has no transverse rib relief');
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
  add(1,{...bounds,x1:-.25},'concrete',1123);
  add(2,{...bounds,h:.21},'concrete',1123);
  verify();remove(1);remove(2);

  for(const kind of ['concrete','wood','metal']){
    add(10,bounds,kind,1123);
    verify();
    const first=digest();
    if(!town)assert.equal(first,ferro[kind],'Ferro '+kind+' pile changed');
    if(town&&kind==='concrete')assert.equal(first,'515af8d56cb0a14cfd7806204c78da4aae2e1ee8f3c67dcdf7161f19b8aa5707');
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
  if(!town)assert.equal(barCounts.size,2,'Missing two- or three-bar variant');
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
}

check(1);
check(0);
console.log('Ferro and Vellara cover passed finish, bounds, support, 32 piles, compaction, ID reuse and cleanup.');
