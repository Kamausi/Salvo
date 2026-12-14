// Static transport from the same opaque world batches that Classic draws.
// One linear RGBA8 texture contains a floor and four height slices each of
// RGB diffuse irradiance and signed xyz moments. Only the active map decodes.
const CLASSIC_GI=@@SALVO_INCLUDE:assets/environment/lighting/bindings.js@@;
const indirectField=(()=>{
  const raw=new Uint8Array(128*192*4);
  const tex=new THREE.DataTexture(raw,128,192,THREE.RGBAFormat,THREE.UnsignedByteType);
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
    params.value.set(1/(2*half),weather===1?.53:.77);
    if(!CLASSIC_GI[id]){params.value.y=0;current=-1;return;}
    if(id===current)return;
    const [origin,step]=CLASSIC_GI.probeY[id];
    levels.value.set(origin,1/step,id===0?1:0);
    const data=atob(CLASSIC_GI[id]);
    if(data.length!==raw.length)throw new Error('Invalid indirect light atlas for '+id);
    for(let i=0;i<data.length;i++)raw[i]=data.charCodeAt(i);
    // Zero-energy taps inside solid masonry are missing samples. Keep the
    // file immutable. In the upload only, mark those taps as zero weight
    // and set the paired directional moment to its encoded neutral value.
    if(id===0)for(let i=128*128*4;i<160*128*4;i+=4){
      if(raw[i]||raw[i+1]||raw[i+2])continue;
      raw[i+3]=0;
      const axis=i+32*128*4;
      raw[axis]=raw[axis+1]=raw[axis+2]=128;
    }
    tex.needsUpdate=true;
    current=id;
  }
  return {load,uniforms,get id(){return current;}};
})();

const GI_GLSL=`
  uniform sampler2D uIndirectLight;
  uniform vec2 uIndirectExtent;
  uniform vec3 uIndirectY;
  vec3 classicIndirect(vec3 pos,vec3 n) {
    vec2 room=pos.xz*uIndirectExtent.x+.5;
    float edge=max(abs(room.x-.5),abs(room.y-.5));
    if(uIndirectExtent.y<=0. || edge>=.51)return vec3(1.);
    vec2 pixel=vec2(1./128.,1./192.);
    vec3 light;
    if(pos.y<.095 && n.y>.72) {
      vec2 plane=clamp(room*128.,vec2(.5),vec2(127.5));
      light=texture2D(uIndirectLight,plane*pixel).rgb*(255./128.);
    } else {
      // Offset into free space to avoid looking up a probe inside the wall.
      vec2 xz=clamp(room*32.+n.xz*.44,vec2(.5),vec2(31.5));
      float band=clamp((pos.y+.24*n.y-uIndirectY.x)*uIndirectY.y,0.,3.);
      vec2 a=vec2(xz.x+32.*floor(band),128.+xz.y)*pixel;
      vec2 b=a+vec2(.25*step(band,2.9999),0.);
      vec2 moment=vec2(0.,32./192.);
      vec4 tap=mix(texture2D(uIndirectLight,a),
                   texture2D(uIndirectLight,b),fract(band));
      vec3 base=tap.rgb*(255./128.);
      vec3 axis=mix(texture2D(uIndirectLight,a+moment).rgb,
                    texture2D(uIndirectLight,b+moment).rgb,fract(band));
      axis=(axis*255.-128.)/96.;
      light=base+vec3(dot(axis,n));
      if(uIndirectY.z>.5){
        // Renormalize after trilinear interpolation. Taper weak support so
        // one bright sample across an opening cannot light a whole wall.
        light=mix(vec3(.17),light/max(tap.a,.25),smoothstep(.04,.65,tap.a));
        // Retain warm and cool contributions below the old hard .17 floor.
        light=max(light,vec3(0.));
        light+=.115*exp(-6.*light);
        light=mix(light,vec3(1.),smoothstep(5.6,8.9,pos.y));
      }
    }
    float interior=1.-smoothstep(.47,.51,edge);
    float amount=uIndirectExtent.y*interior*(1.-smoothstep(8.,13.,pos.y));
    return mix(vec3(1.),clamp(light,vec3(.17-.055*uIndirectY.z),vec3(1.57)),amount);
  }
`;
