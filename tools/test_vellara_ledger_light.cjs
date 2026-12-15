// node tools/test_vellara_ledger_light.cjs
// Export the actual opal on both storeys. No browser or tracer is required.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),THREE=require('./three-classic.cjs');
const binary=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const env=file=>binary('environment/'+file+'.js').toString();
const game=binary('game.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const X=new WebAssembly.Instance(new WebAssembly.Module(binary('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
const MAT={vellaraLedgerShade:{},vellaraLedgerOpal:new THREE.MeshStandardMaterial({
  vertexColors:true,emissive:0xffca7d
})};
const {floorplan,opal,sites,lin}=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-ledger'].map(env),
  env('props').replace(/@@SALVO_ASSET:(assets\/props\/vellara\/ledger-[a-z]+\.bin)@@/g,
    (_,file)=>binary(file).toString('base64')),
  `const floorplan=SalvoRooms.install(X,{map:0,floorplan:SalvoRooms.revision,fracture:3,cascade:1});
   const room=floorplan.rooms.get(15),sites=[],lamp=vellaraAccounts.lamp;
   FerroOwners.begin(room);
   for(const level of vellaraRoomLayout(room)){
     const p=room.parts.find(p=>p.role==='cabinet'&&p.y0===level.floor);
     const {f}=level.sides.find(s=>s.f.id===p.face);
     const u=((p.x0+p.x1)*.5-f.cx)*f.tx+((p.z0+p.z1)*.5-f.cz)*f.tz;
     FerroOwners.withId(p.i+1,()=>vellaraLedgerLamp(f,u+lamp.x,p.h,lamp.z));
     const [x,z]=fpoint(f,u+lamp.x+lamp.reach,lamp.z+.008283);
     sites.push({y:p.h+.30609,x,z,f});
   }
   FerroOwners.end();
   const opal=BK.vellaraLedgerOpal.mesh(MAT.vellaraLedgerOpal);
   ({floorplan,opal,sites,lin})`
].join('\n'),{THREE,atob,MAT,X});
assert.equal(sites.length,2);
const worldGroup=new THREE.Group();
worldGroup.add(opal);
// A subdivided wall supplies the exporter's minimum static scene. No
// other lamp families are active, so all emission belongs to this fixture.
worldGroup.add(new THREE.Mesh(new THREE.PlaneGeometry(8,8,8,8).translate(0,5,0),
  new THREE.MeshStandardMaterial()));
const run=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'export_lighting.js'),'utf8'),{
  THREE,MAPID:0,MAT,lin,worldGroup,floorplan,HALF:X.sim_half(),vellaraRoomLayout:()=>[],
  vellaraBench:{emitters:()=>[]},document:{createElement:()=>({getContext:()=>({})})},
  THEMES:[{sun:[0,1,0],sunCol:'#fff',sunI:1,hemiSky:'#fff',hemiGround:'#fff',hemiI:1,fog:'#eee'}]
});
function check(){
  const {scene,supports}=run(),[header,...lines]=scene.trim().split('\n');
  assert.equal(header,'128 '+lines.length);
  const stats=sites.map(()=>({count:0,area:0,center:new THREE.Vector3()}));
  const deck=new Set(supports.deck);
  assert.equal(deck.size,104,'only the upper diffuser follows the deck');
  assert.equal(supports.roof.length,0,'removing a roof must not unplug the desk');
  lines.forEach((line,i)=>{
    const row=line.split(' ').map(Number),le=row.slice(18,21);
    if(!le.some(Boolean))return;
    assert.deepEqual(le,[12,7.848,3.792]);
    const [a,b,c]=[0,5,10].map(j=>new THREE.Vector3().fromArray(row,j));
    const level=Number(deck.has(i)),site=sites[level],s=stats[level];
    const normal=new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a));
    const area=.5*normal.length(),t=Math.PI/12;
    const tilt=new THREE.Vector3(site.f.nx*Math.sin(t),-Math.cos(t),site.f.nz*Math.sin(t));
    assert(normal.normalize().dot(tilt)>.99999,'emissive bevel or wrong tilt');
    s.count++;s.area+=area;s.center.addScaledVector(a.add(b).add(c),area/3);
  });
  stats.forEach(({count,area,center},i)=>{
    assert.equal(count,26);
    assert(Math.abs(area-.0273166)<.000005,'diffuser area changed');
    assert(center.multiplyScalar(1/area).distanceTo(sites[i])<.00001,'wrong optical centre');
  });
}
check();
opal.geometry=opal.geometry.toNonIndexed();
check();
opal.visible=false;
const empty=run();
assert.equal(empty.scene.split('\n')[0],'128 130','hidden geometry emitted light');
assert.equal(empty.supports.deck.length,0);
console.log('Little Square opal passed two levels, live tilt, area, back shielding, visibility and deck ownership');
