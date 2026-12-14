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
function run(){
  const scene=new THREE.Scene(),world=new R.World({x:0,y:-9.81,z:0});
  world.timestep=1/60;
  world.createCollider(R.ColliderDesc.cuboid(20,.15,20).setTranslation(0,-.15,0).setCollisionGroups(0x00010004));
  const sweeps=new Map(),impacts=[],cover=[];
  let accepting=true;
  const rubble=moduleUnderTest.create(R,world,scene,{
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
  world.forEachCollider(c=>{if(c.parent())assert.equal(c.collisionGroups(),0x00040005);});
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
(async()=>{
  await R.init();
  assert.equal(run(),run());
  console.log('Rubble replay, full slab sweeps, impacts, breach, cover acceptance, shock and pool cleanup passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
