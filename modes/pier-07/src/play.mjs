import * as T from '../vendor/three.module.min.js';

const {sin, cos, PI, atan2, hypot, sqrt} = Math;
const clip = (v, lo, hi) => Math.min(hi,Math.max(lo,v));
const ease = (x,target,rate,dt) => x+(target-x)*(1-Math.exp(-rate*dt));
import {infantry} from './infantry.mjs';
import {viewmodel} from './viewmodel.mjs';
import {playCue,startAmbience} from './sound.mjs';

// Midpoint x,z, lateral patrol extent, pace, offset. The intervals lie in
// the clear lane, with narrower paths where the workshops meet the crates.
const posts=[
  [-1.45,1.1,.66,.97,1.17],[1.84,-2.4,.72,1.23,.27],
  [-1.9,-6.2,.84,.95,2.04],[2.14,-9.6,.65,1.15,2.17],
  [-3.32,-14.7,.96,1.02,.71],[.25,-17.1,.75,1.05,1.7]
];
// Start behind hard cover. A fast push can bring the next patrol out early.
// Each bend leaves room for a standing body at the workshop or quay corner.
const routes=[
  null,
  {wait:.9,z:8.8,path:[[6.8,-.35],[3.5,-.35]]},
  {wait:3.1,z:4.65,path:[[-7.2,-3],[-7.2,-5.55]]},
  {wait:6.4,z:.6,path:[[7.4,-6.6],[3.21,-6.6]]},
  {wait:10.1,z:-4.7,path:[[-8.2,-12.3],[-5.22,-12.95]]},
  {wait:12.9,z:-8.9,path:[[7.91,-10.2],[5.3,-13.1],[.6,-14.8]]}
];
const capacity=30, duration=90, loadTime=1.65, tick=1/120;
const hitZones=[[1.65,.145,100],[1.32,.243,38],[1.04,.229,38],[.72,.22,28],[.38,.207,25]];

function effects(scene){
  const particles=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),80);
  particles.count=0;particles.frustumCulled=false;
  const line=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffdfac,transparent:true,depthWrite:false,toneMapped:false}));
  line.visible=false; scene.add(particles,line);
  const items=Array.from({length:80},()=>({t:0,p:new T.Vector3(),v:new T.Vector3()}));
  const dummy=new T.Object3D(),color=new T.Color();
  let head=0,last=1;
  function burst(a,b,success){
    line.position.lerpVectors(a,b,.5);line.lookAt(b);
    line.scale.set(.004,.004,a.distanceTo(b));
    last=0;
    for(let i=0;i<(success?9:15);i++){
      const particle=items[head++%items.length],k=head*12.376;
      particle.p.copy(b);particle.t=.42+.14*cos(k);particle.hot=success;
      particle.v.set(2.8*cos(k),1+2*sin(k*13),2.8*sin(k)).multiplyScalar(success?.55:1);
    }
  }
  function step(dt){
    last+=dt;line.visible=last<.048;line.material.opacity=Math.max(0,(1-last/.048)*.58);
    let n=0;
    for(const p of items)if(p.t>0){
      p.t-=dt;p.v.y-=9.81*dt;p.p.addScaledVector(p.v,dt);
      dummy.position.copy(p.p);dummy.rotation.set(p.t*9,n,p.t*6);
      dummy.scale.setScalar(Math.max(0,p.t)*.046);dummy.updateMatrix();
      particles.setMatrixAt(n,dummy.matrix);
      color.set(p.hot?0x625447:0xe4c4a4);particles.setColorAt(n++,color);
    }
    particles.count=n;particles.instanceMatrix.needsUpdate=true;
    if(particles.instanceColor)particles.instanceColor.needsUpdate=true;
  }
  return {burst,step,objects:[particles,line],reset(){for(const p of items)p.t=0;head=0;last=1;step(0)}};
}

