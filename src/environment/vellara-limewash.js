// Old Town wall finish. The indoor face already carries continuous metre UVs,
// native wall ownership and baked light. A small second stream locates wear
// on that same surface, including where one pier spans both storeys.
const vellaraLimewash=(()=>{
  const coated=new WeakSet(),ghosts=new WeakMap();

  // One nail hole, one protected rectangle. Bind to the wall, so losing
  // the panel also removes its stain. A run excludes curtains and doors.
  function pictureMark(room,storey,covered,shelves){
    const {floor,top,rail,runs,lamps,dressing,sides}=storey;
    const rand=rng32(15431*room.id+181);
    const wide=rand()<.42;
    const w=wide?.62+.17*rand():.38+.16*rand();
    const h=wide?.44+.11*rand():w+(rand()-.27)*.24;
    const y=Math.min(top-.35-h/2,floor+1.5+.21*rand());
    if(y-h/2<floor+rail+.12)return;
    const bed=room.parts.find(p=>p.role==="bed");
    if(!bed)return;
    const obstacles=dressing.concat(shelves);
    for(const l of lamps)obstacles.push({f:l.run.f,u:l.run.u,w:.32});
    for(const side of sides)obstacles.push(...vellaraWearSites(room,side,storey));
    const pad=w*.5+.13;
    let best;
    for(const {f,a,z} of runs){
      if(f.id===covered||z-a<pad*2)continue;
      const x=(bed.x0+bed.x1)*.5,v=(bed.z0+bed.z1)*.5;
      for(let u=a+pad;u<=z-pad;u+=.119){
        if(obstacles.some(p=>p.f===f&&Math.abs(p.u-u)<p.w*.5+pad))continue;
        const wall=vellaraBacking(room,f,u,y,w+.15,h+.19);
        if(!wall)continue;
        const [px,pz]=fpoint(f,u,0);
        const dist=Math.hypot(px-x,pz-v);
        const score=Math.abs(dist-1.6)+.25*rand()+.3*Math.abs(u)/(z-a);
        if(!best||score<best.score)best={f,u,y,wall,w,h,score};
      }
    }
    if(best)ghosts.set(best.wall,best);
    return best;
  }

  function wallProfiles(rooms){
    const byOwner=[];
    for(const room of rooms.values()){
      const storeys=vellaraRoomLayout(room).map(s=>({
        ...s,joists:vellaraRafterPlan(room,s)
      }));
      for(const wall of room.parts)if(wall.role==="wall"){
        byOwner[wall.i+1]=storeys.map(s=>({
          floor:s.floor,top:s.top,rail:s.floor+s.rail,joists:s.joists,
          side:s.sides.find(side=>side.f.id===wall.face)
        }));
      }
    }
    return byOwner;
  }

  // A surviving wall keeps old staining, including the ghost of a removed
  // beam. Light, live shadows and the blink of a damaged lamp stay separate.
  function mark(dst,i,levels,x,y,z){
    let storey=levels[0];
    for(const s of levels)if(y>=s.floor-.005)storey=s;
    const {rail,top,side:{f,bays},joists}=storey;
    const u=(x-f.cx)*f.tx+(z-f.cz)*f.tz;
    let fade=0,trail=0,beam=0;
    for(const bay of bays){
      const jamb=Math.abs(u-bay.u)-bay.width*.5;
      const dy=Math.max(0,bay.bottom-y,y-bay.top);
      const du=Math.max(0,jamb);
      fade=Math.max(fade,(bay.door?.48:1)/(1+2.2*du*du+4.5*dy*dy));
      // Old rain runs down from both corners of a window. Doorways only
      // pick up hand wear beside the jamb, strongest at chair-rail height.
      const spill=bay.door?.49*Math.exp(-1.9*Math.abs(y-rail-.21)):
        Math.exp(-1.7*Math.max(0,bay.bottom-y)-1.18*Math.max(0,y-bay.bottom-.31));
      trail=Math.max(trail,Math.exp(-4.4*Math.abs(jamb-.08))*spill);
    }
    if(joists){
      const {alongX,b,center,clear,depth,rows}=joists;
      const gap=Math.abs(alongX?x-b.cx-center:b.cz-z-center)-clear*.5;
      const pitch=depth/rows,across=(alongX?z-b.cz:x-b.cx)+depth*.5;
      const offset=across-pitch*(Math.floor(across/pitch)+.5);
      beam=Math.exp(-4.8*Math.hypot(gap,offset));
    }
    // Centimetre detail comes from the scans. Keep these envelopes broader
    // than the wall grid so they survive a lintel or panel subdivision.
    dst[i]=Math.round(255*Math.exp(-2.1*Math.max(0,y-rail)));
    dst[i+1]=Math.round(255*fade);
    dst[i+2]=Math.round(255*trail);
    dst[i+3]=Math.round(255*(.51+.49*beam)*Math.exp(-3.7*Math.max(0,top-y-.14)));
  }

  function coat(m){
    if(coated.has(m))return;
    coated.add(m);
    const prior=m.onBeforeCompile,key=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>key.call(m)+'|vellara-limewash';
    m.onBeforeCompile=function(sh,renderer){
      prior.call(this,sh,renderer);
      // Use the same mineral scans as the shell. The stationary atmospheric
      // noise tile is already bound by atmosphereSurface, even in clear air.
      sh.uniforms.uLimeBase={get value(){return MAT.valeLime.map;}};
      sh.uniforms.uLimeGrain={get value(){return MAT.valeLime.normalMap;}};
      sh.vertexShader='attribute vec4 pictureArea; varying vec4 vPicture; attribute vec4 limeWear; varying vec4 vLimeWear;\n'+
        sh.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n vPicture=pictureArea; vLimeWear=limeWear;');
      sh.fragmentShader='varying vec4 vPicture; uniform sampler2D uLimeBase,uLimeGrain; varying vec4 vLimeWear;\n'+
        sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {
          // Run the coarse field obliquely to the chair rail. Its strongest
          // peel no longer repeats along a single course of plaster.
          vec2 drift=mat2(1.34,.58,-.77,1.76)*vMapUv;
          vec3 patchField=texture2D(uSkyField,drift).rgb;
          vec2 grainUv=vMapUv*2.31+vec2(.17,.43);
          vec3 mineral=texture2D(uLimeBase,grainUv).rgb;
          float runs=texture2D(uSkyField,vMapUv*vec2(15.,.77)+.017*(patchField.xy-.5)).g;
          float rubbed=vLimeWear.r;
          float bleach=vLimeWear.g*(.51+.82*patchField.b);
          float streak=vLimeWear.b*smoothstep(.39,.65,runs);
          float returnStain=vLimeWear.a*(.66+.68*patchField.g);
          // Flaked edges follow the pores in the rough coat. Restrict the
          // lighter chip lip to the boundary between the two finishes.
          float stress=patchField.r+.172*rubbed+.12*streak+.064*returnStain+.34*(.326-mineral.r);
          float loss=smoothstep(.746,.793,stress);
          float lip=smoothstep(.709,.756,stress)*(1.-loss);
          diffuseColor.rgb*=1.+bleach*vec3(.066,.093,.127)+.075*rubbed+.145*lip;
          diffuseColor.rgb*=1.-.158*returnStain-streak*vec3(.15,.196,.237);
          diffuseColor.rgb*=mix(vec3(1.),clamp(mineral*vec3(2.79,3.39,5.47),.38,1.27),loss);
          roughnessFactor=mix(roughnessFactor,.98,loss+.27*lip*(1.-loss));
          // The stain lives in plaster space. Keep its pores, normal,
          // shadow and roughness. A little oxidised wash gathered on top.
          if(vPicture.z>0.){
            vec2 p=vPicture.xy;
            vec2 q=abs(p)-vPicture.zw;
            float d=max(q.x,q.y)+.009*(mineral.g-.3)+.004*(patchField.b-.5);
            float shield=1.-smoothstep(-.011,.014,d);
            float rim=exp(-max(d,0.)*45.)*(1.-shield)*(.62+.52*patchField.g);
            float dust=rim*(.42+.58*smoothstep(vPicture.w-.03,vPicture.w,p.y));
            float pin=length(p-vec2(0.,vPicture.w+.025));
            float nail=1.-smoothstep(.002,.008,pin);
            float rust=exp(-pin*81.);
            diffuseColor.rgb*=1.+shield*vec3(.23,.29,.31)*(.8+.38*patchField.r);
            diffuseColor.rgb*=1.-dust*vec3(.29,.36,.41);
            diffuseColor.rgb*=vec3(1.)-rust*vec3(.27,.56,.68);
            diffuseColor.rgb*=1.-.67*nail;
            roughnessFactor=mix(roughnessFactor,.94,dust);
          }
          #ifdef USE_NORMALMAP_TANGENTSPACE
            vec2 pits=texture2D(uLimeGrain,grainUv).xy*2.-1.;
            normal=normalize(normal+tbn*vec3(pits*(loss+.43*lip),0.));
          #endif
        }`);
    };
    m.needsUpdate=true;
  }

  function finish(group,rooms){
    const material=MAT.vellaraWashCoat;
    if(!material||!rooms.size)return;
    const mesh=group.children.find(m=>m.material===material);
    if(!mesh)return;
    const g=mesh.geometry,{position:p,bid}=g.attributes;
    if(!bid||g.attributes.limeWear)return;
    const profiles=wallProfiles(rooms),mask=new Uint8Array(p.count*4);
    const prints=[],rect=new Float32Array(p.count*4);
    for(const room of rooms.values())for(const wall of room.parts)
      if(ghosts.has(wall))prints[wall.i+1]=ghosts.get(wall);
    for(let i=0;i<p.count;i++){
      const owner=bid.getX(i),levels=profiles[owner],marking=prints[owner];
      if(marking){
        const {f,u,y,w,h}=marking;
        rect[i*4]=(p.getX(i)-f.cx)*f.tx+(p.getZ(i)-f.cz)*f.tz-u;
        rect[i*4+1]=p.getY(i)-y;
        rect[i*4+2]=w*.5;
        rect[i*4+3]=h*.5;
      }
      if(levels)mark(mask,i*4,levels,p.getX(i),p.getY(i),p.getZ(i));
    }
    g.setAttribute("limeWear",new THREE.BufferAttribute(mask,4,true));
    g.setAttribute("pictureArea",new THREE.BufferAttribute(rect,4));
    coat(material);
  }

  return {finish,pictureMark};
})();
