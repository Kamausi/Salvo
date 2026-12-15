// Vellara's shop doors fold back above the original plinth. Distances in
// metres from the wall. UV is along the grain, uv2 is across the whole leaf
// so rain streaks and contact grime cross the joints without changing scale.
const vellaraShutters=(()=>{
  function timber(){
    const key="vellaraShutter";
    if(!MAT[key]){
      const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/shutter.webp@@");
      const normalMap=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/shutter-profile.webp@@",true);
      const m=std({map,normalMap,normalScale:new THREE.Vector2(.75,.75),roughness:1},{roomLight:true});
      const base=m.onBeforeCompile,cache=m.customProgramCacheKey;
      m.customProgramCacheKey=()=>cache.call(m)+'|vellara-joinery';
      m.onBeforeCompile=function(sh,renderer){
        base.call(this,sh,renderer);
        sh.vertexShader=`
          #ifndef USE_UV2
          attribute vec2 uv2;
          #endif
          varying vec2 vJoinery;`+'\n'+sh.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vJoinery=uv2;`);
        sh.fragmentShader='varying vec2 vJoinery;\n'+sh.fragmentShader
          .replace('#include <map_fragment>',`
            vec3 timber=texture2D(map,vMapUv).rgb;
            float grain=clamp(dot(timber,vec3(.7,2.2,.4)),.11,2.4);
            vec3 stain=texture2D(map,vMapUv*vec2(.39,.235)+.29).rgb;
            float blotch=clamp(4.*stain.g-1.22,-.51,.65);
            // The red and yellow slivers in the paint photograph expose oak.
            float flakes=smoothstep(.050,.118,timber.r-timber.g)*clamp(.62+1.6*blotch,.14,1.);
            float y=vJoinery.y;
            float x=vJoinery.x;
            float knock=length(vec2(x,y-1.107));
            float salt=1.-smoothstep(.037,.232,y+.084*(grain-1.));
            float touch=1.-smoothstep(.039,.109,knock+.033*(grain-1.));
            // Paint survives under the mouldings and breaks at the
            // arrises. The lower rail has absorbed splash from the road.
            float lip=min(min(abs(y-.237),abs(y-.755)),min(abs(y-.866),abs(y-2.228)));
            float edge=min(lip,abs(abs(x)-.04));
            float loss=max(salt,.68*touch)+.78*(1.-smoothstep(.003,.025,edge));
            float bare=max(flakes,smoothstep(.52,1.25,loss+.52*blotch+.72*(grain-1.)));
            vec3 oil=vec3(.29,.34,.32)*(1.+.48*blotch);
            vec3 oak=vec3(1.46,1.06,.78);
            diffuseColor.rgb*=mix(oil,oak,bare)*grain;
            diffuseColor.rgb*=1.-.38*(1.-smoothstep(.002,.014,edge));
            // Fixed hardware occlusion in leaf metres, independent of the
            // moving light. The plate is flush, the tilted loop stands
            // farther out at the pivot, closer to the wood at the foot.
            vec2 loopP=vec2(x,y-1.0715);
            float plate=length(vec2(x,(y-1.107)*.82));
            float catchD=length(vec2(x,y-1.035));
            float gap=clamp(.0245+.21*loopP.y,.017,.032);
            float band=abs(length(loopP)-.036);
            float occlusion=.67*(1.-smoothstep(.026,.046,plate))
              +.72*(1.-smoothstep(.012,.023,catchD))
              +(.009/gap)*(1.-smoothstep(.002,gap*1.19,band));
            diffuseColor.rgb*=1.-min(.82,occlusion);
            // A sill band and two narrow oxide trails from the keeper pins.
            float overhang=(y>.866 ? 2.228 : (y>.237 ? .755 : .237))-y;
            diffuseColor.rgb*=1.-.53*(1.-smoothstep(.002,.043,overhang))*step(0.,overhang)*smoothstep(.04,.059,abs(x));
            float runoff=abs(abs(x+.002*(grain-1.))-.021);
            float drip=(1.-smoothstep(.001,.009,runoff))*
              smoothstep(.835,.993,y+.07*(grain-1.))*(1.-smoothstep(1.096,1.129,y));
            float recess=1.-smoothstep(.027,.063,knock);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.71,.45,.32),drip*.62);
            diffuseColor.rgb*=1.-.44*recess-.45*(1.-smoothstep(.031,.093,y));
          `)
          .replace('#include <normal_fragment_maps>',`
            #ifdef USE_NORMALMAP_TANGENTSPACE
              vec3 detail=texture2D(normalMap,vNormalMapUv).rgb;
              vec2 slope=(detail.xy*255.-128.)/127.;
              normal=normalize(normal+tbn*vec3(slope*normalScale,0.));
              roughnessFactor*=detail.z*(1.-.23*touch);
            #else
              #include <normal_fragment_maps>
            #endif
          `);
      };
      MAT[key]=m;
      SHARED_MATS.add(m);
    }
    if(!BK[key]) BK[key]=new Batch();
    return key;
  }

  // Sweep a rectangular mitre from the outside to the centre. Each change
  // of plane has its own normal. The front of a rail gets continuous grain
  // across the full length, including the worn return on its lower lip.
  function profile(w,h,sections,axis,du,dv,distance,centreY){
    const p=[],uv=[],leaf=[],faces=[],bake=[];
    const g=new THREE.BufferGeometry();
    function corner(c,i){
      const [inset,z,shade]=sections[i];
      const x=(c===0||c===3?-1:1)*(w*.5-inset);
      const y=(c<2?-1:1)*(h*.5-inset);
      p.push(x,y,z);
      bake.push(shade);
      leaf.push(x+distance,y+centreY);
    }
    for(let k=0;k<sections.length-1;k++){
      for(let a=0;a<4;a++){
        const b=(a+1)%4,j=p.length/3;
        corner(a,k); corner(b,k); corner(b,k+1); corner(a,k+1);
        const horizontal=axis==='mitre'?a%2===0:axis==='rail';
        const side=sections[k][0]===sections[k+1][0];
        for(let i=j;i<j+4;i++){
          const [x,y,z]=p.slice(i*3,i*3+3);
          const s=side&&a%2===1?z:x,t=side&&a%2===0?z:y;
          uv.push(du+(horizontal?-t:s)/.85,dv+(horizontal?s:t)/.85);
        }
        faces.push(j,j+1,j+2,j,j+2,j+3);
      }
    }
    if(axis!=='mitre'){
      const j=p.length/3;
      for(let i=0;i<4;i++){
        corner(i,sections.length-1);
        const x=p[p.length-3],y=p[p.length-2];
        uv.push(du+(axis==='rail'?-y:x)/.85,dv+(axis==='rail'?x:y)/.85);
      }
      faces.push(j,j+1,j+2,j,j+2,j+3);
    }
    g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setAttribute("uv2",new THREE.Float32BufferAttribute(leaf,2));
    g.userData.hearthLight=bake;
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  }

  // A hanging brass ring, seated in a transverse keeper. Incised bands
  // show at hand distance. The bottom of the ring rests on a strike stud.
  function hardware(f,u,side,width,h,pull,wear){
    const key=vellaraAlloySurface("vellaraDoorBrass");
    const alloy=MAT[key];
    alloy.normalScale.set(.32,.32);
    alloy.metalness=.76;
    alloy.envMapIntensity=.81;
    const iron="#58483a",dark="#60472c",gold=mixHex("#d49d58","#ae8151",wear);
    function place(g,x,y,z,c,o){fput(key,g,f,u+x,y,z,c,o);}
    function strap(x,y,z,w,l,d,c,angle=0){
      fbox(key,f,u+x,y,z,w,l,d,c,{tu:.12,rz:angle});
    }
    function stud(x,y,z,r,c,slit=false){
      place(new THREE.CylinderGeometry(r*.79,r,r*.55,8),x,y,z,c,{rx:Math.PI*.5});
      if(slit)strap(x,y,z+r*.28,r*1.3,.0013,.0003,"#36251a",y*37+x*9);
    }
    for(const y of [.36,h-.37]){
      const x=side*(.041-width*.5);
      strap(x+side*.088,y,.187,.177,.041,.011,iron);
      const pin=new THREE.CylinderGeometry(.013,.013,.145,10);
      place(pin,x,y,.194,"#352e24");
      for(const sign of [-1,1]){
        place(new THREE.CylinderGeometry(.016,.016,.04,10),x,y+.042*sign,.194,iron);
        place(new THREE.CylinderGeometry(.017,.017,.005,10),x,y+.064*sign,.194,"#937457");
      }
      for(const dx of [.048,.146])stud(x+side*dx,y,.1944,.008,"#a38a63");
    }

    const plate=new THREE.Shape();
    for(let i=0;i<=32;i++){
      const a=i*Math.PI/16;
      const radius=1+.13*Math.cos(4*a)-.038*Math.cos(8*a);
      const x=.032*radius*Math.cos(a),y=.039*radius*Math.sin(a);
      if(i)plate.lineTo(x,y);else plate.moveTo(x,y);
    }
    const g=new THREE.ExtrudeGeometry(plate,{depth:.003,bevelThickness:.0014,
      bevelSize:.0013,bevelSegments:1,curveSegments:4});
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*8,uv.getY(i)*8);
    place(g,pull,1.107,.184,dark);
    for(const [x,y] of [[0,.032],[0,-.032],[-.024,0],[.024,0]])
      stud(pull+x,1.107+y,.1894,.0048,"#c39d64",true);
    place(new THREE.CylinderGeometry(.010,.014,.024,12),pull,1.107,.2,gold,{rx:Math.PI*.5});
    place(new THREE.CylinderGeometry(.011,.011,.021,12),pull,1.107,.215,gold,{rz:Math.PI*.5});
    stud(pull,1.035,.1865,.014,dark);
    stud(pull,1.035,.1925,.009,gold);
    const ring=new THREE.TorusGeometry(.036,.0061,9,44);
    const p=ring.attributes.position,light=ring.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getY(i),p.getX(i)),b=ring.attributes.uv.getY(i)*Math.PI*2;
      const r=.0061+.00045*Math.sin(a*18-b*3);
      const q=.036+r*Math.cos(b);
      p.setXYZ(i,q*Math.cos(a),q*Math.sin(a),r*Math.sin(b));
      light.push(1.18-.35*Math.sin(a)+.09*Math.sin(a*18-b*3));
    }
    ring.computeVertexNormals();
    place(ring,pull,1.0715,.2075,gold,{rx:.21});
  }

  function leaf(f,side,jamb,width,h,paint,age){
    const key=timber(),u=jamb+side*(width*.5+.025),pull=side*(width*.5-.049);
    const wash=mixHex(paint,"#b7a78a",.23+.15*age);
    const rubbed=mixHex(wash,"#d5b48e",.24);
    let serial=0;
    function part(x,y,w,height,sections,axis,c){
      const du=hash3(f.cx,u+x,f.cz,++serial),dv=hash3(f.cx,u,f.cz,y);
      const g=profile(w,height,sections,axis,du,dv,x-pull,y);
      fput(key,g,f,u+x,y,0,c);
    }
    // A dark rebate inside each gap, with no holes through the assembly.
    fbox("valeTimber",f,u,h*.5,.14,width,h-.062,.053,mixHex(wash,"#211910",.68));
    const stile=[[0,.166,.51],[0,.18,.7],[.003,.183,1.43],[.007,.183,1]];
    for(const sign of [-1,1])part(sign*(width*.5-.044),h*.5,.088,h-.072,stile,"stile",wash);
    for(const [bottom,top] of [[.037,.237],[.755,.866],[h-.152,h-.037]]){
      part(0,(bottom+top)/2,width-.178,top-bottom,stile,"rail",bottom<.1?rubbed:wash);
    }
    const bead=[[0,.166,.34],[0,.18,.53],[.003,.187,1.4],[.006,.187,1.1],
      [.009,.184,.85],[.011,.177,.57],[.016,.181,1.23],[.020,.173,.94],[.022,.166,.46]];
    const field=[[0,.166,.44],[0,.171,.57],[.002,.173,.72],[.025,.173,1]];
    for(const [lo,hi] of [[.238,.754],[.867,h-.153]]){
      const y=(lo+hi)/2,w=width-.178;
      part(0,y,w,hi-lo,bead,"mitre",rubbed);
      const span=(w-.04)*.5;
      for(const sign of [-1,1]){
        const tint=mixHex(wash,sign*side<0?"#443827":"#8b7f70",.11);
        part(sign*span*.5,y,span-.0019,hi-lo-.04,field,"stile",tint);
      }
    }
    hardware(f,u,side,width,h,pull,age);
  }
  return {leaf};
})();
