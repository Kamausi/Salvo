// node tools/test_vellara_exits.cjs — Market houses 8 and 9, standing walks.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const rooms=vm.runInNewContext(read('environment/floorplan.js')+'\nSalvoRooms');
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const pack=v=>Math.round(v*32767)/32767;

function market(id){
  const s=id===8?1:-1; // East Market mirrors West through the square.
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(0);x.sim_set_mode(0);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(1123,0,1,1,10000);x.sim_set_time_limit(0);
  const plan=rooms.install(x,{map:0,floorplan:rooms.revision,fracture:rooms.fractureVersion(0),cascade:1});
  const house=plan.rooms.get(id);
  assert.equal(house.doors.length,2);
  for(let i=0;i<x.sim_ent_count();i++)x.sim_set_human(i,1,0,4,0,0,0,0,0,0,0,-1);
  x.sim_get_move(0);
  const m=new Float32Array(x.memory.buffer,x.sim_move_buf(),33),idle=m.slice();
  const hp=x.sim_sc_get(0,3);
  function start(px,pz){
    // As in test_storeys, restore velocity only before an independent trip.
    m.set(idle);x.sim_set_move(0);x.sim_dbg_place(0,s*px,s*pz,0);x.sim_get_move(0);
  }
  function step(dx,dz){
    const d=Math.hypot(dx,dz),k=s/Math.max(.24,d);
    x.sim_clear_events();
    x.sim_input_e(0,pack(dx*k),pack(dz*k),0,0,0,0,0,pack(s*dx/d),0,pack(s*dz/d));
    x.sim_tick();x.sim_get_move(0);
    assert(m[26]&&m[6]&&!m[7]&&m[8]>1.79&&!m[13]&&!m[21]&&!m[28]&&Math.abs(m[1])<.001,
      house.name+' lost standing floor contact');
    assert.equal(x.sim_sc_get(0,3),hp);
  }
  // A missing stack would make every detour pass. The player must clear
  // the threshold at z=16, then stop against the solid case at z=17.4.
  start(-21.5,14.5);
  for(let i=0;i<90;i++)step(0,1);
  assert(Math.abs(m[2]*s-17.08)<.02&&Math.abs(m[0]*s+21.5)<.01,house.name+' stack collision');

  // From the open street through both doors, turn on the narrow apron,
  // pass the cases, enter the opposite shop (4/5) and retrace the walk.
  return [-23,-19.1].map(side=>{
    const out=[[-21.5,12.5],[-21.5,14.5],[-21.5,16.56],[side,16.56],[side,19.3],[-20.5,19.3]];
    start(-29.5,12.5);
    let ticks=0;
    for(const [px,pz] of [...out,[-20.5,21],...out.reverse(),[-29.5,12.5]]){
      for(let n=0;;n++){
        const dx=px-s*m[0],dz=pz-s*m[2];
        if(Math.hypot(dx,dz)<.06)break;
        if(n>=150)assert.fail(house.name+' blocked at '+[m[0],m[2]]+' toward '+[s*px,s*pz]);
        step(dx,dz);ticks++;
      }
    }
    return ticks;
  });
}
const west=market(8),east=market(9);
assert.deepEqual(east,west,'Unequal mirrored Market walks');
console.log('Market 8/9: centre blocked by cover, both standing detours open. Round trips (ticks):',west,east);

// Check that the paired drains actually follow those two delivery doors.
// Run against the finished paving buffers, including an existing street quad.
const game=read('game.js').toString(), roads=read('environment/roads.js').toString();
const apron=vm.runInNewContext(game.slice(game.indexOf('function face(id,'),game.indexOf('const FLOWERS ='))+
  roads.slice(roads.indexOf('function vellaraMarketAprons('),roads.indexOf('function vellaraStonework('))+
  '\nvellaraMarketAprons');
function strips(plan){
  const p=[0,0,0,1,0,0,1,0,1,0,0,1],indices=[0,3,2,0,2,1],rgb=Array(12).fill(1),uv=Array(8).fill(0);
  apron(plan,()=>1,p,indices,rgb,uv);
  assert.equal(p.length,rgb.length);
  assert.equal(p.length/3,uv.length/2);
  assert([...p,...rgb,...uv].every(Number.isFinite));
  let area=0;
  for(let i=6;i<indices.length;i+=3){
    const [a,b,c]=indices.slice(i,i+3).map(v=>v*3);
    assert(Math.min(a,b,c)>=12 && Math.max(a,b,c)<p.length);
    const ny=(p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]);
    assert(ny>0,'Downward or collapsed paving');
    area+=ny/2;
  }
  return {p,area};
}
assert.equal(strips(new Map()).area,0,'Sealed layout grew a threshold');
const X=new WebAssembly.Instance(sim).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,100);
const layout=rooms.install(X,{map:0,floorplan:rooms.revision,fracture:rooms.fractureVersion(0),cascade:1});
const {p,area}=strips(layout.rooms);
assert(Math.abs(area-2*(6*.78+2.2*.307))<1e-5);
const half=(p.length-12)*.5;
for(let i=12;i<12+half;i+=3){
  assert(Math.abs(p[i]+p[i+half])<1e-6&&Math.abs(p[i+2]+p[i+2+half])<1e-6);
  assert(p[i+1]>.004&&p[i+1]<.017,'Paving overlaps road or room floor');
  assert(p[i+2]>=15.899&&p[i+2]<17.1,'Case overlap');
}
console.log('Both market thresholds meet the floor and stop before the crates.');
