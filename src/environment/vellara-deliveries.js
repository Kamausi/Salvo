// Order in deliveries.rgb. Each site has a west and east span. The
// palettes are passed through without changing their baked colour space.
const vellaraDeliveryKinds=["bench","empties","fruit","trough","well","rush"];
function vellaraBottleKey(kind,east){
  const aisle=kind==="fruit"?"Fruit":kind==="well"?"Well":"";
  return "vellaraFlask"+aisle+(east?"East":"West");
}

// [shop, world x, height above floor, world z]. The cube exporter and
// optical shader must agree on the eye, including the floor datum.
const vellaraFlaskCaptures={
  "wine-west":[4,-23.43,.961,27.69],"wine-east":[5,23.51,.95,-27.33],
  "fruit-west":[8,-19.81,.401,12.43],"fruit-east":[9,19.81,.401,-11.77],
  "well-west":[12,-16.82,.44,-25.71],"well-east":[13,16.82,.44,25.71]
};

// A sealed optical surface keeps the shop's labels, corks and wicker
// correctly depth ordered. Approximate the exit ray in a curved bottle
// from the first refraction and sample the room at that direction.
function vellaraFlask(site,room,ground){
  const [id,x,y,z]=vellaraFlaskCaptures[site];
  if(room.id!==id)throw Error("Wrong reflection room for "+site);
  const b=room.box,t=room.thickness;
  const eye=new THREE.Vector3(x,b.y0+y,z);
  const lo=new THREE.Vector3(b.x0+t,ground.floor,b.z0+t);
  const hi=new THREE.Vector3(b.x1-t,ground.top,b.z1-t);
  const m=std({metalness:0,roughness:.106});
  shopFinish(m,1.54,site);
  const inject=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>key.call(m)+"|vellara-bottle-box";
  m.onBeforeCompile=(sh,renderer)=>{
    inject.call(m,sh,renderer);
    sh.uniforms.bottleEye={value:eye};
    sh.uniforms.bottleMin={value:lo};
    sh.uniforms.bottleMax={value:hi};
    // Project only the sharp ray. Diffuse light and broad lobes don't
    // need a position correction. Keep r187's original GGX integration.
    const spec=THREE.ShaderChunk.envmap_physical_pars_fragment;
    const local=spec.replace("envMapRotation * reflectVec",
      "envMapRotation * bottleRoomRay(reflectVec,roughness)");
    if(spec===local)throw Error("Review Vellara environment sampling for this Three.js build");
    sh.vertexShader="varying vec2 bottleUV;\n"+sh.vertexShader
      .replace("#include <uv_vertex>","#include <uv_vertex>\n bottleUV=uv;");
    sh.fragmentShader="varying vec2 bottleUV;\n"+sh.fragmentShader
      .replace("#include <envmap_physical_pars_fragment>",`
        uniform vec3 bottleEye,bottleMin,bottleMax;
        vec3 bottleRoomRay(vec3 ray,float blur){
          vec3 point=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
          vec3 side=step(vec3(0.),ray);
          vec3 edge=mix(bottleMin,bottleMax,side);
          vec3 d=(edge-point)*(2.*side-1.)/max(abs(ray),vec3(1.e-5));
          float hit=max(0.,min(min(d.x,d.y),d.z));
          vec3 local=point-bottleEye+hit*ray;
          return normalize(mix(local,ray*length(local),smoothstep(.28,.75,blur)));
        }
        ${local}`)
      .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        float casting = sin(37.699*bottleUV.x+2.0*sin(bottleUV.y*17.0));
        roughnessFactor += .026*casting+.079*(1.-smoothstep(.02,.28,bottleUV.y));`)
      .replace("#include <opaque_fragment>",`
        #ifdef ENVMAP_TYPE_PMREM
          vec3 eye=normalize(vViewPosition);
          float facing=clamp(dot(normal,eye),0.,1.);
          vec3 inside=refract(-eye,normal,1./1.514);
          vec3 exitDir=normalize(mix(-eye,inside,1.53+.06*casting));
          vec3 worldExit=transformDirectionByInverseViewMatrix(exitDir,viewMatrix);
          float blur=max(.174,material.roughness);
          vec3 exitRay=bottleRoomRay(worldExit,blur);
          vec3 room=textureLod(envMap,envMapRotation*exitRay,roughnessToMip(blur)).rgb;
          // Beer-Lambert attenuation. The neck and rolled heel have
          // additional stock, as do paths grazing both walls.
          float ends=1.-smoothstep(.07,.23,bottleUV.y)+smoothstep(.64,.95,bottleUV.y);
          float lengthRatio=(.33+.09*ends)/max(.36,facing);
          vec3 pass=pow(clamp(diffuseColor.rgb,vec3(.0005),vec3(.98)),vec3(lengthRatio));
          float fresnel=.042+.958*pow(1.-facing,5.);
          outgoingLight=totalSpecular+.22*totalDiffuse+
            room*pass*(1.-fresnel)*(1.-fresnel);
        #endif
        #include <opaque_fragment>`);
  };
  return m;
}
function vellaraParcel(emit,kind,east){
  return kind==="trough"?vellaraTrough(emit,east):vellaraCooper(emit,kind,east);
}

