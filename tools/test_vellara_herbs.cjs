// West Market Street. Inspect the actual joists and the three drying bundles.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const sim=new WebAssembly.Module(read('assets/sim.wasm')),game=read('game.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const env=n=>read('environment/'+n+'.js').toString();
const {build,rooms,layout}=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-cellar'].map(env),
  env('vellara-furnishings').split('  return function vellaraFurnishings(')[0]+'stock=kit();return rafters;})();',
  `const MAPID=0,LAMPS=[],MAT={metal:{}},SHARED_MATS=new Set(),std=m=>m;
   function vellaraOak(){BK.vellaraOak??=new Batch();}
   function build(room,s){
     BK=Object.fromEntries(['metal','valeTimber','lamp','wood','plain'].map(k=>[k,new Batch()]));
     ferroAssembly(room,()=>vellaraFurnishings(room,s,'#976438'));
     if(LAMPS.length)throw Error('unexpected emitter');
     return BK;
   }
   ({build,rooms:SalvoRooms,layout:vellaraRoomLayout})`
].join('\n'),{THREE});
const anchors=[-23.18,-22.947,-22.731];
function check(room,s,owner){
  const b=build(room,s);
  if(room.id!==8||s.level!==0){
    assert(!b.plain.count&&!b.cellarLeaves&&!b.cellarCopper,'bundles escaped the market');
    return;
  }
  const groups=anchors.map(()=>new THREE.Box3());
  const v=new THREE.Vector3(),batch=[b.plain,b.cellarLeaves,b.cellarCopper];
  for(const {count,data} of batch){
    assert(count>0);
    for(const key of ['position','normal','color'])assert(data[key].subarray(0,3*count).every(Number.isFinite));
    for(let i=0;i<count;i++){
      assert.equal(data.bid[i],owner);
      v.fromArray(data.position,3*i);
      const j=anchors.findIndex(x=>Math.abs(v.x-x)<.106);
      assert(j>=0&&Math.abs(v.z-11.045)<.105,'overlap or misaligned hook');
      groups[j].expandByPoint(v);
    }
  }
  for(const {min,max} of groups){
    assert(min.y>2.08&&min.y<2.17&&max.y-min.y<.31);
    assert(max.x-min.x>.11&&max.z-min.z>.087,'incomplete bunch');
    assert(Math.abs(max.y-2.398)<1e-5,'hook separated from beam');
    assert(max.x<room.stairZone.x0&&min.x>room.box.x0+.55);
    for(const l of s.lamps)assert(Math.abs(l.z-max.z)>1);
    for(const {f,bays} of s.sides)for(const bay of bays){
      if(f.id==='-x')assert(max.z<f.cz-bay.u-bay.width/2-.2,'door head obstruction');
      if(bay.labelU!==undefined)assert(Math.hypot(min.x-f.cx-f.tx*bay.labelU,
        min.z-f.cz-f.tz*bay.labelU)>.53,'exit label obstruction');
    }
  }
  const tris=batch.reduce((n,g)=>n+g.used/3,0);
  console.log('owner',owner,'triangles',tris,'clearance',groups.map(g=>g.min.y.toFixed(3)));
  return batch.map(b=>b.data.position.slice(0,b.count*3));
}
let baseline;
for(const [fracture,owner] of [[undefined,0],[2,168],[rooms.fractureVersion(0),165]]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=rooms.install(X,{map:0,fracture,cascade:fracture&&1,floorplan:rooms.revision});
  const before=X.sim_checksum();
  for(const room of plan.rooms.values())for(const s of layout(room)){
    const positions=check(room,s,owner);
    if(positions)assert.deepEqual(positions,baseline??=positions,'inconsistent seed or placement');
  }
  assert.equal(X.sim_checksum(),before);
}
assert(baseline);
