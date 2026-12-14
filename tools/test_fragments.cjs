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

function inspectStone(meshes){
  const stone=meshes.filter(m=>m.name==='Fragments / concrete');
  assert.equal(stone.length,6);
  assert.equal(meshes.length,12);
  const material=stone[0].material,shapes=new Set(),hash=createHash('sha256');
  assert(material.flatShading&&material.vertexColors&&material.bumpScale>0);
  assert.equal(material.bumpMap,material.roughnessMap);
  for(const map of [material.map,material.bumpMap]){
    assert(map.isDataTexture&&map.generateMipmaps);
    assert.equal(map.wrapS,THREE.RepeatWrapping);
    assert.equal(map.wrapT,THREE.RepeatWrapping);
    assert.equal(map.image.width,64);
    assert.equal(map.image.height,64);
    hash.update(map.image.data);
  }
  const paint=material.map.image.data,finish=material.bumpMap.image.data;
  let pits=0,pebbles=0;
  for(let i=0;i<paint.length;i+=4){
    if(finish[i]<70&&paint[i]<170&&finish[i+1]>230)pits++;
    if(finish[i]>190&&paint[i]>230)pebbles++;
  }
  assert(pits>10&&pebbles>10,'Missing dark, rough cavities or exposed aggregate');
  for(const mesh of stone){
    assert.equal(mesh.material,material);
    const g=mesh.geometry,{position:p,normal,uv,color}=g.attributes;
    assert.equal(g.index,null);
    assert(p.count<=180&&p.count%3===0);
    for(const attr of [p,normal,uv,color]){
      assert.equal(attr.count,p.count);
      assert(attr.array.every(Number.isFinite));
      hash.update(attr.array);
    }
    shapes.add(createHash('sha256').update(p.array).digest('hex'));
    g.computeBoundingBox();
    const expected=[Math.fround(.47),Math.fround(.47),.5];
    assert.deepEqual(g.boundingBox.max.toArray(),expected);
    assert.deepEqual(g.boundingBox.min.toArray(),expected.map(v=>-v));
    const edges=new Set();
    for(let j=0;j<p.count;j+=3){
      const [a,b,c]=[j,j+1,j+2].map(k=>new THREE.Vector3().fromBufferAttribute(p,k));
      const n=THREE.Triangle.getNormal(a,b,c,new THREE.Vector3());
      assert(n.dot(a)>0,'Inverted or degenerate face');
      const [u,v,w]=[j,j+1,j+2].map(k=>new THREE.Vector2().fromBufferAttribute(uv,k));
      assert(Math.abs(v.sub(u).cross(w.sub(u)))>1e-5,'Degenerate stone UV');
      for(let k=j;k<j+3;k++)
        assert(n.dot(new THREE.Vector3().fromBufferAttribute(normal,k))>.99999);
      for(const [l,r] of [[a,b],[b,c],[c,a]]){
        const key=l.toArray()+'|'+r.toArray();
        assert(!edges.has(key),'Overlapping faces');
        edges.add(key);
      }
    }
    for(const key of edges)assert(edges.has(key.split('|').reverse().join('|')),'Open seam');
  }
  assert.equal(shapes.size,stone.length);
  return hash.digest('hex');
}

function replay(seed,heavy=false){
  const scene=new THREE.Scene(),world=new R.World({x:0,y:heavy?-16.5:-9.81,z:0});
  world.timestep=1/60;
  const floor=world.createCollider(R.ColliderDesc.cuboid(30,.2,30)
    .setTranslation(0,-.2,0).setCollisionGroups(0x0001ffff));
  // A freely moving group-4 panel across the burst must get no impulse.
  const cover=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,2,.45).setGravityScale(0));
  world.createCollider(R.ColliderDesc.cuboid(3,1.99,.03).setCollisionGroups(0x0004ffff),cover);
  const fx=heavy?fragments.create(R,world,scene,true):fragments.create(R,world,scene);
  const hash=createHash('sha256'),motion=createHash('sha256'),meshes=[...scene.children];
  const used=new Set(),art=inspectStone(meshes);
  const matrixStores=meshes.map(m=>m.instanceMatrix);
  let bounced=false,passed=false,slept=false,shrunk=false;
  function inspect(){
    let visible=0;
    for(const [i,m] of meshes.entries()){
      assert(m.isInstancedMesh && m.instanceMatrix===matrixStores[i]);
      assert.equal(m.visible,m.count!==0);
      if(m.count)used.add(m);
      visible+=m.count;
      hash.update(String(m.count)+';');
      for(const attr of [m.instanceMatrix,m.instanceColor]){
        const slice=attr.array.subarray(0,attr.itemSize*m.count);
        assert(slice.every(Number.isFinite));
        hash.update(slice);
      }
    }
    // Hash native poses separately. Changes in batch order must not force a
    // new legacy Rapier trajectory even when the geometry has changed.
    world.forEachRigidBody(body=>{
      if(body.handle===cover.handle)return;
      const p=body.translation(),q=body.rotation();
      motion.update(new Float32Array([p.x,p.y,p.z,q.x,q.y,q.z,q.w]));
    });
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
    const seen=new Set([cover.handle]);
    for(const [i,kind] of materials.entries()){
      count+=fx.spawn(bounds,hit,seed+i,kind);
      const stone=heavy&&kind==='concrete';
      world.forEachRigidBody(body=>{
        if(seen.has(body.handle))return;
        seen.add(body.handle);
        const c=body.collider(0);
        assert.equal(c.density(),Math.fround(stone?2.4:1));
        assert.equal(c.friction(),Math.fround(stone?.85:.69));
        assert.equal(c.restitution(),Math.fround(stone?.05:[.36,.25,.48,.29][i]));
      });
    }
    assert.equal(seen.size,count+1);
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
    assert.equal(used.size,meshes.length,'A fracture variant was never selected');
    const resources=new Set(meshes.flatMap(m=>[m,m.geometry,m.material,m.material.map,
      m.material.bumpMap].filter(Boolean)));
    for(const r of resources)r.addEventListener('dispose',()=>assert(resources.delete(r)));
    fx.dispose();
    fx.dispose();
    fx.tick();
    assert.equal(fx.spawn(bounds,hit,seed,'glass'),0);
    assert.equal(resources.size,0);
    assert.equal(scene.children.length,0);
    assert.equal(inspect(),0);
    assert(floor.isValid() && cover.isValid());
    return {art,motion:motion.digest('hex'),instances:hash.digest('hex')};
  }finally{
    fx.dispose();
    world.free();
  }
}

(async()=>{
  await R.init();
  const legacy=replay(3412),heavy=replay(3412,true);
  // Recorded with the original two stone cuts, 9.81 m/s² and density 1.
  assert.equal(legacy.motion,'8954391f42411d247e971b841df726680b1f1ccf4253dbd5dac4759ed66a0f81');
  assert.notEqual(heavy.motion,legacy.motion);
  assert.equal(heavy.art,legacy.art);
  assert.deepEqual(replay(3412,true),heavy,'Divergent heavy shard replay');
  assert.deepEqual(replay(3412),legacy,'Divergent legacy replay');
  console.log('Fragments passed six sealed stone shapes, relief, bounce, isolation, sleep, expiry, saturation, disposal and both replay profiles.');
})().catch(err=>{console.error(err.stack);process.exitCode=1;});
