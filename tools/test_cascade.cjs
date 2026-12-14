// node tools/test_cascade.cjs — deterministic staged release in both local districts.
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
const cx=p=>(p.x0+p.x1)/2,cz=p=>(p.z0+p.z1)/2;
function setup(map,{x=new WebAssembly.Instance(sim).exports,mode=0,team=1,legacy=false,cascade=1}={}){
  x.sim_set_map(map);x.sim_set_mode(mode);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(seed,team-1,team,1,10000);x.sim_set_time_limit(0);x.sim_set_view(0);
  const header={map,fracture:rooms.fractureVersion(map),floorplan:rooms.revision};
  assert.throws(()=>rooms.install(x,{...header,cascade:2,fracture:map?1:2}),/Unknown structural dynamics/);
  assert.throws(()=>rooms.install(x,{...header,cascade:3}),/Unknown structural dynamics/);
  assert.throws(()=>rooms.install(x,{...header,fracture:undefined,cascade:1}),/Unknown structural dynamics/);
  const plan=rooms.install(x,legacy?header:{...header,cascade});
  return {x,plan};
}
const park=(x,i)=>x.sim_set_human(i,1,0,4,0,0,0,0,0,0,0,-1);

// This fixture removes only ground bearings. The entire upper structure
// shares a common origin, making the release schedule independently testable.
const delay=p=>Math.max(1,Math.min(48,Math.round(p.y0*.065*60)));
const bearings=room=>room.parts.filter(p=>!p.y0&&['wall','divider'].includes(p.role));
function exercise(map,{batch=1,interrupt=false,stop=false,overflow=false,shield=false,restart}={}){
  const {x,plan}=setup(map,restart);
  for(let i=0;i<x.sim_ent_count();i++)park(x,i);
  const room=plan.rooms.get(map?4:24),neighbour=plan.rooms.get(room.id+1);
  const low=bearings(room),raised=[...room.parts,...room.roofs].filter(p=>p.y0>0);
  const deck=raised.find(p=>p.role==='floor'),roof=room.roofs[0];
  const scene=restart?.scene||new THREE.Scene(),removed=new Map(),warnings=[],strains=[],changes=[];
  let tick=0,contacts=0,early=-1;
  const row=id=>Array.from(new Float32Array(x.memory.buffer,x.sim_boxes()+28*id,7));
  const state=p=>[x.sim_box_hp(p.i),...row(p.i)];
  const original=new Map(raised.map(p=>[p.i,state(p)]));
  const intact=()=>[...neighbour.parts,...neighbour.roofs].map(state);
  const protectedBefore=intact(),hash=createHash('sha256');
  assert.equal(plan.cascade,1);
  const d=destruction.create(R,x,scene,plan,seed,{
    warn(){warnings.push(tick);},
    sound(p,kind){if(kind==='strain')strains.push(tick);},
    landing(p,speed,volume){
      assert.ok([p.x,p.y,p.z,speed,volume].every(Number.isFinite)&&speed>0&&volume>0);
      contacts++;
    },
    stage(id,stage){
      if(id===roof.i)changes.push([tick,stage]);
      if(stage!==3)return;
      assert.ok(!removed.has(id),'duplicate final stage for '+id+' at tick '+tick);
      if(plan.shellIds.has(id)){
        assert.equal(x.sim_box_hp(id),0,'native durability still live '+id);
        assert.ok(row(id)[1]<-50,'native collider still active '+id);
      }
      removed.set(id,tick);
      hash.update(JSON.stringify([tick,id,stage]));
    }
  });
  x.sim_dbg_place(0,cx(deck),cz(deck),0);
  const health=x.sim_sc_get(0,3);
  function step(direct=[],crack=false){
    const first=x.sim_event_count();
    tick++;d.beforeTick();
    if(crack)x.sim_sc_box_damage(roof.i,Math.ceil(x.sim_box_hp(roof.i)*.6));
    for(const id of direct){
      assert.ok(x.sim_box_hp(id)>0,'inactive target '+id);
      x.sim_sc_box_damage(id,x.sim_box_hp(id));
    }
    x.sim_tick();d.afterTick(first);
    const s=d.stats(),end=x.sim_event_count();
    assert.equal(s.tick,tick);
    assert.ok(s.rubble.active<=s.rubble.capacity&&s.chips.active<=s.chips.capacity&&s.cover<=32);
    assert.ok(s.breaks+s.pending<=plan.shellIds.size);
    hash.update(JSON.stringify([x.sim_checksum()>>>0,s,d.cover(),end-first]));
    hash.update(new Float32Array(x.memory.buffer,x.sim_events()+32*first,8*(end-first)));
    if(tick%batch===0)x.sim_clear_events();
  }
  try{
    if(shield){
      assert.ok(cx(deck)>roof.x0&&cx(deck)<roof.x1&&cz(deck)>roof.z0&&cz(deck)<roof.z1);
      step([roof.i]);
      for(let n=0;n<70;n++)step();
      assert.equal(removed.get(roof.i),1);
      assert.deepEqual(state(deck),original.get(deck.i));
      assert.deepEqual(warnings,[],'intact floor must suppress overhead warning');
      assert.equal(x.sim_sc_get(0,3),health);
      return;
    }
    step(low.map(p=>p.i));
    assert.equal(d.stats().breaks,low.length);
    assert.equal(d.stats().detached,raised.length);
    assert.equal(d.stats().pending,raised.length);
    assert.deepEqual(warnings,[1],'overhead failure needs one early warning');
    assert.ok(low.every(p=>removed.get(p.i)===1));
    const expected=p=>p===roof&&early>0?early:1+delay(p);
    while(tick<=1+delay(roof)){
      let pending=0;
      for(const p of raised){
        const wait=tick<expected(p);
        assert.equal(d.queued(p.i),wait,'wrong release state '+p.i+' at '+tick);
        if(wait){
          pending++;
          assert.ok(!removed.has(p.i));
          const before=original.get(p.i);
          if(interrupt&&tick===2&&p===roof){
            assert.ok(x.sim_box_hp(p.i)>0&&x.sim_box_hp(p.i)<before[0]);
            assert.deepEqual(row(p.i),before.slice(1));
          }else assert.deepEqual(state(p),before,'waiting part moved '+p.i);
        }else assert.equal(removed.get(p.i),expected(p),'out of sequence '+p.i);
      }
      assert.equal(d.stats().pending,pending);
      if(!overflow)assert.deepEqual(intact(),protectedBefore);
      if(stop&&tick===4){
        assert.ok(pending>0&&d.queued(deck.i)&&d.queued(roof.i));
        return {x,scene};
      }
      if(!pending)break;
      if(overflow&&tick===1){
        // Fill the shared native event buffer with the rest of Old Town.
        // The direct hit in the next tick has no event slot of its own.
        const others=[...plan.rooms.values()].filter(r=>r!==room);
        step(others.flatMap(r=>[...r.parts,...r.roofs].map(p=>p.i)));
        assert.equal(x.sim_event_count(),512);
        assert.equal(d.stats().rubble.active,d.stats().rubble.capacity);
      }else if(interrupt&&tick===1){
        step([],true);
        assert.equal(changes.length,1);
        assert.ok(changes[0][1]>0&&changes[0][1]<3);
      }else if((interrupt||overflow)&&tick===2){
        early=tick+1;
        step([roof.i]);
        assert.equal(removed.get(roof.i),early);
        if(overflow)assert.equal(x.sim_event_count(),512);
      }else step();
    }
    assert.equal(d.stats().pending,0);
    assert.equal(removed.get(room.id),Math.max(...room.roofs.map(expected)));
    for(const w of room.windows){
      const last=Math.max(...w.bearings.map(id=>removed.get(id)));
      assert.equal(removed.get(w.i),last,'pane separated from its bearings');
    }
    if(overflow){
      assert.equal(d.stats().breaks,plan.shellIds.size);
      assert.ok(d.stats().rubble.evicted>0);
      return;
    }
    assert.ok(strains.length>1&&strains[0]>warnings[0]);
    assert.ok(removed.get(deck.i)<1+delay(roof));
    if(interrupt){
      while(tick<=1+delay(roof))step();
      assert.equal(d.stats().pending,0);
      assert.equal(changes.filter(([,v])=>v===3).length,1,'scheduled release survived preemption');
      return;
    }
    while(tick<420)step();
    const end=d.stats();
    assert.equal(end.pending+end.rubble.active+end.chips.active,0);
    assert.deepEqual(intact(),protectedBefore);
    assert.ok(health>0&&contacts>0&&end.impacts>0);
    assert.equal(end.crush.deaths,1);
    assert.equal(changes.filter(([,v])=>v===3).length,1);
    hash.update(JSON.stringify([contacts,warnings,strains,changes]));
    return {map,deck:removed.get(deck.i),roof:removed.get(roof.i),checksum:hash.digest('hex')};
  }finally{
    d.dispose();d.dispose();
    assert.equal(scene.children.length,0);
    assert.ok(raised.every(p=>!d.queued(p.i)));
    assert.equal(d.stats().pending,0);
  }
}

