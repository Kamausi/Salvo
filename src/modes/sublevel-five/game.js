(function(){
'use strict';
// Local simulation clock. Rendering and shell watchdogs never own game timers.
// No per-dispatch array growth; zero-delay work always waits for the next tick.
class LocalTickClock {
  constructor(capacity=64) {
    this.hz=60;this.dt=1/60;this.maxCatchup=6;this.capacity=capacity;
    this.jobs=new Array(capacity).fill(null);
    this.due=new Float64Array(capacity);this.ids=new Float64Array(capacity);
    this.serial=0;this.generation=0;this.disposed=false;this.reset();
  }
  reset() {
    this.generation++;this.tick=0;this.accumulator=0;this.discardedSeconds=0;
    this.jobs.fill(null);this.due.fill(0);this.ids.fill(0);this.paused=false;
  }
  setPaused(value) {this.paused=!!value;this.accumulator=0;}
  get pending() {let n=0;for(let i=0;i<this.capacity;i++)if(this.jobs[i])n++;return n;}
  schedule(seconds,run) {
    if(this.disposed)throw new Error('Local clock disposed');
    if(!Number.isFinite(seconds)||seconds<0||typeof run!=='function')throw new TypeError('Invalid local delay');
    const slot=this.jobs.indexOf(null);
    if(slot<0)throw new RangeError('Local task budget exhausted');
    this.due[slot]=this.tick+Math.max(1,Math.ceil(seconds*this.hz-1e-9));
    this.ids[slot]=++this.serial;this.jobs[slot]=run;return this.serial;
  }
  cancel(id) {const slot=this.ids.indexOf(id);if(slot<0||!this.jobs[slot])return false;this.jobs[slot]=null;this.ids[slot]=0;return true;}
  beginTick() {if(this.paused||this.disposed)return false;this.tick++;return true;}
  dispatch() {
    const generation=this.generation;
    for(let n=0;n<this.capacity&&!this.paused&&!this.disposed&&generation===this.generation;n++) {
      let slot=-1;
      for(let i=0;i<this.capacity;i++)if(this.jobs[i]&&this.due[i]<=this.tick&&
        (slot<0||this.due[i]<this.due[slot]||(this.due[i]===this.due[slot]&&this.ids[i]<this.ids[slot])))slot=i;
      if(slot<0)break;
      const run=this.jobs[slot];this.jobs[slot]=null;this.ids[slot]=0;run();
    }
  }
  advance(seconds,step) {
    if(this.paused||this.disposed||!Number.isFinite(seconds)||seconds<=0)return 0;
    const limit=this.dt*this.maxCatchup,elapsed=Math.min(seconds,limit),generation=this.generation;
    this.discardedSeconds+=Math.max(0,seconds-limit);this.accumulator+=elapsed;let count=0;
    while(this.accumulator+1e-10>=this.dt&&count<this.maxCatchup&&!this.paused&&!this.disposed&&generation===this.generation) {
      this.accumulator=Math.max(0,this.accumulator-this.dt);step(this.dt);count++;
    }
    return count;
  }
  dispose() {this.reset();this.disposed=true;this.paused=true;}
}

/* Sound-event presentation only. No timers, simulation state or actor queries. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SalvoSoundCaptions=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const DIRECTIONS=['ahead','front-right','right','rear-right','behind','rear-left','left','front-left'];
 const sector=bearing=>((Math.round(bearing/(Math.PI/4))%8)+8)%8;
 class Captions{
  constructor(specs,minimumTtl=2200){this.specs=specs;this.minimumTtl=Number.isFinite(minimumTtl)&&minimumTtl>=0?minimumTtl:2200;this.clear();}
  clear(){this.events=[];this.sources=[];this.order=0;}
  valid(kind,bearing,now){return Object.hasOwn(this.specs,kind)&&Number.isFinite(bearing)&&Number.isFinite(now);}
  prune(now){this.events=this.events.filter(e=>e.until>now);}
  add(kind,bearing,now){
   if(!this.valid(kind,bearing,now))return;
   this.prune(now);
   const worldSector=sector(bearing),old=this.events.find(e=>e.kind===kind&&e.worldSector===worldSector);
   const until=now+Math.max(this.minimumTtl,this.specs[kind].ttl);
   if(old){old.bearing=bearing;old.until=until;return;}
   // Twelve transients plus four current world sources. No delayed backlog.
   if(this.events.length>=12){
    let lowest=0;
    for(let i=1;i<this.events.length;i++)if(this.specs[this.events[i].kind].priority<this.specs[this.events[lowest].kind].priority)lowest=i;
    if(this.specs[this.events[lowest].kind].priority>this.specs[kind].priority)return;
    this.events.splice(lowest,1);
   }
   this.events.push({kind,bearing,worldSector,until,order:this.order++});
  }
  setSources(sources,now){
   // No TTL tail on loops: opening a cache or losing audibility removes it now.
   this.sources=sources.slice(0,4).filter(s=>this.valid(s.kind,s.bearing,now))
    .map((s,i)=>({kind:s.kind,bearing:s.bearing,order:i}));
  }
  lines(now,heading){
   if(!Number.isFinite(now)||!Number.isFinite(heading))return [];
   this.prune(now);
   const candidates=[...this.events,...this.sources].sort((a,b)=>this.specs[b.kind].priority-this.specs[a.kind].priority||a.order-b.order);
   const lines=[];
   for(const e of candidates){
    const text=this.specs[e.kind].label+' · '+DIRECTIONS[sector(e.bearing-heading)];
    if(!lines.includes(text))lines.push(text);
    if(lines.length===2)break;
   }
   return lines;
  }
 }
 return {Captions};
});

/* Pure sound-event presentation helpers. No entity scanning or gameplay state. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SalvoZombieAudio=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const specs={
  step:{label:'Footsteps',priority:1,ttl:850,range:10,color:'#eeeae1',path:'M-6-8C-10-8-10 0-7 2L-3 1C-1-3-2-8-6-8Z M-7 5L-6 9-2 8-3 4Z M5-4C1-4 0 4 3 6L7 5C10 1 9-4 5-4Z M3 9L4 12 8 11 7 8Z'},
  groan:{label:'Undead groan',priority:1,ttl:1200,range:26,color:'#eeeae1',path:'M-7-3H-3L2-8V8L-3 3H-7Z M5-4Q9 0 5 4 M8-7Q14 0 8 7'},
  board:{label:'Boards breaking',priority:2,ttl:1400,range:20,color:'#ffb65c',path:'M-11-7H-2L-5-2 1 0-3 7H-11Z M3-7H11V7H2L6 1 1-2Z'},
  shriek:{label:'Shrieker scream',priority:3,ttl:1700,range:32,color:'#ff8067',path:'M0-10 10 9H-10Z M0-4V2 M0 5V6 M-14-3V4 M14-3V4'},
  fire:{label:'Burning undead',priority:2,ttl:1500,range:32,color:'#ffb65c',path:'M0-11C3-4 9-3 8 4S-8 12-8 3C-8-2-3-3-3-7L-2 1C3-1 1-6 0-11Z'},
  blast:{label:'Explosion',priority:3,ttl:1800,range:40,color:'#ff8067',path:'M0-11 3-5 9-8 6-2 12 1 5 4 7 10 0 7-7 10-5 4-12 1-6-2-9-8-3-5Z'},
  monkey:{label:'Monkey cymbals',priority:1,ttl:900,range:24,color:'#d9bd70',path:'M-3-9C-11-9-11 9-3 9Z M3-9C11-9 11 9 3 9Z M-3-1H3 M-1-13V-10 M-1 10V13'},
  bounce:{label:'Grenade bounce',priority:2,ttl:1100,range:20,color:'#ffb65c',path:'M-3-5V-9H3V-5 M3-9H7V-6 M0-5C-9-5-9 9 0 9S9-5 0-5Z'}
 };
 function spatial(kind,pos,listener,gain){
  if(!Object.hasOwn(specs,kind)||!pos||!listener||![pos.x,pos.z,listener.x,listener.z,listener.yaw,gain].every(Number.isFinite)||gain<=0)return null;
  const dx=pos.x-listener.x,dz=pos.z-listener.z,d=Math.hypot(dx,dz);
  if(d>=specs[kind].range)return null;
  const level=kind==='blast'?gain/(1+d*.18):gain;
  if(level<.03)return null;
  return {level,pan:Math.sin(Math.atan2(dx,-dz)+listener.yaw)*.8,bearing:d>=.25?Math.atan2(dx,-dz):null};
 }
 // Trace the authored 1 m collision grid, not render meshes or enemy lists.
 // Full walls and unopened doors muffle sound; window apertures and low props
 // stay acoustically open. Each contiguous solid span counts once, so a thick
 // wall is not treated as several independent partitions. No cross-tick cache.
 function occlusion(grid,width,height,source,listener){
  const result={gain:1,cutoff:0,blockers:0,steps:0,limited:false};
  const limit=()=>{result.gain=.08;result.cutoff=600;result.limited=true;return result;};
  if(!source||!listener||![source.x,source.z,listener.x,listener.z].every(Number.isFinite)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||!grid||grid.length!==width*height)return limit();
  const dx=source.x-listener.x,dz=source.z-listener.z;
  let x=Math.floor(listener.x),z=Math.floor(listener.z),endX=Math.floor(source.x),endZ=Math.floor(source.z);
  if(x===endX&&z===endZ)return result;
  const sx=Math.sign(dx),sz=Math.sign(dz),tx=dx?Math.abs(1/dx):Infinity,tz=dz?Math.abs(1/dz):Infinity;
  let nextX=dx?((sx>0?x+1-listener.x:listener.x-x)/Math.abs(dx)):Infinity;
  let nextZ=dz?((sz>0?z+1-listener.z:listener.z-z)/Math.abs(dz)):Infinity;
  let previous=0;
  const sample=(c,r)=>{
   if(result.steps>=96){limit();return 0;}
   result.steps++;const cell=c>=0&&r>=0&&c<width&&r<height?grid[r*width+c]:0;
   return cell===1?1:cell===4?4:0;
  };
  const absorb=solid=>{
   if(!solid){previous=0;return;}
   if(!previous){result.blockers++;result.gain*=solid===1?.42:.62;}
   else if(previous===4&&solid===1)result.gain*=.42/.62;
   result.cutoff=Math.min(result.cutoff||20000,solid===1?950:1700);
   if(result.blockers>=2)result.cutoff=Math.min(result.cutoff,650);
   result.gain=Math.max(.08,result.gain);previous=previous===1?1:solid;
  };
  // Includes corner neighbours so a diagonal ray cannot leak between touching
  // solid cells. At 40 m the supercover visits at most 86 cells; cap all inputs.
  for(let i=0;i<96;i++){
   if(nextX<nextZ){x+=sx;nextX+=tx;}
   else if(nextZ<nextX){z+=sz;nextZ+=tz;}
   else{
    const a=sample(x+sx,z),b=sample(x,z+sz);if(result.limited)return result;
    // Neighbours at one corner are one obstruction, not two partitions.
    const corner=a===1||b===1?1:a||b;if(corner)absorb(corner);
    x+=sx;z+=sz;nextX+=tx;nextZ+=tz;
   }
   // Endpoints can be mounted in the sill/door cell: do not self-occlude.
   if(x===endX&&z===endZ)return result;
   absorb(sample(x,z));if(result.limited)return result;
   // Saturated transmission needs no further cell work.
   if(result.gain===.08)return result;
  }
  return limit();
 }
 function markup(events,heading,now){
  if(!Number.isFinite(heading)||!Number.isFinite(now))return '';
  const sectors=new Map();
  for(const e of events){
   if(!Object.hasOwn(specs,e.kind)||!Number.isFinite(e.bearing)||e.until<=now)continue;
   const sector=((Math.round((e.bearing-heading)/(Math.PI/4))%8)+8)%8,old=sectors.get(sector);
   if(!old||specs[e.kind].priority>specs[old.kind].priority)sectors.set(sector,e);
  }
  return [...sectors].map(([sector,e])=>{const s=specs[e.kind],angle=sector*45,rad=angle*Math.PI/180;
   return `<g data-sound="${e.kind}" data-sector="${sector}" stroke="${s.color}" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><title>${s.label}</title><path transform="rotate(${angle} 128 128)" d="M103 46 A86 86 0 0 1 153 46"/><path transform="translate(${(128+Math.sin(rad)*105).toFixed(2)} ${(128-Math.cos(rad)*105).toFixed(2)})" d="${s.path}"/></g>`;
  }).join('');
 }
 return {specs,spatial,occlusion,markup};
});

/* Shared presentation preference; no game-state or timer dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SalvoDamageFeedback=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function normalize(value){return value==='reduced'||value==='off'?value:'standard';}
  function scale(value){const mode=normalize(value);return mode==='off'?0:mode==='reduced'?.5:1;}
  function opacity(base,value){return (Number.isFinite(base)?Math.max(0,Math.min(1,base)):0)*scale(value);}
  return Object.freeze({normalize,scale,opacity});
});

const OPTIONS={perspective:'first',hud:'compact',activeReload:false,reduceMotion:false,soundSubtitles:false,visualSoundEffects:false,damageScreenEffect:'standard',fov:74,adsSens:1,volume:1,sfx:1,amb:1,quality:1,bindings:{}};
const $=s=>document.querySelector(s);
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
// 1D value noise with smoothstep interpolation, two octaves (fractal Brownian motion), range 0..1
function hash1(i){const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);}
function noise1(x){const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return hash1(i)*(1-u)+hash1(i+1)*u;}
function fbm1(x){return noise1(x)*.66+noise1(x*2.3+17)*.34;}
const isTouch=matchMedia('(pointer: coarse)').matches&&!matchMedia('(pointer: fine)').matches;
if(isTouch)document.body.classList.add('touch');
const rand=(a,b)=>a+Math.random()*(b-a);
// whole number from a to b inclusive
const randInt=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;

/* ---------------- rules recovered from the round scripts ---------------- */
const RULES={healthStart:150,healthInc:100,healthMult:0.1,aiLimit:24,perPlayer:6,spawnDelay:2.0,spawnDelayMin:0.08,moveMult:8,
  between:12,dropInc:2000,dropGrow:1.14,dropMax:4,startPoints:500,repairCap:500,boards:6,zombieHit:50,swayAccel:.05,swayMaxDrift:1,failsafeTime:30,failsafeDist:.6,thiefHealthPerRound:2000,thiefHealthMax:60000,thiefStealDist:1.6,thiefFlee:30,thiefStealTime:1.6,thiefSpeed:[1.3,3.2,5.4],thiefKillPoints:500,thiefFirst:[4,6],thiefEvery:[4,6],riseChance:.35,riseDepth:1.14,riseTime:2.2,
  // g_gameskill 1 (the default): player_damageMultiplier = 100 / player_healthMedium (275), player_deathInvulnerableTime 1000 ms
  dmgMult:100/275,deathInvuln:1.0,
  monkeyCount:3,monkeyFuse:8,monkeySpeed:12,monkeyRadius:5,monkeyDamage:3000,
  fragStart:2,fragRound:2,fragMax:4,fragFuse:3,fragSpeed:13,fragRadius:4.5,fragDamage:900,fragSelf:150,claymoreMax:2,claymoreRange:1.8,claymoreRadius:3.2,claymoreDamage:2400,bowieDamage:1000,
  napalmFirst:[5,7],sonicFirst:[4,7],specialEvery:[4,7],napalmHealth:3,sonicHealth:1.5,napalmChargeDist:2.2,napalmCharge:1.4,napalmBlast:110,napalmBlastRadius:3.5,napalmKillRadius:6.35,
  napalmFireRadius:2.54,napalmFireTime:20,napalmFireDamage:40,napalmFireTick:1,sonicRange:6,sonicWind:1.1,sonicCooldown:7,sonicDeafen:4,sonicStunRadius:6,sonicStun:2.2};
function zombieHealth(round){let h=RULES.healthStart;for(let i=2;i<=round;i++){if(i>=10)h+=Math.floor(h*RULES.healthMult);else h=Math.floor(h+RULES.healthInc);}return h;}
function zombieCount(round){let max=RULES.aiLimit,m=round/5;if(m<1)m=1;if(round>=10)m*=round*0.15;max+=Math.floor(0.5*RULES.perPlayer*m);
  if(round<2)max=Math.floor(max*0.25);else if(round<3)max=Math.floor(max*0.3);else if(round<4)max=Math.floor(max*0.5);else if(round<5)max=Math.floor(max*0.7);return max;}

/* ---------------- renderer ---------------- */
const canvas=$('#view');
const context=canvas.getContext('webgl2',{antialias:!isTouch,alpha:false,powerPreference:'high-performance'});
if(!context)throw Error('Sublevel Five requires WebGL 2');
const renderer=new THREE.WebGLRenderer({canvas,context});
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.setPixelRatio(Math.min(devicePixelRatio,isTouch?1.25:1.5));
renderer.autoClear=false;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x0b0d12);
scene.fog=new THREE.FogExp2(0x0b0d12,0.026);
const camera=new THREE.PerspectiveCamera(72,1,0.05,200);camera.rotation.order='YXZ';scene.add(camera);
const vmScene=new THREE.Scene();const vmCam=new THREE.PerspectiveCamera(60,1,0.01,10);
// The modern Lambert diffuse term divides irradiance by pi.
vmScene.add(new THREE.AmbientLight(0xffffff,.5*Math.PI));
const vmDir=new THREE.DirectionalLight(0xffe2c0,.85*Math.PI);vmDir.position.set(1,2,1.5);vmScene.add(vmDir);
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h);camera.aspect=vmCam.aspect=w/h;camera.updateProjectionMatrix();vmCam.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

/* ---------------- textures ---------------- */
// CSS colours and the photographic plates are sRGB. Height, normals and
// roughness store data channels, so they opt out of the colour transform.
function canvasTex(w,h,draw,rep,colorSpace=THREE.SRGBColorSpace){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=colorSpace;
  if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=4;return t;
}
function speckle(g,w,h,base,n,lo,hi){g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=rand(lo,hi)|0;g.fillStyle=`rgba(${v},${v-2},${v-7},${rand(.05,.28)})`;g.fillRect(rand(0,w),rand(0,h),rand(1,3),rand(1,3));}}
const concreteTex=canvasTex(256,256,(g,w,h)=>{speckle(g,w,h,'#67645c',7000,60,140);
  for(let i=0;i<12;i++){const x=rand(30,w-30),y=rand(30,h-30),r=rand(10,30);const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(28,24,18,.32)');gr.addColorStop(1,'rgba(28,24,18,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);}
  g.strokeStyle='rgba(22,20,16,.3)';g.lineWidth=1.5;for(let i=0;i<9;i++){const x=rand(0,w);g.beginPath();g.moveTo(x,0);g.lineTo(x+rand(-5,5),rand(30,150));g.stroke();}
  g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,h-26,w,26);},true);
const woodTex=canvasTex(128,32,(g,w,h)=>{g.fillStyle='#6a4b2c';g.fillRect(0,0,w,h);for(let i=0;i<14;i++){g.strokeStyle=`rgba(40,24,10,${rand(.2,.5)})`;g.beginPath();const y=rand(0,h);g.moveTo(0,y);g.bezierCurveTo(w*.3,y+rand(-3,3),w*.6,y+rand(-3,3),w,y+rand(-2,2));g.stroke();}g.fillStyle='rgba(20,12,6,.6)';g.fillRect(6,h/2-2,4,4);g.fillRect(w-10,h/2-2,4,4);});
const glowTex=canvasTex(64,64,(g,w,h)=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);});
function textSprite(lines,{w=512,h=128,color='#e8e2d0',font='Special Elite',size=54,bg=null,scale=1}={}){
  const t=canvasTex(w,h,(g)=>{if(bg){g.fillStyle=bg;g.fillRect(0,0,w,h);}g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';const L=[].concat(lines);
    L.forEach((s,i)=>{g.font=`${i?Math.round(size*.7):size}px '${font}', 'Courier New', monospace`;g.fillText(s,w/2,h/2+(i-(L.length-1)/2)*size*1.05);});});
  const m=new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false});const s=new THREE.Sprite(m);s.scale.set(scale*w/h,scale,1);return s;}

/* ---------------- map ---------------- */
const W=36,H=28,VOID=0,WALL=1,FLOOR=2,WIN=3,DOOR=4;
const grid=new Uint8Array(W*H),zoneOf=new Int8Array(W*H).fill(-1),prop=new Uint8Array(W*H);
const ix=(c,r)=>r*W+c;
function carve(c0,r0,c1,r1,z){for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){grid[ix(c,r)]=FLOOR;zoneOf[ix(c,r)]=z;}}
carve(1,13,14,26,0);carve(16,15,33,24,1);carve(16,1,33,13,2);carve(1,1,14,11,3);
for(let r=0;r<H;r++)for(let c=0;c<W;c++){if(grid[ix(c,r)]!==VOID)continue;let near=false;
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const cc=c+dc,rr=r+dr;if(cc>=0&&rr>=0&&cc<W&&rr<H&&grid[ix(cc,rr)]===FLOOR)near=true;}if(near)grid[ix(c,r)]=WALL;}
const ZONE_NAMES=['Intake','Laboratory','Generator Hall','Crypt'];
const ZONE_CENTER=[[7.5,19.5],[24.5,19.5],[24.5,7],[7.5,6]];
const WINDOW_DEFS=[[[0,17],[0,18]],[[0,22],[0,23]],[[4,27],[5,27]],[[10,27],[11,27]],
  [[19,25],[20,25]],[[28,25],[29,25]],[[34,18],[34,19]],
  [[19,0],[20,0]],[[28,0],[29,0]],[[34,6],[34,7]],
  [[0,3],[0,4]],[[0,8],[0,9]],[[4,0],[5,0]],[[10,0],[11,0]]];
// opens: the zones a door joins; buying it from either side opens all of them
const DOOR_DEFS=[{cells:[[15,19],[15,20],[15,21]],cost:750,opens:[0,1]},{cells:[[30,14],[31,14],[32,14]],cost:1250,opens:[1,2]},
  {cells:[[6,12],[7,12],[8,12]],cost:1000,opens:[0,3]},{cells:[[15,9],[15,10],[15,11]],cost:1000,opens:[3,2]}];
const walkable=(c,r)=>c>=0&&r>=0&&c<W&&r<H&&grid[ix(c,r)]===FLOOR&&!prop[ix(c,r)];
const walkXZ=(x,z)=>walkable(Math.floor(x),Math.floor(z));
function blocked(x,z,rd){return !walkXZ(x-rd,z-rd)||!walkXZ(x+rd,z-rd)||!walkXZ(x-rd,z+rd)||!walkXZ(x+rd,z+rd);}
function slide(o,dx,dz,rd){if(!blocked(o.x+dx,o.z,rd))o.x+=dx;if(!blocked(o.x,o.z+dz,rd))o.z+=dz;}
function solidAt(x,y,z){const c=Math.floor(x),r=Math.floor(z);if(y<0)return true;if(c<0||r<0||c>=W||r>=H)return false;const t=grid[ix(c,r)];
  if(t===WALL)return y<3.2;if(t===WIN)return y<1.0||(y>2.2&&y<3.2);if(t===DOOR)return y<3.2;if(t===FLOOR)return y>3.2||(prop[ix(c,r)]&&y<1.0);return false;}

/* ---------------- world geometry ---------------- */
const wallMat=new THREE.MeshPhongMaterial({map:concreteTex,shininess:4,color:0xd8d2c4});
const world=new THREE.Group();scene.add(world);
const windows=[],doors=[];
for(const def of WINDOW_DEFS){for(const [c,r] of def)grid[ix(c,r)]=WIN;}
for(const d of DOOR_DEFS){for(const [c,r] of d.cells)grid[ix(c,r)]=DOOR;}
const wallBlocks=[];
for(let r=0;r<H;r++)for(let c=0;c<W;c++){const t=grid[ix(c,r)];if(t===WALL)wallBlocks.push([c+.5,1.6,r+.5,3.2]);else if(t===WIN){wallBlocks.push([c+.5,.5,r+.5,1]);wallBlocks.push([c+.5,2.7,r+.5,1]);}}
const wallMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),wallMat,wallBlocks.length);
{const m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3();wallBlocks.forEach((b,i)=>{p.set(b[0],b[1],b[2]);s.set(1,b[3],1);m.compose(p,q,s);wallMesh.setMatrixAt(i,m);});}
world.add(wallMesh);
const ROOM_RECTS=[[1,13,15,27],[16,15,34,25],[16,1,34,14],[1,1,15,12]];
// the far ground past the generated yard
{const g=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshLambertMaterial({color:0x2a2620}));g.rotation.x=-Math.PI/2;g.position.set(18,-0.03,14);world.add(g);}

/* lights */
// fill light, scaled by the Brightness setting
const hemi=new THREE.HemisphereLight(0xa8b4c4,0x3a3028),amb=new THREE.AmbientLight(0xb0a898);
scene.add(hemi,amb);
let BRIGHT=1;
function applyBrightness(b){BRIGHT=b;hemi.intensity=2.04*b;amb.intensity=.70*b;}
applyBrightness(BRIGHT);
// wall torches: (x,z) is the point on the wall face, (nx,nz) points into the room
const TORCHES=[[10.5,13,0,1],[1,20.5,1,0],[24.5,25,0,-1],[22.5,15,0,1],[16,6.5,1,0],[34,10.5,-1,0],[7.5,1,0,1],[11.5,12,0,-1]];
const roomLights=TORCHES.map(([x,z,nx,nz])=>{const l=new THREE.PointLight(0xff9450,1.0,18,1);l.position.set(x+nx*1.1,2.45,z+nz*1.1);scene.add(l);
  const fx=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0x8a3a10,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));fx.scale.set(.7,.9,1);fx.position.set(x+nx*.22,2.2,z+nz*.22);world.add(fx);
  return {l,fx,base:1.0,flick:rand(0,10),x,z,nx,nz};});
const flashlight=new THREE.SpotLight(0xfff0d0,16,28,0.6,0.5,1);camera.add(flashlight);flashlight.position.set(0.1,-0.05,0);flashlight.target.position.set(0,0,-1);camera.add(flashlight.target);
// Inverse-square point intensity in candela. Use one metre for near
// flashes and two for area effects. Decay rates scale with the peak.
const NEAR_FLASH=Math.PI,AREA_FLASH=4*Math.PI;
const muzzleLight=new THREE.PointLight(0xffb060,0,9,2);camera.add(muzzleLight);muzzleLight.position.set(0.2,-0.1,-0.8);

/* windows */
const boardGeo=new THREE.BoxGeometry(2.4,0.19,0.06),boardMat=new THREE.MeshLambertMaterial({map:woodTex});
WINDOW_DEFS.forEach(def=>{const cx=(def[0][0]+def[1][0])/2+.5,cz=(def[0][1]+def[1][1])/2+.5;const [c,r]=def[0];let inx=0,inz=0;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(grid[ix(c+dx,r+dz)]===FLOOR){inx=dx;inz=dz;}
  const zone=zoneOf[ix(c+inx,r+inz)];const along={x:Math.abs(inz),z:Math.abs(inx)};
  const w={cx,cz,inx,inz,along,zone,boards:RULES.boards,spots:[null,null,null],meshes:[],
    outside:{x:cx-inx*0.95,z:cz-inz*0.95},inside:{x:cx+inx*1.05,z:cz+inz*1.05},use:{x:cx+inx*1.2,z:cz+inz*1.2}};
  for(let i=0;i<RULES.boards;i++){const m=new THREE.Mesh(boardGeo,boardMat);const base={x:cx+inx*0.6,y:1.1+i*0.2,z:cz+inz*0.6,ry:inx?Math.PI/2:0,rz:rand(-.13,.13)};
    m.userData.base=base;m.userData.fly=null;placeBoard(m);world.add(m);w.meshes.push(m);}
  windows.push(w);});
let ambT=3;function updateAmbience(dt){if(!AC||mode!=='play')return;ambT-=dt;if(ambT<=0){ambT=rand(1.5,5);if(Math.random()<.8)SND.drip(rand(-.8,.8));else SND.caw(rand(-1,1),.05);}}
/* night sky and moon, seen through the windows */
{const g=new THREE.SphereGeometry(160,48,24),P=g.attributes.position,cols=[],d=new THREE.Vector3();
  const top=new THREE.Color('#02040a'),mid=new THREE.Color('#0a1222'),hz=new THREE.Color('#1a2434'),low=new THREE.Color('#07080b'),glow=new THREE.Color('#5a6a8a'),MD=new THREE.Vector3(-88,70,-94).normalize();
  for(let i=0;i<P.count;i++){d.fromBufferAttribute(P,i).normalize();const sm=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};let c;
    if(d.y<0)c=hz.clone().lerp(low,sm(-d.y*4));else c=hz.clone().lerp(mid,sm(d.y*3)).lerp(top,sm((d.y-.3)/.7));c.lerp(glow,Math.pow(Math.max(0,d.dot(MD)),8)*.6);cols.push(c.r,c.g,c.b);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const sky=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));sky.position.set(18,0,14);sky.renderOrder=-1;scene.add(sky);
  const sp=[];for(let i=0;i<500;i++){const a=Math.random()*Math.PI*2,e=Math.asin(.12+Math.random()*.88);sp.push(18+Math.cos(a)*Math.cos(e)*150,Math.sin(e)*150,14+Math.sin(a)*Math.cos(e)*150);}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));const stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xc8d4ea,size:1.3,sizeAttenuation:false,fog:false,transparent:true,opacity:.7,depthWrite:false}));stars.renderOrder=-1;scene.add(stars);
  const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xcfe0ff,fog:false,transparent:true,depthWrite:false}));moon.scale.set(26,26,1);moon.position.set(-70,70,-80);scene.add(moon);
  const disc=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(64,64,(g)=>{g.fillStyle='#e8eef8';g.beginPath();g.arc(32,32,28,0,7);g.fill();g.fillStyle='rgba(150,160,180,.35)';[[24,22,6],[40,36,8],[30,42,4]].forEach(([x,y,r])=>{g.beginPath();g.arc(x,y,r,0,7);g.fill();});}),fog:false,transparent:true,depthWrite:false}));
  disc.scale.set(7,7,1);disc.position.copy(moon.position);scene.add(disc);}
