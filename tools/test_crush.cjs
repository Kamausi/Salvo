// node tools/test_crush.cjs — offline native player and Rapier contact tests.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../src/vendor/three-r128.js');
const context=vm.createContext({THREE,TextEncoder,TextDecoder,performance,console,
  fetch(){throw Error('Unexpected network request');}});
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const load=(file,name)=>vm.runInContext(read(file)+'\n'+name,context,{filename:file});
const R=load('vendor/rapier.js','SALVO_RAPIER');
const rubble=load('environment/rubble.js','SalvoRubble');
const crush=load('environment/crush.js','SalvoCrush');
const plans=load('environment/floorplan.js','SalvoRooms');
const wasm=new WebAssembly.Module(read('assets/sim.wasm'));

function game(mode=0) {
  const x=new WebAssembly.Instance(wasm).exports;
  x.sim_set_map(1);
  x.sim_set_mode(mode);
  x.sim_set_rules(0);
  x.sim_spectate(0);
  x.sim_init(1123,0,1,1,30);
  const layout=plans.install(x,{map:1,floorplan:plans.revision,fracture:1});
  const ent=(i,k)=>new Float32Array(x.memory.buffer,x.sim_ents()+4*i*x.sim_ent_stride(),x.sim_ent_stride())[k];
  const events=()=>new Float32Array(x.memory.buffer,x.sim_events(),x.sim_event_count()*8);
  const tags=[];
  const contact=crush.create(x,(index,slot,amount)=>{
    const row=events().subarray(index*8,index*8+8);
    assert(row[0]===2 || row[0]===3);
    assert.equal(row[1],slot);
    assert.equal(row[2],slot);
    assert.equal(row[0]===2?row[5]:tags.at(-1).amount,amount);
    tags.push({tick:x.sim_tick_count(),type:row[0],slot,amount});
  });
  return {x,layout,contact,ent,events,tags};
}

function probe() {
  const {x,layout,contact,ent,tags}=game();
  const hp=()=>x.sim_sc_get(0,3);
  const {cx,cz}=layout.rooms.get(4).box;
  x.sim_dbg_place(0,cx,cz,0);
  x.sim_set_human(1,1,0,4,0,0,0,0,0,0,0,-1);
  function step(low,...sweeps) {
    x.sim_clear_events();
    x.sim_input2_e(0,+low,0,0,0,0);
    x.sim_input_e(0,0,0,0,0,0,0,0,0,0,1);
    contact.beginTick();
    for(const args of sweeps) contact.sweep(...args);
    contact.endTick();
    x.sim_tick();
  }
  const box=(y,dx=0,dz=0,w=.5,h=w)=>({
    x0:cx+dx-w/2,x1:cx+dx+w/2,z0:cz+dz-w/2,z1:cz+dz+w/2,y0:y,h:y+h
  });
  const medium=(id,kind='concrete')=>[box(1.84),box(1.75),5,id,kind];
  for(let k=0;k<80;k++)step(false);
  step(false,[box(1.84),box(1.75),1,1,'metal'],[box(1.75),box(1.75),8,2,'metal'],
       [box(1.84,0,0,.14),box(1.75,0,0,.14),19,3,'concrete']);
  // Diagonal corner skims, a path passing above the head, and a sweep
  // stopped by the existing deck over the shed must leave health unchanged.
  step(false,[box(1.87,.48,.48),box(1.7,.48,.48),6,4,'concrete'],
       [box(1.87,-2,.1),box(1.65,.1,-2),6,5,'concrete'],
       [box(3),box(1.65,2),6,6,'concrete'],
       [box(5),box(1.55),10,7,'concrete']);
  assert.equal(contact.stats().sheltered,1);
  for(let k=0;k<18;k++)step(true);
  assert(ent(0,21)<1.35,'Native crouch did not engage');
  step(true,medium(8));
  assert.equal(hp(),100);
  assert.equal(tags.length,0);
  // Same key crossing the actual crouched head later can still connect.
  step(true,[box(1.23),box(1.14),5,8,'wood']);
  const wood=100-hp();
  assert(wood>0 && wood<25);
  step(false); step(true); // Rising edge toggles back to standing.
  for(let k=0;k<18;k++)step(false);
  const before=hp();
  assert(ent(0,21)>1.7);
  step(false,medium(8));
  assert.equal(hp(),before,'A moving piece hit the same player twice');
  // Simultaneous pieces resolve once. The intermediate contact has
  // neither endpoint overlapping the actor.
  step(false,medium(9,'wood'),[box(1.87,-1),box(1.60,1),5,10,'concrete']);
  const concrete=before-hp();
  assert(concrete>wood && concrete<50);
  assert.equal(contact.stats().hits,2);
  step(false,medium(9,'wood'),medium(10));
  assert.equal(contact.stats().hits,2);
  assert.equal(hp(),before-concrete);
  step(false,[box(1.83,0,0,1.6,.16),box(1.75,0,0,1.6,.16),4.8,11,'concrete']);
  assert.equal(hp(),0);
  assert.equal(ent(0,7),0);
  assert.deepEqual(tags.map(t=>t.type),[2,2,2,3]);
}

