// node tools/test_support.cjs [optional room plan JSON array]
// Always test the current map through the shipped WASM and the layout installer.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '../src', file));
const {build} = vm.runInNewContext(read('environment/support.js')+'\nSalvoSupport');
const part = (i,role,x0,x1,y0,h,z0=0,z1=1) => ({i,role,x0,x1,y0,h,z0,z1});
const drop = (g,ids) => Array.from(g.remove(ids));
const ids = parts => parts.map(p=>p.i).sort((a,b)=>a-b);

// Two real piers carry a lintel, a panel spanning to the side and a roof.
// A millimetre of positive footprint is sufficient. A point is not.
const arch = [
  part(14,'pier',0,.001,0,2),part(4,'pier',3,3.2,.025,2),
  part(11,'lintel',0,3.2,2.02,2.2),part(9,'panel',3.22,4,2.02,2.2),
  part(16,'roof',3.22,4,2.2,2.3)
];
for (const parts of [arch,arch.slice().reverse()]) {
  const g=build(parts), otherRoom=build(parts);
  assert.ok(parts.every(p=>g.active(p.i)));
  assert.deepEqual(drop(g,[4,4,-85]),[]);
  assert.equal(g.active(4),false);
  assert.deepEqual(drop(g,[14]),[9,11,16]);
  assert.equal(g.active(16),false);
  assert.ok(otherRoom.active(4) && otherRoom.active(16));
  assert.deepEqual(drop(g,[14,4]),[]);
  g.reset();
  assert.deepEqual(drop(g,[14,11,4]),[9,16]);
  assert.deepEqual(drop(otherRoom,[4,14,11]),[9,16]);
}

// No downward transfers, airborne cycles, corner-only holds or furniture
// substituting for a support. Steps are joined where a full-height divider
// touches them, but an open stair riser cannot bridge a vertical gap.
const joints=build([
  part(0,'divider',-1,0,0,3),part(1,'floor',0,1,2,2.2),
  part(2,'floor',1,2,2,2.2),part(3,'step',0,1,.13,.23),
  part(4,'step',1,2,.31,.41),part(5,'panel',2,3,1,2.1),
  part(6,'floor',0,1,.9,1,1,2),part(7,'floor',.021,1,1.1,1.2),
  part(8,'post',7,8,0,1),part(9,'floor',7,8,1.021,1.3),
  part(10,'floor',8,9,1,1.2),part(11,'wall',-1,0,3.01,4),
  part(12,'records',4,5,0,1),part(13,'slab',4,5,1,1.1),
  part(14,'step',1,2,.14,.24),part(15,'pier',5,6,.026,1)
]);
assert.deepEqual(drop(joints,[0]),[1,2,3,11,14]);
joints.reset();
for (const i of [4,5,6,7,9,10,13,15,99]) assert.equal(joints.active(i),false,'unsupported '+i);
assert.deepEqual(drop(joints,[1]),[2]);
assert.deepEqual(drop(build([]),[9]),[]);
assert.throws(()=>build(arch.concat(arch[0])),/ID/);
assert.throws(()=>build([part(20,'step',1,1,0,1)]),/bounds/);

function testYard(rooms) {
  let count=0, transitions=0;
  for (const room of rooms) {
    const roof=room.roof ?? {...room.box,role:'roof',y0:room.ceiling};
    const parts=[...room.parts,...(room.roofs||[roof])];
    const anchors=parts.filter(p=>p.y0<=.025 && ['wall','divider'].includes(p.role));
    const g=build(parts), reverse=build(parts.slice().reverse());
    assert.ok(parts.every(p=>g.active(p.i)), room.name+' is not grounded at load');
    for (const p of parts) {
      const fallen=drop(g,[p.i]);
      assert.deepEqual(fallen,drop(reverse,[p.i]));
      assert.ok(!fallen.includes(p.i));
      assert.equal(g.active(p.i),false);
      for (const id of fallen) assert.equal(g.active(id),false);
      assert.deepEqual(drop(g,[p.i,...fallen]),[]);
      g.reset();reverse.reset();
      transitions++;
    }
    const expected=ids(parts.filter(p=>p.y0>.025));
    assert.deepEqual(drop(g,ids(anchors)),expected,room.name+' foundation cut');
    for(const tile of room.roofs||[roof])assert.equal(g.active(tile.i),false);
    const sorted=anchors.slice().reverse().flatMap(p=>drop(reverse,[p.i]));
    assert.deepEqual(sorted.sort((a,b)=>a-b),expected);
    g.reset();
    assert.ok(parts.every(p=>g.active(p.i)));
    // A removed floor takes its upper-floor furnishings but no wall should
    // depend solely on decorative fixtures.
    for (const floor of parts.filter(p=>p.role==='floor')) {
      const removed=drop(g,[floor.i]);
      for (const p of parts.filter(p=>p.role==='dispatch' && Math.abs(p.y0-floor.h)<.001 &&
        p.x0>floor.x0 && p.x1<floor.x1 && p.z0>floor.z0 && p.z1<floor.z1))
        assert.ok(removed.includes(p.i), 'floating desk in '+room.name);
      g.reset();
    }
    count++;
  }
  assert.equal(count,8);
  console.log('Ferro support checks passed for '+count+' buildings, '+transitions+' single removals and all foundations');
}
const x = new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
const plans = vm.runInNewContext(read('environment/floorplan.js')+'\nSalvoRooms');
x.sim_set_map(1);x.sim_set_mode(0);x.sim_spectate(0);x.sim_set_rules(0);x.sim_init(1123,0,1,1,30);
testYard(plans.install(x,{map:1,floorplan:plans.revision}).rooms.values());
x.sim_init(1123,0,1,1,30);
testYard(plans.install(x,{map:1,floorplan:plans.revision,fracture:1}).rooms.values());
if (process.argv[2]) testYard(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
