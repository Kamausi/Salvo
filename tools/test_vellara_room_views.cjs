// Exercise --vellara-rooms up to camera placement. No browser or renderer.
'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),vm=require('node:vm');
const checkSight=require('./standing_sight.cjs');
const plans=vm.runInNewContext(fs.readFileSync(require.resolve('../src/environment/floorplan.js'),'utf8')+'\nSalvoRooms');
const native=new WebAssembly.Module(fs.readFileSync(require.resolve('../src/assets/sim.wasm')));

// Read the actual capture plan and controller. Only the unused browser
// import is substituted so CI can run this with standard Python and Node.
const {marks,shot,idle,upper}=JSON.parse(execFileSync('python3',['-B','-c',`
import json, sys
from types import SimpleNamespace
sys.modules['playwright.sync_api'] = SimpleNamespace(sync_playwright=None)
from test_environments import SHOT, IDLE_MOVE, vellara_rooms, vellara_crafts, vellara_landings
from upper_review import BEDROOM_VIEWS, REVERSE_VIEWS
upper = [[m.building, m.level, *m.waypoints, m.feet]
         for views in (BEDROOM_VIEWS, REVERSE_VIEWS) for m in views.values()]
print(json.dumps(dict(marks=vellara_rooms()+vellara_crafts()+vellara_landings(), shot=SHOT, idle=IDLE_MOVE, upper=upper)))
`],{cwd:__dirname}));

assert.equal(marks.length,67);
assert.equal(new Set(marks.map(([name])=>name)).size,marks.length,'Duplicate still name');
assert.equal(marks.filter(([name])=>name.startsWith('room-')).length,40);
// The two close studies of the rail stop at a different position from
// the wide bedroom shots. As in upper_review.py these are measured feet.
for(const [id,sign] of [[10,-1],[11,1]]){
  upper.push([id,1,20*sign,13.9*sign,20.82*sign,10.22*sign,[20.8197*sign,3.1,10.2227*sign]]);
}

for(const mode of [0,15])for(const layout of [{},{fracture:2},{fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(native).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_set_rules(0);
  X.sim_init(17075,0,1,1,10000);X.sim_set_time_limit(0);
  const floorplan=plans.install(X,{map:0,floorplan:plans.revision,...layout});
  const m=new Float32Array(X.memory.buffer,X.sim_move_buf(),33);
  const boxes=new Float32Array(X.memory.buffer,X.sim_boxes(),7*X.sim_box_count());
  const before=boxes.slice();
  const stop=new Error('Camera placed');
  let eye;
  const ctx=vm.createContext({X,floorplan,F:new Float32Array(X.memory.buffer),views(){},
    camera:{position:{set(...xyz){eye=xyz;throw stop;}}}});
  const pose=vm.runInContext(idle,ctx)(),place=vm.runInContext(shot,ctx);
  for(const [name,coords,fov] of marks){
    const tag=name+' mode '+mode+' fracture '+(layout.fracture||0);
    const landing=name.startsWith('room-')?coords.slice(0,6):null;
    assert.equal(coords.length,landing?9:5,tag);
    assert(coords.every(Number.isFinite)&&fov>=25&&fov<=65,tag+' camera');
    const [x,z,...target]=coords.slice(-5);
    const feet=landing?upper.find(row=>landing.every((v,i)=>v===row[i]))?.[6]:[x,0,z];
    assert(feet,tag+' missing measured upper pose');
    assert.throws(()=>place([x,z,...target,fov,landing,false,pose]),err=>err===stop,tag);
    X.sim_get_move(0);
    assert(m[26]&&m[6]&&!m[7]&&Math.abs(m[8]-1.8)<.001,tag+' lost standing pose');
    assert(Math.hypot(...feet.map((v,i)=>m[i]-v))<.002,tag+' camera left its mark');
    assert(Math.hypot(eye[0]-m[0],eye[1]-m[1]-1.62,eye[2]-m[2])<.002,tag+' eye height');
    const floor=Math.fround(feet[1]);
    if(landing){
      const room=floorplan.rooms.get(landing[0]);
      assert(room.parts.some(p=>p.role==='floor'&&Math.fround(p.h)===floor&&
        p.x0<=m[0]&&p.x1>=m[0]&&p.z0<=m[2]&&p.z1>=m[2]),tag+' missing floor');
    }
    // standing_sight measures the player cylinder from y=0. Translate
    // the native solids, eye and aim together so lower floors stay below it.
    const local=boxes.slice();
    for(let i=0;i<local.length;i+=7){local[i+1]-=floor;local[i+4]-=floor;}
    const relative=([a,b,c])=>[a,b-floor,c];
    checkSight(local,relative(eye),relative(target),tag);
  }
  assert.deepEqual(boxes,before,'Room review changed native collision');
}
console.log(marks.length+' Vellara room and detail views passed standing, floor and sight checks in both modes and three layouts.');
