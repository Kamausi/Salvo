// Follow modes/pier-07/src/surfaces.mjs. Bake derivatives in tile space,
// before any view-dependent filtering. The CPU tile is top-down so flip Y
// once for the raw GPU profile and take the corresponding upward slope.
function vellaraAlloyProfile(albedo) {
  const n=512, profile=new Uint8ClampedArray(n*n*4), height=new Float32Array(n*n);
  for(let i=0;i<height.length;i++){
    const k=i*4;
    height[i]=(.22*albedo[k]+.67*albedo[k+1]+.11*albedo[k+2])/255;
  }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const dx=height[n*y+((x-1)&511)]-height[n*y+((x+1)&511)];
    const dy=height[n*((y+1)&511)+x]-height[n*((y-1)&511)+x];
    const h=height[n*y+x],i=4*((511-y)*n+x);
    profile[i]=128+dx*.46*176;
    profile[i+1]=128+dy*.46*176;
    profile[i+2]=210-h*100+Math.abs(dx*83);
    profile[i+3]=h*255;
  }
  return new Uint8Array(profile.buffer);
}

function vellaraAlloySurface(key) {
  if(!MAT[key]) {
    if(!vellaraAlloySurface.tile) {
      let albedo;
      const map=canvasTex(512,512,(g,w,h)=>{albedo=vellaraAlloyPaint(g,w,h);});
      const normalMap=new THREE.DataTexture(vellaraAlloyProfile(albedo),512,512);
      map.name="Vellara turned brass";
      normalMap.name="Vellara brass slopes, roughness and height";
      normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;
      normalMap.magFilter=THREE.LinearFilter;
      normalMap.minFilter=THREE.LinearMipmapLinearFilter;
      normalMap.anisotropy=map.anisotropy;
      normalMap.generateMipmaps=true;
      normalMap.needsUpdate=true;
      SHARED_TEX.add(map);
      SHARED_TEX.add(normalMap);
      vellaraAlloySurface.tile={map,normalMap};
    }
    const {map,normalMap}=vellaraAlloySurface.tile;
    const m=std({map,normalMap,normalScale:new THREE.Vector2(.64,.64),
      roughness:.72,metalness:.58},{roomLight:true});
    const base=m.onBeforeCompile,cache=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>cache.call(m)+'|vellara-alloy-profile';
    m.onBeforeCompile=function(sh,renderer) {
      base.call(this,sh,renderer);
      sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec4 metalRelief=texture2D(normalMap,vNormalMapUv);
          vec2 metalSlope=(metalRelief.xy-vec2(128./255.))*2.;
          normal=normalize(normal+tbn*vec3(metalSlope*normalScale,0.));
          roughnessFactor*=metalRelief.z;
          metalnessFactor*=mix(.62,1.,smoothstep(.28,.83,metalRelief.w));
        #else
          #include <normal_fragment_maps>
        #endif
      `);
    };
    m.envMap=MAT.metal.envMap||null;
    m.envMapIntensity=.83;
    MAT[key]=m;
    SHARED_MATS.add(m);
  }
  if(!BK[key]) BK[key]=new Batch();
  return key;
}
