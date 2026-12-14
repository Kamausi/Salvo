// The trailer can be captured at any cadence. Validate the path and all six
// contacts through the live first-person controller, including its real walls.
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {world} from '../src/world.mjs';
import {makeGame} from '../src/play.mjs';
import {take} from '../tools/take.mjs';
const {colliders,tris}=world(), scene=new T.Scene();
const camera=new T.PerspectiveCamera(54,16/9,.045,475);
let state;
const game=makeGame({scene,camera,colliders,onState:s=>state=s});
const advance=take(game,camera);
const ray=new T.Ray(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),contact=new T.Vector3();
const position=camera.position.clone(), rotation=camera.quaternion.clone();
const patrol=game.targets.map(actor=>actor.position.clone());
const obstacles=colliders.filter(({min,max})=>min[1]<1.75&&max[1]>.01);
for(let i=1;i<=1200;++i){
  const hits=state.hits;
  advance(i/60);
  assert.ok(camera.position.distanceTo(position)<.06,'Unexpected displacement at frame '+i);
  assert.ok(camera.quaternion.angleTo(rotation)<.03,'Abrupt turn at frame '+i);
  assert.ok(Math.abs(camera.position.y-1.65)<.04,'Camera left eye height');
  position.copy(camera.position);rotation.copy(camera.quaternion);
  for(const [j,actor] of game.targets.entries()){
    const p=actor.position;
    assert.ok(patrol[j].distanceTo(p)<2.2/60,'Patrol teleported at frame '+i);
    patrol[j].copy(p);
    for(const {min,max} of obstacles){
      const dx=Math.max(0,min[0]-p.x,p.x-max[0]),dz=Math.max(0,min[2]-p.z,p.z-max[2]);
      assert.ok(dx*dx+dz*dz>.29**2,'Infantry clipped into architecture at frame '+i);
    }
  }
  if(state.hits===hits)continue;
  ray.origin.copy(camera.position);
  camera.getWorldDirection(ray.direction);
  const distance=ray.origin.distanceTo(game.targets[hits].position.clone().add(new T.Vector3(0,1.23,0)));
  // Even thin decorative geometry without a game collider cannot hide a hit.
  for(const {pos} of tris){
    if(ray.intersectTriangle(a.fromArray(pos[0]),b.fromArray(pos[1]),c.fromArray(pos[2]),false,contact))
      assert.ok(ray.origin.distanceTo(contact)>distance-.29,'Obstructed frame '+i+JSON.stringify([contact,pos]));
  }
}
assert.equal(state.won,true);
assert.equal(state.hits,6);
assert.ok(Math.abs(state.elapsed-19.5)<=1/120+1e-8);
assert.ok(camera.position.z< -12.5);
const audioLog=game.events.slice();
assert.equal(audioLog.filter(e=>e.type==="shot").length,18);
assert.equal(audioLog.filter(e=>e.type==="hit").length,12);
assert.ok(audioLog.some(e=>e.type==='ready'));
advance(0);
assert.equal(state.hits,0);
for(let i=1;i<=480;i++)advance(i/24);
assert.deepEqual(game.events,audioLog,'Capture cadence changed the input replay');
assert.equal(state.ammo,24);
assert.equal(state.reserve,108);
assert.ok(state.health>0 && state.health<100);
assert.equal(audioLog.filter(e=>e.type==="kill").length,6);
const report=[state.hits,state.elapsed.toFixed(3),state.score];
assert.equal(game.settling,true);
for(let i=0;i<120;i++)game.step(1/120,{shoot:true,forward:1});
assert.equal(game.settling,false);
assert.equal(state.flash,0);
assert.deepEqual(game.events,audioLog);
assert.deepEqual([state.hits,state.elapsed.toFixed(3),state.score],report);
advance(0);
assert.equal(state.health,100);
assert.equal(state.ammo,30);
assert.equal(state.reserve,120);
assert.equal(game.events.length,0);
for(let i=0;i<360&&!state.done;i++)game.step(.25,{});
assert.ok(state.done&&!state.won&&state.health===0);
// Retreat into the workshop. The walls must break sightlines long enough to
// regain health, and running down the clock in there still loses the round.
game.start({interactive:false});
const walk=(steps,yaw)=>{for(let i=0;i<steps;i++)game.step(1/60,{forward:1,yaw})};
walk(137,0);walk(94,Math.PI/2);
assert.ok(state.health<100&&camera.position.x< -4.5);
walk(91,Math.PI);
game.pause();
const paused=state.elapsed;
game.step(.25,{shoot:true});
assert.equal(state.elapsed,paused);
game.resume();
for(let i=0;i<360&&!state.done;i++)game.step(.25,{});
assert.ok(state.done&&!state.won&&state.health===100&&state.seconds===0);
game.dispose();
assert.equal(scene.children.length,0);
console.log("Take OK",report[0],"eliminations at",report[1],"s, score",report[2]);
