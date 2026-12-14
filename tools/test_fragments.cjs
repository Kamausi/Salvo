// node tools/test_fragments.cjs. Exercise the shipped Wasm and Three.js
// instance buffers without booting a renderer, network or browser.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../src/vendor/three-r128.js');
// Rapier samples performance.now during a step, even with a fixed timestep.
const env=vm.createContext({THREE,TextDecoder,TextEncoder,console,performance,URL,Request,Response,
  fetch(){throw Error('Unexpected request');}});
function run(file,expr){
  const src=fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
  return vm.runInContext(src+'\n'+expr,env,{filename:file});
}
const R=run('vendor/rapier.js','globalThis.SALVO_RAPIER');
const fragments=run('environment/fragments.js','SalvoFragments');
const bounds={x0:-.7,x1:.7,y0:0,h:2.7,z0:-.024,z1:.024};
const hit={x:.14,y:1.5,z:.024};
const materials=['glass','concrete','metal','wood'];

function replay(seed){
  const scene=new THREE.Scene(),world=new R.World({x:0,y:-9.81,z:0});
  world.timestep=1/60;
  const floor=world.createCollider(R.ColliderDesc.cuboid(30,.2,30)
    .setTranslation(0,-.2,0).setCollisionGroups(0x0001ffff));
  // A freely moving group-4 panel across the burst must get no impulse.
  const cover=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,2,.45).setGravityScale(0));
  world.createCollider(R.ColliderDesc.cuboid(3,1.99,.03).setCollisionGroups(0x0004ffff),cover);
  const fx=fragments.create(R,world,scene);
  const hash=createHash('sha256'),meshes=[...scene.children];
  const matrixStores=meshes.map(m=>m.instanceMatrix);
  let bounced=false,passed=false,slept=false,shrunk=false;
  function inspect(){
    let visible=0;
    for(const [i,m] of meshes.entries()){
      assert(m.isInstancedMesh && m.instanceMatrix===matrixStores[i]);
      assert.equal(m.visible,m.count!==0);
      visible+=m.count;
      hash.update(String(m.count)+';');
      for(const attr of [m.instanceMatrix,m.instanceColor]){
        const slice=attr.array.subarray(0,attr.itemSize*m.count);
        assert(slice.every(Number.isFinite));
        hash.update(slice);
      }
    }
    const stats=fx.stats();
    assert.equal(visible,stats.active);
    assert.equal(world.bodies.len(),visible+1);
    assert.equal(world.colliders.len(),visible+2);
    assert(visible<=144);
    slept ||= stats.sleeping>0;
    return visible;
  }
  try{
    assert.equal(fx.spawn(bounds,{...hit,z:NaN},seed,'wood'),0);
    let count=0;
    for(const [i,kind] of materials.entries())count+=fx.spawn(bounds,hit,seed+i,kind);
    assert(count>0 && inspect()===count);
    assert.equal(fx.stats().capacity,144);
    world.forEachRigidBody(body=>{
      if(body.handle===cover.handle)return;
      const collider=body.collider(0),v=body.linvel(),p=body.translation();
      assert.equal(collider.collisionGroups(),0x00020001);
      assert.equal(collider.solverGroups(),0x00020001);
      assert(p.z*v.z>0 && Math.hypot(p.x-hit.x,p.y-hit.y)<.53);
    });
    for(let tick=1;tick<=300;tick++){
      world.step();
      fx.tick();
      const active=inspect();
      if(tick<180)assert.equal(active,count);
      if(tick<=100)world.forEachRigidBody(body=>{
        const p=body.translation();
        assert(p.y>-.01,'Tunneled through floor');
        bounced ||= p.y<.1 && body.linvel().y>.2;
        passed ||= p.z>.6;
      });
      if(tick>150)for(const mesh of meshes){
        const a=mesh.instanceMatrix.array;
        for(let i=0;i<mesh.count*16;i+=16)
          shrunk ||= Math.hypot(a[i],a[i+1],a[i+2])<.002;
      }
    }
    assert(bounced&&slept&&shrunk,'Expected bounce, rest and scale-out');
    assert(passed && cover.translation().z===Math.fround(.45),'Decorative pieces affected cover');
    assert.equal(fx.stats().expired,count);
    assert.equal(inspect(),0);
    for(let k=0;k<16;k++){
      fx.spawn(bounds,hit,seed+k,materials[k%4]);
      inspect();
    }
    world.step();
    fx.tick();
    assert.equal(inspect(),144);
    const stats=fx.stats();
    assert(stats.evicted>0 && stats.evicted===stats.spawned-count-144);
    const resources=new Set(meshes.flatMap(m=>[m,m.geometry,m.material]));
    for(const r of resources)r.addEventListener('dispose',()=>assert(resources.delete(r)));
    fx.dispose();
    fx.dispose();
    fx.tick();
    assert.equal(fx.spawn(bounds,hit,seed,'glass'),0);
    assert.equal(resources.size,0);
    assert.equal(scene.children.length,0);
    assert.equal(inspect(),0);
    assert(floor.isValid() && cover.isValid());
    return hash.digest('hex');
  }finally{
    fx.dispose();
    world.free();
  }
}

(async()=>{
  await R.init();
  const digest=replay(3412);
  assert.equal(replay(3412),digest,'Divergent fixed-tick replay');
  console.log('Fragments passed bounce, isolation, sleep, expiry, saturation, disposal and replay',digest);
})().catch(err=>{console.error(err.stack);process.exitCode=1;});
