// Identical PCM synthesis in the browser and trailer exporter. All percussion
// comes from filtered impulses and noise, including the distant stone returns.
export const sampleRate=48000;
const {PI,sin,exp,tanh,min,max}=Math,tau=2*PI;
const durations={step:.25,shot:.65,enemy:.72,hit:.19,kill:.39,miss:.29,damage:.53,
  reload:1.65,ready:.21,win:1.61,time:1.2};
const randomSource=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
const cache=new Map();
function resonances(pcm,sampleRate,rand){
  // A low- and high-cut pair with independent attack and decay constants.
  function grit(at,volume,lo,hi,decay,rise=.0005){
    const a=1-exp(-tau*lo/sampleRate),b=1-exp(-tau*hi/sampleRate);
    const tail=exp(-1/(sampleRate*decay)),start=exp(-1/(sampleRate*rise));
    let dark=0,light=0,amp=volume,fade=1;
    at=Math.round(at*sampleRate);
    const end=min(pcm.length,at+decay*sampleRate*7);
    for(let i=at;i<end;i++){
      const n=rand()+rand()-1;
      light+=b*(n-light);dark+=a*(light-dark);
      pcm[i]+=amp*(1-fade)*(light-dark);
      amp*=tail;fade*=start;
    }
  }
  // Short resonances for leather, steel, masonry and the low drum.
  function ring(at,volume,hz,decay,bend=0,rise=.0006){
    at=Math.round(at*sampleRate);
    const end=min(pcm.length,at+decay*sampleRate*7);
    const rate=exp(-1/(sampleRate*decay)),start=exp(-1/(sampleRate*rise));
    const fall=exp(-1/(sampleRate*.012)),step=tau*hz/sampleRate;
    let phase=0,fade=1;
    for(let i=at;i<end;i++){
      phase+=step*(1+bend);
      pcm[i]+=volume*(1-fade)*sin(phase);
      bend*=fall;volume*=rate;fade*=start;
    }
  }
  return {grit,ring};
}

export function cue(type,variant=0){
  if(!Object.hasOwn(durations,type))throw new Error('Unknown cue '+type);
  const id=Object.keys(durations).indexOf(type)*3+(variant%3);
  if(cache.has(id))return cache.get(id);
  const rand=randomSource(9901+id*76117);
  const pcm=new Float32Array(Math.round(durations[type]*sampleRate));
  const {grit,ring}=resonances(pcm,sampleRate,rand);
  function clack(at,v){
    const f=1+rand()*.23;
    grit(at,v*.81,810,9900,.009);
    grit(at+.001,v*.73,230,2250,.016);
    ring(at,v*.18,373*f,.014);
    ring(at,v*.12,1395*f,.025);
    ring(at,v*.07,3622*f,.035);
  }
  const shift=rand()*.13+.935;
  switch(type){
    case 'shot': case 'enemy':{
      const close=type==='shot';
      const level=close?1:.61;
      grit(0,level*1.85,610,close?13900:4900,.011,.0001);
      grit(.001,level*2.9,125,close?2100:1260,.046);
      grit(.009,level*1.61,62,440,.079);
      ring(.001,level*.64,(close?73:113)*shift,.052,1.8);
      ring(.001,level*.31,193*shift,.019,2.4);
      if(close){clack(.032,.36);clack(.086,.31)}
      // Uneven masonry returns soften with distance from the first transient.
      for(const at of [.037,.071,.123,.218]){
        grit(at+rand()*.006,.73*exp(-at*8),180,3650-8200*at,.078,.002);
      }
      grit(.078,.47,80,940,.144,.019);
      break;
    }
    case 'step':
      ring(0,.105,74*shift,.036,.56);
      grit(0,.62,91,695,.034);
      grit(.006,.24,740,6140,.018);
      grit(.048,.14,590,3850,.039,.013);
      for(let i=0;i<6;i++)grit(.019+rand()*.112,.118,960,10900,.0027);
      break;
    case 'hit': case 'kill':
      grit(.018,.93,146,2510,.032);
      grit(.018,.44,1230,9020,.019);
      ring(.018,.21,126*shift,.026,1.2);
      clack(.042,.35);
      if(type==='kill'){
        ring(.091,.25,62,.096,.85);
        grit(.09,.59,135,1980,.055);
        clack(.122,.49);
      }
      break;
    case 'miss':
      grit(.021,.58,311,7710,.023);
      ring(.024,.11,472*shift,.022,.67);
      for(let i=0;i<6;i++)grit(.04+rand()*.18,.19,1050,9800,.0054);
      break;
    case 'damage':
      ring(0,.29,48,.14,1.3);
      grit(.004,1.36,35,830,.084);
      grit(.008,.57,960,4200,.025);
      ring(.25,.115,57,.058,.7);break;
    case 'reload':
      for(const at of [0,.32,.68,1.11,1.49])grit(at,.19,285,3600,.063,.022);
      for(const [at,g] of [[.12,.6],[.165,.34],[.33,.45],[.72,.31],[.91,.38],[1.025,.71],[1.08,.38],[1.385,.62],[1.486,.52]])clack(at,g);
      grit(.83,.48,450,3060,.085,.037);
      ring(1.025,.12,117,.043,.43);break;
    case 'ready':clack(0,.33);grit(.021,.22,430,2350,.044);break;
    case 'win': case 'time':
      ring(0,.17,52,.232,1);
      grit(0,.61,85,1240,.118);
      for(const [i,hz] of (type==='win'?[146.83,220,293.66,349.23]:[146.83,130.81,98]).entries()){
        ring(i*.154,.094,hz,.297,0,.011);
        ring(i*.154,.039,hz*2.006,.214,0,.006);
        grit(i*.154,.093,600,5600,.041);
      }
      break;
  }
  for(let i=0;i<pcm.length;i++)pcm[i]=.82*tanh(pcm[i])*min(1,(pcm.length-1-i)/350);
  cache.set(id,pcm);
  return pcm;
}