/* moonlight falling through each window; brighter the fewer boards are left */
const shaftMats=[];
function buildShafts(){const poolTex=glowTex;
  // Soft penumbra across each opening. The existing board count drives both
  // shafts and floor illumination as barricades are breached or repaired.
  const rays=canvasTex(128,64,(ctx,w,h)=>{
    for(let i=0;i<w;i++){
      const x=i/w,mask=Math.pow(Math.sin(Math.PI*x),1.3);
      const falloff=mask*(.72+.14*Math.sin(26*x)+.08*Math.cos(67*x)+.06*Math.cos(112*x));
      ctx.fillStyle='rgba(255,255,255,'+falloff+')';ctx.fillRect(i,0,1,h);
    }
  });
  windows.forEach((w,wi)=>{const fx=w.cx+w.inx*.55,fz=w.cz+w.inz*.55,ax=w.along.x,az=w.along.z,D=3.4;
    const pos=[fx-ax*.95,2.15,fz-az*.95, fx+ax*.95,2.15,fz+az*.95, fx+w.inx*D+ax*1.25,.02,fz+w.inz*D+az*1.25, fx+w.inx*D-ax*1.25,.02,fz+w.inz*D-az*1.25];
    const col=[.22,.29,.45, .22,.29,.45, 0,0,0, 0,0,0];
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
    g.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,1,1,1,0,0,0],2));
    const m=new THREE.MeshBasicMaterial({map:rays,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
    const shaft=new THREE.Mesh(g,m);world.add(shaft);
    const pm=new THREE.MeshBasicMaterial({map:poolTex,color:0x5d6f96,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
    const pool=new THREE.Mesh(new THREE.PlaneGeometry(2.6,2.2),pm);pool.rotation.x=-Math.PI/2;pool.rotation.z=w.inx?Math.PI/2:0;pool.position.set(fx+w.inx*2.4,.015,fz+w.inz*2.4);world.add(pool);
    shaftMats.push({w,m,pm});});}
buildShafts();
function updateShafts(){for(const s of shaftMats){const open=(RULES.boards-s.w.boards)/RULES.boards;s.m.opacity=.35+.65*open;s.pm.opacity=(.25+.75*open)*.55;}}
/* dust drifting through the rooms */
const dust=(()=>{const n=420,pos=new Float32Array(n*3),seed=new Float32Array(n);let k=0;
  while(k<n){const [x0,z0,x1,z1]=[[1,13,15,27],[16,15,34,25],[16,1,34,14],[1,1,15,12]][k%4];pos[k*3]=rand(x0,x1);pos[k*3+1]=rand(.2,3);pos[k*3+2]=rand(z0,z1);seed[k]=rand(0,100);k++;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const p=new THREE.Points(g,new THREE.PointsMaterial({map:glowTex,color:0xb8b0a0,size:.038,transparent:true,opacity:.24,depthWrite:false,blending:THREE.AdditiveBlending}));p.frustumCulled=false;world.add(p);return {g,pos,seed,n,base:pos.slice()};})();
function updateDust(){const t=time*.25;for(let i=0;i<dust.n;i++){const s=dust.seed[i];dust.pos[i*3]=dust.base[i*3]+Math.sin(t+s)*.35;dust.pos[i*3+1]=dust.base[i*3+1]+Math.sin(t*.7+s*1.3)*.25;dust.pos[i*3+2]=dust.base[i*3+2]+Math.cos(t*.8+s)*.35;}dust.g.attributes.position.needsUpdate=true;}
/* old blood on the floors, and soot where the fire trap burns */
{const bloodTex=canvasTex(128,128,(g,w,h)=>{for(let i=0;i<9;i++){const x=64+rand(-28,28),y=64+rand(-28,28),r=rand(8,26);const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(70,6,6,.85)');gr.addColorStop(.7,'rgba(55,4,4,.6)');gr.addColorStop(1,'rgba(40,0,0,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    for(let i=0;i<14;i++){g.fillStyle='rgba(60,5,5,.7)';g.beginPath();g.arc(64+rand(-55,55),64+rand(-55,55),rand(1,4),0,7);g.fill();}});
  const sootTex=canvasTex(128,128,(g)=>{const gr=g.createRadialGradient(64,64,4,64,64,62);gr.addColorStop(0,'rgba(10,8,6,.85)');gr.addColorStop(1,'rgba(10,8,6,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);});
  const decal=(tex,x,z,sz,op)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(sz,sz),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:op,polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.set(-Math.PI/2,0,rand(0,6.28));m.position.set(x,.012,z);world.add(m);};
  let placed=0,tries=0;while(placed<26&&tries<400){tries++;const c=1+Math.floor(rand(0,34)),r=1+Math.floor(rand(0,26));if(!walkable(c,r))continue;decal(bloodTex,c+rand(.2,.8),r+rand(.2,.8),rand(.7,1.7),rand(.55,.9));placed++;}
  decal(sootTex,15.5,20.5,3.4,.9);decal(sootTex,14.6,20.5,2.2,.6);decal(sootTex,16.4,20.5,2.2,.6);}
function placeBoard(m){const b=m.userData.base;m.position.set(b.x,b.y,b.z);m.rotation.set(0,b.ry,0);m.rotateZ(b.rz);m.visible=true;m.userData.fly=null;}

/* doors */
const doorTex=canvasTex(256,256,(g,w,h)=>{speckle(g,w,h,'#3b2f26',4000,40,90);for(let i=0;i<5;i++){g.fillStyle=`rgba(${rand(90,130)|0},${rand(40,60)|0},20,.25)`;g.fillRect(0,i*52+rand(0,10),w,rand(8,20));}
  g.strokeStyle='rgba(10,8,6,.7)';g.lineWidth=6;g.strokeRect(10,10,w-20,h-20);g.beginPath();g.moveTo(10,10);g.lineTo(w-10,h-10);g.moveTo(w-10,10);g.lineTo(10,h-10);g.stroke();});
DOOR_DEFS.forEach(d=>{const xs=d.cells.map(c=>c[0]),zs=d.cells.map(c=>c[1]);const x0=Math.min(...xs),x1=Math.max(...xs)+1,z0=Math.min(...zs),z1=Math.max(...zs)+1;
  const vert=x1-x0===1;const geo=new THREE.BoxGeometry(vert?0.7:x1-x0,3.2,vert?z1-z0:0.7);const m=new THREE.Mesh(geo,new THREE.MeshPhongMaterial({map:doorTex,shininess:20}));
  m.position.set((x0+x1)/2,1.6,(z0+z1)/2);world.add(m);m.userData.vert=vert;
  const sign=textSprite(['Door',`${d.cost}`],{size:48,color:'#f0a43a',scale:.55});sign.position.set(m.position.x,2.75,m.position.z);world.add(sign);
  doors.push({...d,mesh:m,sign,open:false,anim:0,cx:m.position.x,cz:m.position.z});});

/* chalk wall-buys */
const WEAPONS={
  pistol:{name:'Service Pistol',auto:false,rpm:300,dmg:60,mag:8,res:80,reload:1.6,spread:.012,range:60,head:2.5,len:.28,body:0x3c3c3a,kick:.012,snd:'pistol'},
  carbine:{name:'Field Carbine',auto:false,rpm:420,dmg:140,mag:8,res:96,reload:2.2,spread:.006,range:90,head:2,len:.62,body:0x4a3424,kick:.02,snd:'rifle',cost:500},
  shotgun:{name:'Trench Shotgun',auto:false,rpm:110,dmg:48,pellets:8,mag:2,res:38,reload:2.6,spread:.075,range:22,head:1.5,len:.58,body:0x2f2a26,kick:.05,snd:'shotgun',cost:500},
  smg:{name:'Recon SMG',auto:true,rpm:780,dmg:58,mag:30,res:150,reload:2.3,spread:.022,range:50,head:2,len:.42,body:0x262a2e,kick:.008,snd:'smg',cost:1000},
  rifle:{name:'Assault Rifle',auto:true,rpm:600,dmg:100,mag:30,res:240,reload:2.6,spread:.014,range:80,head:2,len:.6,body:0x2b2e26,kick:.012,snd:'rifle',cost:1200},
  lmg:{name:'Belt-fed LMG',auto:true,rpm:680,dmg:125,mag:100,res:400,reload:4.6,spread:.024,range:80,head:2,len:.72,body:0x30312c,kick:.011,snd:'rifle'},
  marksman:{name:'Marksman Rifle',cost:1500,auto:false,rpm:55,dmg:950,mag:5,res:40,reload:3.2,spread:.002,range:140,head:3,pierce:3,len:.8,body:0x3d3122,kick:.06,snd:'sniper'},
  deathmachine:{name:'Death Machine',auto:true,rpm:1150,dmg:420,mag:999,res:0,reload:0,spread:.018,range:70,head:2,len:.82,body:0x262626,kick:.004,snd:'smg'},
  arc:{name:'Arc Pistol',auto:false,rpm:220,dmg:1400,splash:2.4,mag:20,res:160,reload:3,spread:.004,range:60,head:1,len:.34,body:0x3c5a3a,kick:.02,snd:'arc',proj:true}
};
// equipment wall buys, at the prices in the repo's Five test plan (g_sp_testplan.cpp): wall_frag 250, claymore_purchase 1000,
// bowie_upgrade 3000
const EQUIP=[{id:'frag',name:'Frag Grenades',cost:250,cell:[7,27],n:[0,-1]},{id:'claymore',name:'Claymores',cost:1000,cell:[26,14],n:[0,1]},{id:'bowie',name:'Bowie Knife',cost:3000,cell:[15,5],n:[-1,0]}];
const WALLBUYS=[{w:'carbine',cell:[3,12],n:[0,1]},{w:'shotgun',cell:[0,14],n:[1,0]},{w:'smg',cell:[34,22],n:[-1,0]},{w:'rifle',cell:[31,0],n:[0,1]},{w:'marksman',cell:[0,6],n:[1,0]}];
function chalkTex(def){return canvasTex(512,256,(g,w,h)=>{g.lineCap='round';g.lineJoin='round';
  const L=def.len/0.8;const x0=256-200*L,x1=256+200*L,y=110;const pts=[[x0,y-6],[x0+60*L,y-22],[x1-60*L,y-22],[x1,y-14],[x1,y-4],[x1-110*L,y-4],[x1-150*L,y+6],[x0+190*L,y+6],[x0+170*L,y+40],[x0+140*L,y+40],[x0+150*L,y+6],[x0+60*L,y+6],[x0,y+30],[x0-10,y+20]];
  for(let k=0;k<4;k++){g.strokeStyle=`rgba(236,234,222,${.28+k*.08})`;g.lineWidth=rand(2,4);g.beginPath();pts.forEach((p,i)=>{const px=p[0]+rand(-2,2),py=p[1]+rand(-2,2);i?g.lineTo(px,py):g.moveTo(px,py);});g.closePath();g.stroke();}
  g.fillStyle='rgba(236,234,222,.85)';g.font="30px 'Special Elite','Courier New',monospace";g.textAlign='center';g.fillText(`${def.name}  ${def.cost}`,256,212);});}
const wallbuys=WALLBUYS.map(b=>{const def=WEAPONS[b.w];const [c,r]=b.cell;const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.85),new THREE.MeshBasicMaterial({map:chalkTex(def),transparent:true,depthWrite:false}));
  m.position.set(c+.5+b.n[0]*.56,1.55,r+.5+b.n[1]*.56);m.rotation.y=Math.atan2(b.n[0],b.n[1]);world.add(m);return {...b,def,x:c+.5+b.n[0]*1.1,z:r+.5+b.n[1]*1.1};});

/* perk machines */
const PERKS={tonic:{name:'Juggernog',desc:'250 health',cost:2500,color:'#b0262c',ab:'JN',cell:[17,16]},
  hands:{name:'Quick Hands',desc:'reload twice as fast',cost:3000,color:'#2c8f52',ab:'QH',cell:[17,12]},
  fire:{name:'Double Tap',desc:'shoot a third faster',cost:2000,color:'#c99712',ab:'DT',cell:[33,2]},
  mule:{name:'Third Hand',desc:'carry a third weapon',cost:4000,color:'#7a3fb0',ab:'TH',cell:[13,2]},
  stride:{name:'Long Stride',desc:'move and sprint faster',cost:2000,color:'#d2701e',ab:'LS',cell:[33,21]},
  wind:{name:'Quick Revive',desc:'get back up once',cost:500,color:'#2f6fc4',ab:'QR',cell:[13,25],noPower:true}};
const machines=[];
function zoneCenterFor(c,r){const z=zoneOf[ix(c,r)];return ZONE_CENTER[z];}
Object.entries(PERKS).forEach(([id,p])=>{const [c,r]=p.cell;prop[ix(c,r)]=1;const g=new THREE.Group();g.position.set(c+.5,0,r+.5);const [zx,zz]=zoneCenterFor(c,r);g.rotation.y=Math.atan2(zx-(c+.5),zz-(r+.5));
  const body=new THREE.Mesh(new THREE.BoxGeometry(.9,2.1,.7),new THREE.MeshPhongMaterial({color:new THREE.Color(p.color).multiplyScalar(.45),shininess:40}));body.position.y=1.05;g.add(body);
  const tex=canvasTex(256,320,(gg,w,h)=>{const gr=gg.createLinearGradient(0,0,0,h);gr.addColorStop(0,p.color);gr.addColorStop(1,'#120c08');gg.fillStyle=gr;gg.fillRect(0,0,w,h);gg.strokeStyle='rgba(255,255,255,.6)';gg.lineWidth=6;gg.strokeRect(10,10,w-20,h-20);
    gg.fillStyle='#fff';gg.textAlign='center';gg.font="44px 'Rubik Dirt',Impact,sans-serif";const [a,b]=p.name.split(' ');gg.fillText(a,w/2,120);gg.fillText(b,w/2,175);gg.font="22px 'Special Elite',monospace";gg.fillText(p.desc,w/2,240);gg.fillText(String(p.cost),w/2,280);});
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(.72,.9),new THREE.MeshBasicMaterial({map:tex,color:0x333333}));panel.position.set(0,1.35,.352);g.add(panel);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:p.color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));glow.scale.set(2.2,2.2,1);glow.position.set(0,2.25,.2);g.add(glow);
  world.add(g);const fx=Math.sin(g.rotation.y),fz=Math.cos(g.rotation.y);machines.push({id,p,g,body,panel,glow,x:c+.5+fx*1.0,z:r+.5+fz*1.0,bought:0});});

/* mystery crate, upgrade bench, power switch */
const CRATE_SPOTS=[{cells:[[24,24],[25,24]],x:25,z:24.5,dz:-1.2,zone:1},{cells:[[16,1],[17,1]],x:17,z:1.5,dz:1.2,zone:2}];
CRATE_SPOTS[0].cells.forEach(([c,r])=>prop[ix(c,r)]=1);
const crate={state:'idle',t:0,x:25,z:24.5,dz:-1.2,spot:0,pick:null,cycleT:0,shown:null,uses:0};
{const g=new THREE.Group();g.position.set(25,0,24.5);const qt=canvasTex(128,64,(gg,w,h)=>{gg.drawImage(woodTex.image,0,0,w,h);gg.fillStyle='rgba(230,225,210,.75)';gg.font="44px 'Rubik Dirt',Impact,sans-serif";gg.textAlign='center';gg.textBaseline='middle';gg.fillText('?',w/2,h/2+2);});
  const mat=new THREE.MeshLambertMaterial({map:qt});const base=new THREE.Mesh(new THREE.BoxGeometry(1.8,.72,.8),mat);base.position.y=.36;g.add(base);
  const lid=new THREE.Group();lid.position.set(0,.72,-.4);const lidM=new THREE.Mesh(new THREE.BoxGeometry(1.8,.12,.8),mat);lidM.position.set(0,.06,.4);lid.add(lidM);g.add(lid);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.35,.6,12,12,1,true),new THREE.MeshBasicMaterial({color:0x9fd0ff,transparent:true,opacity:.12,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));beam.position.y=6;g.add(beam);
  const disp=new THREE.Group();disp.position.y=1.15;g.add(disp);
  const label=textSprite(['Mystery Crate','950'],{size:44,color:'#9fd0ff',scale:.45});label.position.y=1.9;g.add(label);
  world.add(g);g.rotation.y=Math.PI;Object.assign(crate,{g,lid,disp,label,base});}
const benchCells=[[24,1],[25,1]];benchCells.forEach(([c,r])=>prop[ix(c,r)]=1);
const bench={x:25,z:2.6,busy:0};
{const g=new THREE.Group();g.position.set(25,0,1.5);const body=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.0,.9),new THREE.MeshPhongMaterial({color:0x2a2830,shininess:60}));body.position.y=.5;g.add(body);
  const strip=new THREE.Mesh(new THREE.BoxGeometry(1.7,.06,.02),new THREE.MeshBasicMaterial({color:0x221a2a}));strip.position.set(0,.85,.46);g.add(strip);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xa070ff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));glow.scale.set(3,1.6,1);glow.position.set(0,1.2,.3);g.add(glow);
  const label=textSprite(['Upgrade Bench','5000'],{size:44,color:'#c9a8ff',scale:.45});label.position.y=1.8;g.add(label);world.add(g);Object.assign(bench,{g,strip,glow});}
const power={on:false,x:16.6,z:4.5};
// fire trap: a lever on the Intake side of the Laboratory doorway; 1000 points sets the doorway ablaze for 20 s (power needed), then 45 s to cool
const trap={x:14.3,z:17.6,cells:[[15,19],[15,20],[15,21]],cost:1000,on:0,cool:0,flames:[],light:null};
{const g=new THREE.Group();g.position.set(14.9,1.35,17.6);g.rotation.y=-Math.PI/2;const panel=new THREE.Mesh(new THREE.BoxGeometry(.6,.8,.12),new THREE.MeshPhongMaterial({color:0x3a3a34,shininess:30}));g.add(panel);
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,.06),new THREE.MeshBasicMaterial({color:0x441100}));lamp.position.set(0,.28,.08);g.add(lamp);
  const lever=new THREE.Group();lever.position.set(0,-.05,.08);const arm=new THREE.Mesh(new THREE.BoxGeometry(.06,.36,.06),new THREE.MeshPhongMaterial({color:0xc06010}));arm.position.y=.17;lever.add(arm);lever.rotation.x=.9;g.add(lever);
  const label=textSprite(['Fire Trap','1000'],{size:48,color:'#ff8a3a',scale:.36});label.position.set(0,.68,.1);g.add(label);world.add(g);
  for(let i=0;i<34;i++){const f=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:i%3?0xff5a12:0xffc040,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));
    f.userData={x:15.5+rand(-.35,.35),z:19+rand(.1,2.9),ph:rand(0,6),s:rand(1.1,1.9)};f.renderOrder=5;f.position.set(f.userData.x,.5,f.userData.z);world.add(f);trap.flames.push(f);}
  trap.light=new THREE.PointLight(0xff6020,0,8,2);trap.light.position.set(15.5,1.4,20.5);scene.add(trap.light);Object.assign(trap,{lamp,lever});}
function updateTrap(dt){if(trap.on>0){trap.on-=dt;if(trap.on<=0){trap.cool=45;}
    for(const z of zombies)if(!z.dead&&!z.thief&&z.x>14.9&&z.x<16.1&&z.z>19&&z.z<22){blood(new THREE.Vector3(z.x,1,z.z),6);killZombie(z,'trap',false,null);}
    if(P.x>14.8&&P.x<16.2&&P.z>19&&P.z<22&&time-(trap.burnT||0)>.4){trap.burnT=time;damagePlayer(25);}}
  else if(trap.cool>0)trap.cool-=dt;
  const k=trap.on>0?1:0;for(const f of trap.flames){const u=f.userData;f.material.opacity=k*(.55+.35*Math.sin(time*13+u.ph));const h=(time*1.4+u.ph)%2.2;f.position.y=.35+h;f.scale.set(u.s*(1-h/2.2*.6),u.s*(1.3-h/2.2*.5),1);}
  trap.light.intensity=k*AREA_FLASH*(2+Math.sin(time*25)*.6);trap.lamp.material.color.setHex(trap.on>0?0xff5010:trap.cool>0?0x551100:power.on?0x30ff40:0x441100);
  trap.lever.rotation.x=lerp(trap.lever.rotation.x,trap.on>0?-.9:.9,1-Math.pow(.01,dt));}
{const g=new THREE.Group();g.position.set(16.1,1.35,4.5);g.rotation.y=Math.PI/2;const panel=new THREE.Mesh(new THREE.BoxGeometry(.7,.9,.12),new THREE.MeshPhongMaterial({color:0x4b4f44,shininess:30}));g.add(panel);
  const lever=new THREE.Group();lever.position.set(0,0,.08);const arm=new THREE.Mesh(new THREE.BoxGeometry(.07,.42,.07),new THREE.MeshPhongMaterial({color:0x991111}));arm.position.y=.2;lever.add(arm);lever.rotation.x=.9;g.add(lever);
  const label=textSprite(['Power'],{size:56,color:'#f0a43a',scale:.3});label.position.set(0,.7,.1);g.add(label);world.add(g);Object.assign(power,{g,lever});}

/* ---------------- map build: the Salvo pipeline ---------------- */
// One layout drives everything: the grid (walls, windows, doors, zones), PROPS and the fixtures placed above. Collision,
// the flow field, every visible surface and the minimap all come from it, and nothing is downloaded:
// 1 a seeded random stream, so the building is the same on every visit
// 2 a kit of seamless canvas textures, kept near white so vertex colour carries the hue
// 3 surfaces generated from each cell's solid spans, with wall modules hung on faces in face-local coordinates
// 4 one merged mesh per material, world-space UVs, ambient occlusion baked into the vertex colours
// 5 contact shadows baked from every footprint into the floors, ceilings and yard
// props block their cells before anything is drawn, so collision never depends on the build
const PROPS=[
  {k:'barrel_big',x:1.5,z:26.5,ry:.3,cells:[[1,26]]},{k:'barrel_small',x:2.5,z:26.4,ry:1.1,cells:[[2,26]]},{k:'barrel_big',x:14.5,z:13.5,ry:2,cells:[[14,13]]},
  {k:'rack_swords',x:14.62,z:15.5,ry:-Math.PI/2,len:2.7,cells:[[14,14],[14,15],[14,16]]},{k:'bench',x:4.5,z:16,ry:0,cells:[[4,15],[4,16]]},{k:'pillar_red',x:10.5,z:25.5,ry:0,cells:[[10,25]]},
  {k:'barrel_big',x:33.5,z:15.5,ry:.8,cells:[[33,15]]},{k:'barrel_small',x:33.5,z:16.5,ry:0,cells:[[33,16]]},{k:'crate',x:33.5,z:24.5,s:.94,ry:.2,cells:[[33,24]]},{k:'crate',x:33.5,z:24.5,s:.71,ry:.9,y:.94,cells:[]},
  {k:'barrel_big',x:16.5,z:13.5,ry:1.4,cells:[[16,13]]},{k:'rack_spears',x:33.62,z:12,ry:-Math.PI/2,len:1.8,cells:[[33,11],[33,12]]},
  {k:'pillar_orb',x:23.5,z:1.5,ry:0,cells:[[23,1]]},{k:'pillar_ring',x:26.5,z:1.5,ry:0,cells:[[26,1]]},{k:'chest_gold',x:20.5,z:12.5,ry:Math.PI,cells:[[20,12]]},
  // the Crypt: an altar between two fire pillars, racks on the walls, barrels and crates in the corners
  {k:'pillar_fire',x:5.5,z:4.5,ry:0,cells:[[5,4]]},{k:'pillar_fire',x:9.5,z:4.5,ry:0,cells:[[9,4]]},{k:'step_wide',x:7.5,z:4.4,ry:0,cells:[[6,4],[7,4],[8,4]]},{k:'chest_gold',x:7.5,z:4.2,y:.52,ry:0,cells:[]},
  {k:'pillar_orb',x:5.5,z:8.5,ry:0,cells:[[5,8]]},{k:'pillar_ring',x:9.5,z:8.5,ry:0,cells:[[9,8]]},
  {k:'rack_spears',x:2.6,z:1.38,ry:0,len:1.8,cells:[[2,1],[3,1]]},{k:'rack_swords',x:3.5,z:11.62,ry:Math.PI,len:2.7,cells:[[2,11],[3,11],[4,11]]},
  {k:'barrel_big',x:1.5,z:1.5,ry:.5,cells:[[1,1]]},{k:'barrel_small',x:14.5,z:1.5,ry:1.3,cells:[[14,1]]},{k:'crate',x:1.5,z:11.5,s:.94,ry:.4,cells:[[1,11]]},{k:'crate',x:1.5,z:11.5,s:.68,ry:1.2,y:.94,cells:[]},
  {k:'barrel_big',x:13.5,z:7.5,ry:2.2,cells:[[13,7]]}];
PROPS.forEach(p=>p.cells.forEach(([c,r])=>prop[ix(c,r)]=1));
const CEIL=3.2,DOOR_H=2.6,PARAPET=.7;
function rng32(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
let RND=rng32(5);
const rr=(a,b)=>a+RND()*(b-a),pick=a=>a[Math.floor(RND()*a.length)];
const hash3=(x,y,z,s)=>{const v=Math.sin(x*127.1+y*311.7+z*74.7+s*19.3)*43758.5453;return v-Math.floor(v);};
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};

/* texture kit: every tile wraps seamlessly, so features that cross an edge are drawn on all nine neighbours */
const rgba=(r,g,b,a=1)=>`rgba(${r|0},${g|0},${b|0},${a})`;
function grain(g,w,h,amt){const im=g.getImageData(0,0,w,h),d=im.data;for(let i=0;i<d.length;i+=4){const n=(RND()-.5)*amt;d[i]+=n;d[i+1]+=n;d[i+2]+=n;}g.putImageData(im,0,0);}
function wrap9(w,h,fn){for(const dx of [-w,0,w])for(const dy of [-h,0,h])fn(dx,dy);}
// stones laid in rows whose widths wrap across the tile edge
function courses(w,h,rowH,minW,maxW,fn){for(let y=0;y<h-1;y+=rowH){let x=rr(0,maxW);const end=x+w;while(x<end){let sw=rr(minW,maxW);if(end-x-sw<minW)sw=end-x;fn(x,y,sw,rowH);fn(x-w,y,sw,rowH);x+=sw;}}}
function blotch(g,w,h,n,rgb,r0,r1,a0,a1){for(let k=0;k<n;k++){const x=rr(0,w),y=rr(0,h),r=rr(r0,r1),a=rr(a0,a1);
  wrap9(w,h,(dx,dy)=>{const gr=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);gr.addColorStop(0,rgba(...rgb,a));gr.addColorStop(1,rgba(...rgb,0));g.fillStyle=gr;g.fillRect(x+dx-r,y+dy-r,2*r,2*r);});}}
function streaks(g,w,h,n,rgb,a){for(let k=0;k<n;k++){const x=rr(0,w),sw=rr(3,16),len=rr(50,240),y=rr(0,h);
  wrap9(w,h,(dx,dy)=>{const gr=g.createLinearGradient(0,y+dy,0,y+dy+len);gr.addColorStop(0,rgba(...rgb,a));gr.addColorStop(1,rgba(...rgb,0));g.fillStyle=gr;g.fillRect(x+dx,y+dy,sw,len);});}}
function cracks(g,w,h,n,a){g.strokeStyle=`rgba(30,26,20,${a})`;g.lineWidth=1;for(let k=0;k<n;k++){let x=rr(0,w),y=rr(0,h);g.beginPath();g.moveTo(x,y);for(let s=0;s<9;s++){x+=rr(-9,9);y+=rr(4,13);g.lineTo(x,y);}g.stroke();}}
const MT={
  // painted cinder block, 40 x 20 cm, 2 m to the tile
  block:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#8e8b84';g.fillRect(0,0,w,h);const bw=102.4,bh=51.2;
    for(let r=0;r<10;r++)for(let k=-1;k<6;k++){const x=k*bw+(r&1)*bw/2,v=rr(-8,8);g.fillStyle=rgba(226+v,224+v,216+v);g.fillRect(x+3,r*bh+3,bw-6,bh-6);
      g.fillStyle='rgba(255,255,255,.10)';g.fillRect(x+3,r*bh+3,bw-6,2);g.fillStyle='rgba(0,0,0,.10)';g.fillRect(x+3,r*bh+bh-5,bw-6,2);}
    blotch(g,w,h,40,[110,96,74],20,110,.03,.09);streaks(g,w,h,14,[80,70,56],.12);cracks(g,w,h,6,.25);grain(g,w,h,18);},true),
  // glazed wall tile, 12.5 cm
  tile:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#9a9a94';g.fillRect(0,0,w,h);const s=32;
    for(let y=0;y<h;y+=s)for(let x=0;x<w;x+=s){const v=rr(-7,7);g.fillStyle=rgba(240+v,241+v,236+v);g.fillRect(x+1.5,y+1.5,s-3,s-3);
      const gr=g.createLinearGradient(x,y,x+s,y+s);gr.addColorStop(0,'rgba(255,255,255,.35)');gr.addColorStop(.5,'rgba(255,255,255,0)');gr.addColorStop(1,'rgba(0,0,0,.08)');g.fillStyle=gr;g.fillRect(x+1.5,y+1.5,s-3,s-3);
      if(RND()<.05){g.fillStyle='rgba(120,116,104,.9)';g.beginPath();g.moveTo(x+1.5,y+1.5);g.lineTo(x+rr(5,12),y+1.5);g.lineTo(x+1.5,y+rr(5,12));g.fill();}}
    streaks(g,w,h,10,[120,84,48],.16);blotch(g,w,h,14,[90,80,60],15,60,.03,.08);grain(g,w,h,8);},true),
  // brick, 21.5 x 6.5 cm courses
  brick:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#8a8276';g.fillRect(0,0,w,h);const bh=512/30,bw=55;
    for(let r=0;r<30;r++)for(let k=-1;k<11;k++){const x=k*bw+(r&1)*bw/2,v=rr(-22,22),bu=rr(0,14);g.fillStyle=rgba(222+v,206+v-bu,190+v-bu);g.fillRect(x+2,r*bh+2,bw-4,bh-4);
      g.fillStyle='rgba(0,0,0,.12)';g.fillRect(x+2,r*bh+bh-4,bw-4,2);}
    blotch(g,w,h,30,[60,50,40],20,90,.04,.12);streaks(g,w,h,16,[50,44,36],.14);blotch(g,w,h,8,[230,226,214],10,40,.05,.12);grain(g,w,h,20);},true),
  // dressed stone, after Salvo's stone
  stone:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#8c8476';g.fillRect(0,0,w,h);
    courses(w,h,64,90,170,(x,y,sw,sh)=>{const v=rr(-16,16);g.fillStyle=rgba(214+v,206+v,190+v);g.fillRect(x+3,y+3,sw-6,sh-6);
      g.fillStyle='rgba(255,255,255,.10)';g.fillRect(x+3,y+3,sw-6,3);g.fillStyle='rgba(0,0,0,.14)';g.fillRect(x+3,y+sh-7,sw-6,4);});
    blotch(g,w,h,40,[70,74,52],16,80,.04,.12);streaks(g,w,h,12,[50,48,40],.14);cracks(g,w,h,8,.3);grain(g,w,h,22);},true),
  // board-formed concrete
  concrete:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#d8d4cb';g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=64){const v=rr(-10,10);g.fillStyle=rgba(210+v,206+v,198+v,.6);g.fillRect(0,y,w,64);g.fillStyle='rgba(0,0,0,.10)';g.fillRect(0,y,w,2);}
    for(let k=0;k<6;k++){const x=rr(0,w),y=rr(0,h);wrap9(w,h,(dx,dy)=>{g.fillStyle='rgba(60,56,50,.55)';g.beginPath();g.arc(x+dx,y+dy,4,0,7);g.fill();});}
    blotch(g,w,h,50,[90,84,72],15,100,.03,.10);streaks(g,w,h,18,[70,64,54],.14);cracks(g,w,h,10,.3);grain(g,w,h,24);},true),
  // terrazzo, 50 cm squares
  terrazzo:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#d4cfc4';g.fillRect(0,0,w,h);for(let i=0;i<5000;i++){const v=rr(40,230);g.fillStyle=rgba(v,v-6,v-14,rr(.2,.7));g.fillRect(rr(0,w),rr(0,h),rr(1,3.5),rr(1,3.5));}
    g.fillStyle='rgba(40,36,30,.5)';for(let k=0;k<=4;k++){g.fillRect(k*128-1,0,2,h);g.fillRect(0,k*128-1,w,2);}
    blotch(g,w,h,24,[70,60,46],20,90,.05,.14);grain(g,w,h,10);},true),
  // checker linoleum, 25 cm squares
  checker:canvasTex(512,512,(g,w,h)=>{const s=64;for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=rr(-6,6);g.fillStyle=(x+y)&1?rgba(104+v,106+v,102+v):rgba(214+v,210+v,198+v);g.fillRect(x*s,y*s,s,s);}
    blotch(g,w,h,30,[90,76,58],20,80,.05,.14);g.strokeStyle='rgba(255,255,255,.08)';for(let k=0;k<30;k++){g.beginPath();const x=rr(0,w),y=rr(0,h);g.moveTo(x,y);g.lineTo(x+rr(-60,60),y+rr(-20,20));g.stroke();}grain(g,w,h,10);},true),
  // poured slab with expansion joints and oil stains
  slab:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#cfcac0';g.fillRect(0,0,w,h);blotch(g,w,h,60,[120,112,98],20,100,.04,.12);blotch(g,w,h,8,[30,26,22],16,60,.18,.35);
    g.fillStyle='rgba(30,28,24,.6)';g.fillRect(0,0,w,3);g.fillRect(0,0,3,h);cracks(g,w,h,10,.35);grain(g,w,h,22);},true),
  // flagstones, after Salvo's square
  flag:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#6e675a';g.fillRect(0,0,w,h);
    courses(w,h,128,110,220,(x,y,sw,sh)=>{const v=rr(-14,14);g.fillStyle=rgba(200+v,192+v,172+v);g.fillRect(x+3,y+3,sw-6,sh-6);
      for(let k=0;k<6;k++){g.fillStyle=rgba(120,110,90,rr(.04,.1));g.beginPath();g.ellipse(x+rr(0,sw),y+rr(0,sh),rr(6,30),rr(4,18),rr(0,3),0,7);g.fill();}});
    blotch(g,w,h,20,[50,60,40],20,80,.04,.12);grain(g,w,h,16);},true),
  // acoustic ceiling tile, 60 cm grid
  acoustic:canvasTex(256,256,(g,w,h)=>{g.fillStyle='#eae7df';g.fillRect(0,0,w,h);for(let i=0;i<1600;i++){g.fillStyle='rgba(90,86,76,.35)';g.fillRect(rr(0,w),rr(0,h),1.4,1.4);}
    g.fillStyle='#8f8b82';g.fillRect(0,0,w,4);g.fillRect(0,0,4,h);blotch(g,w,h,5,[150,120,70],12,50,.12,.3);grain(g,w,h,10);},true),
  // planks, after Salvo's wood
  wood:canvasTex(256,256,(g,w,h)=>{for(let y=0;y<h;y+=32){const v=rr(-18,18);g.fillStyle=rgba(160+v,124+v,92+v);g.fillRect(0,y,w,32);
      g.strokeStyle=rgba(80,56,36,.35);g.lineWidth=1;for(let k=0;k<5;k++){const yy=y+rr(4,28);g.beginPath();g.moveTo(0,yy);for(let x=0;x<=w;x+=16)g.lineTo(x,yy+Math.sin(x*.05+k)*2);g.stroke();}
      g.fillStyle='rgba(40,24,12,.6)';g.fillRect(0,y,w,2);}grain(g,w,h,14);},true),
  // scuffed steel
  metal:canvasTex(256,256,(g,w,h)=>{g.fillStyle='#c9c9c4';g.fillRect(0,0,w,h);for(let i=0;i<260;i++){g.strokeStyle=rgba(255,255,255,rr(.05,.2));g.beginPath();const x=rr(0,w),y=rr(0,h);g.moveTo(x,y);g.lineTo(x+rr(-30,30),y+rr(-4,4));g.stroke();}
    blotch(g,w,h,30,[130,76,36],8,40,.08,.3);grain(g,w,h,16);},true),
  // a crate's slats and cross brace, after Salvo's crate
  crate:canvasTex(256,256,(g,w,h)=>{g.fillStyle='#b08a5a';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=32){g.fillStyle=rgba(rr(150,185),rr(112,138),rr(70,90));g.fillRect(0,y+1,w,30);}
    g.strokeStyle='#6e4f2e';g.lineWidth=20;g.strokeRect(10,10,w-20,h-20);g.beginPath();g.moveTo(14,14);g.lineTo(w-14,h-14);g.stroke();
    g.fillStyle='rgba(30,24,16,.7)';g.font='bold 34px monospace';g.textAlign='center';g.fillText('SL-5',w/2,h/2+60);grain(g,w,h,18);},true),
  // the yard: packed earth, stones and dead grass
  dirt:canvasTex(512,512,(g,w,h)=>{g.fillStyle='#8a8070';g.fillRect(0,0,w,h);blotch(g,w,h,80,[60,54,42],20,90,.06,.18);blotch(g,w,h,40,[150,140,118],10,50,.05,.14);
    for(let i=0;i<900;i++){const v=rr(80,170);g.fillStyle=rgba(v,v-6,v-18,rr(.3,.8));g.beginPath();g.ellipse(rr(0,w),rr(0,h),rr(1,4),rr(1,3),rr(0,3),0,7);g.fill();}
    g.strokeStyle='rgba(120,112,70,.45)';for(let i=0;i<500;i++){const x=rr(0,w),y=rr(0,h);g.beginPath();g.moveTo(x,y);g.lineTo(x+rr(-3,3),y-rr(4,10));g.stroke();}grain(g,w,h,20);},true),
};
// plain materials share one texture of fine grain so no surface reads as flat plastic
MT.grainy=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#e6e6e6';g.fillRect(0,0,w,h);blotch(g,w,h,8,[120,120,120],8,30,.04,.1);grain(g,w,h,22);},true);
const stdM=o=>new THREE.MeshStandardMaterial(Object.assign({roughness:.92,metalness:0,vertexColors:true},o));
const MAT={block:stdM({map:MT.block}),tile:stdM({map:MT.tile,roughness:.45}),brick:stdM({map:MT.brick}),stone:stdM({map:MT.stone,roughness:.88}),concrete:stdM({map:MT.concrete}),
  terrazzo:stdM({map:MT.terrazzo,roughness:.6}),checker:stdM({map:MT.checker,roughness:.55}),slab:stdM({map:MT.slab}),flag:stdM({map:MT.flag}),acoustic:stdM({map:MT.acoustic}),
  wood:stdM({map:MT.wood,roughness:.85}),metal:stdM({map:MT.metal,roughness:.55,metalness:.45}),crate:stdM({map:MT.crate,roughness:.85}),dirt:stdM({map:MT.dirt,roughness:1}),
  plain:stdM({map:MT.grainy}),leaf:stdM({flatShading:true,roughness:1}),glass:stdM({roughness:.1,metalness:.3,transparent:true,opacity:.5,side:THREE.DoubleSide}),
  lamp:new THREE.MeshBasicMaterial({vertexColors:true}),far:new THREE.MeshBasicMaterial({vertexColors:true,fog:false})};

/* batching: thousands of small parts, one draw call per material */
const DUMMY=new THREE.Object3D(),_bv=new THREE.Vector3(),_bn=new THREE.Vector3(),_bm=new THREE.Matrix3();
// height shading: dark at the floor line, full by 1.6 m, a little darker again under the ceiling
const AOF=y=>(.55+.45*smooth(y/1.6))*(1-.16*smooth((y-2.5)/.7));
let aoAt=()=>1;
class Batch{constructor(){this.p=[];this.n=[];this.u=[];this.c=[];}
  vert(x,y,z,nx,ny,nz,u,v,col,k){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.u.push(u,v);this.c.push(col.r*k,col.g*k,col.b*k);}
  add(geo,m,color,ao){const g=geo.index?geo.toNonIndexed():geo;const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,c=new THREE.Color(color);_bm.getNormalMatrix(m);
    for(let i=0;i<P.count;i++){_bv.fromBufferAttribute(P,i).applyMatrix4(m);_bn.fromBufferAttribute(N,i).applyMatrix3(_bm).normalize();
      const k=ao?AOF(_bv.y)*(.62+.38*aoAt(_bv.x+_bn.x*.3,_bv.z+_bn.z*.3)):1;this.vert(_bv.x,_bv.y,_bv.z,_bn.x,_bn.y,_bn.z,U?U.getX(i):0,U?U.getY(i):0,c,k);}}
  mesh(mat){if(!this.p.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.computeBoundingSphere();
    const m=new THREE.Mesh(g,mat);m.matrixAutoUpdate=false;return m;}}
let BK={};
const newBatches=()=>{const b={};for(const k of Object.keys(MAT))b[k]=new Batch();return b;};
// a box with texel density in metres (tu metres per tile); o.local measures the UVs before the box is turned
function box(mat,w,h,d,x,y,z,col,o={}){const g=new THREE.BoxGeometry(w,h,d,1,o.segH||1,1);
  if(!o.stretch){const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,tu=o.tu||1,tv=o.tv||tu;const ox=o.local?0:x,oy=o.local?0:y,oz=o.local?0:z;
    for(let i=0;i<P.count;i++){const px=P.getX(i)+ox,py=P.getY(i)+oy,pz=P.getZ(i)+oz,nx=N.getX(i),ny=N.getY(i),nz=N.getZ(i);
      if(Math.abs(ny)>.5)U.setXY(i,px/tu,pz/tv);else if(Math.abs(nx)>.5)U.setXY(i,(nx>0?-pz:pz)/tu,py/tv);else U.setXY(i,(nz>0?px:-px)/tu,py/tv);}}
  DUMMY.position.set(x,y,z);DUMMY.rotation.set(o.rx||0,o.ry||0,o.rz||0,'YXZ');DUMMY.scale.set(1,1,1);DUMMY.updateMatrix();BK[mat].add(g,DUMMY.matrix,col,o.ao);}
function put(mat,geo,x,y,z,col,o={}){DUMMY.position.set(x,y,z);DUMMY.rotation.set(o.rx||0,o.ry||0,o.rz||0,'YXZ');DUMMY.scale.set(o.sx||1,o.sy||1,o.sz||1);DUMMY.updateMatrix();BK[mat].add(geo,DUMMY.matrix,col,o.ao);}
function seg(mat,a,b,th,col){DUMMY.position.copy(a).add(b).multiplyScalar(.5);DUMMY.scale.set(1,1,1);DUMMY.lookAt(b);DUMMY.updateMatrix();BK[mat].add(new THREE.BoxGeometry(th,th,a.distanceTo(b)),DUMMY.matrix,col,false);}
// a frame turned by ry about (x,z): local x runs along it, local z out of its front
const frameAt=(x,z,ry)=>({x,z,ry,c:Math.cos(ry),s:Math.sin(ry)});
const lpt=(F,u,w)=>[F.x+u*F.c+w*F.s,F.z-u*F.s+w*F.c];
function lbox(mat,F,u,y,w,bw,bh,bd,col,o={}){const [x,z]=lpt(F,u,w);box(mat,bw,bh,bd,x,y,z,col,Object.assign({},o,{ry:F.ry+(o.ry||0),local:true}));}
function lput(mat,geo,F,u,y,w,col,o={}){const [x,z]=lpt(F,u,w);put(mat,geo,x,y,z,col,Object.assign({},o,{ry:F.ry+(o.ry||0)}));}
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);

/* wall surfaces from the grid: each cell has solid spans, and a face is drawn wherever a neighbour does not cover them */
const tAt=(c,r)=>c<0||r<0||c>=W||r>=H?VOID:grid[ix(c,r)];
const spansOf=t=>t===WALL?[[0,CEIL]]:t===WIN?[[0,1],[2.2,CEIL]]:t===DOOR?[[DOOR_H,CEIL]]:[];
function minus(a,b){let out=a.map(s=>s.slice());for(const [b0,b1] of b){const nx=[];for(const [a0,a1] of out){if(b1<=a0||b0>=a1){nx.push([a0,a1]);continue;}if(b0>a0)nx.push([a0,b0]);if(b1<a1)nx.push([b1,a1]);}out=nx;}return out.filter(s=>s[1]-s[0]>1e-3);}
// the zone a face looks into: the first floor cell out from it, or beside that
function zoneNear(c,r){for(let d=0;d<=2;d++)for(let a=-d;a<=d;a++)for(let b=-d;b<=d;b++){const cc=c+a,rw=r+b;const z=cc>=0&&rw>=0&&cc<W&&rw<H?zoneOf[ix(cc,rw)]:-1;if(z>=0)return z;}return 0;}
// vertical quad on the cell side, cut into 0.4 m strips so the height shading has vertices to live on
function vquad(mat,c,r,dx,dz,y0,y1,col,tu,out=0){if(y1-y0<1e-3)return;const B=BK[mat],C=new THREE.Color(col);
  const fx=dx>0?c+1:dx<0?c:null,fz=dz>0?r+1:dz<0?r:null;const ax=fx!==null?[fx+dx*out,r]:[c,fz+dz*out],bx=fx!==null?[fx+dx*out,r+1]:[c+1,fz+dz*out];
  const n=Math.max(1,Math.ceil((y1-y0)/.4));const uOf=(x,z)=>(dx>0?-z:dx<0?z:dz>0?x:-x)/tu;
  for(let i=0;i<n;i++){const ya=y0+(y1-y0)*i/n,yb=y0+(y1-y0)*(i+1)/n;
    const q=[[ax[0],ya,ax[1]],[bx[0],ya,bx[1]],[bx[0],yb,bx[1]],[ax[0],yb,ax[1]]];
    // wind so the front faces the normal
    const flip=(dx>0||dz<0);const tri=flip?[0,2,1,0,3,2]:[0,1,2,0,2,3];
    for(const k of tri){const [x,y,z]=q[k];const ao=AOF(y)*(.62+.38*aoAt(x+dx*.3,z+dz*.3));B.vert(x,y,z,dx,0,dz,uOf(x,z),y/tu,facility.tint(x,y,z,dx,0,dz,C),ao);}}}
