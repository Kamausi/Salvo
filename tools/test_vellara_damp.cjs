// Verify rainy footprints on the real Old Town deck batch, including
// replays that load a dry match first and expand their indexed geometry.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const read=n=>fs.readFileSync(path.join(__dirname,'../src',n));
const meta=JSON.parse(read('assets/props/vellara/damp.json'));
assert.equal(meta.license,'CC0-1.0');
const map=read('assets/props/vellara/'+meta.asset);
assert.equal(map.toString('ascii',8,16),'WEBPVP8L');
const dimensions=map.readUInt32LE(21);
assert.deepEqual([meta.width,meta.height],[512,2048]);
assert.equal((dimensions&16383)+1,meta.width);
assert.equal(((dimensions>>>14)&16383)+1,meta.height);

const game=read('game.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const build=new Function('THREE','X','expand','rainFirst',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),part('const std =','const MAT ='),
  ...['floorplan','owners','room-finish','vellara-furnishings','vellara-household','vellara-damage',
    'vellara-pages','vellara-glaze','vellara-light'].map(n=>read('environment/'+n+'.js')),
  `const MAPID=0,SUN=new THREE.Vector3(.46,.71,.54),MAT={};
  const renderer={capabilities:{isWebGL2:true}},SHARED_TEX=new Set(),SHARED_MATS=new Set(),WET_MATS=new Set();
  const WET={},atmosphereTile={},pavingUniforms={},SalvoShelter={uniforms:{}};
  let WEATHER=rainFirst?1:0;
  function atmosphereSurface(){}
  function canvasTex(){return {};}
  let loads=0;
  function loadSurfaceTexture(asset,linear){loads++;return {asset,linear};}
  BK={};vellaraTileMaterial();
  const mat=MAT.entryTiles;
  function compile(){
    const sh={...THREE.ShaderLib.standard,uniforms:{},key:mat.customProgramCacheKey()};
    mat.onBeforeCompile(sh);
    return sh;
  }
  const {rooms}=SalvoRooms.install(X,{map:0,fracture:3,cascade:2,floorplan:SalvoRooms.revision});
  const rugs=new Map();
  for(const room of rooms.values()){
    const {box:b,thickness:t}=room;
    const {items}=vellaraHousehold(room);
    rugs.set(room.id,items.filter(p=>!p.level&&p.type==='rug'));
    FerroOwners.begin(room);
    vellaraSlab(room,'entryTiles',b.w-t,.018,b.d-t,b.cx,b.y0+.008,b.cz,'#fff',2.24,items);
    FerroOwners.end();
  }
  const m=BK.entryTiles.mesh(mat);
  if(expand)m.geometry=m.geometry.toNonIndexed();
  const children=[m];
  if(rainFirst){
    vellaraDeckLighting({children});
    const loaded=compile();
    WEATHER=0;
    vellaraDeckLighting({children});
    const clear=compile();
    WEATHER=1;
    vellaraDeckLighting({children});
    if(loaded.key!==compile().key||loaded.key===clear.key||loads!==1||
       loaded.uniforms.uDampPrint!==clear.uniforms.uDampPrint||
       !clear.uniforms.uDampPrint.value)throw Error('stale fallback binding on returning to rain');
    return;
  }
  vellaraDeckLighting({children});
  const dry=compile(),preexisting=m.geometry.attributes.tileTrack;
  if(loads||dry.uniforms.uDampPrint.value)throw Error('Dry match decoded the rain mask');
  WEATHER=1;
  vellaraDeckLighting({children});
  if(loads!==1)throw Error('Rain mask missing at the texture readiness check');
  const wet=compile();
  WEATHER=0;
  vellaraDeckLighting({children});
  const clear=compile();
  WEATHER=1;
  vellaraDeckLighting({children});
  const wetAgain=compile();
  if(wet.key!==wetAgain.key||loads!==1)throw Error('did not reuse wet pass');
  const field=()=>({map:new THREE.Texture(),centres:[new THREE.Vector2()],limits:new THREE.Vector4()});
  const withLeaves=field();
  mat.userData.bindWindfall(withLeaves);
  const first=compile();
  mat.userData.bindWindfall();
  const plain=compile();
  const replacement=field();
  mat.userData.bindWindfall(replacement);
  if(first.key!==compile().key||first.key===plain.key||plain.defines.VELLARA_WINDFALL||
     first.defines.VELLARA_WINDFALL!==1||first.uniforms.uLeafMask!==plain.uniforms.uLeafMask||
     plain.uniforms.uLeafMask.value!==replacement.map)throw Error('stale windfall uniform');
  return {rooms,rugs,preexisting,dry,wet,clear,g:m.geometry,runs:BK.entryTiles.vellaraRanges};`
].join('\n'));
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
for(const expand of [false,true]){
  const rainy=new WebAssembly.Instance(sim).exports;
  rainy.sim_set_map(0);rainy.sim_set_mode(0);rainy.sim_init(1123,0,1,1,10000);
  build(THREE,rainy,expand,true);
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,10000);
  const {rooms,rugs,preexisting,dry,wet,clear,g,runs}=build(THREE,X,expand);
  assert.equal(preexisting,undefined);
  assert.equal(clear.key,dry.key);
  assert.notEqual(dry.key,wet.key);
  assert(!clear.defines?.VELLARA_TRACK&&!dry.defines?.VELLARA_TRACK);
  assert.equal(clear.uniforms.uDampPrint,wet.uniforms.uDampPrint);
  assert.equal(dry.uniforms.uDampPrint,wet.uniforms.uDampPrint);
  assert.equal(wet.defines.VELLARA_TRACK,1);
  assert.equal(wet.uniforms.uDampPrint.value.linear,true);
  assert(wet.uniforms.uDampPrint.value.asset.includes(meta.asset));
  const {position,tileTrack:uv,normal,tileTraffic}=g.attributes;
  assert(tileTraffic.normalized&&tileTraffic.array.BYTES_PER_ELEMENT===1);
  assert(dry.fragmentShader.includes('texelRoughness.r')&&wet.fragmentShader.includes('texelRoughness.b'));
  const marked=[];
  const ids=[...rooms.keys()];
  for(let i=0;i<runs.length;i++){
    const r=runs[i],id=ids[i],room=rooms.get(id);
    const occupied=r.feet.concat(rugs.get(id));
    if(room.stairZone)occupied.push(room.stairZone);
    let count=0;
    const start=expand?r.index:r.vertex,end=start+(expand?r.indices:r.vertices);
    const openings=r.holes.filter(d=>d.door);
    const worn=tileTraffic.array.subarray(start,end);
    assert.equal(worn.some(v=>v>205),!!openings.length,'missing threshold wear in '+id);
    for(let j=start;j<end;j++){
      const x=position.getX(j),z=position.getZ(j);
      if(tileTraffic.array[j])assert(openings.some(({f,u,half})=>{
        const a=x-f.cx,b=z-f.cz,t=a*f.nx+b*f.nz;
        return t>=-.101&&t<=2.71&&Math.abs(a*f.tx+b*f.tz-u)<1.45*(half+.14*t);
      }),'polish outside an entrance');
      const u=uv.getX(j),v=uv.getY(j);
      if(!(u>0&&u<1&&v>0&&v<1))continue;
      count++;
      assert(Math.abs(position.getY(j)-room.box.y0-.017)<.0001&&normal.getY(j)>.99);
      assert(!occupied.some(p=>x>p.x0&&x<p.x1&&z>p.z0&&z<p.z1));
      const door=r.holes.find(d=>d.f===r.trail.f&&d.sky===1);
      const dx=x-door.f.cx,dz=z-door.f.cz;
      assert(Math.abs(dx*door.f.tx+dz*door.f.tz-door.u)<door.half);
      assert(Math.abs(dx*door.f.nx+dz*door.f.nz-.04-v*r.trail.length)<.0001);
    }
    if(count>15)marked.push(id);
  }
  console.log('Rain tracks',expand?'expanded':'indexed',marked.join(','));
  assert.deepEqual(marked,[4,9,10,12,14,16,17,18,19]);
}
