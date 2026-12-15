// Run with node tools/test_old_town_walk.cjs [repo root] [built HTML].
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const root = process.argv[2] || path.resolve(__dirname,'..');
const sim = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(root,'src/assets/sim.wasm')))).exports;
const rooms = vm.runInNewContext(fs.readFileSync(path.join(root,'src/environment/floorplan.js'),'utf8')+'\nSalvoRooms');
const walker = vm.runInNewContext(fs.readFileSync(path.join(__dirname,'old-town-walk.js'),'utf8').split('// Browser entry')[0]+'\noldTownWalker');
sim.sim_set_map(0);
sim.sim_set_mode(0);
sim.sim_spectate(0);
sim.sim_set_rules(0);
sim.sim_init(17075,0,1,1,30);
sim.sim_set_time_limit(0);
const plan = rooms.install(sim,{map:0,fracture:3,cascade:2,bedrooms:1,floorplan:rooms.revision});
sim.sim_net_set_count(1);
const w = walker(sim,plan);
const m = w.feet;
function ticks(count,right,forward,fast=false) {
  for (let i=0; i<count; ++i) {
    w.tick(right,forward,fast);
    const p=w.pose(false), still=w.pose(true);
    assert.ok(Math.abs(p.y-still.y)<.12 && Math.abs(p.roll)<.023);
    assert.equal(still.roll,0);
    assert.equal(p.x,m[0]);
    assert.equal(p.z,m[2]);
    assert.ok(Math.abs(still.y-m[1]-m[8]+.18)<1e-6);
  }
}
// Keep the first-person walk at the same camera marks as the visual review.
const review = JSON.parse(fs.readFileSync(path.join(root,'docs/visual-targets/vellara-views.json'),'utf8'));
const square = new Map([[3,'Fountain Square'],[8,'Opposite arcade'],[9,'Stone tree beds']]);
const streetAndBakery = new Map([
  [12,{label:'West Gate',view:[-27.57421,23.54055],target:[-25.9,1.84,1.65]}],
  [13,{label:'East Bakers’ Row',view:[22.94,13.49],target:[18.7,1.22,8.51]}],
  [14,{label:'Wine Street',view:[-21.84,25.8],target:[-23.72,1.02,27.54]}],
  [15,{label:'Fruit crates',view:[-21.12,11.05],target:[-19.615,.35,12.1]}],
  [16,{label:'Bread trough',view:[20.55,11.47],target:[18.61,.68,11.2]}],
]);
const landings = [[1.295,0,18.69],[-.99,3.2,19.75],[-.99,6.4,20.06],[-1.25,0,-7.51],[-20.36,2.72,-25.89],[-1.15,6.4,20.99],
  [-8.64,0,-27.56],[-21.7,0,10.9],[1.25,0,7.51],[-5.75,0,-4.71],[9.65,0,-22.53],[20.01,0,25.45],[-27.57421,0,23.54055],[22.94,0,13.49],
  [-21.84,0,25.8],[-21.12,0,11.05],[20.55,0,11.47]];
for (const [i,[x,y,z]] of landings.entries()) {
  w.visit(i);
  assert.ok(m[26] && m[6] && !m[7] && Math.abs(m[8]-1.8)<.001,'grounded and standing');
  assert.ok(Math.hypot(m[0]-x,m[2]-z)<.061 && Math.abs(m[1]-y)<.01,'landing '+i);
  sim.sim_set_view(0);
  const actual=new Float32Array(sim.memory.buffer,sim.sim_ents(),3);
  assert.deepEqual(Array.from(m.slice(0,3)),Array.from(actual));
  const snapshot=w.pose(false);
  if (streetAndBakery.has(i) || square.has(i)) {
    const {label,view,target}=streetAndBakery.get(i) || review.views.find(v=>v.label===square.get(i));
    const {x,y,z,yaw,pitch}=snapshot;
    assert.ok(Math.hypot(x-view[0],z-view[1])<.025 && Math.abs(y-1.62)<.001,label+' eye');
    const [tx,ty,tz]=target, distance=Math.hypot(x-tx,y-ty,z-tz);
    assert.ok(Math.hypot(x-tx-distance*Math.sin(yaw)*Math.cos(pitch),
      y-ty+distance*Math.sin(pitch),z-tz-distance*Math.cos(yaw)*Math.cos(pitch))<.001,label+' aim');
  }
  w.turn(5,12);
  ticks(17,1,1,true);
  w.visit(i);
  assert.deepEqual(w.pose(false),snapshot,'route reset must clear momentum and body motion');
}
// Walk from the bakery entrance, release W and look right at the cooling
// rack. The stairs run along the left wall and must not lift the camera.
w.visit(13);
// Stop by distance so this covers both the test and walk movement profiles.
for (let i=0; i<210 && m[2]>8.89; ++i) {
  ticks(1,0,1);
  assert.ok(m[6] && !m[7] && Math.abs(m[1])<.001,'grounded bakery approach');
}
ticks(45,0,0);
const rack=w.pose(false);
assert.ok(Math.hypot(rack.x-19.04,rack.z-8.41)<.45 && Math.abs(rack.y-1.62)<.001,
  'W reaches the cooling rack from Bakers’ Row');