// One human under each workshop plate is enough to prove exposure at the
// shared test position. The last seat is a real bot entering that footprint.
// Reproduce vehicle, spectator and rescue states in the published entity
// snapshot consumed by beginTick. Native logic still owns HP, events and score.
function eligibility(mode,batch){
  const {x,plan}=setup(1,{mode,team:4});
  const scene=new THREE.Scene(),d=destruction.create(R,x,scene,plan,seed);
  const roofs=[10,11].map(id=>plan.rooms.get(id).roofs[0]);
  const flags=[0,4096,8192,16384,131072,0,262144,0]; // driver, passenger, spectator, down, helper
  const stride=x.sim_ent_stride(),events=[],hash=createHash('sha256');
  const actors=new Float32Array(x.memory.buffer,x.sim_ents(),stride*x.sim_ent_count());
  const payload=mode===18;
  try{
    assert.equal(x.sim_ent_count(),8);
    for(let i=0;i<8;i++){
      if(i!==7)park(x,i);
      const p=roofs[x.sim_team(i)],side=i===7&&!payload?-1:1;
      x.sim_dbg_place(i,cx(p)+side*(p.x1-p.x0)/4,cz(p)+(p.z1-p.z0)/4,0);
    }
    assert.equal(x.sim_is_bot(7),1);
    for(let tick=1;tick<=(payload?55:250);tick++){
      const first=x.sim_event_count();
      for(let i=0;i<8;i++)actors[i*stride+23]|=flags[i];
      actors[5*stride+7]=0; // An inactive seat can still carry stale health.
      d.beforeTick();
      if(tick===1)for(const p of roofs)x.sim_sc_box_damage(p.i,x.sim_box_hp(p.i));
      x.sim_tick();d.afterTick(first);
      for(let j=first;j<x.sim_event_count();j++){
        const [type,slot,source,,,amount]=new Float32Array(x.memory.buffer,x.sim_events()+32*j,8);
        const damage=type===2||type===3;
        assert.equal(d.crushed(j),damage,'wrong debris event tag at tick '+tick);
        if(damage){
          assert.equal(source,slot,'environmental damage credited another actor');
          if(type===2)assert.equal(amount,130,'native opening damage modifier');
        }
        if(damage||type===4)events.push([tick,slot,type]);
      }
      hash.update(JSON.stringify([x.sim_checksum()>>>0,d.stats().crush]));
      if(tick%batch===0)x.sim_clear_events();
    }
    const s=d.stats().crush;
    assert.equal(s.contacts,3,'standing human, helper and bot should contact the plates');
    assert.equal(s.hits,payload?0:3,'Payload opening phase protects actors after contact');
    assert.equal(s.deaths,s.hits);
    for(let i=0;i<8;i++){
      const own=events.filter(([,slot])=>slot===i);
      const dead=!payload&&[0,6,7].includes(i);
      assert.deepEqual(own.map(e=>e[2]),dead?[2,3,4]:[],'damage eligibility for seat '+i);
      if(dead)assert.ok(own[0][0]>1&&own[0][0]===own[1][0]&&own[2][0]>own[1][0]);
      assert.equal(x.sim_sc_get(i,3),100,'missing respawn or unreported damage');
      assert.equal(actors[i*stride+14],0,'unexpected kill credit');
      assert.equal(actors[i*stride+15],Number(dead));
    }
    for(let team=0;team<2;team++)assert.equal(x.sim_sc_team_score(team),0);
    return {events,digest:hash.digest('hex')};
  }finally{
    d.dispose();
    assert.equal(scene.children.length,0);
  }
}

