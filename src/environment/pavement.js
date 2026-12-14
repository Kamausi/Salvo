// Single-bounce scene reflection. Water and wet ground occupy different
// planes, so the river always owns the capture on Varn. Other maps use the
// ground plane for the whole street, including separate road overlays.
const pavingUniforms = {
  uPavingReflection: {value:null}, uPavingValid: {value:0},
  uPavingVP: {value:new THREE.Matrix4()}, uFountain: {value:0}, uGateDrain:{value:0}
};
let streetMirror=null;

function pavement(map,weather) {
  streetMirror?.dispose();
  streetMirror=null;
  pavingUniforms.uPavingValid.value=0;
  pavingUniforms.uPavingReflection.value=null;
  pavingUniforms.uFountain.value=map===0 ? 1 : 0;
  pavingUniforms.uGateDrain.value=HALF-.48;
  if (map!==0 && map!==1 && !(weather && map===4)) return;
  streetMirror=createMapReflection(worldGroup,.006,(o,m)=>{
    if (m.userData.paving || m.isShaderMaterial || m.userData.blades || (m.transparent&&!m.alphaTest)) return false;
    const g=o.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    return g.boundingBox.max.y-g.boundingBox.min.y>.18;
  },cam=>{
    if(map===1 || weather===1 || cam.position.x**2+cam.position.z**2<16**2)return true;
    // Keep the one capture through a shop threshold. Above the first
    // landing or beyond the facade use the cheaper static lighting.
    if(map!==0||cam.position.y>3.15)return false;
    if(Math.abs(cam.position.x)>HALF-8)return true;
    const {x,z}=cam.position;
    for(const {box:b} of floorplan.rooms.values())
      if(x>b.x0-2.5&&x<b.x1+2.5&&z>b.z0-2.5&&z<b.z1+2.5)return true;
    return false;
  });
}

function captureSurface(now) {
  activeMapReflection?.capture(now);
  if (streetMirror) {
    pavingUniforms.uPavingReflection.value=streetMirror.texture.value;
    pavingUniforms.uPavingValid.value=streetMirror.ready.value;
    pavingUniforms.uPavingVP.value.copy(streetMirror.viewProjection.value);
  }
}

// Apply the water film to a material once. The same uniforms follow a new
// capture after weather changes or a return from a different level.
function markPaving(material) {
  if(material.userData.paving)return;
  material.userData.paving=true;
  const compile=material.onBeforeCompile;
  const key=material.customProgramCacheKey.bind(material);
  const apron=material===MAT.workingApron;
  const town=material===MAT.rivieraFlag||material===MAT.rivieraCobble||material.userData.civic;
  material.customProgramCacheKey=()=>key()+(apron?'|apron':town?'|piazza':'|paving');
  material.onBeforeCompile=function(sh,r){
    compile.call(this,sh,r);
    Object.assign(sh.uniforms,pavingUniforms,{
      uStandingWater:WET,uOvercast:WET_SKY,uRunoff:{value:atmosphereTile},uSeconds:GRASS_T
    });
    sh.fragmentShader=`
      uniform mat4 uPavingVP;
      uniform sampler2D uRunoff,uPavingReflection;
      uniform vec3 uOvercast;
      uniform float uFountain,uStandingWater,uPavingValid,uSeconds,uGateDrain;
      ${apron?ferroDrainageGLSL:''}
    `+sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 groundPos = (-vViewPosition - viewMatrix[3].xyz)*mat3(viewMatrix);
      vec2 xz = groundPos.xz;
      vec3 flow=texture2D(uRunoff,xz*.075).rgb;
      vec3 edges=texture2D(uRunoff,xz*.29+.081*flow.gb).rgb;
      // The square stays damp near the basin. Sun and wind dry the
      // exposed stone first, leaving thin irregular films in the joints.
      // Wind carries overspray diagonally across the compass inlay. Water
      // collects on the low side of each flagstone, with a fine ragged edge.
      float distanceToBasin=length(xz*vec2(1.1,.88)+vec2(.31,-.23));
      float spray=uFountain*(1.-smoothstep(3.55,8.05,distanceToBasin+2.2*(flow.r-.5)));
      ${apron?'spray=max(spray,ferroDrainage(xz,flow,edges));':''}
      float damp=max(spray,uStandingWater);
      float pockets=flow.r*.57+edges.r*.33+edges.g*.10;
      ${town?`
      // Runoff collects in the two iron channels on either side of the
      // square. Stop before the underpass and keep the shop streets dry.
      float channel=1.-smoothstep(.093,.27+.17*edges.b,abs(abs(xz.x)-5.66));
      float run=channel*(1.-smoothstep(4.,12.,abs(xz.y)+1.8*flow.b));
      // Along each gate street, isolated pools collect in the low
      // channel and feather out onto the cobbles. Keep a dry crown.
      float bank=abs(xz.x)-uGateDrain;
      float trace=abs(bank+.28*(flow.g-.5));
      float depth=smoothstep(.31,.64,flow.b*.66+edges.b*.34);
      float stream=1.-smoothstep(.08,.28+1.42*depth,trace);
      float stains=1.-smoothstep(.23,1.41+.83*flow.b,trace);
      run=max(run,uFountain*stream*(.23+.77*depth));
      diffuseColor.rgb*=1.-.19*uFountain*stains;
      float mortarPocket=${material.userData.civic?'texture2D(normalMap,vNormalMapUv).a':'0.'};
      damp=max(damp,run*.94);
      pockets+=run*.096+mortarPocket*.073;
      `:''}
      float wet=damp*smoothstep(.28,.48,pockets);
      float mirror=wet*smoothstep(.425,.538,pockets+.05*(edges.b-.5));
      ${town?`
      // A deep film bridges the grout, suppressing sharp normal-map
      // highlights while preserving the ripples in the reflected view.
      normal=normalize(mix(normal,viewMatrix[1].xyz,mirror*(.52+.23*mortarPocket)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.53,.69,.72),run*(.72+.28*edges.r));
      `:''}
      diffuseColor.rgb*=1.-.40*wet-.19*mirror;
      roughnessFactor=mix(roughnessFactor,.34-.19*mirror,wet);
    `).replace('#include <tonemapping_fragment>',`
      if(wet>.01){
        vec4 projected=uPavingVP*vec4(groundPos,1.);
        vec2 st=projected.xy/max(.0001,projected.w)*.5+.5;
        vec2 surface=(normal*mat3(viewMatrix)).xz;
        vec2 ripple=texture2D(uRunoff,xz*.68+uSeconds*vec2(.029,-.014)).gb-.5;
        st += surface*.032 + (edges.gb-.5)*.029 + .015*damp*ripple;
        float rim=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
        float valid=uPavingValid*step(.001,projected.w)*smoothstep(0.,.055,rim);
        vec3 reflected=uOvercast;
        if(valid>0.)reflected=mix(reflected,texture2D(uPavingReflection,st).rgb,valid);
        float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float fresnel=.025+.975*pow(grazing,5.);
        float weight=wet*(.018+.055*mirror+fresnel*(.27+.30*mirror));
        weight+=valid*mirror*(.245+.15*fresnel);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,reflected,weight);
      }
      #include <tonemapping_fragment>`);
  };
  material.needsUpdate=true;
}
