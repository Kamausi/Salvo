import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sampleRate,cue} from '../src/sound.mjs';
import {world} from '../src/world.mjs';
import * as T from '../vendor/three.module.min.js';
import {makeGame} from '../src/play.mjs';
import {take} from '../tools/take.mjs';
import {summarize} from '../src/benchmark.mjs';
assert.equal(summarize([15,16,17,32]).meanFPS,50);
assert.equal(summarize([15,16,17,32]).p95ms,32);
const tmp=mkdtempSync(join(tmpdir(),'pier-mix-'));
const {colliders}=world(),camera=new T.PerspectiveCamera(54,16/9,.045,475);
const game=makeGame({scene:new T.Scene(),camera,colliders});
try{
  const play=take(game,camera);
  play(20);
  const events=game.events;
  assert.equal(events.at(-1).type,'win');
  for(const [i,e] of events.entries()){
    assert.ok(e.time>=0 && e.time<=20 && Math.abs(e.pan)<=1 && e.gain>0);
    if(i)assert.ok(e.time>=events[i-1].time);
    const pcm=cue(e.type);
    assert.ok(pcm.every(Number.isFinite) && pcm.some(x=>Math.abs(x)>.001),e.type);
  }
  const json=join(tmp,'events.json'),wav=join(tmp,'mix.wav');
  writeFileSync(json,JSON.stringify(events));
  const log=execFileSync(process.execPath,[fileURLToPath(new URL('../tools/soundtrack.mjs',import.meta.url)),json,wav]);
  const result=JSON.parse(log);
  assert.equal(result.events,events.length);
  const data=readFileSync(wav);
  assert.equal(data.readUInt16LE(22),2);
  assert.equal(data.readUInt32LE(24),48000);
  assert.equal(data.length,44+sampleRate*20*4);
  assert.ok(result.rms>-36 && result.rms< -6);
  console.log('Audio mix OK', result);
}finally{
  game.dispose();
  rmSync(tmp,{recursive:true,force:true});
}