// A second, unrelated failure used to resend the visual removal of every
// previously fallen building. Check the older immediate-release path too.
function legacyFixtures(map){
  const {x,plan}=setup(map,{legacy:true});
  const scene=new THREE.Scene(),retired=[];
  const d=destruction.create(R,x,scene,plan,seed,{
    stage(id,value){if(value===3&&plan.rooms.has(id))retired.push(id);}
  });
  const ids=map?[10,11]:[16,17];
  try{
    for(const id of ids){
      x.sim_clear_events();d.beforeTick();
      for(const p of plan.rooms.get(id).roofs)x.sim_sc_box_damage(p.i,x.sim_box_hp(p.i));
      x.sim_tick();d.afterTick(0);
      assert.equal(retired.at(-1),id);
    }
    assert.deepEqual(retired,ids,'repeated retirement of the first building');
  }finally{
    d.dispose();
    assert.equal(scene.children.length,0);
  }
}

// At a low ceiling, waiting until the actual fall gives very little time.
// Use the native critical-damage transition while the player can still leave.
function lowCeiling({leave=false,shield=false,instant=false}={}){
  const {x,plan}=setup(0), room=plan.rooms.get(16);
  const slab=room.parts.find(p=>p.role==='floor');
  const target=shield?room.roofs[0]:slab;
  for(let i=0;i<x.sim_ent_count();i++)park(x,i);
  x.sim_dbg_place(0,slab.x1-.3,cz(slab),0);
  const cues=[],sound=[];
  const d=destruction.create(R,x,new THREE.Scene(),plan,seed,{
    warn(critical){cues.push([x.sim_tick_count(),critical]);},
    sound(p,kind){sound.push(kind);}
  });
  const damage=amount=>{
    x.sim_clear_events();
    x.sim_sc_box_damage(target.i,amount);d.afterTick(0);
  };
  const step=move=>{
    x.sim_clear_events();d.beforeTick();
    x.sim_input_e(0,+move,0,0,+move,0,0,0,1,0,0);
    x.sim_tick();d.afterTick(0);
  };
  try{
    for(let i=0;i<80;i++)step(false);
    if(!instant){
      const hp=x.sim_box_hp(target.i);
      damage(.4*hp);
      assert.deepEqual(cues,[],'early surface marks triggered a warning');
      damage(.3*hp);
      assert.deepEqual(cues,shield?[]:[[80,true]]);
      assert.deepEqual(sound,shield?[]:['strain']);
      assert.ok(x.sim_box_hp(target.i)>0&&!d.queued(target.i));
      for(let i=0;i<30;i++)step(leave&&i>=9);
    }
    damage(x.sim_box_hp(target.i));
    for(let i=0;i<55;i++)step(leave);
    if(shield)assert.deepEqual(cues,[],'a solid floor screens the roof');
    else if(leave)assert.deepEqual(cues,[[80,true]],'player has already left');
    else assert.deepEqual(cues,instant?[[80,false]]:[[80,true],[110,false]]);
    assert.equal(x.sim_sc_get(0,3),shield||leave?100:0);
  }finally{d.dispose();}
}

