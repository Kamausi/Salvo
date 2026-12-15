// Share Pier 07's exact source pixels and mipmapped material arrays. Bind
// only to Old Town batches. Shared materials also visit other maps.
const vellaraSurfaces=(()=>{
  const assignments={
    // layer, repeats per metre, amount of the fine layer
    valeStone:[1,1.22,.67],vellaraStone:[1,1.51,.53],
    valeLime:[0,1.16,.66],vellaraDistemper:[0,1.16,.37],vellaraWashCoat:[1,1.23,.76],rivieraPlaster:[0,1.18,.51],
    valeTimber:[5,1.45,.72],wood:[5,1.43,.48],vellaraBoards:[5,1.4,.49],
    rivieraCobble:[1,1.63,.54],rivieraFlag:[1,1.58,.59],
    vellaraPavers:[9,1,1]
  };
  const tracked=new Set();
  let layers,loading,enabled=false,error;
  function refresh(){
    for(const m of tracked)m.needsUpdate=true;
  }
  function load(){
    if(loading)return;
    const image=data=>new Promise((resolve,reject)=>{
      const i=new Image();
      i.onload=()=>resolve(i);
      i.onerror=()=>reject(Error('Failed to decode the Pier 07 material sheet'));
      i.src='data:image/webp;base64,'+data;
    });
    loading=Promise.all([
      image('@@SALVO_ASSET:assets/pier/harbor.webp@@'),
      image('@@SALVO_ASSET:assets/pier/paving.webp@@')
    ]).then(([sheet,stones])=>{
      layers=pierSurfaceLayers(THREE,sheet,stones);
      for(const [key,{value}] of Object.entries(layers)){
        value.name='Pier 07 '+key;
        SHARED_TEX.add(value);
      }
      if(enabled)refresh();
    }).catch(e=>{error=e;console.error(e);});
  }
  function ready(){
    if(!enabled)return true;
    if(error)throw error;
    return !!layers;
  }
  // Diffuse equivalent for the C++ bake. Use the same transfer curve and
  // factor as the floor shader, before room tint and contact shadows.
  const stoneGain=[1.69,1.61,1.47];
  function pavingMean(){
    const rgb=[0,0,0],tex=layers.pictures.value.image;
    const n=tex.width*tex.height;
    for(let i=n*4*9;i<n*4*10;i+=4)
      for(let c=0;c<3;c++)rgb[c]+=Math.pow(tex.data[i+c]/255,2.18);
    return rgb.map((sum,c)=>stoneGain[c]*sum/n);
  }
  function install(m,name,layer,rate,strength){
    if(tracked.has(m))return;
    const prior=m.onBeforeCompile,key=m.customProgramCacheKey;
    const floor=name==='vellaraPavers',boards=name==='vellaraBoards';
    const tag='|pier07-'+name;
    m.customProgramCacheKey=()=>key.call(m)+(enabled&&layers?tag:'');
    m.onBeforeCompile=function(sh,r){
      prior.call(this,sh,r);
      if(!layers)return;
      // r187 can reuse the layered program with the uniform table from
      // a different district. Only the Old Town shader samples these.
      sh.uniforms.uPierPictures=layers.pictures;
      sh.uniforms.uPierProfiles=layers.profiles;
      if(!enabled)return;
      // Work in metres so a large wall keeps the same grain as its trim.
      // Retain the original map, weather masks and broad normal underneath.
      const base='#include <normal_fragment_begin>';
      sh.fragmentShader='uniform highp sampler2DArray uPierPictures,uPierProfiles;\n'+
        sh.fragmentShader.replace(base,base+`
          vec3 pierP=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
          vec3 pierN=normal*mat3(viewMatrix);
          bool pierFlat=abs(pierN.y)>.68;
          vec3 pierT=pierFlat?${boards?'vec3(0,0,1)':'vec3(1,0,0)'}:
            (abs(pierN.x)>.7?vec3(0,0,-1):vec3(1,0,0));
          vec3 pierB=pierFlat?${boards?'vec3(1,0,0)':'vec3(0,0,-1)'}:vec3(0,1,0);
          vec2 pierUV=vec2(dot(pierP,pierT),dot(pierP,pierB))*${rate.toFixed(3)};
          vec3 pierCoord=vec3(pierUV,${layer.toFixed(1)});
          vec4 pierField=texture(uPierProfiles,pierCoord);
          vec3 pierTex=texture(uPierPictures,pierCoord).rgb;
          vec2 pierSlope=(pierField.xy-.502)*2.;
          ${floor?`
            diffuseColor.rgb*=pow(pierTex,vec3(2.18))*vec3(${stoneGain});
            roughnessFactor=pierField.z;
          `:`
            // Local high-pass keeps the previous pigment and GI under the grain.
            // A positive LOD bias alone can clamp both samples to mip 0
            // at arm's length. Keep at least an eight-texel average for
            // the mineral finish and follow the footprint beyond it.
            ${['valeLime','valeStone','vellaraWashCoat','vellaraStone'].includes(name)?`
              vec2 span=fwidth(pierUV)*vec2(textureSize(uPierPictures,0).xy);
              float lowMip=3.+log2(max(1.,max(span.x,span.y)));
              vec3 low=textureLod(uPierPictures,pierCoord,lowMip).rgb;
            `:`vec3 low=texture(uPierPictures,pierCoord,3.).rgb;`}
            float intensity=${strength.toFixed(3)}*(1.-smoothstep(5.,16.,length(vViewPosition)));
            vec3 tint=clamp((pierTex-low)/max(low,vec3(.23)),vec3(-.55),vec3(.5));
            diffuseColor.rgb*=1.+intensity*tint;
            roughnessFactor=mix(roughnessFactor,pierField.z,.46*intensity);
            pierSlope*=intensity;
          `}
        `).replace('#include <clearcoat_normal_fragment_begin>',`
          // Standard restores normal from its tangent frame in normal_fragment_maps.
          // Apply the fine slopes after that step and before lighting. Smooth
          // out the small-scale relief in the reflective film on flooded stone.
          vec3 chisel=pierT*pierSlope.x+pierB*pierSlope.y;
          float tooth=smoothstep(.12,.4,roughnessFactor);
          normal=normalize(normal+mat3(viewMatrix)*chisel*(.64*tooth));
          #include <clearcoat_normal_fragment_begin>
        `);
      if(name==='valeLime') sh.fragmentShader='#define VELLARA_LIME\n'+sh.fragmentShader;
      if(floor)sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','');
    };
    tracked.add(m);
    m.needsUpdate=true;
  }
  // A side-grain cut for the stalls and furniture. Stay in the eight plank
  // strips of the existing UV layout, with a separate seed from placement.
  function walnut(g,w,h){
    const r=rng32(40271),image=g.createImageData(w,h),d=image.data;
    for(let j=0;j<h;j+=64){
      const knot=r()*w,bank=r()*36+14,light=(r()-.5)*36,phase=r()*6.28;
      for(let x=0;x<w;x++){
        const t=x*2*Math.PI/w;
        const delta=Math.abs(x-knot),u=Math.min(delta,w-delta);
        const bend=Math.sin(2*t+phase)*2.8+Math.cos(5*t)*.67;
        for(let y=0;y<64;y++){
          const i=4*((j+y)*w+x),v=(y-bank)*1.75,a=Math.hypot(u,v);
          const line=y+bend+Math.exp(-a/22)*v;
          const groove=Math.sin(line*1.24+.48*Math.sin(5.62*line));
          let value=light+(r()-.5)*14+7*groove-21*Math.pow(Math.max(groove,0),14);
          value+=Math.exp(-a/11)*(29*Math.cos(a*1.51)-38);
          if(r()<.025)value-=30;
          if(y===3)value+=21;
          if(y<3)value-=y===1?79:48;
          d[i]=150+value;d[i+1]=108+.89*value;d[i+2]=70+.61*value;d[i+3]=255;
        }
      }
    }
    g.putImageData(image,0,0);
  }
  function sprig(g,w,h){
    const r=rng32(9177);
    for(let i=0;i<150;i++){
      const angle=r()*6.283,d=r()**.65*.383*w;
      const len=(28+26*r()),span=len*(.36+.14*r()),v=165+77*r();
      g.save();
      g.translate(w*.5+d*Math.cos(angle),h*.5+d*Math.sin(angle));
      g.rotate(angle+(r()-.5)*1.4);
      for(const sign of [-1,1]){
        const tone=sign===-1?v:v*.83;
        g.fillStyle=rgba(.93*tone,tone,.84*tone);
        g.beginPath();g.moveTo(-len*.5,0);
        g.bezierCurveTo(-len*.24,sign*span*.81,len*.18,sign*span*.55,len*.5,0);
        g.closePath();g.fill();
        g.strokeStyle=rgba(255,246,170,.33);g.lineWidth=.68;g.beginPath();
        for(let k=-3;k<3;k++){
          g.moveTo(k*len*.1,0);
          g.lineTo((k+1.31)*len*.1,sign*span*(.34-.02*k*k));
        }
        g.stroke();
      }
      g.strokeStyle=rgba(80,78,41,.78);g.lineWidth=1.3;g.beginPath();
      g.moveTo(-len*.56,0);g.lineTo(len*.46,0);g.stroke();g.restore();
    }
  }
  // Half a metre of hand-knotted wool. Sample across the wrap seam when
  // deriving the slopes, just as for the harbour profiles. The two rug
  // designs share these fibres without repeating the centre medallion.
  function pile(m){
    if(!m||m.aoMap)return;
    const n=512,r=rng32(120513),height=new Float32Array(n*n);
    const tension=Float32Array.from({length:n/4},()=>r()*.28);
    for(let row=0;row<n;row+=4){
      const beat=r()*.15;
      for(let col=0;col<n;col+=4){
        const tuft=.56+beat+tension[col/4]+.2*r();
        const lean=r()-.5,slip=r()-.5;
        for(let j=0;j<4;j++)for(let i=0;i<4;i++){
          const u=i-1.5+lean,v=j-1.5+slip;
          height[(row+j)*n+col+i]=tuft*(1-.112*u*u-.079*v*v)+.24*(r()-.5);
        }
      }
    }
    const field=new Uint8ClampedArray(n*n*4);
    for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++){
      const h=height[y*n+x];
      field[k++]=184+67*h; // occlusion in the valleys
      field[k++]=247-23*h+13*r();
      field[k++]=128+93*(height[y*n+((x-1)&511)]-height[y*n+((x+1)&511)]);
      field[k++]=128+93*(height[((y-1)&511)*n+x]-height[((y+1)&511)*n+x]);
    }
    const map=new THREE.DataTexture(new Uint8Array(field.buffer),n,n);
    map.name='Vellara wool pile';
    map.channel=2;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.magFilter=THREE.LinearFilter;
    map.generateMipmaps=true;
    map.anisotropy=2;
    map.needsUpdate=true;
    SHARED_TEX.add(map);
    m.aoMap=m.normalMap=map;
    m.aoMapIntensity=.58;
    const prior=m.onBeforeCompile,key=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>key.call(m)+'|vellara-wool';
    m.onBeforeCompile=function(sh,r){
      prior.call(this,sh,r);
      // The normal map uses the same UV2 tangent frame as the AO map.
      // Limit directional highlights as individual knots leave view.
      sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
        vec4 wool=texture2D(normalMap,vNormalMapUv);
        float nap=1.-smoothstep(2.,5.,length(vViewPosition));
        normal=normalize(tbn*vec3((wool.ba-vec2(128./255.))*1.22*nap,1.));
        roughnessFactor*=mix(1.,wool.g,nap);
        diffuseColor.rgb*=1.+(wool.r-.89)*nap;
      `);
    };
    m.needsUpdate=true;
  }
  let previous,local;
  function swapTiles(){
    if(!local){
      const {map,normalMap,roughnessMap}=MAT.wood;
      previous={wood:{map,normalMap,roughnessMap},leaf:MAT.foliage.map,
        stone:{map:MAT.valeStone.map,normalMap:MAT.valeStone.normalMap}};
      const cut=canvasTex(512,512,walnut),relief=reliefMaps(cut,.74);
      const leaf=canvasTex(512,512,sprig);
      leaf.wrapS=leaf.wrapT=THREE.ClampToEdgeWrapping;
      // This wall crosses the camera at arm's length in both towers. Keep
      // its full course pattern and scan normals under the 512 px grain.
      const stone={
        map:loadSurfaceTexture('@@SALVO_ASSET:assets/environment/campane/plaster_stone_wall_02_diff.webp@@'),
        normalMap:loadSurfaceTexture('@@SALVO_ASSET:assets/environment/campane/plaster_stone_wall_02_nor_gl.webp@@',true)
      };
      local={wood:{map:cut,normalMap:relief.n,roughnessMap:relief.r},leaf,stone};
      for(const t of [cut,relief.n,relief.r,leaf])SHARED_TEX.add(t);
    }
    const {wood,leaf,stone}=enabled?local:previous;
    Object.assign(MAT.valeStone,stone);
    if(MAT.vellaraPavers)MAT.vellaraPavers.map=stone.map;
    Object.assign(MAT.wood,wood);
    FOLIAGE_DEPTH.map=MAT.foliage.map=leaf;
  }
  function bind(map){
    if(enabled!==(map===0)){enabled=map===0;swapTiles();refresh();}
    if(!enabled)return;
    load();
    pile(MAT.vellaraWeave);
    for(const [name,args] of Object.entries(assignments))
      if(MAT[name])install(MAT[name],name,...args);
  }
  // Split only the walkable cap, preserving its destruction owner, the
  // underside and riser materials, floor contact lighting and stair heights.
  function floor(){
    if(!MAT.vellaraPavers){
      const m=std({map:MAT.valeStone.map,roughness:.83});
      MAT.vellaraPavers=m;
      SHARED_MATS.add(m);
    }
    if(!BK.vellaraPavers)BK.vellaraPavers=new Batch();
    return 'vellaraPavers';
  }
  async function sharedLayers(){
    load();
    await loading;
    if(error)throw error;
    return layers;
  }
  return {bind,ready,floor,pavingMean,layers:sharedLayers,assignment:name=>assignments[name]};
})();
