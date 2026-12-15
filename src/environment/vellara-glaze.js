// Cotto and green glass cabochons. Eight tiles across at 28 cm per tile.
// Compute relief independently of pigment so the dark glass stays flush
// with the clay. All noise wraps at texture boundaries.
function vellaraGlazeField(){
  const n=1024,mask=n-1,rand=rng32(73093);
  const base=new Uint8ClampedArray(n*n*4),finish=new Uint8ClampedArray(base.length);
  const normals=new Uint8ClampedArray(base.length),height=new Float32Array(n*n);
  const amplitudes=new Float32Array(n*n);
  const smooth=x=>x*x*(3-2*x);
  for(const step of [128,64,32,16,8,4,2]){
    const count=n/step,grid=Float32Array.from({length:count*count},()=>rand()-.5);
    const gain=.22+.047*Math.sqrt(step);
    for(let y=0;y<n;y++){
      const j=Math.floor(y/step),a=j*count,b=((j+1)%count)*count;
      const f=smooth(y/step-j);
      for(let x=0;x<n;x++){
        const i=Math.floor(x/step),k=(i+1)%count,t=smooth(x/step-i);
        amplitudes[y*n+x]+=gain*((grid[a+i]*(1-t)+grid[a+k]*t)*(1-f)+(grid[b+i]*(1-t)+grid[b+k]*t)*f);
      }
    }
  }
  const firing=Array.from({length:64},()=>({
    tone:rand()*30-15,red:rand()*9-4,gloss:rand()*36-18,
    x:rand()*1.8-.9,y:rand()*1.8-.9,chip:rand()*.29
  }));
  const clamp=x=>Math.min(1,Math.max(0,x));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,o=i*4,m=amplitudes[i],grit=rand()-.5;
    const tile=firing[(y>>7)*8+(x>>7)];
    const a=(x&127)-63.5,b=(y&127)-63.5;
    const u=Math.abs(a),v=Math.abs(b);
    // Distance to a straight edge or the diagonal bevel at a corner.
    const diag=(104-u-v)*Math.SQRT1_2,inlay=diag<0;
    const edge=inlay?-diag:Math.min(64-u,64-v,diag);
    const erosion=Math.max(0,tile.chip-m-.34);
    const lip=clamp((edge-1.13-.8*grit-2.3*erosion)/2.14);
    const seam=smooth(lip),pit=rand()<.007?rand():0;
    const mineral=m*22+grit*17-43*pit;
    const tint=tile.tone+mineral;
    const stain=1-.35*(1-lip)-.18*erosion;
    const light=stain*seam;
    const grout=(1-seam)*(83+19*m+39*grit);
    base[o]=grout+light*(inlay?50+mineral:202+tint+tile.red);
    base[o+1]=grout*.92+light*(inlay?80+mineral:179+tint);
    base[o+2]=grout*.8+light*(inlay?74+mineral:148+tint-tile.red);
    base[o+3]=255;
    // Slight differences in setting angle make adjacent tiles pick up
    // different fragments of a window. No change in collision height.
    height[i]=seam*(1.44+.29*m+(inlay?0:(tile.x*a+tile.y*b)*.005))
      +(.21-.18*seam)*grit-.257*pit;
    finish[o]=finish[o+1]=finish[o+2]=239*(1-seam)+seam*
      ((inlay?82:111)+tile.gloss+38*m+12*grit+56*pit);
    finish[o+3]=255;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,o=4*i;
    const dx=(height[y*n+((x-1)&mask)]-height[y*n+((x+1)&mask)])*.37;
    const dy=(height[((y+1)&mask)*n+x]-height[((y-1)&mask)*n+x])*.37;
    const k=127/Math.sqrt(1+dx*dx+dy*dy);
    normals[o]=128+dx*k;normals[o+1]=128+dy*k;normals[o+2]=128+k;normals[o+3]=255;
  }
  return {base,finish,normals,n};
}

