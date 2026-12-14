// Plain mutable snapshots exercise the browser input adapter without a DOM.
import assert from 'node:assert/strict';
import {createPad,readPads} from '../src/pad.mjs';

function device(index=0){
  return {id:'standard-'+index,index,connected:true,mapping:'standard',
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
}
const almost=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
const atRest=createPad().sample([]);
assert.equal(atRest.connected,false);
for(const key of ['forward','right','lookX','lookY'])assert.equal(atRest[key],0);
for(const key of ['jump','crouch','sprint','reload','interact','aim','shoot',
  'start','pause','restart','prev','next'])assert.equal(atRest[key],false);

// Optional and policy-blocked browser API, sparse arrays and a missing mapping
// on older mocks. A controller exposing an unrecognized layout is skipped.
{
  assert.deepEqual(readPads(null),[]);
  assert.deepEqual(readPads({}),[]);
  assert.deepEqual(readPads({getGamepads(){throw Error('SecurityError')}}),[]);
  const raw=device(0),p=device(2);
  raw.mapping='';
  const nav={pads:[raw,null,p],getGamepads(){return this.pads}};
  assert.equal(readPads(nav),nav.pads);
  const pad=createPad();
  assert.equal(pad.sample(readPads(nav)).index,2);
  p.connected=false;
  assert.deepEqual(pad.sample(readPads(nav)),atRest);
  assert.equal(pad.sample([{axes:[0,-1],buttons:[]}]).forward,1);
}

// Radial thresholds, diagonal normalization, angle preservation and both
// response curves. An axis inside the square deadzone can still be active.
{
  const p=device(),sample=()=>controller.sample([p]),controller=createPad();
  p.axes=[.16,0,0,-.13];
  assert.deepEqual(sample(),{...atRest,connected:true,index:0});
  p.axes=[.12,-.12,.1,-.1];
  const diag=sample();
  assert.ok(diag.right>0&&diag.lookX>0);
  almost(diag.forward,diag.right);
  almost(diag.lookY,-diag.lookX);
  p.axes=[.3,-.4,-.3,.4];
  const a=sample();
  almost(a.right/a.forward,.75);
  almost(a.lookX/a.lookY,-.75);
  almost(Math.hypot(a.right,a.forward),((.5-.16)/.84)**1.25);
  almost(Math.hypot(a.lookX,a.lookY),((.5-.13)/.87)**1.65);
  p.axes=[1,-1,-1,1];
  const b=sample();
  almost(Math.hypot(b.right,b.forward),1);
  almost(Math.hypot(b.lookX,b.lookY),1);
  p.axes=[NaN,Infinity,undefined,0];
  assert.deepEqual(sample(),{...atRest,connected:true,index:0});
}

// Gameplay actions are continuous. Mutating the source never retroactively
// mutates a previous sample. Trigger hysteresis works with analog-only pads.
{
  const p=device(),pad=createPad();
  for(const key of [0,1,2,3,6,7,10])p.buttons[key].pressed=true;
  const held=pad.sample([p]);
  for(const action of ['jump','crouch','reload','interact','aim','shoot','sprint'])
    assert.equal(held[action],true);
  assert.deepEqual(pad.sample([p]),held);
  p.buttons.forEach(b=>b.pressed=false);
  assert.deepEqual(pad.sample([p]),{...atRest,connected:true,index:0});
  assert.equal(held.shoot,true);
  for(const [amount,on] of [[.36,false],[.46,true],[.34,true],[.26,false]]){
    p.buttons[7].value=amount;
    assert.equal(pad.sample([p]).shoot,on);
  }
}

// Held menu buttons cannot both activate a menu item and act in the world.
{
  const p=device(),pad=createPad();
  const poll=mode=>pad.sample([p],mode);
  p.buttons[0].pressed=true;
  assert.ok(poll('ready').start);
  assert.ok(!poll('ready').start);
  assert.ok(!poll('play').jump);
  p.buttons[0].pressed=false;poll('play');
  p.buttons[0].pressed=true;
  assert.ok(poll('play').jump);
  p.buttons[9].pressed=true;
  assert.ok(poll('play').pause);
  assert.ok(!poll('play').pause);
  assert.ok(!poll('pause').start);
  p.buttons[9].pressed=false;poll('pause');
  p.buttons[9].pressed=true;
  assert.ok(poll('pause').start);
  assert.ok(!poll('play').pause);
  p.buttons[3].pressed=true;
  assert.ok(poll('end').restart);
  assert.ok(!poll('end').restart);
  assert.ok(!poll('play').interact);
  p.buttons[3].pressed=false;poll('pause');
  p.buttons[3].pressed=true;
  assert.ok(poll('pause').restart);
  for(const [key,action] of [[14,'prev'],[15,'next']]){
    p.buttons[key].pressed=true;
    assert.ok(poll('ready')[action]);
    assert.ok(!poll('ready')[action]);
    p.buttons[key].pressed=false;poll('ready');
  }
  p.buttons[14].pressed=p.buttons[15].pressed=true;
  const both=poll('ready');
  assert.ok(!both.prev&&!both.next);
  assert.deepEqual(poll('benchmark'),{...atRest,connected:true,index:0});
}

// Pause, focus changes and restarting require neutral sticks and release.
// Each stick and button re-arms independently.
{
  const p=device(),pad=createPad();
  p.axes=[0,-1,1,0];
  p.buttons[1].pressed=true;
  p.buttons[7].value=.8;
  pad.reset([p]);
  p.axes=[1,0,0,-1];
  assert.deepEqual(pad.sample([p]),{...atRest,connected:true,index:0});
  p.axes=[0,0,1,0];p.buttons[1].pressed=false;
  pad.sample([p]);
  p.axes=[0,-1,0,-1];p.buttons[1].pressed=true;
  const partial=pad.sample([p]);
  assert.equal(partial.forward,1);
  assert.ok(partial.crouch&&!partial.shoot);
  assert.equal(partial.lookY,0);
  p.axes=[0,0,0,0];p.buttons[7].value=0;pad.sample([p]);
  p.axes[3]=-1;p.buttons[7].value=.8;
  const live=pad.sample([p]);
  assert.ok(live.shoot&&live.lookY===-1);
  assert.deepEqual(pad.sample([null]),atRest);
  assert.deepEqual(pad.sample(null),atRest);
}

// Keep the current slot when an earlier one appears. A hot swap must not
// carry an already-held Start button into a fresh pause event.
{
  const a=device(),b=device(1),pad=createPad();
  assert.equal(pad.sample([null,b]).index,1);
  assert.equal(pad.sample([a,b]).index,1);
  b.connected=false;
  a.buttons[9].pressed=true;
  assert.deepEqual(pad.sample([a,b]),{...atRest,connected:true,index:0});
  assert.ok(!pad.sample([a]).pause);
  a.buttons[9].pressed=false;pad.sample([a]);
  a.buttons[9].pressed=true;
  assert.ok(pad.sample([a]).pause);
}
console.log('Gamepad OK: response, triggers, gameplay, menu edges, reset and hot swap');