const buses=new WeakMap();
const masterLevel=.76;

function bus(audio){
  if(buses.has(audio))return buses.get(audio);
  const output=audio.createGain(),effects=audio.createGain();
  effects.connect(output);
  output.gain.value=masterLevel;output.connect(audio.destination);
  const state={output,effects,buffers:new Map(),counts:{},active:new Set(),air:null};
  buses.set(audio,state);
  return state;
}

export function setAudioVolume(audio,volume){
  if(!audio||audio.state==='closed'||!Number.isFinite(volume))return;
  const param=bus(audio).output.gain,level=min(1,max(0,volume))*masterLevel;
  const now=audio.currentTime,from=param.value;
  param.cancelScheduledValues(now);
  if(audio.state==='running'){
    param.setValueAtTime(from,now);
    param.linearRampToValueAtTime(level,now+.018);
  }else param.setValueAtTime(level,now);
}

export function playCue(audio,type,pan=0,gain=1){
  const {output,effects,buffers,counts,active}=bus(audio);
  const variant=counts[type]??0;
  counts[type]=(variant+1)%3;
  const pcm=cue(type,variant);
  if(!buffers.has(pcm)){
    const b=audio.createBuffer(1,pcm.length,sampleRate);
    b.copyToChannel(pcm,0);buffers.set(pcm,b);
  }
  const source=audio.createBufferSource(),p=audio.createStereoPanner(),v=audio.createGain();
  source.buffer=buffers.get(pcm);p.pan.value=max(-1,min(1,pan));v.gain.value=gain;
  // Keep feedback tones and the match result out of the room returns.
  const dry=type==='win'||type==='time'||type==='hit'||type==='kill'||type==='damage';
  source.connect(p).connect(v).connect(dry?output:effects);
  source.onended=()=>{
    active.delete(source);
    source.disconnect();p.disconnect();v.disconnect();source.onended=null;
  };
  active.add(source);
  source.start();
}

