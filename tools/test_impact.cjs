// Run the actual presentation code with a zeroed camera each render.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync('src/game.js','utf8');
const camera = () => ({position:{x:0,y:0,z:0},rotation:{y:0,z:0}});
const origin = camera().position;
const landing = vm.runInNewContext(fs.readFileSync('src/environment/impact.js','utf8')+'\nSalvoLanding');
function sample(dt=1/60,enabled=true) {
  const c=camera();
  landing.apply(c,dt,enabled);
  return c;
}
function hit(x=2,speed=9,volume=1,kind='concrete') {
  landing.hit({x,y:0,z:0},origin,speed,volume,kind);
}
hit(14);hit(1,3);hit(1,10,.03);
assert.deepEqual(sample(),camera());
hit();
const wave=sample();
assert.ok(wave.position.y<-.02 && wave.position.y>-.045);
assert.ok(wave.rotation.z>0 && wave.position.x>0);
hit(9); // a weaker contact must not restart the stronger pulse
assert.deepEqual(sample(),wave);
assert.notDeepEqual(sample(),wave);
for(let i=0;i<20;i++)sample();
assert.deepEqual(sample(),camera());
hit(-2);
const opposite=sample();
assert.equal(opposite.position.y,wave.position.y);
assert.equal(opposite.rotation.z,-wave.rotation.z);
assert.equal(opposite.position.x,-wave.position.x);
assert.deepEqual(sample(1/60,false),camera());
assert.deepEqual(sample(),camera());
hit(2,9,1,'wood');assert.ok(sample().position.y>wave.position.y);
landing.reset();assert.deepEqual(sample(),camera());
for(const yaw of [Math.PI/2,Math.PI,-Math.PI/2,.73]) {
  const rx=Math.cos(yaw),rz=-Math.sin(yaw);
  for(const front of [true,false]) {
    const c=camera();
    c.rotation.y=yaw;
    landing.hit({x:2*(front?rz:rx),y:0,z:2*(front?-rx:rz)},origin,9,1,'concrete');
    landing.apply(c,1/60,true);
    assert.ok(Math.abs(c.position.y-wave.position.y)<1e-7);
    assert.ok(Math.abs(c.rotation.z-(front?0:wave.rotation.z))<1e-7);
    assert.ok(Math.abs(c.position.x*rx+c.position.z*rz-(front?0:wave.position.x))<1e-7);
    assert.ok(Math.abs(c.position.x*rz-c.position.z*rx)<1e-7);
    landing.reset();
  }
}
for(const hz of [30,60,120,144]) {
  hit();
  const frames = Array.from({length:Math.ceil(.35*hz)},()=>sample(1/hz));
  assert.deepEqual(frames[0],wave);
  assert.deepEqual(frames.at(-1),camera());
  assert.ok(frames.some(c=>c.position.y>0));
}
// Use the same procedural event list that warms the browser's offline bank.
const start=src.indexOf('const RiposteFoley ='), end=src.indexOf('if(typeof module',start);
assert.ok(start>=0 && end>start);
const {impact}=vm.runInNewContext(src.slice(start,end)+'\nRiposteFoley');
for(const sound of ['strain','land','collapse','glass']){
  const notes=impact(sound,()=>.5);
  assert.deepEqual(notes,impact(sound,()=>.5));
  assert.notDeepEqual(notes,impact(sound,()=>.9));
  assert.ok(notes.some(n=>n.noise) && notes.some(n=>!n.noise));
  for(const n of notes) {
    assert.ok(n.duration>n.attack && n.attack>0 && n.at>=0 && n.at+n.duration<=1);
    assert.ok(n.gain>0 && n.gain<=1 && n.f0>0 && n.f0<12000 && n.f1>0 && n.f1<12000);
  }
  if(sound==='land')assert.ok(notes.filter(n=>!n.noise&&n.f1<=36&&n.f0>n.f1).length===2);
  if(sound==='strain')assert.ok(notes.filter(n=>n.noise && n.at>0).length===4);
}
console.log('Landing response, reduced motion, frame timing and procedural fracture sounds passed.');
