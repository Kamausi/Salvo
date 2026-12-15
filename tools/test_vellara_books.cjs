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
  const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx||0,o.ry||0,o.rz||0,'YXZ'))
    .scale(new THREE.Vector3(o.sx||1,o.sy||1,o.sz||1)).setPosition(x,y,z);
  const {position,normal,uv}=g.attributes,v=new THREE.Vector3(),box=new THREE.Box3();
  assert(uv.array.every(t=>t>0&&t<1),'UV outside atlas');
  for(let i=0;i<position.count;i++){
    box.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(m));
    assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.0001);
  }
  parts.push({g,box,yaw:o.ry});
}
function checkFolios(stack){
  assert.equal(stack.length,28,'four ledgers and cover details');
  const angles=new Set();
  for(let j=0;j<4;j++){
    const volume=stack.slice(j*6,j*6+6),[bottom,top,pages,spine]=volume;
    const bounds=new THREE.Box3();
    for(const {box,yaw} of volume){
      bounds.union(box);
      assert.equal(yaw,top.yaw,'part detached from tilted binding');
      assert(box.min.x>.379&&box.max.x<.816&&box.min.z>.05&&box.max.z<.358,'stack leaves counter space');
    }
    angles.add(top.yaw);
    assert(Math.abs(bounds.min.y-j*.036)<1e-6&&Math.abs(bounds.max.y-(j+1)*.036)<1e-6);
    assert(Math.abs(bottom.box.max.y-pages.box.min.y)<1e-6&&Math.abs(top.box.min.y-pages.box.max.y)<1e-6);
    assert(pages.box.min.x>bottom.box.min.x&&pages.box.max.x<top.box.max.x);
    assert((spine.box.max.z>pages.box.max.z)===(j===0||j===3),'incorrect binding direction');
    assert(new Set(pages.g.attributes.uv.array.filter((_,i)=>!(i%2))).size>=19,'flat page grain');
  }
  assert.equal(angles.size,4);
  for(const {box} of stack.slice(24))assert(box.min.y>=.144-1e-6&&box.max.y<.145);
}
const fittings=vm.runInNewContext(rng+'\n'+src+'stock=kit();return fittings;})();\nvellaraFurnishings',
  {THREE,fput,fbox(){},freightMaterial,vellaraAccounts:{lamp:{x:-.311,z:.176},set(){}},vellaraLedgerLamp(f,u,y,z){
    assert.deepEqual([u,y,z],[-.311,0,.176]);
  }});
