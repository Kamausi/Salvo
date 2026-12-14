// node tools/test_collapse.cjs — exercise the real local controller, two Wasm
// runtimes and Three.js instance buffers with no renderer or network.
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
const seed=1123;
const cx=b=>(b.x0+b.x1)/2,cz=b=>(b.z0+b.z1)/2;

function replay(batch){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(1);X.sim_set_mode(0);X.sim_set_rules(0);X.sim_spectate(0);
  X.sim_init(seed,0,1,1,30);X.sim_set_view(0);
  const plan=rooms.install(X,{map:1,fracture:1,floorplan:rooms.revision});
  const scene=new THREE.Scene();
  const digest=createHash('sha256'),events=[];
  const hp=i=>X.sim_sc_get(i,3);
  const row=i=>Array.from(new Float32Array(X.memory.buffer,X.sim_boxes()+28*i,7));
  const workshop=plan.rooms.get(10),shed=plan.rooms.get(4);
  const exposed=workshop.roofs[0],sheltered=shed.roofs[0];
  const deck=shed.parts.find(p=>p.role==='floor'&&p.x0<cx(sheltered)&&p.x1>cx(sheltered)&&
    p.z0<cz(sheltered)&&p.z1>cz(sheltered));
  assert.ok(deck&&deck.y0>2&&deck.h<sheltered.y0);
  // The upper rack reaches just under the south edge of this roof quarter.
  // The workshop's dispatch bench is under a wall-supported outer tile.
  const rack=shed.parts.find(p=>p.role==='rack'&&p.y0>=deck.h&&
    p.x0<sheltered.x1&&p.x1>sheltered.x0&&p.z0<sheltered.z1&&p.z1>sheltered.z0);
  const bench=workshop.parts.find(p=>p.role==='dispatch');
  assert.ok(rack&&bench&&X.sim_box_hp(rack.i)>0&&X.sim_box_hp(bench.i)>0);
  const neighbours=[deck,bench,...workshop.roofs.slice(1),...shed.roofs.slice(1)];
  const intact=()=>neighbours.map(p=>[row(p.i),X.sim_box_hp(p.i)]);
  const baseline=intact();
  let tick=0;
  const removals=[];
  const controller=destruction.create(R,X,scene,plan,seed,{
    // Capture native state at removal. Its slot can later become ground cover.
    stage(id,value){
      if(value===3&&id===rack.i)removals.push([tick,X.sim_box_hp(id),row(id)[1]]);
    }
  });
  // Identical human inputs. The second actor stands directly below a second
  // failing roof with an intact, load-bearing floor between them and the debris.
  X.sim_set_human(1,1,0,4,0,0,0,0,0,0,0,-1);
  X.sim_dbg_place(0,cx(exposed)+(exposed.x1-exposed.x0)/4,cz(exposed)+(exposed.z1-exposed.z0)/4,0);
  X.sim_dbg_place(1,cx(sheltered),cz(sheltered),0);
  const full=hp(1);
  function step(damage=[],move=0){
    X.sim_input_e(1,0,move,0,0,0,0,0,0,0,1);
    const start=X.sim_event_count();
    controller.beforeTick();
    for(const p of damage){
      const health=X.sim_box_hp(p.i);
      assert.ok(health>0);
      X.sim_sc_box_damage(p.i,health);
    }
    X.sim_tick();
    controller.afterTick(start);
    const end=X.sim_event_count();
    for(let j=start;j<end;j++){
      const event=Array.from(new Float32Array(X.memory.buffer,X.sim_events()+32*j,8));
      events.push([tick,event,controller.crushed(j)]);
    }
    const stats=controller.stats();
    assert.ok(stats.rubble.active<=stats.rubble.capacity&&stats.chips.active<=144&&stats.cover<=32);
    assert.equal(hp(1),full,'sheltered survivor was damaged');
    digest.update(JSON.stringify([X.sim_checksum()>>>0,hp(0),hp(1),stats,controller.cover()]));
    if(++tick%batch===0)X.sim_clear_events();
  }
  try {
    // Let spawn protection lapse. Break both roofs in the same native tick.
    for(let i=0;i<80;i++)step();
    assert.equal(hp(0),full);
    step([exposed,sheltered]);
    assert.equal(controller.stats().breaks,2);
    assert.ok(controller.stats().rubble.active>=2);
    assert.equal(hp(0),full,'damage must wait for the physical contact');
    for(let i=0;i<60;i++)step();
    const collapse=controller.stats();
    assert.equal(hp(0),0);
    assert.equal(collapse.crush.deaths,1);
    assert.equal(collapse.crush.hits,1);
    assert.ok(collapse.impacts>=2);
    assert.equal(collapse.detached,0);
    assert.equal(collapse.breaks,3,'expected two panels and a delayed rack failure');
    const broken=events.filter(([,e])=>e[0]===23&&e[2]===3);
    assert.deepEqual(broken.map(([,e])=>e[1]),[exposed.i,sheltered.i,rack.i]);
    const [impactTick,impact]=broken[2];
    assert.ok(impactTick>broken[1][0],'the rack must survive the initial roof loss');
    assert.ok(Math.abs(impact[3]-cx(rack))<1e-4&&Math.abs(impact[4]-(rack.y0+rack.h)/2)<1e-4&&
      Math.abs(impact[5]-cz(rack))<1e-4,'secondary event must originate at the upstairs rack');
    assert.equal(removals.length,1);
    assert.ok(removals[0][0]===impactTick&&removals[0][1]===0&&removals[0][2]<-50,
      'rack collision must be retired before native slot reuse');
    assert.deepEqual(intact(),baseline,'a neighbouring section or the shelter was damaged');
    const tagged=events.filter(e=>e[2]);
    assert.deepEqual(tagged.map(([,e])=>e.slice(0,3)),[[2,0,0],[3,0,0]]);
    assert.ok(tagged[0][0]>81&&tagged[0][0]===tagged[1][0]);
    const piles=controller.cover();
    assert.equal(piles.length,1);
    const pile=piles[0];
    assert.equal(pile.i,rack.i,'this fixture must exercise reuse of the retired rack slot');
    assert.ok(pile.h>=.7&&pile.h<=1.15&&pile.y0===0);
    assert.equal(X.sim_box_hp(pile.i),65);
    assert.ok(cx(pile)>exposed.x0&&cx(pile)<exposed.x1&&cz(pile)>exposed.z0&&cz(pile)<exposed.z1);
    // Walk straight into the new native collision, maintain the same input
    // across removal, then pass entirely through the old footprint.
    const startZ=pile.z1+1.35;
    X.sim_dbg_place(1,cx(pile),startZ,0);
    const z=()=>X.sim_sc_get(1,2);
    for(let i=0;i<32;i++)step([],-1);
    const stopZ=z();
    assert.ok(stopZ<startZ-.5&&stopZ>=pile.z1,'actor did not reach the near face of the rubble');
    for(let i=0;i<10;i++)step([],-1);
    assert.ok(Math.abs(z()-stopZ)<.01,'rubble did not block native movement');
    const beforeClear=controller.stats().breaks;
    assert.equal(beforeClear,collapse.breaks);
    step([pile],-1);
    assert.equal(controller.cover().length,0);
    assert.equal(controller.stats().breaks,beforeClear,'recycled slot was mistaken for a structural part');
    assert.equal(removals.length,1,'clearing a recycled slot broke the rack twice');
    assert.ok(row(pile.i)[1]<-50);
    // The full-width roof piece covers 1.59 m. At tick 30 the actor's
    // centre has crossed that span. Allow the capsule to clear its far edge.
    for(let i=0;i<30;i++)step([],-1);
    assert.ok(z()<=pile.z0+.01,'cleared passage still slows movement');
    for(let i=0;i<10;i++)step([],-1);
    assert.ok(z()<pile.z0-.3,'cleared breach still obstructs native movement');
    for(let i=0;i<290;i++)step();
    const end=controller.stats();
    assert.equal(end.rubble.active,0);
    assert.equal(end.chips.active,0);
    assert.equal(end.cover,0);
    assert.deepEqual(intact(),baseline);
    digest.update(JSON.stringify(events));
    return {checksum:digest.digest('hex'),tick,deathTick:tagged[1][0],impacts:end.impacts};
  } finally {
    controller.dispose();
    assert.equal(scene.children.length,0);
  }
}

