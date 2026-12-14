// node tools/test_rubble.cjs — use the same offline Rapier and renderer as the game.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../src/vendor/three-r128.js');
const context=vm.createContext({THREE,TextDecoder,TextEncoder,performance,console,
  fetch(){throw Error("unexpected network request");}});
function load(file,name){
  return vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file),'utf8')+'\n'+name,context,{filename:file});
}
const R=load('vendor/rapier.js','SALVO_RAPIER');
const moduleUnderTest=load('environment/rubble.js','SalvoRubble');
const roof={role:'roof',x0:-3,x1:3,z0:-3,z1:3,y0:3,h:3.16};
const hit={x:0,y:2,z:0};
function run(heavy=false){
  const scene=new THREE.Scene(),world=new R.World({x:0,y:heavy?-16.5:-9.81,z:0});
  world.timestep=1/60;
  world.createCollider(R.ColliderDesc.cuboid(20,.15,20).setTranslation(0,-.15,0).setCollisionGroups(0x00010004));
  const sweeps=new Map(),impacts=[],cover=[];
  let accepting=true;
  const rubble=moduleUnderTest.create(R,world,scene,{
    heavy,
    sweep(a,b,speed,key,kind){
      assert.ok(a.y0>b.y0&&speed>0&&Number.isSafeInteger(key));
      if(a.y0>=1.8&&b.y0<1.8){
        assert.ok(!sweeps.has(key));
        sweeps.set(key,[{...a},{...b},speed,kind]);
      }
    },
    shatter(b,contact,seed,kind){impacts.push([{...b},contact,seed,kind]);},
    settle(b,kind,seed){
      assert.ok(Math.abs(b.y0)<1e-4&&b.h-b.y0>=.7&&b.h-b.y0<=1.15);
      cover.push([{...b},kind,seed]);
      return accepting;
    }
  });
  function tick(n){
    for(let j=0;j<n;j++){
      rubble.beforeStep();world.step();rubble.afterStep();
      const count=rubble.stats().active;
      assert.equal(count,world.bodies.len());
      assert.equal(count+1,world.colliders.len());
      assert.equal(scene.children.reduce((n,m)=>n+m.count,0),count);
    }
  }
  assert.equal(rubble.spawn(roof,hit,125,'concrete'),9);
  world.forEachCollider(c=>{
    if(!c.parent())return;
    assert.equal(c.collisionGroups(),0x00040005);
    assert.ok(Math.abs(c.friction()-(heavy?.85:.79))<1e-6);
    assert.ok(Math.abs(c.restitution()-(heavy?.05:.035))<1e-6);
  });
  tick(100);
  assert.equal(sweeps.size,9);
  for(let x=-2.95;x<3;x+=.1)for(let z=-2.95;z<3;z+=.1){
    assert.ok([...sweeps.values()].some(([a,b,v,k])=>
      b.x0<=x&&x<=b.x1&&b.z0<=z&&z<=b.z1&&v>4.8&&k==='concrete'));
  }
  assert.equal(impacts.length,9);
  assert.ok(impacts.every(([b,p])=>Math.abs(p.y)<.05));
  assert.equal(cover.length,2);
  assert.equal(rubble.stats().active,0);
  const wall={role:'wall',x0:-2,x1:2,z0:-.12,z1:.12,y0:0,h:3};
  assert.ok(rubble.spawn(wall,{x:1,y:1,z:0},2,'wood')>0);
  tick(150);
  assert.equal(rubble.stats().active,0);
  assert.equal(cover.length,3);
  assert.ok(cover[2][0].x1<-.3);
  accepting=false;
  rubble.spawn(wall,hit,22,'metal');
  tick(160);
  assert.equal(rubble.stats().active,0);
  assert.equal(cover.length,4);
  assert.equal(rubble.stats().settled,3);
  const narrow={role:'wall',x0:-.12,x1:.12,z0:-.9,z1:.9,y0:0,h:1.1};
  rubble.spawn(narrow,{x:0,y:.5,z:-.6},14,'concrete');
  tick(60);
  assert.equal(cover.length,5);
  assert.ok(cover[4][0].z0-narrow.z0>.95,'single panel should leave an open side');
  rubble.spawn({...roof,x0:22,x1:28},hit,17,'concrete');
  tick(100);
  assert.equal(rubble.stats().active,0);
  assert.equal(cover.length,5,'no permanent pile over an unsupported void');
  assert.ok(rubble.spawn({...roof,role:'floor',h:3.04},hit,3,'metal')>0);
  assert.equal(rubble.shock(hit,.1),0);
  assert.ok(rubble.shock(hit,5)>0);
  if(heavy)world.forEachRigidBody(b=>{
    const v=b.linvel();
    assert.ok(Math.hypot(v.x,v.z)<.921&&v.y<=0,'shock launched a slab');
  });
  tick(2);
  let kicked=false;
  world.forEachRigidBody(b=>{if(Math.abs(b.linvel().x)>.4)kicked=true;});
  assert.ok(kicked);
  for(let i=0;i<180;i++)rubble.spawn({...roof,y0:i+4,h:i+4.2},hit,i,'concrete');
  assert.equal(rubble.stats().active,rubble.stats().capacity);
  assert.ok(rubble.stats().evicted>0);
  assert.equal(rubble.spawn(wall,hit,4,'wood'),0);
  assert.equal(rubble.stats().dropped,1);
  rubble.dispose();rubble.dispose();
  assert.equal(world.bodies.len(),0);
  assert.equal(world.colliders.len(),1);
  assert.equal(scene.children.length,0);
  assert.equal(rubble.spawn(roof,hit,1,'concrete'),0);
  world.free();
  return JSON.stringify([[...sweeps],impacts,cover,rubble.stats()]);
}
// Compare a full cut skin and the unskinned instanced path. Losing the
// west bearing should drop the west edge first without flinging it away.
function cant(mode,map=1,splitRoof=false){
  const scene=new THREE.Scene(),world=new R.World({x:0,y:-16.5,z:0});
  const standalone=mode==='peel'||mode==='stoneCore';
  world.timestep=1/60;
  world.createCollider(R.ColliderDesc.cuboid(20,.15,20).setTranslation(0,-.15,0));
  const landings=[],sweeps=[],cuts=[];
  let tick=0,freed=0;
  const rubble=moduleUnderTest.create(R,world,scene,{
    heavy:true,map,splitRoof,
    cut:mode?()=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(2,.16,2));
      if(mode==='peel')mesh.userData.peel=t=>mesh.userData.peelAge=t;
      if(mode==='stoneCore')mesh.userData.stoneCore=true;
      mesh.geometry.addEventListener('dispose',()=>freed++);
      cuts.push(mesh);return mesh;
    }:null,
    sweep(a,b,speed,key){sweeps.push([tick,key,b.x0,b.y0,b.z0,speed]);},
    shatter(b,p,seed,kind,speed){landings.push([tick,p.x,p.z,seed,kind,speed]);}
  });
  assert.equal(rubble.spawn(roof,hit,125,'concrete',{x:-3,z:0}),9);
  const core=scene.children[0];
  assert.ok(core.castShadow);
  assert.equal(core.count,standalone?0:9);
  assert.ok(cuts.every(m=>m.castShadow===standalone),'absent or duplicate shadow caster');
  const up=new THREE.Vector3(),m=new THREE.Matrix4();
  const previous=new THREE.Vector3(0,1,0);
  for(tick=1;tick<=75;tick++){
    rubble.beforeStep();world.step();rubble.afterStep();
    if(rubble.stats().active<9)continue;
    if(mode){cuts[4].updateMatrix();m.copy(cuts[4].matrix);}
    else core.getMatrixAt(4,m);
    up.set(0,1,0).transformDirection(m);
    assert.ok(up.dot(previous)>.98,'abrupt rotation while falling');
    previous.copy(up);
    if(mode==='peel')assert.equal(cuts[4].userData.peelAge,tick);
    if(mode&&!standalone){
      core.getMatrixAt(4,m);
      const coreUp=new THREE.Vector3(0,1,0).transformDirection(m);
      assert.ok(coreUp.dot(up)>.99999,'skin detached from its rotating core');
    }
    if(tick===12){
      const centre=new THREE.Vector3().setFromMatrixPosition(m);
      assert.ok(centre.x<0&&centre.x>-.08);
      assert.ok(up.x<-.1&&up.y>.9,'slab should cant towards failed support');
    }
    if(tick===18&&splitRoof&&mode){
      const levels=cuts.map(m=>m.position.y);
      assert.ok(Math.max(...levels)-Math.min(...levels)>.5,'tiled roof fell as one plate');
    }
    if(tick===23&&map===0&&mode){
      const slopes=cuts.map(mesh=>new THREE.Vector3(0,1,0).applyQuaternion(mesh.quaternion));
      const tilts=slopes.map(n=>Math.acos(n.y));
      assert.ok(Math.max(...tilts)-Math.min(...tilts)>.08,'roof tilts in lockstep');
      assert.ok(Math.max(...tilts)<.47,'excessive roof rotation');
    }
  }
  assert.equal(landings.length,9);
  assert.ok(landings.every(([,x,z,,kind,speed])=>kind==='concrete'&&speed>8&&Math.abs(x)<2.2&&Math.abs(z)<2.01));
  const times=west=>landings.filter(([,x])=>west?x<-1:x>1).map(([t])=>t);
  assert.ok(Math.max(...times(true))<Math.min(...times(false)),'all cells landed in lockstep');
  // A narrow strip dropped from the tower used to snap level by almost
  // 20 degrees in the frame before impact. Sample until the final draw.
  const strip={role:'roof',x0:-.5,x1:.5,z0:-.5,z1:.5,y0:9,h:9.2};
  assert.equal(rubble.spawn(strip,{x:-4,y:9,z:0},1,'concrete'),1);
  previous.set(0,1,0);
  for(;tick<=175&&rubble.stats().active;tick++){
    rubble.beforeStep();world.step();rubble.afterStep();
    if(!rubble.stats().active)break;
    if(mode){const mesh=cuts.at(-1);mesh.updateMatrix();m.copy(mesh.matrix);}
    else core.getMatrixAt(0,m);
    up.set(0,1,0).transformDirection(m);
    assert.ok(up.angleTo(previous)<.16,'upper-storey strip snapped level');
    previous.copy(up);
  }
  assert.equal(landings.length,10);
  assert.equal(freed,cuts.length);
  rubble.dispose();world.free();
  return {sweeps,landings};
}
function lowDrop(){
  const world=new R.World({x:0,y:-16.5,z:0}),impacts=[];
  world.timestep=1/60;
  world.createCollider(R.ColliderDesc.cuboid(20,.15,20).setTranslation(0,-.15,0));
  const rubble=moduleUnderTest.create(R,world,new THREE.Scene(),{
    heavy:true,shatter(b,p,key,kind){impacts.push(kind);}
  });
  // Identical short falls break brittle masonry before timber or metal.
  for(const [y,expected] of [[.13,['concrete']],[.19,['concrete','wood']],[.3,['concrete','metal','wood']]]){
    for(const [i,kind] of ['wood','metal','concrete'].entries()){
      const x=2*i;
      rubble.spawn({role:'floor',x0:x-.3,x1:x+.3,z0:-.3,z1:.3,y0:y,h:y+.2},{x,y,z:0},1,kind);
    }
    for(let i=0;i<30;i++){rubble.beforeStep();world.step();rubble.afterStep();}
    assert.equal(rubble.stats().active,0);
    assert.deepEqual(impacts.splice(0).sort(),expected);
  }
  rubble.dispose();world.free();
}
// West Loading Dock, panel 505. A direct break in a seed-1123 local
// match leaves two courses resting on each other. Even if route clearance
// rejects the permanent heap, the upper course still has to fall.
function stackedCladding(){
  const world=new R.World({x:0,y:-16.5,z:0});
  world.timestep=1/60;
  world.createCollider(R.ColliderDesc.cuboid(48,.5,48).setTranslation(0,-.5,0)
    .setFriction(.91).setRestitution(.025));
  // Intact header 507 and perpendicular corner return 515.
  world.createCollider(R.ColliderDesc.cuboid(.09,.98,3.5).setTranslation(-20.09,3.36,-26.5)
    .setCollisionGroups(0x0001ffff));
  world.createCollider(R.ColliderDesc.cuboid(2.32,2.17,.09).setTranslation(-22.5,2.17,-29.91)
    .setCollisionGroups(0x0001ffff));
  world.step();
  const panel={i:505,role:'wall',face:'+x',x0:-20.18,x1:-20,y0:0,h:2.38,z0:-30,z1:-27.4,material:'metal'};
  const hit={x:-20,y:1.6370981931686401,z:-28.69076156616211};
  const upper=new Set(),broken=new Set(),deposited=new Set();
  let rejected=0;
  const rubble=moduleUnderTest.create(R,world,new THREE.Scene(),{
    heavy:true,
    cut(p,b,key){if(b.y0>1)upper.add(key);},
    settle(){rejected++;return false;},
    deposit(b,kind,key){deposited.add(key);},
    shatter(b,p,key,kind,speed){
      if(!upper.has(key))return;
      assert.equal(kind,'metal');
      assert.ok(Math.abs(p.y)<.035&&speed>3,'upper sheet shattered without reaching ground');
      assert.ok(!broken.has(key),'duplicate sheet impact');
      broken.add(key);
    }
  });
  try{
    assert.equal(rubble.spawn(panel,hit,1311131786,panel.material),4);
    assert.equal(upper.size,2);
    for(let i=0;i<100&&rubble.stats().active;i++){
      rubble.beforeStep();world.step();rubble.afterStep();
    }
    assert.ok(rejected>0,'the lower jamb must attempt cover placement');
    assert.equal(rubble.stats().settled,0);
    assert.deepEqual(broken,upper,'upper cladding vanished while resting on the lower course');
    assert.ok([...upper].every(key=>deposited.has(key)),'missing broken metal on the floor');
    assert.equal(rubble.stats().active,0);
  }finally{rubble.dispose();world.free();}
}
(async()=>{
  await R.init();
  stackedCladding();
  const legacy=run();
  assert.equal(legacy,run());
  const heavy=run(true);
  assert.notEqual(legacy,heavy);
  assert.equal(heavy,run(true));
  const plain=cant();
  for(const mode of ['peel','stoneCore','skin'])assert.deepEqual(cant(mode),plain);
  for(const mode of [null,'stoneCore','skin'])assert.deepEqual(cant(mode,0),plain,
    'roof rendering changed a crush sweep, seed or landing');
  const courses=cant(null,0,true);
  assert.notDeepEqual(courses,plain);
  for(const mode of ['stoneCore','skin'])assert.deepEqual(cant(mode,0,true),courses);
  lowDrop();
  console.log('Legacy and heavy rubble replay, sweeps, tilt, shadows, stagger, impacts, cover and cleanup passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
