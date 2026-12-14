// Native Three.js buffers, no GPU or DOM needed. Run node tools/test_cloth.cjs.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const THREE = require('../src/vendor/three-r128.js');
const source = fs.readFileSync(path.join(__dirname,'../src/environment/cloth.js'),'utf8');
const WORLD_EXTRA = [];
const cloth = vm.runInNewContext(source+'\nSalvoCloth',{THREE,WORLD_EXTRA,Math});
const material = new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true});
const options = {a:[-1,2.7,0], b:[1,2.4,0], rows:10,cols:12,
  length:2.22,sag:.08,pleat:.043,wind:.72,seed:71,material};
const seam = 3*(options.cols+1);
const vertices = mesh => mesh.geometry.attributes.position.array;
const inspect = (mesh, start, minY=.02) => {
  const p = vertices(mesh), normal = mesh.geometry.attributes.normal.array;
  assert.deepEqual(p.slice(0,seam),start.slice(0,seam),'moved seam');
  for(let i=0;i<p.length;i+=3){
    assert(p[i+1]>=minY-1e-6,'hem entered the floor');
    assert(Math.abs(Math.hypot(normal[i],normal[i+1],normal[i+2])-1)<.0001,'bad normal');
    assert(mesh.geometry.boundingSphere.containsPoint(new THREE.Vector3().fromArray(p,i)),
      'deformed cloth exceeded culling sphere');
  }
};
const first=cloth.panel(options);
assert.strictEqual(WORLD_EXTRA[0],first);
assert.equal(first.geometry.index.count,6*options.rows*options.cols);
assert.equal(first.geometry.attributes.uv.getY(0),1);
assert.equal(first.geometry.attributes.uv.getY(options.rows*(options.cols+1)),0);
const pos=vertices(first), start=pos.slice();
assert(Math.abs(pos[3*6+1]-(2.55-.08))<1e-6,'incorrect cable sag');
for(let i=0;i<60;i++)cloth.update(1/60,null);
assert.strictEqual(vertices(first),pos,'position buffer replaced');
assert.notDeepEqual(pos,start,'motionless');
inspect(first,start);
const moved=pos.slice(),version=first.geometry.attributes.position.version;
for(let i=0;i<20;i++)cloth.update(0,{x:0,y:0,z:0});
assert.deepEqual(pos,moved,'simulation advanced when paused');
assert.equal(first.geometry.attributes.position.version,version);
cloth.update(.048,{x:0,y:0,z:0});
cloth.rewind();
assert.deepEqual(pos,start,'same-map restart retained displacement');
for(let i=0;i<60;i++)cloth.update(1/60,null);
assert.deepEqual(pos,moved,'same-map restart retained velocity or gust phase');
let disposed=0;
first.geometry.addEventListener('dispose',()=>disposed++);
cloth.reset();
assert.equal(WORLD_EXTRA.length,0);
assert.equal(disposed,1);
const second=cloth.panel(options);
for(let i=0;i<30;i++)cloth.update(1/30);
assert.deepEqual(vertices(second),moved,'different display cadence changed the pose');
assert.deepEqual(pos,moved,'stale cloth advanced after rebuild');
cloth.reset();
const third=cloth.panel({...options,seed:76});
for(let i=0;i<60;i++)cloth.update(1/60);
assert.notDeepEqual(vertices(third),moved,'seed did not affect motion');

cloth.reset();
const flat={...options,a:[-.8,2.4,0],b:[.8,2.4,0],length:2.2,wind:0,pleat:0,sag:0};
const curtain=cloth.panel(flat), p=vertices(curtain), rest=p.slice();
const floor=.34, low=cloth.panel({...flat,b:[-.8,2.4,1.6],floor}),lowRest=vertices(low).slice();
for(let step=-20;step<=20;step++){
  const player={x:0,y:0,z:step*.036};
  cloth.update(1/60,player);
  if(step===0){
    for(let i=seam;i<p.length;i+=3) {
      const dy=p[i+1]-Math.max(.36,Math.min(1.44,p[i+1]));
      assert(Math.hypot(p[i],dy,p[i+2])>.3599,'capsule penetration');
    }
    assert(p.some((n,i)=>i%3===2 && n>.3),'no push from walking through');
  }
}
inspect(curtain,rest);
for(let i=0;i<180;i++)cloth.update(1/30,null);
inspect(curtain,rest);
inspect(low,lowRest,floor);
assert(p.every((v,i)=>Math.abs(v-rest[i])<.04),'failed to settle after contact');
cloth.reset();
assert.throws(()=>cloth.panel({...flat,cols:0}),/Invalid/);
assert.throws(()=>cloth.panel({...flat,b:flat.a}),/support/);
console.log('Cloth passed pins, sag, gusts, frame cadence, pause, capsule, floor, settling and reset checks.');