// The same map may have a different initial row count in Holdout. Use
// the live cache decision and native IDs in both directions, including a
// restart after an already-staged replay switched presentation profiles.
function ownership(map){
  const game=read('game.js').toString();
  const expr=game.slice(game.indexOf('function startSim(')).match(/const rebuild=([^;]+);/);
  assert(expr);
  const reuseCheck=new vm.Script('('+expr[1]+')');
  let last=null;
  for(const mode of [0,0,15,15,0]){
    const {x,plan}=setup(map,{mode});
    const current={count:x.sim_box_count(),id:plan.rooms.get(map?10:16).roofs[0].i,
      revision:plan.revision};
    if(last){
      const rebuild=reuseCheck.runInNewContext({builtMap:map,MAPID:map,builtLayout:last.revision,
        floorplan:plan,WORLD_BOXES:{length:last.count},X:x});
      assert.equal(rebuild,current.id!==last.id,'Stale native ownership on mode switch');
      if(rebuild)assert.equal(Math.abs(current.id-last.id),4);
    }
    last=current;
  }
}

// In a recorded match one remaining facade holds this floor indefinitely.
// New matches release the floor, then roof, without deleting the last wall.
function singleFacade(cascade,batch){
  const {x,plan}=setup(0,{cascade});
  const shop=plan.rooms.get(16),adjacent=plan.rooms.get(14);
  const base=bearings(shop);
  const last=base.find(p=>p.face==='-x');
  const cross=base.find(p=>p.face==='+x');
  const plates=[...shop.parts.filter(p=>p.role==='floor'),...shop.roofs];
  const scene=new THREE.Scene(),gone=new Map(),hash=createHash('sha256');
  for(let i=0;i<x.sim_ent_count();i++)park(x,i);
  let t=0;
  const d=destruction.create(R,x,scene,plan,seed,{stage(i,s){
    if(s===3){assert.ok(!gone.has(i),'released twice');gone.set(i,t);}
  }});
  const active=p=>x.sim_box_hp(p.i)>0&&!gone.has(p.i);
  function step(parts=[]){
    const first=x.sim_event_count();
    t++;d.beforeTick();
    for(const p of parts)x.sim_sc_box_damage(p.i,x.sim_box_hp(p.i));
    x.sim_tick();d.afterTick(first);
    hash.update(JSON.stringify([x.sim_checksum(),d.stats(),[...gone]]));
    if(t%batch===0)x.sim_clear_events();
  }
  try{
    step(base.filter(p=>p!==last&&p!==cross));
    assert.ok(plates.every(p=>active(p)&&!d.queued(p.i)));
    step([cross]);
    const lostAt=t;
    for(const p of plates){
      assert.ok(active(p));
      assert.equal(d.queued(p.i),cascade===2);
    }
    while(t<lostAt+48)step();
    for(const p of plates){
      if(cascade===2)assert.equal(gone.get(p.i),lostAt+delay(p));
      else assert.ok(active(p));
    }
    assert.ok(active(last));
    assert.ok(adjacent.roofs.every(active));
    assert.equal(d.stats().pending,0);
    return hash.digest('hex');
  }finally{
    d.dispose();
    assert.equal(scene.children.length,0);
  }
}

(async()=>{
  await R.init();
  for(const version of [1,2])assert.equal(singleFacade(version,1),singleFacade(version,6));
  console.log('One-sided support, delayed release, batching and archived dynamics passed');
  for(const scenario of [{},{instant:true},{shield:true},{leave:true}])lowCeiling(scenario);
  console.log('Low ceiling, two-stage warning, immediate failure, shelter and escape passed');
  assert.deepEqual(eligibility(0,1),eligibility(0,6),'batched replay changed crush attribution');
  eligibility(18,1);
  console.log('Heavy damage eligibility, attribution, mode immunity and respawn passed');
  for(const map of [0,1]){
    ownership(map);
    legacyFixtures(map);
    const replay=exercise(map);
    const restart=exercise(map,{stop:true});
    assert.deepEqual(exercise(map,{batch:6,restart}),replay,'stale state or frame batching changed replay');
    exercise(map,{interrupt:true});
    exercise(map,{shield:true});
    console.log('Heavy collapse passed',replay);
  }
  exercise(0,{overflow:true,batch:6});
})().catch(e=>{console.error(e);process.exitCode=1;});