w.turn(306*.0022,25*.0022);
const loaves=w.pose(false);
assert.ok(Math.abs(loaves.yaw-Math.atan2(loaves.x-18.9,loaves.z-7.26))<.02 &&
  Math.abs(loaves.pitch-Math.atan2(1.44-loaves.y,Math.hypot(loaves.x-18.9,loaves.z-7.26)))<.02,
  'loaves above the mill delivery');
// Each workbench can be approached from its own ground pad. Forward
// movement should meet the timber face before the camera reaches the wall.
w.visit(6);
ticks(90,0,1);
assert.ok(m[2]>-26.15 && m[2]<-25.8 && m[6],'tailor workbench clearance');
w.visit(7);
ticks(120,0,1);
assert.ok(m[0]<-23 && m[0]>-23.3 && m[6],'market counter clearance');
// Climb a complete flight using ordinary keyboard axes, with no route assist.
w.visit(0);
ticks(84,0,1);
assert.ok(Math.abs(m[1]-1.6)<.01);
ticks(35,1,0);
w.turn(Math.PI,0);
ticks(84,0,1);
assert.ok(Math.abs(m[1]-3.2)<.01 && m[6],'can turn and climb the return stairs');
w.visit(0);
ticks(240,0,1,true);
assert.ok(Math.abs(m[2]-21.5)<.01 && Math.abs(m[1]-1.6)<.01,'solid wall stops player');
assert.ok(Math.abs(w.pose(false).y-w.pose(true).y)<.001,'no stride bob at wall');
w.visit(3);
w.turn(Math.PI,20);
assert.ok(w.pose(false).pitch<-1.54 && w.pose(false).pitch>-Math.PI/2,'can look down');
ticks(20,0,1);
assert.ok(m[2]<-7.8,'forward follows yaw even while looking down');
w.turn(0,-20);
assert.ok(w.pose(false).pitch>1.54 && w.pose(false).pitch<Math.PI/2,'can look up');
for(const fast of [true,false]) {
  w.visit(3);
  ticks(16,1,1,fast);
  assert.ok(Math.hypot(m[3],m[5])<=(fast?3.75:1.90)+1e-5,'diagonal speed cap');
}
assert.equal(sim.sim_tick_count(),0);
assert.equal(sim.sim_ent_count(),1);
assert.equal(sim.sim_event_count(),0);
console.log('Old Town walk passed all '+landings.length+' destinations, movement, collision and camera tests.');

if (process.argv[3]) {
  const html=fs.readFileSync(process.argv[3],'utf8');
  const nav=html.match(/<nav id="walkPlaces"[^>]*>([\s\S]*?)<\/nav>/)[1];
  const keys=Array.from(nav.matchAll(/<button type="button"><b>([0-9A-Z])<\/b>/g),m=>m[1]);
  assert.equal(keys.length,landings.length);
  assert.equal(keys.join(''),'1234567890BFGHJKL');
  assert.ok(html.includes('data-old-town-walk') && html.includes('connect-src data: blob:'));
  assert.ok(html.includes("STATE='walk'") && html.includes('id="walkGate"'));
  assert.ok(!html.includes('localStorage.') && !html.includes('fetch(shell,'));
  assert.ok(!html.includes('@@SALVO_') && !/<script\s+[^>]*src\s*=/.test(html));
  for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script[1]);
  console.log('Standalone scripts compile and offline launch markers passed.');
}
