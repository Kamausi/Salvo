// Four surveyed service alleys. The outlet, drop arc and splash normal all
// use the same local coordinate system, including the yaw of the host wall.
const vellaraRills=(()=>{
  // Room, wall normal, gutter U, plant U / stand-off / scale, specimen.
  const sites=[
    [4,1,0,4.8,4.46,.227,.39,"tussock"],
    [5,0,1,-3.3,-3.075,.305,.32,"tussock"],
    [14,-1,0,-3.8,-3.46,.265,.49,"fern"],
    [13,0,-1,4.3,4.005,.254,.43,"fern"]
  ];
  const impact={value:new Float32Array(4*sites.length)};
  const live={value:new Float32Array(sites.length)};
  const supports=new Int32Array(sites.length);
  let response;
  // The same signed slope table drives surface normals and the reflected
  // image. X is distance from impact, Y wraps after a second. It is a
  // simulation lookup, independent of the ground material's UV layout.
  function waves(){
    if(response)return response;
    const bytes=new Uint8Array(assetBytes("@@SALVO_ASSET:assets/props/vellara/ripples.r8@@"));
    if(bytes.length!==128*96)throw Error("Invalid outlet wave response");
    const t=new THREE.DataTexture(bytes,128,96,THREE.RedFormat);
    t.name="Vellara / impact slope";
    t.minFilter=t.magFilter=THREE.LinearFilter;
    t.wrapT=THREE.RepeatWrapping;
    t.needsUpdate=true;
    return response={value:t};
  }
  function begin(){
    supports.fill(-1);
    impact.value.fill(0);
    live.value.fill(0);
  }
  function changed(removed){
    for(let i=0;i<sites.length;i++){
      const id=supports[i];
      // A disappeared wall leaves a stain but stops the running water.
      live.value[i]=id>=0&&(!id||!removed.has(id-1))?1:0;
    }
  }
  function prepare(){
    if(!MAT.vellaraTrickle){
      const m=MAT.vellaraTrickle=new THREE.MeshStandardMaterial({
        vertexColors:true,transparent:true,roughness:.095,metalness:.15,
        depthWrite:false,opacity:.66
      });
      m.customProgramCacheKey=()=>"vellara-outlet";
      m.onBeforeCompile=shader=>{
        shader.uniforms.uTrickleTime=GRASS_T;
        shader.uniforms.uTrickleWind=RAIN.wind;
        shader.vertexShader="uniform float uTrickleTime; uniform vec2 uTrickleWind; varying float glint;\n"+
          shader.vertexShader.replace("#include <begin_vertex>",`
          #include <begin_vertex>
          if(uv.y<1.5){
            // Three TubeGeometry uses U along the bend and V around it.
            float flow=uv.x*21.-uTrickleTime*28.;
            glint=sin(flow+sin(flow*.617)+uv.y*6.283185);
            transformed+=normal*(.0017*glint+.0009*sin(2.36*flow));
            transformed.xz+=.003*sin(.5*flow)*sin(3.141593*uv.x)*uTrickleWind;
          }else{
            float duration=.095+.102*fract(uv.x*13.);
            float age=fract(uTrickleTime/duration+uv.x)*duration;
            vec2 ray=vec2(cos(uv.y),sin(uv.y));
            float speed=.14+.38*fract(23.*uv.x);
            transformed.xz+=age*(speed*ray+age*.46*uTrickleWind);
            transformed.y+=4.905*age*(duration-age);
            glint=.41+.59*cos(37.*age);
          }
          `);
        shader.fragmentShader="varying float glint;\n"+shader.fragmentShader.replace(
          "#include <color_fragment>",`
          #include <color_fragment>
          diffuseColor.rgb*=.82+.32*glint;
          diffuseColor.a*=.7+.3*glint;
          `);
      };
      SHARED_MATS.add(m);
    }
    if(!BK.vellaraTrickle)BK.vellaraTrickle=new Batch();
  }
  function place(room,f,u,support,mouth){
    const i=sites.findIndex(([id,nx,nz,pipe])=>
      id===room&&nx===f.nx&&nz===f.nz&&Math.abs(u-pipe)<.001);
    if(i<0||Batch.omit)return;
    const [,,,,plant,stand,size,species]=sites[i];
    const [px,pz]=fpoint(f,plant,stand);
    FerroOwners.grounded(()=>vellaraFronds(species,px,0,pz,f.yaw+i*1.17,size,room));
    prepare();
    // Project a stream from the low edge of the rolled lip under gravity.
    // Keep its foot just inside the paving to avoid a bright floating end.
    const vz=.49+.07*i,fall=.29;
    const duration=y=>(Math.sqrt(fall*fall+19.62*y)-fall)/9.81;
    const curve=new THREE.Curve();
    curve.getPoint=(t,out=new THREE.Vector3())=>{
      const dt=t*duration(mouth.height+.004);
      return out.set(0,mouth.height-dt*(fall+4.905*dt),mouth.out+dt*vz);
    };
    const arc=new THREE.TubeGeometry(curve,12,.0064+.00072*i,7,false);
    fput("vellaraTrickle",arc,f,u,0,0,"#bdd3cf",{ao:false});
    const land=mouth.out+vz*duration(mouth.height);
    const [x,z]=fpoint(f,u,land);
    // Droplets share the stream's batch and destruction owner. Encode
    // launch phase and azimuth once. No frame allocation or extra draw.
    const drop=new THREE.IcosahedronGeometry(1,0),uv=drop.attributes.uv;
    for(let j=0;j<14;j++){
      const phase=((j*37+i*11)%103+.5)/103;
      const r=.0014+.0017*phase;
      for(let k=0;k<uv.count;k++)uv.setXY(k,phase,2.+2.39996*j+i*1.57);
      fput("vellaraTrickle",drop,f,u,.001,land,"#edf7fa",{ao:false,sx:r,sy:1.3*r,sz:r});
    }
    impact.value.set([x,z,f.nx,f.nz],4*i);
    supports[i]=support||0;
    live.value[i]=1;
  }
  return {begin,place,changed,impact,live,waves};
})();
