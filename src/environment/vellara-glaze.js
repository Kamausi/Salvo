// Small glaze fractures propagate from a joint, opening most at the rim
// and closing toward the centre. Rasterise locally so this stays linear
// in the total length of the cracks. A separate seed preserves the firing.
function cottoChecks(n){
  const rand=rng32(26137),field=new Uint8Array(n*n);
  for(let k=0;k<64;k++){
    if(rand()>.22)continue;
    const angle=rand()*Math.PI*2,co=Math.cos(angle),si=Math.sin(angle);
    const span=Math.min(63/Math.max(Math.abs(co),Math.abs(si)),103/(Math.abs(co)+Math.abs(si)));
    const ox=(k%8)*128+63.5,oy=Math.floor(k/8)*128+63.5;
    function trace(x,y,dir,length,width,branch){
      let heading=dir;
      for(let j=0;j<length;j++){
        if(j%5===0)heading+=.39*(dir-heading)+(rand()-.5)*.93;
        const theta=heading+(rand()-.5)*1.2;
        x+=Math.cos(theta);y+=Math.sin(theta);
        const strength=width*(1-j/length)**.52*(.73+.47*rand());
        const ix=Math.round(x),iy=Math.round(y);
        for(let v=iy-2;v<=iy+2;v++)for(let u=ix-2;u<=ix+2;u++){
          if(Math.abs(u-ox)>63.5||Math.abs(v-oy)>63.5)continue;
          const i=v*n+u,r2=(x-u)**2+(y-v)**2;
          field[i]=Math.min(255,Math.max(field[i],strength*255/(1+2.9*r2)));
        }
        if(branch&&j===Math.floor(length*.39))
          trace(x,y,dir+(rand()>.5?.82:-.82),length*.43,width*.65,false);
      }
    }
    trace(ox+co*span,oy+si*span,angle+Math.PI,23+rand()*48,1.17,true);
  }
  return field;
}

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
  const clamp=x=>Math.min(1,Math.max(0,x)),checks=cottoChecks(n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,o=i*4,m=amplitudes[i],grit=rand()-.5;
    const tile=firing[(y>>7)*8+(x>>7)];
    const a=(x&127)-63.5,b=(y&127)-63.5;
    const u=Math.abs(a),v=Math.abs(b);
    // Distance to a straight edge or the diagonal bevel at a corner.
    const diag=(104-u-v)*Math.SQRT1_2,inlay=diag<0;
    const edge=inlay?-diag:Math.min(64-u,64-v,diag);
    // Reuse the periodic noise at two different scales. Mineral blooms
    // drift across the clay, with broken slivers concentrated on edges.
    const fleck=amplitudes[((3*x+2*y)&mask)*n+((3*y-2*x)&mask)];
    const cloud=amplitudes[((5*y-4*x)&mask)*n+((5*x+4*y)&mask)];
    const splinter=clamp(2.8*(tile.chip-.31-m-.54*fleck));
    const erosion=Math.max(0,tile.chip-m-.34)+splinter*(.4+.57*grit);
    const lip=clamp((edge-1.03-.8*grit-3.65*erosion)/2.06);
    const seam=smooth(lip),pit=rand()<.007?rand():0;
    const check=inlay?0:checks[i]/255;
    const pock=clamp((-cloud-.55*fleck-.43)*6.8);
    const mineral=m*22+grit*16+fleck*15-46*pit;
    const tint=tile.tone+mineral-4-31*pock-82*check;
    const trap=clamp(1-(edge-2*erosion)/9);
    const stain=1-.28*(1-lip)-.12*erosion-.13*trap;
    const light=stain*seam;
    const grout=(1-seam)*(83+19*m+39*grit);
    base[o]=grout+light*(inlay?50+mineral:202+tint+tile.red);
    base[o+1]=grout*.92+light*(inlay?80+mineral:179+tint);
    base[o+2]=grout*.8+light*(inlay?74+mineral:148+tint-tile.red);
    base[o+3]=255;
    // Slight differences in setting angle make adjacent tiles pick up
    // different fragments of a window. No change in collision height.
    height[i]=seam*(1.44+.29*m+.06*fleck-.23*check-.069*pock+(inlay?0:(tile.x*a+tile.y*b)*.005))
      +(.21-.18*seam)*grit-.257*pit;
    // G remains glTF roughness. R collects sediment in recesses. B
    // identifies intact high spots that can take a foot-polished sheen.
    finish[o]=255*clamp(.82*trap+check+.7*pock+.35*pit);
    finish[o+1]=239*(1-seam)+seam*
      ((inlay?82:111)+tile.gloss+38*m+12*grit+56*pit+54*check+21*pock);
    finish[o+2]=255*seam*clamp(1.-trap-.6*check-.33*pock);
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
    const print={value:null};
    m.userData.prepareTrack=()=>{
      if(print.value)return;
      const track=print.value=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/damp.webp@@",true);
      track.wrapS=track.wrapT=THREE.ClampToEdgeWrapping;
      vellaraPages.track(m,track);
      m.needsUpdate=true;
    };
    // Defaults for draws without a floor region.
    m.defaultAttributeValues={tileContact:[0],tileFoot:[0,0,0,0],tileTrack:[0,0],tileTraffic:[0]};
    let leaves=0;
    const traces={uLeafMask:{value:null},uLeafCentres:{value:null},uLeafBounds:{value:null}};
    m.userData.bindWindfall=field=>{
      if(traces.uLeafMask.value===field?.map)return;
      traces.uLeafMask.value?.dispose();
      traces.uLeafMask.value=field?.map;
      traces.uLeafCentres.value=field?.centres;
      traces.uLeafBounds.value=field?.limits;
      leaves=field?.centres.length||0;
      m.needsUpdate=true;
    };
    const compile=m.onBeforeCompile,cache=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>cache.call(m)+'|cotto-contact'+leaves+(WEATHER===1&&print.value?'|tread':'');
    m.onBeforeCompile=(sh,r)=>{
      compile.call(m,sh,r);
      // r187 can pair a cached program with the last variant's uniform
      // table. Share bindings across weather and historical layouts while
      // compiling only the samplers each variant actually uses.
      Object.assign(sh.uniforms,pavingUniforms,{uFilm:WET,uAge:{value:atmosphereTile},uDampPrint:print},
        SalvoShelter.uniforms,traces);
      if(WEATHER===1&&print.value)sh.defines={...sh.defines,VELLARA_TRACK:1};
      if(leaves)sh.defines={...sh.defines,VELLARA_WINDFALL:leaves};
      sh.vertexShader=`
        attribute float tileContact;
        attribute vec4 tileFoot;
        attribute float tileTraffic;
        varying float vTileContact;
        varying vec4 vTileFoot;
        varying float vTileTraffic;
        #ifdef VELLARA_TRACK
          attribute vec2 tileTrack;
          varying vec2 vTileTrack;
        #endif
      `+sh.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
        vTileContact=tileContact;
        float scale=tileFoot.w<0.?127./6.:127./20.;
        vTileFoot=tileFoot*vec4(vec3(scale),1.);
        vTileTraffic=tileTraffic;
        #ifdef VELLARA_TRACK
          vTileTrack=tileTrack;
        #endif`);
      sh.fragmentShader=`
        #ifdef VELLARA_WINDFALL
          uniform highp sampler2DArray uLeafMask;
          uniform vec2 uLeafCentres[VELLARA_WINDFALL];
          uniform vec4 uLeafBounds;
          vec2 townLeaves=vec2(0.);
          vec2 leafShade(vec2 p){
            vec2 du=dFdx(p),dv=dFdy(p);
            if(any(lessThan(p,uLeafBounds.xy))||any(greaterThan(p,uLeafBounds.zw)))return vec2(0.);
            vec2 shade=vec2(0.);
            for(int j=0;j<VELLARA_WINDFALL;j++){
              vec2 q=p-uLeafCentres[j];
              if(max(abs(q.x),abs(q.y))<.5)
                shade=max(shade,textureGrad(uLeafMask,vec3(q+.5,float(j)),du,dv).rg);
            }
            return shade;
          }
        #endif
        varying float vTileContact;
        varying vec4 vTileFoot;
        varying float vTileTraffic;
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
        #ifdef VELLARA_WINDFALL
          townLeaves=leafShade(floorPoint.xz)*upTile;
        #endif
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
        // Separate dirt carried in on shoes from wax worn smooth by years
        // of traffic. World-space variation continues across repeat seams.
        vec2 flecks=texture2D(uAge,floorPoint.zx*vec2(.94,-.94)).gb;
        float traffic=upTile*vTileTraffic;
        float grit=smoothstep(.35,.7,weather.g+.8*(flecks.x-.5));
        float soil=traffic*(.26+grit)*(.16+.61*texelRoughness.r+.17*flecks.y);
        float polish=traffic*(1.-.6*grit)*texelRoughness.b;
        diffuseColor.rgb*=1.-vec3(.52,.62,.71)*soil;
        diffuseColor.rgb*=1.-.14*scuff-.26*damp;
        diffuseColor.rgb*=1.-.57*printWet;
        roughnessFactor=mix(roughnessFactor,mix(.51,.24,scuff),wax*.53);
        roughnessFactor=mix(roughnessFactor,.25,.61*polish);
        roughnessFactor=mix(roughnessFactor,.18,damp*.88);
        roughnessFactor=mix(roughnessFactor,.115,printWet);
      `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        // Mirror the profile across the centre of a pair. A single cask
        // has zero separation. The fourth byte excludes the unused cells.
        vec2 foot=vec2(abs(vTileFoot.x)-vTileFoot.z,vTileFoot.y);
        float contact=step(.99,vTileFoot.w)*(1.-smoothstep(.86,4.4,dot(foot,foot)));
        if(vTileFoot.w<-.99){
          vec2 sole=max(abs(foot)-.88,vec2(0.));
          contact=1.-smoothstep(0.,3.2,dot(sole,sole));
        }
        reflectedLight.directDiffuse*=1.-.81*contact;
        reflectedLight.indirectDiffuse*=1.-.57*contact;
        // A grazing fill light can reflect straight back at the camera.
        // The dielectric highlight bypasses the existing vertex tint.
        float glint=(1.-contact)*(1.-.82*smoothstep(.43,.82,vTileContact));
        reflectedLight.directSpecular*=glint*glint;
        reflectedLight.indirectSpecular*=glint;
        #ifdef VELLARA_WINDFALL
          reflectedLight.indirectDiffuse*=1.-.54*townLeaves.r;
        #endif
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
          float visible=(1.-vTileContact)*(1.-contact);
          #ifdef VELLARA_WINDFALL
            visible*=1.-townLeaves.r;
          #endif
          float amount=(.045+.092*scuff+.31*f+.16*damp+.075*printWet)*wax*visible*visible;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,gleam,amount*smoothstep(.0,.06,edge));
        }
        #include <tonemapping_fragment>`);
    };
  }
  if(!BK.entryTiles)BK.entryTiles=new Batch();
}
