#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(root,'src',file));
const game=read('game.js').toString();
const snip=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const c=vm.createContext({THREE,TextEncoder,TextDecoder,performance,console,scene:new THREE.Scene(),SHARED_MATS:new Set(),lin:s=>new THREE.Color(s),views(){},
  fieldBarricade(){return [];},disposeTree(){},SalvoLanding:{reset(){}},vellaraDeckLighting:()=>()=>{},worldGroup:new THREE.Group(),
  BOX_STATE:{d:new Uint8Array(4096),t:{}},renderer:{shadowMap:{}},SalvoFractureSkin:{create:()=>null},SalvoDust:{create:()=>null},SalvoScatter:{create:()=>null},
  skyReach:null,SalvoShelter:{changed(){}},document:{hidden:true},drawMapBase(){},refreshAcoustics(){},WORLD_BOXES:[],STATE:'menu',CFG:{calm:true}});
const load=(file,name)=>vm.runInContext(read(file)+'\n;'+name,c,{filename:file});
const R=load('vendor/rapier.js','SALVO_RAPIER');
for(const name of ['support','crush','fragments','rubble','wreckage','destruction','vellara-bench','vellara-rills','vellara-receivers'])
  load('environment/'+name+'.js','void 0');
const rooms=load('environment/floorplan.js','SalvoRooms');
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const {BRK,rebuildProps,mountDestruction}=vm.runInContext(snip('const BRK =','@@SALVO_INCLUDE:environment/barricades')+
  snip('const LADDER_M =','const TACT_NAMES =')+'\n'+snip('function mountDestruction(h)','function matchHeader(spectate)')+
  '\n;({BRK,rebuildProps,mountDestruction})',c);
function setup(map,mode){
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(map);x.sim_set_mode(mode);x.sim_set_rules(0);x.sim_spectate(0);
  x.sim_init(1123,0,1,1,10000);x.sim_set_time_limit(0);x.sim_set_view(0);
  const header={map,fracture:rooms.fractureVersion(map),floorplan:rooms.revision,cascade:1,seed:1123};
  const plan=rooms.install(x,header);
  Object.assign(c,{X:x,F:new Float32Array(x.memory.buffer),floorplan:plan,MAPID:map});
  rebuildProps();BRK.g.updateMatrixWorld(true);
  const groups=BRK.g.children.filter(g=>g.children[0]?.geometry?.type==='LatheGeometry');
  return {x,plan,groups,header};
}
(async()=>{
 await R.init();
 for(const mode of [0,15]){
  const {x,plan,groups,header}=setup(0,mode);
  const d=mountDestruction(header);
  assert.equal(groups.length,2);
  const ladders=new Float32Array(x.memory.buffer,x.sim_ladders(),x.sim_ladder_count()*6);
  const initial=ladders.slice();
  for(const [k,g] of groups.entries()){
    const [pipe,ties,hopper]=g.children,[cx,cz,nx,nz,top]=ladders.slice((2+k)*6,(3+k)*6);
    const r=plan.rooms.get(18+k),wall=r.parts.find(p=>p.role==='wall'&&p.face===(nx<0?'-x':'+x'));
    assert.equal(ties.userData.partId,wall.i);
    assert.deepEqual([...hopper.userData.partIds],[wall.i,r.roofs[0].i]);
    const bounds=new THREE.Box3().setFromObject(pipe);
    const centre=bounds.getCenter(new THREE.Vector3());
    assert.ok(Math.hypot(centre.x-cx,centre.z-cz)<.001);
    assert.equal(bounds.min.y,0);assert.ok(Math.abs(bounds.max.y-top)<.001);
    const destroy=id=>{x.sim_clear_events();x.sim_sc_box_damage(id,x.sim_box_hp(id));d.afterTick(0);};
    assert.ok(ties.visible&&hopper.visible&&pipe.visible);
    if(!k){destroy(r.roofs[0].i);assert.ok(!hopper.visible&&ties.visible);}
    destroy(wall.i);
    assert.ok(!ties.visible&&!hopper.visible&&pipe.visible);
    if(!k)assert.ok(groups[1].children[1].visible&&groups[1].children[2].visible);
    assert.deepEqual(ladders,initial);
  }
  d.dispose();
 }
 for(const id of [18,19]){
  const {x,plan}=setup(0,0),r=plan.rooms.get(id);
  const [cx,cz,nx]=new Float32Array(x.memory.buffer,x.sim_ladders()+24*(id===18?2:3),6);
  for(const p of [...r.parts,...r.roofs])x.sim_sc_box_remove(p.i);
  x.sim_dbg_place(0,cx+nx*.46,cz,0);
  for(let i=0;i<120;i++){
    x.sim_clear_events();x.sim_input2_e(0,0,0,0,0,0);
    x.sim_input_e(0,-nx,0,0,0,0,0,0,-nx,0,0);
    x.sim_tick();
  }
  assert.ok(x.sim_sc_get(0,1)>3.9);
  assert.equal(new Float32Array(x.memory.buffer,x.sim_state(),32)[22],6);
 }
 assert.equal(setup(1,0).groups.length,0);
 console.log('Passed both live Vellara pipe owners, roof and wall breaks, Holdout IDs, grounded mesh, post-collapse native climb, Ferro isolation');
})().catch(err=>{console.error(err);process.exitCode=1;});
