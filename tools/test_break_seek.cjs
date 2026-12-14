// Verify fast-forward damage and effect lifetimes with the actual Classic functions.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const game=fs.readFileSync(require.resolve('../src/game.js'),'utf8');
const extract=(name,end)=>{
  const i=game.indexOf('function '+name+'('), j=game.indexOf('function '+end+'(',i);
  assert(i>=0&&j>i);
  return game.slice(i,j);
};
const plank=()=>({visible:true});
const barrier={planks:Array.from({length:5},plank)};
const boxes={d:new Uint8Array(1024*4),t:{needsUpdate:false}};
const reset={reset(){}};
const ctx=vm.createContext({BRK:{byBox:{70:barrier}},BOX_STATE:boxes,renderer:{shadowMap:{}},
  destruction:{},fireballs:[{t:3,s:plank()}],debris:[{t:1,m:plank()}],scorches:[{t:16,m:plank()}],
  fbI:2,dbI:4,scI:8,shake:1,DEPTH_FX:reset,FX_TRACERS:reset,FX_PUFFS:reset,COMBAT_LIGHTS:reset,
  FIRE_LIGHTS:[{intensity:1}],tracers:[],puffs:[]});
vm.runInContext(extract('seekBreaks','captureApply')+extract('clearWorldFx','addTracer'),ctx);
const change=(id,stage,kind)=>[23,id,stage,0,0,0,kind,0];
for(const [stage,remaining] of [[1,4],[2,2],[3,0]]){
  const stream=new Float32Array([...change(1,3,1),...change(70,stage,1),...change(11,stage,3),
    ...change(69,2,28),...change(57,1,29),...change(23,2,1)]);
  ctx.seekBreaks(stream,8,stream.length-8);
  assert.equal(barrier.planks.filter(m=>m.visible).length,remaining);
  assert.equal(boxes.d[(11+1)*4],85*stage);
  for(const id of [1,69,57,23])assert.equal(boxes.d[(id+1)*4],0);
}
assert(ctx.renderer.shadowMap.needsUpdate&&boxes.t.needsUpdate);
const pulse=vm.runInContext(fs.readFileSync(require.resolve('../src/environment/impact.js'),'utf8')+
  '\nSalvoLanding',ctx);
const camera=()=>({position:{x:0,y:0,z:0},rotation:{y:0,z:0}});
pulse.hit({x:2,y:0,z:0},camera().position,10,1,'concrete');
const before=camera(),after=camera();
pulse.apply(before,.016,true);
assert.notEqual(before.position.y,0);
ctx.clearWorldFx();
pulse.apply(after,.016,true);
assert.deepEqual(after,camera());
for(const effect of [...ctx.fireballs,...ctx.debris,...ctx.scorches]){
  assert.equal(effect.t,0);assert(!(effect.m||effect.s).visible);
}
assert.equal(ctx.FIRE_LIGHTS[0].intensity+ctx.shake+ctx.fbI+ctx.dbI+ctx.scI,0);
assert.equal(boxes.d[12*4],255);
console.log('Replay seek restored missing boards, retained structural ownership and cleared transient debris.');
