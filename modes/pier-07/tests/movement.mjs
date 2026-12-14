// Offline controller checks. No WebGL context or assets required.
import assert from 'node:assert/strict';
import {Vector3, Box3, Scene, PerspectiveCamera} from '../vendor/three.module.min.js';
import {makeMovement} from '../src/movement.mjs';
import {makeGame} from '../src/play.mjs';

const dt=1/120;
function near(a,b){assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`)}
function motor(...boxes){
  const p=new Vector3(),v=new Vector3();
  const m=makeMovement(p,v,boxes.map(([a,b])=>new Box3(new Vector3(...a),new Vector3(...b))));
  const go=(n,input={})=>{for(let j=0;j<n;j++)m.step(input,0,input.aim?1:0,dt)};
  return {p,v,m,go};
}

// Crouch has a finite ease-in/ease-out, never a teleport or a sprint bonus.
{
  const {p,m,go}=motor();
  go(11,{crouch:true});near(m.crouch,.5);near(m.eyeHeight,1.34);
  go(11,{crouch:true});near(m.crouch,1);near(m.eyeHeight,1.03);
  go(48,{crouch:true,forward:1,right:1,sprint:true});
  assert.ok(!m.sprinting);near(m.speed,1.85);near(p.x,-p.z);
  go(24,{crouch:true,forward:1,aim:true});near(m.speed,1.3);
  go(13);near(m.crouch,.5);near(m.speed,0);
  go(13);near(m.crouch,0);near(m.height,1.78);
  go(60,{sprint:true,forward:1});near(m.speed,5.5);
  const z=p.z;
  go(20);near(m.speed,0);
  assert.ok(z-p.z>.34&&z-p.z<.46,'Unexpected sprint stopping distance');
}

// The full footprint, including the trailing edge, must leave a low lintel
// before the body expands. A buffered jump in the tunnel must not escape.
{
  const {p,m,go}=motor([[-2,1.19,-4],[2,3,-1]]);
  go(50,{forward:1});near(p.z,-.71);
  go(22,{crouch:true});
  go(95,{crouch:true,forward:1});
  assert.ok(m.standBlocked&&p.z< -1.8);
  m.queueJump();go(60);
  assert.ok(m.standBlocked&&m.grounded);near(m.height,1.16);
  for(let i=0;i<240&&p.z> -4.29;i++){
    go(1,{forward:1,sprint:true});
    near(m.height,1.16);near(p.y,0);assert.ok(!m.sprinting);
  }
  assert.ok(p.z<=-4.29&&!m.standBlocked);
  go(26);near(m.height,1.78);
}
{
  const {p,m,go}=motor([[-1,1.12,-2],[1,3,-1]]);
  go(100,{crouch:true,forward:1});near(p.z,-.71);
  go(26);near(m.height,1.78);
}
{
  const {p,m,go}=motor([[1,0,-7],[1.2,3,5]],[[-1,2,-6],[1,3,3]]);
  go(80,{forward:1,right:1});near(p.x,.71);
  assert.ok(p.z< -1.4,'Wall should preserve tangential movement');
  m.queueJump();go(1);
  assert.ok(!m.grounded);
  for(let i=0;i<14;i++){
    go(1,{crouch:true});
    near(m.crouch,0);
    assert.ok(p.y+m.height<=2+1e-8,'Ceiling penetrated');
  }
  go(40);assert.ok(m.grounded);
}

function trial(colliders=[]){
  const scene=new Scene(),camera=new PerspectiveCamera(54,16/9,.045,475);
  let state;
  const g=makeGame({scene,camera,colliders,onState:s=>state=s});
  g.start({interactive:false});
  return {g,camera,get state(){return state}};
}

// Identical input segments sampled above and below the simulation frequency.
{
  const run=trial();
  const samples=hz=>{
    run.g.start({interactive:false});
    const out=[];
    for(const input of [{forward:1},{forward:1,crouch:true},{right:1,crouch:true},{},{jump:true},{jump:true}]){
      for(let i=0;i<hz/2;i++)run.g.step(1/hz,input);
      const {grounded,crouch,speed,elapsed}=run.state;
      out.push([run.camera.position.toArray(),grounded,crouch,speed,elapsed]);
    }
    assert.ok(run.state.grounded,'Held jump repeated on landing');
    return out;
  };
  const reference=samples(120);
  for(const hz of [30,60,144,240])assert.deepEqual(samples(hz),reference);
  run.g.dispose();
}

// Cover only conceals a crouched player when the eyes are hidden as well.
for(const top of [1.17,.92]){
  const {g}=trial([{min:[-10,0,10.9],max:[10,top,11.15]}]);
  for(let i=0;i<16;i++)g.step(.25,{crouch:true});
  assert.equal(g.events.some(e=>e.type==='enemy'),top<1);
  for(let i=0;i<10;i++)g.step(.25,{});
  assert.ok(g.events.some(e=>e.type==='enemy'));
  g.dispose();
}

// Use a mock input source to exercise keyboard repeat, gamepad holds and
// focus changes without granting pointer lock or opening an audio device.
{
  const previous=globalThis.window;
  const pad={axes:[0,0,0,0],buttons:Array.from({length:12},()=>({pressed:false}))};
  const win=globalThis.window=Object.assign(new EventTarget(),{navigator:{getGamepads:()=>[pad]}});
  const key=(type,code,repeat=false)=>win.dispatchEvent(Object.assign(new Event(type),{code,repeat}));
  const run=trial(),{g}=run;
  try{
    g.start();
    key('keydown','KeyC');g.step(.2);
    assert.ok(run.state.crouched);near(run.state.eyeHeight,1.03);
    key('keyup','KeyC');g.step(.25);
    key('keydown','Space');g.pause();
    const time=run.state.elapsed;
    pad.buttons[0].pressed=pad.buttons[1].pressed=true;pad.axes[1]=-1;
    g.step(.2);near(run.state.elapsed,time);
    g.resume();key('keydown','KeyC',true);g.step(.2);
    assert.ok(run.state.grounded&&!run.state.crouched);near(run.state.speed,0);
    pad.buttons[0].pressed=pad.buttons[1].pressed=false;pad.axes[1]=0;
    g.step(dt);pad.buttons[1].pressed=true;g.step(.2);
    assert.ok(run.state.crouched);
    g.start();g.step(.2);
    assert.ok(run.state.grounded&&!run.state.crouched);near(run.state.eyeHeight,1.65);
    key('keydown','Space');g.step(dt);assert.ok(!run.state.grounded);
    g.start();g.step(dt);assert.ok(run.state.grounded);near(run.state.speed,0);
  }finally{
    g.dispose();
    if(previous===undefined)delete globalThis.window;else globalThis.window=previous;
  }
}
console.log('Movement OK: stance, braking, headroom, walls, cover, cadence and input reset');

// Mouse button chords generate one pointerdown and one pointerup for an
// entire drag. There is, however, one mouse event per individual button.
{
  const oldWin=globalThis.window;
  const canvas=new EventTarget(),win=globalThis.window=new EventTarget();
  const doc=canvas.ownerDocument=Object.assign(new EventTarget(),{pointerLockElement:canvas});
  let state;
  const game=makeGame({scene:new Scene(),camera:new PerspectiveCamera(),canvas,onState:value=>state=value});
  const down=(button,first=false)=>{
    if(first)canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{button}));
    canvas.dispatchEvent(Object.assign(new Event('mousedown'),{button}));
  };
  const up=(button,last=false)=>{
    if(last)win.dispatchEvent(Object.assign(new Event('pointerup'),{button}));
    win.dispatchEvent(Object.assign(new Event('mouseup'),{button}));
  };
  try{
    for(const first of [0,2]){
      game.start();down(first,true);down(2-first);
      game.step(.2);
      assert.ok(state.aim>.9 && state.ammo===28,'Both buttons should work together');
      up(first);game.step(.2);
      assert.equal(state.ammo,first===0?28:26);
      assert.equal(state.aim>.9,first===0);
      up(2-first,true);
      const ammo=state.ammo;game.step(.25);
      assert.equal(state.ammo,ammo);assert.ok(state.aim<.04);
    }
    game.start();doc.pointerLockElement=null;
    down(0,true);up(0,true);game.step(.2);assert.equal(state.ammo,29);
    down(0,true);win.dispatchEvent(new Event('pointercancel'));up(0,true);
    game.step(.2);assert.equal(state.ammo,29);
  }finally{
    game.dispose();
    if(oldWin===undefined)delete globalThis.window;else globalThis.window=oldWin;
  }
}
console.log('Mouse input OK: both button orders, drag fallback and cancel');
