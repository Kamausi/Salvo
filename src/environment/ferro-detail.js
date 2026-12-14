// The yard's existing floor scan supplies the micro-normal. Its large-scale
// relief stays on the base material. Use the periodic sky field for dirt and
// water tracks, at scales independent of the ribs and joints in the artwork.
const ferroDetail=(()=>{
  const variants=new WeakMap(),finished=new WeakSet();
  const anchor="#include <normal_fragment_maps>";

  function layer(sh,kind,profile){
    if(!sh.fragmentShader?.includes(anchor)||!sh.uniforms||!profile||!atmosphereTile)return;
    const concrete=kind==="precast"||kind==="apron"||kind==="sealed";
    // Most materials already bind the same two textures. In particular the
    // apron has the reflection, GI and shadow samplers to accommodate too.
    let header="";
    const field=sh.uniforms.uSkyField?.value===atmosphereTile?"uSkyField":"uFerroField";
    if(field==="uFerroField"){
      sh.uniforms.uFerroField={value:atmosphereTile};
      header+="uniform sampler2D uFerroField;\n";
    }
    const detail=kind==="apron"||kind==="sealed"?"normalMap":"uFerroGrain";
    if(detail==="uFerroGrain"){
      sh.uniforms.uFerroGrain={value:profile};
      header+="uniform sampler2D uFerroGrain;\n";
    }
    // Work before the rain film so the existing puddles own the final
    // roughness. Recover world metres from the standard view-space varying.
    // The axis choice follows the unperturbed face, never the rib normal.
    const surface=`
      {
        vec3 p=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
        vec3 face=nonPerturbedNormal*mat3(viewMatrix);
        bool top=abs(face.y)>.707;
        vec3 u=top?vec3(1.,0.,0.):abs(face.x)>abs(face.z)?
          vec3(0.,0.,-sign(face.x)):vec3(sign(face.z),0.,0.);
        vec3 v=top?vec3(0.,0.,-sign(face.y)):vec3(0.,1.,0.);
        vec2 metres=vec2(dot(p,u),dot(p,v));
        // Formed siding has a 2 m stock repeat. Its local grain stays
        // attached to the panel as it folds during structural loss.
        ${kind==="siding"?"metres=vMapUv*2.;":""}
        vec2 fine=mat2(.8,.6,-.6,.8)*metres*${concrete?"1.19":"2.17"};
        vec3 pores=texture2D(${detail},fine).rgb;
        vec2 slope=mat2(.8,-.6,.6,.8)*(pores.rg*2.-1.);
        // Mipmapping integrates the scanned normals. Fade the remaining
        // high-frequency slope at oblique angles and beyond the close view.
        float pitch=max(length(dFdx(fine)),length(dFdy(fine)));
        float resolved=1.-smoothstep(.007,.041,pitch);
        float grit=clamp((.976-pores.b)*6.,0.,1.)*resolved;
        vec2 coast=top?p.xz:vec2(p.x+p.z,p.y);
        vec3 age=texture2D(${field},coast*.053+vec2(.31,.67)).rgb;
        vec2 scale=top?vec2(.48,.38):vec2(1.61,.143);
        vec3 streak=texture2D(${field},coast*scale+(age.gb-.5)*.092).rgb;
        float patina=smoothstep(.413,.657,age.r*.64+streak.g*.36);
        float runs=smoothstep(.479,.705,streak.r+.29*(age.g-.5)+.067*grit);
        float foot=(1.-smoothstep(.04,.66+.72*patina,p.y))*(1.-abs(face.y));
        float strength=${concrete?".46":".21"}*resolved;
        ${concrete?`
          // Mineral dust on dry high points and damp, cooler recesses on
          // exposed concrete. The interior floor keeps its sealed finish.
          float stain=.13*patina+.14*runs+.087*grit;
          float wick=${kind==="sealed"?"0.":"foot*(.38+.62*runs)"};
          diffuseColor.rgb*=vec3(1.087,1.075,1.055)-stain*vec3(1.03,.98,.87);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.62,.58),wick);
          roughnessFactor+=.053+.091*grit-.135*patina-.078*runs-.17*wick;
        `:`
          // Painted ribs lose gloss at oxidized seams. Long, narrow drips
          // break up repeated panels, gathering along the splash line.
          float scaleLoss=smoothstep(.53,.91,runs+.25*foot+.15*grit)*(.25+.75*patina);
          diffuseColor.rgb*=1.063-.13*patina-.14*runs-.26*foot;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.84,.51,.33)+
            vec3(.045,.012,.004),scaleLoss*${kind==="steel"?".54":".77"});
          roughnessFactor+=.16*scaleLoss+.10*grit-.096*patina-.10*foot;
          metalnessFactor*=1.-.58*scaleLoss;
          strength*=.86+.84*scaleLoss;
        `}
        roughnessFactor=clamp(roughnessFactor,.32,.96);
        // Surface-gradient blend in the perturbed tangent plane, preserving
        // broad corrugation highlights and the existing normal strength.
        vec3 delta=mat3(viewMatrix)*(u*slope.x+v*slope.y);
        normal=normalize(normal+strength*(delta-normal*dot(normal,delta)));
      }`;
    sh.fragmentShader=header+sh.fragmentShader.replace(anchor,anchor+surface);
  }

  function finish(source,kind,profile,shared){
    if(variants.has(source)){
      // A menu preview can build the shared finish before a playable
      // batch owns removable parts. Upgrade the clone at the same boundary.
      const cached=variants.get(source);
      return source.userData.collapse&&!cached.userData.collapse ? makeCollapsible(cached) : cached;
    }
    if(finished.has(source)||!source?.isMeshStandardMaterial||source.transparent)return source;
    if((kind==="sealed"||kind==="apron")&&source.normalMap!==profile)return source;
    if(kind==="siding"&&!source.map)return source;
    // Clones are reserved for materials also used outside the yard. Retain
    // deck and siding identity for lighting updates and released geometry.
    const m=shared?source.clone():source;
    if(shared){
      variants.set(source,m);
      SHARED_MATS.add(m);
      WET_MATS.add(m);
    }
    if(kind==="siding")m.userData.ferroSkin=true;
    const compile=source.onBeforeCompile,key=source.customProgramCacheKey.bind(source);
    m.onBeforeCompile=function(sh,r){
      compile.call(source,sh,r);
      layer(sh,kind,profile);
    };
    m.customProgramCacheKey=()=>key()+"|yard-finish-v1|"+kind;
    finished.add(m);
    m.needsUpdate=true;
    return m;
  }

  return function ferroDetail(group){
    const profile=MAT.workingApron?.normalMap;
    if(!group||!profile)return;
    const surfaces=new Map([
      [MAT.workingApron,"apron"],[MAT.precast,"precast"],[MAT.ferroDeck,"sealed"],
      [MAT.ferroSkin,"siding"],[MAT.ferroRoll,"paint"],[MAT.gantryFinish,"paint"],
      [MAT.metal,"steel"]
    ]);
    group.traverse(o=>{
      if(!o.isMesh||!o.material)return;
      const source=o.material,kind=surfaces.get(source);
      if(kind)o.material=finish(source,kind,profile,source===MAT.metal||source===MAT.precast);
    });
  };
})();
