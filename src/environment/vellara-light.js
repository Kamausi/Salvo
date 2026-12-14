// Old Town floor bounce. Reuse the material batches and the authored shop
// openings. Direct sun and moving shadows still come from the shadow map.
const {vellaraSlab,vellaraDeckLighting}=(()=>{
  const layouts=new WeakMap(), ranges=new WeakMap();

  function sources(room,h){
    let layout=layouts.get(room);
    if(!layout){
      layout=vellaraRoomLayout(room);
      layouts.set(room,layout);
    }
    // Half-landings see the upper portions of the downstairs openings.
    let storey=layout[0];
    for(const s of layout)if(s.floor<=h+.01)storey=s;
    const lamps=storey.lamps.filter(l=>l.y>h+.38).map(l=>({
      x:l.x,z:l.z,owner:FerroOwners.at(l.x,l.y,l.z)-1,
      invRadius:1/Math.max(1.05,(l.y-h)*.72)**2
    }));
    const holes=[];
    for(const {f,bays} of storey.sides){
      const facing=-(f.nx*SUN.x+f.nz*SUN.z);
      const slope=facing>.06?1/facing:0,drift=(f.tx*SUN.x+f.tz*SUN.z)*slope;
      // Clip a shaft through both faces of the reveal, including the
      // narrowing of its clear width at grazing incidence.
      for(const d of bays)if(d.top>h){
        const half=d.width*.5;
        holes.push({f,u:d.u,half,sill:Math.max(0,d.bottom-h),sky:d.door?1:.76,
          rise:SUN.y*slope,drift,shift:drift*room.thickness*.5,
          clear:half-Math.abs(drift)*room.thickness*.5,
          head:d.top-h-room.thickness*SUN.y*slope});
      }
    }
    // Keep the hot distance loop independent of the different native
    // shapes for treads, walls, rails and furniture.
    const feet=room.parts.filter(o=>o.y0<h+.025&&o.h>h+.06)
      .map(({x0,x1,z0,z1,i})=>({x0,x1,z0,z1,i}));
    const ids=Array.from(new Set(feet.map(o=>o.i).concat(lamps.map(l=>l.owner))));
    return {lamps,holes,feet,ids,missing:new Uint8Array(ids.length),rain:WEATHER};
  }

  function penumbra(v){
    const x=Math.max(0,Math.min(1,.5+v*1.92));
    return x*x*(3-2*x);
  }
  function shade(run,positions,colors,indexed,feet,lamps){
    const {holes,tint}=run;
    const start=indexed?run.vertex:run.index,end=start+(indexed?run.vertices:run.indices);
    const sunlight=run.rain ? .08 : 1;
    for(let i=start;i<end;i++){
      const j=i*3,x=positions[j],z=positions[j+2];
      let dist2=1,warm=0,sky=0,sun=0;
      for(let k=0;k<feet.length;k++){
        const o=feet[k];
        const dx=Math.max(o.x0-x,0,x-o.x1),dz=Math.max(o.z0-z,0,z-o.z1);
        dist2=Math.min(dist2,dx*dx+dz*dz);
      }
      // Broad bounce occlusion, then a much closer shadow at the plinth.
      const ao=1-.38*Math.exp(-dist2*6.8)-.42*Math.exp(-dist2*98);
      for(let k=0;k<lamps.length;k++){
        const l=lamps[k];
        const dx=x-l.x,dz=z-l.z;
        const r2=(dx*dx+dz*dz)*l.invRadius;
        warm+=1/((1+r2)*(1+.34*r2));
      }
      for(const a of holes){
        const {f}=a,dx=x-f.cx,dz=z-f.cz;
        const t=dx*f.nx+dz*f.nz,u=dx*f.tx+dz*f.tz-a.u;
        if(t<0)continue;
        // Sky visible from the floor grows away from a high sill. Door
        // spill reaches all the way to the street at ground level.
        const side=Math.max(0,Math.abs(u)-a.half*.6);
        const depth=t-a.sill*.86;
        const q=depth*depth*.44+side*side*1.39;
        sky+=a.sky/((1+q)*(1+.23*q));
        if(a.rise>0&&a.clear>0){
          const height=t*a.rise;
          const edge=a.clear-Math.abs(u+t*a.drift+a.shift);
          sun=Math.max(sun,penumbra(Math.min(edge,height-a.sill,a.head-height)));
        }
      }
      sun*=sunlight;
      sky=Math.min(1.5,sky);
      colors[j]  =tint.r*ao*(1.18+1.63*warm+.92*sky+1.09*sun);
      colors[j+1]=tint.g*ao*(1.15+1.02*warm+1.02*sky+.82*sun);
      colors[j+2]=tint.b*ao*(1.09+.47*warm+1.17*sky+.48*sun);
    }
  }

  // Keep the old slab's underside and exposed edges, including their UVs.
  // Only the upward face needs a grid. Both draws inherit the same part ID.
  function vellaraSlab(room,mat,w,h,d,x,y,z,col,tile){
    if(MAPID!==0)return box(mat,w,h,d,x,y,z,col,{tu:tile});
    const shell=new THREE.BoxGeometry(w,h,d);
    const {position:p,normal:n,uv}=shell.attributes;
    shell.setIndex(Array.from(shell.index.array).filter(i=>n.getY(i)<.5));
    for(let i=0;i<p.count;i++){
      const px=x+p.getX(i),py=y+p.getY(i),pz=z+p.getZ(i);
      if(n.getY(i))uv.setXY(i,px/tile,pz/tile);
      else if(n.getX(i))uv.setXY(i,-n.getX(i)*pz/tile,py/tile);
      else uv.setXY(i,n.getZ(i)*px/tile,py/tile);
    }
    put(mat,shell,x,y,z,col);
    const top=new THREE.PlaneGeometry(w,d,Math.ceil(w/.14),Math.ceil(d/.14)).rotateX(-Math.PI/2);
    const a=top.attributes;
    for(let i=0;i<a.position.count;i++)
      a.uv.setXY(i,(x+a.position.getX(i))/tile,(z+a.position.getZ(i))/tile);
    const batch=BK[mat],vertex=batch.count,index=batch.used;
    put(mat,top,x,y+h*.5,z,col);
    if(vertex===batch.count)return;
    const run={...sources(room,y+h*.5),tint:lin(col),vertex,index,
      vertices:batch.count-vertex,indices:batch.used-index};
    shade(run,batch.data.position,batch.data.color,true,run.feet,run.lamps);
    // Each rebuild creates new batches. Retain only ranges, never a second
    // copy of the geometry. Shared stone trim outside these ranges is inert.
    if(!batch.vellaraRanges){
      batch.vellaraRanges=[];
      ranges.set(MAT[mat],batch.vellaraRanges);
    }
    batch.vellaraRanges.push(run);
  }

  function vellaraDeckLighting(group){
    const decks=[];
    for(const m of group.children){
      const runs=ranges.get(m.material);
      if(runs)decks.push({runs,geometry:m.geometry});
    }
    function update(removed){
      for(const {runs,geometry} of decks){
        const {position,color}=geometry.attributes;
        let dirty=false;
        for(const run of runs){
          let changed=run.rain!==WEATHER;
          run.rain=WEATHER;
          for(let i=0;i<run.ids.length;i++){
            const missing=removed?.has(run.ids[i])?1:0;
            if(missing!==run.missing[i])changed=true;
            run.missing[i]=missing;
          }
          if(!changed)continue;
          // Re-evaluate from the original tint, even for non-monotonic
          // replay seeks and after the indexed WebGL1 fallback expands.
          const feet=removed?run.feet.filter(p=>!removed.has(p.i)):run.feet;
          const lamps=removed?run.lamps.filter(l=>!removed.has(l.owner)):run.lamps;
          shade(run,position.array,color.array,!!geometry.index,feet,lamps);
          dirty=true;
        }
        if(dirty)color.needsUpdate=true;
      }
    }
    update();
    return update;
  }
  return {vellaraSlab,vellaraDeckLighting};
})();