// horizontal quad, subdivided every `step` metres so baked contact shadow can be sampled into it
function hquad(mat,x0,z0,x1,z1,y,up,col,tu,step=.5,ao=true){const B=BK[mat],C=new THREE.Color(col);const nx=Math.max(1,Math.ceil((x1-x0)/step)),nz=Math.max(1,Math.ceil((z1-z0)/step));
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const xa=x0+(x1-x0)*i/nx,xb=x0+(x1-x0)*(i+1)/nx,za=z0+(z1-z0)*j/nz,zb=z0+(z1-z0)*(j+1)/nz;
    const q=[[xa,za],[xb,za],[xb,zb],[xa,zb]];const tri=up?[0,2,1,0,3,2]:[0,1,2,0,2,3];
    for(const k of tri){const [x,z]=q[k];const s=ao?aoAt(x,z)*(.92+.08*hash3(Math.floor(x/2),y,Math.floor(z/2),7)):1;B.vert(x,y,z,0,up?1:-1,0,x/tu,(up?-z:z)/tu,facility.tint(x,y,z,0,up?1:-1,0,C),s);}}}

/* the four zones each get a style, as Salvo gives each house one */
const ZSTYLE=[
  // Intake: glazed tile, institutional green dado, exposed concrete beams
  {up:'block',upC:'#c0b7a4',low:'block',lowC:'#305748',dado:1.15,rail:'#33473a',floor:'terrazzo',floorC:'#71685e',ceil:'concrete',ceilC:'#9b9689',jamb:'concrete',jambC:'#9a968c',pipe:'#57635c',beams:'poured',col:'#9a968a',lamp:'cage'},
  // Laboratory: white tile with a blue-grey dado, checker floor, light panels
  {up:'tile',upC:'#b6b9b0',low:'tile',lowC:'#6f8a92',dado:1.3,rail:'#3a4a52',floor:'checker',floorC:'#bdbab0',ceil:'acoustic',ceilC:'#9c9a92',jamb:'tile',jambC:'#c2c4bc',pipe:'#8a9298',beams:'panels',lamp:'cage'},
  // Generator Hall: brick and steel, poured slab, I-beams
  {up:'brick',upC:'#9a6450',low:'concrete',lowC:'#7a756c',dado:.95,rail:'#c9a227',floor:'slab',floorC:'#868176',ceil:'concrete',ceilC:'#5f5b54',jamb:'concrete',jambC:'#8a857a',pipe:'#8a6a2c',beams:'steel',col:'#4a4c4e',lamp:'cage'},
  // Crypt: dressed stone and flagstones under stone ribs
  {up:'stone',upC:'#9b927f',low:'stone',lowC:'#857b69',dado:0,rail:null,floor:'flag',floorC:'#867c6b',ceil:'stone',ceilC:'#5e574c',jamb:'stone',jambC:'#a39a88',pipe:null,beams:'ribs',col:'#a89f8c',lamp:'torch'}];
const EXT={mat:'concrete',col:'#8b877e',plinth:'#5f5a52'};

/* footprints for the baked contact shadow: walls, props, machines, the crate and the bench */
function bakeAO(foot,x0,z0,x1,z1,S){const N=Math.round((x1-x0)*S),M=Math.round((z1-z0)*S);const c=document.createElement('canvas');c.width=N;c.height=M;const g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,N,M);
  for(const f of foot){const steps=10;g.fillStyle=`rgba(0,0,0,${f.s/steps})`;for(let k=steps;k>=1;k--){const e=f.r*k/steps;g.fillRect((f.x0-e-x0)*S,(f.z0-e-z0)*S,(f.x1-f.x0+2*e)*S,(f.z1-f.z0+2*e)*S);}}
  const data=g.getImageData(0,0,N,M).data;
  return (x,z)=>{const i=Math.min(N-1,Math.max(0,Math.round((x-x0)*S))),j=Math.min(M-1,Math.max(0,Math.round((z-z0)*S)));return data[(j*N+i)*4]/255;};}

/* reserved wall spots: modules never land on a wall-buy, a machine, a lamp, a switch or a doorway */
const RESERVED=[];
const reserve=(x,z,r)=>RESERVED.push([x,z,r]);
const freeAt=(x,z,r=0)=>RESERVED.every(([a,b,q])=>Math.hypot(a-x,b-z)>q+r);

/* wall modules, each placed on a face slot F (frame on the wall face, local z out into the room) */
const PAPER=['#e9e4d4','#e3d9b8','#d8dfe2','#efe0c8','#f2ece0'];
function noticeBoard(F){lbox('wood',F,0,1.6,.03,1.3,.9,.05,'#6a4a30',{tu:1});lbox('plain',F,0,1.6,.06,1.18,.78,.02,'#a0784e');
  for(let k=0;k<6;k++)lbox('plain',F,rr(-.45,.45),1.6+rr(-.25,.25),.075,rr(.16,.28),rr(.2,.3),.005,pick(PAPER),{rz:rr(-.12,.12)});}
function switchBox(F,u,top){lbox('metal',F,u,1.35,.05,.22,.3,.1,'#7d827e');lbox('metal',F,u,(1.5+top)/2,.035,.05,top-1.5,.05,'#6d726e');}
function vent(F,u){lbox('metal',F,u,2.7,.02,.6,.32,.04,'#8d918c');for(let k=0;k<5;k++)lbox('metal',F,u,2.58+k*.06,.045,.54,.02,.02,'#4c504d',{rx:.5});}
function extinguisher(F,u){lbox('metal',F,u,1.15,.08,.04,.12,.12,'#3a3a36');lput('plain',new THREE.CylinderGeometry(.08,.08,.5,12),F,u,.85,.13,'#9a1e1a');
  lput('plain',new THREE.CylinderGeometry(.081,.081,.15,12),F,u,.865,.13,'#b09d7c');
  for(const y of [.623,1.013])lput('metal',new THREE.CylinderGeometry(.084,.084,.024,12),F,u,y,.13,'#434644');
  lbox('metal',F,u+.084,1.152,.13,.183,.024,.032,'#3a3b35',{rz:.12});lput('metal',new THREE.CylinderGeometry(.03,.03,.08,8),F,u,1.14,.13,'#2c2c2a');}
function shelf(F,u){for(const y of [1.35,1.8]){lbox('wood',F,u,y,.16,1.1,.04,.3,'#7a5a3a',{tu:1});
    for(let k=0;k<5;k++){const h=rr(.12,.26),r=rr(.035,.06);lput('glass',new THREE.CylinderGeometry(r,r,h,10),F,u-.45+k*.22+rr(-.03,.03),y+.02+h/2,.16+rr(-.06,.06),pick(['#7fb08a','#a4b8c0','#c09060','#d8d4c0','#80a0b8']));}}
  for(const s of [-1,1])lbox('metal',F,u+s*.5,1.55,.12,.03,.6,.22,'#55585a');}
function cabinet(F,u){lbox('metal',F,u,1.85,.17,1.0,.7,.34,'#b8bdb6');lbox('metal',F,u,1.85,.345,.02,.66,.01,'#6c706b');for(const s of [-1,1])lbox('metal',F,u+s*.08,1.85,.35,.02,.14,.03,'#3a3c3a');}
function whiteboard(F,u){lbox('metal',F,u,1.6,.02,1.6,1.0,.04,'#9a9c98');lbox('plain',F,u,1.6,.045,1.5,.9,.01,'#e8eae4');
  for(let k=0;k<7;k++)lbox('plain',F,u+rr(-.6,.6),1.6+rr(-.35,.35),.051,rr(.1,.45),.015,.004,pick(['#2b3a6a','#6a1a1a','#203020']),{rz:rr(-.4,.4)});}
function panel(F,u){lbox('metal',F,u,1.45,.12,.7,1.0,.24,'#6f7468');lbox('metal',F,u,1.45,.245,.62,.9,.01,'#5c6056');lbox('plain',F,u,1.78,.252,.3,.08,.004,'#d8b52a');
  for(let k=0;k<3;k++)lbox('plain',F,u-.18+k*.18,1.2,.252,.08,.08,.004,['#2a7a3a','#a02018','#d8b52a'][k]);lbox('metal',F,u,2.35,.06,.12,.7,.12,'#4a4c4e');}
function valvePipe(F,u){lput('metal',new THREE.CylinderGeometry(.11,.11,CEIL,12),F,u,CEIL/2,.16,'#7a5a2a');lput('metal',new THREE.TorusGeometry(.16,.025,6,14),F,u,1.3,.36,'#a01e18');
  for(const y of [.6,2.2])lput('metal',new THREE.CylinderGeometry(.14,.14,.06,12),F,u,y,.16,'#5a4a2a');}
function gauge(F,u){lput('metal',new THREE.CylinderGeometry(.1,.1,.06,14),F,u,1.6,.05,'#3a3a36',{rx:Math.PI/2});lput('plain',new THREE.CircleGeometry(.08,14),F,u,1.6,.081,'#e8e2cc');lbox('plain',F,u,1.62,.084,.008,.06,.002,'#a01e18',{rz:rr(-1,1)});}
function niche(F,u){lbox('stone',F,u,1.45,.04,.9,.6,.08,'#bdb4a0',{tu:1.2});lbox('plain',F,u,1.45,.085,.72,.44,.01,'#141210');
  lput('plain',new THREE.SphereGeometry(.09,10,8),F,u+rr(-.15,.15),1.32,.13,'#d6ceb8');for(let k=0;k<3;k++)lbox('plain',F,u+rr(-.3,.3),1.25,.12,rr(.12,.22),.03,.03,'#cfc6ae',{ry:rr(-1,1)});}
function ring(F,u){lbox('metal',F,u,1.9,.04,.08,.08,.06,'#2c2a26');lput('metal',new THREE.TorusGeometry(.1,.015,6,12),F,u,1.8,.08,'#2c2a26');}
function plaque(F,u){lbox('stone',F,u,1.7,.03,.7,.45,.05,'#c9bfa8',{tu:1});for(let k=0;k<4;k++)lbox('plain',F,u,1.82-k*.08,.057,rr(.3,.5),.025,.002,'#4a4236');}
function stripes(F,u,w){for(let k=0;k<Math.floor(w/.3);k++)lbox('plain',F,u-w/2+.15+k*.3,.55,.012,.14,1.1,.004,'#c9a227',{rz:.6});}
const MODULES=[
  [[noticeBoard,1.6],[extinguisher,.5],[switchBox,.4],[vent,.7]],
  [[shelf,1.2],[cabinet,1.1],[whiteboard,1.7],[extinguisher,.5],[vent,.7]],
  [[panel,.8],[valvePipe,.5],[gauge,.3],[switchBox,.4],[vent,.7]],
  [[niche,1.0],[ring,.3],[plaque,.8]]];

/* lamps: an iron torch in the Crypt, a caged bulb everywhere else */
function lampFixture(L){const F=frameAt(L.x,L.z,Math.atan2(L.nx,L.nz));
  const zone=zoneNear(Math.floor(L.x+L.nx*.5),Math.floor(L.z+L.nz*.5));
  if(ZSTYLE[zone].lamp==='torch'){lbox('metal',F,0,1.87,.04,.14,.3,.06,'#2a2724');lbox('metal',F,0,1.82,.14,.04,.04,.24,'#2a2724');
    lput('wood',new THREE.CylinderGeometry(.035,.025,.42,7),F,0,1.94,.24,'#4a3422',{rx:.35});lput('metal',new THREE.CylinderGeometry(.07,.04,.1,9),F,0,2.15,.3,'#2a2724');
    lput('lamp',new THREE.IcosahedronGeometry(.06,0),F,0,2.2,.3,'#ffb050');}
  else facility.caged(F,zone);
}

/* props, built from their footprints */
const DRUMS=['#6a2a1e','#2f4a5a','#5a5a2a','#3a5a3a','#7a4a1a'];
function drum(p){const c=pick(DRUMS);put('metal',new THREE.CylinderGeometry(.36,.36,1.1,16),p.x,.55,p.z,c,{ry:p.ry,ao:true});
  for(const y of [.03,.37,.73,1.08])put('metal',new THREE.CylinderGeometry(.375,.375,.03,16),p.x,y,p.z,'#2c2a26');put('metal',new THREE.CylinderGeometry(.06,.06,.03,8),p.x+.18,1.11,p.z+.1,'#2c2a26');}
function cask(p){put('wood',new THREE.CylinderGeometry(.27,.3,.85,14),p.x,.425,p.z,'#8b6238',{ao:true});for(const y of [.14,.71])put('metal',new THREE.CylinderGeometry(.31,.31,.05,14),p.x,y,p.z,'#4a4640');
  put('wood',new THREE.CylinderGeometry(.26,.26,.02,14),p.x,.86,p.z,'#6e4c2c');}
function crateProp(p){const s=p.s||.94;box('crate',s,s,s,p.x,(p.y||0)+s/2,p.z,pick(['#c6a273','#b8966a','#a88a62']),{stretch:true,ry:p.ry,ao:!p.y});}
function rack(p,spears){const F=frameAt(p.x-Math.sin(p.ry)*.28,p.z-Math.cos(p.ry)*.28,p.ry),L=p.len||2;
  for(const s of [-1,1])lbox('wood',F,s*(L/2-.06),1.0,-.05,.08,2.0,.08,'#5a4028');for(const y of [.35,1.65])lbox('wood',F,0,y,-.05,L,.08,.08,'#6a4a30',{tu:1});
  const n=Math.floor(L/.32);for(let k=0;k<n;k++){const u=-L/2+.2+k*(L-.4)/(n-1);
    if(spears){lput('wood',new THREE.CylinderGeometry(.02,.02,2.1,6),F,u,1.05,.03,'#6a5038',{rz:rr(-.05,.05)});lput('metal',new THREE.ConeGeometry(.04,.22,5),F,u,2.2,.03,'#8a8c88');}
    else{lbox('metal',F,u,1.0,.03,.05,1.15,.012,'#9a9c98');lbox('metal',F,u,.38,.03,.2,.04,.04,'#3a2a1a');lbox('wood',F,u,.25,.03,.035,.2,.035,'#3a2a1a');}}}
function pillarProp(p){box('stone',.62,CEIL,.62,p.x,CEIL/2,p.z,'#9a907c',{tu:1.5,ao:true,segH:8});for(const y of [.15,CEIL-.15])box('stone',.78,.3,.78,p.x,y,p.z,'#b0a690',{tu:1.5});
  box('plain',.64,.35,.64,p.x,1.4,p.z,'#7a2a22');}
function pedestal(p,top){box('stone',.5,1.0,.5,p.x,.5,p.z,'#9a907c',{tu:1.2,ao:true,segH:3});box('stone',.64,.12,.64,p.x,1.04,p.z,'#b0a690');box('stone',.64,.12,.64,p.x,.06,p.z,'#b0a690');
  if(top==='orb')facility.relic(p);
  else if(top==='ring'){put('metal',new THREE.TorusGeometry(.2,.03,8,18),p.x,1.32,p.z,'#4a4640',{ry:p.ry+.4});}
  else{put('metal',new THREE.CylinderGeometry(.3,.18,.24,12),p.x,1.22,p.z,'#2a2724');put('lamp',new THREE.IcosahedronGeometry(.17,0),p.x,1.32,p.z,'#ff7a28',{sy:.5});}}
function altar(p){const F=frameAt(p.x,p.z,p.ry);lbox('stone',F,0,.26,0,2.9,.52,1.0,'#9a907c',{tu:1.5,ao:true,segH:2});lbox('stone',F,0,.08,.62,2.6,.16,.3,'#8a806c',{tu:1.5});
  lbox('stone',F,0,.53,0,3.0,.04,1.08,'#b0a690',{tu:1.5});for(const s of [-1,1])for(let k=0;k<3;k++)lput('plain',new THREE.CylinderGeometry(.025,.03,rr(.1,.22),8),F,s*rr(.9,1.35),.62,rr(-.35,.35),'#e6dcc4');}
function chest(p){const F=frameAt(p.x,p.z,p.ry),y=p.y||0;lbox('wood',F,0,y+.31,0,1.1,.62,.68,'#6a4426',{tu:1,ao:!p.y});
  lput('wood',new THREE.CylinderGeometry(.34,.34,1.1,14,1,false,0,Math.PI),F,0,y+.62,0,'#6a4426',{rz:Math.PI/2});
  for(const s of [-1,0,1])lbox('metal',F,s*.42,y+.5,0,.06,1.0,.72,'#b08a2a');lbox('metal',F,0,y+.55,.35,.12,.14,.02,'#d0a830');}
function buildProp(p){const k=p.k;if(k==='barrel_big')drum(p);else if(k==='barrel_small')cask(p);else if(k==='crate')crateProp(p);else if(k==='rack_swords')rack(p,false);else if(k==='rack_spears')rack(p,true);
  else if(k==='bench')facility.trolley(p);else if(k==='pillar_red')pillarProp(p);else if(k==='pillar_orb')pedestal(p,'orb');else if(k==='pillar_ring')pedestal(p,'ring');else if(k==='pillar_fire')pedestal(p,'fire');
  else if(k==='step_wide')altar(p);else if(k==='chest_gold')chest(p);}

/* Door leaves are in independent batches so they rise with the original lift. */
function doorVisual(d){const v=d.mesh.userData.vert,len=d.cells.length;const saved=BK;BK=newBatches();const F=frameAt(0,0,0);
  // Preserve the map builder's historical random stream for subsequent wall dressing.
  for(let k=0;k<Math.round(len/.24);k++)RND();
  facility.gate(len,DOOR_H);
  const g=new THREE.Group();for(const k of Object.keys(BK)){const m=BK[k].mesh(MAT[k]);if(m)g.add(m);}BK=saved;
  g.position.set(d.cx,0,d.cz);g.rotation.y=v?Math.PI/2:0;world.add(g);d.vis=g;d.mesh.material.visible=false;
  // the price sign is shown on both faces, just in front of the planks
  const back=textSprite(['Door',`${d.cost}`],{size:48,color:'#f0a43a',scale:.55});const signs=new THREE.Group();world.remove(d.sign);
  const nx=v?1:0,nz=v?0:1;d.sign.position.set(d.cx+nx*.3,2.2,d.cz+nz*.3);back.position.set(d.cx-nx*.3,2.2,d.cz-nz*.3);signs.add(d.sign,back);world.add(signs);d.sign=signs;}

/* the yard and the country past the fence: decoration only, the building is sealed */
function blobGeo(r,seed){const g=new THREE.IcosahedronGeometry(1,1),P=g.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),k=.78+.44*hash3(Math.round(x*50),Math.round(y*50),Math.round(z*50),seed);P.setXYZ(i,x*k*r,y*k*r*.6,z*k*r);}g.computeVertexNormals();return g;}
// a dead tree: each limb splits in two and thins until it is a twig
function deadTree(x,z,s){const limb=(a,dir,len,th,depth)=>{const b=a.clone().addScaledVector(dir,len);seg('wood',a,b,th,'#3a2e24');if(depth<=0||th<.025)return;
    for(let k=0;k<2;k++){const d=dir.clone().add(V3(rr(-.7,.7),rr(-.05,.35),rr(-.7,.7))).normalize();limb(b,d,len*rr(.55,.75),th*.62,depth-1);}};
  limb(V3(x,0,z),V3(rr(-.15,.15),1,rr(-.15,.15)).normalize(),1.6*s,.22*s,4);}
function headstone(x,z,ry,h,w){const c=pick(['#8e8778','#7f7a6c','#9a927f']);put('stone',new THREE.BoxGeometry(w,h,.14),x,h/2-.05,z,c,{ry});
  put('stone',new THREE.CylinderGeometry(w/2,w/2,.14,14,1,false,-Math.PI/2,Math.PI),x,h-.05,z,c,{ry,rx:-Math.PI/2});}
function sagPoints(a,b,sag,n){const out=[];for(let i=0;i<=n;i++){const t=i/n,p=a.clone().lerp(b,t);p.y-=sag*4*t*(1-t);out.push(p);}return out;}
function gableHouse(cx,cz,w,d,h,ry,lit){const F=frameAt(cx,cz,ry);lbox('far',F,0,h/2,0,w,h,d,'#121519');
  const r=Math.min(w,d)*.3;const roof=new THREE.ConeGeometry(Math.SQRT1_2,r*2,4,1);roof.rotateY(Math.PI/4);lput('far',roof,F,0,h+r,0,'#0d0f12',{sx:w*1.1,sz:d*1.1});
  for(let k=0;k<lit;k++)lbox('far',F,rr(-w/2+.8,w/2-.8),rr(1.2,h-1),d/2+.02,.7,.9,.02,pick(['#d89a48','#c88438','#e0b060']));}

const facility=makeSublevelEnvironment({MAT,MT,windows,doors,roomLights,machines,boardMat,
  ROOM_RECTS,ZONE_NAMES,PROPS,glowTex,canvasTex,frameAt,lbox,lput,box,put,V3,rng32,isDisposed:()=>disposed});

function buildMap(){RND=rng32(5);BK=newBatches();
  // reserve every spot that already holds something on a wall
  for(const L of roomLights)reserve(L.x,L.z,.7);for(const wb of WALLBUYS.concat(EQUIP)){const [c,r]=wb.cell;reserve(c+.5+wb.n[0]*.5,r+.5+wb.n[1]*.5,1.2);}
  reserve(16.1,4.5,.8);reserve(14.9,17.6,.8);for(const m of machines)reserve(m.g.position.x,m.g.position.z,1.1);for(const s of CRATE_SPOTS)reserve(s.x,s.z,1.6);reserve(25,1.5,1.5);
  for(const p of PROPS)reserve(p.x,p.z,.75);for(const w of windows)reserve(w.cx,w.cz,1.7);for(const d of doors)reserve(d.cx,d.cz,2.1);

  // contact shadow from every footprint, sampled into floors, ceilings and wall faces
  const foot=[];for(let r=0;r<H;r++)for(let c=0;c<W;c++){const t=grid[ix(c,r)];if(t===WALL||t===WIN)foot.push({x0:c,x1:c+1,z0:r,z1:r+1,s:.5,r:.75});}
  for(const p of PROPS)for(const [c,r] of p.cells)foot.push({x0:c+.08,x1:c+.92,z0:r+.08,z1:r+.92,s:.42,r:.4});
  for(const m of machines){const x=m.g.position.x,z=m.g.position.z;foot.push({x0:x-.45,x1:x+.45,z0:z-.45,z1:z+.45,s:.45,r:.5});}
  for(const s of CRATE_SPOTS)foot.push({x0:s.x-.9,x1:s.x+.9,z0:s.z-.4,z1:s.z+.4,s:.4,r:.4});foot.push({x0:24.1,x1:25.9,z0:1.05,z1:1.95,s:.4,r:.4});
  aoAt=bakeAO(foot,-1,-1,W+1,H+1,10);

  // every face of every solid span
  for(let r=0;r<H;r++)for(let c=0;c<W;c++){const t=grid[ix(c,r)],sp=spansOf(t);if(!sp.length)continue;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nt=tAt(c+dx,r+dz);
      if(nt===VOID){
        // outside: the facade runs on up to the parapet, with a dark plinth
        const ext=minus(t===WALL||t===WIN?sp.concat([[CEIL,CEIL+PARAPET]]):sp,[]);
        for(const [y0,y1] of ext){if(y0<.5){vquad(EXT.mat,c,r,dx,dz,y0,Math.min(.5,y1),EXT.plinth,2);if(y1>.5)vquad(EXT.mat,c,r,dx,dz,.5,y1,EXT.col,2);}else vquad(EXT.mat,c,r,dx,dz,y0,y1,EXT.col,2);}
        continue;}
      const open=minus(sp,spansOf(nt));if(!open.length)continue;const z=zoneNear(c+dx,r+dz),S=ZSTYLE[z];
      if(nt===WIN||nt===DOOR||t===DOOR&&nt!==FLOOR){for(const [y0,y1] of open)vquad(S.jamb,c,r,dx,dz,y0,y1,S.jambC,1.5);continue;}
      for(const [y0,y1] of open){const cut=S.dado;if(cut>y0&&cut<y1){vquad(S.low,c,r,dx,dz,y0,cut,S.lowC,2);vquad(S.up,c,r,dx,dz,cut,y1,S.upC,2);}
        else vquad(y1<=cut?S.low:S.up,c,r,dx,dz,y0,y1,y1<=cut?S.lowC:S.upC,2);}}
    // window sills and lintels, door lintel soffits
    if(t===WIN){const z=zoneNear(c,r),S=ZSTYLE[z];hquad(S.jamb,c,r,c+1,r+1,1,true,S.jambC,1.5,1,false);hquad(S.jamb,c,r,c+1,r+1,2.2,false,S.jambC,1.5,1,false);}
    if(t===DOOR){const z=zoneNear(c,r),S=ZSTYLE[z];hquad(S.jamb,c,r,c+1,r+1,DOOR_H,false,S.jambC,1.5,1,false);}}

  // trim along every interior face: skirting, dado rail, pipe runs, brackets
  const slots=[];
  for(let r=0;r<H;r++)for(let c=0;c<W;c++){const t=grid[ix(c,r)];if(t!==WALL&&t!==WIN&&t!==DOOR)continue;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){if(tAt(c+dx,r+dz)!==FLOOR)continue;const z=zoneOf[ix(c+dx,r+dz)],S=ZSTYLE[z];
      const fx=c+.5+dx*.5,fz=r+.5+dz*.5,F=frameAt(fx,fz,Math.atan2(dx,dz));
      if(t!==DOOR){if(z===3)lbox('stone',F,0,.14,.04,1,.28,.08,'#8f8572',{tu:1.2});else lbox(z===1?'tile':'wood',F,0,.07,.015,1,.14,.03,S.rail||'#3a3630',{tu:1});
        if(S.rail&&t===WALL)lbox('plain',F,0,S.dado,.02,1,.05,.04,S.rail);}
      if(S.pipe){lput('metal',new THREE.CylinderGeometry(.05,.05,1,8),F,0,2.85,.12,S.pipe,{rz:Math.PI/2});if((c+r)%2===0)lbox('metal',F,0,2.85,.06,.03,.14,.12,'#2c2c2a');
        if(z===2)lput('metal',new THREE.CylinderGeometry(.025,.025,1,6),F,0,2.66,.07,'#3a3c3e',{rz:Math.PI/2});}
      if(t===WALL)slots.push({c,r,dx,dz,z,F,fx,fz});}}
  // modules on full-height wall slots, spaced out and kept off anything reserved
  RND=rng32(11);const used=[];
  for(const s of slots){if(RND()>.34)continue;const opts=MODULES[s.z];const [fn,w]=pick(opts);
    if(!freeAt(s.fx,s.fz,w/2)||used.some(([x,z])=>Math.hypot(x-s.fx,z-s.fz)<2.2))continue;used.push([s.fx,s.fz]);fn(s.F,0,CEIL-.3);}
  // pilasters every third slot in the Crypt and Generator Hall, columns in the Intake
  for(const s of slots){if(!(s.z===3||s.z===2||s.z===0)||(s.c*7+s.r*3)%4!==0)continue;if(!freeAt(s.fx,s.fz,.4)||used.some(([x,z])=>Math.hypot(x-s.fx,z-s.fz)<.9))continue;
    const S=ZSTYLE[s.z];
    if(s.z===2){lbox('metal',s.F,0,CEIL/2,.03,.36,CEIL,.06,S.col);lbox('metal',s.F,0,CEIL/2,.13,.06,CEIL,.2,S.col);lbox('metal',s.F,0,CEIL/2,.23,.36,CEIL,.06,S.col);stripes(s.F,0,.36);}
    else{lbox(s.z===3?'stone':'concrete',s.F,0,CEIL/2,.07,.5,CEIL,.14,S.col,{tu:1.5,ao:true,segH:8});lbox(s.z===3?'stone':'concrete',s.F,0,CEIL-.12,.1,.62,.24,.2,S.col,{tu:1.5});}}
  // hazard stripes on the Generator Hall's lower walls either side of its doors
  for(const d of doors)if(d.opens.includes(2)){const v=d.mesh.userData.vert;for(const side of [-1,1])for(const e of [-1,1]){const len=d.cells.length;
    const F=frameAt(d.cx+(v?side*.5:e*(len/2+.35)),d.cz+(v?e*(len/2+.35):side*.5),v?(side>0?Math.PI/2:-Math.PI/2):(side>0?0:Math.PI));lbox('plain',F,0,1.2,.02,.5,2.4,.02,'#1e1c18');stripes(F,0,.5);}}

  // door and window surrounds
  for(const d of doors){const v=d.mesh.userData.vert,len=d.cells.length;for(const side of [-1,1]){const F=frameAt(d.cx+(v?side*.5:0),d.cz+(v?0:side*.5),v?(side>0?Math.PI/2:-Math.PI/2):(side>0?0:Math.PI));
      const z=zoneNear(Math.floor(d.cx+(v?side*1.2:0)),Math.floor(d.cz+(v?0:side*1.2))),S=ZSTYLE[z],m=z===3?'stone':'metal',col=z===3?'#b0a690':'#4a4c4a';
      for(const e of [-1,1])lbox(m,F,e*(len/2+.08),DOOR_H/2+.06,.04,.16,DOOR_H+.12,.08,col,{tu:1.2});lbox(m,F,0,DOOR_H+.08,.04,len+.32,.16,.08,col,{tu:1.2});}
    doorVisual(d);}
  for(const w of windows){for(const side of [1,-1]){const nx=w.inx*side,nz=w.inz*side;const F=frameAt(w.cx+nx*.5,w.cz+nz*.5,Math.atan2(nx,nz));
      const S=side>0?ZSTYLE[w.zone]:null,m=side>0&&w.zone===3?'stone':'concrete',col=side>0?S.jambC:'#9a968c';
      for(const e of [-1,1])lbox(m,F,e*1.06,1.6,.03,.12,1.44,.06,col,{tu:1.2});lbox(m,F,0,2.26,.03,2.24,.12,.06,col,{tu:1.2});lbox(m,F,0,.97,.06,2.3,.06,.14,col,{tu:1.2});}
    // what is left of the glazing: jagged shards at the jambs
    const F=frameAt(w.cx-w.inx*.3,w.cz-w.inz*.3,Math.atan2(w.inx,w.inz));for(const e of [-1,1])for(let k=0;k<3;k++){const g=new THREE.BufferGeometry(),hh=rr(.15,.45),ww=rr(.1,.3);
      g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,hh,0,ww,rr(0,hh*.5),0],3));g.computeVertexNormals();
      lput('glass',g,F,e*.98,rr(1.02,2.0),0,'#9ab0b8',{ry:e>0?Math.PI:0});}}

  // lamps
  for(const L of roomLights)lampFixture(L);
  // props
  RND=rng32(23);for(const p of PROPS)buildProp(p);

  // floors, ceilings and ceiling structure per room
  ROOM_RECTS.forEach(([x0,z0,x1,z1],z)=>{const S=ZSTYLE[z];hquad(S.floor,x0,z0,x1,z1,0,true,S.floorC,2,.33);hquad(S.ceil,x0,z0,x1,z1,CEIL,false,S.ceilC,z===3||z===2?2:2.4,.5);
    const alongZ=S.beams!=='poured'&&(x1-x0)>=(z1-z0),span=alongZ?z1-z0:x1-x0,len=alongZ?x1-x0:z1-z0,n=Math.max(1,Math.round(len/3));
    for(let i=0;i<n;i++){const t=(i+.5)*len/n,cx=alongZ?x0+t:(x0+x1)/2,cz=alongZ?(z0+z1)/2:z0+t,F=frameAt(cx,cz,alongZ?Math.PI/2:0);
      if(S.beams==='poured')box('concrete',span,.258,.305,cx,CEIL-.129,cz,'#a49c8b',{tu:2.2});
      else if(S.beams==='steel'){lbox('metal',F,0,CEIL-.03,0,span,.05,.3,S.col);lbox('metal',F,0,CEIL-.15,0,span,.2,.05,S.col);lbox('metal',F,0,CEIL-.27,0,span,.05,.3,S.col);
        if(i%2===0){const hx=rr(-span/3,span/3);for(let k=0;k<6;k++)lput('metal',new THREE.TorusGeometry(.04,.01,4,8),F,hx,CEIL-.42-k*.07,0,'#3a3a36',{ry:k%2?Math.PI/2:0});}}
      else if(S.beams==='ribs'){lbox('stone',F,0,CEIL-.16,0,span,.32,.36,'#9a907c',{tu:1.5});for(const e of facility.aboveGate(cx,z1)?[1]:[-1,1])lbox('stone',F,e*(span/2-.2),CEIL-.55,0,.4,.5,.38,'#9a907c',{tu:1.5});}
      else if(S.beams==='panels'){for(let k=-1;k<=1;k+=2)lbox('metal',F,k*span/4,CEIL-.04,0,1.2,.06,.4,'#c9ccc6');}}
    // a duct along the Generator Hall
    if(z===2){box('metal',x1-x0-1,.42,.62,(x0+x1)/2,CEIL-.75,z0+2.2,'#8a8e8c',{tu:1});for(let x=x0+1;x<x1-.5;x+=1.5)box('metal',.05,.42,.66,x,CEIL-.75,z0+2.2,'#5c605e');}});
  for(const d of doors){const xs=d.cells.map(c=>c[0]),zs=d.cells.map(c=>c[1]);const x0=Math.min(...xs),x1=Math.max(...xs)+1,z0=Math.min(...zs),z1=Math.max(...zs)+1;
    hquad('slab',x0,z0,x1,z1,.002,true,'#7a766c',2,.5);hquad('metal',x0+(d.mesh.userData.vert?.42:0),z0+(d.mesh.userData.vert?0:.42),x1-(d.mesh.userData.vert?.42:0),z1-(d.mesh.userData.vert?0:.42),.006,true,'#5a5a56',1,1,false);}
  facility.dress();
  // floor clutter: paper, rubble, puddles that catch the lamps
  RND=rng32(31);for(let k=0;k<90;k++){const c=1+Math.floor(RND()*34),r=1+Math.floor(RND()*26);if(!walkable(c,r))continue;const x=c+RND(),z=r+RND(),zn=zoneOf[ix(c,r)];
    if(k%3===0)box('plain',rr(.15,.3),.004,rr(.2,.32),x,.004,z,pick(PAPER),{ry:rr(0,6)});
    else if(k%3===1)put(zn===3?'stone':'concrete',blobGeo(rr(.04,.1),k),x,.02,z,'#8a857a');
    else if(zn!==3)facility.puddle(rr(.5,1.2),rr(.4,.9),x,z,rr(0,6));}

  // the outside: roof slab and coping, the yard and its graveyard, the fence, dead trees, the town beyond
  box('concrete',W,.35,H,W/2,CEIL+.225,H/2,'#4a4844',{tu:3});
  for(const [x0,z0,x1,z1] of [[0,0,W,0],[0,H,W,H],[0,0,0,H],[W,0,W,H]]){const hz=z0===z1;box('concrete',hz?W+.2:.3,.1,hz?.3:H+.2,(x0+x1)/2,CEIL+PARAPET+.05,(z0+z1)/2,'#a8a49a',{tu:2});}
  const yardFoot=[{x0:0,x1:W,z0:0,z1:H,s:.55,r:2.2}];
  const graves=[[-15,-8,11.4,15.6],[40,48,-10,-2],[40,48,24,34],[-12,-4,30,38]];
  RND=rng32(41);
  for(const [x0,x1,z0,z1] of graves){for(let x=x0+.8;x<x1-.4;x+=1.6)for(let z=z0+.8;z<z1-.4;z+=2.0){if(RND()<.18)continue;const h=rr(.6,1.05),w=rr(.45,.65),gx=x+rr(-.2,.2);
      headstone(gx,z,rr(-.15,.15)+(x0<0?Math.PI/2:-Math.PI/2),h,w);yardFoot.push({x0:gx-.2,x1:gx+.2,z0:z-.3,z1:z+.3,s:.3,r:.3});box('dirt',.7,.08,1.5,gx+(x0<0?.9:-.9),.02,z,'#5a4e3e',{ry:Math.PI/2});}
    const L=(x1-x0)+1,Wd=(z1-z0)+1,cx=(x0+x1)/2,cz=(z0+z1)/2;
    for(const [x,z,len,ry] of [[cx,z0-.5,L,0],[cx,z1+.5,L*.55,0],[x0-.5,cz,Wd*.7,Math.PI/2]]){box('stone',len,rr(.6,.85),.35,x,.35,z,'#7f7868',{ry,tu:1.5,ao:true});yardFoot.push(ry?{x0:x-.2,x1:x+.2,z0:z-len/2,z1:z+len/2,s:.4,r:.4}:{x0:x-len/2,x1:x+len/2,z0:z-.2,z1:z+.2,s:.4,r:.4});}
    for(const [x,z] of [[x0-.5,z0-.5],[x1+.5,z1+.5]])pedestal({x,z,ry:0},'fire');}
  // rocks
  for(let i=0;i<60;i++){const a=rr(0,Math.PI*2),d=rr(26,60);const x=18+Math.cos(a)*d,z=14+Math.sin(a)*d,s=rr(.3,1.2);put('stone',blobGeo(s,i),x,s*.15,z,pick(['#6f6a5e','#5f5b50','#7a7466']),{ry:rr(0,6)});yardFoot.push({x0:x-s*.7,x1:x+s*.7,z0:z-s*.7,z1:z+s*.7,s:.35,r:s*.6});}
  // fence posts with sagging wire between them
  const posts=[];for(let i=0;i<40;i++){const a=i/40*Math.PI*2;const x=18+Math.cos(a)*24,z=14+Math.sin(a)*21,tl=rr(-.15,.15);posts.push(V3(x,1.5,z));box('wood',.12,1.6,.12,x,.8,z,'#3a2e22',{rz:tl,tu:1});}
  for(let i=0;i<posts.length;i++){if(RND()<.15)continue;const a=posts[i],b=posts[(i+1)%posts.length];for(const y of [0,-.45]){const pts=sagPoints(V3(a.x,a.y+y,a.z),V3(b.x,b.y+y,b.z),.18,6);for(let k=0;k<pts.length-1;k++)seg('metal',pts[k],pts[k+1],.012,'#3a3632');}}
  // dead trees outside the fence line and clear of the building
  for(let i=0;i<22;i++){const a=rr(0,Math.PI*2),d=rr(13,30);const x=18+Math.cos(a)*d*1.15,z=14+Math.sin(a)*d;if(x>-3&&x<39&&z>-3&&z<31)continue;deadTree(x,z,rr(.9,1.4));yardFoot.push({x0:x-.3,x1:x+.3,z0:z-.3,z1:z+.3,s:.4,r:.6});}
  // the yard's ground carries the building's shadow and every footprint in it
  aoAt=bakeAO(yardFoot,-42,-46,78,74,4);
  {const x0=-42,x1=78,z0=-46,z1=74;const B=BK.dirt,C=new THREE.Color('#7a7262');const step=1;
    for(let x=x0;x<x1;x+=step)for(let z=z0;z<z1;z+=step){if(x>=0&&x<W&&z>=0&&z<H)continue;const q=[[x,z],[x+step,z],[x+step,z+step],[x,z+step]];
      for(const k of [0,2,1,0,3,2]){const [px,pz]=q[k];const s=aoAt(px,pz)*(.85+.15*hash3(Math.floor(px/4),0,Math.floor(pz/4),5));B.vert(px,0,pz,0,1,0,px/3,-pz/3,C,s);}}}
  // the town beyond: farmhouses, a water tower and a steeple as silhouettes, a few windows still lit
  RND=rng32(53);
  for(let k=0;k<26;k++){const a=rr(0,Math.PI*2),r=rr(55,110),cx=18+Math.cos(a)*r,cz=14+Math.sin(a)*r;gableHouse(cx,cz,rr(6,11),rr(5,9),rr(4,7),rr(0,3),RND()<.35?1+Math.floor(RND()*2):0);}
  {const cx=-40,cz=60;for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]])seg('far',V3(cx+sx*2.2,0,cz+sz*2.2),V3(cx+sx*1.5,14,cz+sz*1.5),.3,'#101316');
    put('far',new THREE.CylinderGeometry(3.4,3.4,4,14),cx,16,cz,'#121519');put('far',new THREE.ConeGeometry(3.7,1.8,14),cx,18.9,cz,'#0d0f12');}
  {const cx=90,cz=-40;box('far',6,12,9,cx,6,cz,'#121519');box('far',3.4,10,3.4,cx,17,cz,'#111417');put('far',new THREE.ConeGeometry(2.6,7,4),cx,25.5,cz,'#0d0f12',{ry:Math.PI/4});box('far',.5,.8,.1,cx,15,cz+1.75,'#d89a48');}
  for(let k=0;k<18;k++){const a=(k/18)*Math.PI*2+rr(0,.2),r=rr(115,140),Hh=rr(14,30);const g=new THREE.ConeGeometry(rr(35,60),Hh,9,2),P=g.attributes.position;
    for(let i=0;i<P.count;i++)if(P.getY(i)>-Hh/2+.1)P.setXYZ(i,P.getX(i)*(.8+.4*hash3(P.getX(i),P.getY(i),P.getZ(i),k)),P.getY(i),P.getZ(i));g.computeVertexNormals();
    put('far',g,18+Math.cos(a)*r,Hh/2-1,14+Math.sin(a)*r,pick(['#0e1116','#0c0f13','#10131a']));}

  for(const k of Object.keys(BK)){const m=BK[k].mesh(MAT[k]);if(m)world.add(m);}BK={};
  // the old placeholder surfaces stay only as collision and ray targets
  wallMat.visible=false;
}
buildMap();