// One six-channel transport holds an independent stereo weather bed and four
// local sources. All events are rendered into the loop at initialization.
// No timers, new emitters or stochastic work run during play.
const shoreRate=16000,shoreFrames=shoreRate*17,channels=6;
let prepared;
export function prepareAmbience(){
  // Optional prewarm at boot. No audio device or permission is requested.
  if(prepared||typeof AudioBuffer!=='function')return;
  try{
    prepared=waterfront(new AudioBuffer({numberOfChannels:channels,
      length:shoreFrames,sampleRate:shoreRate}));
  }catch{
    // Older browsers may support only the context.createBuffer factory.
  }
}
function waterfront(buffer){
  const sr=shoreRate,n=shoreFrames,overlap=sr>>2;
  for(let channel=0;channel<channels;channel++){
    const pcm=buffer.getChannelData(channel),rand=randomSource(4974+channel*3539);
    const {grit,ring}=resonances(pcm,sr,rand);
    if(channel<2||channel===3){
      let high=0,mid=0,bass=0,air=0,wave=0;
      for(let i=0;i<n+overlap;i++){
        if(i%32===0){
          const phase=tau*i/n;
          air=.55+.31*sin(2*phase)+.14*sin(7*phase+1.2);
          wave=.64+.23*sin(5*phase+channel)+.13*sin(8*phase+channel*3);
        }
        high+=.66*(rand()*2-1-high);
        mid+=.19*(high-mid);
        bass+=.028*(mid-bass);
        const value=channel===3?
          ((mid-bass)*.071+(high-mid)*.032)*air*air:
          (mid-bass)*wave*.082+(high-mid)*.013*wave*wave;
        // Splice the extra filter history into the start at equal power.
        if(i<n)pcm[i]=value;
        else{
          const k=i-n,blend=k/overlap;
          pcm[k]=value*Math.sqrt(1-blend)+pcm[k]*Math.sqrt(blend);
        }
      }
    }
    if(channel===2){
      // An uneven slap at the coping, then the shorter air pockets breaking.
      for(let t=.38;t<15.65;t+=.7+rand()*1.35){
        const v=.045+rand()*.068;
        grit(t,v,80,480,.093,.013);
        grit(t+.027,.42*v,315,3140,.127,.049);
        for(let j=0;j<13;j++){
          const hz=292+rand()**2*1090;
          ring(t+.046+rand()*.32,v*(.021+.05*rand()),hz,.016,-.13,.004);
        }
      }
    }
    if(channel===3){
      // Dry leaves join the gust at different times along the crown.
      for(let j=0;j<40;j++){
        const t=.32+rand()*15.19;
        grit(t,.011+rand()*.018,890,4820,.074+rand()*.075,.042);
      }
    }
    if(channel===4){
      // Short stretches under load, with a low rasp from the fibres.
      for(const t of [2.2,8.9,13.1]){
        const hz=123+rand()*42;
        grit(t,.043,89,1050,.146,.094);
        for(let j=0;j<6;j++){
          const at=t+.041*j+.009*rand();
          const strength=.004+rand()*.006;
          ring(at,strength,hz*(1+j*.027),.041,-.1,.009);
          ring(at,strength*.33,hz*2.76,.03,.14,.007);
        }
      }
    }
    if(channel===5){
      for(const t of [1.18,1.43,6.34,10.13,10.48,14.72]){
        const v=.006+.008*rand();
        grit(t,2.13*v,430,4540,.014);
        ring(t,v,802,.124);
        ring(t,.51*v,1251,.088);
        ring(t,.19*v,2429,.037);
      }
    }
    // Keep the intermittent channels silent across the seam.
    if(channel>=2&&channel!==3)for(let j=0;j<overlap;j++)pcm[n-1-j]*=j/overlap;
  }
  return buffer;
}

// Schedule only meaningful changes. The browser smooths the AudioParam on
// the audio thread, independently of movement steps and fluctuating frame rate.
function control(param,tolerance=.001,slew=.07){
  let last=Infinity;
  return (value,now,reset)=>{
    if(reset){
      param.cancelScheduledValues(now);
      param.setValueAtTime(value,now);
    }else if(Math.abs(last-value)>=tolerance){
      param.setTargetAtTime(value,now,slew);
    }else return;
    last=value;
  };
}

function room(audio,input,output,cutoff,first,second,side){
  const filter=audio.createBiquadFilter(),early=audio.createDelay(.12),late=audio.createDelay(.12);
  const left=audio.createStereoPanner(),right=audio.createStereoPanner();
  const fade=audio.createGain(),wet=audio.createGain();
  filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=.42;
  early.delayTime.value=first;late.delayTime.value=second-first;
  left.pan.value=-side;right.pan.value=side;fade.gain.value=.56;
  input.connect(filter).connect(early);
  early.connect(left).connect(wet);
  early.connect(late).connect(right).connect(fade).connect(wet);
  wet.connect(output);
  return control(wet.gain);
}

