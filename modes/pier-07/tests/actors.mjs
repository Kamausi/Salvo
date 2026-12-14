// Player vs. patrol collision, including the live dispatch from makeGame.
import assert from 'node:assert/strict';
import {Box3,PerspectiveCamera,Scene,Vector3} from '../vendor/three.module.min.js';
import {makeMovement} from '../src/movement.mjs';
import {makeGame} from '../src/play.mjs';
import {world} from '../src/world.mjs';

const dt=1/120, sprint={forward:1,sprint:true};
const patrol=(x,z,y=0)=>({hp:100,body:{position:new Vector3(x,y,z)}});

function trial(actors,walls=[]){
  const feet=new Vector3(),v=new Vector3();
  const motor=makeMovement(feet,v,walls);
  function run(ticks,yaw=0,input=sprint){
    for(let i=0;i<ticks;i++){
      const x=feet.x,z=feet.z;
      motor.step(input,yaw,0,dt,actors);
      assert.ok(Math.hypot(feet.x-x,feet.z-z)<=5.5*dt+1e-8,'contact accelerated player');
      for(const {hp,body} of actors){
        const p=body.position;
        if(hp<=0||p.y>=feet.y+motor.height)continue;
        assert.ok(Math.hypot(feet.x-p.x,feet.z-p.z)>=.55-1e-8,'entered actor');
      }
      for(const wall of walls)assert.ok(wall.distanceToPoint(feet)>=.29-1e-8,'entered wall');
    }
  }
  return {feet,motor,run};
}

// Neither crouching nor jumping slips through a standing opponent. A downed
// opponent is removed from movement immediately, before their pose finishes.
{
  const actor=patrol(0,-2);
  const {feet,motor,run}=trial([actor]);
  run(100);
  assert.ok(Math.abs(feet.z+1.45)<1e-8&&motor.speed<1e-8);
  motor.queueJump();run(80);
  run(35,0,{crouch:true,forward:1});
  assert.ok(motor.crouch===1&&Math.abs(feet.z+1.45)<1e-8);
  actor.hp=0;run(75);
  assert.ok(feet.z< -3);
}

// A glancing contact retains tangential speed. Check each direction and
// verify that a patrol on another level doesn't create an invisible wall.
for(const side of [-1,1]){
  const {feet,run}=trial([patrol(.33*side,-2),patrol(0,-3,2)]);
  run(130);
  assert.ok(feet.z< -4&&feet.x*side< -.2);
}

// Movement into a pinched corner must stop. A turn into free space must
// still work without backing up or resetting a collision flag.
const wall=new Box3(new Vector3(-2,0,-8),new Vector3(-.34,3,8));
for(const {run,feet} of [trial([patrol(.28,-2)],[wall]),
                         trial([patrol(-.37,-2),patrol(.37,-2)])]){
  run(180);
  assert.ok(feet.z> -1.7&&feet.z< -1.4);
  run(90,-Math.PI/2);
  assert.ok(feet.x>2);
}

// Follow the nearest patrol on the real map, using only player input.
// The camera can sway up to 2 cm away from the centre of the player.
{
  const camera=new PerspectiveCamera(54,16/9,.045,475);
  const game=makeGame({scene:new Scene(),camera,colliders:world().colliders});
  let nearest=Infinity;
  for(let attempt=0;attempt<2;attempt++){
    game.start({interactive:false});
    const target=game.targets[0].position;
    let distance=Infinity;
    for(let i=0;i<360;i++){
      const yaw=Math.atan2(camera.position.x-target.x,camera.position.z-target.z);
      game.step(dt,{...sprint,yaw});
      distance=Math.min(distance,Math.hypot(camera.position.x-target.x,camera.position.z-target.z));
    }
    assert.ok(distance>=.53&&distance<.58,'camera missed patrol contact or entered mesh');
    if(attempt)assert.equal(distance,nearest,'restart changed player collision');
    nearest=distance;
  }
  game.dispose();
}
console.log('Actor collision OK: sprint, slide, turning, wall pinch, removal and restart');