function vellaraOak(){
  if(!MAT.vellaraOak){
    const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/oak.webp@@");
    const normalMap=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/oak-nor.webp@@",true);
    const roughnessMap=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/oak-rough.webp@@",true);
    // Layouts were marked out on a 2.4 m board repeat. Use the finer
    // 1.2 m stock for furniture only and keep all three channels registered.
    for(const t of [map,normalMap,roughnessMap])t.repeat.set(2,2);
    MAT.vellaraOak=std({map,normalMap,roughnessMap,roughness:1,
      normalScale:new THREE.Vector2(.84,.84)},{roomLight:true});
    SHARED_MATS.add(MAT.vellaraOak);
  }
  if(!BK.vellaraOak)BK.vellaraOak=new Batch();
}

let vellaraGoods;
function vellaraDeliveryLight(put,kind,east){
  if(!vellaraGoods)vellaraGoods=new Uint8Array(assetBytes("@@SALVO_ASSET:assets/props/vellara/deliveries.rgb@@"));
  const lengths=new DataView(vellaraGoods.buffer,vellaraGoods.byteOffset,vellaraGoods.byteLength);
  const i=(vellaraDeliveryKinds.indexOf(kind)*2+Number(east))*4;
  const end=lengths.getUint32(i+4,true);
  let at=lengths.getUint32(i,true);
  const feet=vellaraParcel((mat,g,x,y,z,tint,options)=>{
    const d=g.userData,old=d.roomRadiance,light=d.hearthLight;
    const rgb=new Float32Array(g.attributes.position.count*3);
    for(let j=0;j<rgb.length;j++){
      const k=old?.[j]??light?.[Math.floor(j/3)]??1;
      rgb[j]=k*(.28+.72*vellaraGoods[at++]/255);
    }
    d.roomRadiance=rgb;
    put(mat,g,x,y,z,tint,options);
    if(old)d.roomRadiance=old;
    else delete d.roomRadiance;
  },kind,east);
  if(at!==end||end>vellaraGoods.length)throw Error("Rebake delivery lighting for "+kind);
  return feet;
}

// Wall stock and loose deliveries in the same shop see the same windows.
// The probe maker keeps stocking the shelves, with only diffuse glass
// there to avoid feeding a previous panorama back into the new one.
function vellaraMerchant(room,layout){
  const site=Object.keys(vellaraFlaskCaptures).find(k=>vellaraFlaskCaptures[k][0]===room.id);
  if(!site)return null;
  const [trade,side]=site.split("-");
  const capture=globalThis.SALVO_HIDE_DELIVERIES;
  const glass=capture?"vellaraProbeStock":vellaraBottleKey(trade,side==="east");
  if(!MAT[glass]){
    MAT[glass]=capture?std({roughness:.63}):vellaraFlask(site,room,layout[0]);
    SHARED_MATS.add(MAT[glass]);
  }
  if(!BK[glass])BK[glass]=new Batch();
  if(!MAT.vellaraEtichette){
    const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/labels.webp@@");
    map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
    MAT.vellaraEtichette=std({map,roughness:.84},{roomLight:true});
    SHARED_MATS.add(MAT.vellaraEtichette);
  }
  if(!BK.vellaraEtichette)BK.vellaraEtichette=new Batch();
  const stock={trade,glass,room};
  if(trade==="wine"){
    // The rail faces a dim room and the jars contain opaque preserves.
    // Keep both out of the outdoor sky batch and the glass exit-ray path.
    function fitting(name,gain,roughness,metalness){
      const key="vellara"+name+(side==="east"?"East":"West");
      if(!MAT[key]){
        const m=MAT[key]=std({roughness,metalness});
        if(!capture)shopFinish(m,gain,site);
        SHARED_MATS.add(m);
      }
      if(!BK[key])BK[key]=new Batch();
      return key;
    }
    stock.copper=fitting("CellarRail",1.23,.32,.69);
    stock.glaze=fitting("Preserves",1.19,.17,.012);
  }
  return stock;
}

function vellaraDeliveries(room,layout,items){
  if(globalThis.SALVO_HIDE_DELIVERIES)return;
  const plots=vellaraDeliveryPlots(room,layout,items);
  if(!plots.length)return;
  vellaraOak();
  freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
  for(const {kind,f,base,riser,east} of plots){
    if(kind==="trough")vellaraCrust();
    else if(kind==="fruit"||kind==="rush"||kind==="bench"){
      if(kind!=="bench")MarketProduce.tray([],"pear");
      freightMaterial("vellaraGazette",1024,1024,vellaraGazette,.065,0,.88,{roomLight:true});
    }
    // Nothing is parented to the suspended floor or to the flight.
    // The floor already tracks the step ID for its contact pass.
    const run=BK.entryTiles?.vellaraRanges?.find(r=>r.feet.some(p=>p.i===riser.i));
    FerroOwners.grounded(()=>{
      const feet=vellaraDeliveryLight((mat,g,x,y,z,c,o)=>
        fput(mat==="vellaraBoards"?"vellaraOak":mat,g,f,x,base+y,z,c,
          mat.startsWith("vellara")||mat==="counterSkin"||mat==="counterLeaf"?
            {...o,lightRoom:room,lightItems:items}:o),kind,east);
      if(run)for(const toe of feet){
        const {x,z,w,d}=toe;
        const [cx,cz]=fpoint(f,x,z),dx=(f.nx?d:w)/2,dz=(f.nx?w:d)/2;
        const mark={x0:cx-dx,x1:cx+dx,z0:cz-dz,z1:cz+dz,i:-1};
        // Keep the four individual boxes for broad floor bounce. One
        // symmetric profile resolves all four flat soles on the tiles.
        if(kind==="trough"&&toe===feet[0])
          mark.trestle={f,along:Math.abs(x),across:Math.abs(z),w,d};
        run.feet.push(mark);
      }
    });
  }
}
