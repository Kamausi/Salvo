// Player-height stills. Check exact feet, native collision radius and
// unobstructed subjects on both sides of the district before capture.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const checkSight=require('./standing_sight.cjs');
const marks=require('../docs/visual-targets/vellara-detail-views.json');
const rooms=vm.runInNewContext(fs.readFileSync(require.resolve('../src/environment/floorplan.js'),'utf8')+'\nSalvoRooms');
const moduleBytes=new WebAssembly.Module(fs.readFileSync(require.resolve('../src/assets/sim.wasm')));
assert.equal(marks.length,32);
assert.equal(new Set(marks.map(([label])=>label)).size,marks.length);
for(const mode of [0,15])for(const layout of [{},{fracture:2},{fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(moduleBytes).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_init(17075,0,1,1,30);
  rooms.install(X,{map:0,...layout,floorplan:rooms.revision});
  const m=new Float32Array(X.memory.buffer,X.sim_move_buf(),33);
  const boxes=new Float32Array(X.memory.buffer,X.sim_boxes(),7*X.sim_box_count());
  const before=boxes.slice();
  X.sim_get_move(0);
  const idle=m.slice();
  for(const [name,point,fov] of marks){
    assert(/^[a-z-]+$/.test(name)&&point.length===5&&point.every(Number.isFinite));
    assert(fov>=30&&fov<=65);
    const [x,z,...target]=point;
    m.set(idle);X.sim_set_move(0);X.sim_dbg_place(0,x,z,0);
    X.sim_input_e(0,0,0,0,0,0,0,0,0,0,0);
    for(let i=0;i<5;i++)X.sim_predict_tick(0);
    X.sim_get_move(0);
    assert(Math.hypot(x-m[0],m[1],z-m[2])<.001,name+' moved away from the mark');
    assert(m[26]&&m[6]&&!m[7]&&Math.abs(m[8]-1.8)<.001,name+' lost standing pose');
    checkSight(boxes,[m[0],m[1]+m[8]-.18,m[2]],target,name);
  }
  assert.deepEqual(boxes,before,'a still changed the native boxes');
}
console.log('32 Vellara detail views passed standing, clearance and sightline checks in both modes and three layouts.');
