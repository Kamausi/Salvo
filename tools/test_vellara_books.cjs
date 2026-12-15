// node tools/test_vellara_books.cjs
// Exercise both wall and counter runs through the actual fixture builders.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const src=read('environment/vellara-furnishings.js').split('  return function vellaraFurnishings(')[0];
const rng=read('game.js').split('\n').find(s=>s.startsWith('function rng32('));
let atlas,parts;
function freightMaterial(key,w,h,draw,relief,metal,rough){
  assert.equal(key,'vellaraBindings');
  if(atlas)return;
  assert(w===512&&h===512&&relief>0&&metal<.1&&rough>.65);
  const labels=[];
  draw({fillRect(){},strokeRect(){},fillText(s){labels.push(s);},
    getImageData:()=>({data:new Uint8ClampedArray(w*h*4).fill(128)}),
    putImageData:img=>{atlas=img.data;}},w,h);
  assert.equal(new Set(labels.filter(s=>s.length>=5)).size,6,'missing title stamps');
  assert(atlas.some(v=>v>190)&&atlas.some(v=>v<100),'missing wear or stipple');
}
function fput(mat,g,f,x,y,z,c,o){
  if(mat!=='vellaraBindings')return;
  const m=new THREE.Matrix4().makeRotationZ(o.rz||0)
    .scale(new THREE.Vector3(o.sx,o.sy,o.sz)).setPosition(x,y,z);
  const {position,normal,uv}=g.attributes,v=new THREE.Vector3(),box=new THREE.Box3();
  assert(uv.array.every(t=>t>0&&t<1),'UV outside atlas');
  for(let i=0;i<position.count;i++){
    box.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(m));
    assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.0001);
  }
  parts.push({g,box});
}
const fittings=vm.runInNewContext(rng+'\n'+src+'stock=kit();return fittings;})();\nvellaraFurnishings',
  {THREE,fput,fbox(){},freightMaterial,vellaraLedgerLamp(f,u,y,z){
    assert.deepEqual([u,y,z],[-.311,0,.176]);
  }});
const templates=new Set();
for(const counter of [false,true])for(const size of [0,.999999]){
  parts=[];
  let calls=0;
  const fit=fittings({},0,0,()=>++calls%3?size:(Math.floor(calls/3)-.5)/6);
  if(counter)fit.counter('books');
  else fit.shelves(.56,'books',1);
  assert.equal(calls,counter?26:18,'layout RNG changed');
  assert.equal(parts.length,36);
  let end=counter?-.81:-.234;
  for(let i=0;i<parts.length;i+=6){
    const bounds=new THREE.Box3();
    for(const {box,g} of parts.slice(i,i+6)){bounds.union(box);templates.add(g);}
    const {min,max}=bounds;
    assert(min.x>end&&max.x<(counter?-.390:.234),'books overlap each other, lamp or shelf ends');
    assert(min.z>.0425&&max.z<(counter?.255:.15),'binding exceeds its board');
    assert(Math.abs(min.y-(counter?0:.041))<1e-6&&max.y<.302,'floating or overheight book');
    assert(parts[i+2].box.max.z<parts[i+3].box.max.z,'page block obscures the spine');
    end=max.x;
  }
}
assert.equal(templates.size,14,'expected six shared spines with caps, boards and leaves');
console.log('Vellara bindings: 6 designs, shelf and desk clearances, UVs, normals, seeds and reuse passed');

