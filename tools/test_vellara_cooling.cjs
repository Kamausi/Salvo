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
   function vellaraDuck(){}
   function freightMaterial(plate,w,h,paint){
     if(plate==="vellaraDuck"&&w===1024&&h===512&&paint===vellaraDuck)return;
     if(plate!=="vellaraBuoni"||w!==1024||h!==1024)throw Error("Wrong paper");
     const text=[];
     paint({beginPath(){},moveTo(){},lineTo(){},stroke(){},save(){},restore(){},rotate(){},
       scale(){},translate(){},strokeRect(){},fillRect(){},fillText(s){text.push(s)},
       getImageData:()=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}},w,h);
     if(!text.includes("BUONI  RITIRATI")||text.filter(t=>t==="PANE").length!==18||
        text.filter(t=>t==="FORNO   N.  3").length!==3)throw Error("Missing coupon marks");
     BK[plate]=new Batch();
   }
   function vellaraPatterns(){} function vellaraRoomPanel(){}
   RND=()=>{throw Error('shared layout RNG advanced')};
   const nativeAdd=Batch.prototype.add;
   Batch.prototype.add=function(geo,m,...args){
     if(this===BK.vellaraCrust) this.baked=(this.baked||[]).concat({geo,m:m.clone()});
     nativeAdd.call(this,geo,m,...args);
   };
   function build(room,exclude){
     const s=vellaraRoomLayout(room)[0],{items,tables}=vellaraHousehold(room);
     ferroAssembly(room,()=>{
       BK={plain:new Batch(),metal:new Batch(),wood:new Batch()};
       vellaraRoomGallery(s,1,room);
       if(exclude==="art")s.dressing.push({f:s.sides.find(p=>p.f.id==="-z").f,u:-1.59,w:.68});
       BK=Object.fromEntries(['valeTimber','metal','vellaraDuck','vellaraCrust'].map(k=>[k,new Batch()]));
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
      assert(x>=18.56&&x<=19.42&&y>1.18&&y<2.11,'outside delivery bay');
      assert(z>=wall.z1-.00001&&z<wall.z1+.15,'projects into lane');
      for(let k=j;k<j+3;k++)assert(Number.isFinite(normal[k]+color[k]));
    }
    const mesh=b.mesh(new THREE.MeshBasicMaterial());
    mesh.name=key;
    return mesh;
  });
  const positions=meshes.map(m=>m.geometry.attributes.position.array);
  if(!baseline)support(batches.vellaraCrust.baked);
  baseline??=positions;
  assert.deepEqual(positions,baseline,'fixture varied between layouts');
  const cloth=meshes.find(m=>m.name==='vellaraDuck').geometry;
  const uv=cloth.attributes.uv;
  for(let i=0;i<uv.count;i++)assert(uv.getY(i)>.2&&uv.getY(i)<1,'linen runs into luggage stamp');
  cloth.computeBoundingBox();
  assert(cloth.boundingBox.min.y<1.30&&cloth.boundingBox.max.z>wall.z1+.144,'missing folded hem');
  const paper=meshes.find(m=>m.name==='vellaraBuoni').geometry;
  paper.computeBoundingBox();
  const bounds=paper.boundingBox;
  assert(bounds.min.y>1.75&&bounds.max.y<=2.11&&bounds.min.z>=wall.z1+.002,'tally touches wall or bread');
  assert(bounds.max.z>wall.z1+.025&&bounds.max.z<wall.z1+.031,'lost free corner');
  assert.equal(paper.attributes.position.count,19*23+3*15*7,'sheet and three separate strips');
  const {position:bread,uv2:score,color}=meshes.find(m=>m.name==='vellaraCrust').geometry.attributes;
  // Batching must preserve each cut and keep the light colour independent.
  assert.deepEqual(score.array,Float32Array.from(batches.vellaraCrust.baked.flatMap(
    ({geo})=>Array.from(geo.attributes.uv2.array))));
  assert(color.array.every(v=>v>0&&v<2),'overbright baked highlights');
  for(const {geo} of batches.vellaraCrust.baked.slice(2)){
    const {uv}=geo.attributes;
    for(let i=0;i<=geo.parameters.widthSegments;i++){
      assert.equal(uv.getX(i),uv.getX(0),'grain pinched into the crown');
      assert.equal(uv.getY(i),uv.getY(0));
    }
  }
  for(const left of [false,true]){
    const box=new THREE.Box3();
    for(let i=0;i<bread.count;i++)if((bread.getX(i)<18.91)===left)
      box.expandByPoint(new THREE.Vector3().fromBufferAttribute(bread,i));
    assert(box.max.x-box.min.x>.24&&box.max.y-box.min.y>.10);
    assert(Math.abs(box.min.y-cloth.boundingBox.max.y-.009)<.00001,'floating loaf');
    for(const eye of [new THREE.Vector3(23,1.62,14.03),new THREE.Vector3(19,1.62,8.4)]){
      const ray=new THREE.Raycaster(eye,new THREE.Vector3(18.91+(left?-.068:.067),1.55,7.256).sub(eye).normalize());
      assert.equal(ray.intersectObjects(meshes)[0]?.object.name,'vellaraCrust');
    }
  }
  assert.equal(X.sim_checksum(),before);
  console.log('East bakery',opt.fracture??'static','cascade',opt.cascade??'off','owner',batches.vellaraDuck.data.bid[0],'clearance and six seated loaves and coupon slips verified');
}

function support(baked){
  const food=baked.map(({geo,m})=>new THREE.Mesh(
      geo.clone().applyMatrix4(m),new THREE.MeshBasicMaterial({side:THREE.DoubleSide})));
  assert.equal(food.length,6);
  for(const row of [food.slice(0,2),food.slice(2)]){
    const box=row.map(obj=>new THREE.Box3().setFromObject(obj));
    for(let i=1;i<row.length;i++)assert(!box[i-1].intersectsBox(box[i]),'sideways intersection in tray');
  }
  // Probe both surfaces. The lowest signed gap comes from the largest
  // overlap of their silhouettes projected onto the horizontal plane.
  function gap(a,b,dir){
    const shaft=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,dir,0));
    const p=a.geometry.attributes.position;
    let min=Infinity;
    for(let i=0;i<p.count;i++){
      shaft.ray.origin.fromBufferAttribute(p,i);
      shaft.ray.origin.y-=dir*.35;
      const nearest=shaft.intersectObject(b)[0];
      if(nearest)min=Math.min(min,nearest.distance-.35);
    }
    return min;
  }
  for(let i=2;i<6;i++){
    const upper=food[i],lower=food[i<4?0:1];
    const clearance=Math.min(gap(lower,upper,1),gap(upper,lower,-1));
    assert(Math.abs(clearance)<.00005,"Gap under roll "+i+" of "+clearance);
  }
}
