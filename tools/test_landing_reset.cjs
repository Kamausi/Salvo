// Exercise the review harness with native movement. Stop at camera placement,
// before WebGL. No renderer, browser or simulated floor heights.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p));
const native=new WebAssembly.Module(read('src/assets/sim.wasm'));
const plans=vm.runInNewContext(read('src/environment/floorplan.js')+'\nSalvoRooms');
const harness=read('tools/test_environments.py').toString();
const script=name=>harness.split(name+' = """')[1].split('"""')[0];

function verify(map){
  const X=new WebAssembly.Instance(native).exports;
  X.sim_set_map(map);X.sim_set_mode(0);X.sim_set_rules(0);
  X.sim_init(17075,0,1,1,10000);
  X.sim_set_time_limit(0);
  const fracture=plans.fractureVersion(map);
  const floorplan=plans.install(X,{map,fracture,cascade:plans.cascadeVersion(map,fracture),floorplan:plans.revision});
  let eye;
  const stop=new Error('Camera placed');
  const ctx=vm.createContext({X,floorplan,F:new Float32Array(X.memory.buffer),views(){},
    camera:{position:{set(...xyz){eye=xyz;throw stop;}}}});
  const idle=vm.runInContext(script('IDLE_MOVE'),ctx)();
  const shot=vm.runInContext(script('SHOT'),ctx);
  function capture(landing,pose=idle){
    const [x,z]=map?[-2,15.45]:[0,16.15];
    assert.throws(()=>shot([x,z,0,0,0,52,landing,false,pose]),err=>err===stop);
    const expected=landing?floorplan.rooms.get(landing[0]).routes[landing[1]-1].at(-1):{x,y:0,z};
    assert(Math.hypot(eye[0]-expected.x,eye[2]-expected.z)<.06);
    assert(Math.abs(eye[1]-expected.y-1.62)<.002,'Standing eye changed at '+landing);
    return eye;
  }
  const marks=[];
  for(const room of floorplan.rooms.values())
    for(let i=1;i<room.levels.length;i++)marks.push([room.id,i]);
  assert.equal(marks.length,map?8:22);
  // Baseline the original single landing without a reset. Then revisit
  // every landing in reverse, alternating ground and stair captures.
  const first=capture(map?[8,2]:[12,1],null);
  const ground=capture(null);
  const eyes=marks.map(p=>capture(p));
  if(map===0)for(const id of [4,8,10,12,14,15,16,18,19,22])
    assert.deepEqual(capture([id,1]),eyes[marks.findIndex(([building])=>building===id)]);
  for(let i=marks.length-1;i>=0;i--){
    assert.deepEqual(capture(marks[i]),eyes[i]);
    assert.deepEqual(capture(null),ground);
  }
  assert.deepEqual(capture(map?[8,2]:[12,1]),first);
  console.log('Map',map,'repeatable standing cameras at',marks.length,'landings.');
}
verify(0);
verify(1);