// Assemble the account desk from the real Little Square room, including the
// cabinet's destruction id. Skip the ceiling and unrelated bays in this test.
const binary=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const game=read('game.js'),env=k=>read('environment/'+k+'.js');
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const build=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  part('const std = (o,','const MAT = {'),
  ...['floorplan','owners','room-finish','vellara-alloy'].map(env),
  env('props').replace(/@@SALVO_ASSET:(assets\/props\/vellara\/ledger-[a-z]+\.bin)@@/g,
    (_,name)=>binary(name).toString('base64')),
  env('vellara-furnishings').replace('if(trade>=0)stairReturn(room,trade);','')
    .replace('const bays=wallSpace(storey);','continue; const bays=wallSpace(storey);'),
  `const MAPID=0,WEATHER=0,LAMPS=[],SHARED_MATS=new Set(),SHARED_TEX=new Set(),WET_MATS=new Set();
   const MAT={metal:{}},reflection=new THREE.Texture();
   const canvasTex=(w,h,draw)=>{
     draw({createImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}},w,h);
     return new THREE.Texture();
   };
   function shopFinish(m,gain){m.envMap=reflection;m.envMapIntensity=gain;}
   function wetInject(){} function freightMaterial(){} function vellaraPatterns(){}
   function build(X){
     const plan=SalvoRooms.install(X,{map:0,floorplan:SalvoRooms.revision,
       fracture:SalvoRooms.fractureVersion(0),cascade:1});
     const room=plan.rooms.get(15),floor=vellaraRoomLayout(room)[0];
     const cabinet=room.parts.find(p=>p.role==='cabinet'&&p.y0===floor.floor);
     const {f}=floor.sides.find(s=>s.f.id===cabinet.face);
     BK=Object.fromEntries(['vellaraBindings','plain','fabric','metal','valeTimber'].map(k=>[k,new Batch()]));
     ferroAssembly(room,()=>vellaraFurnishings(room,{door:'#745331'},[floor]));
     const meshes=Object.fromEntries(Object.entries(BK).map(([name,b])=>[name,b.mesh(MAT[name]||new THREE.MeshBasicMaterial())]));
     clearPropSources();
     return {cabinet,f,meshes,reflection,finishes:ledgerLampParts};
   }
   build`
].join('\n'),{THREE,atob,mixHex:c=>c});
const X=new WebAssembly.Instance(new WebAssembly.Module(binary('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
const {cabinet,f,meshes,reflection,finishes}=build(X);
const {materials}=require('./studio/ledger-lamp/lamp.materials.json');
assert.equal(finishes.length,materials.length);
const byTint=new Map(finishes.map(([,color,stream])=>[color,stream]));
assert.equal(byTint.size,materials.length,'lamp cache needs a distinct tint for each stream');
let triangles=0;
for(const {name,color} of materials){
  const bytes=binary('assets/props/vellara/ledger-'+name+'.bin');
  assert(byTint.get(color)===bytes.toString('base64'),'mismatched lamp tint for '+name);
  triangles+=bytes.readUInt32LE(4)/3;
}
assert.equal(triangles,5404,'incomplete or changed lamp geometry');
function points(name){
  const {position,normal,bid,uv}=meshes[name].geometry.attributes;
  const coords=[];
  for(let i=0;i<position.count;i++){
    assert.equal(bid.getX(i),cabinet.i+1,'ledger part detached from cabinet');
    assert(Math.abs(new THREE.Vector3().fromBufferAttribute(normal,i).length()-1)<.0001);
    assert(Number.isFinite(uv.getX(i))&&Number.isFinite(uv.getY(i)));
    const x=position.getX(i)-(cabinet.x0+cabinet.x1)/2,z=position.getZ(i)-(cabinet.z0+cabinet.z1)/2;
    coords.push(new THREE.Vector3(f.tx*x+f.tz*z,position.getY(i)-cabinet.h,f.nx*x+f.nz*z+.2));
  }
  return coords;
}
const bounds=arr=>new THREE.Box3().setFromPoints(arr);
const metal=bounds(points('vellaraLedgerBrass')),shade=bounds(points('vellaraLedgerShade'));
const plate=points('vellaraLedgerOpal'),books=bounds(points('vellaraBindings'));
const foot=bounds(points('fabric').filter(v=>v.x<0));
const near=(n,expected)=>assert(Math.abs(n-expected)<.00001,n+' differs from '+expected);
near(foot.min.y,0);near(metal.min.y,.002);
near(metal.min.x,-.3835);near(metal.max.x,-.2385);
near(metal.min.z,.1035);near(metal.max.z,.2485);
near(shade.max.x-shade.min.x,.2286);
near((shade.min.x+shade.max.x)*.5,-.136);
assert(books.max.x<metal.min.x&&metal.max.x<-.2,'foot overlaps books or ledger');
assert(shade.max.y<.528&&shade.min.y>.28&&shade.min.z>.04&&shade.max.z<.4,'shade out of bounds');
const angle=Math.PI/12,projection=plate.map(v=>v.y*Math.cos(angle)-v.z*Math.sin(angle));
near(Math.max(...projection)-Math.min(...projection),.0024);
const glass=meshes.vellaraLedgerShade.material;
assert.equal(glass.envMap,reflection);
assert.equal(meshes.vellaraLedgerBrass.material.envMap,reflection);
const shader={fragmentShader:THREE.ShaderLib.standard.fragmentShader};
glass.onBeforeCompile(shader);
assert('USE_UV' in glass.defines&&shader.fragmentShader.includes('lampFacing'));
assert(meshes.vellaraLedgerOpal.material.emissive.r>.7);
console.log('Little Square lamp: cabinet owner, seating, book and ledger gaps, glass, tilt and shelf clearance passed');
