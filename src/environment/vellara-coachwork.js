// This painted model has virtually opaque colour texels but arrives with
// alpha blending and no depth writes. Its far faces can cover its near ones.
// The meshes and materials persist through district changes. Swap only
// rendering settings so live colour changes and UV transforms survive.
function vellaraCoachwork(root) {
  const finishes=new Map(),panels=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    // Snapshot only the original textured shell, before any riders or
    // effects can be attached. A mixed-material mesh is not a safe caster.
    if(mesh.material?.isMeshStandardMaterial&&mesh.material.map)
      panels.push({mesh,material:mesh.material});
    for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      if(!m?.isMeshStandardMaterial||!m.map||finishes.has(m))continue;
      const {transparent,depthWrite,onBeforeCompile,customProgramCacheKey}=m;
      const key=m.customProgramCacheKey()+'|vellara-coachwork';
      const original={transparent,depthWrite,onBeforeCompile,customProgramCacheKey};
      const town={
        transparent:false,depthWrite:true,
        customProgramCacheKey:()=>key,
        onBeforeCompile(shader,renderer){
          onBeforeCompile.call(this,shader,renderer);
          // Use the same directional light, probe field and overcast as
          // the masonry. Three has already decoded the colour map to linear.
          atmosphereSurface(shader);
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            #include <map_fragment>
            vec3 paintBase=diffuseColor.rgb;
            float greenExcess=(paintBase.g-max(paintBase.r,paintBase.b))/max(.005,paintBase.g);
            float paintMask=smoothstep(.04,.34,greenExcess)*smoothstep(.003,.018,paintBase.g);
            // Keep the original luminance variation across scuffs and seams.
            // Neutral lettering, rust and bare metal stay outside this mask.
            float paintY=dot(paintBase,vec3(.2126,.7152,.0722));
            vec3 chalked=mix(paintBase,paintY*vec3(1.045,1.,.84),.69);
            diffuseColor.rgb=mix(paintBase,chalked*.67,paintMask);
          `).replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            // Broaden the highlight on dry paint. Preserve the packed
            // texture's roughness variation and its already matte areas.
            float paintFloor=mix(.61,.42,uVellaraRain);
            roughnessFactor+=paintMask*.76*max(0.,paintFloor-roughnessFactor);
          `);
        }
      };
      finishes.set(m,{original,town});
    }
  });
  let applied=false;
  function setTown(enabled){
    if(enabled===applied)return;
    applied=enabled;
    for(const [m,state] of finishes){
      Object.assign(m,enabled?state.town:state.original);
      m.needsUpdate=true;
    }
  }
  return {panels,setTown};
}
