// A single periodic cloud field for all seven regions, independent of map RNG.
// A static field also keeps the sky stable on photo-mode seeks and in replays.
function atmosphereField(){
  const n=256, bytes=new Uint8Array(n*n*4), field=new Float32Array(n*n);
  const random=rng32(0x7a210);
  let mass=0,weight=1;
  // Successive periodic lattices supply bank shape, then small edge detail.
  for(let count=4;count<=128;count*=2){
    const v=Float32Array.from({length:count*count},random);
    for(let y=0;y<n;y++){
      const fy=y*count/n, row=Math.floor(fy), a=row*count,b=(row+1)%count*count;
      const sy=smooth(fy-row);
      for(let x=0;x<n;x++){
        const fx=x*count/n, i=Math.floor(fx),j=(i+1)%count, sx=smooth(fx-i);
        const u=v[a+i]+sx*(v[a+j]-v[a+i]),w=v[b+i]+sx*(v[b+j]-v[b+i]);
        field[y*n+x]+=weight*(u+sy*(w-u));
      }
    }
    mass+=weight;weight*=.65;
  }
  // Channel rotations decorrelate the veil, the banks and the coordinate warp.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4;
    bytes[i]=Math.round(255*field[y*n+x]/mass);
    bytes[i+1]=Math.round(255*field[x*n+n-1-y]/mass);
    bytes[i+2]=Math.round(255*field[((y+91)%n)*n+(x+53)%n]/mass);
    bytes[i+3]=255;
  }
  const tile=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat,THREE.UnsignedByteType);
  tile.wrapS=tile.wrapT=THREE.RepeatWrapping;
  tile.magFilter=THREE.LinearFilter;tile.minFilter=THREE.LinearMipmapLinearFilter;
  tile.generateMipmaps=true;tile.needsUpdate=true;
  return tile;
}
const atmosphereTile=atmosphereField();
SHARED_TEX.add(atmosphereTile);

