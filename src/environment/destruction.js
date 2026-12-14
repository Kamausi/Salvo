// Local structural replay. Native movement, damage, navigation and
// score remain authoritative. No physics mutation runs in a render callback.
const SalvoDestruction = (() => {
  const identity={x:0,y:0,z:0,w:1};
  const centre=b=>({x:(b.x0+b.x1)/2,y:(b.y0+b.h)/2,z:(b.z0+b.z1)/2});
  const clamp=(x,l,r)=>Math.min(Math.max(x,l),r);
  const nearest=(b,p)=>({x:clamp(p.x,b.x0,b.x1),y:clamp(p.y,b.y0,b.h),z:clamp(p.z,b.z0,b.z1)});
  const inside=(b,x,z,r)=>x>=b.x0-r&&x<=b.x1+r&&z>=b.z0-r&&z<=b.z1+r;
  const materials={cabinet:"wood",glass:"glass", dispatch:"wood",pallet:"wood",records:"metal",rail:"metal",
    cart:"metal",rack:"metal",switchgear:"metal",service:"metal"};
  const material=b=>b.material||materials[b.role]||"concrete";
  function create(R,X,scene,plan,seed,hooks={}) {
    if(!plan.destructible)return null;
    const world=new R.World({x:0,y:-9.81,z:0});
    world.timestep=1/60;
    const extent=X.sim_half()+8;
    world.createCollider(R.ColliderDesc.cuboid(extent,.5,extent).setTranslation(0,-.5,0));
    const parts=new Map(), fixed=new Map(), handles=new Map(), piles=new Map();
    const buildings=[], spawns=[], deaths=new Set(), removed=new Set();
    const chips=SalvoFragments.create(R,world,scene);
    const wreckage=SalvoWreckage.create(scene,X.sim_map_id());
    const crush=SalvoCrush.create(X,i=>deaths.add(i));
    const count=X.sim_ent_count();
    let tick=0, disposed=false, changed=false, breaks=0, detached=0, panes=0, impacts=0;
    let chipBudget=7, nextImpact=0, nextGlass=0;
    const secondary=new Set();
    const hash=i=>(seed^Math.imul(0x734a735d,i+1)^Math.imul(tick,0x9e3779b1))>>>0;

    function bind(b){
      const c=centre(b);
      const shape=R.ColliderDesc.cuboid((b.x1-b.x0)/2,(b.h-b.y0)/2,(b.z1-b.z0)/2)
        .setTranslation(c.x,c.y,c.z).setCollisionGroups(0x0001ffff);
      if(b.role==="glass")shape.setSensor(true);
      const collider=world.createCollider(shape);
      fixed.set(b.i,collider);
      handles.set(collider.handle,b);
    }
    function unbind(id){
      const c=fixed.get(id);
      if(!c)return;
      handles.delete(c.handle);
      fixed.delete(id);
      world.removeCollider(c,true);
    }
    for(const room of plan.rooms.values()){
      const pieces=[...room.parts,...room.roofs];
      const support=SalvoSupport.build(pieces);
      for(const p of pieces){
        if(!support.active(p.i))throw Error("Unseated "+p.role+" in "+room.name);
        parts.set(p.i,p);
        bind(p);
      }
      for(const w of room.windows){
        w.bearings=room.parts.filter(p=>p.role==="wall" && p.face===w.face &&
          p.x1>=w.x0-.01 && p.x0<=w.x1+.01 && p.z1>=w.z0-.01 && p.z0<=w.z1+.01 &&
          p.h>=w.y0-.01 && p.y0<=w.h+.01).map(p=>p.i);
        bind(w);
      }
      buildings.push({room,support});
    }
    // Mirror non-structural cover too, so falling fragments land on crates.
    const base=new Float32Array(X.memory.buffer,X.sim_boxes(),X.sim_box_count()*7);
    for(let i=0;i<base.length/7;i++){
      if(plan.shellIds.has(i)||plan.rooms.has(i))continue;
      const [x0,y0,z0,x1,h,z1]=base.subarray(i*7,i*7+6);
      if(x1>x0&&h>y0&&z1>z0&&h>0)bind({i,x0,y0,z0,x1,h,z1,role:"existing"});
    }
    for(let i=0;i<count;i++)spawns.push([X.sim_sc_get(i,0),X.sim_sc_get(i,2)]);
    world.step(); // populate Rapier's query pipeline before the first event

    function clearFootprint(b){
      if(spawns.some(([x,z])=>inside(b,x,z,1.05)))return false;
      for(let i=0;i<count;i++)if(X.sim_sc_get(i,3)>0 && inside(b,X.sim_sc_get(i,0),X.sim_sc_get(i,2),.4)){
        const y=X.sim_sc_get(i,1);
        if(y+1.85>b.y0 && y<b.h)return false;
      }
      const flags=new Float32Array(X.memory.buffer,X.sim_flags(),X.sim_flag_count()*4);
      for(let i=0;i<flags.length;i+=4)if(inside(b,flags[i],flags[i+1],.95))return false;
      for(const {room} of buildings){
        const a=room.box;
        if(!inside(a,(b.x0+b.x1)/2,(b.z0+b.z1)/2,2))continue;
        for(const path of room.routes)for(const p of path)if(inside(b,p.x,p.z,.48))return false;
        for(const d of room.doors){
          const nx=d.face==="+x"?1:d.face==="-x"?-1:0,nz=d.face==="+z"?1:d.face==="-z"?-1:0;
          if(inside(b,a.cx+nx*a.w*.5+nz*d.u,a.cz+nz*a.d*.5-nx*d.u,.48))return false;
        }
      }
      const rows=new Float32Array(X.memory.buffer,X.sim_boxes(),X.sim_box_count()*7);
      for(let k=0;k<rows.length;k+=7){
        if(rows[k]<b.x1-.01&&rows[k+3]>b.x0+.01&&rows[k+2]<b.z1-.01&&rows[k+5]>b.z0+.01&&
           rows[k+1]<b.h-.015&&rows[k+4]>b.y0+.015)return false;
      }
      return true;
    }
    function settle(b,kind,key){
      // No suspended piles left behind when an upper floor later gives way.
      if(piles.size>=32||Math.abs(b.y0)>.035||!clearFootprint(b))return false;
      const c=centre(b);
      for(const other of piles.values())if(inside(other,c.x,c.z,.72))return false;
      // A collapsed bay sheds broad sections. Fit the spread to the space
      // left by the neighbouring structure, never through an active route.
      const w=b.x1-b.x0,d=b.z1-b.z0;
      const span=kind==="metal"?1.82:1.59;
      const along=Math.max(0,span-Math.max(w,d))/2;
      const across=Math.max(0,1.14-Math.min(w,d))/2;
      for(const f of [1,.58,.3]){
        const x=(w>=d?along:across)*f,z=(w>=d?across:along)*f;
        const wide={...b,x0:b.x0-x,x1:b.x1+x,z0:b.z0-z,z1:b.z1+z};
        if(clearFootprint(wide)){b=wide;break;}
      }
      const i=X.sim_sc_box_add(c.x,c.z,(b.x1-b.x0)/2,(b.z1-b.z0)/2,0,b.h,65);
      if(i<0)return false;
      // IDs are recycled by WASM. Keep the original vertex tag permanently
      // hidden. Its new occupant is drawn in a separate instanced batch.
      const pile={...b,y0:0,i,role:"wreckage",material:kind};
      piles.set(i,pile);bind(pile);
      wreckage.add(i,pile,kind,key);
      changed=true;
      return true;
    }
    function fracture(b,hit,key,kind){
      if(chipBudget>0){
        chipBudget--;
        chips.spawn(b,hit,key,kind);
      }
    }
    const rubble=SalvoRubble.create(R,world,scene,{
      cut:hooks.cut,settle,sweep:crush.sweep,deposit:hooks.scatter?.land,shatter(b,p,key,kind){
        impacts++;fracture(b,p,key,kind);
        hooks.dust?.burst(p,key,true,kind);
        // Only a substantial landing can crush the props it lands on.
        if((b.x1-b.x0)*(b.z1-b.z0)>.5 && b.y0>.24){
          for(const target of parts.values()){
            if(!Object.hasOwn(materials,target.role)||removed.has(target.i))continue;
            if(Math.abs(b.y0-target.h)<.07&&b.x0<target.x1-.02&&b.x1>target.x0+.02&&
               b.z0<target.z1-.02&&b.z1>target.z0+.02)secondary.add(target.i);
          }
        }
        if(tick>=nextImpact){
          hooks.sound?.(p,"land");
          nextImpact=tick+10;
        }
      }
    });
    function glass(b,point){
      if(!fixed.has(b.i))return;
      unbind(b.i);panes++;
      hooks.stage?.(b.i,3);
      fracture(b,point,hash(b.i),"glass");
      if(tick>=nextGlass){hooks.sound?.(point,"glass");nextGlass=tick+3;}
    }
    function breakParts(ids,points){
      const lost=[...ids].sort((a,b)=>a-b);
      if(!lost.length)return;
      for(const {room,support} of buildings){
        for(const i of support.remove(ids)){
          X.sim_sc_box_remove(i);
          lost.push(i);detached++;
        }
        if(!room.roofs.some(p=>support.active(p.i)))hooks.stage?.(room.id,3);
        for(const w of room.windows)if(!w.bearings.some(i=>support.active(i)))glass(w,centre(w));
      }
      // Finish removing supports before adding any dynamic body.
      for(const i of lost){
        unbind(i);
        removed.add(i);hooks.stage?.(i,3);
      }
      let overhead=null;
      const x=X.sim_sc_get(0,0),y=X.sim_sc_get(0,1),z=X.sim_sc_get(0,2);
      for(const i of lost){
        const p=parts.get(i), kind=material(p), key=hash(i), hit=points.get(i)||centre(p);
        rubble.spawn(p,hit,key,kind);
        fracture(p,hit,key,kind);
        hooks.dust?.burst(hit,key,false,kind);
        if((p.role==="roof"||p.role==="floor"||p.role==="landing")&&p.y0>y+1.7&&
           inside(p,x,z,.24)&&(!overhead||p.y0<overhead.y0))overhead=p;
      }
      if(overhead&&X.sim_sc_get(0,3)>0){
        // Do not warn a player protected by a surviving upper deck.
        const shield=[...parts.values()].some(p=>!removed.has(p.i)&&p.h<=overhead.y0&&
          p.y0>y+1.7&&inside(p,x,z,0));
        if(!shield)hooks.warn?.();
      }
      const origin=parts.get(lost[0]);
      hooks.sound?.(overhead?centre(overhead):points.get(origin.i)||centre(origin),
        overhead||lost.length>1||origin.role==="roof"||origin.role==="floor"?"collapse":material(origin));
      breaks+=lost.length;
      changed=true;
    }

    function line(a,b,glazing){
      const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z, len=Math.hypot(x,y,z);
      if(!(len>.0001))return;
      // The simulation already clipped the segment against opaque cover.
      const ray=new R.Ray(a,{x:x/len,y:y/len,z:z/len});
      world.intersectionsWithRay(ray,len,true,hit=>{
        const p=handles.get(hit.collider.handle);
        if(p?.role==="glass")glazing.set(p.i,{p,hit:ray.pointAt(hit.timeOfImpact)});
        return true;
      },R.QueryFilterFlags.EXCLUDE_SOLIDS);
    }
    function blast(hit,radius,glazing,pending,points){
      const affected=[];
      world.intersectionsWithShape(hit,identity,new R.Ball(radius),c=>{
        const p=handles.get(c.handle);
        if(p&&p.role!=="existing")affected.push(p);
        return true;
      });
      // Query callbacks borrow WASM memory. Mutate only after enumeration.
      affected.sort((a,b)=>a.i-b.i);
      for(const p of affected){
        const q=nearest(p,hit);
        const falloff=1-Math.hypot(q.x-hit.x,q.y-hit.y,q.z-hit.z)/radius;
        if(p.role==="glass"){glazing.set(p.i,{p,hit:q});continue;}
        const hp=X.sim_box_hp(p.i);
        if(hp<=0)continue;
        const amount=falloff>.45?hp:Math.round(falloff*165);
        if(amount<=0)continue;
        points.set(p.i,q);
        X.sim_sc_box_damage(p.i,amount);
        if(X.sim_box_hp(p.i)<=0)pending.add(p.i);
      }
    }
    // All actor damage is applied before the native tick publishes entities.
    function beforeTick(){
      if(X.sim_event_count()===0)deaths.clear();
      tick++;chipBudget=7;hooks.dust?.tick();
      if(!rubble.stats().active&&!chips.stats().active)return;
      rubble.beforeStep();
      crush.beginTick();
      world.step();
      rubble.afterStep();
      crush.endTick();
      chips.tick();
    }
    function afterTick(first){
      const pending=new Set(),points=new Map(),glazing=new Map(),shocks=[];
      if(first<512&&first===X.sim_event_count()&&!secondary.size&&!changed)return;
      for(const id of secondary){
        const hp=X.sim_box_hp(id);
        if(hp>0)X.sim_sc_box_damage(id,hp);
        pending.add(id);
      }
      secondary.clear();
      const data=new Float32Array(X.memory.buffer), start=X.sim_events()>>>2;
      for(let k=first;k<X.sim_event_count();k++){
        const o=start+k*8, e=data[o];
        if(e!==1&&e!==6&&e!==23)continue;
        if(e===1){
          line({x:data[o+1],y:data[o+2],z:data[o+3]},
            {x:data[o+4],y:data[o+5],z:data[o+6]},glazing);
        }else if(e===6){
          const point={x:data[o+1],y:data[o+2],z:data[o+3]};
          const r=clamp(data[o+5]*6,2,7.5);
          blast(point,r,glazing,pending,points);
          shocks.push({point,r});
        }else{
          const id=data[o+1]|0, stage=data[o+2]|0;
          if(piles.has(id)){
            if(stage>=3)pending.add(id);
          }else if(parts.has(id)&&!removed.has(id)){
            if(stage<3)hooks.stage?.(id,stage);
            else pending.add(id);
            if(!points.has(id))points.set(id,{x:data[o+3],y:data[o+4],z:data[o+5]});
          }else if(stage>=3)unbind(id);
        }
      }
      // A large collapse can fill the display event buffer. Native collision
      // still wins, even when no more presentation events can be recorded.
      if(X.sim_event_count()>=512){
        for(const i of fixed.keys())if((piles.has(i)||parts.has(i))&&X.sim_box_hp(i)<=0)pending.add(i);
      }
      for(const {p,hit} of [...glazing.values()].sort((a,b)=>a.p.i-b.p.i))glass(p,hit);
      for(const i of pending)if(piles.has(i)){
        const p=piles.get(i);
        wreckage.remove(i);piles.delete(i);unbind(i);pending.delete(i);
        fracture(p,centre(p),hash(i),material(p));changed=true;
      }
      breakParts(pending,points);
      for(const {point,r} of shocks){
        rubble.shock(point,r);
        hooks.impulse?.(point,r);
      }
      if(changed){hooks.layout?.(removed,piles);changed=false;}
    }
    function dispose(){
      if(disposed)return;
      disposed=true;
      chips.dispose();rubble.dispose();wreckage.dispose();hooks.dust?.dispose();hooks.scatter?.dispose();
      world.free();
    }
    return {beforeTick,afterTick,dispose,crushed:k=>deaths.has(k),
      stats:()=>({tick,breaks,detached,panes,impacts,cover:piles.size,crush:crush.stats(),
        rubble:rubble.stats(),chips:chips.stats()}),
      cover:()=>[...piles.values()].map(p=>({...p}))};
  }
  return {create};
})();