function emitter(audio,split,channel,output,x,z,radius,width){
  const gain=audio.createGain(),stereo=audio.createStereoPanner();
  split.connect(gain,channel);gain.connect(stereo).connect(output);
  const level=control(gain.gain),pan=control(stereo.pan,.004,.039);
  return (px,pz,c,s,amp,now,reset)=>{
    const dx=x-px,dz=z-pz;
    const dist2=dx*dx+dz*dz;
    level(amp/(1+dist2/(radius*radius)),now,reset);
    pan(width*(dx*c-dz*s)/Math.sqrt(3+dist2),now,reset);
  };
}

function soundscape(audio,state){
  const split=audio.createChannelSplitter(channels),wash=audio.createChannelMerger(2);
  const bed=audio.createGain(),filter=audio.createBiquadFilter(),fade=audio.createGain();
  split.connect(wash,0,0);split.connect(wash,1,1);
  wash.connect(bed).connect(filter);
  filter.type='lowpass';filter.Q.value=.45;
  filter.connect(fade).connect(state.output);
  // Return paths roughly follow the two room widths and the heights of the
  // trusses. The taller store has brighter, longer-separated early taps.
  return {
    split,buffer:prepared??waterfront(audio.createBuffer(channels,shoreFrames,shoreRate)),
    fade,source:null,started:-1,
    wash:control(bed.gain),cutoff:control(filter.frequency,24,.088),
    slap:emitter(audio,split,2,filter,0,-19.1,10,.42),
    tree:emitter(audio,split,3,filter,3.86,8,6.4,.7),
    rope:emitter(audio,split,4,filter,-3.43,8.21,4.5,.67),
    rigging:emitter(audio,split,5,filter,-8.91,-21.7,13,.63),
    shop:room(audio,state.effects,state.output,2470,.013,.037,.39),
    hall:room(audio,state.effects,state.output,4280,.021,.064,-.53)
  };
}

function blend(x){
  const t=min(1,max(0,x));
  return t*t*(3-2*t);
}

function locate(air,x,z,yaw,now,reset){
  // Distances in metres to the four walls of each footprint in architecture.mjs.
  // Feather a little beyond each threshold, then deepen into the room.
  const shop=blend((.64+min(x+10.82,-3.78-x,z+3.82,12.82-z))/1.8);
  const hall=blend((.64+min(x-4.68,10.82-x,z+8.82,12.82-z))/1.8);
  const quay=blend((-z-6.5)/11.7);
  const outside=1-.71*shop-.56*hall;
  const c=Math.cos(yaw),s=sin(yaw);
  air.shop(.116*shop,now,reset);
  air.hall(.14*hall,now,reset);
  air.cutoff(7820-6230*shop-5280*hall,now,reset);
  air.wash((.64+.5*quay)*outside,now,reset);
  air.slap(x,z,c,s,(.26+.74*quay)*outside,now,reset);
  air.tree(x,z,c,s,.86*outside,now,reset);
  air.rope(x,z,c,s,.97*outside,now,reset);
  air.rigging(x,z,c,s,(.29+.71*quay)*outside,now,reset);
}

// A buffer source can start only once. A retry rewinds by replacing only
// that source. The six-channel PCM, filters, taps and output remain shared.
function rewind(audio,air,x,z,yaw){
  const now=audio.currentTime;
  locate(air,x,z,yaw,now,true);
  if(air.started===now)return;
  if(air.source){air.source.stop();air.source.disconnect()}
  const source=audio.createBufferSource();
  source.buffer=air.buffer;source.loop=true;source.connect(air.split);
  air.fade.gain.cancelScheduledValues(now);
  air.fade.gain.setValueAtTime(0,now);
  air.fade.gain.linearRampToValueAtTime(1,now+.082);
  source.start(now);
  air.source=source;air.started=now;
}

export function startAmbience(audio){
  if(!audio||audio.state==='closed')return;
  const state=bus(audio);
  if(!state.air){
    state.air=soundscape(audio,state);
    rewind(audio,state.air,.35,11.8,.245);
  }
}

export function updateAmbience(audio,x,z,yaw=0){
  const air=buses.get(audio)?.air;
  if(air&&audio.state==='running'&&Number.isFinite(x+z+yaw))
    locate(air,x,z,yaw,audio.currentTime,false);
}

export function resetAudio(audio,x=.35,z=11.8,yaw=.245){
  const state=buses.get(audio);
  if(!state||audio.state==='closed')return;
  for(const source of state.active){
    source.stop();source.onended?.();
  }
  state.counts={};
  if(state.air)rewind(audio,state.air,x,z,yaw);
}