/* minimap: the same grid, drawn once; doors, barriers and the player drawn over it each frame */
const MM=(()=>{const S=5,c=document.createElement('canvas');c.width=W*S;c.height=H*S;const g=c.getContext('2d');
  for(let r=0;r<H;r++)for(let k=0;k<W;k++){const t=grid[ix(k,r)];if(t===FLOOR){g.fillStyle=['#5f6a5c','#5d6a70','#6e5c50','#6a6456'][zoneOf[ix(k,r)]]||'#555';g.fillRect(k*S,r*S,S,S);}else if(t===WALL||t===WIN){g.fillStyle='#d8d2c0';g.fillRect(k*S,r*S,S,S);}}
  for(const p of PROPS)for(const [k,r] of p.cells){g.fillStyle='rgba(20,18,14,.55)';g.fillRect(k*S+1,r*S+1,S-2,S-2);}
  return {S,base:c};})();
function drawMinimap(){const el=$('#minimap');if(!el||el.offsetParent===null)return;const g=el.getContext('2d'),S=MM.S;g.clearRect(0,0,el.width,el.height);
  g.save();g.scale(el.width/MM.base.width,el.height/MM.base.height);
  g.drawImage(MM.base,0,0);
  for(let z=0;z<4;z++)if(!zones[z]){const [x0,z0,x1,z1]=ROOM_RECTS[z];g.fillStyle='rgba(8,8,8,.62)';g.fillRect(x0*S,z0*S,(x1-x0)*S,(z1-z0)*S);}
  for(const d of doors)if(!d.open)for(const [c,r] of d.cells){g.fillStyle='#f0a43a';g.fillRect(c*S,r*S,S,S);}
  for(const w of windows){const k=w.boards/RULES.boards;g.fillStyle=k>=1?'#c9a46a':k>0?'#d0702a':'#e0201c';g.beginPath();g.arc(w.cx*S,w.cz*S,S*.75,0,7);g.fill();}
  for(const m of machines){g.fillStyle=m.p.color;g.fillRect(m.g.position.x*S-S*.5,m.g.position.z*S-S*.5,S,S);}
  if(crate.g){g.fillStyle='#9fd0ff';g.fillRect(crate.g.position.x*S-S,crate.g.position.z*S-S*.5,S*2,S);}
  g.translate(P.x*S,P.z*S);g.rotate(-P.yaw);g.fillStyle='#fff';g.beginPath();g.moveTo(0,-S*1.4);g.lineTo(S*.9,S);g.lineTo(-S*.9,S);g.closePath();g.fill();g.restore();}

/* ---------------- mystery box model and wood planks ---------------- */
const _m4=new THREE.Matrix4(),_q4=new THREE.Quaternion(),_s4=new THREE.Vector3(),_p4=new THREE.Vector3();
function bakedMeshes(root){root.updateMatrixWorld(true);const out=[];root.traverse(o=>{if(o.isMesh){const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);out.push({name:o.name,geo:g,mat:o.material});}});return out;}
function toPhong(m){const map=m.map||null;
  return new THREE.MeshPhongMaterial({map,color:map?0xffffff:(m.color||new THREE.Color(0x888888)),shininess:12,side:THREE.DoubleSide});}
function loadBox(){return new Promise(res=>{if(!THREE.GLTFLoader){res(false);return;}
  new THREE.GLTFLoader().load('mysterybox.json',g=>{const parts=bakedMeshes(g.scene);const bb=new THREE.Box3();parts.forEach(p=>{p.geo.computeBoundingBox();bb.union(p.geo.boundingBox);});
    const s=2.0/(bb.max.x-bb.min.x),cx=(bb.min.x+bb.max.x)/2,cz=(bb.min.z+bb.max.z)/2;
    const LID=new Set(['Object_8','Object_9','Object_10','Object_11','Object_12']);const lb=new THREE.Box3();
    parts.forEach(p=>{p.geo.translate(-cx,-bb.min.y,-cz);p.geo.scale(s,s,s);p.geo.computeBoundingBox();if(LID.has(p.name))lb.union(p.geo.boundingBox);});
    const body=new THREE.Group(),lid=new THREE.Group();lid.position.set(0,lb.min.y,lb.min.z);
    for(const p of parts){const n=p.mat.name||'';let mat;
      if(/^Material\.00[12]$/.test(n))mat=new THREE.MeshBasicMaterial({color:0xffd23a});
      else if(/^Glow/.test(n))mat=new THREE.MeshBasicMaterial({color:/Top/.test(n)?0xffc040:0xffe070,transparent:/Top/.test(n),opacity:/Top/.test(n)?.35:1,depthWrite:!/Top/.test(n),blending:/Top/.test(n)?THREE.AdditiveBlending:THREE.NormalBlending});
      else mat=toPhong(p.mat);
      const m=new THREE.Mesh(p.geo,mat);if(LID.has(p.name)){m.position.set(0,-lb.min.y,-lb.min.z);lid.add(m);}else body.add(m);}
    crate.base.visible=false;crate.lid.visible=false;crate.g.add(body,lid);crate.lid=lid;crate.disp.position.y=.7;res(true);
  },undefined,()=>res(false));});}
function loadPlanks(){return new Promise(res=>{if(!THREE.GLTFLoader){res(false);return;}
  new THREE.GLTFLoader().load('woodpack.json',g=>{const geos=[],mats=[];
    for(const name of ['woodPlankS1','woodPlankS2']){let mesh=null;g.scene.traverse(o=>{if(!mesh&&o.isMesh&&o.name.startsWith(name+'_'))mesh=o;});if(!mesh)continue;
      // the plank is 0.4 x 0.1 x 2.0 along its own z, starting at z=0: centre it, turn its length onto x and size it like a window board
      const geo=mesh.geometry.clone();geo.translate(0,0,-1);geo.applyMatrix4(new THREE.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1));geo.scale(1.2,.48,.65);geos.push(geo);
      const m=mesh.material;
      mats.push(new THREE.MeshPhongMaterial({map:m.map||null,normalMap:m.normalMap||null,shininess:6,color:0xcfb8a0}));}
    if(geos.length){let k=0;for(const w of windows)for(const b of w.meshes){b.geometry=geos[k%geos.length];b.material=mats[k%mats.length];k++;}
      // splintered planks lying under each window
      const im=new THREE.InstancedMesh(geos[0],mats[0],windows.length*2);im.frustumCulled=false;let i=0;const e=new THREE.Euler();
      for(const w of windows)for(let j=0;j<2;j++){const d=rand(.7,1.5),a=rand(-.9,.9);_p4.set(w.cx+w.inx*d+w.along.x*a,.03,w.cz+w.inz*d+w.along.z*a);_q4.setFromEuler(e.set(Math.PI/2,rand(0,6.28),0,'YXZ'));_s4.set(rand(.25,.5),1,1);_m4.compose(_p4,_q4,_s4);im.setMatrixAt(i++,_m4);}
      world.add(im);}
    res(true);},undefined,()=>res(false));});}

/* ---------------- object pack (power-up models, clutter) and crows ---------------- */
const PU_MODEL={maxammo:'backpack',insta:'idol',double:'bitcoin',nuke:'bomb',carpenter:'hex_wrench_set',firesale:'crown',bonfire:'pot'};
let objs=null;
function objModel(name,size){if(!objs||!objs[name])return null;const g=objs[name].clone();g.scale.setScalar(size);return g;}
function loadObjects(){return new Promise(res=>{if(!THREE.GLTFLoader){res(false);return;}
  new THREE.GLTFLoader().load('objects.json',g=>{objs={};for(const n of g.scene.children){n.traverse(o=>{if(o.isMesh){const m=o.material;o.material=new THREE.MeshPhongMaterial({map:m.map,shininess:30,emissive:0x2a2a2a,emissiveMap:m.map});}});objs[n.name]=n;}
    const put=(n,x,y,z,sz,ry)=>{const m=objModel(n,sz);if(m){m.position.set(x,y,z);m.rotation.y=ry||0;world.add(m);}};
    put('crown',20.5,.93,12.4,.3,.4);put('bowl',21.25,0,12.75,.28,0);put('pot',4.5,.55,15.55,.32,.6);put('bottle',4.45,.55,16.45,.24,0);put('dynamite',32.55,0,24.55,.36,1.2);put('bowl',33.4,1.65,24.5,.25,0);
    res(true);},undefined,()=>res(false));});}
// crows: perch on barrels, take off (the landing clip played backwards) at gunfire or a zombie close by, come back each round
const CROW_PERCHES=[[1.5,1.11,26.5],[14.5,1.11,13.5],[33.5,1.11,15.5],[16.5,1.11,13.5],[1.5,1.11,1.5],[13.5,1.11,7.5]];
let crows=[],crowClip=null;
function loadCrows(){return new Promise(res=>{if(!THREE.GLTFLoader||!THREE.SkeletonUtils){res(false);return;}
  new THREE.GLTFLoader().load('crow.json',g=>{crowClip=g.animations[0];const tpl=g.scene;
    tpl.traverse(o=>{if(o.isMesh){o.frustumCulled=false;const m=o.material;o.material=new THREE.MeshPhongMaterial({map:m.map||null,color:m.map?0xffffff:0x111111,shininess:20});}});
    for(const [x,y,z] of CROW_PERCHES){const m=THREE.SkeletonUtils.clone(tpl);const h=new THREE.Group();h.add(m);h.scale.setScalar(.085);h.position.set(x,y,z);
      const zc=zoneCenterFor(Math.floor(x),Math.floor(z))||[18,14];h.rotation.y=Math.atan2(zc[0]-x,zc[1]-z)+rand(-.6,.6);world.add(h);
      const mixer=new THREE.AnimationMixer(m);mixer.clipAction(crowClip).play();crows.push({h,mixer,x,y,z,state:'perch',t:5.3+rand(0,3.7),off:rand(0,4),fly:0,home:{x,y,z,ry:h.rotation.y}});}
    res(true);},undefined,()=>res(false));});}
function scareCrows(x,z,r){for(const c of crows)if(c.state==='perch'&&Math.hypot(c.x-x,c.z-z)<r){c.state='takeoff';c.t=4.4;if(AC&&time-lastCaw>.3){lastCaw=time;const d=Math.hypot(c.x-P.x,c.z-P.z);const ang=Math.atan2(c.x-P.x,c.z-P.z)+P.yaw;SND.caw(-Math.sin(ang)*.8,clamp(.6/(1+d*.25),.05,.5));}}}
let lastCaw=-9;
function returnCrows(){for(const c of crows)if(c.state==='gone'){const H=c.home;c.h.position.set(H.x,H.y,H.z);c.h.rotation.y=H.ry;c.h.scale.setScalar(.085);c.h.visible=true;c.state='land';c.t=0;}}
function updateCrows(dt){for(const c of crows){if(c.state==='gone')continue;
    if(c.state==='perch'){c.t=5.3+((time+c.off)%3.7);for(const z of zombies)if(!z.dead&&Math.hypot(z.x-c.x,z.z-c.z)<2.2){scareCrows(c.x,c.z,.1);break;}}
    else if(c.state==='land'){c.t+=dt;if(c.t>=5.3)c.state='perch';}
    else if(c.state==='takeoff'){c.t-=dt*1.5;if(c.t<=.05){c.t=.05;c.fly+=dt;const k=c.fly;c.h.position.y+=dt*2.2;c.h.translateZ(-dt*5);c.h.scale.setScalar(.085*Math.max(.01,1-k/1.6));if(k>1.6){c.h.visible=false;c.state='gone';c.fly=0;}}}
    c.mixer.setTime(c.t);}}

/* ---------------- audio ---------------- */
let AC=null,master=null,muff=null,noiseBuf=null,droneG=null;
function initAudio(){if(AC)return;try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}master=AC.createGain();master.gain.value=.55*OPTIONS.volume*OPTIONS.sfx;muff=AC.createBiquadFilter();muff.type='lowpass';muff.frequency.value=20000;master.connect(muff).connect(AC.destination);
  noiseBuf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  droneG=AC.createGain();droneG.gain.value=.045*OPTIONS.amb;droneG.connect(master);
  {const src=AC.createBufferSource();src.buffer=noiseBuf;src.loop=true;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=420;f.Q.value=.6;const g=AC.createGain();g.gain.value=.035;
   const lfo=AC.createOscillator();lfo.frequency.value=.07;const lg=AC.createGain();lg.gain.value=.025;lfo.connect(lg).connect(g.gain);const lf2=AC.createOscillator();lf2.frequency.value=.11;const l2g=AC.createGain();l2g.gain.value=180;lf2.connect(l2g).connect(f.frequency);
   src.connect(f).connect(g).connect(master);src.start();lfo.start();lf2.start();}[55,58.3,82.4].forEach(f=>{const o=AC.createOscillator();o.type='sine';o.frequency.value=f;o.connect(droneG);o.start();});}
function out(pan,cutoff=0){const p=pan!=null&&AC.createStereoPanner?AC.createStereoPanner():null;
  if(p){p.pan.value=clamp(pan,-1,1);p.connect(master);}const f=cutoff>0?AC.createBiquadFilter():null;
  if(f){f.type='lowpass';f.frequency.value=cutoff;f.Q.value=.7;f.connect(p||master);}
  return {node:f||p||master,close(){if(f)f.disconnect();if(p)p.disconnect();}};}
function noise(dur,freq,q,gain,{type='bandpass',delay=0,pan=null,slide=null,cutoff=0}={}){if(!AC)return;const t=AC.currentTime+delay;const s=AC.createBufferSource();s.buffer=noiseBuf;const f=AC.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(freq,t);if(slide)f.frequency.exponentialRampToValueAtTime(slide,t+dur);f.Q.value=q;
  const g=AC.createGain();g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(cutoff?Math.min(.001,gain*.01):.001,t+dur);const route=out(pan,cutoff);s.connect(f).connect(g).connect(route.node);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();route.close();};s.start(t,rand(0,.5));s.stop(t+dur+.05);}
function tone(freq,dur,type,gain,{slide=null,delay=0,attack=.005,pan=null,cutoff=0}={}){if(!AC)return;const t=AC.currentTime+delay;const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);
  const g=AC.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);const route=out(pan,cutoff);o.connect(g).connect(route.node);o.onended=()=>{o.disconnect();g.disconnect();route.close();};o.start(t);o.stop(t+dur+.05);}
const SND={
  pistol(){noise(.16,1500,.8,.9);tone(140,.1,'sine',.7,{slide:50});},
  rifle(){noise(.22,1100,.7,1);tone(110,.14,'sine',.8,{slide:40});},
  smg(){noise(.12,1800,.9,.75);tone(160,.07,'sine',.5,{slide:60});},
  shotgun(){noise(.4,700,.6,1.2);tone(80,.25,'sine',1,{slide:30});},
  sniper(){noise(.6,900,.5,1.2);tone(70,.4,'sine',1,{slide:28});noise(.9,300,.5,.3,{delay:.08,type:'lowpass'});},
  arc(){tone(1400,.28,'square',.18,{slide:180});tone(700,.2,'sawtooth',.12,{slide:90});},
  click(){tone(1800,.03,'square',.12);},
  reload(){noise(.05,3000,2,.3);noise(.05,2200,2,.3,{delay:.35});},
  hit(){noise(.06,2600,1.5,.35);},
  head(){noise(.12,900,.9,.6);tone(220,.08,'triangle',.25,{slide:90});},
  knife(){noise(.12,4000,.7,.35,{slide:900});},
  hurt(){noise(.25,400,.6,.8,{type:'lowpass'});tone(90,.25,'sawtooth',.25,{slide:50});},
  buy(){tone(1320,.09,'square',.12);tone(1760,.18,'square',.12,{delay:.08});},
  deny(){tone(160,.25,'square',.15);},
  board(pan,pos){const sound=zAudioAt('board',pos,.6);if(!sound)return;pan=sound.pan;noise(.18,900,1.2,sound.level,{pan,cutoff:sound.cutoff});tone(160,.12,'triangle',sound.level*5/12,{slide:70,pan,cutoff:sound.cutoff});},
  repair(){noise(.06,500,1,.6);tone(220,.06,'triangle',.3);},
  power(){tone(40,2.5,'sawtooth',.25,{slide:120,attack:.4});noise(2.2,200,1,.25,{slide:2000});},
  powerup(){[880,1108,1318,1760].forEach((f,i)=>tone(f,.3,'triangle',.18,{delay:i*.07}));},
  boom(){noise(1.2,300,.4,1.4,{type:'lowpass'});tone(60,1,'sine',1,{slide:25});},
  explode(pos){const sound=zAudioAt('blast',pos,.9);if(!sound)return;noise(.5,600,.5,sound.level,{type:'lowpass',pan:sound.pan,cutoff:sound.cutoff});tone(90,.4,'sine',sound.level*2/3,{slide:35,pan:sound.pan,cutoff:sound.cutoff});},
  roundStart(){[110,130.8,164.8].forEach((f,i)=>tone(f,3.6,'sawtooth',.09,{attack:.5,delay:i*.02}));tone(55,4,'sine',.3,{attack:.3});noise(3,300,1,.08,{slide:120});},
  roundEnd(){[220,261.6,329.6,392].forEach((f,i)=>tone(f,2.6,'triangle',.12,{attack:.2,delay:i*.18}));},
  step(){noise(.08,180,1,.18,{type:'lowpass'});},
  zstep(pan,vol,pos){const sound=zAudioAt('step',pos,vol);if(!sound)return;pan=sound.pan;noise(.1,150,1,sound.level,{type:'lowpass',pan,cutoff:sound.cutoff});},
  clang(pan,vol,pos){const sound=zAudioAt('monkey',pos,vol);if(!sound)return;pan=sound.pan;vol=sound.level;tone(rand(1650,1900),.12,'square',vol*.25,{pan,cutoff:sound.cutoff});noise(.14,6500,1.5,vol*.5,{pan,cutoff:sound.cutoff});},
  bounce(pos){const sound=zAudioAt('bounce',pos,.35);if(sound)noise(.06,2600,1.5,sound.level,{pan:sound.pan,cutoff:sound.cutoff});},
  pin(){tone(2400,.05,'square',.1);noise(.08,5000,2,.2);},
  throw(){noise(.22,1400,.8,.25,{slide:300});},
  napalm(pan,vol,pos){const sound=zAudioAt('fire',pos,vol);if(!sound)return;pan=sound.pan;vol=sound.level;noise(1.4,260,.6,vol,{type:'lowpass',pan,slide:900,cutoff:sound.cutoff});noise(.9,1800,1.5,vol*.4,{pan,delay:.1,cutoff:sound.cutoff});tone(70,1.2,'sawtooth',vol*.3,{slide:45,pan,cutoff:sound.cutoff});},
  shriek(pan,vol,pos){const sound=zAudioAt('shriek',pos,vol);if(!sound)return;pan=sound.pan;vol=sound.level;tone(1900,1.0,'sawtooth',vol*.35,{slide:2600,pan,attack:.08,cutoff:sound.cutoff});tone(2450,.9,'square',vol*.18,{slide:1700,pan,delay:.05,cutoff:sound.cutoff});noise(1.0,3200,1.2,vol*.5,{pan,cutoff:sound.cutoff});},
  thief(){tone(196,1.2,'sawtooth',.12,{slide:98});tone(392,.6,'square',.05,{delay:.1,slide:180});noise(.8,1200,1,.1,{slide:300});},
  tick(){tone(880,.09,'square',.12);tone(440,.12,'sine',.18);},
  heart(){tone(58,.14,'sine',.7);tone(52,.14,'sine',.5,{delay:.17});},
  caw(pan,vol){if(!AC)return;[0,.28].forEach((d,i)=>{tone(i?610:680,.22,'sawtooth',vol*.5,{slide:i?420:470,delay:d,pan});noise(.2,1400,2,vol*.5,{delay:d,pan});});noise(.5,500,.7,vol*.4,{delay:.05,pan,type:'lowpass'});},
  drip(pan){tone(rand(1400,2200),.08,'sine',.06,{slide:rand(600,900),pan});},
  bye(){[523,392,330,262].forEach((f,i)=>tone(f,.4,'triangle',.16,{delay:i*.2}));},
  groan(pan,vol,pitch,pos){const sound=zAudioAt('groan',pos,vol);if(!sound||!AC)return;pan=sound.pan;vol=sound.level;const t=AC.currentTime;const o=AC.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(pitch,t);o.frequency.linearRampToValueAtTime(pitch*rand(.7,1.15),t+1.1);
    const lfo=AC.createOscillator();lfo.frequency.value=rand(5,9);const lg=AC.createGain();lg.gain.value=pitch*.06;lfo.connect(lg).connect(o.frequency);
    const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=rand(420,700);f.Q.value=3;const g=AC.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.15);g.gain.exponentialRampToValueAtTime(.0001,t+1.2);
    const route=out(pan,sound.cutoff);o.connect(f).connect(g).connect(route.node);o.onended=()=>{o.disconnect();lfo.disconnect();lg.disconnect();f.disconnect();g.disconnect();route.close();};o.start(t);lfo.start(t);o.stop(t+1.3);lfo.stop(t+1.3);}
};

/* ---------------- zombie model ---------------- */
let zTemplate=null,zMats=[],zRest=null;
const BONES=['CC_Base_Hip','CC_Base_Waist','CC_Base_Spine02','CC_Base_Head','CC_Base_L_Upperarm','CC_Base_R_Upperarm','CC_Base_L_Forearm','CC_Base_R_Forearm','CC_Base_L_Thigh','CC_Base_R_Thigh','CC_Base_L_Calf','CC_Base_R_Calf'];
function findBones(root){const out={};root.traverse(o=>{for(const b of BONES)if(!out[b]&&(o.name===b||o.name.startsWith(b+'_')))out[b]=o;});return out;}
function loadZombie(){return new Promise(res=>{if(!THREE.GLTFLoader){res(false);return;}
  new THREE.GLTFLoader().load('zombie.json',gltf=>{const root=gltf.scene;let sk=null;root.traverse(o=>{if(o.isSkinnedMesh)sk=o;});if(!sk){res(false);return;}
    const src=sk.material;const mk=map=>{const n=src.normalMap;
      return new THREE.MeshPhongMaterial({map,normalMap:n||null,normalScale:new THREE.Vector2(1,1),shininess:8,color:0xd8d0c8});};
    zMats=[mk(src.map)];
    root.updateMatrixWorld(true);const bones=findBones(root);const rest={};const tq=new THREE.Quaternion();
    for(const [k,b] of Object.entries(bones)){const P=new THREE.Quaternion();b.parent.getWorldQuaternion(P);rest[k]={rest:b.quaternion.clone(),P:P.clone(),Pi:P.clone().invert()};}
    zRest=rest;zTemplate=root;
    new THREE.TextureLoader().load('zombie_b.jpg',t=>{t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;zMats.push(mk(t));res(true);},undefined,()=>res(true));
  },undefined,()=>res(false));});}
const AX={x:new THREE.Vector3(1,0,0),y:new THREE.Vector3(0,1,0),z:new THREE.Vector3(0,0,1)};
const _q1=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_q3=new THREE.Quaternion();
function poseBone(z,name,rx,ry,rz){const b=z.bones[name],r=zRest&&zRest[name];if(!b||!r)return;
  _q1.setFromAxisAngle(AX.x,rx||0);_q2.setFromAxisAngle(AX.y,ry||0);_q1.multiply(_q2);_q2.setFromAxisAngle(AX.z,rz||0);_q1.multiply(_q2);
  b.quaternion.copy(r.Pi).multiply(_q1).multiply(r.P).multiply(r.rest);}
const fbSkin=[0x6f7a62,0x7d7a68,0x5e6b5a],fbCloth=[0x2d3340,0x3b2f28,0x4a4a3e];
function buildFallback(){const g=new THREE.Group();const skin=new THREE.MeshLambertMaterial({color:fbSkin[Math.random()*3|0]}),cloth=new THREE.MeshLambertMaterial({color:fbCloth[Math.random()*3|0]});
  const box=(w,h,d,m,x,y,zz)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,zz);g.add(b);return b;};
  box(.5,.68,.28,cloth,0,1.16,0);box(.28,.3,.28,skin,0,1.66,0);box(.13,.13,.62,skin,-.32,1.44,.3);box(.13,.13,.62,skin,.32,1.44,.3);box(.17,.82,.17,cloth,-.13,.41,0);box(.17,.82,.17,cloth,.13,.41,0);
  const eye=new THREE.MeshBasicMaterial({color:0xffa020});box(.06,.035,.02,eye,-.07,1.69,.145);box(.06,.035,.02,eye,.07,1.69,.145);return g;}

/* ---------------- game state ---------------- */
const P={x:7.5,z:19.5,yaw:-Math.PI/2,pitch:0,hp:100,maxHp:100,lastHit:-99,graceT:0,sprintLeft:4,points:500,scoreTotal:500,kills:0,heads:0,perks:new Set(),winds:0,downed:false,reviveT:0,
  weapons:[],cur:0,ads:0,reloadT:0,swapT:0,fireCD:0,knifeT:0,busyT:0,busyFn:null,bob:0,stepT:0,recoil:0,kickPitch:0,sprint:false};
const R={special:null,roundSpecial:null,specialDone:false,sonicAt:0,nextNapalm:6,nextSonic:5,thiefT:0,thiefLoot:[],nextThief:5,round:0,phase:'idle',between:0,toSpawn:0,spawnT:0,spawnDelay:RULES.spawnDelay,health:150,moveSpeed:8,drops:0,scoreToDrop:2500,dropInc:RULES.dropInc,repairPts:0,bag:[]};
const FX={insta:0,double:0,minigun:0,firesale:0,bonfire:0};
const zones=[true,false,false,false];
let zombies=[],powerups=[],projectiles=[],particles=[];
let mode='menu',time=0,announceT=0;
const localClock=new LocalTickClock();localClock.setPaused(true);
function afterGameDelay(seconds,run){return localClock.schedule(seconds,run);}
function updateDelayedActions(){localClock.dispatch();}
// Cosmetic slots cannot consume the gameplay task budget. Saturation retires
// the oldest cosmetic; a points popup cannot evict a pending melee impact.
const transients=Array.from({length:96},()=>({node:null,kind:'',start:0,end:0}));
let nukeUntil=0,denyUntil=0;
function retireTransient(slot){const o=slot.node;if(!o)return;if(o.isObject3D){o.parent?.remove(o);o.geometry?.dispose();o.material?.dispose();}else o.remove();slot.node=null;}
function transient(kind,node,ticks){let slot=transients.find(s=>!s.node);if(!slot){slot=transients.reduce((a,b)=>a.start<=b.start?a:b);retireTransient(slot);}Object.assign(slot,{node,kind,start:localClock.tick,end:localClock.tick+ticks});return node;}
function updateTransients(){
  for(const s of transients){if(!s.node)continue;const k=Math.min(1,(localClock.tick-s.start)/(s.end-s.start));if(k>=1){retireTransient(s);continue;}
    if(s.kind==='ring'){s.node.scale.setScalar(1+k*10);s.node.material.opacity=.7*(1-k);}
    if(s.kind==='blast'){s.node.scale.setScalar(3+k*2);s.node.material.opacity=1-k;}
    if(s.kind==='points'){s.node.style.opacity=1-k;if(!OPTIONS.reduceMotion)s.node.style.transform=`translate(${-40*k}px,${-26*k}px)`;}
    if(s.kind==='arc')s.node.style.opacity=1-k;
  }
  $('#points').classList.toggle('deny',localClock.tick<denyUntil);
  $('#flash').style.opacity=Math.max(0,(nukeUntil-localClock.tick)/96)*.85;
}
function clearTransients(){for(const s of transients)retireTransient(s);nukeUntil=denyUntil=0;$('#points').classList.remove('deny');$('#flash').style.opacity=0;updateTracers(Infinity);}

/* ---------------- input ---------------- */
const keys={};let fireHeld=false,firePressed=false,adsHeld=false,useHeld=false,usePressed=false,sens=store.get('sens',1);
// Browser events capture intent only. Gameplay actions are consumed at the
// next simulation boundary; flooding input cannot grow a pending task stack.
const inputActions=new Uint8Array(32),inputArguments=new Int8Array(32);
let inputHead=0,inputCount=0,lookX=0,lookY=0;
function queueAction(code,arg=0){if(mode!=='play'||inputCount===inputActions.length)return false;const i=(inputHead+inputCount)%inputActions.length;inputActions[i]=code;inputArguments[i]=arg;inputCount++;return true;}
function consumeActions(){
  const gain=sens*(1-P.ads+P.ads*OPTIONS.adsSens);P.yaw-=lookX*gain;P.pitch=clamp(P.pitch-lookY*gain,-1.1,1);lookX=lookY=0;
  const count=inputCount;
  for(let n=0;n<count&&mode==='play';n++){const code=inputActions[inputHead],arg=inputArguments[inputHead];inputHead=(inputHead+1)%inputActions.length;inputCount--;
    if(code===1)startReload();else if(code===2)swapWeapon(arg);else if(code===3)knife();else if(code===4)fragDown();else if(code===5)fragUp();else if(code===6)monkeyDown();else if(code===7)placeClaymore();}
}
$('#sens').value=sens;$('#sens2').value=sens;
{const b0=store.get('bright',1);applyBrightness(b0);$('#bright').value=b0;$('#bright2').value=b0;
 ['#bright','#bright2'].forEach(id=>$(id).addEventListener('input',e=>{const b=+e.target.value;$('#bright').value=b;$('#bright2').value=b;applyBrightness(b);store.set('bright',b);}));}
['#sens','#sens2'].forEach(s=>$(s).addEventListener('input',e=>{sens=+e.target.value;$('#sens').value=sens;$('#sens2').value=sens;store.set('sens',sens);}));
addEventListener('keydown',e=>{if(mode!=='play')return;const code=remapKey(e.code);if(!code)return;keys[code]=true;
  if(['Space','KeyF','KeyQ','Tab'].includes(code))e.preventDefault();if(e.repeat)return;
  if(code==='KeyR')queueAction(1);if(code==='KeyQ'||code==='Digit1'||code==='Digit2')queueAction(2,code==='Digit1'?0:code==='Digit2'?1:-1);
  if(code==='KeyF'){if(!useHeld)usePressed=true;useHeld=true;}if(code==='KeyV')queueAction(3);if(code==='KeyG')queueAction(4);if(code==='KeyT')queueAction(6);if(code==='KeyC')queueAction(7);if(code==='Escape'&&!document.pointerLockElement)pauseGame();
  if(['Space','KeyF','KeyQ','Tab'].includes(code))e.preventDefault();});
addEventListener('keyup',e=>{const code=remapKey(e.code);if(!code)return;keys[code]=false;if(code==='KeyF')useHeld=false;if(code==='KeyG')queueAction(5);});
canvas.addEventListener('mousedown',e=>{if(mode!=='play'||isTouch)return;initAudio();if(!document.pointerLockElement&&canvas.requestPointerLock){try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(err){}}
  if(e.button===0){fireHeld=true;firePressed=true;}if(e.button===2)adsHeld=true;});
addEventListener('mouseup',e=>{if(e.button===0)fireHeld=false;if(e.button===2)adsHeld=false;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousemove',e=>{if(mode!=='play'||isTouch)return;if(document.pointerLockElement===canvas||fireHeld||adsHeld){look(e.movementX,e.movementY,0.0022);}});
addEventListener('wheel',e=>{if(mode==='play')queueAction(2,-1);},{passive:true});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&mode==='play'&&!isTouch&&lockedOnce)pauseGame();if(document.pointerLockElement)lockedOnce=true;});
let lockedOnce=false;
/* gamepad (standard mapping): left stick move, right stick look, RT fire, LT aim, X use, B reload, Y swap, RB knife, LB grenade, D-pad down claymore, L3 sprint, Start pause */
const PAD={fire:false,ads:false,use:false,sprint:false,prev:[],on:false};
addEventListener('gamepadconnected',e=>{PAD.on=true;if(mode==='play')announce('CONTROLLER READY');});
function pollPad(dt){let gp=null;for(const g of readPads())if(g&&g.connected){gp=g;break;}if(!gp)return null;
  const dz=v=>Math.abs(v)<.15?0:(v-Math.sign(v)*.15)/.85,b=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),hit=i=>b(i)&&!PAD.prev[i];
  const lx=dz(gp.axes[0]||0),ly=dz(gp.axes[1]||0),rx=dz(gp.axes[2]||0),ry=dz(gp.axes[3]||0);
  // squared response curve for fine aim near the centre
  const k=dt*sens*(1-P.ads*.45)*(1-P.ads+P.ads*OPTIONS.adsSens);P.yaw-=rx*Math.abs(rx)*3.4*k;P.pitch=clamp(P.pitch-ry*Math.abs(ry)*2.4*k,-1.1,1.0);
  if(b(7)){if(!PAD.fire)firePressed=true;fireHeld=true;PAD.fire=true;}else if(PAD.fire){fireHeld=false;PAD.fire=false;}
  if(b(6)){adsHeld=true;PAD.ads=true;}else if(PAD.ads){adsHeld=false;PAD.ads=false;}
  if(b(2)){if(!PAD.use)usePressed=true;useHeld=true;PAD.use=true;}else if(PAD.use){useHeld=false;PAD.use=false;}
  if(hit(1))startReload();if(hit(3))swapWeapon(-1);if(hit(5)||hit(11))knife();if(hit(4))fragDown();if(!b(4)&&PAD.prev[4])fragUp();if(hit(13))placeClaymore();if(hit(12))monkeyDown();if(hit(10))PAD.sprint=!PAD.sprint;PAD.back=b(8);if(ly>-.5)PAD.sprint=false;
  if(hit(9)){PAD.prev=gp.buttons.map(x=>x.pressed);pauseGame();return null;}
  PAD.prev=gp.buttons.map(x=>x.pressed);return {mx:lx,mz:ly,sprint:PAD.sprint};}
