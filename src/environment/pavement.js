// Single-bounce scene reflection. Water and wet ground occupy different
// planes, so the river always owns the capture on Varn. Other maps use the
// ground plane for the whole street, including separate road overlays.
const pavingUniforms = {
  uPavingReflection: {value:null}, uPavingValid: {value:0},
  uPavingVP: {value:new THREE.Matrix4()}, uFountain: {value:0}, uGateDrain:{value:0}
};
let streetMirror=null;

// Moving contact shadows cannot be baked into the static paving. Pack
// the visible Old Town poses in metres, with sine and cosine per object.
const townContactUniforms={
  uTownContactCount:{value:0},
  uTownContactPoses:{value:new Float32Array(4*4)}
};
function vellaraPavingContacts(groups) {
  const {uTownContactCount:count,uTownContactPoses:poses}=townContactUniforms;
  const a=poses.value,moving=streetMirror?.moving;
  let p=0,n=0;
  if(groups&&pavingUniforms.uFountain.value){
    for(let i=0;i<groups.length&&p<a.length;i++){
      const {root,townFinish}=groups[i];
      if(!townFinish||!root.visible)continue;
      if(moving){
        const start=n;
        for(const panel of townFinish.panels){
          const {mesh,material}=panel;
          if(!mesh.visible||mesh.material!==material||!material.visible||material.transparent||
             !mesh.layers.test(camera.layers))continue;
          if(moving.panels[n]!==panel){
            moving.panels[n]=panel;
            streetMirror.ready.value=0;
          }
          n++;
        }
        if(n===start)continue;
      }
      const c=Math.fround(Math.cos(root.rotation.y)),s=Math.fround(Math.sin(root.rotation.y));
      if(moving&&(a[p]!==root.position.x||a[p+1]!==root.position.z||a[p+2]!==c||a[p+3]!==s))
        moving.revision++;
      a[p++]=root.position.x;
      a[p++]=root.position.z;
      a[p++]=c;
      a[p++]=s;
    }
  }
  if(p<count.value*4)a.fill(0,p,count.value*4);
  count.value=p/4;
  if(moving&&n<moving.panels.length){
    moving.panels.length=n;
    streetMirror.ready.value=0;
  }
}

const townContactGLSL=`
  uniform int uTownContactCount;
  uniform vec4 uTownContactPoses[4];
  float townPavingContact(vec2 xz){
    float shade=0.;
    for(int i=0;i<uTownContactCount;i++){
      vec4 pose=uTownContactPoses[i];
      vec2 d=xz-pose.xy;
      if(dot(d,d)>12.25)continue;
      // Inverse Y rotation, then centre on the low vertices of the
      // scaled mesh. The contact strips span Z = -2.15 through +0.86.
      vec2 p=abs(mat2(pose.z,pose.w,-pose.w,pose.z)*d+vec2(.025,.645));
      vec2 strip=vec2(abs(p.x-.986),p.y);
      float tight=length(max(strip-vec2(.157,1.38),vec2(0.)));
      float soft=length(max(p-vec2(.64,1.27),vec2(0.)));
      float contact=1.-smoothstep(0.,.19,tight);
      float ambient=1.-smoothstep(0.,.92,soft);
      shade=max(shade,.54*contact+.29*ambient);
    }
    return 1.-shade;
  }
`;

