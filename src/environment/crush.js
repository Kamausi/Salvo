// Local 60 Hz only. Rapier supplies the swept faces; the native simulation
// owns health, mode protections, attribution and respawns.
const SalvoCrush = (() => {
  const radius=.30, history=128;
  const excluded=4096|8192|16384|131072; // vehicle, spectator or downed

  // Gameplay tuning in metres and m/s. Broad plates crush even when thin.
  // Cap the contribution of speed so a fast chip cannot act like a slab.
  function severity(a,b,speed,material) {
    const weight=material==='wood' ? .45 : material==='metal' ? 1.15 : material==='concrete' ? 1 : 0;
    const area=Math.min((a.x1-a.x0)*(a.z1-a.z0),(b.x1-b.x0)*(b.z1-b.z0));
    const volume=area*Math.min(a.h-a.y0,b.h-b.y0);
    if(volume<.012 || speed<=2.5) return 0;
    const size=volume+.48*Math.max(0,area-.75);
    const fall=Math.min(2,(speed*speed-6.25)/18.75);
    return Math.min(260,Math.round(250*size*weight*fall));
  }

  // Intersect the vertical time interval with a circular player footprint.
  // Distance to a moving interval is convex. Bisect its squared-distance
  // derivative so a diagonal corner miss cannot hit via the union AABB.
  function crosses(a,b,x,z,lo,hi) {
    const l=b.x0-a.x0, r=b.x1-a.x1, near=b.z0-a.z0, far=b.z1-a.z1;
    for(let i=0;i<16;i++) {
      const t=i===0 ? lo : i===1 ? hi : (lo+hi)/2;
      const dx=Math.max(0,a.x0+l*t-x,x-a.x1-r*t);
      const dz=Math.max(0,a.z0+near*t-z,z-a.z1-far*t);
      if(dx*dx+dz*dz<=radius*radius) return true;
      const rate=dx*(x<a.x0+l*t ? l : -r)+dz*(z<a.z0+near*t ? near : -far);
      if(i===0 && rate>=0 || i===1 && rate<=0) return false;
      if(rate<0) lo=t;
      else hi=t;
    }
    return false;
  }

  function create(X,onEvent) {
    const stride=X.sim_ent_stride(), count=X.sim_ent_count();
    const actors=Array.from({length:count},(_,slot)=>({
      slot, seen:new Float64Array(history).fill(NaN), next:0, pending:0
    }));
    let f, boxes, end, ticks=0, contacts=0, sheltered=0, hits=0, deaths=0, damage=0;
    function beginTick() {
      ticks++;
      if(f?.buffer!==X.memory.buffer) f=new Float32Array(X.memory.buffer);
      boxes=X.sim_boxes()>>>2;
      end=boxes+7*X.sim_box_count();
      const base=X.sim_ents()>>>2;
      for(const actor of actors) {
        const i=actor.slot, p=base+i*stride;
        actor.pending=0;
        actor.active=f[p+7]>0 && !(f[p+23]&excluded) && X.sim_sc_get(i,3)>0;
        if(!actor.active) continue;
        actor.x=X.sim_sc_get(i,0);
        actor.y=X.sim_sc_get(i,1);
        actor.z=X.sim_sc_get(i,2);
        actor.top=actor.y+f[p+21];
      }
    }

    // A plate can step past a thin ceiling in a single sweep. Check only
    // actual potential contacts against the current native overhead solids.
    function underCover(actor,start) {
      for(let p=boxes;p<end;p+=7) {
        if(f[p+1]>=actor.top-.01 && f[p+4]<=start+.01 &&
           f[p]<=actor.x && f[p+3]>=actor.x && f[p+2]<=actor.z && f[p+5]>=actor.z) return true;
      }
      return false;
    }

    function sweep(a,b,downSpeed,key,material) {
      const drop=a.y0-b.y0;
      if(!(drop>0) || !Number.isFinite(key)) return;
      const amount=severity(a,b,downSpeed,material);
      if(!amount) return;
      const left=Math.min(a.x0,b.x0)-radius, right=Math.max(a.x1,b.x1)+radius;
      const near=Math.min(a.z0,b.z0)-radius, far=Math.max(a.z1,b.z1)+radius;
      for(const actor of actors) {
        if(!actor.active || actor.x<left || actor.x>right || actor.z<near || actor.z>far ||
            b.y0>actor.top || a.y0<=actor.y+.02) continue;
        const lo=Math.max(0,(a.y0-actor.top)/drop);
        const hi=Math.min(1,(a.y0-actor.y-.02)/drop);
        if(!crosses(a,b,actor.x,actor.z,lo,hi) || actor.seen.includes(key)) continue;
        if(underCover(actor,a.y0)) { sheltered++; continue; }
        actor.seen[actor.next++ % history]=key;
        contacts++;
        // Adjacent pieces from one collapse should not multiply one impact.
        actor.pending=Math.max(actor.pending,amount);
      }
    }

    function endTick() {
      for(const actor of actors) {
        if(!actor.pending) continue;
        const i=actor.slot, first=X.sim_event_count();
        X.sim_sc_damage(i,actor.pending);
        actor.pending=0;
        const base=X.sim_events()>>>2, n=X.sim_event_count();
        let dealt=0;
        for(let j=first;j<n;j++) {
          const p=base+8*j;
          if(f[p+1]!==i || f[p+2]!==i) continue;
          if(f[p]===2) {
            dealt=f[p+5];
            hits++;
            damage+=dealt;
          } else if(f[p]===3) deaths++;
          else continue;
          onEvent?.(j,i,dealt);
        }
      }
    }
    function stats() { return {ticks,contacts,sheltered,hits,deaths,damage}; }
    return {beginTick,sweep,endTick,stats};
  }
  return {create};
})();
