// node tools/test_pier_layout.cjs
// One scene definition, the pinned Classic WASM and no DOM/WebGL mocks.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,'..','src',name));
const Layout=vm.runInNewContext(read('environment/pier-layout.js')+'\nSalvoPierLayout');
const bytes=read('assets/sim.wasm');
// A rebuild must verify the offsets of the three native counts before use.
assert.equal(createHash('sha256').update(bytes).digest('hex'),
  '193fdb3a4dd763d82c61fd1dbf98a023030dd8ed7d3e1e3358931a50d4292b43','Recheck Classic layout ABI');
const X=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
const f=new Float32Array(X.memory.buffer),actors=X.sim_ents()>>>2,stride=X.sim_ent_stride();
const row=i=>actors+stride*i,grid=new Uint8Array(X.memory.buffer,X.sim_grid(),3600);
const header={map:7,mode:0,seed:123456,team:4,spect:0};
let solids;
function init(h,host=0){
  X.sim_set_map(host);X.sim_set_mode(h.mode);X.sim_set_rules(0);X.sim_spectate(h.spect);
  X.sim_init(h.seed,h.team-1,h.team,1,30);X.sim_set_view(0);X.sim_spectate(h.spect);X.sim_set_time_limit(0);
}
function begin(mode=0,team=4,spect=0){
  const h={...header,mode,team,spect};
  init(h);
  return Layout.install(X,h,solids);
}
function inspect(){
  assert.deepEqual([...Layout.modes],[0,2,3,7,8,9,12,13,16]);
  assert(Layout.supports(0)&&Layout.supports(2)&&!Layout.supports(10));
  init(header);
  for(const h of [{mode:1},{map:0},{floorplan:'storeys-1'},{remoteAppearance:true},{fracture:3}])
    assert.throws(()=>Layout.install(X,{...header,...h},solids),/Unsupported/);
  assert.throws(()=>Layout.install(X,header,solids.slice(1)),/Incomplete/);
  assert.throws(()=>Layout.install(X,header,[...solids.slice(1),{min:[0,0,0],max:[.1,1,1]}]),/Invalid/);
  assert.deepEqual([X.sim_box_count(),X.sim_vehicle_count(),X.sim_ladder_count()],[84,2,4]);
  init(header,4);
  assert.throws(()=>Layout.install(X,header,solids),/compatible/);
  const layout=begin();
  assert.throws(()=>Layout.install(X,header,solids),/compatible/);
  assert.equal(layout.solids,92);
  assert.equal(layout.shellIds.size,98);
  assert.equal(X.sim_box_count(),98);
  const boxes=X.sim_boxes()>>>2;
  solids.forEach(({min,max},i)=>{
    const k=boxes+7*i;
    assert(layout.shellIds.has(i));
    [...min,...max].forEach((v,j)=>assert(Math.abs(f[k+j]-v)<.00001,'Pier solid mismatch '+i));
    assert.equal(f[k+6],28);
    assert.equal(X.sim_box_hp(i),0);
  });
  // All cells available to patrols must be reachable, including the
  // warehouse, workshops, cargo aprons and clear path to the quay.
  const queue=[30*60+30],reached=new Set();
  for(const k of queue){
    if(reached.has(k)||grid[k])continue;
    reached.add(k);
    const x=k%60-29.5,z=Math.floor(k/60)-29.5;
    assert(Math.abs(x)<=12&&z>=-18.8&&z<=12.7,'Playable grid leaked off the pier');
    queue.push(k-60,k+60,k+1,k-1);
  }
  assert.equal(reached.size,543);
  assert.equal(grid.reduce((n,blocked)=>n+!blocked,0),reached.size);
  assert(X.sim_dbg_vpath(-6.5,3.5,7.5,-.5,0)>0);
  assert(X.sim_dbg_vpath(7.5,-.5,-1.5,-17.5,0)>0);
}

