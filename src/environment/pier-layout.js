// Classic local match adapter. Pier 07 and Classic use metres, +Y up and
// the same floor datum. Keep the quay in world coordinates, including the
// covered workshops. The source AABBs come from the visible Pier builder.
const SalvoPierLayout=(()=>{
  const modes=Object.freeze([0,2,3,7,8,9,12,13,16]);
  const supports=mode=>modes.includes(mode);
  const revision="pier-07-v1";

  // Like the existing floorplan adapter, this is tied to src/assets/sim.wasm.
  // Its native map loader understands IDs 0..6. Reuse the 60 m grid of
  // a freshly initialized small match, replacing the host's three object
  // counts before the first tick. Never replace or patch the WASM module.
  // Check against the live accessors before writing to any of these fields.
  const counts=[
    [177632,"sim_box_count"],[354496,"sim_ladder_count"],[3312,"sim_vehicle_count"]
  ];
  function preflight(X,h,colliders){
    if(h.map!==7||!supports(h.mode)||h.remoteAppearance||h.floorplan||h.fracture!==undefined||
       h.cascade!==undefined||h.bedrooms!==undefined)throw Error("Unsupported Pier 07 match");
    const ints=new Int32Array(X.memory.buffer);
    if(X.sim_map_id()!==0||X.sim_mode_id()!==h.mode||X.sim_tick_count()!==0||
       X.sim_half()!==30||X.sim_grid_size()!==60||X.sim_grid()!==263296||
       X.sim_boxes()!==355600||X.sim_box_count()!==84||
       X.sim_ladders()!==353920||X.sim_ladder_count()!==4||
       X.sim_vehicles()!==375200||X.sim_vehicle_count()!==([12,13].includes(h.mode)?0:2)||
       X.sim_ent_stride()!==24||X.sim_ent_count()<1||X.sim_ent_count()>32||
       !counts.every(([address,read])=>ints[address>>>2]===X[read]()))
      throw Error("Pier 07 requires a fresh compatible Classic simulation");
    if(!Array.isArray(colliders)||colliders.length!==92)throw Error("Incomplete Pier 07 layout");
    for(const {min:a,max:b} of colliders) {
      if(!a||!b||a.length!==3||b.length!==3||![...a,...b].every(Number.isFinite)||
         a[0]<-14||b[0]>14||a[1]<0||b[1]>12||a[2]<-19||b[2]>14||
         Math.fround(b[0]-a[0])<=Math.fround(.1)||Math.fround(b[2]-a[2])<=Math.fround(.1)||
         Math.fround(b[1])<=Math.fround(a[1]))throw Error("Invalid Pier 07 collider");
    }
    for(const [address] of counts)ints[address>>>2]=0;
  }

  function install(X,h,colliders){
    preflight(X,h,colliders);
    const shellIds=new Set();
    function add(x0,y0,z0,x1,y1,z1){
      const i=X.sim_sc_box_add((x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,y0,y1,0);
      if(i!==shellIds.size)throw Error("Pier 07 collision allocation failed");
      shellIds.add(i);
    }
    // Script edits refresh navigation only near the changed rectangle.
    // Sweep the central area once to remove stale cells in open lanes.
    // The first real solid reuses this temporary slot.
    const sweep=X.sim_sc_box_add(0,-3,17,19,0,2,0);
    if(sweep!==0)throw Error("Pier 07 navigation refresh failed");
    X.sim_sc_box_remove(sweep);
    for(const {min,max} of colliders)add(...min,...max);

    // Match the walkable limits of movement.mjs with Classic's 32 cm hull.
    // Fill the unused parts of the grid so bots cannot path outside. A box
    // can span at most 40 m, so each 60 m transverse strip needs two halves.
    for(const [west,east] of [[-30,-12.32],[12.32,30]])
      for(const z of [-30,0])add(west,-1,z,east,14,z+30);
    add(-12.32,-1,-30,12.32,14,-19.12);
    add(-12.32,-1,13.02,12.32,14,30);

    // Seed some patrols through the workshop door, cargo run, quay and
    // warehouse. Objective modes keep their own priority and destinations.
    if([0,2,7,8,9].includes(h.mode)){
      const goals=[[-5.5,3.5],[.5,-4.5],[.5,-11.5],[6.5,-.5]];
      for(const team of [0,1])goals.forEach(([x,z],slot)=>
        X.sim_sc_bot_goal(team,slot,x,z,1.5,.19,1,-1));
    }
    const afterTick=deployments(X,h,colliders);
    afterTick();
    return {rooms:new Map(),shellIds,revision,pier:true,solids:colliders.length,afterTick};
  }

  // Evaluate sight across the static waist-high cover only at deployment.
  // Every actor still uses Classic movement, collision and navigation.
  function screened(walls,x,z,dx,dz){
    for(const {min,max} of walls){
      let entry=0,exit=1;
      if(dx===0){if(x<min[0]||x>max[0])continue;}
      else{
        const a=(min[0]-x)/dx,b=(max[0]-x)/dx;
        entry=Math.max(0,Math.min(a,b));exit=Math.min(1,Math.max(a,b));
        if(entry>exit)continue;
      }
      if(dz===0){if(z>=min[2]&&z<=max[2])return true;}
      else{
        const a=(min[2]-z)/dz,b=(max[2]-z)/dz;
        if(Math.max(entry,Math.min(a,b))<=Math.min(exit,Math.max(a,b)))return true;
      }
    }
    return false;
  }

  function deployments(X,h,colliders){
    const blocked=new Uint8Array(X.memory.buffer,X.sim_grid(),3600);
    const walls=colliders.filter(c=>c.min[1]<1.45&&c.max[1]>1.45);
    const sites=[];
    // Use actual walkable cells, including indoor floors. A low obstacle can
    // be stepped over by the nav solver but must never be a starting point.
    for(let z=-16.5;z<=10.5;z+=2)for(let x=-10.5;x<=10.5;x+=2){
      if(blocked[(z+29.5)*60+x+29.5])continue;
      if(colliders.some(({min,max})=>min[1]<1.8&&max[1]>0&&
        x>min[0]-.4&&x<max[0]+.4&&z>min[2]-.4&&z<max[2]+.4))continue;
      sites.push({x,z});
    }
    const free=[2,7,8,9,12].includes(h.mode);
    const n=X.sim_ent_count(),stride=X.sim_ent_stride();
    const f=new Float32Array(X.memory.buffer),actors=X.sim_ents()>>>2,move=X.sim_move_buf()>>>2;
    const alive=new Uint8Array(n),waiting=new Uint8Array(n),teams=new Uint8Array(n);
    let seed=(h.seed^0x765c91a3)>>>0;
    function pick(id,start){
      const team=teams[id];
      const side=team===0?-1:1;
      let best=-Infinity,site;
      // Stable tie breaking is local to this layout. Never consume the
      // simulation RNG or depend on render frequency for respawns.
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      for(let i=0;i<sites.length;i++){
        const candidate=sites[(i+seed)%sites.length],{x,z}=candidate;
        if(start&&!free&&(side*x<4||z< -9))continue;
        // Make the player's first look through the wide workshop door
        // rather than directly into a wall in a random solo spawn.
        if(start&&free&&id===0&&screened(walls,x,z,6,0))continue;
        let nearest=1000,danger=225;
        for(let j=0;j<n;j++){
          if(j===id||!alive[j]||waiting[j])continue;
          const p=actors+j*stride,dx=f[p]-x,dz=f[p+2]-z,d=dx*dx+dz*dz;
          nearest=Math.min(nearest,d);
          if((free||teams[j]!==team)&&d<danger)
            danger=Math.min(danger,d+(screened(walls,x,z,dx,dz)?80:0));
        }
        if(nearest<1)continue;
        // The first two sides enter from the opposed workshop and hall.
        // Later deployments can swap ends to avoid occupied exits.
        const score=start&&!free ? Math.min(nearest,36)-.7*(x-side*7)**2-.25*(z-(team?-.5:3.5))**2 :
          danger+Math.min(64,nearest)*1.7-(free?0:Math.max(0,-side*x));
        if(score>best){best=score;site=candidate;}
      }
      if(!site)throw Error("No clear Pier 07 deployment");
      return site;
    }
    // Only local simulation uses this adapter. Its view remains native
    // slot 0, including Theater (which follows actors using the camera).
    // sim_set_view(0) republishes all output buffers after a move.
    X.sim_set_view(0);
    return function afterTick(){
      let total=0,count=0;
      for(let i=0,p=actors;i<n;i++,p+=stride){
        const live=f[p+7]>0;
        // A fresh Standoff round also redeploys last round's survivors.
        waiting[i]=live&&(!alive[i]||Math.abs(f[p])>14||f[p+2]<-20||f[p+2]>14);
        alive[i]=live;
        total+=live;count+=waiting[i];
      }
      if(!count)return;
      for(let i=0;i<n;i++)teams[i]=X.sim_team(i);
      for(let i=0;i<n;i++)if(waiting[i]){
        const {x,z}=pick(i,total===count);
        X.sim_get_move(i);
        f[move]=x;f[move+1]=0;f[move+2]=z;
        f[move+3]=f[move+4]=f[move+5]=0;f[move+6]=1;
        X.sim_set_move(i);
        // Later slots in this deployment can already see the occupied pad.
        f[actors+i*stride]=x;f[actors+i*stride+2]=z;
        waiting[i]=0;
      }
      X.sim_set_view(0);
    };
  }
  return Object.freeze({install,modes,supports,revision});
})();
