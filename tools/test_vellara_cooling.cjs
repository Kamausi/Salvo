// node tools/test_vellara_cooling.cjs
// Fit the actual cooling shelf against the installed walls, artwork and flour.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=name=>read('environment/'+name+'.js').toString();
const game=read('game.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const {rooms,build}=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-household','vellara-damage'].map(env),
  // Keep the production allocator and batches but omit unrelated merchandise.
  env('vellara-furnishings').replace('return function vellaraFurnishings(',`
    const nativeFit=fittings;
    fittings=(...args)=>({counter(){},shelves(w,mode,n){
      if(mode==="bread")nativeFit(...args).shelves(w,mode,n);
    }});
    rafters=stairReturn=()=>{};
    return function vellaraFurnishings(`),
  `const MAPID=0,LAMPS=[],MAT={vellaraCrust:{}},vellaraBench={underShelf(){}};
   function vellaraPatterns(){} function vellaraRoomPanel(){}
   RND=()=>{throw Error('shared layout RNG advanced')};
   function build(room,exclude){
     const s=vellaraRoomLayout(room)[0],{items,tables}=vellaraHousehold(room);
     ferroAssembly(room,()=>{
       BK={plain:new Batch(),metal:new Batch(),wood:new Batch()};
       vellaraRoomGallery(s,1,room);
       if(exclude==="art")s.dressing.push({f:s.sides.find(p=>p.f.id==="-z").f,u:-1.59,w:.68});
       BK=Object.fromEntries(['valeTimber','metal','fabric','vellaraCrust'].map(k=>[k,new Batch()]));
       vellaraFurnishings(room,{door:'#936742'},[s],tables,exclude==="flour"?[]:items);
     });
     return BK;
   }
   return {rooms:SalvoRooms,build};`
].join('\n'))(THREE);
const wasm=new WebAssembly.Module(read('assets/sim.wasm'));
let baseline;
for(const opt of [{},{fracture:2},{fracture:3,cascade:1},{fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(wasm).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=rooms.install(X,{map:0,floorplan:rooms.revision,...opt});
  const before=X.sim_checksum(),room=plan.rooms.get(11);
  for(const id of [10,20,21])assert(!build(plan.rooms.get(id)).vellaraCrust.count);
  for(const missing of ['art','flour'])assert(Object.values(build(room,missing)).every(b=>!b.count));
  const batches=build(room),wall=room.parts.find(p=>p.role==='wall'&&p.face==='-z'&&p.x0<18.57&&p.x1>19.25);
  assert(wall);
  const meshes=Object.entries(batches).map(([key,b])=>{
    assert(b.count>0,key);
    const {position:p,bid,normal,color}=b.data;
    for(let i=0;i<b.count;i++){
      const j=3*i,x=p[j],y=p[j+1],z=p[j+2];
      assert.equal(bid[i],plan.destructible?wall.i+1:0,'orphaned '+key);
      assert(x>=18.56&&x<=19.42&&y>1.18&&y<1.58,'outside delivery bay');
      assert(z>=wall.z1-.00001&&z<wall.z1+.15,'projects into lane');
      for(let k=j;k<j+3;k++)assert(Number.isFinite(normal[k]+color[k]));
    }
    const mesh=b.mesh(new THREE.MeshBasicMaterial());
    mesh.name=key;
    return mesh;
  });
  const positions=meshes.map(m=>m.geometry.attributes.position.array);
  baseline??=positions;
  assert.deepEqual(positions,baseline,'fixture varied between layouts');
  const cloth=meshes.find(m=>m.name==='fabric').geometry;
  cloth.computeBoundingBox();
  assert(cloth.boundingBox.min.y<1.30&&cloth.boundingBox.max.z>wall.z1+.144,'missing folded hem');
  const bread=meshes.find(m=>m.name==='vellaraCrust').geometry.attributes.position;
  for(const left of [false,true]){
    const box=new THREE.Box3();
    for(let i=0;i<bread.count;i++)if((bread.getX(i)<18.91)===left)
      box.expandByPoint(new THREE.Vector3().fromBufferAttribute(bread,i));
    assert(box.max.x-box.min.x>.24&&box.max.y-box.min.y>.10);
    assert(Math.abs(box.min.y-cloth.boundingBox.max.y)<.00001,'floating loaf');
    for(const eye of [new THREE.Vector3(23,1.62,14.03),new THREE.Vector3(19,1.62,8.4)]){
      const ray=new THREE.Raycaster(eye,box.getCenter(new THREE.Vector3()).sub(eye).normalize());
      assert.equal(ray.intersectObjects(meshes)[0]?.object.name,'vellaraCrust');
    }
  }
  assert.equal(X.sim_checksum(),before);
  console.log('East bakery',opt.fracture??'static','cascade',opt.cascade??'off','owner',batches.fabric.data.bid[0],'clearance and two seated loaves verified');
}