function atmosphereDome(t){
  // The rain theme is a copy of a regional theme. Do not read WEATHER here.
  // Initial applyTheme runs before WEATHER, THEMES_NOW and quality are set.
  const site=THEMES.indexOf(t),rain=site<0,desert=site===3||site===5;
  const dusk=site===1;
  // Dry daylight only. Keep cloud projection on buildings at the original
  // theme strength so the new high deck leaves the baked lighting intact.
  vellaraAir.value=site===0?1:0;
  vellaraRain.value=rain&&t.rainSite===0?1:0;
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide,fog:false,depthWrite:false,
    defines:site===0?{VELLARA_SKY:1}:vellaraRain.value?{VELLARA_RAIN:1}:{},
    uniforms:{
      field:{value:atmosphereTile}, sunAxis:{value:SUN.clone()},
      zenith:{value:lin(t.top)},middle:{value:lin(t.mid)},edge:{value:lin(t.hz)},
      haze:{value:lin(t.fog)},sunTint:{value:lin(t.glow)},bank:{value:lin(t.cloud)},
      cloudCover:{value:site===0 ? .80 : t.cloudOp},halo:{value:t.glowAmt},
      // Frost, dust and rain attenuate both the disc and the surrounding glare.
      disc:{value:rain?0:site===2?.18:desert?.70:site===6?.62:1},
      sunset:{value:dusk?1:0},mistBand:{value:rain?.21:desert?.18:site===6?.155:.128}
    },
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        // Using only the camera's rotation keeps the sun aligned even on the
        // largest maps. The sky stays at the far clip plane behind all scenery.
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform sampler2D field;
      uniform vec3 sunAxis,zenith,middle,edge,haze,sunTint,bank;
      uniform float cloudCover,halo,disc,sunset,mistBand;
      void main(){
        vec3 d=normalize(direction);
        float up=max(0.,d.y);
        float path=inversesqrt(up*up+.018);
        float air=1.-exp(-max(0.,path-.99)*(.78+.16*sunset));
        float skyMask=smoothstep(.005,mistBand,up);
        // Retain the authored ground haze and horizon roll-off of each region.
        vec3 c=mix(mix(zenith,middle,air),edge,exp(-up*5.8));
        float delta=max(0.,1.-dot(d,sunAxis));
        float forward=1./(1.+delta*4.4);
        float inner=1./(1.+delta*131.);
        c=mix(c,sunTint,halo*forward*(.44+.20*sunset));

        #ifdef VELLARA_SKY
        // Low salt-air banks and ragged streaks above them. Project onto a
        // horizontal layer so the bands shorten in the distance. Keep the
        // weather anchored in world directions for mirrors and replays.
        vec2 p=d.xz*(.175/(up+.064))+.23*sunAxis.xz+vec2(.70,0.);
        vec3 high=texture2D(field,p*vec2(.84,2.75)).rgb;
        vec2 q=p+(high.gb-.5)*.052;
        vec3 low=texture2D(field,q).rgb;
        vec2 fringeUV=mat2(.8,-.6,.6,.8)*q*2.34+vec2(.17,.53);
        float grain=texture2D(field,fringeUV).g;
        float density=.89*low.r+.055+.21*(high.r-.5)+.09*(low.b-.5)+.24*(grain-.5);
        float threshold=.775-.34*cloudCover;
        float cloud=smoothstep(threshold-.045,threshold+.092,density);
        cloud*=smoothstep(.04,.18,up)*(1.-smoothstep(.39,.80,up));
        float towards=texture2D(field,q+.049*sunAxis.xz).r;
        float light=clamp(.63+3.5*(low.r-towards)-.18*cloud,0.,1.);
        vec3 deck=bank*mix(vec3(.75,.87,1.06),vec3(2.1,2.04,1.93),light);
        float fringe=1.-smoothstep(threshold,threshold+.11,density);
        float facing=max(0.,dot(d,sunAxis));
        deck+=sunTint*(.24+fringe)*(.12+pow(facing,5.));
        float veil=smoothstep(.51,.79,high.g)*.21;
        c=mix(c,vec3(1.25,1.33,1.46),veil);
        c=mix(c,deck,.94*cloud);
        #else
        // Two apparent heights. Stretch the high layer across the wind and
        // sample the lower layer towards the key for a soft, darker underside.
        vec2 p=d.xz*(.132/(up+.064))+.23*sunAxis.xz;
        vec3 high=texture2D(field,p*vec2(.84,2.75)).rgb;
        vec2 q=p+(high.gb-.5)*.052;
        vec3 low=texture2D(field,q).rgb;
        float density=low.r+.26*(high.r-.5)+.08*(low.b-.5);
        float threshold=.775-.34*cloudCover;
        float cloud=smoothstep(threshold-.045,threshold+.092,density);
        float shade=texture2D(field,q+.026*sunAxis.xz).r;
        float light=clamp(.72+3.1*(low.r-shade)-.48*cloud,0.,1.);
        vec3 deck=bank*mix(vec3(.44,.50,.59),vec3(1.05),light);
        deck+=sunTint*halo*(inner+.12*forward)*(1.-cloud);
        float veil=smoothstep(.52,.80,high.g)*.42*cloudCover;
        c=mix(c,bank,veil);
        c=mix(c,deck,cloud*(.55+.44*cloudCover));
        #ifdef VELLARA_RAIN
        // Light leaking through broken overcast behind the watershed.
        // The low deck stays in the same sky directions in flooded streets.
        float band=exp(-pow(abs(up-.24)*4.6,2.));
        vec3 scud=texture2D(field,mat2(.8,-.6,.6,.8)*q*4.1).rgb;
        float gap=.53*high.g+.30*low.b+.17*scud.r;
        float opening=smoothstep(.22,.68,gap+.19*(scud.g-.5));
        c=mix(c,haze*vec3(1.28,1.30,1.32),band*(.23+.74*opening));
        c+=sunTint*band*.48*pow(opening,3.);
        #endif
        // HDR values are confined to the corona and disc. Existing post
        // extraction can pick them up without lifting the whole sky.
        #endif
        float angular=length(d-sunAxis);
        float core=1.-smoothstep(.003,.007+.002*sunset,angular);
        c+=sunTint*(.45*inner*halo+core*5.*disc)*(1.-.85*cloud);
        gl_FragColor=vec4(mix(haze,c,skyMask),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // Three applies built-in fog after output encoding. On the direct
        // path match that exact horizon, while the post target stays linear.
        #ifdef TONE_MAPPING
          gl_FragColor.rgb=mix(haze,gl_FragColor.rgb,smoothstep(0.,.08,up));
        #endif
      }`
  });
  const dome=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),material);
  dome.name='Weather dome';
  dome.frustumCulled=false;
  dome.renderOrder=1000;
  return dome;
}

// Project the cloud field onto textured opaque surfaces.
function atmosphereSurface(sh){
  Object.assign(sh.uniforms,indirectField.uniforms);
  sh.uniforms.uSkyField={value:atmosphereTile};
  sh.uniforms.uSkySun={value:SUN};
  sh.uniforms.uSkyGround={value:hemi.groundColor};
  sh.uniforms.uSkyAmount=atmosphereCoverage;
  sh.uniforms.uVellaraAir=vellaraAir;
  sh.fragmentShader=GI_GLSL+`uniform sampler2D uSkyField;
    uniform vec3 uSkySun,uSkyGround;
    uniform float uSkyAmount,uVellaraAir;
  `+sh.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
    vec3 sitePoint=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
    reflectedLight.indirectDiffuse*=classicIndirect(sitePoint,normal*mat3(viewMatrix));
    // Sample a stationary cloud sheet above the map along the solar vector.
    vec2 at=sitePoint.xz+(54.-sitePoint.y)*uSkySun.xz/max(.12,uSkySun.y);
    float overcast=texture2D(uSkyField,at*.0024+.23*uSkySun.xz).r;
    float cover=uSkyAmount*smoothstep(.38,.65,overcast);
    reflectedLight.directDiffuse*=1.-cover*.19;
    reflectedLight.directSpecular*=1.-cover*.19;
    // A narrow foundation seam with a warm stone or cool winter bounce.
    // Only indirect light is affected by this contact term.
    float side=1.-abs(dot(normal,viewMatrix[1].xyz));
    float height=max(0.,sitePoint.y);
    float seam=side*(1.-smoothstep(.015,.34,height));
    float bounce=side*(1.-smoothstep(.12,2.8,height));
    reflectedLight.indirectDiffuse*=(1.-.28*seam)*(vec3(1.)+.17*bounce*uSkyGround);
  `).replace('#include <fog_fragment>',`
    #if defined(USE_FOG) && !defined(FOG_EXP2)
    // Retain standard fog for the streets and every other theme. Use one
    // extinction calculation per distant surface, without stacking fog.
    if(uVellaraAir>.5 && length(sitePoint.xz)>110.){
      float belt=length(sitePoint.xz);
      float range=length(vViewPosition);
      float eye=max(0.,cameraPosition.y);
      float y=max(0.,sitePoint.y);
      float rise=abs(y-eye)*.049;
      float meanAir=exp(-min(eye,y)*.049)*
        (rise<.001 ? 1.-.5*rise : (1.-exp(-rise))/rise);
      float sunward=max(0.,dot((sitePoint-cameraPosition)/range,uSkySun));
      vec3 airColor=mix(vec3(.209,.314,.494),vec3(.764,.644,.525),pow(sunward,5.2));
      float optical=range*(.00105+.00140*meanAir);
      // A broken ribbon below the crests, shaped in world space. The
      // irregular top and bottom expose both the terraces and the peaks.
      vec3 drift=texture2D(uSkyField,sitePoint.xz*.0039).rgb;
      vec2 ribbon=sitePoint.xz*.011+vec2(.042,-.026)*y+.12*drift.gb;
      vec3 fleck=texture2D(uSkyField,ribbon).rgb;
      float level=43.+(drift.r-.5)*35.+(fleck.b-.5)*12.;
      float h=(y-level)/(4.6+4.*drift.b);
      float mist=exp(-h*h)*smoothstep(.36,.65,.65*drift.g+.35*fleck.r);
      mist*=smoothstep(164.,209.,belt);
      vec3 coast=mix(gl_FragColor.rgb,airColor,1.-exp(-optical));
      coast=mix(coast,vec3(.79,.83,.90),.64*mist);
      // Close the far belt into the same horizon tint as the dome.
      coast=mix(coast,fogColor,smoothstep(.78*fogFar,fogFar,range));
      vec3 street=mix(gl_FragColor.rgb,fogColor,smoothstep(fogNear,fogFar,vFogDepth));
      gl_FragColor.rgb=mix(street,coast,smoothstep(110.,174.,belt));
    }else
    #endif
    {
      #include <fog_fragment>
    }
  `);
  // Install the SALVO direct-light lobe after the backend declares its
  // material inputs. Keep specialized leaf transmission on its own path.
  sh.fragmentShader=sh.fragmentShader.replace('#include <shadowmap_pars_fragment>',`
    #include <shadowmap_pars_fragment>
    @@SALVO_INCLUDE:environment/old-town-brdf.glsl@@
  `);
  atmosphereDepth(sh,true);
}

