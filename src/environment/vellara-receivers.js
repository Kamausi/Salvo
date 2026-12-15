// Sub-cell sky visibility on the shop side of a thick wall. The district's
// coarse 1.875 m probes still supply all multi-bounce colour. This pass
// resolves the window lobes that an offset lookup can miss behind a stair.
const vellaraReceivers=(()=>{
  const groups=new WeakMap(),prepared=new WeakSet(),interiors=new WeakMap();
  const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const scale=6; // 16 2/3 cm between temporary samples on dense receivers.

  function material(mat){
    if(prepared.has(mat))return;
    const old=mat.onBeforeCompile,key=mat.customProgramCacheKey;
    // Some of the same pottery or fabric can occur outside these rooms.
    mat.defaultAttributeValues={...mat.defaultAttributeValues,openingFlux:[0,0,0]};
    mat.customProgramCacheKey=function(){return key.call(this)+'|opening-flux';};
    mat.onBeforeCompile=function(sh,renderer){
      old.call(this,sh,renderer);
      sh.vertexShader='attribute vec3 openingFlux; varying vec3 vOpeningFlux;\n'+
        sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vOpeningFlux=openingFlux;');
      sh.fragmentShader='varying vec3 vOpeningFlux;\n'+
        sh.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
          reflectedLight.indirectDiffuse*=1.+1.38*vOpeningFlux;`);
    };
    prepared.add(mat);
    mat.needsUpdate=true;
  }

  // Record spans during batching. No room ID, copy of the pose or mesh
  // reference needs to travel in the exported lighting scene.
  function tag(batch,room,items,vertex,index){
    if(batch.count===vertex)return;
    const runs=batch.openings??=[],last=runs[runs.length-1];
    if(last && last.room===room && last.items===items && vertex===last.end && index===last.stop){
      last.end=batch.count;last.stop=batch.used;
    }else runs.push({room,items,vertex,index,end:batch.count,stop:batch.used});
  }

  function bind(group,batch,mesh){
    if(!batch.openings)return;
    let rooms=groups.get(group);
    if(!rooms){rooms=new Map();groups.set(group,rooms);}
    material(mesh.material);
    const g=mesh.geometry;
    g.setAttribute('openingFlux',new THREE.BufferAttribute(new Uint8Array(3*g.attributes.position.count),3,true));
    for(const span of batch.openings){
      const {room}=span;
      // Wall runs exist even in shops with no deliveries. Use the same
      // ground clutter the builder placed, without changing span type.
      const items=interiors.get(room)??span.items;
      let site=rooms.get(room);
      if(!site){
        site={room,layout:vellaraRoomLayout(room),runs:[],items:null,ids:new Set(),hidden:new Set(),ready:false};
        for(const part of room.parts)if(part.i>=0)site.ids.add(part.i);
        // Window sensors live outside the native wall/step ID range.
        for(const {bays} of site.layout[0].sides)for(const p of bays)
          if(!p.door&&p.i>=0)site.ids.add(p.i);
        rooms.set(room,site);
      }
      if(items&&!site.items){
        site.items=items;
        for(const part of items)if(part.i>=0)site.ids.add(part.i);
      }
      site.runs.push({mesh,span});
    }
  }

  function paint(site,removed,dirty){
    const field=vellaraOpenings.build(site.room,site.layout,site.items,removed);
    const cells=new Map(),rgb=[0,0,0];
    // Only deliveries use the dense grid. Avoid constructing a tile field
    // for walls that already receive the room-wide bake.
    const ground=site.runs.some(r=>r.span.items)&&vellaraOpenings.tiles(field,site.room,site.items);
    // Positive and negative hemispheres, with a common visibility query.
    // Tangents to a wall share the same side of its reveal at cell edges.
    function at(i,j,k){
      const key=(i*2048+j)*2048+k;
      let lobes=cells.get(key);
      if(!lobes){
        lobes=new Float32Array(18);
        for(let a=0;a<axes.length;a++){
          const n=axes[a];
          vellaraOpenings.sample(field,i/scale,field.floor+j/scale,k/scale,n[0],n[1],n[2],rgb);
          lobes.set(rgb,3*a);
        }
        if(ground)vellaraOpenings.returnLight(ground,i/scale,field.floor+j/scale,k/scale,lobes);
        cells.set(key,lobes);
      }
      return lobes;
    }
    function gather(x,y,z,u,v,w){
      const sx=x*scale,sy=(y-field.floor)*scale,sz=z*scale;
      const ix=Math.floor(sx),iy=Math.floor(sy),iz=Math.floor(sz);
      const dx=sx-ix,dy=sy-iy,dz=sz-iz;
      const a=u<0?3:0,b=v<0?9:6,c=w<0?15:12;
      const xx=u*u,yy=v*v,zz=w*w;
      rgb[0]=rgb[1]=rgb[2]=0;
      let r=0,g=0,blue=0;
      for(let i=0;i<8;i++){
        const p=at(ix+(i&1),iy+((i>>1)&1),iz+(i>>2));
        const weight=((i&1)?dx:1-dx)*((i&2)?dy:1-dy)*((i&4)?dz:1-dz);
        r+=weight*(xx*p[a]+yy*p[b]+zz*p[c]);
        g+=weight*(xx*p[a+1]+yy*p[b+1]+zz*p[c+1]);
        blue+=weight*(xx*p[a+2]+yy*p[b+2]+zz*p[c+2]);
      }
      rgb[0]=r;rgb[1]=g;rgb[2]=blue;
    }
    // A broad reflected sky is already present in the probes. Compress
    // the local correction near large openings instead of adding sun twice.
    const pack=x=>Math.round(255*x/(x+.048));
    for(const {mesh,span} of site.runs){
      const g=mesh.geometry,{position:p,normal:n,openingFlux:light}=g.attributes;
      const start=g.index?span.vertex:span.index,end=g.index?span.end:span.stop;
      const wall=!span.items;
      for(let i=start;i<end;i++){
        const y=p.getY(i);
        if(y>field.top||y<field.floor-.005)continue;
        const x=p.getX(i),z=p.getZ(i),u=n.getX(i),v=n.getY(i),w=n.getZ(i);
        // The coarse wall mesh has no neighbours behind its surface.
        // Move just inside, measuring the exact orientation there.
        if(wall)vellaraOpenings.sample(field,x+.018*u,y,z+.018*w,u,v,w,rgb);
        else gather(x+.032*u,y+.032*v,z+.032*w,u,v,w);
        const j=3*i;
        light.array[j]=pack(rgb[0]);
        light.array[j+1]=pack(rgb[1]);
        light.array[j+2]=pack(rgb[2]);
      }
      dirty.add(light);
    }
  }

  function mount(group){
    const rooms=groups.get(group);
    function update(removed){
      if(!rooms)return;
      const dirty=new Set();
      for(const site of rooms.values()){
        let changed=!site.ready;
        for(const id of site.ids){
          const hidden=!!removed?.has(id);
          if(hidden===site.hidden.has(id))continue;
          changed=true;
          if(hidden)site.hidden.add(id);else site.hidden.delete(id);
        }
        if(changed){
          paint(site,site.hidden,dirty);
          site.ready=true;
        }
      }
      for(const attr of dirty)attr.needsUpdate=true;
    }
    update();
    return update;
  }
  function goods(group,room){
    return groups.get(group)?.get(room)?.runs.filter(r=>r.span.items)??[];
  }
  return {tag,bind,mount,goods,furnish(room,items){interiors.set(room,items);}};
})();