export function makeGame({scene,camera,canvas,colliders=[],onState=()=>{}}){
  const initialFov=camera.fov, win=globalThis.window, doc=globalThis.document;
  const calm=win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:1;
  const player=new T.Vector3(),velocity=new T.Vector3(),direction=new T.Vector3();
  const radius=.29,height=1.78;
  const solids=colliders.map(({min,max})=>new T.Box3(new T.Vector3(...min),new T.Vector3(...max)));
  const ray=new T.Ray(),end=new T.Vector3(),entry=new T.Vector3(),startPoint=new T.Vector3();
  const sphere=new T.Sphere(),fx=effects(scene), {root:device,status}=viewmodel();
  const originalLayers=camera.layers.mask,attachedCamera=!camera.parent;
  // Precompute one feathered, irregular flare shared by every flash.
  const texels=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const u=(x-31.5)/32,v=(y-31.5)/32,angle=atan2(v,u);
    const d=hypot(u,v),spike=Math.max(0,cos(7*angle+.4))*Math.max(0,sin(3*angle));
    const opacity=clip((1-d)*Math.exp(-d*4/(.48+spike*1.9))*2.1,0,1);
    texels.set([255,155+100*opacity,53+141*opacity,255*opacity],4*(64*y+x));
  }
  const flareMap=new T.DataTexture(texels,64,64);flareMap.needsUpdate=true;
  flareMap.magFilter=T.LinearFilter;
  const flare=new T.Sprite(new T.SpriteMaterial({map:flareMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  flare.position.set(0,0,-.36);flare.scale.setScalar(.235);flare.layers.set(1);device.add(flare);
  camera.layers.enable(1);camera.add(device);device.visible=false;
  if(!camera.parent)scene.add(camera);
  const squad=posts.map(([x,z],i)=>{
    const body=infantry(i);
    body.name='Patrol '+(i+1);body.position.set(x,0,z);body.visible=false;
    scene.add(body);
    return {body,i};
  });
  const targets=squad.map(agent=>agent.body);
  const eye=new T.Vector3(), chest=new T.Vector3(), enemyRay=new T.Ray();
  let reserve,health,damage,damageYaw,kill,hurtAt,nextAttack,engaged;
  const events=[],pressed=new Set();
  let active=false,interactive=false,done=false,t=0,ammo=capacity,hits=0,score=0,combo=0,lastHit=-10;
  let yaw,pitch,roll,aim,beat,bob,kick,flash,hit,remaining,reloading,grounded,jumpGrace,jumpQueue;
  let sprint,air,fireReady,lean,lookX=0,lookY=0,lastJump=false,queued=false,charge=false,held=false,scope=false;
  let drag=null,audio=null,ending=0;
  function sound(type,position=null,gain=1){
    const dx=position?position.x-camera.position.x:0,dz=position?position.z-camera.position.z:0;
    const pan=(dx*cos(yaw)-dz*sin(yaw))/Math.max(1,hypot(dx,dz));
    gain*=1/(1+.035*hypot(dx,dz));
    events.push({time:t,type,pan,gain});
    if(!audio||audio.state!=='running')return;
    playCue(audio,type,pan,gain);
  }
  function clear(){
    pressed.clear();lookX=lookY=0;held=scope=queued=charge=lastJump=false;drag=null;jumpQueue=0;
  }
  const live=()=>interactive&&active&&!done;
  const locked=()=>doc&&doc.pointerLockElement===canvas;
  const release=()=>{clear();if(locked())doc.exitPointerLock?.()};
  function enable(){
    if(!interactive)return;
    try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
    try{audio??=new win.AudioContext();audio.resume().catch(()=>{});startAmbience(audio)}catch{}
  }
  const handlers=[];
  function listen(o,k,fn){if(!o?.addEventListener)return;o.addEventListener(k,fn);handlers.push(()=>o.removeEventListener(k,fn))}
  listen(win,'blur',clear);
  listen(win,'keydown',e=>{
    if(!live())return;
    if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
    pressed.add(e.code);
    if(!e.repeat){
      if(e.code==='KeyR')charge=true;
      if(e.code==='Space')jumpQueue=.13;
      if(e.code==='KeyF'||e.code==='Enter')queued=true;
    }
  });
  listen(win,'keyup',e=>pressed.delete(e.code));
  listen(canvas,'contextmenu',e=>{if(live())e.preventDefault()});
  listen(canvas,'pointerdown',e=>{
    if(!live())return;
    if(e.button===2)scope=true;
    if(e.button!==0)return;
    if(locked())held=queued=true;
    else drag={x:e.clientX,y:e.clientY,moved:0};
  });
  listen(win,'pointerup',e=>{
    if(e.button===2)scope=false;
    if(e.button===0){if(live()&&drag&&drag.moved<6)queued=true;drag=null;held=false;}
  });
  listen(win,'pointercancel',clear);
  listen(doc,'pointerlockchange',()=>{if(!locked())clear()});
  listen(win,'mousemove',e=>{
    if(!live()||(!locked()&&!drag))return;
    const x=drag?e.clientX-drag.x:e.movementX,y=drag?e.clientY-drag.y:e.movementY;
    if(drag){drag.moved+=hypot(x,y);drag.x=e.clientX;drag.y=e.clientY}
    lookX+=x;lookY+=y;
  });
  function controls(dt){
    const axis=(a,b)=>+pressed.has(a)-+pressed.has(b);
    const pad=win?.navigator?.getGamepads?.()?.[0];
    const button=i=>!!pad?.buttons[i]?.pressed;
    const stick=i=>{const v=pad?.axes[i]||0;return Math.sign(v)*Math.max(0,(Math.abs(v)-.16)/.84)**1.5};
    const scale=(1-.44*aim);
    const dyaw=-scale*(lookX*.0021+dt*(axis('ArrowRight','ArrowLeft')*1.86+stick(2)*2.9));
    const dpitch=-scale*(lookY*.0021+dt*(axis('ArrowDown','ArrowUp')*1.5+stick(3)*2.27));
    lookX=lookY=0;
    return {yaw:yaw+dyaw,pitch:pitch+dpitch,forward:axis('KeyW','KeyS')-stick(1),right:axis('KeyD','KeyA')+stick(0),
      sprint:pressed.has('ShiftLeft')||pressed.has('ShiftRight')||button(10),jump:button(0),
      shoot:held||button(7)||pressed.has('KeyF'),aim:scope||button(6),reload:button(2)};
  }
  function move(axis,other,dt){
    const v=velocity[axis],from=player[axis];
    let next=from+v*dt;
    for(const {min,max} of solids){
      if(player.y>=max.y-.001||player.y+height<=min.y)continue;
      const d=player[other]-clip(player[other],min[other],max[other]);
      if(Math.abs(d)>=radius)continue;
      const offset=sqrt(radius*radius-d*d);
      if(v>0&&from<=min[axis]-offset+.0001)next=Math.min(next,min[axis]-offset);
      if(v<0&&from>=max[axis]+offset-.0001)next=Math.max(next,max[axis]+offset);
    }
    player[axis]=axis==='x'?clip(next,-12,12):clip(next,-18.8,12.7);
    if(Math.abs(player[axis]-from)<1e-7)velocity[axis]=0;
  }
  function walk(c,dt){
    const forward=clip(c.forward||0,-1,1),right=clip(c.right||0,-1,1);
    sprint=!!c.sprint&&!c.aim&&forward>0&&!c.shoot;
    const scale=(sprint?5.5:3.5-aim*1.4)/Math.max(1,hypot(forward,right));
    const vx=(right*cos(yaw)-forward*sin(yaw))*scale,vz=(-right*sin(yaw)-forward*cos(yaw))*scale;
    const accel=(grounded?28:8)*dt/Math.max(.0001,hypot(vx-velocity.x,vz-velocity.z));
    velocity.x+=(vx-velocity.x)*Math.min(1,accel);velocity.z+=(vz-velocity.z)*Math.min(1,accel);
    jumpGrace=grounded?.085:jumpGrace-dt;
    if(jumpGrace>0&&jumpQueue>0){velocity.y=5.3;jumpGrace=jumpQueue=0;}
    jumpQueue-=dt;
    const ox=player.x,oz=player.z;
    move('x','z',dt);move('z','x',dt);
    velocity.y-=17.9*dt;
    let y=player.y+velocity.y*dt,base=0;
    for(const {min,max} of solids){
      const dx=player.x-clip(player.x,min.x,max.x),dz=player.z-clip(player.z,min.z,max.z);
      if(dx*dx+dz*dz>=radius*radius-1e-6)continue;
      if(max.y<=player.y+.002)base=Math.max(base,max.y);
      if(min.y>=player.y+height-.001&&y+height>min.y){y=min.y-height;velocity.y=0;}
    }
    if(y<=base){
      if(!grounded&&velocity.y< -2){air=-.048;sound('step',null,1.65)}
      y=base;velocity.y=0;grounded=true;
    }else grounded=false;
    player.y=y;
    const dist=hypot(player.x-ox,player.z-oz);
    const old=Math.floor(beat/PI);
    if(grounded)beat+=dist*(sprint?1.97:2.37);
    if(Math.floor(beat/PI)>old)sound('step',null,.75);
    bob=ease(bob,grounded?Math.min(1.3,dist/(3.5*dt)):0,12,dt);
    air=ease(air,0,14,dt);
    lean=ease(lean,-right*.017,8,dt);
  }
  function pose(){
    const sway=calm*(1-.7*aim);
    camera.position.set(player.x+.014*cos(yaw)*sin(beat)*bob*sway,player.y+1.65+sway*(.018*bob*sin(2*beat)+air+.003*sin(t*2)),player.z-.014*sin(yaw)*sin(beat)*bob*sway);
    camera.rotation.set(pitch+kick*.013*calm,yaw,(lean+roll+.004*sin(beat)*bob)*sway,'YXZ');
    const fov=initialFov-aim*initialFov*.23;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    const refill=sin(PI*reloading/loadTime);
    device.position.set(.142*(1-aim)+.007*bob*sin(beat)*sway,-.147+.083*aim-.074*refill-.017*(sprint?bob:0)+.005*bob*cos(beat*2)*sway,-.4-.041*aim+.026*kick);
    device.rotation.set((.045+.081*kick)*(1-aim)-.32*refill,.15*(1-aim)+roll,-.047*(1-aim)-.81*refill+lean);
    flare.visible=flash>.25;
    flare.material.opacity=flash;
    flare.material.rotation=ammo*2.33;
    const fraction=Math.max(.001,reloading?1-reloading/loadTime:ammo/capacity);
    if(status){status.scale.x=fraction;status.position.x=.0245*(fraction-1);status.userData.indicate?.(fraction)}
  }
  function lineBlocked(from,to){
    const len=from.distanceTo(to);
    enemyRay.origin.copy(from);enemyRay.direction.subVectors(to,from).normalize();
    for(const box of solids)if(enemyRay.intersectBox(box,entry)&&entry.distanceTo(from)<len)return true;
    return false;
  }
  function animateSquad(clock){
    for(const a of squad){
      const death=a.hp>0?0:clip((clock-a.down)/.72,0,1);
      a.body.userData.pose(clock+a.i*1.23,a.hp>0?a.motion:0,a.hp>0?a.fire:0,death);
    }
  }
  function patrol(dt){
    chest.copy(player);chest.y+=1.27;
    let priority=null,best=-Infinity;
    for(const a of squad){
      if(a.hp<=0)continue;
      const [x,z,w,rate,phase]=posts[a.i], p=a.body.position;
      const dx=player.x-p.x,dz=player.z-p.z;
      const dist=hypot(dx,dz);
      const route=routes[a.i];
      if(!a.alert&&route&&(t>=route.wait||player.z<route.z))a.alert=true;
      const arriving=route&&a.waypoint<route.path.length;
      const frozen=t<a.hold;
      a.fire=Math.max(0,a.fire-10*dt);
      if(!arriving)a.pace+=dt*rate*(frozen?.06:1);
      const u=a.pace+phase;
      const waypoint=arriving&&route.path[a.waypoint];
      const goalX=waypoint?waypoint[0]:x+w*sin(u),goalZ=waypoint?waypoint[1]:z+.29*cos(u*1.55);
      const vx=goalX-p.x,vz=goalZ-p.z,travel=hypot(vx,vz);
      const stride=a.alert&&dist>.84?Math.min(travel,dt*(frozen?.15:2.17)):0;
      if(stride>0){p.x+=stride*vx/travel;p.z+=stride*vz/travel;}
      if(arriving&&a.alert&&travel<.09)a.waypoint++;
      a.motion=ease(a.motion,Math.min(1,stride/dt*.91),14,dt);
      eye.copy(p);eye.y+=1.48;
      // Cover interrupts a burst and resets visual confirmation. Delay the
      // first return shot so turning a corner never takes instant health.
      const seen=dist<17.5&&!lineBlocked(eye,chest);
      if(!seen||!a.alert){
        a.lock=0;a.burst=0;
        if(stride>0){
          const turn=atan2(vx,vz)-a.body.rotation.y;
          a.body.rotation.y+=clip(atan2(sin(turn),cos(turn)),-6*dt,6*dt);
        }
        continue;
      }
      a.lock+=dt;
      const turn=atan2(dx,dz)-a.body.rotation.y;
      a.body.rotation.y+=clip(atan2(sin(turn),cos(turn)),-5*dt,5*dt);
      if(a.burst&&t>=a.follow){
        a.burst=0;a.fire=1;
        sound('enemy',p,.74);
      }
      if(a.lock<.93||t<a.next||Math.abs(turn)>.22||t<nextAttack)continue;
      const rank=a.lock-dist*.33;
      if(rank>best){best=rank;priority=a}
    }
    if(priority){
      const a=priority,p=a.body.position;
      a.fire=1;a.hold=t+.45;a.next=t+2.25;a.lock=0;a.burst=1;a.follow=t+.124;
      nextAttack=t+1.29;engaged++;
      sound('enemy',p,.89);
      // Every third burst goes wide. Strafing adds another evasion window.
      if(engaged%3!==1&&!(hypot(velocity.x,velocity.z)>3&&engaged%2)){
        const dx=p.x-player.x,dz=p.z-player.z;
        health=Math.max(0,health-(hypot(dx,dz)<7?10:7));damage=1;hurtAt=t;
        const heading=atan2(dx,-dz)+yaw;
        damageYaw=atan2(sin(heading),cos(heading));
        sound('damage');
      }
    }
    if(t-hurtAt>3.2&&health>0)health=Math.min(100,health+dt*21);
  }
  function fire(){
    camera.updateMatrixWorld();
    camera.getWorldDirection(direction);
    ray.set(camera.position,direction);
    let best=60,chosen=null,power=0;
    if(direction.y<0)best=Math.min(best,-camera.position.y/direction.y);
    for(const b of solids)if(ray.intersectBox(b,entry))best=Math.min(best,entry.distanceTo(ray.origin));
    for(const a of squad){
      if(a.hp<=0)continue;
      for(const [y,r,dmg] of hitZones){
        sphere.center.copy(a.body.position);sphere.center.y+=y;sphere.radius=r;
        if(!ray.intersectSphere(sphere,entry))continue;
        const distance=entry.distanceTo(ray.origin);
        if(distance<best){best=distance;chosen=a;power=dmg}
      }
    }
    ray.at(best,end);
    device.localToWorld(startPoint.set(0,0,-.32));
    fx.burst(startPoint,end,!!chosen);
    ammo--;flash=kick=1;fireReady=.10;
    sound('shot');
    if(chosen){
      chosen.hp-=power;hit=1;score+=10;
      if(chosen.hp<=0){
        chosen.down=t;kill=1;hits++;
        combo=t-lastHit<4?Math.min(5,combo+1):1;lastHit=t;
        score+=100+25*(combo-1)+(power===100?50:0);
        sound('kill',chosen.body.position);
      }else sound('hit',chosen.body.position);
    }else sound('miss',end,.7);
  }
  function notify(){
    let nearest=null,dist=Infinity;
    for(const {body:target,hp} of squad)if(hp>0){
      const d=target.position.distanceTo(camera.position);
      if(d<dist){dist=d;nearest=target.position.toArray();nearest[1]+=1.26}
    }
    onState({hits,total:squad.length,ammo,capacity,health,damage,damageYaw,kill,reserve,seconds:Math.max(0,duration-t),score,done,won:hits===squad.length,
      combo,hit,flash,aim,reloading,nearest,elapsed:t});
  }
  function start({interactive:useInput=true}={}){
    active=true;done=false;interactive=useInput;
    clear();enable();fx.reset();events.length=0;device.visible=true;
    player.set(.35,0,11.8);velocity.set(0,0,0);
    yaw=.245;pitch=.045;
    t=score=combo=hits=beat=bob=kick=flash=hit=aim=roll=air=remaining=reloading=fireReady=lean=jumpGrace=ending=0;
    grounded=true;sprint=false;ammo=capacity;lastHit=-10;
    health=100;reserve=120;kill=damage=damageYaw=nextAttack=engaged=0;hurtAt=-10;
    for(const a of squad){
      const [x,z,w,,phase]=posts[a.i];
      a.hp=100;a.fire=a.lock=a.next=a.burst=a.hold=a.pace=a.motion=0;
      a.body.position.set(x+w*sin(phase),0,z+.29*cos(phase*1.55));
      const route=routes[a.i];
      a.alert=!route;a.waypoint=1;
      if(route)a.body.position.set(route.path[0][0],0,route.path[0][1]);
      a.body.rotation.set(0,atan2(player.x-a.body.position.x,player.z-a.body.position.z),0);
      a.body.visible=true;
    }
    pose();animateSquad(0);notify();
  }
  function step(dt,input=null){
    if(!active)return;
    dt=clip(dt,0,.25);
    if(done){
      if(ending<1){
        ending+=dt;fx.step(dt);animateSquad(t+ending);
        kick=ease(kick,0,16,dt);flash=Math.max(0,flash-dt*13);
        hit=Math.max(0,hit-dt*4);kill=Math.max(0,kill-dt*3.6);
        pose();notify();
      }
      return;
    }
    const c=input??controls(dt);
    if(c.jump&&!lastJump)jumpQueue=.13;
    lastJump=!!c.jump;queued||=!!c.shoot;charge||=!!c.reload;
    const delta=(c.yaw??yaw)-yaw;
    roll=clip(roll+atan2(sin(delta),cos(delta))*.065,-.04,.04);
    yaw=c.yaw??yaw;pitch=clip(c.pitch??pitch,-1.42,1.42);
    remaining+=dt;
    for(;remaining>=tick-1e-9&&!done;remaining-=tick){
      t+=tick;aim=ease(aim,c.aim?1:0,14,tick);roll=ease(roll,0,11,tick);
      kick=ease(kick,0,16,tick);hit=Math.max(0,hit-tick*4);flash=Math.max(0,flash-tick*13);
      damage=Math.max(0,damage-tick*2.7);kill=Math.max(0,kill-tick*3.6);
      fireReady=Math.max(0,fireReady-tick);
      if(reloading>0&&(reloading-=tick)<=1e-8){
        const used=Math.min(reserve,capacity-ammo);ammo+=used;reserve-=used;
        reloading=0;sound('ready');
      }
      if((charge||!ammo)&&!reloading&&ammo<capacity&&reserve){reloading=loadTime;sound('reload')}
      charge=false;
      walk(c,tick);pose();fx.step(tick);patrol(tick);
      if((queued||c.shoot)&&fireReady<=1e-8&&!reloading&&ammo&&health)fire();
      queued=false;
      if(t-lastHit>4)combo=0;
      if(!health||hits===targets.length||t>=duration-1e-8){
        done=true;
        if(t>duration-1e-8)t=duration;
        if(hits===targets.length)score+=Math.ceil(duration-t-1e-8)*5;
        sound(hits===targets.length?'win':'time');release();
      }
    }
    animateSquad(t);notify();
  }
  return {start,step,events,targets,
    pause(){active=false;release();audio?.suspend()?.catch(()=>{})},
    resume(){if(!done){active=true;enable()}},
    dispose(){
      active=false;release();handlers.forEach(f=>f());audio?.close();camera.fov=initialFov;camera.updateProjectionMatrix();
      camera.layers.mask=originalLayers;
      if(attachedCamera)camera.removeFromParent();
      // Character materials and geometry belong to the shared asset cache.
      for(const body of targets){
        body.removeFromParent();
        body.traverse(o=>o.skeleton?.dispose());
      }
      const owned=new Set();
      for(const root of [device,...fx.objects]){
        root.removeFromParent();
        root.traverse(o=>{
          if(o.isInstancedMesh)owned.add(o);
          if(o.geometry)owned.add(o.geometry);
          if(o.material)owned.add(o.material);
          if(root===device&&o.material?.map)owned.add(o.material.map);
        });
      }
      for(const resource of owned)resource.dispose();
    }
  };
}