// Distant farm shutters and tree cutouts need the same extinction as the
// hill they stand on, without inheriting the opaque material's GI treatment.
// Insert this at the normal fog fallback so it can't accumulate with dry air.
function atmosphereDepth(sh, surface=false){
  sh.uniforms.uVellaraRain=vellaraRain;
  if(!surface)sh.uniforms.uSkyField={value:atmosphereTile};
  // Rain film on a distant grove covers thousands of subpixel leaves. Widen
  // its specular lobe so individual crossed cards don't flash like mirrors.
  if(!surface)sh.fragmentShader=sh.fragmentShader.replace('#include <lights_physical_fragment>',`
    if(uVellaraRain>.5){
      vec3 pt=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
      roughnessFactor=max(roughnessFactor,.86*smoothstep(110.,154.,length(pt.xz)));
    }
    #include <lights_physical_fragment>
  `);
  sh.fragmentShader='uniform float uVellaraRain;\n'+
    (surface?'':'uniform sampler2D uSkyField;\n')+
    sh.fragmentShader.replace('#include <tonemapping_fragment>',`
      // The direct renderer has already encoded the street by the time Three
      // applies fog. Keep the source radiance for mixing light in the hills.
      vec3 hillRadiance=gl_FragColor.rgb;
      #include <tonemapping_fragment>
    `).replace('#include <fog_fragment>',`
    #if defined(USE_FOG) && !defined(FOG_EXP2)
    ${surface?'':'vec3 sitePoint=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);'}
    if(uVellaraRain>.5 && length(sitePoint.xz)>110.){
      float belt=length(sitePoint.xz);
      float range=length(vViewPosition);
      float eye=max(0.,cameraPosition.y);
      float y=max(0.,sitePoint.y);
      // Integrate the exponential density along the eye-to-surface path.
      // Keep the low humid layer below the broken limestone crests.
      float rise=abs(y-eye)*.036;
      float meanAir=exp(-min(eye,y)*.036)*
        (rise<.001 ? 1.-.5*rise : (1.-exp(-rise))/rise);
      float optical=range*(.0026+.0024*meanAir);
      vec3 air=mix(vec3(.113,.158,.207),fogColor,.75*smoothstep(125.,402.,range));
      vec3 slopes=mix(hillRadiance*1.56,air,1.-exp(-optical));
      // The ragged base of the cloud deck crosses several ridges. Its
      // height is fixed in the world even when viewed in a pavement mirror.
      vec3 bank=texture2D(uSkyField,sitePoint.xz*.0039).rgb;
      vec2 wind=sitePoint.xz*.008+vec2(.032,-.018)*y+.14*bank.gb;
      vec3 torn=texture2D(uSkyField,wind).rgb;
      float level=44.+(bank.b-.5)*42.+(torn.g-.5)*11.;
      float h=(y-level)/(5.5+5.*bank.r);
      float mist=exp(-h*h)*smoothstep(.31,.66,.62*bank.g+.38*torn.r);
      slopes=mix(slopes,fogColor*1.33,.67*mist*smoothstep(132.,190.,belt));
      #ifdef TONE_MAPPING
        slopes=toneMapping(slopes);
      #endif
      slopes=linearToOutputTexel(vec4(slopes,1.)).rgb;
      vec3 street=mix(gl_FragColor.rgb,fogColor,smoothstep(fogNear,fogFar,vFogDepth));
      gl_FragColor.rgb=mix(street,slopes,smoothstep(110.,156.,belt));
    }else
    #endif
    {
      #include <fog_fragment>
    }
  `);
}
// Materials can be compiled on a different map and reused across weather
// changes. Keep the theme flag live rather than baking it into those shaders.
const vellaraAir={value:0};
const vellaraRain={value:0};
const atmosphereCoverage={value:0};
