// The game calls step once per 120 Hz simulation tick. Feet are the origin of
// a vertical cylinder. Headroom, eye height and cover all follow one stance.
const radius=.29, tall=1.78, low=1.16;
const separation=radius+.26; // player cylinder + standing patrol cylinder
const empty=[];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const {sin,cos,hypot,sqrt}=Math;

export function makeMovement(feet,velocity,solids){
  let phase,jumpGrace,jumpQueue;

  function reset(){
    phase=jumpGrace=jumpQueue=0;
    velocity.set(0,0,0);
    Object.assign(state,{height:tall,eyeHeight:1.65,chestHeight:1.27,crouch:0,
      standBlocked:false,grounded:true,sprinting:false,distance:0,speed:0,landed:false});
  }

  function overlaps(min,max){
    const dx=feet.x-clamp(feet.x,min.x,max.x),dz=feet.z-clamp(feet.z,min.z,max.z);
    // Exact tangency with a wall does not make it a floor or a ceiling.
    return dx*dx+dz*dz<radius*radius-1e-8;
  }

  function blocked(){
    for(const {min,max} of solids){
      if(min.y<feet.y+tall && max.y>feet.y+.001 && overlaps(min,max))return true;
    }
    return false;
  }

  function stance(hold,dt){
    // Never shorten the hull mid-jump to squeeze through a lintel. If the
    // player releases crouch under a roof, rise only after clearing its edge.
    if(state.grounded){
      if(hold||state.standBlocked)phase=Math.min(1,phase+dt*120/22);
      else phase=Math.max(0,phase-dt*120/26);
      if(phase<1e-8)phase=0;
      if(phase>1-1e-8)phase=1;
    }
    state.crouch=phase*phase*(3-2*phase);
    state.height=tall-(tall-low)*state.crouch;
    state.eyeHeight=state.height-.13;
    state.chestHeight=1.27-.49*state.crouch;
  }

  function move(axis,other,dt){
    const v=velocity[axis],from=feet[axis];
    let next=from+v*dt;
    for(const {min,max} of solids){
      if(feet.y>=max.y-.001||feet.y+state.height<=min.y+1e-8)continue;
      const d=feet[other]-clamp(feet[other],min[other],max[other]);
      if(Math.abs(d)>=radius)continue;
      const offset=sqrt(radius*radius-d*d);
      if(v>0&&from<=min[axis]-offset+.0001)next=Math.min(next,min[axis]-offset);
      if(v<0&&from>=max[axis]+offset-.0001)next=Math.max(next,max[axis]+offset);
    }
    feet[axis]=axis==='x'?clamp(next,-12,12):clamp(next,-18.8,12.7);
    if(Math.abs(feet[axis]-from-v*dt)>1e-8)velocity[axis]=0;
  }

  function solidActor({hp,body}){
    const y=body.position.y;
    return hp>0&&feet.y<y+tall&&feet.y+state.height>y;
  }

  function moveHorizontal(dt,actors){
    const x=feet.x,z=feet.z;
    const reach=separation+hypot(velocity.x,velocity.z)*dt;
    let nearby=false;
    for(const actor of actors){
      if(!solidActor(actor))continue;
      const p=actor.body.position,dx=x-p.x,dz=z-p.z;
      const d2=dx*dx+dz*dz;
      if(d2>reach*reach||!d2)continue;
      nearby=true;
      // Sweep against the near tangent of the expanded actor circle. At
      // 120 Hz a sprint moves <46 mm per step. Keep all sideways motion,
      // and never push a player outward if an actor already overlaps them.
      const d=sqrt(d2),nx=dx/d,nz=dz/d;
      const inward=velocity.x*nx+velocity.z*nz;
      const limit=Math.min(0,(separation-d)/dt);
      if(inward<limit){
        velocity.x+=(limit-inward)*nx;
        velocity.z+=(limit-inward)*nz;
      }
    }
    move('x','z',dt);move('z','x',dt);
    if(!nearby)return;
    // Sliding against a wall or second actor can remove a component the
    // first contact needed. Keep the last safe point in a pinched corner.
    for(const actor of actors){
      if(!solidActor(actor))continue;
      const p=actor.body.position;
      if(hypot(feet.x-p.x,feet.z-p.z)+1e-8<Math.min(separation,hypot(x-p.x,z-p.z))){
        feet.x=x;feet.z=z;
        velocity.x=velocity.z=0;
        return;
      }
    }
  }

  function step(input,yaw,aim,dt,actors=empty){
    stance(input.crouch,dt);
    const f=clamp(input.forward||0,-1,1),r=clamp(input.right||0,-1,1);
    const duck=state.crouch;
    state.sprinting=!!input.sprint&&!input.aim&&f>0&&!input.shoot&&!duck&&!input.crouch;
    const walk=3.5-aim*1.4;
    const speed=state.sprinting?5.5:walk+(1.85-aim*.55-walk)*duck;
    const scale=speed/Math.max(1,hypot(f,r));
    const vx=(r*cos(yaw)-f*sin(yaw))*scale,vz=(-r*sin(yaw)-f*cos(yaw))*scale;
    const idle=!f&&!r;
    // Ground braking is firmer than acceleration. In air, releasing the
    // controls preserves the jump arc instead of applying ground friction.
    const accel=state.grounded?(idle?34-8*duck:28-12*duck):(idle?1:8);
    const gain=Math.min(1,accel*dt/Math.max(.0001,hypot(vx-velocity.x,vz-velocity.z)));
    velocity.x+=(vx-velocity.x)*gain;
    velocity.z+=(vz-velocity.z)*gain;

    jumpGrace=state.grounded?.085:jumpGrace-dt;
    if(input.crouch||state.standBlocked)jumpQueue=0;
    if(!duck&&jumpGrace>0&&jumpQueue>0){
      velocity.y=5.3;jumpGrace=jumpQueue=0;
    }
    jumpQueue-=dt;
    const ox=feet.x,oz=feet.z;
    moveHorizontal(dt,actors);
    velocity.y-=17.9*dt;
    let y=feet.y+velocity.y*dt,base=0;
    for(const {min,max} of solids){
      if(!overlaps(min,max))continue;
      if(max.y<=feet.y+.001)base=Math.max(base,max.y);
      if(min.y>=feet.y+state.height-1e-8&&y+state.height>min.y){
        y=min.y-state.height;velocity.y=0;
      }
    }
    state.landed=y<=base&&!state.grounded&&velocity.y< -2;
    state.grounded=y<=base;
    if(state.grounded){y=base;velocity.y=0}
    feet.y=y;
    state.standBlocked=phase>0&&blocked();
    state.distance=hypot(feet.x-ox,feet.z-oz);
    state.speed=state.distance/dt;
  }

  const state={step,reset,queueJump(){jumpQueue=.13},clearInput(){jumpQueue=0}};
  reset();
  return state;
}
