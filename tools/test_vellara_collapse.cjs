// node tools/test_vellara_collapse.cjs — offline, real Classic and Rapier WASM.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../src/vendor/three-r128.js');
const context=vm.createContext({THREE,TextEncoder,TextDecoder,performance,console,
  fetch(){throw Error('Unexpected network request');}});
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const load=(file,name)=>vm.runInContext(read(file)+'\n'+name,context,{filename:file});
const R=load('vendor/rapier.js','SALVO_RAPIER');
for(const name of ['support','crush','fragments','rubble','wreckage'])
  load('environment/'+name+'.js','void 0');
const rooms=load('environment/floorplan.js','SalvoRooms');
const destruction=load('environment/destruction.js','SalvoDestruction');
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const seed=1123,header={map:0,fracture:rooms.fractureVersion(0),floorplan:rooms.revision};

function start(mode){
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(0);x.sim_set_mode(mode);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(seed,0,1,1,10000);x.sim_set_time_limit(0);x.sim_set_view(0);
  return x;
}

function capacity(){
  // Holdout adds four obstacles. Fill the remaining script slots and verify
  // that even the last one is distinct from the first query-only pane.
  const x=start(15);
  assert.equal(rooms.fractureVersion(0),3);
  assert.throws(()=>rooms.install(x,{...header,fracture:1}),/Unknown structural layout/);
  const plan=rooms.install(x,header);
  assert.equal(x.sim_box_count(),678);
  const add=i=>x.sim_sc_box_add(i-13,0,.2,.2,15,16,20);
  for(let i=0;i<22;i++)assert.equal(add(i),678+i);
  assert.equal(add(22),-1);
  assert.equal(x.sim_box_count(),700);
  const panes=[...plan.rooms.values()].flatMap(r=>r.windows.map(w=>w.i));
  assert.equal(new Set(panes).size,28);
  assert.ok(panes.every(i=>i>=700&&i<1024));
  // A whole-town teardown floods the 512-event buffer in tick one.
  // Keep it full into tick two. The last tower has no event slots left.
  const scene=new THREE.Scene();
  const controller=destruction.create(R,x,scene,plan,seed);
  try{
    x.sim_clear_events();
    const tower=plan.rooms.get(25);
    const last=new Set([...tower.parts,...tower.roofs].map(p=>p.i));
    for(const final of [false,true]){
      const first=x.sim_event_count();
      controller.beforeTick();
      for(const id of plan.shellIds)if(last.has(id)===final)x.sim_sc_box_damage(id,x.sim_box_hp(id));
      x.sim_tick();
      assert.equal(x.sim_event_count(),512);
      controller.afterTick(first);
      if(!final)assert.equal(controller.stats().breaks,plan.shellIds.size-last.size);
    }
    const s=controller.stats();
    assert.equal(s.breaks,plan.shellIds.size);
    assert.equal(s.panes,28);
    assert.equal(s.rubble.active,s.rubble.capacity);
    for(let i=678;i<700;i++)assert.equal(x.sim_box_hp(i),20);
  }finally{controller.dispose();}
}

function checkFurniture(parts,windows){
  const overlap=(a,b,axis)=>Math.min(a[axis+'1'],b[axis+'1'])-Math.max(a[axis+'0'],b[axis+'0']);
  for(const p of parts.filter(p=>p.role==='cabinet')){
    for(const w of windows){
      if(p.face!==w.face||p.h<=w.y0||p.y0>=w.h)continue;
      assert.ok(overlap(p,w,w.face.endsWith('x')?'z':'x')<=0,'Cabinet blocks pane '+w.i);
    }
    for(const b of parts){
      if(b===p||Math.min(p.h,b.h)-Math.max(p.y0,b.y0)<.00001)continue;
      assert.ok(Math.min(overlap(p,b,'x'),overlap(p,b,'z'))<.00001,'Cabinet intersects '+b.i);
    }
  }
}

