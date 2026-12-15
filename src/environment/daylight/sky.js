// Indirect daylight after a partial floor collapse. All three fields use
// the same probe coordinates, material tints and Monte Carlo sample indices.
// The renderer still draws one WebGL atlas. Sunlight and shadows stay live.
const vellaraDaylight=(()=>{
  @@SALVO_INCLUDE:environment/daylight/compute.js@@
  const shader=`@@SALVO_INCLUDE:environment/daylight/reach.wgsl@@`;
  function decode(encoded){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded);
    const chars=atob(encoded),bytes=new Uint8Array(chars.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=chars.charCodeAt(i);
    return bytes;
  }
  let solver,open,roof;
  function cpu(points,plates){
    const e=solver,mem=e.memory.buffer;
    new Uint32Array(mem,e.points(),points.length).set(points);
    new Uint32Array(mem,e.rects(),plates.length).set(plates);
    if(!e.run(points.length/8,plates.length/8))throw Error('Bad sky grid');
    return new Uint32Array(mem,e.output(),points.length/8).slice();
  }

  // The bake packs x first, then height, then z. Quantise signed world
  // coordinates to whole centimetres before either implementation sees them.
  const cm=n=>Math.round(n*100);
  function grid(room,half,levels,base){
    const {box:b,thickness:t,ceiling}=room;
    const parts=[...room.roofs,...room.parts.filter(p=>p.role==='floor'||p.role==='landing')];
    const slabs=new Uint32Array(parts.length*8);
    parts.forEach((p,i)=>slabs.set([cm(p.x0),cm(p.z0),cm(p.x1),cm(p.z1),
      cm(p.y0),1,+(p.role!=='roof'),0],i*8));
    const coords=[],offsets=[],directions=[];
    function sample(x,y,z,index,moment){
      if(x<b.x0+t||x>=b.x1-t||z<b.z0+t||z>=b.z1-t||y<b.y0||y>=ceiling||
         !base[4*index+3])return;
      coords.push(cm(x),cm(y),cm(z),0,parts.length,0,0,0);
      offsets.push(4*index);
      directions.push(moment?4*(index+moment):0);
    }
    for(const n of [128,32]){
      const step=2*half/n, coord=i=>(i+.5)*step-half;
      const start=p=>Math.max(0,Math.floor((p+half)/step));
      for(let z=start(b.z0);z<n&&coord(z)<b.z1;z++){
        for(let x=start(b.x0);x<n&&coord(x)<b.x1;x++){
          if(n===128)sample(coord(x),0,coord(z),z*128+x,0);
          else for(let y=0;y<4;y++)sample(coord(x),levels.x+y/levels.y,coord(z),
            128*(128+z)+32*y+x,4096);
        }
      }
    }
    if(ceiling>6.62&&levels.z>1){
      for(let tower=0;tower<2;tower++)for(let z=0;z<8;z++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)
        sample(-1.575+.45*x,6.62+.35*y,(tower?-21.575:18.425)+.45*z,
          128*(192+z)+64*tower+8*y+x,1024);
    }
    return {parts,slabs,points:new Uint32Array(coords),offsets,directions};
  }

  function attach(plan,half,field,gpu=globalThis.navigator?.gpu){
    if(!plan.destructible||field.id!==0)return null;
    const {uIndirectLight,uIndirectY}=field.uniforms,texture=uIndirectLight.value;
    // Do the one-time decoding and Wasm compilation during level loading.
    roof??=decode('@@SALVO_ASSET:assets/environment/lighting/daylight/roof.rgba@@');
    open??=decode('@@SALVO_ASSET:assets/environment/lighting/daylight/open.rgba@@');
    if(!solver){
      const code=decode('@@SALVO_ASSET:environment/daylight/reach.wasm@@');
      solver=new WebAssembly.Instance(new WebAssembly.Module(code)).exports;
    }
    const pixels=texture.image.data;
    const rooms=[];
    for(const room of plan.rooms.values()){
      // Classic allocates one roof per Old Town lot. Its native ID can
      // change with the mode, so never key this table by a saved slot.
      if(room.roofs?.length!==1)continue;
      const panels=room.parts.filter(p=>p.role==='floor'||p.role==='landing');
      rooms.push({room,panels,mask:0,version:0});
    }
    let base,device,requested,disposed=false;
    let dirty=0,gpuJobs=0,cpuJobs=0;
    const pending=new Set();
    function warm(){
      if(!gpu||requested)return;
      requested=vellaraLightGPU(gpu,shader).then(d=>{
        if(disposed)d.dispose();
        else device=d;
      }).catch(()=>{}); // WebGPU is optional, including in an offline file.
    }

    function write(row,from,to,counts){
      const {offsets,directions,low,high,points,parts}=row.data;
      let changed=false;
      for(let i=0;i<offsets.length;i++){
        const index=offsets[i],moment=directions[i];
        let t=0;
        if(counts){
          if(high[i]>low[i])t=(counts[i]-low[i])/(high[i]-low[i]);
          else {
            // Above the deck, no upward ray crosses it. Bounce still changes
            // as the floor falls. Weight lower panels by projected area so a
            // tiny strip at the stair cannot switch the whole upper room.
            let area=0,lost=0;
            for(let n=1;n<parts.length;n++){
              const q=parts[n];
              if(cm(q.h)>points[8*i+1])continue;
              const a=(q.x1-q.x0)*(q.z1-q.z0);
              area+=a;
              if(row.mask&(1<<n))lost+=a;
            }
            if(area)t=lost/area;
          }
        }
        const a=from[index+3]?from:base,b=to?.[index+3]?to:a;
        for(let k=0;k<(moment?6:3);k++){
          const j=k<3?index+k:moment+k-3;
          const v=Math.round(a[j]+(b[j]-a[j])*t);
          if(v!==pixels[j]){pixels[j]=v;changed=true;}
        }
      }
      if(changed){texture.needsUpdate=true;dirty++;}
    }
    function update(row,mask){
      const version=++row.version;
      row.mask=mask;
      if(!mask){write(row,base);return;}
      warm();
      base??=pixels.slice();
      const data=row.data??=grid(row.room,half,uIndirectY.value,base);
      const {slabs,points,parts}=data;
      if(mask===1){write(row,roof);return;}
      if(mask===(1<<parts.length)-1){write(row,open);return;}

      // Cache both denominators just once. Intermediate states evaluate
      // only this lot, never the street or the other 21 interiors.
      if(!data.low){
        data.high=cpu(points,slabs);
        for(let i=1;i<parts.length;i++)slabs[8*i+5]=0;
        data.low=cpu(points,slabs);
      }
      const live=slabs.slice();
      for(let i=1;i<parts.length;i++)live[8*i+5]=(mask>>i)&1;
      const current=()=>!disposed&&field.id===0&&version===row.version;
      const fallback=()=>{
        if(current()){cpuJobs++;write(row,roof,open,cpu(points,live));}
      };
      if(!device){fallback();return;}
      gpuJobs++;
      const active=device;
      const job=active.run(points,live).then(counts=>{
        if(current())write(row,roof,open,counts);
      },()=>{
        if(device===active){device=null;active.dispose();}
        fallback();
      }).finally(()=>pending.delete(job));
      pending.add(job);
    }

    function changed(removed){
      if(disposed||field.id!==0)return;
      for(const row of rooms){
        let state=+removed.has(row.room.roofs[0].i);
        if(state)for(let i=0;i<row.panels.length;i++){
          if(removed.has(row.panels[i].i))state|=2<<i;
        }
        if(state!==row.mask)update(row,state);
      }
    }
    function dispose(){
      if(disposed)return;
      disposed=true;
      device?.dispose();
      // A replay restart can reuse the current texture without another load.
      if(base&&dirty&&field.id===0){pixels.set(base);texture.needsUpdate=true;}
    }
    return {changed,dispose,async idle(){await requested;await Promise.all([...pending]);},
      stats:()=>({dirty,gpuJobs,cpuJobs,pending:pending.size,rooms:rooms.filter(r=>r.mask).length})};
  }
  return {attach};
})();