function walk(){
  const layout=begin(0,1);
  X.sim_set_human(1,1,0,4,0,0,0,0,0,0,0,-1);
  const move=new Float32Array(X.memory.buffer,X.sim_move_buf(),33);
  X.sim_get_move(0);
  assert.deepEqual([move[0],move[2]],[-6.5,3.5]);
  // Through the actual workshop door and across the loading lane.
  function step(dx,dz){
    X.sim_clear_events();X.sim_input_e(0,dx,dz,0,1,0,0,0,dx,0,dz);
    X.sim_tick();layout.afterTick();X.sim_get_move(0);
    assert(move[26]&&!move[21]&&!move[28]&&Math.abs(move[1])<.05);
  }
  for(const [x,z] of [[-.5,3.5],[-.5,-12.5],[-.5,-18.5]]){
    for(let tick=0;;tick++){
      const dx=x-move[0],dz=z-move[2],d=Math.hypot(dx,dz);
      if(d<.1)break;
      assert(tick<360,'Blocked route to '+[x,z]+' at '+[move[0],move[2]]);
      step(dx/d,dz/d);
    }
  }
  for(let i=0;i<35;i++)step(0,-1);
  assert(Math.abs(move[2]+18.8)<.002,'Quay walk limit differs from Pier 07');
  assert.equal(X.sim_tick_count()>100,true);
}

function match(mode,spect){
  const layout=begin(mode,4,spect),n=X.sim_ent_count(),live=new Uint8Array(n);
  const sums=[];
  let losses=0,returns=0;
  for(let t=0;t<=1200;t++){
    if(t){
      X.sim_clear_events();X.sim_tick();layout.afterTick();
    }
    if(t%300===0)sums.push(X.sim_checksum());
    assert.equal(X.sim_ladder_count()+X.sim_vehicle_count(),0,'Retired host objects reappeared');
    if(spect)assert(!f[actors+7]);
    for(let i=spect;i<n;i++){
      const p=row(i),x=f[p],z=f[p+2],now=f[p+7]>0;
      if(!now&&live[i])losses++;
      if(now){
        assert(Math.abs(x)<12.01&&z>=-18.81&&z<=12.71,'Off-quay deployment '+[mode,i,t,x,z]);
        if(!live[i]){
          if(t)returns++;
          assert(!X.sim_dbg_blocked(x,z)&&Math.abs(f[p+1])<.001,'Blocked spawn');
          for(let j=0;j<n;j++)if(i!==j&&f[row(j)+7]){
            assert(Math.hypot(f[row(j)]-x,f[row(j)+2]-z)>.64,'Overlapping deployments');
          }
        }
      }
      live[i]=now;
    }
    if(mode===13||mode===16){
      const m=X.sim_mode()>>>2;
      if(mode===13||!t)assert(!X.sim_dbg_blocked(f[m],f[m+1]),'Unreachable objective');
    }
    if(X.sim_match_over())break;
  }
  assert(losses,'No bot progression in mode '+mode);
  if([0,2,3,7,9].includes(mode))assert(returns,'No respawns in mode '+mode);
  return sums;
}

(async()=>{
  const {world}=await import('../modes/pier-07/src/world.mjs');
  solids=world().colliders;
  init(header);
  const original=X.sim_checksum(),cells=grid.slice();
  inspect();
  walk();
  for(const mode of Layout.modes){
    begin(mode,16);
    const n=X.sim_ent_count(),pads=new Set();
    for(let i=0;i<n;i++)pads.add([f[row(i)],f[row(i)+2]].join(','));
    assert.equal(pads.size,n,'Deployment capacity');
    const trace=match(mode,0);
    match(mode,1);
    if(mode===0||mode===2)assert.deepEqual(match(mode,0),trace,'Replay changed');
  }
  init(header);
  assert.equal(X.sim_checksum(),original,'Classic map reset');
  assert.deepEqual(grid,cells);
  assert.deepEqual([X.sim_box_count(),X.sim_vehicle_count(),X.sim_ladder_count()],[84,2,4]);
  console.log('Pier 07 Classic: 92 native solids, 543 connected cells, workshop walk, 9 modes, spectator, respawns, replay and host restore passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