const templates=new Set();
for(const counter of [false,true])for(const size of [0,.999999]){
  parts=[];
  let calls=0;
  const fit=fittings({},0,0,()=>++calls%3||calls>18?size:(Math.floor(calls/3)-.5)/6);
  if(counter)fit.counter('books');
  else fit.shelves(.56,'books',1);
  assert.equal(calls,counter?26:18,'layout RNG changed');
  if(counter)checkFolios(parts.splice(36));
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
  ...['floorplan','owners','room-finish','vellara-alloy','vellara-ledger','vellara-bookseller','vellara-keepsakes'].map(env),
  env('props').replace(/@@SALVO_ASSET:(assets\/props\/vellara\/ledger-[a-z]+\.bin)@@/g,
    (_,name)=>binary(name).toString('base64')),
  env('vellara-furnishings').replace('if(trade>=0)stairReturn(room,trade);','')
    .replace('const bays=wallSpace(storey);','const bays=wallSpace(storey);switchBatches();')
    .replace('const ok=(p&&bays.find','continue;const ok=(p&&bays.find'),
  `const MAPID=0,WEATHER=0,LAMPS=[],SHARED_MATS=new Set(),SHARED_TEX=new Set(),WET_MATS=new Set();
   const MAT={metal:{}},reflection=new THREE.Texture();
   const canvasTex=(w,h,draw)=>{
     draw({createImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}},w,h);
     return new THREE.Texture();
   };
   function loadSurfaceTexture(){return new THREE.Texture();}
   function reliefFor(){return 0;}
   function shopFinish(m,gain,site){if(site!=="bookseller")throw Error("wrong room reflection");m.envMap=reflection;m.envMapIntensity=gain;}
   function wetInject(){} function vellaraPatterns(){}
   function freightMaterial(key){
     if(!BK[key])BK[key]=new Batch();
   }
   let meshes;
   function batches(){
     return Object.fromEntries(['vellaraBindings','plain','fabric','metal','valeTimber'].map(k=>[k,new Batch()]));
   }
   function harvest(){
     return Object.fromEntries(Object.entries(BK).map(([name,b])=>[name,b.mesh(MAT[name]||new THREE.MeshBasicMaterial())]));
   }
   function switchBatches(){meshes=harvest();BK=batches();}
   function build(X){
     const plan=SalvoRooms.install(X,{map:0,floorplan:SalvoRooms.revision,
       fracture:SalvoRooms.fractureVersion(0),cascade:1});
     const room=plan.rooms.get(15),floor=vellaraRoomLayout(room)[0];
     const approach=floor.sides.find(s=>s.f.id==="+z");
     const apron=approach.runs(0,floor.rail+.034,.119,false,true);
     if(!apron.some(([a,z])=>a< -3.318&&z< -1.218&&z> -1.22))
       throw Error('wainscot stops before corner or reaches the door');
     const cabinet=room.parts.find(p=>p.role==='cabinet'&&p.y0===floor.floor);
     const {f}=floor.sides.find(s=>s.f.id===cabinet.face);
     floor.dressing=[{f:floor.sides.find(s=>s.f.id==='-z').f,u:0,w:.9428}];
     BK=batches();
     // Keep the bevelled cover ranges in the real timber batch. Filtering
     // by position would silently discard an overhanging or shifted board.
     const boardRanges=[],append=BK.valeTimber.add;
     BK.valeTimber.add=function(g,...args){
       const start=this.count;
       append.call(this,g,...args);
       if(g.type==='ExtrudeGeometry')boardRanges.push([start,this.count]);
     };
     const deskFace={...f,cx:(cabinet.x0+cabinet.x1)/2-.2*f.nx,cz:(cabinet.z0+cabinet.z1)/2-.2*f.nz};
     ferroAssembly(room,()=>{
       FerroOwners.withId(cabinet.i+1,()=>vellaraAccounts.desk(deskFace,cabinet.h,'#ffffff'));
       vellaraFurnishings(room,{door:'#745331'},[floor]);
     });
     const display=harvest(),wall=room.parts.find(p=>p.role==='wall'&&p.face==='-z');
     clearPropSources();
     return {signWall:room.parts.find(p=>p.role==="wall"&&p.face==="+z"&&p.x0>10),wall,display,cabinet,f,meshes,boardRanges,reflection,finishes:ledgerLampParts};
   }
   build`
].join('\n'),{THREE,atob,mixHex:c=>c});
const X=new WebAssembly.Instance(new WebAssembly.Module(binary('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
const {signWall,wall,display,cabinet,f,meshes,boardRanges,reflection,finishes}=build(X);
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
const plate=points('vellaraLedgerOpal'),bindings=points('vellaraBindings');
const books=bounds(bindings.filter(v=>v.x<0)),stack=bounds(bindings.filter(v=>v.x>0));
assert(stack.min.x>.379&&stack.max.x<.816&&stack.min.z>.05&&stack.max.z<.358);
assert(Math.abs(stack.min.y)<1e-6&&stack.max.y>.144&&stack.max.y<.145);
const foot=bounds(points('fabric').filter(v=>v.x<0));
const near=(n,expected)=>assert(Math.abs(n-expected)<.00001,n+' differs from '+expected);
near(foot.min.y,0);near(metal.min.y,.002);
near(metal.min.x,-.3835);near(metal.max.x,-.2385);
near(metal.min.z,.1035);near(metal.max.z,.2485);
near(shade.max.x-shade.min.x,.2286);
near((shade.min.x+shade.max.x)*.5,-.136);
assert(books.max.x<metal.min.x,'foot overlaps books');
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

const page=points('vellaraAccounts'),ink=points('vellaraInk');
const account=meshes.vellaraAccounts.geometry.attributes;
const open=bounds(page),well=bounds(ink);
// Match the stock limits in ledger-lamp/drawing.py against the transformed
// cover, printed sheet and signature vertices, in the counter's own frame.
const timber=points('valeTimber'),signatures=bounds(points('plain'));
assert.equal(boardRanges.length,2);
const board=bounds(boardRanges.flatMap(([a,b])=>timber.slice(a,b)));
near(board.min.x,-.201);near(board.max.x,.201);
near(board.min.z,.138);near(board.max.z,.374);
near(board.min.y,0);near(board.max.y,signatures.min.y);
near(open.min.x,-.1946);near(open.max.x,.1946);
near(board.min.x-metal.max.x,.0375);near(open.min.x-metal.max.x,.0439);
near(open.max.y,.042375);
assert(signatures.max.y<=open.max.y&&signatures.min.x>=board.min.x&&signatures.max.x<=board.max.x,
  'page block exceeds the ledger clearance envelope');
assert(open.min.x>-.203&&open.max.x<.203&&well.min.x>open.max.x&&well.max.x<.379);
assert(open.min.z>=.137&&open.max.z<=.375&&open.min.y>.013&&open.max.y<.054);
assert(open.max.y-open.min.y>.015,'sheets lost their curvature');
near(well.min.y,0);
const gutter=[],crests=[];
for(const [i,v] of page.entries()){
  const u=account.uv.getX(i),t=account.uv.getY(i);
  assert(u>0&&u<1&&t>0&&t<1);
  assert.equal(Math.sign(u-.5),Math.sign(v.x),'atlas side swapped');
  assert(Math.abs(u-(v.x>0?.75:.25)-(v.x-(v.x>0?.0976:-.0976))*.494/.194)<.0001,'mirrored page');
  assert(Math.abs(v.z-.256)<.0001||Math.sign(t-.5)===Math.sign(.256-v.z),'entries upside down');
  if(Math.abs(v.x)<.001)gutter.push(account.color.getX(i));
  if(Math.abs(v.x)>.05&&Math.abs(v.x)<.14)crests.push(account.color.getX(i));
}
assert(Math.max(...gutter)<Math.min(...crests),'missing crease shadow');
assert.equal(meshes.vellaraInk.material.envMap,reflection);
assert.equal(require('node:crypto').createHash('sha256').update(binary('assets/props/vellara/accounts.webp')).digest('hex'),
  '75b7961048dbea358ed722ac311cbd298eef8acb2bfd2a023e36da18401f3f26');
console.log('Account spread, inkstand, cabinet ownership, upright entries, sheet clearance and gutter shadow passed');

// The case must stay on the rear plaster panel and separate from the desk.
// Check every vertex, including the guard, title holders and freestanding books.
const limits=new THREE.Box3(),quadrants=new Set();
let samples=0,plateVertices=0,cards=0;
const signBounds=new THREE.Box3();
for(const [name,mesh] of Object.entries(display)){
  if(!mesh)continue;
  const {position:p,uv,bid,normal,color}=mesh.geometry.attributes;
  for(let i=0;i<p.count;i++){
    const v=new THREE.Vector3().fromBufferAttribute(p,i);
    if(v.z>-23){
      assert.equal(bid.getX(i),signWall.i+1,name+' detached from exit wall');
      signBounds.expandByPoint(v);
      if(name==='vellaraLetterpress'){
        assert(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>.625&&uv.getY(i)<1);
        assert(normal.getZ(i)<-.999,'front of sign faces out of shop');
        assert(v.z< -22.2004,'enamel occluded by rolled front edge of the casting');
        plateVertices++;
      }
      continue;
    }
    if(name==='vellaraLetterpress'){
      assert(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<.625);
      cards++;
    }
    assert.equal(bid.getX(i),wall.i+1,name+' detached from wall');
    assert(Number.isFinite(uv.getX(i)+uv.getY(i)+color.getX(i)+color.getY(i)+color.getZ(i)));
    near(new THREE.Vector3().fromBufferAttribute(normal,i).length(),1);
    if(name==='vellaraCovers'){
      const tile=Number(uv.getX(i)>.5)+2*Number(uv.getY(i)<.5);
      assert.equal(tile,Math.floor((v.x-10.794)/.309+2));
      quadrants.add(tile);
    }
    samples++;
    limits.expandByPoint(v);
  }
}
assert(plateVertices>=8&&cards===9*4,'enamel, seven order labels and two addresses');
assert(signBounds.min.x>10.718&&signBounds.max.x<12.717&&signBounds.min.y>1.5&&signBounds.max.y<2.31);
assert(signBounds.min.z>-22.22&&signBounds.max.z< -22.179,'sign reaches into passage');
assert.equal(quadrants.size,4,'missing display cover');
assert(limits.min.x>10.0744&&limits.max.x<11.509,'display clips art or damaged plaster');
assert(limits.min.z>-29.82&&limits.max.z<-29.55,'display outside the wall strip');
assert(limits.min.y>.41&&limits.max.y<2.088);
const top=meshes.valeTimber.geometry.attributes;
let warm=0,contact=0;
for(const [i,v] of timber.entries()){
  if(Math.abs(v.y)>1e-5)continue;
  if(Math.hypot(v.x+.311,v.z-.176)<.052)contact=Math.max(contact,top.color.getX(i));
  if(Math.hypot(v.x+.155,v.z-.087)<.03)warm=Math.max(warm,top.color.getX(i)-top.color.getZ(i));
}
assert(warm>.5&&contact>0&&contact<.68,'missing opal pool or lamp foot shadow');
console.log('Little Square display:',samples,'vertices, four covers, wall clearance, warm pool and foot contact passed');