function replay(batch,cascade){
  const x=start(0),plan=rooms.install(x,cascade?{...header,cascade}:header);
  assert.equal(x.sim_box_count(),674);
  assert.equal(plan.rooms.size,22);
  const fixed=[...plan.rooms.values()].flatMap(r=>[...r.parts,...r.roofs]);
  assert.equal(fixed.length,590);
  assert.equal(fixed.filter(p=>p.role==='cabinet').length,32);
  for(const p of fixed)assert.ok(x.sim_box_hp(p.i)>0,'Missing durability for '+p.role+' '+p.i);
  for(let i=0;i<x.sim_ent_count();i++)x.sim_set_human(i,1,0,4,0,0,0,0,0,0,0,-1);
  const scene=new THREE.Scene(),digest=createHash('sha256'),gone=new Set();
  let tick=0,panes=0,secondary=0;
  const controller=destruction.create(R,x,scene,plan,seed,{
    stage(id,value){
      if(value!==3)return;
      // Removed slots can be reused for cover. The old owner stays gone.
      assert.ok(!gone.has(id),'Repeated removal of owner '+id);
      if(plan.shellIds.has(id)){
        assert.equal(x.sim_box_hp(id),0,'Native collider still live for '+id);
      }
      gone.add(id);
    }
  });
  function step(lost=[]){
    const first=x.sim_event_count();
    controller.beforeTick();
    for(const p of lost)x.sim_sc_box_damage(p.i,x.sim_box_hp(p.i));
    x.sim_tick();
    controller.afterTick(first);
    const n=x.sim_event_count()-first,s=controller.stats();
    assert.ok(x.sim_box_count()<=674,'Settled cover consumed a reserved slot');
    assert.ok(s.rubble.active<=s.rubble.capacity&&s.chips.active<=144&&s.cover<=32);
    digest.update(JSON.stringify([x.sim_checksum()>>>0,s,controller.cover(),n]));
    digest.update(new Float32Array(x.memory.buffer,x.sim_events()+32*first,8*n));
    if(++tick%batch===0)x.sim_clear_events();
  }
  try{
    for(const r of plan.rooms.values()){
      checkFurniture(r.parts,r.windows);
      const roof=r.roofs[0],before=controller.stats();
      assert.equal(r.roofs.length,1);
      const base=r.parts.filter(p=>p.y0===0&&(p.role==='wall'||p.role==='divider'));
      const neighbours=fixed.filter(p=>p.i>roof.i);
      const intact=()=>neighbours.map(p=>x.sim_box_hp(p.i));
      const original=intact();
      step(base);
      let elapsed=1;
      const cabinets=r.parts.filter(p=>p.role==='cabinet'&&p.y0===0);
      assert.ok(cabinets.every(p=>!gone.has(p.i)));
      if(cascade){
        assert.ok(controller.queued(roof.i)&&!gone.has(roof.i)&&!gone.has(r.id));
        assert.ok(x.sim_box_hp(roof.i)>0,'Scheduled roof lost collision in '+r.name);
        while(controller.stats().pending && elapsed<=48){step();elapsed++;}
        assert.equal(controller.stats().pending,0,'Broken release queue in '+r.name);
      }
      assert.ok(gone.has(roof.i)&&gone.has(r.id),'Suspended roof in '+r.name);
      assert.ok(r.windows.every(w=>gone.has(w.i)),'Suspended glass in '+r.name);
      panes+=r.windows.length;
      assert.equal(controller.stats().panes,panes);
      assert.ok(controller.stats().detached>before.detached,'No support failure in '+r.name);
      // A floor-mounted tread or cabinet can stand by itself. Cabinets may
      // subsequently fail from real fragment impacts, never from roof loss alone.
      for(const p of r.parts)if(!gone.has(p.i))
        assert.ok(p.y0===0&&['step','cabinet'].includes(p.role),'Unsupported '+p.role+' in '+r.name);
      for(let i=elapsed;i<125;i++)step();
      secondary+=cabinets.filter(p=>gone.has(p.i)).length;
      assert.ok(controller.stats().impacts>before.impacts,'No fragment contacts in '+r.name);
      assert.deepEqual(intact(),original,'Damage leaked from '+r.name);
    }
    for(let i=0;i<380;i++)step();
    const end=controller.stats();
    assert.ok(secondary>0,'No delayed cabinet impact');
    assert.equal(end.breaks,fixed.filter(p=>gone.has(p.i)).length);
    assert.equal(end.panes,28);
    assert.equal(end.cover,32);
    for(const p of controller.cover()){
      assert.ok(gone.has(p.i),'Settled cover did not reuse an empty slot');
      assert.equal(x.sim_box_hp(p.i),65);
    }
    assert.equal(end.rubble.dropped+end.rubble.evicted,0);
    assert.equal(end.rubble.active+end.chips.active,0);
    return {tick,breaks:end.breaks,detached:end.detached,panes,secondary,impacts:end.impacts,
      peak:end.rubble.peak,cover:end.cover,checksum:digest.digest('hex')};
  }finally{
    controller.dispose();
    assert.equal(scene.children.length,0);
  }
}

(async()=>{
  await R.init();
  capacity();
  for(const cascade of [2,1,undefined]){
    const result=replay(1,cascade);
    assert.deepEqual(result,replay(5,cascade),'Event batching changed the Old Town replay');
    console.log('Vellara collapse passed for 22 buildings',{cascade,...result});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