function immunity() {
  // Payload has a protected opening phase. The native mode must get
  // the final decision even if debris makes a geometrically valid hit.
  const {x,layout,contact,tags}=game(18);
  const {cx,cz}=layout.rooms.get(4).box;
  x.sim_dbg_place(0,cx,cz,0);
  const slab=y=>({x0:cx-1,x1:cx+1,z0:cz-1,z1:cz+1,y0:y,h:y+.16});
  x.sim_clear_events();
  contact.beginTick();
  contact.sweep(slab(1.85),slab(1.7),6,1,'concrete');
  contact.endTick();
  x.sim_tick();
  assert.equal(contact.stats().contacts,1);
  assert.equal(contact.stats().hits,0);
  assert.equal(tags.length,0);
  assert.equal(x.sim_sc_get(0,3),100);
}

// Drop real roof cells over both teams before spawn protection expires.
// Compare identical simulation ticks under different render drain intervals.
function replay(group) {
  const {x,contact,ent,events,tags}=game();
  assert.equal(x.sim_is_bot(1),1);
  const world=new R.World({x:0,y:-9.81,z:0});
  world.timestep=1/60;
  world.createCollider(R.ColliderDesc.cuboid(35,.15,35).setTranslation(0,-.15,0)
    .setCollisionGroups(0x00010004));
  const debris=rubble.create(R,world,new THREE.Scene(),{sweep:contact.sweep});
  const sums=[],returns=[];
  try {
    for(let i=0;i<2;i++) {
      const a=ent(i,0), b=ent(i,2);
      const slab={role:'roof',x0:a-3,x1:a+3,z0:b-3,z1:b+3,y0:3,h:3.16};
      assert.equal(debris.spawn(slab,{x:a,y:3,z:b},1123+i,'concrete'),9);
    }
    for(let tick=0;tick<260;tick++) {
      if(tick%group===0)x.sim_clear_events();
      const first=x.sim_event_count();
      contact.beginTick();
      debris.beforeStep();
      world.step();
      debris.afterStep();
      contact.endTick();
      x.sim_tick();
      const ev=events();
      for(let p=first*8;p<ev.length;p+=8) if(ev[p]===4) returns.push([ev[p+1],tick]);
      sums.push(x.sim_checksum());
    }
    for(let i=0;i<2;i++) {
      const own=tags.filter(t=>t.slot===i);
      assert.deepEqual(own.map(t=>t.type),[2,3]);
      assert.equal(own[0].amount,130,'Native spawn protection');
      assert.equal(ent(i,7),1);
      assert.equal(ent(i,14),0);
      assert.equal(ent(i,15),1);
      assert.equal(x.sim_sc_team_score(i),0);
    }
    assert.deepEqual(returns.map(([id])=>id),[0,1]);
    assert.equal(contact.stats().deaths,2);
    return {sums,tags,returns,stats:contact.stats()};
  } finally {
    debris.dispose();
    world.free();
  }
}
(async()=>{
  await R.init();
  probe();
  immunity();
  assert.deepEqual(replay(1),replay(6));
  console.log('Debris: swept contacts, shelter, crouch, size, speed, Payload immunity, both teams, native damage events, respawns and replay passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