function look(dx,dy,k){if(mode!=='play'||!Number.isFinite(dx)||!Number.isFinite(dy))return;lookX+=dx*k;lookY+=dy*k;}
/* touch */
const touchState={stickId:null,sx:0,sy:0,mx:0,my:0,lookId:null,lx:0,ly:0};
if(isTouch){const stick=$('#stick'),knob=$('#knob');
  stick.addEventListener('pointerdown',e=>{touchState.stickId=e.pointerId;touchState.sx=e.clientX;touchState.sy=e.clientY;stick.setPointerCapture(e.pointerId);});
  stick.addEventListener('pointermove',e=>{if(e.pointerId!==touchState.stickId)return;let dx=e.clientX-touchState.sx,dy=e.clientY-touchState.sy;const l=Math.hypot(dx,dy),mx=50;if(l>mx){dx*=mx/l;dy*=mx/l;}touchState.mx=dx/mx;touchState.my=dy/mx;knob.style.transform=`translate(${dx}px,${dy}px)`;});
  const endStick=e=>{if(e.pointerId!==touchState.stickId)return;touchState.stickId=null;touchState.mx=touchState.my=0;knob.style.transform='';};
  stick.addEventListener('pointerup',endStick);stick.addEventListener('pointercancel',endStick);
  canvas.addEventListener('pointerdown',e=>{if(mode!=='play')return;initAudio();touchState.lookId=e.pointerId;touchState.lx=e.clientX;touchState.ly=e.clientY;});
  canvas.addEventListener('pointermove',e=>{if(e.pointerId!==touchState.lookId)return;look(e.clientX-touchState.lx,e.clientY-touchState.ly,0.005);touchState.lx=e.clientX;touchState.ly=e.clientY;});
  const endLook=e=>{if(e.pointerId===touchState.lookId)touchState.lookId=null;};canvas.addEventListener('pointerup',endLook);canvas.addEventListener('pointercancel',endLook);
  document.querySelectorAll('.tbtns button').forEach(b=>{const t=b.dataset.t;
    b.addEventListener('pointerdown',e=>{e.preventDefault();if(mode!=='play')return;initAudio();if(t==='fire'){fireHeld=true;firePressed=true;}else if(t==='ads')adsHeld=!adsHeld;else if(t==='use'){usePressed=true;useHeld=true;}else if(t==='reload')queueAction(1);else if(t==='swap')queueAction(2,-1);else if(t==='knife')queueAction(3);else if(t==='frag')queueAction(4);else if(t==='mine')queueAction(7);else if(t==='monkey')queueAction(6);});
    b.addEventListener('pointerup',()=>{if(t==='fire')fireHeld=false;if(t==='use')useHeld=false;if(t==='frag')queueAction(5);});b.addEventListener('pointercancel',()=>{if(t==='fire')fireHeld=false;if(t==='use')useHeld=false;});});
  $('#tpause').addEventListener('click',pauseGame);}

/* ---------------- weapons & viewmodel ---------------- */
const vm=new THREE.Group();vmScene.add(vm);const gunHolder=new THREE.Group();vm.add(gunHolder);
const flashSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffc070,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));flashSprite.scale.set(.25,.25,1);vm.add(flashSprite);
const knifeG=new THREE.Group();{const blade=new THREE.Mesh(new THREE.BoxGeometry(.02,.03,.28),new THREE.MeshPhongMaterial({color:0xb8b8b0,shininess:90}));blade.position.z=-.14;knifeG.add(blade);
  const hilt=new THREE.Mesh(new THREE.BoxGeometry(.035,.04,.12),new THREE.MeshPhongMaterial({color:0x2a1d12}));hilt.position.z=.04;knifeG.add(hilt);knifeG.visible=false;vmScene.add(knifeG);}
const gunCache={};
function gunModel(id,upg){const key=id+(upg?'+':'');if(gunCache[key])return gunCache[key];const shared=salvoGunModel(id,upg);if(shared)return gunCache[key]=shared;const d=WEAPONS[id];const g=new THREE.Group();
  const mat=new THREE.MeshPhongMaterial({color:d.body,shininess:50,emissive:upg?0x3a1060:0x000000});const metal=new THREE.MeshPhongMaterial({color:0x1d1d1f,shininess:80,emissive:upg?0x2a0a50:0});
  const L=d.len;const rec=new THREE.Mesh(new THREE.BoxGeometry(.055,.075,L*.55),mat);rec.position.z=-L*.25;g.add(rec);
  const top=new THREE.Mesh(new THREE.BoxGeometry(.05,.022,L*.62),metal);top.position.set(0,.048,-L*.28);g.add(top);
  const sight=new THREE.Mesh(new THREE.BoxGeometry(.012,.018,.012),metal);sight.position.set(0,.066,-L*.55);g.add(sight);
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.014,.014,L*.6,8),metal);bar.rotation.x=Math.PI/2;bar.position.set(0,.02,-L*.75);g.add(bar);
  const grip=new THREE.Mesh(new THREE.BoxGeometry(.05,.13,.06),metal);grip.position.set(0,-.09,-.02);grip.rotation.x=.25;g.add(grip);
  if(L>.4){const stock=new THREE.Mesh(new THREE.BoxGeometry(.055,.09,.22),mat);stock.position.set(0,-.02,.13);g.add(stock);}
  if(d.mag>2){const mag=new THREE.Mesh(new THREE.BoxGeometry(.04,d.mag>50?.08:.14,.06),metal);mag.position.set(0,-.1,-L*.3);g.add(mag);}
  if(id==='arc'){const coil=new THREE.Mesh(new THREE.TorusGeometry(.04,.012,6,12),new THREE.MeshBasicMaterial({color:upg?0xff60ff:0x60ff70}));coil.position.set(0,.02,-L*.6);g.add(coil);}
  if(id==='marksman'){const sc=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.22,8),metal);sc.rotation.x=Math.PI/2;sc.position.set(0,.075,-L*.3);g.add(sc);}
  g.userData.muzzle=-L*1.05;gunCache[key]=g;return g;}
function wStats(w){const d=WEAPONS[w.id];if(!w.upg)return {...d,dmg:d.dmg,name:d.name};
  return {...d,name:d.name+' Mk II',dmg:d.dmg*2,mag:Math.ceil(d.mag*1.5),res:Math.ceil(d.res*1.5),splash:d.splash?d.splash+.6:0};}
function newWeapon(id,upg){const w={id,upg:!!upg,mag:0,res:0};const s=wStats(w);w.mag=s.mag;w.res=s.res;return w;}
function curW(){return P.weapons[P.cur];}
function showGun(){gunHolder.clear();const w=curW();if(w)gunHolder.add(gunModel(w.id,w.upg));if(typeof PM!=='undefined')showPlayerGun();}
function giveWeapon(id,upg){const has=P.weapons.findIndex(w=>w.id===id);if(has>=0){const w=P.weapons[has];if(upg)w.upg=true;const s=wStats(w);w.mag=s.mag;w.res=s.res;P.cur=has;}
  else if(P.weapons.length<(P.perks.has('mule')?3:2)){P.weapons.push(newWeapon(id,upg));P.cur=P.weapons.length-1;}else{P.weapons[P.cur]=newWeapon(id,upg);}
  P.reloadT=0;P.swapT=.4;showGun();updateAmmo();}
function swapWeapon(i){if(P.weapons.length<2||P.busyT>0||FX.minigun>0)return;const n=i<0?(P.cur+1)%P.weapons.length:i;if(n===P.cur)return;P.cur=n;P.reloadT=0;P.swapT=.45;showGun();updateAmmo();}
function startReload(){const w=curW();if(!w||P.busyT>0)return;if(P.reloadT>0){if(!OPTIONS.activeReload||P.reloadTried)return;P.reloadTried=true;const k=1-P.reloadT/P.reloadTotal;if(k>=.55&&k<=.68){P.reloadT=0;finishReload();}else{P.reloadT+=.75;P.reloadNotice='jam';}return;}const s=wStats(w);if(w.mag>=s.mag||w.res<=0)return;P.reloadT=s.reload*(P.perks.has('hands')?.5:1);P.reloadTotal=P.reloadT;P.reloadTried=false;P.reloadNotice='';SND.reload();}
function finishReload(){const w=curW();const s=wStats(w);const need=s.mag-w.mag,take=Math.min(need,w.res);w.mag+=take;w.res-=take;updateAmmo();}
const ray=new THREE.Raycaster(),_v=new THREE.Vector3(),_v2=new THREE.Vector3();
function rayTargets(){const t=[wallMesh];for(const d of doors)if(!d.open)t.push(d.mesh);for(const z of zombies)if(!z.dead){t.push(z.hitBody,z.hitHead);}return t;}
function shoot(){const w=curW();if(!w)return;const s=wStats(w);
  if(w.mag<=0){if(firePressed)SND.click();if(w.res>0)startReload();return;}
  w.mag--;P.fireCD=60/s.rpm/(P.perks.has('fire')?1.33:1);SND[s.snd]();scareCrows(P.x,P.z,14);P.recoil=1;P.kickPitch+=s.kick*(P.ads>.5?.5:1);muzzleLight.intensity=2.2*NEAR_FLASH;flashSprite.material.opacity=1;
  const spread=s.spread*(P.ads>.5?.3:1)*(P.sprint?2:1)*(isTouch?.7:1);camera.updateMatrixWorld();PM.root.updateMatrixWorld(true);PM.muzzle.getWorldPosition(_mz);
  const camAhead=Math.max(0,(P.x-camera.position.x)*_cf().x+(1.5-camera.position.y)*_cf().y+(P.z-camera.position.z)*_cf().z);
  if(s.proj){_v.set(rand(-spread,spread),rand(-spread,spread),-1).normalize().applyQuaternion(camera.quaternion);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:w.upg?0xff60ff:0x60ff70,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));sp.scale.set(.5,.5,1);
    ray.set(camera.position.clone().addScaledVector(_v,camAhead),_v);ray.far=60;const hit=ray.intersectObjects(rayTargets(),false)[0];const tgt=hit?hit.point:camera.position.clone().addScaledVector(_v,60);
    const pos=_mz.clone();const dir=tgt.clone().sub(pos).normalize();sp.position.copy(pos);scene.add(sp);projectiles.push({pos,vel:dir.multiplyScalar(36),life:2,dmg:s.dmg,splash:s.splash,mesh:sp});}
  else{const pellets=s.pellets||1;const targets=rayTargets();
    for(let p=0;p<pellets;p++){_v.set(rand(-spread,spread),rand(-spread,spread),-1).normalize().applyQuaternion(camera.quaternion);ray.set(camera.position.clone().addScaledVector(_v,camAhead),_v);ray.far=s.range;
      const hits=ray.intersectObjects(targets,false);tracer(_mz,hits.length?hits[0].point:ray.ray.origin.clone().addScaledVector(_v,s.range));let pierce=s.pierce||1;const seen=new Set();
      for(const h of hits){const z=h.object.userData.zombie;if(!z){spark(h.point,0xffd080);break;}if(seen.has(z)||z.dead)continue;seen.add(z);
        const head=h.object.userData.head;damageZombie(z,s.dmg*(head?s.head:1),head,'bullet',h.point);if(--pierce<=0)break;}}}
  updateAmmo();if(w.mag===0&&w.res>0)afterGameDelay(.18,()=>{if(curW()===w&&w.mag===0)startReload();});}
const _mz=new THREE.Vector3(),_cfv=new THREE.Vector3();function _cf(){return camera.getWorldDirection(_cfv);}
const tracers=[];const tracerMat=new THREE.LineBasicMaterial({color:0xffe0a0,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false});
function tracer(a,b){const g=new THREE.BufferGeometry().setFromPoints([a.clone(),b.clone()]);const l=new THREE.Line(g,tracerMat.clone());scene.add(l);tracers.push({l,t:.07});}
function updateTracers(dt){for(const t of tracers){t.t-=dt;t.l.material.opacity=Math.max(0,t.t/.07)*.8;}for(let i=tracers.length-1;i>=0;i--)if(tracers[i].t<=0){scene.remove(tracers[i].l);tracers[i].l.geometry.dispose();tracers[i].l.material.dispose();tracers.splice(i,1);}}
function chalkEquipTex(e){return canvasTex(512,256,(g,w,h)=>{g.lineCap='round';g.lineJoin='round';
  for(let k=0;k<4;k++){g.strokeStyle=`rgba(236,234,222,${.28+k*.08})`;g.lineWidth=rand(2,4);g.beginPath();const j=()=>rand(-2,2);
    if(e.id==='frag'){g.ellipse(256+j(),116,40,50,0,0,7);g.moveTo(236+j(),64);g.lineTo(276+j(),64);g.moveTo(256,64);g.lineTo(256+j(),46);g.lineTo(300+j(),54);for(const y of [96,116,136]){g.moveTo(220,y+j());g.lineTo(292,y+j());}}
    else if(e.id==='claymore'){g.moveTo(186,84+j());g.quadraticCurveTo(256,62,326,84+j());g.lineTo(326,140);g.quadraticCurveTo(256,120,186,140+j());g.closePath();g.moveTo(214,138);g.lineTo(202,176+j());g.moveTo(298,138);g.lineTo(310,176+j());}
    else{g.moveTo(120,112+j());g.lineTo(330,98);g.quadraticCurveTo(362,104,372,120+j());g.lineTo(140,124);g.closePath();g.moveTo(332,80);g.lineTo(332+j(),138);g.moveTo(332,110);g.lineTo(410,114+j());}
    g.stroke();}
  g.fillStyle='rgba(236,234,222,.85)';g.font="30px 'Special Elite','Courier New',monospace";g.textAlign='center';g.fillText(`${e.name}  ${e.cost}`,256,212);});}
const equipBuys=EQUIP.map(e=>{const [c,r]=e.cell;const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.85),new THREE.MeshBasicMaterial({map:chalkEquipTex(e),transparent:true,depthWrite:false}));
  m.position.set(c+.5+e.n[0]*.56,1.55,r+.5+e.n[1]*.56);m.rotation.y=Math.atan2(e.n[0],e.n[1]);world.add(m);return {...e,x:c+.5+e.n[0]*1.1,z:r+.5+e.n[1]*1.1};});
function knife(){if(P.knifeT>0||P.busyT>0||mode!=='play')return;P.knifeT=.55;P.reloadT=0;SND.knife();camera.updateMatrixWorld();
  const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw);let best=null,bd=1.8;for(const z of zombies){if(z.dead)continue;const dx=z.x-P.x,dz=z.z-P.z,d=Math.hypot(dx,dz);if(d<bd&&(dx*fx+dz*fz)/d>.55){bd=d;best=z;}}
  if(best){afterGameDelay(.12,()=>{if(!best.dead)damageZombie(best,P.bowie?RULES.bowieDamage:150,false,'melee',new THREE.Vector3(best.x,1.3,best.z));});}}

/* ---------------- third-person survivor ---------------- */
// A survivor built from simple blocks in the kit's chunky style. The aim rig (arms, gun, flashlight) pitches with the camera.
const PM=(()=>{const M=c=>new THREE.MeshPhongMaterial({color:c,shininess:8});
  const jacket=M(0x4b5536),pants=M(0x2c323c),boots=M(0x1d1915),skin=M(0xc69a74),vest=M(0x2a2b25),helmet=M(0x3c4430),strap=M(0x5a4630);
  const box=(w,h,d,m,x,y,z,p)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);p.add(b);return b;};
  const root=new THREE.Group();const body=new THREE.Group();root.add(body);
  const hips=new THREE.Group();hips.position.y=.95;body.add(hips);box(.36,.2,.24,pants,0,0,0,hips);
  const leg=(sx)=>{const th=new THREE.Group();th.position.set(sx*.11,-.04,0);hips.add(th);box(.16,.46,.18,pants,0,-.23,0,th);
    const kn=new THREE.Group();kn.position.y=-.46;th.add(kn);box(.14,.42,.16,pants,0,-.2,0,kn);box(.16,.11,.28,boots,0,-.43,.05,kn);return {th,kn};};
  const L=leg(-1),Rg=leg(1);
  const spine=new THREE.Group();spine.position.y=.08;hips.add(spine);
  box(.42,.56,.25,jacket,0,.3,0,spine);box(.45,.34,.29,vest,0,.33,0,spine);box(.08,.5,.3,strap,.12,.32,0,spine).rotation.z=.5;
  const head=new THREE.Group();head.position.y=.62;spine.add(head);box(.22,.25,.24,skin,0,.12,.01,head);box(.27,.13,.3,helmet,0,.27,0,head);box(.29,.03,.33,helmet,0,.21,.02,head);
  const aim=new THREE.Group();aim.position.y=.5;spine.add(aim);
  const arm=(sx,rx,ry)=>{const up=new THREE.Group();up.rotation.order='YXZ';up.position.set(sx*.26,0,0);aim.add(up);box(.13,.32,.13,jacket,0,-.16,0,up);
    const el=new THREE.Group();el.position.y=-.32;up.add(el);box(.11,.3,.11,jacket,0,-.15,0,el);box(.1,.1,.1,skin,0,-.33,0,el);up.rotation.x=rx;up.rotation.y=ry;return {up,el};};
  const armR=arm(1,-1.25,.12),armL=arm(-1,-1.3,.62);armR.el.rotation.x=-.35;armL.el.rotation.x=-.25;
  const gun=new THREE.Group();gun.position.set(.12,-.08,.5);gun.rotation.y=Math.PI;aim.add(gun);
  const blade=box(.02,.03,.3,M(0xb8b8b0),0,-.36,.12,armR.el);blade.visible=false;
  const muzzle=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffc070,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));muzzle.scale.set(.45,.45,1);aim.add(muzzle);
  root.visible=false;scene.add(root);
  return {root,body,hips,spine,head,aim,L,R:Rg,armR,armL,gun,blade,muzzle};})();
// the flashlight and muzzle light ride on the gun instead of the camera
camera.remove(flashlight);camera.remove(flashlight.target);PM.aim.add(flashlight);PM.aim.add(flashlight.target);flashlight.position.set(.12,0,.6);flashlight.target.position.set(.12,0,6);
camera.remove(muzzleLight);PM.aim.add(muzzleLight);
// hand targets ride on the gun (gun-local: barrel toward -z): right wrist just behind and below the pistol grip, left under the barrel
PM.gripR=new THREE.Object3D();PM.gripL=new THREE.Object3D();PM.gun.add(PM.gripR,PM.gripL);PM.gripR.position.set(0,-.13,.04);PM.gripL.position.set(0,-.06,-.2);
function showPlayerGun(){PM.gun.clear();PM.gun.add(PM.gripR,PM.gripL);const w=curW();if(!w)return;const g=gunModel(w.id,w.upg).clone();g.traverse(o=>{if(o.userData.hand)o.visible=false;});PM.gun.add(g);PM.gripL.position.z=-Math.max(.12,WEAPONS[w.id].len*.62);PM.muzzle.position.set(PM.gun.position.x,-.06,.5-(g.userData.muzzle||-.4));muzzleLight.position.copy(PM.muzzle.position);}
const _f=new THREE.Vector3(),_r=new THREE.Vector3(),_cp=new THREE.Vector3();
// the camera stays inside the building: only indoor floor (rooms and opened doorways) counts as open, so it can never swing out through a window
const CR=.24;function camCellOpen(x,z){const c=Math.floor(x),r=Math.floor(z);return c>=0&&r>=0&&c<W&&r<H&&grid[ix(c,r)]===FLOOR;}
function camBlocked(x,y,z){return !camCellOpen(x-CR,z-CR)||!camCellOpen(x+CR,z-CR)||!camCellOpen(x-CR,z+CR)||!camCellOpen(x+CR,z+CR);}
// the downed view drifts toward a goal in degrees; when a step stops closing on it, pitch and yaw pick a new goal in
// [-maxDrift, 1-maxDrift); velocity += frametime(ms)/|d| x accel x d x 0.001 (per frame, as the engine does)
function lastStandSway(dt){if(OPTIONS.reduceMotion){P.sway=[0,0,0];return;}const S=P.sway||(P.sway=[0,0,0]),V=P.swayV||(P.swayV=[0,0,0]),G=P.swayG||(P.swayG=[0,0,0]);
  if(!P.downed){S.fill(0);V.fill(0);G.fill(0);return;}const n180=d=>{const k=d*.0027777778;return (k-Math.floor(k+.5))*360;};
  let dNow=0,dNext=0;for(let i=0;i<3;i++){let d=n180(S[i]-G[i]);dNow+=d*d;S[i]+=V[i];d=n180(S[i]-G[i]);dNext+=d*d;}
  if(dNext>=dNow){G[0]=Math.random()-RULES.swayMaxDrift;G[1]=Math.random()-RULES.swayMaxDrift;}
  for(let i=0;i<3;i++){const d=n180(G[i]-S[i]),l=Math.abs(d);if(l>.001)V[i]+=dt*1000/l*RULES.swayAccel*d*.001;}}
function updateCamera(dt){if(OPTIONS.perspective==='first'){camera.position.set(P.x,P.downed?.82:1.64,P.z);lastStandSway(dt);camera.rotation.set(P.pitch+P.kickPitch+(P.sway?.[0]||0)*Math.PI/180,P.yaw+(P.sway?.[1]||0)*Math.PI/180,0);return;}const cp=Math.cos(P.pitch+P.kickPitch);_f.set(-Math.sin(P.yaw)*cp,Math.sin(P.pitch+P.kickPitch),-Math.cos(P.yaw)*cp);_r.set(Math.cos(P.yaw),0,-Math.sin(P.yaw));
  const dist=lerp(3.0,1.5,P.ads),sh=lerp(.78,.55,P.ads),py=P.downed?.9:1.85;
  let shx=sh;while(shx>0&&camBlocked(P.x+_r.x*shx,py,P.z+_r.z*shx))shx-=.1;shx=Math.max(0,shx);const px=P.x+_r.x*shx,pz=P.z+_r.z*shx;let t=1;
  // pull the camera in front of any wall between the shoulder and its resting spot
  for(let k=1;k<=24;k++){const u=k/24;const x=px-_f.x*dist*u,y=py-_f.y*dist*u,z=pz-_f.z*dist*u;if(camBlocked(x,y,z)||y>3.0||y<.15){t=Math.max(0,(k-1)/24-.04);break;}}
  P.camT=Math.min(t,lerp(P.camT??t,t,1-Math.pow(.001,dt)));
  camera.position.set(px-_f.x*dist*P.camT,py-_f.y*dist*P.camT,pz-_f.z*dist*P.camT);lastStandSway(dt);const SD=Math.PI/180;camera.rotation.set(P.pitch+P.kickPitch+P.sway[0]*SD,P.yaw+P.sway[1]*SD,P.sway[2]*SD);}
function updatePlayerModel(dt,moving,sp){const m=PM;m.root.visible=true;m.root.position.set(P.x,0,P.z);m.root.rotation.y=P.yaw+Math.PI;
  const ph=P.bob,amp=moving?(P.sprint?.85:.55):0;const s=Math.sin(ph),c=Math.cos(ph);
  m.L.th.rotation.x=-s*amp;m.R.th.rotation.x=s*amp;m.L.kn.rotation.x=moving?Math.max(0,-c)*amp*1.2:0;m.R.kn.rotation.x=moving?Math.max(0,c)*amp*1.2:0;
  m.hips.position.y=.95+(moving?Math.abs(s)*.035:0);
  let aimX=-(P.pitch+P.kickPitch),lean=P.sprint?.28:0,aimY=0;
  if(P.sprint)aimX=.75;if(P.reloadT>0){const k=1-P.reloadT/P.reloadTotal;aimX+=Math.sin(k*Math.PI)*.6;}if(P.swapT>0)aimX+=P.swapT*1.6;if(P.busyT>0)aimX=1.1;
  if(P.knifeT>0){const k=1-P.knifeT/.55;aimY=Math.sin(k*Math.PI)*-.9;}
  m.spine.rotation.x=lean+Math.max(-.25,Math.min(.25,-P.pitch*.25));m.aim.rotation.x=m.witch?aimX:aimX-m.spine.rotation.x;m.aim.rotation.y=aimY;m.head.rotation.x=-P.pitch*.5-m.spine.rotation.x*.5;
  m.gun.position.z=.5-P.recoil*.06;m.gun.visible=P.busyT<=0;m.blade.visible=P.knifeT>0;
  m.muzzle.material.opacity=flashSprite.material.opacity;
  m.body.rotation.x=P.downed?-1.35:0;m.body.position.y=P.downed?.25:0;
  if(m.witch){const wz=m.witch;wz.rotation.x=P.downed?-1.35:0;wz.position.y=P.downed?.22:(moving?Math.abs(s)*.03:0);
    const pitch=P.pitch+P.kickPitch,sprint=P.sprint;let armDown=.12;if(sprint)armDown=.9;if(P.reloadT>0){const k=1-P.reloadT/P.reloadTotal;armDown+=Math.sin(k*Math.PI)*.6;}if(P.swapT>0)armDown+=P.swapT*1.6;if(P.busyT>0)armDown=1.2;
    const sw=P.knifeT>0?Math.sin((1-P.knifeT/.55)*Math.PI)*.9:0;
    const rxS=(sprint?.25:0)-clamp(pitch,-.6,.6)*.25,rxC=-clamp(pitch,-.6,.6)*.2;
    if(WANIM&&!P.downed){wz.position.y=witchLocomotion(dt,sp,rxS,rxC,pitch);}
    else{witchPose('Hip_L',-s*amp,0,0);witchPose('Hip_R',s*amp,0,0);witchPose('Knee_L',moving?Math.max(0,-c)*amp*1.2:0,0,0);witchPose('Knee_R',moving?Math.max(0,c)*amp*1.2:0,0,0);
      for(const b of ['Root_M','Ankle_L','Ankle_R','Toes_L','Toes_R'])witchPoseQ(b,_qI);witchPose('Spine1_M',rxS,0,0);witchPose('Chest_M',rxC,0,0);witchPose('Head_M',-pitch*.3,0,0);}
    // arms: two-bone IK onto grip points carried by the gun, from where the shoulders are after the torso has moved
    m.root.updateMatrixWorld(true);witchArm('R');witchArm('L');}}
const _wa=new THREE.Vector3(),_wb=new THREE.Vector3(),_wq=new THREE.Quaternion(),_wq2=new THREE.Quaternion();
const _wp=new THREE.Vector3();
// two-bone IK (law of cosines): shoulder angle a with cos a = (L1² + d² - L2²) / (2·L1·d), elbow bent down and out toward a pole, wrist on the grip
const _ws=new THREE.Vector3(),_wt=new THREE.Vector3(),_wr=new THREE.Quaternion(),_wd=new THREE.Quaternion();
// all in the witch model's frame: S the shoulder now, T the grip, L1/L2 upper arm and forearm
function witchArm(side){const A=PM.warm,root=PM.wroot,sb=PM.wbones['Shoulder_'+side][0],L1=A['L1'+side],L2=A['L2'+side];
  sb.node.getWorldPosition(_ws);root.worldToLocal(_ws);PM['grip'+side].getWorldPosition(_wt);root.worldToLocal(_wt);
  _wa.copy(_wt).sub(_ws);const d=clamp(_wa.length(),Math.abs(L1-L2)+1e-3,(L1+L2)*.999);_wa.normalize();const ca=clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1),sa=Math.sqrt(1-ca*ca);
  _wp.set(0,-1,0).addScaledVector(A['out'+side],.55);_wp.addScaledVector(_wa,-_wp.dot(_wa)).normalize();
  _wb.copy(_wa).multiplyScalar(ca).addScaledVector(_wp,sa);
  // the torso's current rotation relative to rest (the shoulder's parent), so the arm's world direction comes out right
  root.getWorldQuaternion(_wr).invert();sb.node.parent.getWorldQuaternion(_wd);_wd.premultiply(_wr).multiply(sb.Pi);
  _wq.setFromUnitVectors(A['up'+side],_wb);_wq2.copy(_wd).invert().multiply(_wq);witchPoseQ('Shoulder_'+side,_wq2);
  const fd=_wa.clone().multiplyScalar(d).sub(_wb.clone().multiplyScalar(L1)).normalize();
  _wq2.copy(_wq).invert();fd.applyQuaternion(_wq2);_wq2.setFromUnitVectors(A['fo'+side],fd);witchPoseQ('Elbow_'+side,_wq2);}
function witchPoseQ(name,q){const list=PM.wbones[name];if(!list)return;for(const b of list)b.node.quaternion.copy(b.Pi).multiply(q).multiply(b.P).multiply(b.rest);}
// pose every copy of a witch bone (the rig carries duplicate chains) by a rotation in the model's rest frame
function witchPose(name,rx,ry,rz){const list=PM.wbones[name];if(!list)return;_q1.setFromAxisAngle(AX.x,rx);_q2.setFromAxisAngle(AX.y,ry);_q1.multiply(_q2);_q2.setFromAxisAngle(AX.z,rz);_q1.multiply(_q2);
  for(const b of list)b.node.quaternion.copy(b.Pi).multiply(_q1).multiply(b.P).multiply(b.rest);}
// World at War perk machines: stand on the floor against the wall, back face flush with it, lit from inside once the power is on
const MACHINE_MODEL={tonic:'m_jug.json',fire:'m_dtap.json',wind:'m_qr.json'},MACHINE_YAW={wind:-Math.PI/2};
function loadMachines(){if(!THREE.GLTFLoader)return Promise.resolve();return Promise.all(machines.filter(m=>MACHINE_MODEL[m.id]).map(m=>new Promise(res=>{
  new THREE.GLTFLoader().load(MACHINE_MODEL[m.id],g=>{const o=g.scene;const mats=[];
    o.traverse(q=>{if(!q.isMesh)return;const sm=q.material;const mt=new THREE.MeshPhongMaterial({map:sm.map,color:0xffffff,shininess:45,specular:0x444444,emissive:0xffffff,emissiveMap:sm.map,emissiveIntensity:.04,side:THREE.DoubleSide});q.material=mt;mats.push(mt);});
    const wrap=new THREE.Group();wrap.add(o);o.rotation.y=MACHINE_YAW[m.id]||0;let bb=new THREE.Box3().setFromObject(wrap);const sz=bb.getSize(new THREE.Vector3());const k=Math.min(2.25/sz.y,1.4/sz.x);o.scale.multiplyScalar(k);
    bb=new THREE.Box3().setFromObject(wrap);const c=bb.getCenter(new THREE.Vector3());o.position.x-=c.x;o.position.y-=bb.min.y;o.position.z-=bb.min.z+.48;
    m.g.add(wrap);m.body.visible=false;m.panel.visible=false;m.mats=mats;m.glow.position.y=2.45;res();},undefined,()=>res());})));}
// Mixamo locomotion (Basic Shooter Pack) retargeted offline onto the witch's hips and legs: idle, walk, run, backpedal and strafes,
// blended by the move direction and cycled at the player's ground speed. The torso cancels the hips' sway so the aim rig stays put.
let WANIM=null;const _qI=new THREE.Quaternion(),_qa=new THREE.Quaternion(),_qb=new THREE.Quaternion(),_qc=new THREE.Quaternion();
const WA_LEGS=['Root_M','Hip_L','Knee_L','Ankle_L','Toes_L','Hip_R','Knee_R','Ankle_R','Toes_R'],WA_ACC={};for(const b of WA_LEGS)WA_ACC[b]=[0,0,0,0];
function loadWitchAnim(){return fetch('witchanim.json').then(r=>r.json()).then(j=>{WANIM=j;}).catch(()=>{});}
function clipQ(c,b,ph,out){const t=c.tracks[b];if(!t)return out.set(0,0,0,1);const f=((ph%1)+1)%1*c.n,i=Math.floor(f)%c.n,j=(i+1)%c.n,u=f-Math.floor(f);
  _qa.fromArray(t,i*4);_qb.fromArray(t,j*4);return out.copy(_qa).slerp(_qb,u);}
function clipY(c,ph){const f=((ph%1)+1)%1*c.n,i=Math.floor(f)%c.n,j=(i+1)%c.n,u=f-Math.floor(f);return lerp(c.hy[i],c.hy[j],u);}
function witchLocomotion(dt,sp,rxS,rxC,pitch){const A=WANIM.clips,st=P.wa||(P.wa={ph:0,idle:0,f:0,sd:0,mv:0,run:0,hit:-1});
  const k=1-Math.pow(.0005,dt);const mvx=P.mvx||0,mvz=P.mvz||0;st.f=lerp(st.f,-mvz,k);st.sd=lerp(st.sd,mvx,k);st.mv=lerp(st.mv,sp>0&&Math.hypot(mvx,mvz)>0?1:0,k);st.run=lerp(st.run,clamp((sp-2.2)/1.8,0,1),k);
  const wF=Math.max(0,st.f),wB=Math.max(0,-st.f),wR=Math.max(0,st.sd),wL=Math.max(0,-st.sd),tot=wF+wB+wR+wL||1;
  const W=[[A.idle,1-st.mv,st.idle],[A.walk,st.mv*wF/tot*(1-st.run),st.ph],[A.run,st.mv*wF/tot*st.run,st.ph],[A.back,st.mv*wB/tot*(1-st.run),st.ph],[A.backRun,st.mv*wB/tot*st.run,st.ph],[A.left,st.mv*wL/tot,st.ph],[A.right,st.mv*wR/tot,st.ph]];
  // one locomotion cycle covers clip.dist hip heights of ground: advance the shared phase at the player's speed
  // each clip plays near its own recorded pace: rate = (1/duration) x (ground speed / the clip's own speed), held to 0.7-1.2x,
  // so the legs never cycle frantically; at full speed the feet slide a little instead
  let rate=0,rw=0;for(let i=1;i<W.length;i++){const [c,w]=W[i];if(w>0){const v=c.dist*PM.hipM/c.dur;rate+=w*clamp(sp/Math.max(.1,v),.7,1.2)/c.dur;rw+=w;}}
  st.ph+=dt*(rw>0?rate/rw:0);st.idle+=dt/A.idle.dur;
  for(const b of WA_LEGS){const a=WA_ACC[b];a[0]=a[1]=a[2]=a[3]=0;let first=null;
    for(const [c,w,ph] of W){if(w<.001)continue;clipQ(c,b,ph,_qc);if(!first)first=_qc.clone();else if(first.dot(_qc)<0){_qc.x*=-1;_qc.y*=-1;_qc.z*=-1;_qc.w*=-1;}a[0]+=_qc.x*w;a[1]+=_qc.y*w;a[2]+=_qc.z*w;a[3]+=_qc.w*w;}
    _qc.set(a[0],a[1],a[2],a[3]).normalize();if(b==='Root_M')_qb.copy(_qc);witchPoseQ(b,_qc);}
  let hy=0;for(const [c,w,ph] of W)if(w>.001)hy+=clipY(c,ph)*w;
  // torso: undo the hips' rotation, then lean with the aim; a hit reaction plays on top for a moment
  _qa.copy(_qb).invert();_q1.setFromAxisAngle(AX.x,rxS);_qa.multiply(_q1);
  let hw=0;if(st.hit>=0){st.hit+=dt;const d=A.hit.dur;if(st.hit>d)st.hit=-1;else hw=Math.sin(Math.PI*Math.min(1,st.hit/d))*.8;}
  if(hw>0){clipQ(A.hit,'Spine1_M',st.hit/A.hit.dur,_qc);_qa.multiply(_qI.clone().slerp(_qc,hw));}
  witchPoseQ('Spine1_M',_qa);_q1.setFromAxisAngle(AX.x,rxC);if(hw>0){clipQ(A.hit,'Chest_M',st.hit/A.hit.dur,_qc);_q1.multiply(_qI.clone().slerp(_qc,hw));}witchPoseQ('Chest_M',_q1);
  _q1.setFromAxisAngle(AX.x,-pitch*.3);if(hw>0){clipQ(A.hit,'Head_M',st.hit/A.hit.dur,_qc);_q1.multiply(_qI.clone().slerp(_qc,hw));}witchPoseQ('Head_M',_q1);
  return hy*PM.hipM;}