// Exercise the real input segment, then native area-event delivery. Both
// queries must complete before any mutation of Rapier's collider collection.
function queries(){
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(1);x.sim_set_mode(0);x.sim_spectate(0);x.sim_init(seed,0,1,1,30);
  const plan=rooms.install(x,{map:1,fracture:1,floorplan:rooms.revision});
  const stages=new Map(),scene=new THREE.Scene();
  const d=destruction.create(R,x,scene,plan,seed,{stage:(id,value)=>stages.set(id,value)});
  const workshop=plan.rooms.get(10);
  const w=workshop.windows.find(w=>w.face==='+z');
  const far=plan.rooms.get(11), health=far.parts.map(p=>x.sim_box_hp(p.i));
  const stop=()=>{x.sim_clear_events();d.beforeTick();};
  try {
    for(let i=0;i<x.sim_ent_count();i++)x.sim_set_human(i,1,0,4,0,0,0,0,0,0,0,-1);
    x.sim_dbg_place(0,cx(w),cz(w)-2,0);
    x.sim_dbg_place(1,cx(w),cz(w)+.72,0);
    const original=x.sim_sc_get(1,3);
    stop();
    x.sim_input_e(0,0,0,0,0,1,0,1,0,-.075,.99718);
    x.sim_tick();d.afterTick(0);
    assert.ok(x.sim_sc_get(1,3)<original,"The second actor must be hit through the glass");
    assert.equal(d.stats().panes,1);
    assert.equal(stages.get(w.i),3);
    const ground=workshop.parts.filter(p=>p.role==="wall"&&p.y0===0);
    // At the centre of the room the short ends are in the inner zone,
    // the far side sits in the outer zone. The other building is untouched.
    const explode=(x0,z0,scale)=>{
      stop();
      const e=new Float32Array(x.memory.buffer,x.sim_events(),8);
      e.set([6,x0,1,z0,0,scale,0,0]);
      x.sim_net_set_events(1);
      d.afterTick(0);
    };
    explode(-21,-26.5,1);
    assert.ok(ground.some(p=>x.sim_box_hp(p.i)<=0),"blast did not breach a wall");
    assert.ok(ground.some(p=>x.sim_box_hp(p.i)>0&&x.sim_box_hp(p.i)<170),"outer falloff");
    explode(-23.85,-26.5,1.25);
    assert.ok(workshop.roofs.every(p=>x.sim_box_hp(p.i)<=0&&stages.get(p.i)===3));
    assert.ok(d.stats().detached>0);
    assert.ok(d.stats().rubble.active>0);
    assert.deepEqual(health,far.parts.map(p=>x.sim_box_hp(p.i)));
    for(let i=0;i<600;i++){stop();x.sim_tick();d.afterTick(0);}
    assert.equal(d.stats().rubble.active,0);
    assert.equal(d.stats().chips.active,0);
    assert.equal(d.stats().panes,1);
  }finally{d.dispose();}
}

(async()=>{

  await R.init();
  queries();
  const first=replay(1);
  assert.deepEqual(first,replay(6),'event batching changed collapse replay');
  console.log('Collapse, shelter, rubble obstruction and clearance, cleanup and replay passed',first);
})().catch(e=>{console.error(e);process.exitCode=1;});
