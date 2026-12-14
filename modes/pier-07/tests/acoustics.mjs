// Offline WebAudio scheduling and PCM checks. No browser or output device required.
import assert from 'node:assert/strict';
import {prepareAmbience,startAmbience,updateAmbience,resetAudio,setAudioVolume,playCue}
  from '../src/sound.mjs';

// Record the targets requested of the native mixer without simulating its DSP.
function context(){
  const nodes=[],sources=[];
  let writes=0;
  function param(){
    return {
      value:1,cancelScheduledValues(){},
      setValueAtTime(v,t){assert(Number.isFinite(v+t));this.value=v;writes++},
      linearRampToValueAtTime(v,t){this.setValueAtTime(v,t)},
      setTargetAtTime(v,t,tau){assert(tau>0);this.setValueAtTime(v,t)}
    };
  }
  function node(kind,options){
    const n={kind,...options,outputs:[],
      connect(to,channel=0){this.outputs[channel]=to;return to},
      disconnect(){this.outputs.length=0}
    };
    nodes.push(n);
    return n;
  }
  return {
    destination:{},state:'running',currentTime:0,nodes,sources,
    get writes(){return writes},
    createGain(){return node('gain',{gain:param()})},
    createStereoPanner(){return node('stereo',{pan:param()})},
    createDelay(){return node('delay',{delayTime:param()})},
    createBiquadFilter(){return node('filter',{frequency:param(),Q:param()})},
    createChannelSplitter(){return node('splitter')},
    createChannelMerger(){return node('merger')},
    createBufferSource(){
      const s=node('source',{start(){assert(!this.live);this.live=true},
        stop(){assert(this.live);this.live=false}});
      sources.push(s);return s;
    },
    createBuffer(channels,length,sampleRate){
      const pcm=Array.from({length:channels},()=>new Float32Array(length));
      return {length,sampleRate,numberOfChannels:channels,
        getChannelData:i=>pcm[i],copyToChannel:(p,i)=>pcm[i].set(p)};
    }
  };
}

prepareAmbience(); // Safe without WebAudio.
const audio=context(),other=context();
startAmbience(audio);startAmbience(audio);startAmbience(other);
assert.equal(audio.sources.length,1);
const loop=audio.sources[0],buffer=loop.buffer;
assert(loop.loop&&loop.live);
assert.equal(buffer.numberOfChannels,6);
assert(buffer.numberOfChannels*buffer.length*4<7*1024*1024);
for(let k=0;k<buffer.numberOfChannels;k++){
  const pcm=buffer.getChannelData(k);
  assert.deepEqual(pcm,other.sources[0].buffer.getChannelData(k));
  assert(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<.25));
  assert(pcm.some(v=>Math.abs(v)>.002));
  assert(Math.abs(pcm[0]-pcm.at(-1))<.045,'Loop seam '+k);
}

const splitter=loop.outputs[0],channels=splitter.outputs;
const wash=channels[0].outputs[0],slap=channels[2],tree=channels[3];
const rope=channels[4],rigging=channels[5],cutoff=wash.outputs[0].frequency;
const initialCount=audio.nodes.length;
function move(x,z,yaw=0){
  audio.currentTime+=1/60;
  updateAmbience(audio,x,z,yaw);
  return wash.gain.value;
}
const street=move(0,3.7),outdoorHz=cutoff.value;
const shop=move(-7.3,3.7),shopHz=cutoff.value;
const hall=move(7.75,-.4),hallHz=cutoff.value;
const quay=move(0,-18);
assert(shop<hall&&hall<street&&street<quay);
assert(shopHz<hallHz&&hallHz<outdoorHz);
assert.equal(move(-11.8,4),street,'outside workshop side wall');
assert.equal(move(11.7,3.7),street,'outside warehouse side wall');

// Traverse both buildings' entrances, including the two archways.
for(const [x,z,dx,dz] of [[-3.78,3.7,-1,0],[-7.25,-3.82,0,1],
  [4.68,-.4,1,0],[4.68,-6.65,1,0],[7.75,-8.82,0,1]]){
  let prev=move(x-dx,z-dz),outside=prev;
  for(let k=-19;k<=28;k++){
    const value=move(x+dx*k/20,z+dz*k/20);
    assert(value<=prev+.005&&Math.abs(value-prev)<.025,'Doorway gain step');
    prev=value;
  }
  assert(prev<outside*.6);
}

move(0,-18);const nearSlap=slap.gain.value;
move(-8.75,-18);const nearMast=rigging.gain.value;
move(0,8);const forward=tree.outputs[0].pan.value;
assert(slap.gain.value<nearSlap*.2&&rigging.gain.value<nearMast*.2);
assert(forward>0&&rope.outputs[0].pan.value<0);
move(0,8,Math.PI);
assert(Math.abs(tree.outputs[0].pan.value+forward)<1e-6);
const stable=audio.writes;
for(let i=0;i<500;i++)move(0,8,Math.PI);
assert.equal(audio.writes,stable);
audio.state='suspended';
updateAmbience(audio,-7,4,1);startAmbience(audio);
assert.equal(audio.writes,stable);
audio.state='running';
for(let i=0;i<1000;i++)move(Math.sin(i*.03)*8,Math.cos(i*.03)*13,i*.003);
assert.equal(audio.nodes.length,initialCount);

const master=audio.nodes.find(n=>n.outputs[0]===audio.destination);
setAudioVolume(audio,0);assert.equal(master.gain.value,0);
playCue(audio,'step');playCue(audio,'step');
const first=audio.sources[1].buffer;
assert.notEqual(first,audio.sources[2].buffer);
resetAudio(audio);
assert.equal(master.gain.value,0);
assert.equal(audio.sources.filter(s=>s.live).length,1);
assert(audio.sources.slice(0,-1).every(s=>!s.outputs.length));
assert.equal(audio.sources.at(-1).buffer,buffer);
assert.equal(audio.sources.at(-1).outputs[0],splitter);
resetAudio(audio);startAmbience(audio);
assert.equal(audio.sources.length,4);
playCue(audio,'step');assert.equal(audio.sources.at(-1).buffer,first);
setAudioVolume(audio,2);assert(master.gain.value>0&&master.gain.value<=1);
audio.state='closed';
const before=audio.writes;
startAmbience(audio);updateAmbience(audio,-7,3);resetAudio(audio);setAudioVolume(audio,0);
assert.equal(audio.writes,before);
console.log('Acoustics OK',{channels:buffer.numberOfChannels,bytes:buffer.numberOfChannels*buffer.length*4,
  wash:{street,shop,hall,quay}});