function loadWitch(){return new Promise(res=>{if(!THREE.GLTFLoader){res(false);return;}
  new THREE.GLTFLoader().load('witch.json',g=>{const root=g.scene;root.updateMatrixWorld(true);const wb={};const want=['Root_M','Hip_L','Hip_R','Knee_L','Knee_R','Ankle_L','Ankle_R','Toes_L','Toes_R','Spine1_M','Chest_M','Head_M','Shoulder_R','Elbow_R','Shoulder_L','Elbow_L'];
    root.traverse(o=>{const base=o.name.replace(/_\d+$/,'');if(!want.includes(base))return;let a=o.parent,dup=false;while(a){if(a.name.replace(/_\d+$/,'')===base){dup=true;break;}a=a.parent;}if(dup)return;
      const P=new THREE.Quaternion();o.parent.getWorldQuaternion(P);(wb[base]=wb[base]||[]).push({node:o,rest:o.quaternion.clone(),P:P.clone(),Pi:P.clone().invert()});});
    root.traverse(o=>{if(o.isMesh){o.frustumCulled=false;if(o.material.name==='hidden'){o.visible=false;return;}o.material=new THREE.MeshPhongMaterial({vertexColors:o.material.vertexColors,color:0xffffff,shininess:10});}});
    const bb=new THREE.Box3();root.traverse(o=>{if(o.isBone)bb.expandByPoint(o.getWorldPosition(new THREE.Vector3()));});const k=1.72/(bb.max.y-bb.min.y);
    const wp=n=>{const o=root.getObjectByName(n);return o?o.getWorldPosition(new THREE.Vector3()):new THREE.Vector3();};
    const SR=wp('Shoulder_R'),ER=wp('Elbow_R'),WR=wp('Wrist_R'),SL=wp('Shoulder_L'),EL=wp('Elbow_L'),WL=wp('Wrist_L');
    PM.warm={SR,SL,upR:ER.clone().sub(SR).normalize(),foR:WR.clone().sub(ER).normalize(),upL:EL.clone().sub(SL).normalize(),foL:WL.clone().sub(EL).normalize(),
      L1R:ER.distanceTo(SR),L1L:EL.distanceTo(SL),L2R:WR.distanceTo(ER),L2L:WL.distanceTo(EL),outR:new THREE.Vector3(Math.sign(SR.x)||1,0,0),outL:new THREE.Vector3(Math.sign(SL.x)||-1,0,0),pivot:new THREE.Vector3(0,SR.y,0),
      gripR:new THREE.Vector3(-.1/k,SR.y-.04/k,.42/k),gripL:new THREE.Vector3(-.06/k,SR.y-.0/k,.58/k)};
    PM.hipM=(wp('Root_M').y-bb.min.y)*k;PM.wroot=root;const holder=new THREE.Group();holder.scale.setScalar(k);holder.add(root);PM.root.add(holder);PM.witch=holder;PM.wbones=wb;PM.body.visible=false;
    // the gun, flashlight and muzzle flash keep their aim rig, now hung at the witch's shoulders
    PM.root.add(PM.aim);PM.aim.position.set(0,1.32,0);PM.armR.up.visible=false;PM.armL.up.visible=false;PM.gun.position.x=-.12;flashlight.position.x=-.12;flashlight.target.position.x=-.12;PM.aim.add(PM.blade);PM.blade.position.set(-.12,-.1,.5);
    res(true);
  },undefined,()=>res(false));});}

/* ---------------- zombies ---------------- */
function activeWindows(){return windows.filter(w=>zones[w.zone]);}
function spawnZombie(){const list=activeWindows();if(!list.length)return false;let tot=0;const wts=list.map(w=>{const d=Math.hypot(w.cx-P.x,w.cz-P.z);const v=1/(1+d/8);tot+=v;return v;});
  let pick=Math.random()*tot,win=list[0];for(let i=0;i<list.length;i++){pick-=wts[i];if(pick<=0){win=list[i];break;}}
  const g=new THREE.Group();const z={g,win,dead:false,deathT:0,hp:R.health,state:'approach',tearT:0,climbT:0,atk:null,phase:rand(0,6),groanT:rand(.5,4),y:0,face:0,bones:{},model:null,headGone:false};
  const lat=rand(-3,3),out=rand(4,6.5);z.x=win.cx-win.inx*out+win.along.x*lat;z.z=win.cz-win.inz*out+win.along.z*lat;
  if(Math.random()<RULES.riseChance){z.state='rise';z.riseT=0;z.y=-RULES.riseDepth;}
  z.wait={x:win.outside.x-win.inx*1.3+win.along.x*rand(-1.1,1.1),z:win.outside.z-win.inz*1.3+win.along.z*rand(-1.1,1.1)};
  // RandomIntRange(speed, speed+35): upper bound exclusive
  const roll=R.moveSpeed+Math.floor(Math.random()*35);z.cls=roll<=35?0:roll<=70?1:2;z.speed=[.85,2.4,4.0][z.cls]*rand(.9,1.1);
  if(zTemplate){const m=THREE.SkeletonUtils.clone(zTemplate);m.traverse(o=>{if(o.isSkinnedMesh){o.material=zMats[Math.random()*zMats.length|0];o.frustumCulled=false;}});z.model=m;z.bones=findBones(m);g.add(m);}
  else{z.model=buildFallback();g.add(z.model);}
  const hb=new THREE.MeshBasicMaterial({visible:false});z.hitBody=new THREE.Mesh(new THREE.BoxGeometry(.5,1.35,.42),hb);z.hitBody.position.y=.78;z.hitHead=new THREE.Mesh(new THREE.BoxGeometry(.3,.32,.32),hb);z.hitHead.position.y=1.64;
  z.hitBody.userData.zombie=z;z.hitHead.userData.zombie=z;z.hitHead.userData.head=true;g.add(z.hitBody,z.hitHead);
  g.position.set(z.x,0,z.z);z.face=Math.atan2(win.inx,win.inz);scene.add(g);zombies.push(z);return true;}
function aliveCount(){let n=0;for(const z of zombies)if(!z.dead)n++;return n;}
function damageZombie(z,dmg,head,kind,point){if(z.dead)return;if(FX.insta>0&&!z.thief)dmg=z.hp+1;z.hp-=dmg;if(z.thief)thiefHurt(z,dmg);
  if(point){blood(point,head?14:6);}showHit(z.hp<=0);
  if(z.hp<=0)killZombie(z,kind,head,point);else{addPoints(10);head?SND.head():SND.hit();z.flinch=.25;if(kind==='splash'&&!z.crawler&&!z.thief&&!z.special&&Math.random()<.45)makeCrawler(z);}}
function makeCrawler(z){z.crawler=true;z.speed=.75;z.hitBody.position.set(0,.28,.35);z.hitBody.scale.set(1,.32,2.4);blood(new THREE.Vector3(z.x,.5,z.z),18);}
// the window's 3 attack spots sit side by side just outside it, 0.62 m apart along the wall
function spotPos(w,i){const o=(i-1)*.62;return {x:w.outside.x+w.along.x*o,z:w.outside.z+w.along.z*o};}
function freeSpot(z){if(z.win&&z.spot!=null&&z.win.spots[z.spot]===z)z.win.spots[z.spot]=null;z.spot=null;}
function killZombie(z,kind,head,point){z.dead=true;z.deathT=0;z.atk=null;freeSpot(z);
  if(kind==='trap'||kind==='napalm')P.kills++;
  if(kind!=='nuke'&&kind!=='trap'&&kind!=='napalm'&&kind!=='self'){addPoints(kind==='melee'?130:head?100:50);P.kills++;if(head)P.heads++;}
  if(head){z.headGone=true;if(z.bones['CC_Base_Head'])z.bones['CC_Base_Head'].scale.setScalar(.001);blood(new THREE.Vector3(z.x,1.65,z.z),26);SND.head();}
  z.fallDir=Math.random()<.5?-1:1;
  if(z.thief){thiefDie(z);return;}
  if(z.special)specialDied(z);
  if(kind!=='nuke'&&kind!=='trap'&&kind!=='napalm'&&kind!=='self'&&R.drops<RULES.dropMax&&walkXZ(z.x,z.z)){let drop=false;if(P.scoreTotal>R.scoreToDrop){R.dropInc*=RULES.dropGrow;R.scoreToDrop=P.scoreTotal+R.dropInc;drop=true;}else if(Math.random()<.02)drop=true;if(drop)spawnPowerup(z.x,z.z);}}
const flow=new Int32Array(W*H),fq=new Int32Array(W*H);let flowT=0;
function computeFlow(){flow.fill(1e9);const c=Math.floor(P.x),r=Math.floor(P.z);if(!walkable(c,r))return;let h=0,t=0;flow[ix(c,r)]=0;fq[t++]=ix(c,r);
  while(h<t){const i=fq[h++],cc=i%W,rr=(i/W)|0,d=flow[i]+1;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nc=cc+dx,nr=rr+dz;if(!walkable(nc,nr))continue;const j=ix(nc,nr);if(flow[j]>d){flow[j]=d;fq[t++]=j;}}}}
function los(x0,z0,x1,z1){const d=Math.hypot(x1-x0,z1-z0),n=Math.ceil(d/.3);for(let i=1;i<n;i++){const t=i/n;if(!walkXZ(lerp(x0,x1,t),lerp(z0,z1,t)))return false;}return true;}
function moveToward(z,tx,tz,sp,dt,collide){let dx=tx-z.x,dz=tz-z.z;const d=Math.hypot(dx,dz);if(d<.02)return 0;const step=Math.min(d,sp*dt);dx=dx/d*step;dz=dz/d*step;
  if(collide)slide(z,dx,dz,.24);else{z.x+=dx;z.z+=dz;}z.face=turn(z.face,Math.atan2(dx,dz),dt*7);return step;}
function turn(a,b,k){let d=b-a;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;return a+clamp(d,-k,k);}
function updateZombies(dt){
  flowT-=dt;if(flowT<=0){computeFlow();flowT=.15;}
  const lure=activeLure();if(lure){lureT-=dt;if(lureT<=0){computeLureFlow(lure);lureT=.15;}}
  for(const z of zombies){
    if(z.dead){z.deathT+=dt;const t=Math.min(1,z.deathT/.55);z.g.rotation.x=0;if(z.model){z.model.rotation.x=-t*t*1.5;z.model.rotation.z=z.fallDir*t*.15;}if(z.deathT>2.6)z.g.position.y-=dt*.35;continue;}
    if(z.thief){updateThief(z,dt);continue;}
    let moved=0;const dP=Math.hypot(P.x-z.x,P.z-z.z);
    if(z.stunT>0){z.stunT-=dt;z.atk=null;z.moved=0;continue;}
    if(z.special&&specialAct(z,dt,dP)){z.atk=null;z.moved=0;continue;}
    if(z.atk){z.atk.t+=dt;if(!z.atk.done&&z.atk.t>.42){z.atk.done=true;if(!P.downed&&Math.hypot(P.x-z.x,P.z-z.z)<(z.state==='tear'?1.95:1.6))damagePlayer(RULES.zombieHit,z.x,z.z);}if(z.atk.t>1.0)z.atk=null;}
    const w=z.win;
    if(z.state==='rise'){z.riseT+=dt;const k=Math.min(1,z.riseT/RULES.riseTime);z.y=-RULES.riseDepth*(1-k*k*(3-2*k));z.face=turn(z.face,Math.atan2(w.cx-z.x,w.cz-z.z),dt*3);
      if(Math.random()<dt*14&&k<.9)particles.push(part(new THREE.Vector3(z.x+rand(-.35,.35),.05,z.z+rand(-.35,.35)),dirtMat,rand(.8,1.8),rand(.4,.8)));
      if(k>=1){z.state='approach';z.y=0;}}
    else if(z.state==='approach'){
      // tear_into_building: take one of the window's 3 attack_spots (centre first), or taunt and retry every 0.5 s
      if(z.spot==null){z.retryT=(z.retryT||0)-dt;if(z.retryT<=0){z.retryT=.5;for(const i of [1,0,2])if(!w.spots[i]){w.spots[i]=z;z.spot=i;break;}}}
      if(z.spot!=null){const sp=spotPos(w,z.spot);moved=moveToward(z,sp.x,sp.z,z.speed,dt,false);if(Math.hypot(sp.x-z.x,sp.z-z.z)<.08){z.state='tear';z.tearT=0;z.tearNext=tearCycle(z);}}
      else moved=moveToward(z,z.wait.x,z.wait.z,z.speed,dt,false);}
    else if(z.state==='tear'){z.face=turn(z.face,Math.atan2(w.inx,w.inz),dt*6);
      if(!z.atk){if(dP<1.85&&!P.downed&&dP>.1){z.atk={t:0,done:false};}else{z.tearT+=dt;if(w.boards<=0){z.state='climb';z.climbT=0;z.cx0=z.x;z.cz0=z.z;freeSpot(z);}else if(z.tearT>z.tearNext){z.tearT=0;z.tearNext=tearCycle(z);tearBoard(w);}}}}
    else if(z.state==='climb'){z.climbT+=dt/.9;const t=Math.min(1,z.climbT);z.x=lerp(z.cx0??w.outside.x,w.inside.x,t);z.z=lerp(z.cz0??w.outside.z,w.inside.z,t);z.y=Math.sin(Math.PI*t)*1.0;moved=dt*1.5;
      if(t>=1){z.state='chase';z.y=0;}}
    else{ if(z.atk){z.face=turn(z.face,Math.atan2(P.x-z.x,P.z-z.z),dt*8);}
      else if(dP<1.15&&!P.downed){z.atk={t:0,done:false};}
      else{
        // a cymbal monkey that is playing pulls every zombie inside to it instead of the player
        const gx=lure?lure.x:P.x,gz=lure?lure.z:P.z,fl=lure?lureFlow:flow,dG=Math.hypot(gx-z.x,gz-z.z);z.lured=!!lure;
        let tx=gx,tz=gz;if(!(dG<9&&los(z.x,z.z,gx,gz))){const c=Math.floor(z.x),r=Math.floor(z.z);let best=fl[ix(c,r)]||1e9,bc=-1,br=-1;
          for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const nc=c+dc,nr=r+dr;if(!walkable(nc,nr))continue;if(dc&&dr&&(!walkable(c+dc,r)||!walkable(c,r+dr)))continue;const v=fl[ix(nc,nr)];if(v<best){best=v;bc=nc;br=nr;}}
          if(bc>=0){tx=bc+.5;tz=br+.5;}}
        const sp=P.downed&&!lure?z.speed*.3:z.speed;if(!(lure&&dG<.9))moved=moveToward(z,tx,tz,sp,dt,true);else z.face=turn(z.face,Math.atan2(gx-z.x,gz-z.z),dt*6);}}
    z.moved=moved/dt;
  }
  // round_spawn_failsafe (maps\_zombiemode, with put_timed_out_zombies_back_in_queue): every 30 s a chasing zombie that has moved
  // less than 0.6 m is removed without points and requeued, so a stuck zombie can never hold a round open
  for(const z of zombies){if(z.dead||z.thief||z.special)continue;const live=(z.state==='chase'&&Math.hypot(z.x-P.x,z.z-P.z)>2.5)||(z.state==='approach'&&z.spot!=null);if(!live){z.fsT=0;z.fsPos=null;continue;}
    if(!z.fsPos){z.fsPos=[z.x,z.z];z.fsT=0;}z.fsT+=dt;if(z.fsT>=RULES.failsafeTime){if(Math.hypot(z.x-z.fsPos[0],z.z-z.fsPos[1])<RULES.failsafeDist){z.dead=true;z.deathT=99;z.failsafe=true;freeSpot(z);if(R.phase==='active')R.toSpawn++;}else{z.fsPos=[z.x,z.z];z.fsT=0;}}}
  // separation
  for(let i=0;i<zombies.length;i++){const a=zombies[i];if(a.dead||a.state!=='chase')continue;
    for(let j=i+1;j<zombies.length;j++){const b=zombies[j];if(b.dead||b.state!=='chase')continue;const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<.62&&d>.001){const p=(.62-d)*.5;slide(a,-dx/d*p,-dz/d*p,.24);slide(b,dx/d*p,dz/d*p,.24);}}
    const dx=a.x-P.x,dz=a.z-P.z,d=Math.hypot(dx,dz);if(d<.72&&d>.001)slide(a,dx/d*(.72-d),dz/d*(.72-d),.24);}
  for(const z of zombies){if(z.dead)continue;z.g.position.set(z.x,z.y,z.z);z.g.rotation.y=z.face;animateZombie(z,dt);
    if(z.moved>.2){z.stepT=(z.stepT||0)-dt*z.moved;if(z.stepT<=0){z.stepT=z.crawler?1.6:.85;const d=Math.hypot(z.x-P.x,z.z-P.z);if(d<10&&time-lastZStep>.07){lastZStep=time;const ang=Math.atan2(z.x-P.x,z.z-P.z)+P.yaw;SND.zstep(-Math.sin(ang)*.8,clamp(.35/(1+d*.6),.02,.3),z);}}}
    z.groanT-=dt;if(z.groanT<=0){z.groanT=rand(2.5,6);const d=Math.hypot(z.x-P.x,z.z-P.z);if(d<26&&time-lastGroan>.22){lastGroan=time;const ang=Math.atan2(z.x-P.x,z.z-P.z)+P.yaw;SND.groan(-Math.sin(ang)*.8,clamp(.5/(1+d*.35),.02,.4),[95,120,150][z.cls]*(AC?rand(.85,1.15):1),z);}}}
  zombies=zombies.filter(z=>{if(z.dead&&z.deathT>4.2){scene.remove(z.g);return false;}return true;});
}
let lastGroan=0,lastZStep=0;
function animateZombie(z,dt){const sp=z.moved||0;z.phase+=dt*(1.2+sp*2.6);const ph=z.phase;
  if(!zTemplate){z.model.rotation.x=z.crawler?1.3:z.state==='climb'?.4:0;z.model.position.y=z.crawler?-.75:0;return;}
  const fl=z.flinch>0?z.flinch/.25:0;if(z.flinch>0)z.flinch-=dt;
  if(z.crawler){const s=Math.sin(ph*1.6),walking=sp>.1;poseBone(z,'CC_Base_Hip',1.4,0,Math.sin(ph*.8)*.06);poseBone(z,'CC_Base_Waist',0,0,0);poseBone(z,'CC_Base_Spine02',-.15,0,0);
    poseBone(z,'CC_Base_Head',-.9-fl*.3,Math.sin(ph*.4)*.2,0);let a=z.atk?Math.sin(z.atk.t*Math.PI)*.5:0;
    poseBone(z,'CC_Base_L_Upperarm',0,-.2,1.25+(walking?s*.45:0)-a);poseBone(z,'CC_Base_R_Upperarm',0,.2,-1.25+(walking?s*.45:0)+a);poseBone(z,'CC_Base_L_Forearm',0,0,.3);poseBone(z,'CC_Base_R_Forearm',0,0,-.3);
    poseBone(z,'CC_Base_L_Thigh',-.1,0,.12);poseBone(z,'CC_Base_R_Thigh',-.1,0,-.12);poseBone(z,'CC_Base_L_Calf',.2,0,0);poseBone(z,'CC_Base_R_Calf',.35,0,0);
    z.model.position.y=-.8;z.model.position.z=0;
    if(z.bones['CC_Base_Head']){z.bones['CC_Base_Head'].getWorldPosition(_v2);z.g.worldToLocal(_v2);z.hitHead.position.copy(_v2);}return;}
  const cls=z.cls,walking=sp>.15;const amp=walking?[.42,.62,.8][cls]:.04;const s=Math.sin(ph),c=Math.cos(ph);
  const lean=[.16,.3,.42][cls]+(z.state==='climb'?.35:0);
  poseBone(z,'CC_Base_Waist',lean*.5,Math.sin(ph*.5)*.08,[.1,.04,.02][cls]*Math.sin(ph));
  poseBone(z,'CC_Base_Spine02',lean*.5-fl*.55,0,fl*.2);
  poseBone(z,'CC_Base_Head',-fl*.5+.15+Math.sin(ph*.7)*.08,Math.sin(ph*.37)*.25,[.35,.12,.06][cls]+Math.sin(ph*.5)*.08);
  poseBone(z,'CC_Base_L_Thigh',-s*amp,0,.05);poseBone(z,'CC_Base_R_Thigh',s*amp,0,-.05);
  poseBone(z,'CC_Base_L_Calf',walking?.25+Math.max(0,c)*amp*1.1:.1,0,0);poseBone(z,'CC_Base_R_Calf',walking?.25+Math.max(0,-c)*amp*1.1:.1,0,0);
  let down=[.18,.35,.9][cls],sw=walking?[.06,.35,.6][cls]:.04;
  if(z.atk){const t=z.atk.t;down=t<.35?lerp(down,-.55,t/.35):t<.55?lerp(-.55,.55,(t-.35)/.2):lerp(.55,down,(t-.55)/.45);sw=0;}
  if(z.scream!=null||z.stunT>0){down=-1.35+Math.sin(time*9)*.1;sw=0;}
  if(z.state==='tear'&&!z.atk){const k=Math.min(1,z.tearT/z.tearAnim);down=k<.6?lerp(.2,-.3,k/.6):lerp(-.3,.7,(k-.6)/.4);sw=0;}
  poseBone(z,'CC_Base_L_Upperarm',down+s*sw,-1.4+(cls===2?.7:0),0);poseBone(z,'CC_Base_R_Upperarm',down-s*sw,1.4-(cls===2?.7:0),0);
  poseBone(z,'CC_Base_L_Forearm',0,-.35,0);poseBone(z,'CC_Base_R_Forearm',0,.35,0);
  z.model.position.y=walking?Math.abs(s)*[.02,.05,.07][cls]:0;
  if(z.bones['CC_Base_Head']){z.bones['CC_Base_Head'].getWorldPosition(_v2);z.g.worldToLocal(_v2);z.hitHead.position.copy(_v2);z.hitHead.position.y+=.08;}}
// tear_into_building: one tear_anim per board, then do_a_taunt on RandomInt(100)<50 (shortest taunt 1.45 s)
function tearCycle(z){z.tearAnim=rand(1.6,2.0);return z.tearAnim+(Math.random()<.5?rand(1.45,2.6):0);}
function tearBoard(w){if(w.boards<=0)return;w.boards--;const m=w.meshes[w.boards];m.userData.fly={vx:-w.inx*rand(2,3.5)+rand(-.5,.5),vy:rand(1,2.5),vz:-w.inz*rand(2,3.5)+rand(-.5,.5),t:0,sx:rand(-6,6)};
  const d=Math.hypot(w.cx-P.x,w.cz-P.z);if(d<20){const ang=Math.atan2(w.cx-P.x,w.cz-P.z)+P.yaw;SND.board(-Math.sin(ang)*.8,{x:w.cx,z:w.cz});}}
function updateBoards(dt){for(const w of windows)for(const m of w.meshes){const f=m.userData.fly;if(!f)continue;f.t+=dt;f.vy-=9*dt;m.position.x+=f.vx*dt;m.position.y=Math.max(.03,m.position.y+f.vy*dt);m.position.z+=f.vz*dt;m.rotation.x+=f.sx*dt;if(f.t>1.6){m.visible=false;m.userData.fly={...f,vx:0,vy:0,vz:0,sx:0,t:-1e9};}}}
function repairBoard(w){if(w.boards>=RULES.boards)return;const m=w.meshes[w.boards];placeBoard(m);w.boards++;SND.repair();if(R.repairPts<RULES.repairCap){R.repairPts+=10;addPoints(10);}}