function pavement(map,weather) {
  streetMirror?.dispose();
  streetMirror=null;
  vellaraPavingContacts(null);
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
  },map===0?{panels:[],revision:0,dispose:()=>vellaraPavingContacts(null)}:null);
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
  const court=()=>material.userData.court&&MAPID===0?material.userData.court:null;
  material.customProgramCacheKey=()=>key()+(apron?'|apron':town?'|piazza':'|paving')+
    (court()?'|court-'+court().uLeafCentres.value.length:'');
  material.onBeforeCompile=function(sh,r){
    compile.call(this,sh,r);
    const field=court();
    if(field)Object.assign(sh.uniforms,field);
    if(town)Object.assign(sh.uniforms,townContactUniforms,SalvoShelter.uniforms,{
      uSpouts:vellaraRills.impact,uRunning:vellaraRills.live,uOutletSlope:vellaraRills.waves(),
      // Changing quality mid-match reuses the same compiled material.
      uStreetRain:{get value(){return MAPID===0&&qLevel===3&&WEATHER===1?WET.value:0;}}
    });
    Object.assign(sh.uniforms,pavingUniforms,{
      uStandingWater:WET,uOvercast:WET_SKY,uRunoff:{value:atmosphereTile},uSeconds:GRASS_T
    });
    sh.fragmentShader=`
      uniform mat4 uPavingVP;
      uniform sampler2D uRunoff,uPavingReflection;
      uniform vec3 uOvercast;
      uniform float uFountain,uStandingWater,uPavingValid,uSeconds,uGateDrain;
      ${field?`
        #define COURT_EDDIES ${field.uLeafCentres.value.length}
        uniform vec4 uCourtCross,uCourtLeg;
        uniform highp sampler2DArray uLeafMask;
        uniform vec2 uLeafCentres[COURT_EDDIES];
        float plinthEdge(vec2 pos,vec4 plinth){
          return length(max(abs(pos-plinth.xy)-plinth.zw,vec2(0.)));
        }
      `:''}
      ${apron?ferroDrainageGLSL:''}
      ${town?`
        ${townContactGLSL}
        ${vellaraRainPacketGLSL}
        uniform vec4 uSpouts[4],uRunning;
        uniform sampler2D uOutletSlope,uShelter;
        uniform float uShelterScale,uStreetRain;
      `:''}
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
      // Long-lived mineral stains under surveyed service drains. Use
      // the actual drop's landing XZ, stopping at the base of the wall.
      vec2 wake=vec2(0.);
      float rainSpace=1.;
      ${field?`
      vec2 leaves=vec2(0.),courtDx=dFdx(xz),courtDy=dFdy(xz);
      // Damp stones at the foot of the parapet. Only allow a broken
      // strip of pooled water on the inner side, where the wind drops.
      if(uFountain>.5&&abs(xz.x-uCourtCross.x)<4.&&abs(xz.y)<4.){
        float stone=min(plinthEdge(xz,uCourtCross),plinthEdge(xz,uCourtLeg));
        float gap=stone+.16*(flow.g-.5)+.12*(edges.b-.5);
        float contact=1.-smoothstep(0.,.086,stone);
        float stain=1.-smoothstep(.02,.27+.22*edges.g,gap);
        vec2 corner=vec2(xz.x-uCourtLeg.x-uCourtLeg.z,uCourtCross.y-uCourtCross.w-xz.y);
        float inside=smoothstep(-.04,.21,min(corner.x,corner.y));
        float pocket=1.-smoothstep(.27,1.49,length(corner*vec2(.74,1.))+.36*(edges.b-.5));
        float pool=inside*pocket;
        float seep=max(.52*stain,.93*pool);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.50,.38),stain*(.68+.32*edges.g));
        diffuseColor.rgb*=1.-.33*contact;
        pockets+=pool*.088+stain*.033;
        run=max(run,seep);
        for(int j=0;j<COURT_EDDIES;j++){
          vec2 q=xz-uLeafCentres[j];
          if(max(abs(q.x),abs(q.y))<.5){
            leaves=max(leaves,textureGrad(uLeafMask,vec3(q+.5,float(j)),courtDx,courtDy).rg);
          }
        }
        // Ambient contact tightens beneath a leaf. The offset shadow
        // projected onto the cobbles fades away under cloud cover.
        diffuseColor.rgb*=1.-.51*leaves.r-.33*leaves.g*(1.-uStandingWater);
      }
      `:''}
      if(uFountain>.5&&abs(groundPos.y)<.04){
        for(int j=0;j<4;j++){
          vec2 p=xz-uSpouts[j].xy,n=uSpouts[j].zw;
          if(dot(p,p)>1.||dot(n,n)<.5)continue;
          vec2 q=vec2(dot(p,n.yx*vec2(1.,-1.)),dot(p,n));
          float edge=smoothstep(-.29,-.20,q.y);
          float patina=edge*(1.-smoothstep(.15,.44,length(vec2(q.x,.55*(q.y-.06)))+
            .18*(edges.b-.47)+.11*(flow.r-.46)));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.53,.36),patina*(.8+.17*edges.r));
          float d=length(p);
          float drench=uRunning[j]*uStandingWater;
          if(d<.32&&drench>0.){
            // Three unequal impacts, propagated through a shallow film
            // by the offline solver. Stagger the four gutter clocks.
            vec2 sampleAt=vec2(d/.32,uSeconds+.273*float(j)+.5/96.);
            float slope=(texture2D(uOutletSlope,sampleAt).r*255.-128.)/127.;
            float fade=smoothstep(.23,.32,d);
            wake+=slope*(1.-fade)*drench*edge*p/max(.012,d);
            rainSpace=min(rainSpace,fade);
          }
          pockets+=patina*(.07+.25*drench);
          run=max(run,patina*(.22+.78*drench));
        }
      }
      float mortarPocket=${material.userData.civic?'texture2D(normalMap,vNormalMapUv).a':'0.'};
      damp=max(damp,run*.94);
      pockets+=run*.096+mortarPocket*.073;
      `:''}
      float wet=damp*smoothstep(.28,.48,pockets);
      float mirror=wet*smoothstep(.425,.538,pockets+.05*(edges.b-.5));
      ${field?'mirror*=1.-leaves.r;':''}
      ${town?`
      // A deep film bridges the grout, suppressing sharp normal-map
      // highlights while preserving the ripples in the reflected view.
      normal=normalize(mix(normal,viewMatrix[1].xyz,mirror*(.52+.23*mortarPocket)));
      normal=normalize(normal+mat3(viewMatrix)*vec3(wake.x,0.,wake.y)*.23);
      if(uStreetRain>.001){
        // Evaluate the footprint before branching on the film or roof.
        // Leave the gutter wakes intact, even where a canopy stops rain.
        float pixel=max(length(dFdx(xz)),length(dFdy(xz)));
        float nearby=1.-smoothstep(3.,6.,length(vViewPosition));
        float strength=nearby*rainSpace*smoothstep(.08,.74,mirror)*uStreetRain;
        if(strength>0.&&pixel<.016&&textureLod(uShelter,xz*uShelterScale+.5,0.).r==0.){
          // Rotate away from the paving courses. One slope bends both the
          // direct highlight and the projected reflection below.
          mat2 spin=mat2(.8,.6,-.6,.8);
          vec2 slope=vellaraRainPacket(spin*xz,uSeconds*.91,.458,pixel).xy*spin;
          normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*strength);
        }
      }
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
        ${town?'st+=.009*wake;':''}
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
      ${town?'gl_FragColor.rgb*=townPavingContact(xz);':''}
      #include <tonemapping_fragment>`);
  };
  material.needsUpdate=true;
}
