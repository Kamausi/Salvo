// The backdrop and playfield share a single material cache. Decode each
// image only on the first visit to a region that actually needs it.
const RIVIERA_DATA = {
  "clay_roof_tiles_02_diff": "@@SALVO_ASSET:assets/environment/riviera/clay_roof_tiles_02_diff.webp@@",
  "clay_roof_tiles_02_nor_gl": "@@SALVO_ASSET:assets/environment/riviera/clay_roof_tiles_02_nor_gl.webp@@",
  "worn_cracked_plaster_diff": "@@SALVO_ASSET:assets/environment/riviera/worn_cracked_plaster_diff.webp@@",
  "worn_cracked_plaster_nor_gl": "@@SALVO_ASSET:assets/environment/riviera/worn_cracked_plaster_nor_gl.webp@@",
  "cobblestone_square_diff": "@@SALVO_ASSET:assets/environment/riviera/cobblestone_square_diff.webp@@",
  "cobblestone_square_nor_gl": "@@SALVO_ASSET:assets/environment/riviera/cobblestone_square_nor_gl.webp@@",
  "monastery_stone_floor_diff": "@@SALVO_ASSET:assets/environment/fontana/monastery_stone_floor_diff.webp@@",
  "monastery_stone_floor_nor_gl": "@@SALVO_ASSET:assets/environment/fontana/monastery_stone_floor_nor_gl.webp@@",
  "grass_ground_diff": "@@SALVO_ASSET:assets/environment/riviera/grass_ground_diff.webp@@",
  "grass_ground_nor_gl": "@@SALVO_ASSET:assets/environment/riviera/grass_ground_nor_gl.webp@@",
  "dirt_floor_diff": "@@SALVO_ASSET:assets/environment/riviera/dirt_floor_diff.webp@@",
  "dirt_floor_nor_gl": "@@SALVO_ASSET:assets/environment/riviera/dirt_floor_nor_gl.webp@@",
  "farm_furrows_diff": "@@SALVO_ASSET:assets/environment/riviera/farm_furrows_diff.webp@@",
  "farm_furrows_nor_gl": "@@SALVO_ASSET:assets/environment/riviera/farm_furrows_nor_gl.webp@@"
};
const surfaceTextures = [new Map(), new Map()];
function environmentTexturesReady(){
  return (typeof pierView==="undefined" || !pierView || pierView.ready()) && (typeof vellaraSurfaces==="undefined"||vellaraSurfaces.ready()) && surfaceTextures.every(cache=>Array.from(cache.values()).every(({image})=>
    image.complete && image.naturalWidth>0 && image.naturalHeight>0));
}
function loadSurfaceTexture(encoded,normal=false){
  const cache=surfaceTextures[normal?1:0];
  if(cache.has(encoded))return cache.get(encoded);
  const tex=canvasTex(2,2,g=>{
    g.fillStyle=normal?"#8080ff":"#846f5d";
    g.fillRect(0,0,2,2);
  },!normal);
  const img=new Image();
  img.onload=()=>{tex.image=img;tex.needsUpdate=true;vellaraPages.decoded(tex);};
  img.onerror=()=>console.error("Environment texture decode failed");
  img.src="data:image/webp;base64,"+encoded;
  cache.set(encoded,tex);
  SHARED_TEX.add(tex);
  return tex;
}
function rivieraSurfaces(){
  function load(name,normal){
    return loadSurfaceTexture(RIVIERA_DATA[name+(normal?"_nor_gl":"_diff")],normal);
  }
  function surface(id,name,gain,bump,offset=0){
    if(!MAT[id]){
      const m=std({map:load(name,false),normalMap:load(name,true),normalScale:new THREE.Vector2(bump,bump),
        side:id==="rivieraRoof"?THREE.DoubleSide:THREE.FrontSide,roughness:.92,
        polygonOffset:!!offset,polygonOffsetFactor:offset,polygonOffsetUnits:offset});
      m.color.setRGB(...gain);MAT[id]=m;SHARED_MATS.add(m);
    }
    if(!BK[id])BK[id]=new Batch();
  }
  surface("rivieraRoof","clay_roof_tiles_02",[1.1,1.08,1.13],.72);
  surface("rivieraPlaster","worn_cracked_plaster",[3.26,4.1,6.14],.21);
  if(MAPID!==0)surface("rivieraGrass","grass_ground",[1.04,1.38,.84],.55);
  if(MAPID===0){
    surface("vellaraStone","monastery_stone_floor",[3.24,3.7,4.34],.51);
    surface("rivieraCobble","cobblestone_square",[1.38,1.37,1.39],.78);
    surface("rivieraFlag","monastery_stone_floor",[3.5,4.15,4.96],.72,-2);
  }else{
    surface("rivieraDirt","dirt_floor",[.81,.98,1.22],.55,-2);
    if(MAPID===4)surface("rivieraField","farm_furrows",[2.4,2.37,2.65],.72,-1);
  }
}
function surfaceMaterial(k){
  if(MAPID===0 && k==="groveLeaf" && MAT.piazzaCrown)return MAT.piazzaCrown;
  if(MAPID===1 && k==="conc")return MAT.precast;
  if(MAPID===0||MAPID===4||MAPID===6){
    if(k==="roof")return MAT.rivieraRoof;
    if(k==="plaster")return MAT.rivieraPlaster;
  }
  return MAT[k];
}
