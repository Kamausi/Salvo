// node tools/test_vellara_rills.cjs
// Survey the four working outlets on the native Classic walls. Use the
// shipped batches, plant data and shader hooks without a canvas or browser.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const file=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const env=name=>file('environment/'+name+'.js').toString();
const game=file('game.js').toString();
function part(a,b){
  const i=game.indexOf(a),j=game.indexOf(b,i+1);
  assert(i>=0&&j>i,'Missing game section '+a);
  return game.slice(i,j);
}
const X=new WebAssembly.Instance(new WebAssembly.Module(file('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,10000);
const MAT={metal:new THREE.MeshStandardMaterial(),rivieraCobble:new THREE.MeshStandardMaterial()};
const GRASS_T={value:0},RAIN={wind:{value:new THREE.Vector2(1.6,0)}},WET={value:0};
const ctx={THREE,X,MAT,GRASS_T,RAIN,WET,atob,LAMPS:[],SHARED_MATS:new Set(),WET_MATS:new Set(),
  WET_SKY:{value:new THREE.Color()},atmosphereTile:new THREE.Texture(),MAPID:0,WEATHER:0,qLevel:3};
for(const name of ['FOLIAGE_DEPTH','valeBloomDepth','groveDepth','piazzaDepth','hedgeDepth','NEEDLE_DEPTH','FROND_DEPTH'])
  ctx[name]=null;
const api=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const std =','const MAT ='),
  part('const DUMMY =','const FLOWERS ='),part('function assetBytes(','\n}')+'\n}',
  ...['floorplan','owners','props','verge','shelter','piazza','pavement'].map(env),
  env('vellara-rills').replace('@@SALVO_ASSET:assets/props/vellara/ripples.r8@@',
    file('assets/props/vellara/ripples.r8').toString('base64')),
  env('vellara-fronds').replace('@@SALVO_ASSET:assets/props/vellara/rootcause/fronds.bin@@',
    file('assets/props/vellara/rootcause/fronds.bin').toString('base64')),
  `const floorplan=SalvoRooms.install(X,{map:0,fracture:SalvoRooms.fractureVersion(0),
      floorplan:SalvoRooms.revision});
   const {rooms}=floorplan,pierView=null,SalvoCloth={rewind(){}},RUBBLE={reset(){}};
   const renderer={shadowMap:{}},WORLD_BOXES=[],drawMapBase=()=>{},refreshAcoustics=()=>{};
   const worldGroup=new THREE.Group(),surfaceMaterial=k=>MAT[k];
   const draws=[];
   const submit=Batch.prototype.add;
   Batch.prototype.add=function(g,...args){
     const start=this.count;
     submit.call(this,g,...args);
     if(this.count>start)draws.push({g,start,end:this.count,batch:this});
   };
   BK.metal=new Batch();
   ({rooms,BK,Batch,draws,facesOf,ferroAssembly,vellaraDrain,markPaving,propSources,rills:vellaraRills,
     shelter:SalvoShelter,packet:vellaraRainPacketGLSL,
     changed(removed){`,part('if(MAPID===0)vellaraRills.changed(','\n'),`},
     reset(rebuild){`,part('if (!rebuild) {','if (rebuild || builtWeather'),`},
     weather(){`,part('if(MAT.vellaraTrickle)','\n'),`},
     finish(){`,part('for (const k of Object.keys(BK)) {','  BK = {};'),
  `return worldGroup.children;}})`
].join('\n'),ctx);
const {rills,BK,draws}=api;
const near=(a,b,msg,tol=.00001)=>assert(Math.abs(a-b)<tol,msg+' ('+a+' vs '+b+')');
const vec=()=>new THREE.Vector3();
function point(draw,i){
  return vec().fromArray(draw.batch.data.position,3*(draw.start+i));
}
function owners({batch,start,end}){
  return [...new Set(batch.data.bid.subarray(start,end))];
}
function checkElbow(shaft,elbow){
  // A hollow elbow has exactly two open contours where the skins meet
  // the vertical pipe. A missing band, capped lip or cracked seam fails.
  const edges=new Map(),index=elbow.g.index.array;
  for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
    const a=index[i+j],b=index[i+(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
    edges.set(key,(edges.get(key)||0)+1);
  }
  const base=[];
  for(let i=0;i<shaft.end-shaft.start;i++){
    const p=point(shaft,i);
    if(p.y<.4)base.push(p);
  }
  const center=new THREE.Box3().setFromPoints(base).getCenter(vec());
  let inside=0,outside=0;
  for(const [key,count] of edges){
    if(count===2)continue;
    assert.equal(count,1,'Non-manifold elbow');
    const p=point(elbow,Number(key.split(',')[0]));
    near(p.y,center.y,'Open seam below downpipe');
    const radius=p.distanceTo(center);
    if(radius<.053){near(radius,.051,'Return skin');inside++;}
    else {near(radius,base[0].distanceTo(center),'Pipe joint');outside++;}
  }
  assert(inside>=12&&outside===inside,'Missing inner or outer contour');
}
function checkWater(arc,drops,elbow,landing){
  // Average each tube section (omitting its duplicated seam). Check the
  // actual world-space arc against both copper and the shader's ripple.
  const uv=arc.batch.data.uv,sections=new Map();
  for(let k=arc.start;k<arc.end;k++){
    const t=uv[2*k],v=uv[2*k+1];
    assert(t>=0&&t<=1&&v>=0&&v<=1,'Stream entered spray UV range');
    if(v===1)continue;
    if(!sections.has(t))sections.set(t,[]);
    sections.get(t).push(point(arc,k-arc.start));
  }
  const path=[...sections.values()].map(row=>row.reduce((p,q)=>p.add(q),vec()).divideScalar(row.length));
  assert(path.length>=8&&path[0].y>.1&&path.at(-1).y<0,'Arc must reach through the paving');
  let tip=Infinity;
  for(let k=0;k<elbow.end-elbow.start;k++)tip=Math.min(tip,point(elbow,k).distanceTo(path[0]));
  assert(tip<.006,'Flow separated from rolled lip');
  for(let i=1;i<path.length;i++)assert(path[i].y<path[i-1].y,'Water rises against gravity');
  const a=path.at(-2),b=path.at(-1);
  assert(a.y>=0&&a.clone().lerp(b,a.y/(a.y-b.y)).distanceTo(landing)<.0004,'Ripple misses stream');
  const phases=new Set();
  for(const drop of drops){
    const d=drop.batch.data,phase=d.uv[2*drop.start],angle=d.uv[2*drop.start+1];
    assert(phase>0&&phase<1&&angle>=2,'Invalid droplet UV');
    phases.add(phase);
    const bounds=new THREE.Box3();
    for(let k=drop.start;k<drop.end;k++){
      assert.equal(d.uv[2*k],phase);
      assert.equal(d.uv[2*k+1],angle);
      bounds.expandByPoint(vec().fromArray(d.position,3*k));
    }
    assert(bounds.getCenter(vec()).distanceTo(landing)<.0011,'Spray detached from impact');
  }
  assert.equal(phases.size,14,'Missing or synchronized droplets');
}

// Surveyed pipe U and root XZ. Resolve each wall from its native position
// rather than relying on the allocation order of the breakable boxes.
const sites=[[4,'+x',4.8,-16.773,20.54],[5,'+z',-3.3,17.425,-19.695],
  [14,'-x',-3.8,-13.265,22.54],[13,'-z',4.3,15.495,21.746]];
const ids=[];
rills.begin();
for(const [i,[id,face,u,x,z]] of sites.entries()){
  const room=api.rooms.get(id),f=api.facesOf(room.box).find(f=>f.id===face);
  const draw=()=>api.ferroAssembly(room,()=>api.vellaraDrain(f,u,room.box.h,room));
  if(!i){
    api.Batch.omit=true;draw();api.Batch.omit=false;
    assert.equal(draws.length,0);assert(!rills.live.value.some(Boolean));
    // The opposite end of the same facade has no water or plant.
    api.ferroAssembly(room,()=>api.vellaraDrain(f,-u,room.box.h,room));
    assert(draws.every(p=>p.batch===BK.metal)&&!rills.live.value.some(Boolean));
  }
  const before=draws.length;
  draw();
  const local=draws.slice(before),plant=local.find(p=>p.batch===BK.townHerb);
  const metal=local.filter(p=>p.batch===BK.metal);
  const [arc,...drops]=local.filter(p=>p.batch===BK.vellaraTrickle);
  const elbow=metal.find(p=>p.g.type==='BufferGeometry');
  const [bid]=owners(elbow),wall=room.parts.find(p=>p.i===bid-1);
  assert(wall?.role==='wall'&&wall.face===face&&wall.y0<=1.23&&wall.h>=1.23,'Wrong pipe owner');
  const wx=f.cx+u*f.tx-.045*f.nx,wz=f.cz+u*f.tz-.045*f.nz;
  assert(wx>=wall.x0&&wx<=wall.x1&&wz>=wall.z0&&wz<=wall.z1,'Wrong wall panel');
  ids.push(wall.i);
  for(const p of [...metal,arc,...drops])assert.deepEqual(owners(p),[bid],'Detached water or hardware');
  checkElbow(metal[0],elbow);
  const [lx,lz,nx,nz]=rills.impact.value.slice(4*i,4*i+4);
  near(nx,f.nx,'Ripple normal X');near(nz,f.nz,'Ripple normal Z');
  near((lx-f.cx)*f.tx+(lz-f.cz)*f.tz,u,'Water drifts along wall');
  checkWater(arc,drops,elbow,new THREE.Vector3(lx,0,lz));
  const species=i<2?'tussock':'fern';
  assert.equal(plant.g,api.propSources.get('rootcause_'+species+id%3),'Wrong plant at room '+id);
  assert.deepEqual(owners(plant),[0],'Plant must stay on ground during collapse');
  const bounds=new THREE.Box3();
  for(let k=0;k<plant.end-plant.start;k++){
    const p=point(plant,k);
    bounds.expandByPoint(p);
    const along=(p.x-f.cx)*f.tx+(p.z-f.cz)*f.tz;
    const out=(p.x-f.cx)*nx+(p.z-f.cz)*nz;
    assert(out>.086&&out<.45,'Leaves through stone toe or into lane');
    for(const d of [...room.doors,...room.windows])if(d.face===face)
      assert(Math.abs(along-d.u)>d.width/2+1.7,'Crowded doorway or display');
    if(p.y<.001)assert(Math.hypot(p.x-x,p.z-z)<.025,'Root left its crevice');
  }
  near(bounds.min.y,0,'Floating specimen');
  assert(bounds.max.y>.05&&bounds.max.y<.1,'Plant scale');
}
assert.equal(new Set(ids).size,4);
assert.deepEqual(Array.from(rills.live.value),[1,1,1,1]);
const meshes=api.finish(),stream=meshes.find(m=>m.material===MAT.vellaraTrickle);
assert.equal(meshes.length,3,'Expected single batches for copper, water and foliage');
assert(stream&&!stream.castShadow&&stream.material.transparent&&!stream.material.depthWrite);
function shader(m){
  const sh={...THREE.ShaderLib.standard,uniforms:{}};
  m.onBeforeCompile(sh);
  return sh;
}
const water=shader(stream.material);
assert.equal(water.uniforms.uTrickleTime,GRASS_T);
assert.equal(water.uniforms.uTrickleWind,RAIN.wind);
assert(water.vertexShader.includes('texture2D(uBoxState')&&water.vertexShader.includes('uv.y<1.5'));
assert(water.vertexShader.includes('uTrickleTime/duration+uv.x')&&water.fragmentShader.includes('glint'));
api.markPaving(MAT.rivieraCobble);
const ground=shader(MAT.rivieraCobble);
assert.equal(ground.uniforms.uStandingWater,WET);
assert.equal(ground.uniforms.uSpouts,rills.impact);
assert.equal(ground.uniforms.uRunning,rills.live);
assert.equal(ground.uniforms.uOutletSlope,rills.waves());
const ripples=rills.waves().value;
assert.equal(ripples.format,THREE.RedFormat);
assert.equal(ripples.wrapT,THREE.RepeatWrapping);
assert.equal(ripples.wrapS,THREE.ClampToEdgeWrapping);
assert.equal(ripples.minFilter,THREE.LinearFilter);
assert.equal(ripples.magFilter,THREE.LinearFilter);
assert.equal(ripples.generateMipmaps,false);
assert.equal(ripples.flipY,false);
assert.equal(ripples.colorSpace,THREE.NoColorSpace);
assert.deepEqual([ripples.image.width,ripples.image.height],[128,96]);
assert(Buffer.from(ripples.image.data).equals(file('assets/props/vellara/ripples.r8')));
assert(ground.fragmentShader.includes('texture2D(uOutletSlope,sampleAt)'));
assert(ground.fragmentShader.includes('uRunning[j]*uStandingWater')&&ground.fragmentShader.includes('st+=.009*wake'));
// A single street material survives quality changes, roof loss and rematches.
const {uShelter,uShelterScale,uStreetRain,uSeconds}=ground.uniforms;
assert.equal(uSeconds,GRASS_T);
assert.equal(uShelter,api.shelter.uniforms.uShelter);
assert.equal(uShelterScale,api.shelter.uniforms.uShelterScale);
const surface=ground.fragmentShader;
assert(surface.includes(api.packet)&&surface.includes('vellaraRainPacket(spin*xz'));
assert(surface.includes('rainSpace=min(rainSpace,fade)'));
const filter=surface.indexOf('float pixel=max(length(dFdx(xz))');
assert(filter>=0&&filter<surface.indexOf('textureLod(uShelter,'));
const roof={i:1,x0:-1,x1:1,z0:-1,z1:1,h:3};
api.shelter.reset({rooms:[{roofs:[roof],parts:[]}]},30,true);
const data=uShelter.value.image,centre=(data.width+1)*(data.width>>1);
assert.equal(data.data[centre],48);
api.shelter.changed(new Set([roof.i]));
assert.equal(data.data[centre],0);
api.shelter.changed(new Set());
assert.equal(data.data[centre],48);
for(const [map,level,rain,wet,expected] of [[0,3,0,1,0],[0,3,1,.6,.6],[0,2,1,1,0],
  [0,1,1,1,0],[1,3,1,1,0],[0,3,1,1,1]]){
  ctx.MAPID=map;ctx.qLevel=level;ctx.WEATHER=rain;WET.value=wet;
  assert.equal(uStreetRain.value,expected);
}
const other=new THREE.MeshStandardMaterial();
api.markPaving(other);
const elsewhere=shader(other);
assert(!elsewhere.uniforms.uRunning&&!elsewhere.uniforms.uStreetRain,'Runoff leaked to another map');
assert(!elsewhere.fragmentShader.includes('vellaraRainPacket'));
for(const [map,rain,visible] of [[0,0,false],[0,1,true],[1,1,false],[0,1,true]]){
  ctx.MAPID=map;ctx.WEATHER=WET.value=rain;api.weather();
  assert.equal(stream.material.visible,visible);
}
const stains=Array.from(rills.impact.value);
for(const removed of [[],[ids[2]],[ids[0],ids[1]],ids]){
  api.changed(new Set(removed));
  assert.deepEqual(Array.from(ground.uniforms.uRunning.value),ids.map(id=>+!removed.includes(id)));
  assert.deepEqual(Array.from(ground.uniforms.uSpouts.value),stains,'Damage shifted the mineral stains');
}
// A rematch can reuse all batches without loading another floorplan.
api.reset(false);
assert.deepEqual(Array.from(ground.uniforms.uRunning.value),[1,1,1,1],'Rematch inherited dry pipes');
assert.deepEqual(Array.from(ground.uniforms.uSpouts.value),stains);
rills.begin();api.changed(new Set());
assert(!rills.live.value.some(Boolean)&&!rills.impact.value.some(Boolean),'Stale flow after a map change');
console.log('Vellara rills OK: four native supports, open pipe joints, wet impacts, grounded plants and reset.');
