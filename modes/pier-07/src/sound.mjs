// Identical PCM synthesis in the browser and trailer exporter. All percussion
// comes from filtered impulses and noise, including the distant stone returns.
export const sampleRate=48000;
const {PI,sin,exp,tanh,min,max}=Math,tau=2*PI;
const durations={step:.25,shot:.65,enemy:.72,hit:.19,kill:.39,miss:.29,damage:.53,
  reload:1.65,ready:.21,win:1.61,time:1.2};
const randomSource=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
const cache=new Map();
export function cue(type,variant=0){
  if(!Object.hasOwn(durations,type))throw new Error('Unknown cue '+type);
  const id=Object.keys(durations).indexOf(type)*3+(variant%3);
  if(cache.has(id))return cache.get(id);
  const rand=randomSource(9901+id*76117);
  const pcm=new Float32Array(Math.round(durations[type]*sampleRate));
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
function bus(audio){
  if(buses.has(audio))return buses.get(audio);
  const output=audio.createGain();
  output.gain.value=.76;output.connect(audio.destination);
  const state={output,buffers:new Map(),counts:{},water:null};
  buses.set(audio,state);return state;
}

export function playCue(audio,type,pan=0,gain=1){
  const {output,buffers,counts}=bus(audio);
  const variant=counts[type]??0;
  counts[type]=(variant+1)%3;
  const pcm=cue(type,variant);
  if(!buffers.has(pcm)){
    const b=audio.createBuffer(1,pcm.length,sampleRate);
    b.copyToChannel(pcm,0);buffers.set(pcm,b);
  }
  const source=audio.createBufferSource(),p=audio.createStereoPanner(),v=audio.createGain();
  source.buffer=buffers.get(pcm);p.pan.value=max(-1,min(1,pan));v.gain.value=gain;
  source.connect(p).connect(v).connect(output);
  source.onended=()=>{source.disconnect();p.disconnect();v.disconnect()};
  source.start();
}

// Two independent shoreline washes with periodic envelopes. Crossfade the
// filter history at the seam so pausing/resuming never resets the sound bed.
export function startAmbience(audio){
  const state=bus(audio);
  if(state.water)return;
  const sr=16000,n=sr*11,overlap=sr>>2;
  const b=audio.createBuffer(2,n,sr),rand=randomSource(4974);
  for(let side=0;side<2;side++){
    const pcm=b.getChannelData(side);
    let breeze=0,surf=0,rumble=0;
    for(let i=0;i<n+overlap;i++){
      const phase=tau*i/n;
      const swell=.68+.19*sin(3*phase+side)+.13*sin(5*phase+side*3);
      breeze+=.66*(rand()*2-1-breeze);
      surf+=.19*(breeze-surf);rumble+=.028*(surf-rumble);
      const value=(surf-rumble)*swell*.076+(breeze-surf)*.013*swell**2;
      if(i<n)pcm[i]=value;
      else pcm[i-n]=value+(pcm[i-n]-value)*(i-n)/overlap;
    }
  }
  const waves=audio.createBufferSource();
  waves.buffer=b;waves.loop=true;waves.connect(state.output);waves.start();state.water=waves;
}
