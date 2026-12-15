// Exercise the production vehicle render loop without launching a match.
// node tools/test_vellara_coachwork.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const game=read('game.js');
const groups=[],TANK={groups,ready:true,S:1.25,HULL_Y:.87};
const state=new Float32Array(8*4+24);
let count=2;
const X={memory:{buffer:state.buffer},sim_vehicles:()=>0,sim_vehicle_count:()=>count,sim_ents:()=>128};
const runtime={THREE,TANK,X,STATE:'menu',MAPID:0,PAD:{active:false},tankHud:{style:{}},
  HALF:30,worldGroup:{},MARKS:{track(){}},createMapReflection:()=>({dispose(){}})};
const api=vm.runInNewContext([
  read('environment/pavement.js'),read('environment/vellara-coachwork.js'),
  game.slice(game.indexOf('function vehicleView('),game.indexOf('function tankCamera(')),
  '({pavement,updateTanks,vellaraCoachwork,...townContactUniforms})'
].join('\n'),runtime);
function add(){
  const root=new THREE.Group(),map=new THREE.Texture();
  map.colorSpace=THREE.SRGBColorSpace;
  map.repeat.set(15.97,15.97);
  const m=new THREE.MeshStandardMaterial({map,normalMap:new THREE.Texture(),transparent:true,depthWrite:false});
  const glass=new THREE.MeshStandardMaterial({transparent:true,depthWrite:false});
  const body=new THREE.Mesh(new THREE.BoxGeometry(),[m,glass]);
  root.add(body,new THREE.Mesh(body.geometry,m));
  groups.push({root,townFinish:api.vellaraCoachwork(root)});
  return {root,m,glass,map};
}
const {root,m,glass,map}=add(),other=add();
const {onBeforeCompile,customProgramCacheKey,version,normalMap}=m;
const poses=api.uTownContactPoses.value;
function check(expected){
  assert.equal(api.uTownContactCount.value,expected.length/4);
  assert.equal(api.uTownContactPoses.value,poses);
  for(let i=0;i<poses.length;i++)assert.ok(Math.abs(poses[i]-(expected[i]??0))<1.e-6);
}
function move(mapId){
  runtime.MAPID=mapId;
  api.pavement(mapId,0);
  check([]);
  api.updateTanks();
}
state.set([3,100,4,0,0,0,-1,0, -8,100,9,Math.PI/2,0,0,-1,0]);
move(0);
check([3,4,1,0,-8,9,0,1]);
assert.ok(m.depthWrite&&!m.transparent&&glass.transparent&&!glass.depthWrite);
assert.equal(m.version,version+1);
assert.notEqual(m.onBeforeCompile,onBeforeCompile);
assert.match(m.customProgramCacheKey(),/vellara-coachwork/);
assert.equal(m.map,map);
assert.equal(m.normalMap,normalMap);
assert.equal(map.colorSpace,THREE.SRGBColorSpace);
assert.equal(map.repeat.x,15.97);
// A moving object must not recompile or leave ground dark where it was.
state.set([12,100,-7,Math.PI]);
count=1;
api.updateTanks();
check([12,-7,-1,0]);
assert.equal(m.version,version+1);
assert.equal(root.position.y,TANK.HULL_Y*TANK.S);
assert.ok(!other.root.visible&&other.m.transparent);
// Darkness persists while the object is present even after its paint changes.
const colour=m.color.clone();
state[1]=0;
api.updateTanks();
check([12,-7,-1,0]);
assert.ok(!m.color.equals(colour));
move(1);
check([]);
assert.ok(m.transparent&&!m.depthWrite);
assert.equal(m.onBeforeCompile,onBeforeCompile);
assert.equal(m.customProgramCacheKey,customProgramCacheKey);
assert.ok(!m.color.equals(colour));
state[1]=100;
move(0);
assert.ok(m.color.equals(colour));
check([12,-7,-1,0]);
TANK.ready=false;
api.updateTanks();
check([]);
TANK.ready=true;
count=0;
api.updateTanks();
check([]);
assert.ok(!root.visible&&m.transparent&&!m.depthWrite);
console.log('Old Town vehicle material changes, shared maps, moving contacts, visibility and teardown passed.');
