// Offline 20-second stereo cue for Port 07. The effect timeline is recorded
// by the interactive game and uses the same PCM effects as interactive playback.
import {readFileSync,writeFileSync} from 'node:fs';
import {cue,sampleRate} from '../src/sound.mjs';
const [timeline,output]=process.argv.slice(2);
if(!output)throw new Error('Usage: node tools/soundtrack.mjs events.json trailer.wav');
const input=JSON.parse(readFileSync(timeline,'utf8')),events=input.events??input;
if(!Array.isArray(events))throw new Error('Expected events array');
const sr=sampleRate,total=20*sr,L=new Float32Array(total),R=new Float32Array(total);
const {sin,cos,exp,PI,pow,max,min,sqrt,tanh}=Math;
const tau=2*PI;
let seed=2207731;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const noise=()=>random()*2-1;
const freq=note=>440*pow(2,(note-69)/12);
function mix(start,duration,pan,level,sample){
  const left=sqrt(.5-.5*pan)*level,right=sqrt(.5+.5*pan)*level;
  const at=Math.round(start*sr),n=min(Math.ceil(sr*duration),total-at);
  for(let i=0;i<n;i++){
    const v=sample(i/sr,i/(sr*duration));
    if(at+i>=0){L[at+i]+=left*v;R[at+i]+=right*v}
  }
}
// Independent wash on stone, distant breakers, and close slapback.
for(const side of [-1,1]){
  let dark=0,middle=0,deep=0,lift=0;
  const shift=random()*4;
  mix(0,20,side*.92,1,t=>{
    const gust=sin(t*1.42+shift)*.45+sin(t*.55+shift)*.55;
    const n=noise();middle+=.41*(n-middle);dark+=.126*(middle-dark);
    deep+=.027*(dark-deep);lift+=.006*(deep-lift);
    return (deep-lift)*.115+(dark-deep)*(.054+gust*.022)+(middle-dark)*(.012+.008*gust);
  });
  for(let k=0;k<230;k++){
    const hz=210+random()**2*930,vol=.003*(.4+random()),p=random()*.64+.19;
    mix(random()*20,.11,side*p,vol,(t,f)=>sin(tau*hz*t*(1+.056*sin(48*t)))*sin(PI*sqrt(f))*exp(-25*t));
  }
}
// Gulls make irregular two-part calls above the quay.
for(const [at,pan,key] of [[.72,-.43,832],[1.32,-.39,974],[6.2,.67,743],[11.18,-.8,791],[11.75,-.7,844],[17.05,.6,771]]){
  let phase=0;
  mix(at,.68,pan,.014,(t,u)=>{
    const hz=key*(.75+.41*sin(pow(u,.58)*PI)+.012*sin(t*47)+.006*noise());
    phase+=tau*hz/sr;
    return (sin(phase)+.34*sin(phase*2)+.14*sin(phase*3))*sin(PI*u)**1.5*exp(-2*u);
  });
}
// Five slow string voicings, cello ostinato and tuned, felted chimes.
const chords=[[38,45,53,60,64],[34,41,53,57,62],[29,41,48,57,64],[31,43,50,58,65],[38,45,53,60,64]];
for(const [index,notes] of chords.entries()){
  const at=4*index;
  for(const [part,note] of notes.entries()){
    const hz=freq(note),amp=[.054,.027,.023,.019,.014][part];
    for(const side of [-1,1]){
      const off=random(),speed=27+random()*6;
      const osc=tau*hz*(1+side*(part===0?.00062:.00195));
      mix(at-.52+.12*off,5.22,side*(.19+.16*part),amp,(t,u)=>{
        const bow=sin(PI*u)**.87*(.86+.1*sin(t*3+off));
        const q=osc*t+off*6.28+(.075+.03*part)*sin(t*speed+off);
        return bow*(sin(q)+.24*sin(2*q)+.17*sin(3*q)+.08*sin(4*q)+.034*sin(7*q));
      });
    }
  }
  for(let beat=0;beat<8;beat++){
    const hz=freq(notes[beat%4===3?1:0]);
    mix(at+beat*.5,.48,.08,.082*(beat%4?.48:1),t=>{
      const v=tau*hz*t;
      return (1-exp(-160*t))*exp(-8*t)*(sin(v)+.23*sin(v*2)+.16*sin(v*3));
    });
    if(beat===1||beat===4||beat===7){
      const tone=freq(notes[beat===4?4:3]+12);
      mix(at+.5*beat,2.7,(beat-4)/5,.028,t=>{
        const v=tau*t*tone;
        return (1-exp(-84*t))*exp(-2.2*t)*(sin(v)+.42*sin(v*2.007)+.18*sin(v*3.989)*exp(-5*t));
      });
    }
  }
  mix(at,.89,0,.142,t=>sin(2*PI*41*t+3.8*(1-exp(-74*t)))*exp(-5*t)*(1-exp(-280*t)));
}
// Duck the score on transients, leaving the natural release under each tail.
const duck=new Float32Array(total).fill(1);
for(const {time,type} of events){
  if(!['shot','enemy','damage','kill'].includes(type))continue;
  const at=Math.round(time*sr),amount=type==='shot'?.42:.25;
  for(let i=max(0,at-480);i<min(total,at+sr*.49);i++){
    const a=i<at?1+(i-at)/480:exp((at-i)/(sr*.128));
    duck[i]=min(duck[i],1-a*amount);
  }
}
for(let i=0;i<total;i++){L[i]*=duck[i];R[i]*=duck[i]}
let count=0;
const counts={};
for(const e of events){
  const {time,type,pan=0,gain=1}=e;
  if(!Number.isFinite(time+pan+gain)||Math.abs(pan)>1.00001)throw new Error('Bad cue '+JSON.stringify(e));
  if(time>=20||time<0)continue;
  count++;
  const variant=counts[type]??0;
  counts[type]=(variant+1)%3;
  const pcm=cue(type,variant);
  const at=Math.round(time*sr),p=max(-1,min(1,pan));
  const left=sqrt(.5-.5*p)*gain,right=sqrt(.5+.5*p)*gain;
  for(let i=0;i<min(pcm.length,total-at);i++){
    L[at+i]+=pcm[i]*left;R[at+i]+=pcm[i]*right;
  }
}
// Crossed early reflections, then four diffuse returns for the stone court.
for(const [delay,gain] of [[.031,.086],[.062,.097],[.097,.11],[.151,.09],[.213,.08],[.31,.064]]){
  const nL=Math.round(delay*sr),nR=nL+97;
  let a=0,b=0;
  for(let i=nR;i<total;i++){
    a+=.22*(R[i-nL]-a); b+=.22*(L[i-nR]-b);L[i]+=a*gain;R[i]+=b*gain;
  }
}
let peak=0,energy=0;
for(let i=0;i<total;i++){
  const fade=min(1,i/(sr*.18),(total-i)/(sr*.86));
  L[i]=tanh(L[i]*2.5)*fade;R[i]=tanh(R[i]*2.5)*fade;
  peak=max(peak,Math.abs(L[i]),Math.abs(R[i]));
  energy+=L[i]**2+R[i]**2;
}
if(!Number.isFinite(peak)||peak<=0)throw new Error('Invalid mix');
const wav=Buffer.alloc(total*4+44);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*4,28);
wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(total*4,40);
for(let i=0;i<total;i++){
  wav.writeInt16LE(Math.round(30300*L[i]/peak),44+i*4);
  wav.writeInt16LE(Math.round(30300*R[i]/peak),46+i*4);
}
writeFileSync(output,wav);
console.log(JSON.stringify({events:count,sampleRate:sr,duration:20,rms:Math.round(200*Math.log10(.925*sqrt(energy/total/2)/peak))/10}));