/* ---------------- power-ups ---------------- */
const PU={maxammo:{label:'MAX AMMO!',icon:'AMMO'},insta:{label:'INSTA-KILL!',icon:'KILL'},double:{label:'DOUBLE POINTS!',icon:'2X'},nuke:{label:'KA-BOOM!',icon:'NUKE'},carpenter:{label:'CARPENTER!',icon:'FIX'},minigun:{label:'DEATH MACHINE!',icon:'DM'},firesale:{label:'FIRE SALE!',icon:'SALE'},bonfire:{label:'BONFIRE SALE!',icon:'PaP'}};
const puTex={};Object.entries(PU).forEach(([k,v])=>{puTex[k]=canvasTex(128,128,(g,w,h)=>{const gr=g.createRadialGradient(64,64,10,64,64,60);gr.addColorStop(0,'#f6d36b');gr.addColorStop(1,'#8a5a12');g.fillStyle=gr;g.beginPath();g.arc(64,64,54,0,Math.PI*2);g.fill();
  g.strokeStyle='#3a2606';g.lineWidth=5;g.stroke();g.fillStyle='#2a1a04';g.font=`${v.icon.length>2?30:46}px 'Rubik Dirt',Impact,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(v.icon,64,68);});});
function nextPowerup(){if(!R.bag.length){R.bag=Object.keys(PU).filter(k=>k!=='bonfire');for(let i=R.bag.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[R.bag[i],R.bag[j]]=[R.bag[j],R.bag[i]];}}return R.bag.pop();}
function spawnPowerup(x,z,forced){if(!forced)R.drops++;const type=forced||nextPowerup();const g=new THREE.Group();g.position.set(x,1.0,z);
  const model=type==='minigun'?(()=>{const m=new THREE.Group();const gm=gunModel('deathmachine',false).clone();gm.scale.setScalar(1.3);gm.position.set(0,.25,.35);m.add(gm);return m;})():objModel(PU_MODEL[type],.5);if(model){model.position.y=-.25;g.add(model);g.userData.spin=model;}else{const coin=new THREE.Sprite(new THREE.SpriteMaterial({map:puTex[type],transparent:true,depthWrite:false,fog:false}));coin.scale.set(.55,.55,1);g.add(coin);}
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0x60ff60,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.8}));glow.scale.set(1.8,1.8,1);g.add(glow);
  scene.add(g);powerups.push({type,g,x,z,t:0});}
function updatePowerups(dt){for(const p of powerups){p.t+=dt;if(p.g.userData.spin)p.g.userData.spin.rotation.y+=dt*2;p.g.position.y=1+Math.sin(p.t*3)*.08;p.g.visible=p.t<18||Math.floor(p.t*(p.t>23?8:4))%2===0;
    if(Math.hypot(p.x-P.x,p.z-P.z)<1.1&&!P.downed){p.dead=true;applyPowerup(p.type);}if(p.t>26.5)p.dead=true;}
  powerups=powerups.filter(p=>{if(p.dead){scene.remove(p.g);return false;}return true;});
  if(FX.insta>0)FX.insta-=dt;if(FX.double>0)FX.double-=dt;if(FX.bonfire>0)FX.bonfire-=dt;if(FX.firesale>0){FX.firesale-=dt;if(FX.firesale<=0&&crate.state==='idle')crate.label.visible=true;}
  if(FX.minigun>0){FX.minigun-=dt;const w=curW();if(w)w.mag=999;if(FX.minigun<=0||P.downed)endDeathMachine();}}
// Death Machine (_zombiemode_powerups minigun_weapon_powerup): 30 s of a belt-fed minigun with no reloads; the held guns come back after.
// While it is out the player counts as is_drinking, so perk machines and wall-buys refuse (vending_trigger_think).
function startDeathMachine(){if(FX.minigun<=0){P.dmSaved={weapons:P.weapons,cur:P.cur};P.weapons=[newWeapon('deathmachine')];P.cur=0;P.reloadT=0;showGun();updateAmmo();}FX.minigun=30;}
function endDeathMachine(){FX.minigun=0;if(P.dmSaved){P.weapons=P.dmSaved.weapons;if(!P.perks.has('mule')&&P.weapons.length>2)P.weapons.length=2;P.cur=Math.min(P.dmSaved.cur,P.weapons.length-1);P.dmSaved=null;P.swapT=.45;showGun();updateAmmo();}}
function applyPowerup(t){SND.powerup();announce(PU[t].label);
  if(t==='maxammo'){for(const w of P.weapons){w.res=wStats(w).res;}updateAmmo();P.frags=RULES.fragMax;if(P.claymoreOwned)P.claymores=RULES.claymoreMax;if(P.monkeyOwned)P.monkeys=RULES.monkeyCount;updateEquip();}
  else if(t==='insta')FX.insta=30;else if(t==='double')FX.double=30;
  else if(t==='nuke'){nukeUntil=localClock.tick+96;$('#flash').style.transition='none';$('#flash').style.opacity=.85;SND.boom();
    afterGameDelay(.5,()=>{for(const z of zombies)if(!z.dead&&!z.thief)killZombie(z,'nuke',false);addPoints(400);});}
  else if(t==='minigun')startDeathMachine();
  else if(t==='bonfire')FX.bonfire=30;
  else if(t==='firesale'){FX.firesale=30;crate.label.visible=false;}
  else if(t==='carpenter'){for(const w of windows){while(w.boards<RULES.boards){const m=w.meshes[w.boards];placeBoard(m);w.boards++;}}addPoints(200);}}

/* ---------------- the thief (Five's Pentagon thief, maps\_zombiemode_ai_thief via mods/_stack/_thief.gsc) ---------------- */
// health round x 2000 capped at 60000; stalks at a walk, runs once shot, sprints after 15% damage; steals the held gun at
// 64 units (1.6 m); then flees for 30 s and escapes with it, dropping a Max Ammo where he leaves (the next thief carries the loot).
// Killed: the loot comes back with full ammo, plus a Fire Sale (a Bonfire Sale if he dies before stealing).
function spawnThief(){if(!spawnZombie())return null;const z=zombies[zombies.length-1];z.thief=true;z.state='thief';z.tstate='stalk';z.y=0;z.crawler=false;
  z.hp=z.maxHp=Math.min(RULES.thiefHealthMax,R.round*RULES.thiefHealthPerRound);z.dmgTaken=0;z.loot=R.thiefLoot.splice(0);z.stole=false;z.cls=0;
  freeSpot(z);
  // retail spawns him at a path node 500-1400 units (13-36 m) from the player, in an open zone, in a burst of dust
  let best=null;for(let r=1;r<H-1;r++)for(let c=1;c<W-1;c++){if(!walkable(c,r)||!zones[zoneOf[ix(c,r)]])continue;const d=Math.hypot(c+.5-P.x,r+.5-P.z);if(d<13||d>36)continue;if(!best||Math.random()<.04)best=[c+.5,r+.5];}
  if(!best){let far=0;for(let r=1;r<H-1;r++)for(let c=1;c<W-1;c++){if(!walkable(c,r)||!zones[zoneOf[ix(c,r)]])continue;const d=Math.hypot(c+.5-P.x,r+.5-P.z);if(d>far){far=d;best=[c+.5,r+.5];}}}
  z.x=best[0];z.z=best[1];z.g.position.set(z.x,0,z.z);z.g.scale.setScalar(1.18);
  z.model.traverse(o=>{if(o.isSkinnedMesh||o.isMesh){if(!o.material||o.material.visible===false)return;o.material=o.material.clone();if(o.material.color)o.material.color.multiply(new THREE.Color(.7,.62,1));if(o.material.emissive)o.material.emissive.setHex(0x2a0c48);}});
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xb070ff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.6}));glow.scale.set(1.6,1.6,1);glow.position.y=1.2;z.g.add(glow);z.glow=glow;
  for(let i=0;i<40;i++)particles.push(part(new THREE.Vector3(z.x+rand(-.5,.5),rand(.1,1.5),z.z+rand(-.5,.5)),dustMat,rand(1,3),rand(.6,1.2)));
  SND.thief();return z;}
function thiefTarget(z,away){const c=Math.floor(z.x),r=Math.floor(z.z);if(!away&&Math.hypot(P.x-z.x,P.z-z.z)<9&&los(z.x,z.z,P.x,P.z))return [P.x,P.z];
  let best=flow[ix(c,r)]||0,bc=-1,br=-1;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const nc=c+dc,nr=r+dr;if(!walkable(nc,nr))continue;if(dc&&dr&&(!walkable(c+dc,r)||!walkable(c,r+dr)))continue;const v=flow[ix(nc,nr)];if(v>=1e9)continue;if(away?v>best:v<best){best=v;bc=nc;br=nr;}}
  return bc>=0?[bc+.5,br+.5]:[z.x,z.z];}
function updateThief(z,dt){const dP=Math.hypot(P.x-z.x,P.z-z.z);z.glow.material.opacity=.45+Math.random()*.3;let moved=0;
  if(z.tstate==='steal'){z.stealT+=dt;z.face=turn(z.face,Math.atan2(P.x-z.x,P.z-z.z),dt*8);if(z.atk)z.atk.t=Math.min(.99,z.stealT/RULES.thiefStealTime);
    if(z.stealT>=RULES.thiefStealTime){z.atk=null;if(P.weapons.length&&!P.downed&&FX.minigun<=0){const w=P.weapons.splice(P.cur,1)[0];z.loot.push(w);P.cur=0;P.reloadT=0;showGun();updateAmmo();announce('YOUR GUN WAS STOLEN');SND.deny();}
      z.stole=true;z.tstate='flee';z.fleeT=0;z.cls=2;}}
  else if(z.tstate==='flee'){z.fleeT+=dt;const [tx,tz]=thiefTarget(z,true);moved=moveToward(z,tx,tz,RULES.thiefSpeed[2],dt,true);
    if(z.fleeT>=RULES.thiefFlee){R.thiefLoot.push(...z.loot);spawnPowerup(z.x,z.z,'maxammo');for(let i=0;i<40;i++)particles.push(part(new THREE.Vector3(z.x+rand(-.5,.5),rand(.1,1.5),z.z+rand(-.5,.5)),dustMat,rand(1,3),rand(.6,1.2)));
      z.dead=true;z.escaped=true;z.deathT=99;announce('THE THIEF GOT AWAY');}}
  else{// stalk / chase / sprint toward the player, then grab
    const sp=RULES.thiefSpeed[z.cls];const [tx,tz]=thiefTarget(z,false);moved=moveToward(z,tx,tz,P.downed?sp*.3:sp,dt,true);
    if(dP<RULES.thiefStealDist&&!P.downed){if(P.weapons.length&&FX.minigun<=0){z.tstate='steal';z.stealT=0;z.atk={t:0,done:true};P.stealT=RULES.thiefStealTime;SND.thief();}else{z.tstate='flee';z.fleeT=0;z.cls=2;}}}
  z.moved=moved/dt;}
function thiefHurt(z,dmg){z.dmgTaken+=dmg;if(z.tstate==='stalk'||z.tstate==='chase'||z.tstate==='sprint'){const k=z.dmgTaken>=z.maxHp*.15?2:1;if(k>z.cls){z.cls=k;z.tstate=k===2?'sprint':'chase';}}}
function thiefDie(z){const loot=z.loot.splice(0);for(const w of loot){if(P.weapons.some(q=>q.id===w.id))continue;if(P.weapons.length<(P.perks.has('mule')?3:2))P.weapons.push(w);else P.weapons[P.cur]=w;const s=wStats(w);w.mag=s.mag;w.res=s.res;}
  if(loot.length){P.cur=P.weapons.length-1;showGun();updateAmmo();announce('YOUR GUN IS BACK');}else announce('THIEF DOWN');
  spawnPowerup(z.x+.8,z.z,'maxammo');spawnPowerup(z.x-.8,z.z,z.stole?'firesale':'bonfire');addPoints(RULES.thiefKillPoints);}

/* ---------------- Shangri-La's specials: the napalm zombie and the shrieker (mods/_stack/_napalm.gsc, _sonic.gsc) ---------------- */
// From the repo: first napalm round 5-7 (level.nextNapalmSpawnRound), first shrieker round 4-7 (nextSonicSpawnRound, re-rolled when
// one dies); one alive at a time and one per round, and temple spawns a napalm OR a shrieker in a round, never both. A special
// spawns as a chaser where a zombie that has already got inside is standing (_get_special_spawn_point). The shrieker waits for
// mid round: zombiesLeftBeforeSonicSpawn = RandomIntRange(25 %, 75 %) of the round's zombies. The napalm's explosion does
// health + 666 to every zombie within 250 units (6.35 m) with line of sight and leaves a fire trigger (napalm_fire_damage 40)
// for 20 s. The shrieker's death scream makes every AI in range play a taunt.
// Not in the repo, so mine: the health multipliers, the napalm's 2.2 m charge range and 1.4 s wind-up, the blast damage, a
// 1 s fire tick, the shrieker's 6 m scream range, 1.1 s wind-up, 4 s deafen and the 4-7 rounds between later specials.
const fires=[];
const napalmLight=new THREE.PointLight(0xff6a20,0,9,2);scene.add(napalmLight);
const fireMat=new THREE.MeshBasicMaterial({color:0xff7a20});
function spawnSpecial(kind){const host=zombies.find(q=>!q.dead&&!q.thief&&!q.special&&q.state==='chase'&&walkXZ(q.x,q.z)&&Math.hypot(q.x-P.x,q.z-P.z)>6);if(!host)return null;
  if(!spawnZombie())return null;const z=zombies[zombies.length-1];freeSpot(z);z.special=kind;z.state='chase';z.y=0;z.crawler=false;z.x=host.x;z.z=host.z;z.g.position.set(z.x,0,z.z);
  if(kind==='napalm'){z.cls=0;z.speed=.8;z.hp=R.health*RULES.napalmHealth;}else{z.cls=1;z.speed=2.3;z.hp=R.health*RULES.sonicHealth;z.screamCd=2;}
  const tint=kind==='napalm'?new THREE.Color(.55,.3,.22):new THREE.Color(.78,.86,1),em=kind==='napalm'?0x3a1004:0x0a1426;
  z.model.traverse(o=>{if(o.isSkinnedMesh||o.isMesh){if(!o.material||o.material.visible===false)return;o.material=o.material.clone();if(o.material.color)o.material.color.multiply(tint);if(o.material.emissive)o.material.emissive.setHex(em);}});
  if(kind==='sonic'&&z.bones['CC_Base_Head'])z.bones['CC_Base_Head'].scale.setScalar(1.25);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:kind==='napalm'?0xff6a20:0x9fd8ff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.5}));glow.scale.set(1.6,1.9,1);glow.position.y=1.1;z.g.add(glow);z.glow=glow;
  // the napalm burns all over: flames licking up from the shoulders, back, arms and scalp
  z.flames=[];if(kind==='napalm')for(const [x,y,q] of [[.18,1.45,0],[-.18,1.45,0],[0,1.75,.05],[0,1.2,-.15],[.32,1.1,.1],[-.32,1.1,.1],[.1,.85,-.12],[-.12,.6,.05]]){
    const f=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:Math.random()<.5?0xff4a08:0xffa020,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,opacity:1}));f.userData={x,y,q,ph:rand(0,6),s:rand(.6,.9)};f.renderOrder=5;z.g.add(f);z.flames.push(f);}
  for(let i=0;i<30;i++)particles.push(part(new THREE.Vector3(z.x+rand(-.5,.5),rand(.1,1.5),z.z+rand(-.5,.5)),kind==='napalm'?fireMat:dustMat,rand(1,3),rand(.5,1)));
  const d=Math.hypot(z.x-P.x,z.z-P.z),ang=Math.atan2(z.x-P.x,z.z-P.z)+P.yaw;kind==='napalm'?SND.napalm(-Math.sin(ang)*.8,clamp(.9/(1+d*.15),.1,.6),z):SND.shriek(-Math.sin(ang)*.8,clamp(.6/(1+d*.15),.08,.4),z);
  return z;}
// true while the special is busy (charging or screaming) and should not walk
function specialAct(z,dt,dP){z.glow.material.opacity=(z.special==='napalm'?.4:.25)+Math.random()*.25;
  if(z.special==='napalm'){for(const f of z.flames){const u=f.userData,h=(time*1.6+u.ph)%.9;f.position.set(u.x,u.y+h*.5,u.q);f.scale.set(u.s*(1-h*.5),u.s*(1.5-h*.6),1);f.material.opacity=1-h*.7;}
    napalmLight.position.set(z.x,1.2,z.z);napalmLight.intensity=AREA_FLASH*(z.charge!=null?1.2+z.charge*2.5:1.0)*(.85+Math.random()*.3);
    if(Math.random()<dt*10)particles.push(part(new THREE.Vector3(z.x+rand(-.3,.3),rand(.4,1.6),z.z+rand(-.3,.3)),Math.random()<.5?fireMat:sparkMat,rand(.5,1.5),rand(.4,.8)));
    if(z.charge==null&&z.state==='chase'&&dP<RULES.napalmChargeDist&&!P.downed){z.charge=0;SND.napalm(0,.5,z);}
    if(z.charge!=null){z.charge+=dt;z.face=turn(z.face,Math.atan2(P.x-z.x,P.z-z.z),dt*6);z.g.scale.setScalar(1+z.charge*.08+Math.random()*.03);
      if(z.charge>=RULES.napalmCharge){z.selfKill=true;killZombie(z,'self',false,null);}return true;}
    return false;}
  z.screamCd-=dt;
  if(z.scream==null&&z.state==='chase'&&z.screamCd<=0&&dP<RULES.sonicRange&&los(z.x,z.z,P.x,P.z)&&!P.downed){z.scream=0;const ang=Math.atan2(z.x-P.x,z.z-P.z)+P.yaw;SND.shriek(-Math.sin(ang)*.8,.45,z);}
  if(z.scream!=null){z.scream+=dt;z.face=turn(z.face,Math.atan2(P.x-z.x,P.z-z.z),dt*8);
    if(z.scream>=RULES.sonicWind){z.scream=null;z.screamCd=RULES.sonicCooldown;if(Math.hypot(P.x-z.x,P.z-z.z)<RULES.sonicRange*1.3&&los(z.x,z.z,P.x,P.z))P.deafT=RULES.sonicDeafen;shockRing(z.x,z.z,0x9fd8ff);}return true;}
  return false;}
function shockRing(x,z,col){const m=new THREE.Mesh(new THREE.RingGeometry(.3,.6,32),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  m.rotation.x=-Math.PI/2;m.position.set(x,.15,z);scene.add(m);transient('ring',m,20);}
function specialDied(z){const S=z.special;if(S==='napalm'){napalmLight.intensity=0;napalmExplode(z);R.nextNapalm=R.round+randInt(...RULES.specialEvery);}
  else{R.nextSonic=R.round+randInt(...RULES.specialEvery);P.deafT=Math.max(P.deafT||0,Math.hypot(P.x-z.x,P.z-z.z)<3?1.5:0);shockRing(z.x,z.z,0x9fd8ff);
    const ang=Math.atan2(z.x-P.x,z.z-P.z)+P.yaw;SND.shriek(-Math.sin(ang)*.8,.35,z);
    // zombie_sonic_scream_death: every AI in range plays a taunt
    for(const q of zombies)if(!q.dead&&q!==z&&!q.thief&&Math.hypot(q.x-z.x,q.z-z.z)<RULES.sonicStunRadius)q.stunT=RULES.sonicStun;}}
function napalmExplode(z){SND.explode(z);blood(new THREE.Vector3(z.x,1,z.z),10);for(let i=0;i<70;i++)particles.push(part(new THREE.Vector3(z.x,rand(.3,1.5),z.z),Math.random()<.6?fireMat:sparkMat,rand(2,7),rand(.5,1.2)));
  shockRing(z.x,z.z,0xff7a20);
  const d=Math.hypot(P.x-z.x,P.z-z.z);if(d<RULES.napalmBlastRadius&&!P.downed)damagePlayer(RULES.napalmBlast*(1-d/RULES.napalmBlastRadius*.6),z.x,z.z);
  // DoDamage(health + 666) on every other zombie within 250 units that it can see
  for(const q of zombies)if(!q.dead&&q!==z&&!q.thief&&Math.hypot(q.x-z.x,q.z-z.z)<RULES.napalmKillRadius&&(los(z.x,z.z,q.x,q.z)||!walkXZ(q.x,q.z)))killZombie(q,'napalm',false,null);
  const f={x:z.x,z:z.z,t:RULES.napalmFireTime,tick:0,flames:[]};
  for(let i=0;i<26;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:i%3?0xff5a12:0xffc040,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.8}));
    const a=rand(0,Math.PI*2),r=Math.sqrt(Math.random())*RULES.napalmFireRadius*.85;s.userData={x:z.x+Math.cos(a)*r,z:z.z+Math.sin(a)*r,ph:rand(0,6),s:rand(.9,1.6)};s.renderOrder=5;scene.add(s);f.flames.push(s);}
  fires.push(f);}
function updateSpecials(dt){
  // the fire triggers: 40 a tick to anyone standing in them
  let lit=null;for(const f of fires){f.t-=dt;f.tick-=dt;const fade=Math.min(1,f.t/2);
    for(const s of f.flames){const u=s.userData,h=(time*1.3+u.ph)%1.8;s.position.set(u.x,.25+h,u.z);s.scale.set(u.s*(1-h/1.8*.6),u.s*(1.3-h/1.8*.5),1);s.material.opacity=fade*(.5+.35*Math.sin(time*11+u.ph));}
    if(f.tick<=0&&Math.hypot(P.x-f.x,P.z-f.z)<RULES.napalmFireRadius&&!P.downed){f.tick=RULES.napalmFireTick;damagePlayer(RULES.napalmFireDamage,f.x,f.z);}
    if(!lit||f.t>lit.t)lit=f;}
  for(const f of fires)if(f.t<=0)for(const s of f.flames)scene.remove(s);
  for(let i=fires.length-1;i>=0;i--)if(fires[i].t<=0)fires.splice(i,1);
  if(!zombies.some(q=>q.special==='napalm'&&!q.dead)){if(lit){napalmLight.position.set(lit.x,1,lit.z);napalmLight.intensity=AREA_FLASH*Math.min(1,lit.t/2)*(1.3+Math.sin(time*17)*.3);}else napalmLight.intensity=0;}
  // deafened by a scream: the view blurs and every sound is muffled
  const k=P.deafT>0?Math.min(1,P.deafT/1.2):0;if(P.deafT>0)P.deafT-=dt;const lvl=OPTIONS.reduceMotion?0:Math.round(k*8);
  if(lvl!==P.deafLvl){P.deafLvl=lvl;canvas.style.filter=lvl?`blur(${(lvl*.5).toFixed(1)}px) saturate(${(1-lvl*.05).toFixed(2)})`:'';if(muff)muff.frequency.setTargetAtTime(lvl?20000*Math.pow(.025,lvl/8):20000,AC.currentTime,.08);}}
// one special a round: a napalm or a shrieker, whichever is due (both due: a coin flip)
function planSpecial(){R.roundSpecial=null;R.specialDone=false;if(R.special==='thief')return;const due=[];if(R.round>=R.nextNapalm)due.push('napalm');if(R.round>=R.nextSonic)due.push('sonic');
  if(!due.length)return;R.roundSpecial=due[Math.random()*due.length|0];const n=R.toSpawn,lo=Math.floor(n*.25),hi=Math.floor(n*.75);R.sonicAt=Math.max(1,hi>lo?lo+Math.floor(Math.random()*(hi-lo)):lo);}
function trySpecial(){if(!R.roundSpecial||R.specialDone||zombies.some(q=>q.special&&!q.dead))return;if(R.roundSpecial==='sonic'&&R.toSpawn>=R.sonicAt)return;if(spawnSpecial(R.roundSpecial))R.specialDone=true;}

/* ---------------- equipment: frag grenades, claymores, the Bowie knife ---------------- */
// From the repo (Five's test plan and engine): frags are a 250 wall buy, can be cooked, and held past the fuse they go off in the
// hand (its cook_frag step); claymores are a 1000 buy; the Bowie knife a 3000 buy. Retail as I remember it, not in the repo:
// you start with 2 frags and get 2 more each round up to 4, claymores restock to 2 a round, Max Ammo refills both.
// Mine: the 3 s fuse, throw speed, blast radius and damage, the claymore's trigger cone and the Bowie's 1000 damage.
const grenades=[],claymores=[];
const fragGeo=new THREE.SphereGeometry(.065,10,8),fragMat=new THREE.MeshPhongMaterial({color:0x3f4a32,shininess:30});
const boomLight=new THREE.PointLight(0xffb060,0,12,2);scene.add(boomLight);
const vmFrag=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),new THREE.MeshPhongMaterial({color:0x3f4a32,shininess:30}));vmFrag.visible=false;vmScene.add(vmFrag);
function updateEquip(){const el=$('#equip');if(!el)return;const f='●'.repeat(Math.max(0,P.frags||0))+'○'.repeat(Math.max(0,RULES.fragMax-(P.frags||0)));
  el.innerHTML=`<span title="frag grenades">Frags ${f}</span>`+(P.claymoreOwned?` <span>Claymores ${P.claymores}</span>`:'')+(P.monkeyOwned?` <span>Monkeys ${P.monkeys}</span>`:'')+(P.bowie?' <span>Bowie</span>':'');}
function fragDown(){if(mode!=='play'||P.downed||(P.frags||0)<=0||P.cookT!=null||P.busyT>0||FX.minigun>0||P.throwT>0)return;P.cookT=0;SND.pin();}
function fragUp(){if(P.cookT==null)return;const left=RULES.fragFuse-P.cookT;P.cookT=null;throwFrag(left,RULES.fragSpeed);}
function throwFrag(fuse,speed){P.frags--;updateEquip();const cp=Math.cos(P.pitch),fx=-Math.sin(P.yaw)*cp,fy=Math.sin(P.pitch),fz=-Math.cos(P.yaw)*cp;
  const m=new THREE.Mesh(fragGeo,fragMat);const g={m,x:P.x+fx*.45,y:1.45,z:P.z+fz*.45,vx:fx*speed,vy:fy*speed+(speed?3:0),vz:fz*speed,fuse};m.position.set(g.x,g.y,g.z);scene.add(m);grenades.push(g);
  if(speed){P.throwT=.45;SND.throw();}}
function placeClaymore(){if(mode!=='play'||P.downed||!P.claymoreOwned||P.claymores<=0||P.busyT>0)return;const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),x=P.x+fx*.7,z=P.z+fz*.7;if(!walkXZ(x,z)){SND.deny();return;}
  P.claymores--;updateEquip();const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=Math.atan2(fx,fz);
  const body=new THREE.Mesh(new THREE.BoxGeometry(.24,.14,.05),new THREE.MeshPhongMaterial({color:0x4a5636,shininess:10}));body.position.y=.13;body.rotation.x=-.2;g.add(body);
  for(const s of [-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.012,.12,.012),new THREE.MeshPhongMaterial({color:0x222222}));leg.position.set(s*.08,.05,-.02);g.add(leg);}
  const laser=new THREE.Mesh(new THREE.BoxGeometry(.004,.004,1.4),new THREE.MeshBasicMaterial({color:0xff2020,transparent:true,opacity:.0}));laser.position.set(0,.15,.72);g.add(laser);
  scene.add(g);claymores.push({g,laser,x,z,fx,fz,armT:.8,fireT:null});SND.pin();}
function blast(x,y,z,kind){SND.explode({x,z});shockRing(x,z,0xffb060);boomLight.position.set(x,y+.6,z);boomLight.intensity=4*AREA_FLASH;
  for(let i=0;i<46;i++)particles.push(part(new THREE.Vector3(x,y,z),Math.random()<.55?sparkMat:dustMat,rand(2,6.5),rand(.4,.9)));
  const rad=kind==='claymore'?RULES.claymoreRadius:kind==='monkey'?RULES.monkeyRadius:RULES.fragRadius,dmg=kind==='claymore'?RULES.claymoreDamage:kind==='monkey'?RULES.monkeyDamage:RULES.fragDamage;
  for(const q of zombies){if(q.dead)continue;const d=Math.hypot(q.x-x,q.z-z);if(d>rad)continue;if(walkXZ(q.x,q.z)&&walkXZ(x,z)&&!los(x,z,q.x,q.z))continue;
    damageZombie(q,dmg*(1-.7*d/rad),false,'splash',new THREE.Vector3(q.x,1,q.z));}
  // your own frag hurts you; claymores never do
  if(kind==='frag'){const d=Math.hypot(P.x-x,P.z-z);if(d<rad&&!P.downed)damagePlayer(RULES.fragSelf*(1-d/rad),x,z);}}
function updateEquipment(dt){
  if(boomLight.intensity>0)boomLight.intensity=Math.max(0,boomLight.intensity-dt*14*AREA_FLASH);
  if(P.cookT!=null){const was=Math.ceil(RULES.fragFuse-P.cookT);P.cookT+=dt;const left=RULES.fragFuse-P.cookT;if(Math.ceil(left)<was&&left>0)SND.tick();
    // cooked past the fuse: it goes off in your hand
    if(left<=0){P.cookT=null;P.frags--;updateEquip();blast(P.x,1.2,P.z,'frag');}
    else if(P.downed){P.cookT=null;throwFrag(left,0);}}
  if(P.throwT>0)P.throwT-=dt;
  vmFrag.visible=P.cookT!=null||P.throwT>.25;if(vmFrag.visible){const k=P.throwT>0?1-(P.throwT-.25)/.2:0;vmFrag.position.set(-.2+k*.15,-.2+k*.25,-.45-k*.4);}
  for(const g of grenades){g.fuse-=dt;g.vy-=9.8*dt;
    for(let i=0;i<3;i++){const st=dt/3;let nx=g.x+g.vx*st,ny=g.y+g.vy*st,nz=g.z+g.vz*st;
      if(solidAt(nx,g.y,g.z)){g.vx*=-.4;nx=g.x;}if(solidAt(nx,g.y,nz)){g.vz*=-.4;nz=g.z;}
      if(ny<.065||solidAt(nx,ny,nz)){if(g.vy<-1.2)SND.bounce(g);g.vy=g.vy<0?-g.vy*.32:-g.vy*.2;g.vx*=.65;g.vz*=.65;ny=Math.max(.065,g.y);}
      g.x=nx;g.y=ny;g.z=nz;}
    g.m.position.set(g.x,g.y,g.z);
    if(g.kind==='monkey'){if(!g.landed&&g.y<=.07&&Math.hypot(g.vx,g.vz)<.6&&Math.abs(g.vy)<1.5){g.landed=true;g.vx=g.vz=0;g.m.rotation.set(0,Math.atan2(P.x-g.x,P.z-g.z),0);}
      if(g.landed){g.clangT-=dt;const k=Math.abs(Math.sin(time*12));for(const a of g.m.userData.arms)a.arm.rotation.y=a.s*(.2+k*.9);if(g.clangT<=0){g.clangT=.25;const d=Math.hypot(g.x-P.x,g.z-P.z),ang=Math.atan2(g.x-P.x,g.z-P.z)+P.yaw;SND.clang(-Math.sin(ang)*.8,clamp(.5/(1+d*.2),.03,.35),g);}}
      else g.m.rotation.x+=dt*6;}
    else g.m.rotation.x+=dt*(Math.abs(g.vx)+Math.abs(g.vz))*4;
    if(g.fuse<=0){g.dead=true;scene.remove(g.m);blast(g.x,g.y+.1,g.z,g.kind==='monkey'?'monkey':'frag');}}
  for(let i=grenades.length-1;i>=0;i--)if(grenades[i].dead)grenades.splice(i,1);
  for(const c of claymores){if(c.armT>0){c.armT-=dt;continue;}c.laser.material.opacity=.35+.15*Math.sin(time*6);
    if(c.fireT==null){for(const q of zombies){if(q.dead||q.thief&&q.tstate==='flee')continue;const dx=q.x-c.x,dz=q.z-c.z,d=Math.hypot(dx,dz);if(d<RULES.claymoreRange&&d>.05&&(dx*c.fx+dz*c.fz)/d>.45){c.fireT=.15;SND.tick();break;}}}
    else{c.fireT-=dt;if(c.fireT<=0){c.dead=true;scene.remove(c.g);blast(c.x+c.fx*.4,.3,c.z+c.fz*.4,'claymore');}}}
  for(let i=claymores.length-1;i>=0;i--)if(claymores[i].dead)claymores.splice(i,1);}

/* ---------------- the cymbal monkey (maps\_zombiemode_weap_cymbal_monkey) ---------------- */
// From the repo: the box hands it out (player_give_cymbal_monkey), it is thrown from the tactical slot, its fuse is 8 s,
// and while it plays it is a point of interest (attract_to_origin / attractor_positions) that zombies walk to.
// Retail as I remember it: 3 to a box pick, Max Ammo refills them. Mine: blast radius 5 m and 3000 damage at the centre,
// and attracted zombies stand at the monkey instead of taking turns at its attractor positions.
const lureFlow=new Int32Array(W*H);let lureT=0;
function monkeyModel(){const g=new THREE.Group();const fur=new THREE.MeshPhongMaterial({color:0x6a4426,shininess:8}),face=new THREE.MeshPhongMaterial({color:0xd8b48a,shininess:8}),brass=new THREE.MeshPhongMaterial({color:0xd8a830,shininess:90,specular:0x886622});
  const body=new THREE.Mesh(new THREE.SphereGeometry(.09,12,10),fur);body.scale.set(1,1.25,.9);body.position.y=.11;g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.07,12,10),fur);head.position.y=.26;g.add(head);const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),face);muzzle.position.set(0,.245,.05);g.add(muzzle);
  for(const s of [-1,1]){const ear=new THREE.Mesh(new THREE.SphereGeometry(.025,8,6),face);ear.position.set(s*.07,.27,0);g.add(ear);}
  const fez=new THREE.Mesh(new THREE.CylinderGeometry(.03,.042,.05,12),new THREE.MeshPhongMaterial({color:0xa01818}));fez.position.y=.33;g.add(fez);
  const arms=[];for(const s of [-1,1]){const arm=new THREE.Group();arm.position.set(s*.08,.15,.02);const a=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.1,6),fur);a.rotation.z=Math.PI/2;a.position.x=s*.05;arm.add(a);
    const cym=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.008,16),brass);cym.rotation.z=Math.PI/2;cym.position.x=s*.105;arm.add(cym);g.add(arm);arms.push({arm,s});}
  g.userData.arms=arms;return g;}
function activeLure(){for(const g of grenades)if(g.kind==='monkey'&&g.landed&&walkXZ(g.x,g.z))return g;return null;}
function computeLureFlow(L){lureFlow.fill(1e9);const c=Math.floor(L.x),r=Math.floor(L.z);let h=0,t=0;lureFlow[ix(c,r)]=0;fq[t++]=ix(c,r);
  while(h<t){const i=fq[h++],cc=i%W,rw=(i/W)|0,d=lureFlow[i]+1;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nc=cc+dx,nr=rw+dz;if(!walkable(nc,nr))continue;const j=ix(nc,nr);if(lureFlow[j]>d){lureFlow[j]=d;fq[t++]=j;}}}}
function monkeyDown(){if(mode!=='play'||P.downed||(P.monkeys||0)<=0||P.cookT!=null||P.busyT>0||FX.minigun>0||P.throwT>0)return;P.monkeys--;updateEquip();
  const cp=Math.cos(P.pitch),fx=-Math.sin(P.yaw)*cp,fy=Math.sin(P.pitch),fz=-Math.cos(P.yaw)*cp;const m=monkeyModel();
  const g={m,kind:'monkey',x:P.x+fx*.45,y:1.45,z:P.z+fz*.45,vx:fx*RULES.monkeySpeed,vy:fy*RULES.monkeySpeed+3,vz:fz*RULES.monkeySpeed,fuse:RULES.monkeyFuse,clangT:0};m.position.set(g.x,g.y,g.z);scene.add(m);grenades.push(g);P.throwT=.45;SND.throw();}

/* ---------------- particles ---------------- */
const partGeo=new THREE.BoxGeometry(.05,.05,.05);const dirtMat=new THREE.MeshBasicMaterial({color:0x3a2c1c}),dustMat=new THREE.MeshBasicMaterial({color:0x8a8070});const bloodMat=new THREE.MeshBasicMaterial({color:0x6a0000}),sparkMat=new THREE.MeshBasicMaterial({color:0xffd080});
function blood(p,n){for(let i=0;i<n;i++)particles.push(part(p,bloodMat,rand(1,3.5),rand(.5,1.1)));}
function spark(p){for(let i=0;i<4;i++)particles.push(part(p,sparkMat,rand(1,3),.25));}
function part(p,mat,sp,life){const m=new THREE.Mesh(partGeo,mat);m.position.copy(p);scene.add(m);return {m,vx:rand(-1,1)*sp,vy:rand(.2,1.2)*sp,vz:rand(-1,1)*sp,life};}
function updateParticles(dt){for(const q of particles){q.life-=dt;q.vy-=9.8*dt;q.m.position.x+=q.vx*dt;q.m.position.y=Math.max(.02,q.m.position.y+q.vy*dt);q.m.position.z+=q.vz*dt;if(q.m.position.y<=.02){q.vx*=.5;q.vz*=.5;}}
  particles=particles.filter(q=>{if(q.life<=0){scene.remove(q.m);return false;}return true;});if(particles.length>260){particles.splice(0,particles.length-260).forEach(q=>scene.remove(q.m));}}
function updateProjectiles(dt){for(const p of projectiles){p.life-=dt;const step=p.vel.clone().multiplyScalar(dt);let hit=false;const n=4;
    for(let i=0;i<n&&!hit;i++){p.pos.addScaledVector(step,1/n);if(solidAt(p.pos.x,p.pos.y,p.pos.z))hit=true;for(const z of zombies){if(z.dead)continue;if(Math.hypot(z.x-p.pos.x,z.z-p.pos.z)<.45&&p.pos.y>z.y+.1&&p.pos.y<z.y+1.9){hit=true;break;}}}
    p.mesh.position.copy(p.pos);if(hit||p.life<=0){p.dead=true;explode(p);}}
  projectiles=projectiles.filter(p=>{if(p.dead){scene.remove(p.mesh);return false;}return true;});}
function explode(p){SND.explode(p.pos);scareCrows(p.pos.x,p.pos.z,12);const g=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0x80ff80,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));g.position.copy(p.pos);g.scale.set(3,3,1);scene.add(g);
  transient('blast',g,13);
  for(const z of zombies){if(z.dead)continue;const d=Math.hypot(z.x-p.pos.x,z.z-p.pos.z);if(d<p.splash)damageZombie(z,p.dmg*(1-d/p.splash*.5),false,'splash',null);}showHit(false);}

/* ---------------- player ---------------- */
function addPoints(n){if(n>0&&FX.double>0)n*=2;P.points+=n;if(n>0)P.scoreTotal+=n;const el=$('#points');el.firstChild.nodeValue=String(P.points);const s=document.createElement('span');s.className='pop'+(n<0?' neg':'');s.textContent=(n>0?'+':'')+n;s.style.animation='none';el.appendChild(s);transient('points',s,54);}
function spend(c){if(P.points<c){SND.deny();denyUntil=localClock.tick+24;$('#points').classList.add('deny');return false;}addPoints(-c);SND.buy();return true;}
function damagePlayer(n,fx,fz){if(P.downed||mode!=='play'||time<P.graceT)return;n*=RULES.dmgMult;
  if(P.hp-n<=0&&P.hp>1){P.hp=1;P.graceT=time+RULES.deathInvuln;}else P.hp-=n;
  P.lastHit=time;SND.hurt();if(fx!==undefined)hitArc(fx,fz);if(P.wa)P.wa.hit=0;if(P.hp<=0)goDown();}
function hitArc(fx,fz){const th=Math.atan2(-Math.sin(P.yaw),-Math.cos(P.yaw))-Math.atan2(fx-P.x,fz-P.z);const d=document.createElement('i');d.style.transform=`rotate(${th}rad)`;d.style.animation='none';$('#dmgdir').appendChild(d);transient('arc',d,66);}
function endLastStand(){if(!P.lastStand)return;P.lastStand=false;if(P.lsTemp){const i=P.weapons.findIndex(w=>w.id==='pistol');if(i>=0)P.weapons.splice(i,1);P.lsTemp=false;}
  P.cur=Math.max(0,Math.min(P.lsPrev??0,P.weapons.length-1));showGun();updateAmmo();}
function goDown(){if(P.perks.has('wind')){if(FX.minigun>0)endDeathMachine();P.downed=true;P.reviveT=4;P.perks.clear();if(P.weapons.length>2){P.weapons.length=2;if(P.cur>1)P.cur=0;showGun();updateAmmo();}P.maxHp=100;P.hp=1;renderPerks();$('#downed').hidden=false;
    // last stand: switch to a pistol (the Arc Pistol if you have it), lending a Service Pistol if you carry none
    P.lsPrev=P.cur;let li=P.weapons.findIndex(w=>w.id==='arc');if(li<0)li=P.weapons.findIndex(w=>w.id==='pistol');
    if(li<0){P.weapons.push(newWeapon('pistol'));li=P.weapons.length-1;P.lsTemp=true;}else P.lsTemp=false;P.cur=li;P.reloadT=0;P.swapT=.45;P.lastStand=true;showGun();updateAmmo();}
  else gameOver();}
function refreshDamageScreenEffect(immediate=false,clear=false){
  const vig=$('#vig'),base=P.downed?1:clamp((1-P.hp/P.maxHp)*1.1,0,.95);
  vig.style.opacity=clear?0:SalvoDamageFeedback.opacity(base,OPTIONS.damageScreenEffect);
  // Commit a preference/lifecycle change without advancing the game clock or
  // leaving the previous red tint in a CSS transition. Normal hits still fade.
  if(immediate)for(const animation of vig.getAnimations?.()||[])if(animation.transitionProperty==='opacity')animation.cancel();
}
function updatePlayer(dt){
  consumeActions();
  if(P.downed){P.reviveT-=dt;if(P.reviveT<=0){P.downed=false;P.hp=P.maxHp;$('#downed').hidden=true;endLastStand();}}
  if(!P.downed&&P.hp<P.maxHp*.35){P.hbT=(P.hbT||0)-dt;if(P.hbT<=0){P.hbT=.85;SND.heart();}}
  if(time-P.lastHit>3&&P.hp<P.maxHp&&!P.downed)P.hp=Math.min(P.maxHp,P.hp+P.maxHp*.9*dt);
  let mx=0,mz=0;if(keys.KeyW)mz-=1;if(keys.KeyS)mz+=1;if(keys.KeyA)mx-=1;if(keys.KeyD)mx+=1;if(isTouch){mx+=touchState.mx;mz+=touchState.my;}const pad=pollPad(dt);if(mode!=='play')return;if(pad){mx+=pad.mx;mz+=pad.mz;}
  const ml=Math.hypot(mx,mz);const wantSprint=(keys.ShiftLeft||keys.ShiftRight||(isTouch&&ml>.95)||(pad&&pad.sprint))&&mz<0&&P.ads<.3&&!P.downed;
  // BG_GetMaxSprintTime (zombies): 4000 ms, x perk_sprintMultiplier 2 with the sprint perk; a sprint needs player_sprintMinTime 1 s left to start; the meter refills 1:1
  const sprMax=4*(P.perks.has('stride')?2:1);P.sprintLeft??=sprMax;P.sprint=wantSprint&&(P.sprint?P.sprintLeft>0:P.sprintLeft>=1);
  P.sprintLeft=P.sprint?Math.max(0,P.sprintLeft-dt):Math.min(sprMax,P.sprintLeft+dt);P.sprMax=sprMax;
  P.mvx=ml>0?mx/Math.max(1,ml):0;P.mvz=ml>0?mz/Math.max(1,ml):0;if(P.stealT>0)P.stealT-=dt;let sp=P.downed||P.stealT>0?0:P.sprint?6.2:4.2;if(P.perks.has('stride'))sp*=P.sprint?1.2:1.12;
  // PM_CmdScale: speed x max(forward, back x player_backSpeedScale 0.7, |strafe| x player_strafeSpeedScale 0.8)
  if(ml>0){const f=-mz,r=mx;sp*=Math.min(1,Math.max(f>=0?f:-f*.7,Math.abs(r)*.8))/Math.min(1,ml);}sp*=1-P.ads*.4;
  if(ml>0){mx/=Math.max(1,ml);mz/=Math.max(1,ml);const sy=Math.sin(P.yaw),cy=Math.cos(P.yaw);const dx=(mx*cy+mz*sy)*sp*dt,dz=(-mx*sy+mz*cy)*sp*dt;slide(P,dx,dz,.3);
    P.bob+=dt*sp*1.9;P.stepT-=dt*sp;if(P.stepT<=0){P.stepT=P.sprint?2.6:2.3;SND.step();}}
  P.kickPitch*=Math.pow(.0015,dt);
  const adsT=adsHeld&&P.reloadT<=0&&P.busyT<=0&&!P.sprint?1:0;P.ads=lerp(P.ads,adsT,1-Math.pow(.0001,dt));camera.fov=OPTIONS.fov-14*P.ads;camera.updateProjectionMatrix();
  updateCamera(dt);updatePlayerModel(dt,ml>0&&!P.downed,sp);
  // weapon timers
  if(P.fireCD>0)P.fireCD-=dt;if(P.swapT>0)P.swapT-=dt;if(P.knifeT>0)P.knifeT-=dt;
  if(P.reloadT>0){P.reloadT-=dt;if(P.reloadT<=0)finishReload();}
  if(P.busyT>0){P.busyT-=dt;if(P.busyT<=0&&P.busyFn){const f=P.busyFn;P.busyFn=null;f();}}
  const w=curW();if(w&&(!P.downed||P.lastStand)&&P.reloadT<=0&&P.swapT<=0&&P.knifeT<=0&&P.busyT<=0&&!P.sprint&&P.cookT==null&&!(P.throwT>0)){const s=wStats(w);if(fireHeld&&P.fireCD<=0&&(s.auto||firePressed))shoot();}
  firePressed=false;
  // viewmodel
  P.recoil=Math.max(0,P.recoil-dt*9);muzzleLight.intensity=Math.max(0,muzzleLight.intensity-dt*30*NEAR_FLASH);flashSprite.material.opacity=Math.max(0,flashSprite.material.opacity-dt*25);
  const spec=gunHolder.children[0]?.userData||{},hip=new THREE.Vector3(...(spec.hip||[.2,-.19,-.5])),ads=new THREE.Vector3(...(spec.ads||[0,-.118,-.34]));const pos=hip.lerp(ads,P.ads);
  if(!OPTIONS.reduceMotion){pos.x+=Math.cos(P.bob)*.012*(1-P.ads);pos.y+=Math.abs(Math.sin(P.bob))*.012*(1-P.ads);}pos.z+=P.recoil*.05;
  let rx=P.recoil*.08,drop=0;if(P.reloadT>0){const k=1-P.reloadT/P.reloadTotal;drop=Math.sin(k*Math.PI)*.18;rx-=Math.sin(k*Math.PI)*.6;}
  if(P.swapT>0)drop=P.swapT*.5;if(P.busyT>0)drop=.4;if(P.sprint){rx-=.35;pos.x-=.04;}if(P.downed)drop=.25;
  vm.position.set(pos.x,pos.y-drop,pos.z);vm.rotation.set(rx,(P.sprint?.5:0)+.07*(1-P.ads),-.03*(1-P.ads));
  const g=gunHolder.children[0];flashSprite.position.fromArray(g?.userData.muzzlePoint||[0,.02,g?g.userData.muzzle:-.4]);
  knifeG.visible=P.knifeT>0;if(P.knifeT>0){const k=1-P.knifeT/.55;knifeG.position.set(.15-k*.25,-.18+Math.sin(k*Math.PI)*.08,-.35-Math.sin(k*Math.PI)*.15);knifeG.rotation.set(-.3,.6-k*1.6,-.4);vm.position.y-=.25;}
  refreshDamageScreenEffect();$('#hpbar i').style.width=(P.downed?0:clamp(P.hp/P.maxHp,0,1)*100)+'%';}

/* ---------------- interaction ---------------- */
let KEY=isTouch?'Tap Use':'Press F',HOLD=isTouch?'Hold Use':'Hold F';
function interactables(){const L=[];
  for(const d of doors)if(!d.open)L.push({x:d.cx,z:d.cz,r:2.5,text:`${KEY} to open the door to the ${ZONE_NAMES[doorTarget(d)]}`,cost:d.cost,act(){if(spend(d.cost))openDoor(d);}});
  for(const w of windows)if(zones[w.zone]&&w.boards<RULES.boards&&!zombies.some(q=>q.win===w&&q.state==='climb'&&!q.dead))L.push({x:w.use.x,z:w.use.z,r:1.7,hold:true,text:`${HOLD} to rebuild the barrier`,act(){if(time-lastRepair>(P.perks.has('hands')?.3:.6)){lastRepair=time;repairBoard(w);}}});
  const busyDM=FX.minigun>0;
  for(const b of wallbuys){if(busyDM){L.push({x:b.x,z:b.z,r:1.5,text:'Put the Death Machine down first'});continue;}const has=P.weapons.find(w=>w.id===b.w);const cost=has?(has.upg?4500:Math.round(b.def.cost/2)):b.def.cost;
    L.push({x:b.x,z:b.z,r:1.5,text:has?`${KEY} to buy ammo for the ${b.def.name}`:`${KEY} to buy the ${b.def.name}`,cost,act(){if(has&&has.res>=wStats(has).res)return;if(spend(cost)){if(has){has.res=wStats(has).res;updateAmmo();}else giveWeapon(b.w,false);}}});}
  for(const e of equipBuys){if(busyDM){L.push({x:e.x,z:e.z,r:1.5,text:'Put the Death Machine down first'});continue;}
    if(e.id==='frag'){if(P.frags>=RULES.fragMax)L.push({x:e.x,z:e.z,r:1.5,text:'Your grenades are full'});else L.push({x:e.x,z:e.z,r:1.5,text:`${KEY} to buy Frag Grenades`,cost:e.cost,act(){if(spend(e.cost)){P.frags=RULES.fragMax;updateEquip();}}});}
    else if(e.id==='claymore'){if(P.claymoreOwned)L.push({x:e.x,z:e.z,r:1.5,text:'You have the Claymores: 2 more every round'});else L.push({x:e.x,z:e.z,r:1.5,text:`${KEY} to buy Claymores`,cost:e.cost,act(){if(spend(e.cost)){P.claymoreOwned=true;P.claymores=RULES.claymoreMax;updateEquip();}}});}
    else{if(P.bowie)L.push({x:e.x,z:e.z,r:1.5,text:'You have the Bowie Knife'});else L.push({x:e.x,z:e.z,r:1.5,text:`${KEY} to buy the Bowie Knife`,cost:e.cost,act(){if(spend(e.cost)){P.bowie=true;updateEquip();announceSmall('BOWIE KNIFE');}}});}}
  for(const m of machines){const p=m.p;if(P.perks.has(m.id))continue;if(busyDM){L.push({x:m.x,z:m.z,r:1.6,text:'Put the Death Machine down first'});continue;}
    if(!p.noPower&&!power.on){L.push({x:m.x,z:m.z,r:1.6,text:`The power must be on for ${p.name}`});continue;}
    if(m.id==='wind'&&P.winds>=3){L.push({x:m.x,z:m.z,r:1.6,text:'Quick Revive is sold out'});continue;}
    L.push({x:m.x,z:m.z,r:1.6,text:`${KEY} to buy ${p.name}: ${p.desc}`,cost:p.cost,act(){if(P.busyT>0)return;if(spend(p.cost)){P.busyT=1.6;P.busyFn=()=>{P.perks.add(m.id);if(m.id==='tonic'){P.maxHp=250;P.hp=250;}if(m.id==='wind')P.winds++;renderPerks();};}}});}
  if(crate.state==='idle'){const cc=FX.firesale>0?10:950;L.push({x:crate.x,z:crate.z+crate.dz,r:1.7,text:`${KEY} to open the Mystery Crate${FX.firesale>0?' (Fire Sale)':''}`,cost:cc,act(){if(spend(cc))openCrate();}});}
  else if(crate.state==='offer')L.push({x:crate.x,z:crate.z+crate.dz,r:1.7,text:`${KEY} to take the ${crate.pick==='monkey'?'Cymbal Monkeys':WEAPONS[crate.pick].name}`,act(){if(crate.pick==='monkey'){P.monkeys=RULES.monkeyCount;P.monkeyOwned=true;updateEquip();}else giveWeapon(crate.pick,false);closeCrate();}});
  if(!power.on)L.push({x:power.x,z:power.z,r:1.5,text:`${KEY} to turn on the power`,act:turnOnPower});
  if(!power.on)L.push({x:trap.x,z:trap.z,r:1.4,text:'The power must be on for the fire trap'});
  else if(trap.on>0)L.push({x:trap.x,z:trap.z,r:1.4,text:'The fire trap is burning'});
  else if(trap.cool>0)L.push({x:trap.x,z:trap.z,r:1.4,text:`The fire trap is cooling down (${Math.ceil(trap.cool)} s)`});
  else L.push({x:trap.x,z:trap.z,r:1.4,text:`${KEY} to light the fire trap`,cost:trap.cost,act(){if(spend(trap.cost)){trap.on=20;SND.boom();}}});
  const w=curW();if(power.on&&w&&!w.upg&&P.busyT<=0&&!busyDM)L.push({x:bench.x,z:bench.z,r:1.7,text:`${KEY} to upgrade the ${WEAPONS[w.id].name}${FX.bonfire>0?' (Bonfire Sale)':''}`,cost:FX.bonfire>0?1000:5000,act(){if(spend(FX.bonfire>0?1000:5000)){const cw=curW();P.busyT=3.2;P.reloadT=0;bench.busy=3.2;SND.power();P.busyFn=()=>{cw.upg=true;const s=wStats(cw);cw.mag=s.mag;cw.res=s.res;showGun();updateAmmo();announce(s.name.toUpperCase());};}}});
  else if(!power.on)L.push({x:bench.x,z:bench.z,r:1.7,text:'The power must be on to use the Upgrade Bench'});
  return L;}
let lastRepair=0;
function updateInteract(){const pr=$('#prompt');if(P.downed||P.busyT>0){pr.textContent='';usePressed=false;return;}
  const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw);let best=null,bs=1e9;
  for(const it of interactables()){const dx=it.x-P.x,dz=it.z-P.z,d=Math.hypot(dx,dz);if(d>it.r)continue;const dot=d<.6?1:(dx*fx+dz*fz)/d;if(dot<.15)continue;const sc=d-dot;if(sc<bs){bs=sc;best=it;}}
  if(best){pr.innerHTML='';pr.append(best.text);if(best.cost!=null){const s=document.createElement('span');s.className='cost';s.textContent=`  [Cost: ${best.cost}]`;pr.append(s);}
    if(best.act&&(usePressed||(best.hold&&useHeld)))best.act();}else pr.textContent='';
  usePressed=false;}
function doorTarget(d){const here=zoneOf[ix(Math.floor(P.x),Math.floor(P.z))];const z=d.opens.find(z=>z!==here&&!zones[z]);return z==null?d.opens.find(z=>z!==here)??d.opens[0]:z;}
function openDoor(d){const to=doorTarget(d);d.open=true;for(const [c,r] of d.cells){grid[ix(c,r)]=FLOOR;zoneOf[ix(c,r)]=to;}for(const z of d.opens)zones[z]=true;d.sign.visible=false;d.anim=0.0001;announceSmall(ZONE_NAMES[to]);}
function turnOnPower(){power.on=true;SND.power();announce('POWER ON');facility.power(true);
  for(const m of machines){m.panel.material.color.setHex(0xffffff);m.glow.material.opacity=.55;}bench.strip.material.color.setHex(0xb080ff);bench.glow.material.opacity=.5;}
function openCrate(){crate.state='rolling';crate.t=0;crate.cycleT=0;crate.uses++;SND.powerup();crate.label.visible=false;}
function closeCrate(){crate.state='idle';crate.disp.clear();crate.label.visible=FX.firesale<=0;}
function moveCrate(i){const from=CRATE_SPOTS[crate.spot],to=CRATE_SPOTS[i];from.cells.forEach(([c,r])=>prop[ix(c,r)]=0);to.cells.forEach(([c,r])=>prop[ix(c,r)]=1);
  crate.spot=i;crate.x=to.x;crate.z=to.z;crate.dz=to.dz;crate.uses=0;crate.g.position.set(to.x,0,to.z);crate.g.rotation.y=to.dz<0?Math.PI:0;closeCrate();}
const CRATE_POOL=[['smg',2],['shotgun',2],['rifle',2],['lmg',2],['marksman',2],['carbine',1],['arc',1],['monkey',1]];
function cratePick(excl){const pool=CRATE_POOL.filter(([id])=>!excl.includes(id));let tot=pool.reduce((s,p)=>s+p[1],0),r=Math.random()*tot;for(const [id,w] of pool){r-=w;if(r<=0)return id;}return pool[0][0];}
function updateCrate(dt){crate.lid.rotation.x=lerp(crate.lid.rotation.x,crate.state==='idle'?0:-1.6,1-Math.pow(.001,dt));
  if(crate.state==='rolling'){crate.t+=dt;crate.cycleT-=dt;const rate=.06+crate.t*.06;if(crate.cycleT<=0){crate.cycleT=rate;const ids=Object.keys(WEAPONS).filter(i=>i!=='pistol'&&i!=='deathmachine').concat(['monkey']);setDisp(ids[Math.random()*ids.length|0]);}
    crate.disp.position.y=.8+Math.min(1,crate.t/3.8)*.5;if(crate.t>=4){const other=1-crate.spot;
      if(crate.uses>=4&&FX.firesale<=0&&Math.random()<.3&&zones[CRATE_SPOTS[other].zone]){crate.state='bye';crate.t=0;crate.disp.clear();const bye=textSprite(['Bye bye!'],{size:70,color:'#e8d8b0',scale:.5});crate.disp.add(bye);
        P.points+=950;$('#points').firstChild.nodeValue=String(P.points);SND.bye();}
      else{crate.pick=cratePick(P.weapons.map(w=>w.id).concat((P.monkeys||0)>=RULES.monkeyCount?['monkey']:[]));setDisp(crate.pick);crate.state='offer';crate.t=0;}}}
  else if(crate.state==='bye'){crate.t+=dt;if(crate.t>2.5){crate.g.position.y=(crate.t-2.5)*(crate.t-2.5)*3;}if(crate.t>4.5){moveCrate(1-crate.spot);announce('THE CRATE HAS MOVED');}}
  else if(crate.state==='offer'){crate.t+=dt;crate.disp.position.y=1.3-Math.max(0,crate.t-7)/5*.5;if(crate.t>12)closeCrate();}
  if(crate.disp.children[0])crate.disp.children[0].rotation.y+=dt*1.5;}
function setDisp(id){crate.disp.clear();const g=id==='monkey'?monkeyModel():gunModel(id,false).clone();g.scale.setScalar(id==='monkey'?1.8:1.6);if(id==='monkey')g.position.y=-.25;crate.disp.add(g);}
function updateWorld(dt){updateTrap(dt);updateSpecials(dt);updateEquipment(dt);updateShafts();updateDust();updateAmbience(dt);for(const d of doors){if(d.anim>0&&d.anim<1){d.anim=Math.min(1,d.anim+dt*1.2);d.mesh.position.y=1.6+d.anim*3.4;if(d.vis)d.vis.position.y=d.anim*3.4;if(d.anim>=1){d.mesh.visible=false;if(d.vis)d.vis.visible=false;}}}
  power.lever.rotation.x=lerp(power.lever.rotation.x,power.on?-.9:.9,1-Math.pow(.01,dt));
  for(const L of roomLights){L.flick+=dt;const n=fbm1(L.flick*3.1+L.x*7.3);const f=(power.on?(Math.random()<.004?.6:.94+n*.06):(.8+n*.2))*(R.special==='thief'&&R.phase==='active'?.5:1);L.l.intensity=L.base*f*BRIGHT;if(L.fx){const u=L.fx.userData;u.sy??=L.fx.scale.y;L.fx.scale.y=u.sy*(.85+n*.3);}}
  for(const m of machines){if(power.on||m.p.noPower)m.glow.material.opacity=.45+Math.sin(time*2+m.x)*.1;
    if(m.mats){const k=power.on||m.p.noPower?.34+Math.sin(time*2+m.x)*.04:.04;for(const mt of m.mats)mt.emissiveIntensity=lerp(mt.emissiveIntensity,k,Math.min(1,dt*3));}}
  if(bench.busy>0){bench.busy-=dt;bench.glow.material.opacity=.5+Math.sin(time*20)*.3;}
  updateBoards(dt);updateCrate(dt);}

/* ---------------- rounds ---------------- */
function startRound(){returnCrows();R.round++;R.special=R.round===R.nextThief?'thief':null;R.toSpawn=zombieCount(R.round);R.health=zombieHealth(R.round);R.moveSpeed=R.round===1?1:(R.round-1)*RULES.moveMult;
  if(R.round>1){if(R.spawnDelay>RULES.spawnDelayMin)R.spawnDelay=R.spawnDelay*.95;if(R.spawnDelay<RULES.spawnDelayMin)R.spawnDelay=RULES.spawnDelayMin;}
  R.drops=0;R.repairPts=0;R.phase='active';R.spawnT=1;drawRound(R.round,true);SND.roundStart();$('#roundc').classList.remove('over');
  if(R.special==='thief'){R.toSpawn=0;R.thiefT=2;R.nextThief=R.round+randInt(...RULES.thiefEvery);showRoundMsg(`Round ${R.round}: the Thief`,'He is after your guns',4,'start thief');}
  else showRoundMsg(`Round ${R.round}`,R.round===1?'Hold the sublevel':'They are coming',3.2,'start');
  planSpecial();
  if(R.round>1)P.frags=Math.min(RULES.fragMax,(P.frags||0)+RULES.fragRound);if(P.claymoreOwned)P.claymores=RULES.claymoreMax;updateEquip();}
function endRound(){completedRounds=R.round;if(OPTIONS.rounds>0&&completedRounds>=OPTIONS.rounds){finishRun('completed');return;}R.phase='between';R.between=RULES.between;SND.roundEnd();const c=$('#roundc');c.classList.remove('flash');void c.offsetWidth;c.classList.add('flash','over');showRoundMsg(`Round ${R.round} survived`,'Rebuild the windows, spend your points',5,'end');}
function updateRounds(dt){if(R.phase==='between'){const was=Math.ceil(R.between);R.between-=dt;const now=Math.ceil(R.between);
    if(now!==was&&now<=3&&now>0)SND.tick();roundBanner();if(R.between<=0)startRound();return;}
  if(R.phase!=='active')return;if(R.special==='thief'&&R.thiefT>0){R.thiefT-=dt;if(R.thiefT<=0&&!spawnThief())R.thiefT=1;return;}R.spawnT-=dt;trySpecial();if(R.toSpawn>0&&aliveCount()<RULES.aiLimit&&R.spawnT<=0){if(spawnZombie()){R.toSpawn--;R.spawnT=R.spawnDelay;}}
  if(R.toSpawn<=0&&aliveCount()===0)endRound();}

/* ---------------- HUD ---------------- */
const rc=$('#roundc'),rg=rc.getContext('2d');
function drawRound(n,flash){rg.clearRect(0,0,rc.width,rc.height);rg.lineCap='round';
  if(n<=5){const strokes=Math.min(n,4);for(let i=0;i<strokes;i++)brush(40+i*52,30,40+i*52+rand(-6,6),190);if(n===5)brush(16,170,250,48);}
  else{rg.fillStyle='#b5141c';rg.font="190px 'Rubik Dirt',Impact,sans-serif";rg.textBaseline='bottom';rg.fillText(String(n),8,214);}
  if(flash){rc.classList.remove('flash');void rc.offsetWidth;rc.classList.add('flash');}}
function brush(x0,y0,x1,y1){for(let k=0;k<5;k++){rg.strokeStyle=`rgba(${150+k*12},${14+k*2},${20},${.5+k*.1})`;rg.lineWidth=20-k*3;rg.beginPath();rg.moveTo(x0+rand(-3,3),y0+rand(-3,3));rg.quadraticCurveTo((x0+x1)/2+rand(-8,8),(y0+y1)/2+rand(-8,8),x1+rand(-3,3),y1+rand(-3,3));rg.stroke();}}
function updateAmmo(){const w=curW();if(!w){$('#weapon').textContent='';return;}const s=wStats(w);$('#weapon').textContent=s.name;const a=$('#ammo');a.querySelector('.mag').textContent=w.mag;a.querySelector('.res').textContent='/ '+w.res;a.classList.toggle('low',w.mag<=Math.ceil(s.mag*.25));}
function renderPerks(){const el=$('#perks');el.innerHTML='';for(const id of P.perks){const p=PERKS[id];const d=document.createElement('div');d.className='perk';d.style.background=p.color;d.textContent=p.ab;d.title=p.name;el.appendChild(d);}}
let hitT=0;function showHit(kill){const h=$('#hit');h.classList.add('on');h.classList.toggle('kill',kill);hitT=.12;}
// round banner (big chalk text) plus the intermission countdown under it
let roundMsgT=0;function showRoundMsg(t,sub,dur,kind){const el=$('#roundmsg');el.querySelector('b').textContent=t;el.querySelector('span').textContent=sub;el.className='show '+kind;roundMsgT=dur;}
function roundBanner(){const el=$('#nextround');if(R.phase==='between'&&mode==='play'){el.hidden=false;el.textContent=`${R.round===0?'First round':'Next round'} in ${Math.max(1,Math.ceil(R.between))}`;el.classList.toggle('soon',R.between<=3);}else el.hidden=true;}
function announce(t){const a=$('#announce');a.textContent=t;a.classList.add('show');announceT=2.4;}
function announceSmall(t){announce(t.toUpperCase());}
let timerKey='';function updateHUD(dt){if(roundMsgT>0){roundMsgT-=dt;if(roundMsgT<=0)$('#roundmsg').className='';}roundBanner();
  // zinfo (mods/zinfo): hold Tab, or Back on a controller, for zombies alive and left this round (alive + not yet spawned)
  {const zi=$('#zinfo'),on=keys.Tab||PAD.back;zi.hidden=!on;if(on){const alive=aliveCount();zi.textContent=`Alive ${alive} · Left this round ${alive+Math.max(0,R.toSpawn)}`;}}
  {const sb=$('#sprbar');const k=P.sprMax?P.sprintLeft/P.sprMax:1;sb.style.opacity=k<.999?1:0;sb.firstChild.style.width=(k*100)+'%';}if(hitT>0){hitT-=dt;if(hitT<=0)$('#hit').classList.remove('on');}if(announceT>0){announceT-=dt;if(announceT<=0)$('#announce').classList.remove('show');}
  const k=`${Math.ceil(FX.insta)}|${Math.ceil(FX.double)}|${Math.ceil(FX.minigun)}|${Math.ceil(FX.firesale)}|${Math.ceil(FX.bonfire)}`;if(k!==timerKey){timerKey=k;const el=$('#timers');el.innerHTML='';[['insta','Insta-Kill'],['double','Double Points'],['minigun','Death Machine'],['firesale','Fire Sale'],['bonfire','Bonfire Sale']].forEach(([id,n])=>{if(FX[id]>0){const d=document.createElement('div');d.className='timer'+(FX[id]<5?' blink':'');d.textContent=`${n} ${Math.ceil(FX[id])}`;el.appendChild(d);}});}
  $('#cross').classList.toggle('ads',P.ads>.6);const w=curW();const sp=w?wStats(w).spread*(P.sprint?2:1)*900+6:8;
  const c=$('#cross');c.children[0].style.top=-(sp+9)+'px';c.children[1].style.top=sp+'px';c.children[2].style.left=-(sp+9)+'px';c.children[3].style.left=sp+'px';}

/* ---------------- flow control ---------------- */
function resetGame(){localClock.reset();zAudioClear();clearTransients();for(const z of zombies)scene.remove(z.g);zombies=[];for(const p of powerups)scene.remove(p.g);powerups=[];for(const p of projectiles)scene.remove(p.mesh);projectiles=[];for(const q of particles)scene.remove(q.m);particles=[];
  for(const w of windows){w.boards=RULES.boards;w.spots=[null,null,null];w.meshes.forEach(placeBoard);}
  for(const d of doors){d.open=false;d.anim=0;d.mesh.visible=true;d.mesh.position.y=1.6;if(d.vis){d.vis.visible=true;d.vis.position.y=0;}d.sign.visible=true;for(const [c,r] of d.cells){grid[ix(c,r)]=DOOR;zoneOf[ix(c,r)]=-1;}}
  zones[0]=true;zones[1]=zones[2]=zones[3]=false;trap.on=0;trap.cool=0;power.on=false;facility.power(false);
  for(const m of machines){m.panel.material.color.setHex(m.p.noPower?0xffffff:0x333333);m.glow.material.opacity=m.p.noPower?.5:0;}bench.strip.material.color.setHex(0x221a2a);bench.glow.material.opacity=0;moveCrate(0);
  Object.assign(P,{x:7.5,z:19.5,yaw:-Math.PI/2,pitch:0,hp:100,maxHp:100,lastHit:-99,graceT:0,sprintLeft:4,lastStand:false,lsTemp:false,points:RULES.startPoints,scoreTotal:RULES.startPoints,kills:0,heads:0,winds:0,downed:false,weapons:[],cur:0,ads:0,reloadT:0,swapT:0,fireCD:0,knifeT:0,busyT:0,busyFn:null,kickPitch:0});
  P.perks=new Set();renderPerks();$('#downed').hidden=true;refreshDamageScreenEffect(true);
  for(const g of grenades)scene.remove(g.m);grenades.length=0;for(const c of claymores)scene.remove(c.g);claymores.length=0;Object.assign(P,{frags:RULES.fragStart,claymores:0,claymoreOwned:false,monkeys:0,monkeyOwned:false,bowie:false,cookT:null,throwT:0});updateEquip();
  fires.forEach(f=>f.flames.forEach(s=>scene.remove(s)));fires.length=0;napalmLight.intensity=0;P.deafT=0;
  Object.assign(R,{special:null,roundSpecial:null,specialDone:false,nextNapalm:randInt(...RULES.napalmFirst),nextSonic:randInt(...RULES.sonicFirst),thiefT:0,thiefLoot:[],nextThief:randInt(...RULES.thiefFirst),round:0,phase:'between',between:3,toSpawn:0,spawnT:0,spawnDelay:RULES.spawnDelay,drops:0,scoreToDrop:RULES.startPoints+RULES.dropInc,dropInc:RULES.dropInc,repairPts:0,bag:[]});FX.insta=FX.double=FX.minigun=FX.firesale=FX.bonfire=0;P.dmSaved=null;
  giveWeapon('pistol',false);$('#points').firstChild.nodeValue=String(P.points);rg.clearRect(0,0,rc.width,rc.height);}
function startGame(){if(disposed)return;beginRun();initAudio();if(master)master.gain.value=.55*OPTIONS.volume*OPTIONS.sfx;if(AC&&AC.state==='suspended')AC.resume();resetGame();mode='play';$('#menu').hidden=true;$('#over').hidden=true;$('#pause').hidden=true;$('#hud').hidden=false;$('#touch').hidden=!isTouch;
  if(!isTouch&&canvas.requestPointerLock){try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(e){}}}
function pauseGame(){if(mode!=='play')return;controlHint();zAudioClear();zAudioControls();damageScreenControls();refreshDamageScreenEffect(true);mode='paused';localClock.setPaused(true);document.body.dataset.session='paused';pauseSince=performance.now();clearControls();$('#pause').hidden=false;$('#pauseCamera').textContent=OPTIONS.perspective==='first'?'Camera: First person':'Camera: Over shoulder';try{document.exitPointerLock?.();}catch(e){}if(AC)AC.suspend().catch(()=>{});$('#resumeBtn').focus();}
function resumeGame(){if(mode!=='paused')return;mode='play';localClock.setPaused(false);last=performance.now();document.body.dataset.session='play';clearControls();$('#pause').hidden=true;if(AC&&AC.state==='suspended')AC.resume().catch(()=>{});if(!isTouch&&canvas.requestPointerLock){try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(e){}}}
function gameOver(){finishRun('overrun');}
function quitToMenu(){leaveRun();}
function showBest(){const b=store.get('best',0);$('#best').textContent=b?`Best on this device: round ${b}.`:'';}
$('#startBtn').addEventListener('click',startGame);$('#againBtn').addEventListener('click',startGame);$('#resumeBtn').addEventListener('click',resumeGame);$('#quitBtn').addEventListener('click',quitToMenu);

/* ---------------- main loop ---------------- */
function stepGame(){if(mode!=='play'||!localClock.beginTick())return;const dt=localClock.dt;time=localClock.tick/localClock.hz;updatePlayer(dt);if(mode!=='play')return;updateDelayedActions();if(mode!=='play')return;updateTracers(dt);updateCrows(dt);updateZombies(dt);updateRounds(dt);if(mode!=='play')return;updateProjectiles(dt);updatePowerups(dt);updateParticles(dt);updateWorld(dt);updateInteract();updateTransients();updateHUD(dt);drawMinimap();zAudioRender();}
let last=performance.now(),menuT=0,frameRequest=0;
function frame(now){if(disposed)return;frameRequest=requestAnimationFrame(frame);if(document.hidden){last=now;localClock.accumulator=0;return;}const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.05,elapsed);last=now;
  if(mode==='play')localClock.advance(elapsed,stepGame);
  else if(mode==='menu'){menuT+=dt;camera.position.set(7.5+Math.sin(menuT*.1)*1.5,1.62,21.5);camera.rotation.set(-.05,-Math.PI/2+.9+Math.sin(menuT*.13)*.5,0);camera.fov=72;camera.updateProjectionMatrix();updateWorld(dt);}
  if(mode==='paused'||mode==='over')menuPad();
  if(mode==='menu'||mode==='over'||OPTIONS.perspective==='first')PM.root.visible=false;if(mode==='play')adapterHUD();
  renderer.clear();renderer.render(scene,camera);if(OPTIONS.perspective==='first'&&(mode==='play'||mode==='paused')){renderer.clearDepth();renderer.render(vmScene,vmCam);}}
frameRequest=requestAnimationFrame(frame);

// Uses the local simulation clock. No browser timers or cross-frame event queue.
const zCaptionState=new SalvoSoundCaptions.Captions(SalvoZombieAudio.specs);
const zCueState=new SalvoSoundCaptions.Captions(SalvoZombieAudio.specs,0);
const zAudioForward=new THREE.Vector3();
let zCaptionText='',zCueMarkup='';
function zAudioNow(){return localClock.tick*1000/localClock.hz;}
function zAudioAllowed(){return mode==='play'&&!disposed&&!document.hidden;}
function zAudioClear(){zCaptionState.clear();zCueState.clear();zAudioRender();}
function zAudioAt(kind,pos,gain){
 const sound=SalvoZombieAudio.spatial(kind,pos,P,gain);if(!sound)return null;
 sound.occlusion=SalvoZombieAudio.occlusion(grid,W,H,pos,P);
 sound.level*=sound.occlusion.gain;sound.cutoff=sound.occlusion.cutoff;
 // Preserve the existing sound calls (and their random draws) even when the
 // muffle drops below cue audibility. Presentation options never change RNG.
 if(zAudioAllowed()&&sound.bearing!==null&&sound.level>=.03){
  const now=zAudioNow();
  if(OPTIONS.soundSubtitles)zCaptionState.add(kind,sound.bearing,now);
  if(OPTIONS.visualSoundEffects)zCueState.add(kind,sound.bearing,now);
 }
 return sound;
}
function zAudioRender(){
 const now=zAudioNow(),allowed=zAudioAllowed();
 camera.getWorldDirection(zAudioForward);const heading=Math.atan2(zAudioForward.x,-zAudioForward.z);
 zCueState.prune(now);
 const lines=allowed&&OPTIONS.soundSubtitles?zCaptionState.lines(now,heading):[];
 const text=lines.join('\n'),captions=$('#zSoundSubtitles');captions.hidden=!lines.length;
 if(text!==zCaptionText){zCaptionText=text;[...captions.children].forEach((el,i)=>{el.textContent=lines[i]||'';el.hidden=!lines[i];});}
 const markup=allowed&&OPTIONS.visualSoundEffects?SalvoZombieAudio.markup(zCueState.events,heading,now):'',cues=$('#zSoundCues');cues.hidden=!markup;
 if(markup!==zCueMarkup){zCueMarkup=markup;cues.querySelector('svg').innerHTML=markup;}
}
function zAudioControls(){
 document.body.dataset.soundSubtitles=String(OPTIONS.soundSubtitles);
 for(const [id,key,name] of [['zCaptionToggle','soundSubtitles','Sound captions'],['zCueToggle','visualSoundEffects','Visualize sound effects']]){
  const el=$('#'+id);el.setAttribute('aria-pressed',String(OPTIONS[key]));el.textContent=name+': '+(OPTIONS[key]?'On':'Off');
 }
}
for(const [id,key] of [['zCaptionToggle','soundSubtitles'],['zCueToggle','visualSoundEffects']])$('#'+id).onclick=()=>{
 OPTIONS[key]=!OPTIONS[key];(key==='soundSubtitles'?zCaptionState:zCueState).clear();zAudioRender();zAudioControls();host('settings',{[key]:OPTIONS[key]});
};
addEventListener('pagehide',zAudioClear);

// SALVO lifecycle and presentation adapter. Gameplay stays in this supplied
// local runtime; the parent never treats these scores as server results.
let hostToken='',hostReady=false,disposed=false,completedRounds=0,runNumber=0,reported=false,hostPad=null,pauseSince=0;
const salvoWeaponTemplates={};
function readPads(){return hostPad?[hostPad]:[];}
async function installWeapons(weapons){
  const textures={};await Promise.all(Object.entries(weapons?.textures||{}).map(([key,spec])=>new Promise(resolve=>{
    new THREE.TextureLoader().load(spec.url,t=>{t.colorSpace=THREE.SRGBColorSpace;t.repeat.fromArray(spec.repeat);[t.wrapS,t.wrapT]=spec.wrap;textures[key]=t;resolve();},undefined,resolve);
  })));
  if(disposed){Object.values(textures).forEach(t=>t.dispose());return;}
  for(const [id,spec] of Object.entries(weapons?.models||{})){
    if(!WEAPONS[id]||!Array.isArray(spec.parts))continue;
    const group=new THREE.Group();
    for(const p of spec.parts){
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(p.p,3));
      if(p.n)geometry.setAttribute('normal',new THREE.BufferAttribute(p.n,3));else geometry.computeVertexNormals();
      if(p.uv)geometry.setAttribute('uv',new THREE.BufferAttribute(p.uv,2));
      if(p.c)geometry.setAttribute('color',new THREE.BufferAttribute(p.c,3));if(p.i)geometry.setIndex(new THREE.BufferAttribute(p.i,1));
      // Classic exports packed linear RGB. Avoid interpreting these bytes as CSS hex.
      const color=new THREE.Color().setHex(p.color,THREE.LinearSRGBColorSpace);
      const mesh=new THREE.Mesh(geometry,new THREE.MeshPhongMaterial({color,map:textures[p.map]||null,vertexColors:!!p.c,shininess:p.hand?4:35}));mesh.userData.hand=!!p.hand;group.add(mesh);
    }
    group.userData={muzzle:spec.muzzle[2],muzzlePoint:spec.muzzle,hip:spec.hip,ads:spec.ads};salvoWeaponTemplates[id]=group;
  }
}
function salvoGunModel(id,upg){
  const template=salvoWeaponTemplates[id];if(!template)return null;
  const g=template.clone();if(upg)g.traverse(o=>{if(o.isMesh&&!o.userData.hand){o.material=o.material.clone();o.material.emissive.setHex(0x29183f);}});
  return g;
}
const originalKeys={fwd:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',reload:'KeyR',lethal:'KeyG',tact:'KeyT',melee:'KeyV',use:'KeyF',swap:'KeyQ',prim:'Digit1',sec:'Digit2'};
function remapKey(code){
  for(const [k,original] of Object.entries(originalKeys))if((OPTIONS.bindings[k]||original)===code)return original;
  if(Object.values(originalKeys).includes(code))return '';
  return code;
}
function keyLabel(action,fallback){return (OPTIONS.bindings[action]||fallback).replace(/^Key|^Digit/,'').replace('ShiftLeft','Shift').replace('Arrow','');}
function controlHint(){
  $('#pauseControls').textContent=PAD.on?'Sticks move / look · RT fire · LT aim · X use · B reload · Y swap · RB knife · LB frag · L3 sprint · D-pad down mine / up monkey':isTouch?'Left stick to move; push to the edge to sprint. Drag the view to look. Hold Use to rebuild.':`${keyLabel('fwd','KeyW')}${keyLabel('left','KeyA')}${keyLabel('back','KeyS')}${keyLabel('right','KeyD')} move · ${keyLabel('use','KeyF')} use / rebuild · ${keyLabel('reload','KeyR')} reload · ${keyLabel('melee','KeyV')} knife · ${keyLabel('lethal','KeyG')} grenade · ${keyLabel('tact','KeyT')} monkey · C claymore`;
}
function host(type,data={}){if(parent!==window)parent.postMessage({salvo:'sublevel-five',token:hostToken,type,...data},'*');}
function damageScreenControls(){
  const el=$('#zDamageScreenToggle'),value=OPTIONS.damageScreenEffect;
  el.dataset.value=value;el.textContent='Damage screen effect: '+({standard:'Standard',reduced:'Reduced',off:'Off'}[value]||'Standard');
}
function result(outcome){return {outcome,round:R.round,completed:completedRounds,kills:P.kills,heads:P.heads,points:P.scoreTotal,seconds:Math.floor(time)};}
function reportResult(outcome){if(reported||!runNumber)return;reported=true;host('result',{run:runNumber,result:result(outcome)});}
function clearControls(){
  inputHead=inputCount=0;lookX=lookY=0;
  fireHeld=firePressed=adsHeld=useHeld=usePressed=false;
  for(const k in keys)keys[k]=false;
  Object.assign(PAD,{fire:false,ads:false,use:false,sprint:false,back:false});
  touchState.mx=touchState.my=0;touchState.stickId=touchState.lookId=null;$('#knob').style.transform='';P.cookT=null;
}
function menuPad(){
  const gp=readPads()[0];if(!gp)return;
  const hit=i=>gp.buttons[i]?.pressed&&!PAD.prev[i];
  const controls=[...document.querySelectorAll('.screen:not([hidden]) button')].filter(el=>!el.disabled);
  if(hit(12)||hit(13)){const i=controls.indexOf(document.activeElement),d=hit(12)?-1:1;controls[(Math.max(0,i)+d+controls.length)%controls.length]?.focus();}
  if(hit(9)&&mode==='paused')resumeGame();
  else if(hit(0))(controls.includes(document.activeElement)?document.activeElement:controls[0])?.click();
  else if(hit(1)&&mode==='paused')resumeGame();
  PAD.prev=gp.buttons.map(b=>b.pressed);
}
function beginRun(){
  zAudioClear();
  if(runNumber&&!reported)reportResult('restarted');
  runNumber++;reported=false;completedRounds=0;time=0;last=performance.now();document.body.dataset.session='play';lastRepair=0;lastGroan=lastZStep=0;clearControls();
  P.reloadTried=false;P.reloadNotice='';$('#reloadMeter').hidden=true;
  host('started',{run:runNumber});
}
function finishRun(outcome){
  zAudioClear();
  mode='over';localClock.setPaused(true);document.body.dataset.session='paused';clearControls();reportResult(outcome);
  refreshDamageScreenEffect(true,true);
  try{document.exitPointerLock?.();}catch(e){}
  $('#overTitle').textContent=outcome==='completed'?'Sublevel secured':'Overrun';
  $('#over .stamp').textContent='SUBLEVEL FIVE / '+(outcome==='completed'?'SESSION COMPLETE':'DEPLOYMENT ENDED');
  $('#sRound').textContent=completedRounds;$('#sKills').textContent=P.kills;$('#sHeads').textContent=P.heads;$('#sPoints').textContent=P.scoreTotal;
  $('#best2').textContent=`Reached round ${R.round} · ${Math.floor(time/60)}m ${Math.floor(time%60)}s · ${OPTIONS.difficulty}`;
  $('#over').hidden=false;$('#hud').hidden=true;$('#touch').hidden=true;$('#againBtn').focus();
  if(master)master.gain.value=0;
}
function leaveRun(){reportResult('quit');host('settings',{sens,brightness:BRIGHT,perspective:OPTIONS.perspective});disposeResources();host('exit');}
function disposeResources(){
  if(disposed)return;disposed=true;mode='disposed';localClock.dispose();cancelAnimationFrame(frameRequest);clearControls();clearTransients();P.busyFn=null;hostPad=null;
  zAudioClear();
  refreshDamageScreenEffect(true,true);
  try{document.exitPointerLock?.();}catch(e){}
  if(AC){AC.close().catch(()=>{});AC=null;}
  const geometries=new Set(),materials=new Set(),textures=new Set();
  for(const root of [scene,vmScene,...Object.values(salvoWeaponTemplates),...Object.values(gunCache)])root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of [].concat(o.material||[])){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});
  textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());renderer.dispose();renderer.forceContextLoss();
}
function fitBudget(){renderer.setPixelRatio(Math.min(devicePixelRatio,OPTIONS.quality===1?1:isTouch?1.25:1.5));resize();}
function adapterHUD(){
  $('#zRound').textContent=R.round;$('#zRemaining').textContent=R.phase==='between'?'INTERMISSION':`${aliveCount()+R.toSpawn} REMAINING`;
  $('#zSector').textContent=ZONE_NAMES[zoneOf[ix(Math.floor(P.x),Math.floor(P.z))]]||'Sublevel Five';
  $('#pointerHint').hidden=isTouch||mode!=='play'||document.pointerLockElement===canvas||PAD.on;
  const reloading=OPTIONS.activeReload&&P.reloadT>0;$('#reloadMeter').hidden=!reloading;
  if(reloading){const k=clamp(1-P.reloadT/P.reloadTotal,0,1);$('#reloadCursor').style.left=`${k*100}%`;$('#reloadMeter').dataset.result=P.reloadNotice||'';$('#reloadText').textContent=P.reloadNotice==='jam'?'JAMMED':`[${keyLabel('reload','KeyR')}] ACTIVE RELOAD`;}
  if(OPTIONS.perspective==='first')PM.root.visible=false;
}
function applyHost(options){
  const one=(v,allowed,d)=>allowed.includes(v)?v:d,num=(v,a,b,d)=>Number.isFinite(v)?clamp(v,a,b):d;
  OPTIONS.difficulty=one(options.difficulty,['recruit','standard','veteran'],'standard');OPTIONS.rounds=one(options.rounds,[0,10,20],0);
  OPTIONS.perspective=one(options.perspective,['first','third'],'first');OPTIONS.hud=one(options.hud,['classic','compact','minimal'],'compact');
  OPTIONS.activeReload=options.activeReload===true;OPTIONS.reduceMotion=options.reduceMotion===true;
  OPTIONS.soundSubtitles=options.soundSubtitles===true;OPTIONS.visualSoundEffects=options.visualSoundEffects===true;zAudioClear();zAudioControls();
  OPTIONS.damageScreenEffect=SalvoDamageFeedback.normalize(options.damageScreenEffect);damageScreenControls();refreshDamageScreenEffect(true);
  OPTIONS.fov=num(options.fov,60,100,74);OPTIONS.adsSens=num(options.adsSens,.3,1.5,1);OPTIONS.volume=num(options.volume,0,1,1);OPTIONS.sfx=num(options.sfx,0,1,1);OPTIONS.amb=num(options.amb,0,1,1);OPTIONS.quality=one(options.quality,[0,1,2,3],1);
  OPTIONS.bindings=options.bindings&&typeof options.bindings==='object'?options.bindings:{};
  sens=num(options.sens,.3,2.5,1);$('#sens').value=$('#sens2').value=sens;
  const brightness=num(options.brightness,.6,2.2,1);applyBrightness(brightness);$('#bright').value=$('#bright2').value=brightness;
  RULES.dmgMult={recruit:.25,standard:100/275,veteran:1}[OPTIONS.difficulty];
  document.body.dataset.hud=OPTIONS.hud;document.body.classList.toggle('reduce-motion',OPTIONS.reduceMotion);
  document.documentElement.style.setProperty('--hud-scale',num(options.hudScale,.7,1.5,1));
  controlHint();
  KEY=isTouch?'Tap Use':`Press ${keyLabel('use','KeyF')}`;HOLD=isTouch?'Hold Use':`Hold ${keyLabel('use','KeyF')}`;
  fitBudget();
}
addEventListener('message',e=>{
  const j=e.data;if(e.source!==parent||j?.salvo!=='sublevel-five'||typeof j.token!=='string')return;
  if(j.type==='init'&&!hostReady){hostToken=j.token;hostReady=true;applyHost(j.options||{});installWeapons(j.weapons).then(()=>{if(!disposed)startGame();}).catch(()=>host('error'));return;}
  if(j.token!==hostToken||!hostReady)return;
  if(j.type==='pause')pauseGame();
  if(j.type==='pad'){hostPad=j.pad||null;PAD.on=!!hostPad;}
  if(j.type==='dispose'){reportResult('quit');disposeResources();host('disposed');}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame();});
addEventListener('blur',()=>{if(mode==='play')pauseGame();});
addEventListener('keydown',e=>{if(e.code!=='Escape')return;e.preventDefault();e.stopImmediatePropagation();if(mode==='play')pauseGame();else if(mode==='paused'&&performance.now()-pauseSince>250)resumeGame();},true);
$('#returnLobby').onclick=leaveRun;
$('#pauseCamera').onclick=()=>{OPTIONS.perspective=OPTIONS.perspective==='first'?'third':'first';$('#pauseCamera').textContent=OPTIONS.perspective==='first'?'Camera: First person':'Camera: Over shoulder';};
$('#zDamageScreenToggle').onclick=()=>{
  if(disposed||mode!=='paused')return;
  const values=['standard','reduced','off'];OPTIONS.damageScreenEffect=values[(values.indexOf(SalvoDamageFeedback.normalize(OPTIONS.damageScreenEffect))+1)%values.length];
  damageScreenControls();refreshDamageScreenEffect(true);host('settings',{damageScreenEffect:OPTIONS.damageScreenEffect});
};
// All companion models are absent in the attachment. The supplied procedural
// geometry is available immediately; deliberately make no failing URL requests.
$('#startBtn').disabled=false;$('#loadmsg').textContent='Ready';
host('ready');

})();
