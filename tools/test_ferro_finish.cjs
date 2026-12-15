// Offline shader-source regression. Exercise the same wetness, ownership,
// batching, detail and restart branches as Classic without a GPU or a DOM.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
const game=read('game.js'),sky=read('environment/atmosphere.js');
function section(source,from,to){
  const a=source.indexOf(from),b=source.indexOf(to,a+from.length);
  assert.ok(a>=0&&b>a,'Cannot locate production code for '+from);
  return source.slice(a,b);
}
const context=vm.createContext({
  THREE,window:{},SHARED_MATS:new Set(),renderer:{shadowMap:{}},extras:new Map(),
  atmosphereTile:new THREE.Texture(),indirectField:{uniforms:{}},GI_GLSL:'',
  SUN:new THREE.Vector3(),hemi:{groundColor:new THREE.Color()},atmosphereCoverage:{value:0}
});
const hooks=vm.runInContext([
  'let WEATHER=0,builtWeather=-1;',
  read('environment/shelter.js'),
  section(game,'const WET =','const MAT ='),
  section(game,'const BOX_STATE =','class Batch'),
  section(sky,'function atmosphereSurface(sh)','const atmosphereCoverage='),
  read('environment/ferro-detail.js'),
  'const MAT={};',
  'function finish(m){',
  section(game,'if (m && m.geometry.attributes.bid)','if (m) worldGroup.add(m)'),
  'ferroDetail(m);return m.material;}',
  'function weather(value){WEATHER=value;',
  section(game,'if (builtWeather !== -1) for (const m of WET_MATS)','WET_SKY.value.copy'),
  '}',
  'function reset(){',
  section(game,'BOX_STATE.d.fill(0);BOX_STATE.t.needsUpdate=true;renderer.shadowMap.needsUpdate=true;',
    'RUBBLE.reset();refreshAcoustics();'),
  '}',
  '({MAT,finish,weather,reset,std,BOX_STATE,WET,WET_MATS,',
  section(game,'stage(id,level){','openings:updateOpenings'),
  '})'
].join('\n'),context);
const {MAT,finish,weather,reset,std,BOX_STATE,WET,WET_MATS}=hooks;
MAT.workingApron={normalMap:new THREE.Texture()};
MAT.metal=std({roughness:.5,metalness:.35});
MAT.precast=std({map:new THREE.Texture(),normalMap:new THREE.Texture()});
MAT.ferroSkin=std({map:new THREE.Texture(),normalMap:new THREE.Texture(),roughness:.76,metalness:.13});

function shader(m,rain,collapse){
  const {vertexShader,fragmentShader}=THREE.ShaderLib.standard;
  const sh={vertexShader,fragmentShader,uniforms:{}};
  m.onBeforeCompile(sh);
  assert.equal(sh.uniforms.uFerroGrain.value,MAT.workingApron.normalMap);
  assert.equal((sh.uniforms.uSkyField||sh.uniforms.uFerroField).value,context.atmosphereTile);
  assert.equal((sh.vertexShader.match(/attribute float bid;/g)||[]).length,+collapse);
  assert.equal((sh.fragmentShader.match(/varying float vDmg;/g)||[]).length,+collapse);
  assert.equal(sh.uniforms.uBoxState,collapse?BOX_STATE.u:undefined);
  assert.equal(sh.uniforms.uWet,WET);
  assert.equal(sh.fragmentShader.includes('uniform float uWet;'),!!rain);
  assert.equal((sh.fragmentShader.match(/float wetK =/g)||[]).length,+rain);
  assert.equal((sh.fragmentShader.match(/vec3 pores=/g)||[]).length,1);
  return m.customProgramCacheKey();
}
const preview=new THREE.BoxGeometry(),play=preview.clone();
const id=103;
play.setAttribute('bid',new THREE.BufferAttribute(new Float32Array(play.attributes.position.count).fill(id+1),1));
const prop=new THREE.Object3D();
context.extras.set(id,[prop]);
weather(0);
const materials=[MAT.precast,MAT.metal,MAT.ferroSkin];
const cached=materials.map(m=>finish(new THREE.Mesh(preview,m)));
const oldKeys=cached.map(m=>shader(m,false,false));
const versions=cached.map(m=>m.version);
assert.notEqual(cached[0],MAT.precast);
assert.notEqual(cached[1],MAT.metal);
assert.equal(cached[2],MAT.ferroSkin);
assert.equal(MAT.ferroSkin.userData.ferroSkin,true);
const dry=materials.map((source,i)=>{
  const mesh=new THREE.Mesh(play,source),m=finish(mesh);
  assert.equal(m,cached[i],'transition should upgrade the existing material');
  assert.ok(m.version>versions[i],'previously compiled variant not invalidated');
  assert.equal(mesh.customDepthMaterial.userData.collapse,true);
  assert.ok(WET_MATS.has(m));
  const key=shader(m,false,true);
  assert.notEqual(key,oldKeys[i]);
  return key;
});

// The damage sampler must keep the same texture identity across weather,
// fresh layouts and same-map replay resets. Its old values must be cleared.
const texture=BOX_STATE.t,slot=4*(id+1),initial=texture.version;
hooks.stage(id,2);
assert.equal(BOX_STATE.d[slot],170);
assert.equal(prop.visible,true);
hooks.stage(id,3);
assert.equal(prop.visible,false);
hooks.stage(id,1);
assert.equal(BOX_STATE.d[slot],255);
assert.ok(texture.version>initial);
const removedVersion=texture.version;
const poolSize=WET_MATS.size;
for(const rain of [1,0,1,0]){
  const prior=cached.map(m=>m.version);
  weather(rain);
  assert.equal(WET.value,rain);
  for(const [i,source] of materials.entries()){
    const m=finish(new THREE.Mesh(play,source));
    assert.equal(m,cached[i]);
    assert.ok(m.version>prior[i]);
    const key=shader(m,!!rain,true);
    if(rain)assert.notEqual(key,dry[i]);
    else assert.equal(key,dry[i]);
  }
  assert.equal(WET_MATS.size,poolSize,'repeated transitions duplicated the material pool');
}
context.renderer.shadowMap.needsUpdate=false;
reset();
assert.equal(BOX_STATE.u.value,texture);
assert.ok(texture.version>removedVersion);
assert.ok(!BOX_STATE.d.some(Boolean));
assert.equal(context.renderer.shadowMap.needsUpdate,true);
assert.equal(BOX_STATE.d[0],0,'untagged batches must remain intact');
console.log('Ferro dry preview, cached destruction shaders, rain transitions and damage texture reset passed.');
