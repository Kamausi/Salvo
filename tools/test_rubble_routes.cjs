#!/usr/bin/env node
// Run offline with node tools/test_rubble_routes.cjs. Both trials use the
// same settled scene and the same Classic player, without a renderer.
'use strict';
const assert=require('node:assert/strict');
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
const seed=1123,cx=b=>(b.x0+b.x1)/2,cz=b=>(b.z0+b.z1)/2;

function exercise(map,cascade=1,lastSide=false){
  const town=map===0,x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(map);x.sim_set_mode(0);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(seed,0,1,1,10000);x.sim_set_time_limit(0);x.sim_set_view(0);
  const plan=rooms.install(x,{map,floorplan:rooms.revision,fracture:rooms.fractureVersion(map),cascade});
  assert.equal(plan.cascade,cascade);
  for(let i=0;i<x.sim_ent_count();i++)x.sim_set_human(i,1,0,4,0,0,0,0,0,0,0,-1);
  const room=plan.rooms.get(town?16:10),scene=new THREE.Scene();
  const d=destruction.create(R,x,scene,plan,seed);
  function breakBox(p){
    const hp=x.sim_box_hp(p.i);
    assert(hp>0,'Inactive box '+p.i);
    x.sim_sc_box_damage(p.i,hp);
  }
  const dx=town?0:-1,dz=town?1:0;
  function step(walk=false,jump=false,clear=null){
    x.sim_clear_events();
    x.sim_input2_e(0,0,0,0,0,0);
    x.sim_input_e(0,walk?dx:0,walk?dz:0,+jump,0,0,0,0,dx,0,dz);
    d.beforeTick();
    if(clear)breakBox(clear);
    x.sim_tick();
    d.afterTick(0);
  }
  try{
    // Reproduce the street capture: fail the bearings once, then let the
    // support graph, gravity and native slot recycling determine the piles.
    x.sim_clear_events();
    const ground=room.parts.filter(p=>!p.y0&&(p.role==='wall'||p.role==='divider'));
    const kept=lastSide&&ground.find(p=>p.face==='-x');
    if(lastSide)assert(kept);
    const wallState=()=>[x.sim_box_hp(kept.i),...new Float32Array(x.memory.buffer,x.sim_boxes()+28*kept.i,7)];
    const initial=kept&&wallState();
    for(const p of ground)if(p!==kept)breakBox(p);
    d.afterTick(0);
    assert(room.roofs.some(p=>d.queued(p.i)),'Roof did not enter staged release');
    for(let i=0;i<378;i++)step();
    const settled=d.stats(),piles=d.cover();
    assert.equal(settled.pending+settled.rubble.active+settled.chips.active,0);
    assert(settled.impacts>0&&settled.rubble.settled===piles.length);
    // Market's east corner on the -Z frontage and the dock's west corner
    // on +Z have clear landing space. Select by footprint, never slot ID.
    const b=room.box,edge=town?b.z0:b.z1;
    const p=piles.find(q=>q.z0<edge&&q.z1>edge&&(town?cx(q)>b.cx:cx(q)<b.cx));
    assert(p,'Missing street-facing rubble at '+room.name);
    assert.equal(p.material,town?'concrete':'metal');
    assert(p.y0===0&&p.h>.65&&p.h<1.1);
    assert.equal(x.sim_box_hp(p.i),65);
    const bounds=()=>new Float32Array(x.memory.buffer,x.sim_boxes()+28*p.i,6);
    const original=[p.x0,0,p.z0,p.x1,p.h,p.z1];
    bounds().forEach((v,i)=>assert(Math.abs(v-original[i])<.00001,'Native box disagrees with pile'));
    // Inspect only the live draw range: the batch retains old storage after
    // the last visible vertex. The collision top must match the visible crest.
    function crest(){
      const g=scene.getObjectByName('Settled cover').geometry,v=g.attributes.position;
      let top=0;
      for(let i=0;i<g.drawRange.count;i++){
        if(v.getX(i)>=p.x0-.00001&&v.getX(i)<=p.x1+.00001&&
           v.getZ(i)>=p.z0-.00001&&v.getZ(i)<=p.z1+.00001)top=Math.max(top,v.getY(i));
      }
      return top;
    }
    assert(Math.abs(crest()-p.h)<.00001);

    x.sim_get_move(0);
    const m=new Float32Array(x.memory.buffer,x.sim_move_buf(),33),idle=m.slice();
    const near=town?p.z0:-p.x1,far=town?p.z1:-p.x0,side=town?cx(p):cz(p);
    const along=()=>dx*m[0]+dz*m[2],hp=x.sim_sc_get(0,3);
    function advance(jump=false,clear=null){
      step(true,jump,clear);
      x.sim_get_move(0);
      assert.equal(x.sim_sc_get(0,3),hp);
      assert(m[26]&&!m[7]&&!m[21]&&m[8]>1.79,'Player changed posture or climbed a ladder');
      assert(Math.abs((town?m[0]:m[2])-side)<.001,'Player went around the pile');
    }
    function approach(){
      // Restore the original velocity and stance only before each trial.
      // No placements or pose overrides from here through the landing.
      m.set(idle);x.sim_set_move(0);
      x.sim_dbg_place(0,town?side:p.x1+1.3,town?p.z0-1.3:side,0);
      const trace=[];
      for(let i=0;i<60;i++){
        advance();
        assert(m[6]&&!m[13]&&Math.abs(m[1])<.001,'Walking stepped over settled rubble');
        trace.push(along());
      }
      assert(trace.at(-1)-trace[0]>.9,'Approach blocked before reaching the pile');
      for(const v of trace.slice(-30))assert(Math.abs(near-v-.32)<.001,'Player slipped through cover');
      return trace;
    }

    const blocked=approach();
    let mantle=0,standing=0,landed=0;
    for(let tick=1;tick<=90;tick++){
      advance(tick===1); // One ordinary jump input at the blocked position.
      if(m[13]>0)mantle++;
      if(!m[13]&&m[6]&&along()>near&&along()<far){
        assert(Math.abs(m[1]-p.h)<.001,'Feet missed the support surface');
        standing++;
      }
      if(along()>far+.4&&m[6]&&!m[13]&&Math.abs(m[1])<.001){landed=tick;break;}
    }
    assert(mantle&&standing>=5&&landed,'No complete mantle and landing');
    assert.equal(x.sim_box_hp(p.i),65);
    assert.deepEqual(d.cover(),piles);
    assert.deepEqual(approach(),blocked,'Second approach changed before clearance');
    let crossed=0;
    for(let tick=1;tick<=60;tick++){
      advance(false,tick===1?p:null); // Keep walking across the removal event.
      assert(!m[13]&&m[6]&&Math.abs(m[1])<.001,'Unexpected climb on cleared route');
      if(along()>far+.4){crossed=tick;break;}
    }
    assert(crossed>0&&crossed<landed,'Cleared lane did not reopen to walking');
    assert.equal(x.sim_box_hp(p.i),0);
    assert(bounds()[4]<0,'Cleared pile retained native collision');
    assert.equal(crest(),0,'Cleared pile retained visible triangles');
    assert.equal(d.stats().breaks,settled.breaks,'Recycled ID broke a second wall');
    assert.deepEqual(d.cover(),piles.filter(q=>q.i!==p.i),'Neighbouring cover changed');
    if(kept){
      assert(!piles.some(q=>q.i===kept.i),'Live facade slot reused as rubble');
      assert.deepEqual(wallState(),initial,'Clearing rubble affected the standing wall');
    }
    console.log(room.name,{cascade,lastSide,id:p.i,height:+p.h.toFixed(3),standoff:+(near-blocked.at(-1)).toFixed(3),
      mantleTicks:mantle,standingTicks:standing,landingTick:landed,clearedCrossingTick:crossed});
  }finally{
    d.dispose();
    assert.equal(scene.children.length,0);
  }
}

(async()=>{
  await R.init();
  exercise(0,2,true);
  exercise(0,2);
  exercise(0);
  exercise(1);
})().catch(e=>{console.error(e);process.exitCode=1;});
