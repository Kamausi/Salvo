// Static transport from the same opaque world batches that Classic draws.
// One linear RGBA8 texture contains a floor and four height slices each of
// RGB diffuse irradiance and signed xyz moments. The last 16 rows hold
// local tower data in Vellara. One sampler serves the whole scene.
const CLASSIC_GI=@@SALVO_INCLUDE:assets/environment/lighting/bindings.js@@;
const indirectField=(()=>{
  const baseBytes=128*192*4,raw=new Uint8Array(baseBytes+128*16*4);
  const tex=new THREE.DataTexture(raw,128,208,THREE.RGBAFormat,THREE.UnsignedByteType);
  tex.name='Classic / diffuse light and directional probes';
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.generateMipmaps=false;
  SHARED_TEX.add(tex);
  let current=-1;
  const params={value:new THREE.Vector2()};
  const levels={value:new THREE.Vector3()};
  const uniforms={uIndirectLight:{value:tex},uIndirectExtent:params,uIndirectY:levels};
  function load(id,half,weather){
    // Each texel is integrated against the level's own sun and skylight.
    // In rain the direct bounce is less prominent but occlusion persists.
    if(!CLASSIC_GI[id]){params.value.y=0;current=-1;return;}
    const intensity=weather===1?.53:.77;
    if(id===current){params.value.set(1/(2*half),intensity);return;}
    const [origin,step]=CLASSIC_GI.probeY[id];
    const data=atob(CLASSIC_GI[id]);
    if(data.length!==baseBytes)throw new Error('Invalid indirect light atlas for '+id);
    const upper=id===0 && CLASSIC_GI.towers!=null ? atob(CLASSIC_GI.towers) : null;
    if(upper!==null && upper.length!==raw.length-baseBytes)throw new Error('Invalid bell tower probe atlas');
    // Publish as a unit. A failed decode must preserve the previous level.
    levels.value.set(origin,1/step,id===0?(upper?2:1):0);
    params.value.set(1/(2*half),intensity);
    for(let i=0;i<data.length;i++)raw[i]=data.charCodeAt(i);
    if(upper)for(let i=0;i<upper.length;i++)raw[baseBytes+i]=upper.charCodeAt(i);
    // Alpha carries precomputed probe validity. Never discard a dark
    // room by inferring occupancy from irradiance during upload.
    tex.needsUpdate=true;
    current=id;
  }
  return {load,uniforms,get id(){return current;}};
})();

const GI_GLSL=`
  uniform sampler2D uIndirectLight;
  uniform vec2 uIndirectExtent;
  uniform vec3 uIndirectY;
  const vec2 giPixel=vec2(1./128.,1./208.);
  // Ambient ratio and directional first moment share a validity mask.
  // Empty probes store zero ambient and a neutral signed direction.
  vec4 readDirection(vec2 a, vec2 b, float t, float rows, vec3 n) {
    vec2 moment=vec2(0.,rows)*giPixel;
    vec4 tap=mix(texture2D(uIndirectLight,a),texture2D(uIndirectLight,b),t);
    vec3 axis=mix(texture2D(uIndirectLight,a+moment).rgb,texture2D(uIndirectLight,b+moment).rgb,t);
    vec3 energy=tap.rgb*(255./128.) + vec3(dot((axis*255.-128.)/96.,n));
    return vec4(energy,tap.a);
  }
  vec3 validIrradiance(vec4 tap){
    vec3 energy=mix(vec3(.17),tap.rgb/max(tap.a,.25),smoothstep(.04,.65,tap.a));
    energy=max(energy,vec3(0.));
    return energy+.115*exp(-6.*energy);
  }
  // The upper bell chambers are separate volumes. Bias the sample into
  // free space on the lit side, then blend only within the stone shell.
  vec3 galleryIndirect(vec3 p,vec3 n,vec3 district) {
    vec3 q=p+.115*n;
    bool west=p.z>0.;
    vec2 local=q.xz-vec2(0.,west?20.:-20.);
    float side=max(abs(local.x),abs(local.y));
    if(side>=1.84||q.y<6.28||q.y>=9.52)return district;
    float weight=(1.-smoothstep(1.72,1.84,side))*smoothstep(6.28,6.52,q.y)
                *(1.-smoothstep(9.32,9.52,q.y));
    vec2 xz=clamp(local/.45+4.,vec2(.5),vec2(7.5));
    float band=clamp((q.y-6.62)/.35,0.,7.);
    vec2 a=vec2(xz.x+8.*floor(band)+(west?0.:64.),192.+xz.y)*giPixel;
    vec2 b=a+vec2(8.*giPixel.x*step(floor(band),6.),0.);
    return mix(district,validIrradiance(readDirection(a,b,fract(band),8.,n)),weight);
  }
  vec3 classicIndirect(vec3 pos,vec3 n) {
    vec2 room=pos.xz*uIndirectExtent.x+.5;
    float edge=max(abs(room.x-.5),abs(room.y-.5));
    if(uIndirectExtent.y<=0. || edge>=.51)return vec3(1.);
    vec3 light;
    if(pos.y<.095 && n.y>.72) {
      vec2 plane=clamp(room*128.,vec2(.5),vec2(127.5));
      light=texture2D(uIndirectLight,plane*giPixel).rgb*(255./128.);
    } else {
      // Offset into free space to avoid looking up a probe inside the wall.
      vec2 xz=clamp(room*32.+n.xz*.44,vec2(.5),vec2(31.5));
      float band=clamp((pos.y+.24*n.y-uIndirectY.x)*uIndirectY.y,0.,3.);
      vec2 a=vec2(xz.x+32.*floor(band),128.+xz.y)*giPixel;
      vec2 b=a+vec2(.25*step(floor(band),2.),0.);
      vec4 tap=readDirection(a,b,fract(band),32.,n);
      light=tap.rgb;
      if(uIndirectY.z>.5){
        light=mix(validIrradiance(tap),vec3(1.),smoothstep(5.6,8.9,pos.y));
        if(uIndirectY.z>1.5&&pos.y>6.15&&pos.y<9.65)light=galleryIndirect(pos,n,light);
      }
    }
    float interior=1.-smoothstep(.47,.51,edge);
    float amount=uIndirectExtent.y*interior*(1.-smoothstep(8.,13.,pos.y));
    return mix(vec3(1.),clamp(light,vec3(.17-.055*min(uIndirectY.z,1.)),vec3(1.57)),amount);
  }
`;
