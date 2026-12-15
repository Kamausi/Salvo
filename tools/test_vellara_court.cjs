// The east court's scatter is part of the world, with no new native boxes.
// Check actual world-space silhouettes against both channels of the field.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=f=>String(read('environment/'+f+'.js'));
const game=String(read('game.js'));
const rgb=game.split('\n').find(l=>l.startsWith('function rng32('));
const X=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
const checksum=X.sim_checksum(),boxes=[];
const v=new Float32Array(X.memory.buffer,X.sim_boxes(),X.sim_box_count()*7);
for(let i=0;i<X.sim_box_count();i++){
  const [x0,y0,z0,x1,h,z1,kind]=v.subarray(i*7,i*7+7);
  boxes.push({x0,y0,z0,x1,h,z1,kind,w:x1-x0,d:z1-z0,cx:.5*(x1+x0),cz:.5*(z1+z0)});
}
const SUN=new THREE.Vector3(.46,.71,.54).normalize();
const MAT={rivieraCobble:new THREE.MeshStandardMaterial()};
const geometry=[];
let grounded=false;
function put(name,g,x,y,z,color,{ry}){
  assert(grounded&&name==='piazzaVine');
  g=g.clone().rotateY(ry).translate(x,y,z);g.computeBoundingBox();
  const b=g.boundingBox,p=g.attributes.position;
  assert(Math.abs(b.min.y-.0015)<.00001&&b.max.y>.006&&b.max.y<.05);
  for(const q of boxes){
    if(q.y0>b.max.y||q.h<b.min.y)continue;
    assert(q.x0>b.max.x||q.x1<b.min.x||q.z0>b.max.z||q.z1<b.min.z,'Leaf in native geometry');
  }
  geometry.push({pos:p.clone(),color});
}
const lay=new Function('THREE','SUN','MAT','put','attach',[
  rgb,env('vellara-windfall'),env('vellara-court'),
  `const BK={piazzaVine:{}},FerroOwners={grounded:attach};
   return vellaraCortile;`
].join('\n'))(THREE,SUN,MAT,put,fn=>{
  assert(!grounded);grounded=true;fn();grounded=false;
});
lay(boxes);
const material=MAT.rivieraCobble,court=material.userData.court;
assert.equal(court.uLeafCentres.value.length,4);
const map=court.uLeafMask.value,{width,height,depth,data}=map.image;
assert.deepEqual([width,height,depth,map.format],[256,256,4,THREE.RGFormat]);
assert.equal(geometry.length,24);
for(const {pos:p} of geometry){
  for(const channel of [0,1]){
    let samples=0;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)-.0015;
      const x=p.getX(i)-channel*y*SUN.x/SUN.y,z=p.getZ(i)-channel*y*SUN.z/SUN.y;
      for(const [layer,c] of court.uLeafCentres.value.entries()){
        const u=Math.floor((x-c.x+.5)*width),v=Math.floor((z-c.y+.5)*height);
        if(u<0||v<0||u>=width||v>=height)continue;
        if(data[2*((layer*height+v)*width+u)+channel]>32)samples++;
      }
    }
    assert(samples>10,'Detached leaf contact or direct shadow');
  }
}
for(const [k,b] of [[court.uCourtCross,boxes[47]],[court.uCourtLeg,boxes[49]]])
  assert.deepEqual(k.value.toArray(),[b.cx,b.cz,b.w/2,b.d/2]);
const first=geometry.splice(0);
lay(boxes);
assert.strictEqual(material.userData.court,court);
assert.deepEqual(geometry,first);
let released=false;
map.addEventListener('dispose',()=>{released=true;});
geometry.length=0;
lay(boxes.filter(b=>b!==boxes[49]));
assert(released&&!material.userData.court&&!geometry.length);
assert.equal(X.sim_checksum(),checksum);
console.log('East court · two plinths, four leaf groups, ground clearance, shadows and reset passed.');
