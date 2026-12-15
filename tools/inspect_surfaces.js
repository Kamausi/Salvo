// page.evaluate(Path("tools/inspect_surfaces.js").read_text(), {"patches":24})
// Run after an ordinary Classic frame. No render, scene edits or uploads.
// Optional hashes read CPU image bytes only, never the framebuffer.
({patches=24,minArea=.025,hashes=false}={})=>{
  if(!worldGroup||worldGroup.parent!==scene)throw Error('Wait for a Classic world');
  const properties=renderer.properties;
  // Three's get() creates missing entries. Inspect only existing records.
  const props=o=>properties?.has?.(o)?properties.get(o):null;
  const max=renderer.capabilities.maxTextureSize;
  const ready=typeof environmentTexturesReady==='function'?environmentTexturesReady():null;
  const review=512;
  const rooms=typeof floorplan!=='undefined'?[...floorplan.rooms.values()]:[];
  const owners=new Map();
  for(const room of rooms){
    for(const part of [room.box,...room.parts,...(room.roofs||[]),...(room.windows||[])])
      if(Number.isInteger(part.i))owners.set(part.i,room);
  }

  const named=new Map(),assets=new Map();
  for(const [name,m] of Object.entries(MAT))if(m?.isMaterial)named.set(m,name);
  if(typeof TX!=='undefined')for(const [name,t] of Object.entries(TX))
    if(t?.isTexture)assets.set(t,'TX.'+name);
  function catalog(prefix,files){
    if(typeof surfaceTextures==='undefined')return;
    for(const [name,data] of Object.entries(files))for(const cache of surfaceTextures){
      const t=cache.get(data);
      if(t)assets.set(t,prefix+'/'+name+'.webp');
    }
  }
  if(typeof RIVIERA_DATA!=='undefined')catalog('riviera',RIVIERA_DATA);
  if(typeof OASIS_DATA!=='undefined')catalog('oasis',OASIS_DATA);
  const textures=new Map(),materials=new Map(),sources=new Map(),handles=new Map();
  function id(map,obj){
    if(!obj)return null;
    if(!map.has(obj))map.set(obj,map.size+1);
    return map.get(obj);
  }
  function inspect(t){
    if(textures.has(t))return textures.get(t);
    const img=t.image,src=Array.isArray(img)?img[0]?.image??img[0]:img;
    const w=src?.naturalWidth||src?.videoWidth||src?.width||t.mipmaps?.[0]?.width||0;
    const h=src?.naturalHeight||src?.videoHeight||src?.height||t.mipmaps?.[0]?.height||0;
    const prop=props(t),handle=prop?.__webglTexture;
    const uploaded=!!handle&&prop.__version===t.version;
    const array=!!(t.isDataArrayTexture||t.isCompressedArrayTexture);
    const depth=array?src?.depth??0:1;
    const format=array?'array':src?.naturalWidth?'decoded image':t.isDataTexture?'data':
      t.isCompressedTexture?'compressed':t.isCanvasTexture?'canvas':src?.constructor?.name||'unknown';
    // WebGL2 has no getTexLevelParameter. An existing handle with matching
    // upload revision and no possible driver-limit resize is corroboration,
    // never a direct measurement of GPU storage or resident mip level.
    const row={id:textures.size+1,source:id(sources,t.source),name:assets.get(t)||t.name||'',
      ...(t.userData?.page?{page:t.userData.page}:{}),
      ...(t.userData?.coverage?{coverage:t.userData.coverage}:{}),
      format,width:w,height:h,depth,channel:t.channel??0,colorSpace:t.colorSpace||'raw',
      flipY:t.flipY,wrapS:t.wrapS,wrapT:t.wrapT,
      origin:format==='canvas'?'runtime canvas':format==='decoded image'?'image asset':
        array?'texture array':format==='data'?'packed or procedural pixels':'unknown',
      handle:id(handles,handle),uploaded,uploadSizeEstimate:uploaded&&w&&h&&depth&&Math.max(w,h)<=max?
        (array?[w,h,depth]:[w,h]):null,
      roles:new Set(),slots:new Set(),materials:new Set()};
    textures.set(t,row);
    return row;
  }
  function role(key,sky){
    if(key==='uPierPictures')return 'colour';
    if(key==='uPierProfiles')return 'surface data';
    if(key==='uOutletSlope')return 'simulation lookup';
    if(sky||/^(uSkyField|uJetNoise|uRunoff|uAge|flowField)$/.test(key))return 'atmosphere/noise';
    if(/^(dfgLUT|uIndirectLight|uMountContact|uLeafMask|uShelter|lightMap|uBoxState|uCollapse|uDamage|uDestroyed)/.test(key))return 'lighting/state';
    if(/^(map|emissiveMap|sheenColorMap|specularColorMap|uLimeBase|uStoneBase|uSurfacePaint|coating|valePaint|uWriting)$/.test(key))return 'colour';
    if(/normal|roughness|metalness|aoMap|alphaMap|bump|displacement|grain|print|mask|relief/i.test(key))return 'surface data';
    return 'other shader data';
  }
  function material(m,obj,sky){
    if(materials.has(m))return materials.get(m);
    const info=props(m);
    const row={id:materials.size+1,name:named.get(m)||m.name||obj.name||(sky?'sky':m.type),
      type:m.type,sky,compiled:!!info?.currentProgram,meshes:0,triangles:0,
      slots:{},owners:new Set(),rooms:new Set(),degenerateUvM2:0};
    if(m.normalScale)row.normalScale=m.normalScale.toArray();
    // PMREM targets are generated locally. Report their actual binding
    // without counting them as additional artwork or exposing GPU handles.
    if(m.envMap&&typeof shopReflections!=='undefined'){
      for(const [site,texture] of shopReflections){
        if(texture===m.envMap)row.shopProbe=site;
      }
    }
    materials.set(m,row);
    function slot(key,t){
      if(!t?.isTexture||t.isRenderTargetTexture||t.isDepthTexture||key==='envMap'||/shadowMap$/i.test(key))return;
      if(row.slots[key])return;
      const tex=inspect(t);
      row.slots[key]=tex.id;
      tex.slots.add(key);tex.roles.add(role(key,sky));tex.materials.add(row.id);
    }
    // Resolve the actual draw sampler before the original design sheet.
    // A cached inactive variant may retain different uniform bindings.
    const active=info?.currentProgram?.getUniforms?.().map;
    for(const key of Object.keys(active||{})){
      if(!key.startsWith('town_'))continue;
      const t=info.uniforms?.[key]?.value;
      if(!t?.isDataArrayTexture||!t.userData.page)throw Error(row.name+' lost '+key);
      slot(key.slice(5),t);
    }
    for(const [key,t] of Object.entries(m))slot(key,t);
    for(const [key,t] of Object.entries(m.userData||{}))slot(key,t);
    // A shared material can retain bindings for several shader variants.
    // Only count active uniforms. A cached program must still have each
    // of its district and weather bindings when the player returns.
    if(active){
      for(const key of ['uPierPictures','uPierProfiles','uWriting','uWet','uWetSky','uShelter',
                        'uLeafMask','uDampPrint','town_uDampPrint']){
        if(active[key]&&info.uniforms?.[key]?.value==null)
          throw Error(row.name+' lost '+key+' on map '+MAPID);
      }
    }
    for(const uniforms of [m.uniforms,info?.uniforms])if(uniforms)
      for(const [key,u] of Object.entries(uniforms)){
        if(key.startsWith('town_')||active&&!active[key])continue;
        if(Array.isArray(u?.value))u.value.forEach((t,i)=>slot(key+'['+i+']',t));
        else slot(key,u?.value);
      }
    if(row.slots.uPierPictures){
      const paving=row.name==='vellaraPavers';
      row.pier={use:paving?'base':'overlay'};
      const params=typeof vellaraSurfaces!=='undefined'&&vellaraSurfaces.assignment?.(row.name);
      const t=info?.uniforms?.uPierPictures?.value??m.uniforms?.uPierPictures?.value;
      if(params&&t?.image){
        const [layer,rate,strength]=params;
        Object.assign(row.pier,{layer,repeatsPerMetre:rate,strength,
          axisTexelsPerMetre:[t.image.width*rate,t.image.height*rate]});
      }
    }
    return row;
  }

  const bins=new Map(),a=new THREE.Vector3(),b=a.clone(),c=a.clone(),n=a.clone();
  const round=v=>Math.round(v*1000)/1000;
  let analysed=0;
  function scan(obj,sky){
    if(!obj.isMesh||obj.isSkinnedMesh)return;
    const g=obj.geometry,{position:p,bid}=g.attributes;
    if(!p)return;
    const index=g.index?.array,len=index?.length??p.count;
    const start=g.drawRange.start,end=Math.min(len,start+g.drawRange.count);
    const multi=Array.isArray(obj.material);
    for(const group of multi?g.groups:[{start:0,count:len}]){
      const m=multi?obj.material[group.materialIndex]:obj.material;
      if(!m||!m.visible)continue;
      const lo=Math.max(start,group.start),hi=Math.min(end,group.start+group.count);
      if(lo>=hi)continue;
      const row=material(m,obj,sky);
      row.meshes++;
      const instances=obj.isInstancedMesh?obj.count:g.isInstancedBufferGeometry?g.instanceCount:1;
      row.triangles+=Math.floor((hi-lo)/3)*(Number.isFinite(instances)?instances:1);
      let previous=-2,room=null;
      function owner(i){
        if(previous===i)return;
        previous=i;
        room=owners.get(i);
        if(i>=0)row.owners.add(i);
        if(room)row.rooms.add(room.id);
      }
      const fallback=obj.userData.partId??-1;
      for(const i of obj.userData.partIds||[])owner(i);
      owner(fallback);
      const tex=m.map,uv=g.attributes[tex?.channel?'uv'+tex.channel:'uv'];
      const src=textures.get(props(m)?.uniforms?.town_map?.value)??textures.get(tex);
      // Paving keeps a nominal map for shader setup, but its fragment shader
      // replaces map_fragment entirely. That UV set never supplies its colour.
      const density=patches>0&&!sky&&row.pier?.use!=='base'&&!obj.isInstancedMesh&&!g.isInstancedBufferGeometry&&
        !!src?.width&&!!src.height&&uv;
      const scale=density?(src.page?src.page.w*src.page.h:src.width*src.height)*Math.abs(tex.matrixAutoUpdate?
        tex.repeat.x*tex.repeat.y:tex.matrix.determinant()):0;
      const runner=row.name==='vellaraWeave',fibre=runner&&m.normalMap;
      const detail=fibre?.channel===2?g.attributes.uv2:null;
      const tile=textures.get(fibre);
      if(!bid&&(!density||!room&&!runner))continue;
      for(let j=lo;j+2<hi;j+=3){
        const i=index?index[j]:j;
        if(bid)owner(bid.getX(i)-1);
        if(!density||!room&&!runner)continue;
        const k=index?index[j+1]:j+1,l=index?index[j+2]:j+2;
        const matrix=obj.matrixWorld;
        a.fromBufferAttribute(p,i).applyMatrix4(matrix);
        b.fromBufferAttribute(p,k).applyMatrix4(matrix);
        c.fromBufferAttribute(p,l).applyMatrix4(matrix);
        const x=(a.x+b.x+c.x)/3,y=(a.y+b.y+c.y)/3,z=(a.z+b.z+c.z)/3;
        // Ground runners are permanent. Assign those triangles spatially
        // for inspection only, without giving them a destructible owner.
        const host=room||rooms.find(({box:b})=>Math.abs(y-b.y0)<.05&&
          x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1);
        if(!host)continue;
        const r=host.box,pad=(host.thickness??.18)*.5;
        if(x<r.x0+pad||x>r.x1-pad||z<r.z0+pad||z>r.z1-pad||y<r.y0-.01||y>host.ceiling+.01)continue;
        const area=.5*n.crossVectors(b.sub(a),c.sub(a)).length();
        if(!(area>1e-9))continue;
        const u=uv.getX(i),v=uv.getY(i);
        const pixels=.5*scale*Math.abs((uv.getX(k)-u)*(uv.getY(l)-v)-(uv.getY(k)-v)*(uv.getX(l)-u));
        if(!(pixels>1e-10)){row.degenerateUvM2+=area;continue;}
        const levels=host.levels||[];
        let floor=0;
        while(floor+1<levels.length&&levels[floor+1]<=y+.01)floor++;
        const key=(row.id*65536+host.id)*256+floor;
        let bin=bins.get(key);
        if(!bin){
          bin={room:host.id,name:host.name,level:floor+1,material:row.name,texture:src.id,
            area:0,pixels:0,largest:0,sample:null};
          bins.set(key,bin);
        }
        bin.area+=area;bin.pixels+=pixels;analysed++;
        if(detail&&tile){
          const du=detail.getX(i),dv=detail.getY(i);
          const surface=.5*Math.abs((detail.getX(k)-du)*(detail.getY(l)-dv)-
            (detail.getY(k)-dv)*(detail.getX(l)-du));
          bin.detailPixels=(bin.detailPixels||0)+surface*tile.width*tile.height*
            Math.abs(fibre.repeat.x*fibre.repeat.y);
        }
        if(area>bin.largest){bin.largest=area;bin.sample=[round(x),round(y),round(z)];}
      }
    }
  }
  worldGroup.traverseVisible(o=>scan(o,false));
  if(typeof skyGroup!=='undefined')skyGroup?.traverseVisible(o=>scan(o,true));
  const numbers=s=>[...s].sort((a,b)=>a-b);
  const tex=[...textures.values()].map(t=>({...t,
    packed:t.slots.has('uPierProfiles')||['aoMap','roughnessMap','metalnessMap','normalMap'].filter(k=>t.slots.has(k)).length>1,
    ...(t.slots.has('uPierProfiles')?{origin:'Pier 07 slope XY, roughness, height'}:
      t.slots.has('uPierPictures')?{origin:'Pier 07 colour layers'}:{}),
    roles:[...t.roles],slots:[...t.slots],materials:numbers(t.materials)}));
  const mat=[...materials.values()].map(m=>({...m,owners:numbers(m.owners),rooms:numbers(m.rooms),
    degenerateUvM2:round(m.degenerateUvM2)}));
  const art=tex.filter(t=>t.roles.includes('colour')||t.roles.includes('surface data'));
  const measured=[...bins.values()].filter(b=>b.area>=minArea).map(({pixels,area,detailPixels,largest,...rest})=>
    ({...rest,m2:round(area),texelsPerMetre:round(Math.sqrt(pixels/area)),
      ...(detailPixels?{detailTexelsPerMetre:round(Math.sqrt(detailPixels/area))}:{})}))
    .sort((a,b)=>a.texelsPerMetre-b.texelsPerMetre||b.m2-a.m2);
  const sparse=measured.filter(b=>b.texelsPerMetre<review);
  const byMaterial=new Map();
  for(const b of sparse){
    const key=b.texture+' '+b.material;
    let row=byMaterial.get(key);
    if(!row){
      row={material:b.material,texture:b.texture,belowM2:0,segments:0,minTexelsPerMetre:b.texelsPerMetre};
      byMaterial.set(key,row);
    }
    row.belowM2+=b.m2;
    row.segments++;
  }
  const gaps=[...byMaterial.values()].sort((a,b)=>b.belowM2-a.belowM2);
  for(const row of gaps)row.belowM2=round(row.belowM2);
  const report={map:MAPID,tier:qLevel,three:THREE.REVISION,ready,maxTextureSize:max,
    capture:typeof camera==='undefined'?null:{eye:camera.position.toArray(),fov:camera.fov,
      drawingBuffer:[renderer.domElement.width,renderer.domElement.height]},
    counts:{materials:mat.length,textures:tex.length,sources:sources.size,handles:handles.size,
      arrays:tex.filter(t=>t.format==='array').length,pierMaterials:mat.filter(m=>m.pier).length,
      surfaceTextures:art.length,squareTextures:art.filter(t=>t.width===t.height).length,
      pagedTextures:art.filter(t=>t.page).length,reviewPixels:review,
      longEdgePass:art.filter(t=>Math.max(t.width,t.height)>=review).length,
      bothEdgesPass:art.filter(t=>Math.min(t.width,t.height)>=review).length,
      reviewTexelsPerMetre:review,segments:measured.length,belowDensity:sparse.length,
      noBaseMap:mat.filter(m=>!m.sky&&!m.slots.map).length,analysed},
    scope:'World and sky meshes with visible scene flags, including off-camera geometry. Material references and compiled surface samplers. Count each array once at its per-layer size and use the native, unpadded design extent for UV density. Excludes private depth-pass sources. Excludes actors, render targets, shadows and post. Upload sizes are inferred from matching Three versions.',
    density:'Base colour UV area over triangle area per material, room and level. Runner pile density uses UV2 separately. Excludes world-space overlays and replacement paving, instancing, unowned geometry except ground runners, and zero UV area. Independent of camera resolution, occlusion, mip selection and shader UV changes. Sample is the largest included triangle centroid.',
    runners:measured.filter(b=>b.material==='vellaraWeave'),
    rooms:rooms.map(r=>({id:r.id,name:r.name})),textures:tex,materials:mat,gaps,worst:measured.slice(0,patches)};
  if(!hashes)return report;
  return (async()=>{
    const ids=new Set(art.map(t=>t.id));
    // One image at a time. Pass the typed view including byteOffset/length.
    for(const [texture,row] of textures){
      if(!ids.has(row.id))continue;
      const img=texture.image;
      let data=img.data;
      if(!data){
        const canvas=document.createElement('canvas');
        canvas.width=row.width;canvas.height=row.height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(img,0,0);
        data=ctx.getImageData(0,0,row.width,row.height).data;
        canvas.width=canvas.height=0;
      }
      const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
      const entry=tex[row.id-1];
      entry.bytes=data.byteLength;
      entry.sha256=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    }
    return report;
  })();
}