// Dry wax has a much broader, weaker reflection than standing water.
// Use the street camera's single planar target, with no second render.
function vellaraTileMaterial(){
  if(!MAT.entryTiles){
    const {base,finish,normals,n}=vellaraGlazeField();
    const make=(data,srgb=false)=>{
      const map=canvasTex(n,n,g=>{
        const image=g.createImageData(n,n);
        image.data.set(data);g.putImageData(image,0,0);
      },srgb);
      SHARED_TEX.add(map);
      return map;
    };
    const m=MAT.entryTiles=std({map:make(base,true),normalMap:make(normals),
      roughnessMap:make(finish),roughness:1,metalness:0});
    SHARED_MATS.add(m);
    m.userData.paving=true;
    // The deck installer runs on both fresh and cached matches, before
    // the texture readiness check. Older sealed replays skip this path.
    let track;
    m.userData.prepareTrack=()=>{
      if(track)return;
      track=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/damp.webp@@",true);
      track.wrapS=track.wrapT=THREE.ClampToEdgeWrapping;
      vellaraPages.track(m,track);
      m.needsUpdate=true;
    };
    // Legacy, non-destructible batches do not attach the live contact mask.
    m.defaultAttributeValues={tileContact:[0],tileTrack:[0,0]};
    const compile=m.onBeforeCompile,cache=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>cache.call(m)+'|cotto-contact'+(WEATHER===1&&track?'|tread':'');
    m.onBeforeCompile=(sh,r)=>{
      compile.call(m,sh,r);
      Object.assign(sh.uniforms,pavingUniforms,{uFilm:WET,uAge:{value:atmosphereTile}},SalvoShelter.uniforms);
      // Pack the sole relief and its broader water stain as linear masks.
      // The existing material key changes with WEATHER. Dry matches need
      // no extra sampler, and a late texture decode is neutral (blue=1).
      if(WEATHER===1&&track){
        sh.uniforms.uDampPrint={value:track};
        sh.defines={...sh.defines,VELLARA_TRACK:1};
      }
      sh.vertexShader=`
        attribute float tileContact;
        varying float vTileContact;
        #ifdef VELLARA_TRACK
          attribute vec2 tileTrack;
          varying vec2 vTileTrack;
        #endif
      `+sh.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
        vTileContact=tileContact;
        #ifdef VELLARA_TRACK
          vTileTrack=tileTrack;
        #endif`);
      sh.fragmentShader=`
        varying float vTileContact;
        #ifdef VELLARA_TRACK
          varying vec2 vTileTrack;
          uniform sampler2D uDampPrint;
        #endif
        uniform mat4 uPavingVP;
        uniform sampler2D uPavingReflection,uAge,uShelter;
        uniform float uPavingValid,uFilm,uShelterScale;
      `+sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 floorPoint=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
        float upTile=smoothstep(.7,.99,dot(normal,viewMatrix[1].xyz));
        vec2 weather=texture2D(uAge,floorPoint.xz*.18).rg;
        float openSky=1.-step(.0001,texture2D(uShelter,floorPoint.xz*uShelterScale+.5).r);
        float damp=uFilm*openSky*upTile;
        float printWet=0.;
        #ifdef VELLARA_TRACK
          vec3 tread=texture2D(uDampPrint,vTileTrack).rgb;
          vec2 border=abs(vTileTrack-.5);
          float insidePrint=1.-step(.5,max(border.x,border.y));
          printWet=clamp(.87*tread.r+.67*tread.g-2.*tread.b,0.,1.)*insidePrint*uFilm*upTile;
        #endif
        float scuff=smoothstep(.38,.73,weather.x+.29*(weather.y-.5));
        float wax=upTile*(1.-smoothstep(.43,.83,roughnessFactor));
        diffuseColor.rgb*=1.-.14*scuff-.26*damp;
        diffuseColor.rgb*=1.-.57*printWet;
        roughnessFactor=mix(roughnessFactor,mix(.51,.24,scuff),wax*.53);
        roughnessFactor=mix(roughnessFactor,.18,damp*.88);
        roughnessFactor=mix(roughnessFactor,.115,printWet);
      `).replace('#include <tonemapping_fragment>',`
        if(uPavingValid>.5 && wax>.001){
          vec4 proj=uPavingVP*vec4(floorPoint,1.);
          vec2 st=.5+.5*proj.xy/max(.0001,proj.w);
          float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
          vec2 slope=(normal*mat3(viewMatrix)).xz;
          st+=slope*.093+.019*(weather-.5);
          vec2 blur=vec2(.006,.012)*roughnessFactor;
          vec3 gleam=texture2D(uPavingReflection,st).rgb*.4;
          gleam+=.15*(texture2D(uPavingReflection,st+blur).rgb+texture2D(uPavingReflection,st-blur).rgb);
          blur.x=-blur.x;
          gleam+=.15*(texture2D(uPavingReflection,st+blur).rgb+texture2D(uPavingReflection,st-blur).rgb);
          float f=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);
          // A plinth occludes the broad wax lobe even under a bright lamp.
          // Use geometry proximity alone so dark inlays retain their gleam.
          float visible=1.-vTileContact;
          float amount=(.045+.092*scuff+.31*f+.16*damp+.075*printWet)*wax*visible*visible;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,gleam,amount*smoothstep(.0,.06,edge));
        }
        #include <tonemapping_fragment>`);
    };
  }
  if(!BK.entryTiles)BK.entryTiles=new Batch();
}
