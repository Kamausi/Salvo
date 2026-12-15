// Run from the repository root with node tools/test_vellara_returns.cjs.
// Reopen Little Square's native geometry. Check the actual draw data rather
// than trusting the dimensions supplied to the parcel and paper builders.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const text=f=>read(f).toString(),env=k=>text('environment/'+k+'.js'),game=text('game.js');
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const source=[
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-damage','vellara-household',
      'vellara-light','vellara-furnishings','vellara-ledger','vellara-bookseller','vellara-windfall','vellara-returns'].map(env),
  `const MAPID=0, LAMPS=[], SHARED_MATS=new Set(), SUN=new THREE.Vector3(.45,.7,.55);
  let WEATHER=0;
  const std=p=>new THREE.MeshStandardMaterial(p),loadSurfaceTexture=()=>new THREE.Texture();
  const MAT={entryTiles:std({}),fabric:std({}),vellaraBindings:std({}),piazzaVine:std({})};
  function draw(room,occupied=false){
    const layout=vellaraRoomLayout(room),{items}=vellaraHousehold(room);
    if(occupied)items.push({level:0,x0:11,x1:12,z0:-26.3,z1:-26});
    BK=Object.fromEntries(Object.keys(MAT).map(k=>[k,new Batch()]));
    const calls=[];
    const before=Batch.prototype.add;
    Batch.prototype.add=function(geo,m,c,ao){
      const start=this.count;
      before.call(this,geo,m,c,ao);
      if(this!==BK.entryTiles)calls.push({batch:this,geo,start,end:this.count});
    };
    RND=()=>{throw Error("Changed global room seed")};
    try{
      ferroAssembly(room,()=>{
        vellaraSlab(room,"entryTiles",6.82,.018,7.82,9.5,.008,-26,"#f2e9dc",2.24,items);
        vellaraReturns(room,layout,items);
      });
    }finally{Batch.prototype.add=before;}
    const tile=BK.entryTiles.mesh(MAT.entryTiles);
    const relight=vellaraDeckLighting({children:[tile]});
    return {calls,bk:BK,items,tile:tile.geometry.attributes,relight,weather:w=>{WEATHER=w;relight();}};
  }
  ({draw,rooms:SalvoRooms})`
].join('\n');
const {draw,rooms}=vm.runInNewContext(source,{THREE});
const X=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
const plan=rooms.install(X,{map:0,floorplan:rooms.revision,fracture:rooms.fractureVersion(0),cascade:2,bedrooms:1});
const room=plan.rooms.get(15),{calls,bk,items,tile,relight,weather}=draw(room);
const rug=items.find(a=>a.type==='rug'&&!a.level);
const stairs=room.parts.filter(p=>p.role==='step');
const foot=room.routes[0][0];
const bounds=new THREE.Box3(),v=new THREE.Vector3();
let triangles=0;
function extent(batch,start=0,end=batch.count){
  const b=new THREE.Box3();
  for(let i=start;i<end;i++)b.expandByPoint(v.fromArray(batch.data.position,i*3));
  return b;
}
for(const [key,batch] of Object.entries(bk)){
  if(key==='entryTiles')continue;
  const {position,normal,bid,uv}=batch.data;
  for(let i=0;i<batch.count;i++){
    v.fromArray(position,i*3);
    assert(Math.hypot(v.x-foot.x,v.z-foot.z)>1.25,'stair approach');
    assert.equal(bid[i],0,'gravity-bound floor object inherited a destructible step');
    assert(Math.abs(v.fromArray(normal,i*3).length()-1)<.0001,key+' damaged normal');
    for(const t of [uv[2*i],uv[2*i+1]])assert(Number.isFinite(t)&&(key==="fabric"||t>=0&&t<=1),key+' atlas spill');
  }
  triangles+=batch.used/3;
}
const litter=[],scraps=[],drifts=new Map();
const {map,centres}=bk.entryTiles.vellaraRanges[0].windfall;
assert(map.isDataArrayTexture&&map.format===THREE.RGFormat&&map.generateMipmaps);
const {data,width,height,depth}=map.image;
assert.equal(depth,6);
assert.equal(data.byteLength,2*width*height*depth);
for(let j=0;j<depth;j++){
  const at=(x,y)=>2*((j*height+y)*width+x);
  let area=0,soft=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const a=at(x,y);
    if(!x||!y||x===width-1||y===height-1)assert.equal(data[a]+data[a+1],0,'clipped shadow');
    if(data[a+1])area++;
    if(data[a]>15&&data[a]<230)soft++;
  }
  assert(area>250&&soft>100,'missing projected or ambient contact');
}
// Use the finished batch, after the item's random rotation. At least one
// visible texel must agree with each shape in each projection.
function projected(batch,start,end,channel){
  const p=batch.data.position;
  for(let k=start;k<end;k++){
    const h=p[k*3+1]-.017;
    const x=p[k*3]-channel*h*(.45/.7),z=p[k*3+2]-channel*h*(.55/.7);
    for(const [layer,c] of centres.entries()){
      const i=Math.floor(width*(x-c.x+.5)),j=Math.floor(height*(z-c.y+.5));
      if(i<0||i>=width||j<0||j>=height)continue;
      if(data[2*((layer*height+j)*width+i)+channel]>40)return true;
    }
  }
  return false;
}
for(const c of calls){
  const b=extent(c.batch,c.start,c.end);
  // Only the torn pieces of stationery touch the tile directly. The open
  // ledger leaves are held above it by the backing boards and signatures.
  const scrap=c.batch===bk.vellaraAccounts&&c.geo.type==='PlaneGeometry'&&b.min.y<.0171;
  if(c.batch!==bk.piazzaVine&&!scrap){bounds.union(b);continue;}
  if(scrap)scraps.push(c);
  for(const channel of [0,1])assert(projected(c.batch,c.start,c.end,channel),'detached litter shadow');
  const {min,max}=b;
  assert(Math.abs(min.y-.017)<1e-5&&max.y>.022&&max.y<.052,'floating, flat or oversized scatter');
  assert(min.x>room.box.x0+room.thickness+.075&&max.z<room.box.z1-room.thickness-.075,'baseboard');
  assert(max.x<Math.min(...stairs.map(p=>p.x0))-.035,'leaf under riser');
  assert(!items.some(a=>!a.level&&min.x<a.x1&&max.x>a.x0&&min.z<a.z1&&max.z>a.z0),'floor props');
  const door=room.doors.find(d=>d.face==='-x'?max.x<6.8:min.z>-22.8);
  let group;
  if(door){
    const west=door.face==='-x',axis=west?'z':'x';
    const mid=(room.box[axis+'0']+room.box[axis+'1'])/2+door.u;
    assert(min[axis]>mid+door.width/2+.025||max[axis]<mid-door.width/2-.025,'door clipping');
    group=door.face+(min[axis]>mid?'R':'L');
  }else{
    assert(min.x>11&&min.z>-27.2&&max.z<-24.55,'stray litter in approach');
    group=min.z<-26?'parcels':'volume';
  }
  if(!drifts.has(group))drifts.set(group,[]);
  drifts.get(group).push(b);
  litter.push(b);
  if(!scrap){
    const {uv,position:p}=c.geo.attributes;
    assert(p.count>50&&uv.getY(0)<.09&&uv.getY(p.count-1)>.94,'broken stem or vein UVs');
    for(let j=0;j<p.count;j++)assert(c.geo.attributes.normal.getY(j)>.1,'inverted leaf margin');
    assert(Math.max(...c.geo.userData.hearthLight)>1.3,'missing light ribs');
  }
}
assert.equal(scraps.length,3,'loose accounts');
assert.equal(drifts.size,6,'need both sides of each door and both ends of stair pile');
assert(litter.every(b=>!b.intersectsBox(bounds)),'scatter intersects books');
const {min,max}=bounds;
assert(min.x>rug.x1+1.25&&max.x<Math.min(...stairs.map(p=>p.x0))-.035,'rug or stairs');
assert(min.z>-26.65&&max.z<-25.27,'aisle encroachment');
assert(Math.abs(min.y-.017)<.0001&&max.y>.41&&max.y<.47,'floor contact or stack height');
const cover=extent(bk.vellaraCovers);
assert(cover.min.y>.025&&cover.max.y<.079&&cover.max.y-cover.min.y>.006,'missing curved print');
assert(bk.vellaraCovers.data.uv.slice(0,2*bk.vellaraCovers.count).every(t=>t>.001&&t<.499),
  'illustration bleeds past IL MARE atlas tile');
const twine=calls.filter(c=>c.geo.type==='TubeGeometry');
assert(twine.length>=8,'missing twine crossings and bows');
const wrapped=calls.filter(c=>c.geo.type==='BoxGeometry'&&c.batch===bk.vellaraAccounts)
  .map(c=>extent(c.batch,c.start,c.end)).sort((a,b)=>a.min.y-b.min.y);
assert.equal(wrapped.length,3,'expected three parcels');
const standing=calls.filter(c=>c.geo.type==='PlaneGeometry'&&c.batch===bk.vellaraBindings)
  .map(c=>extent(c.batch,c.start,c.end)).filter(b=>b.max.y-b.min.y>.25);
assert.equal(standing.length,5,'binding spines');
assert(Math.abs(wrapped[0].min.y-.017)<.0001&&Math.abs(wrapped[1].min.y-wrapped[0].max.y)<.004,
  'stack must sit on the tile and twine');
assert.equal(standing.filter(b=>Math.abs(b.max.y-wrapped[2].min.y)<.0001).length,2,
  'top parcel needs two supporting books');
const leaves=calls.filter(c=>c.batch===bk.vellaraAccounts&&c.geo.type==='PlaneGeometry'&&!scraps.includes(c))
  .filter(c=>extent(c.batch,c.start,c.end).max.y<.085);
assert.equal(leaves.length,2,'missing ledger leaf');
for(const [i,c] of leaves.entries()){
  const p=c.geo.attributes.position,uv=c.geo.attributes.uv;
  for(let j=0;j<p.count;j++){
    assert(uv.getX(j)>i*.5&&uv.getX(j)<(i+1)*.5,'cropped across gutter');
    assert(c.geo.attributes.normal.getY(j)>.2,'inverted leaf');
  }
}
assert(triangles>5000&&triangles<22000,'geometry budget');
const plain=draw(room,true);
assert.equal(plain.calls.length,0,'occupied space must stay clear');
assert.equal(draw(plan.rooms.get(14)).calls.length,0,'other side of square');
const shadow=tile.tileContact.array,bare=plain.tile.tileContact.array;
assert(shadow.some((t,i)=>t>bare[i]+20),'no contact shade');
for(const [name,group] of drifts){
  assert(group.length>=3&&group.length<=9,'scatter density at '+name);
  const b=group.reduce((box,next)=>box.union(next),new THREE.Box3());
  assert(shadow.some((t,i)=>t>bare[i]+20&&tile.position.getX(i)>b.min.x&&tile.position.getX(i)<b.max.x
    &&tile.position.getZ(i)>b.min.z&&tile.position.getZ(i)<b.max.z),'no tile contact at '+name);
}
const replay=draw(room);
for(const key of ['piazzaVine','vellaraAccounts'])for(const field of ['position','color','uv'])
  assert.deepEqual(replay.bk[key].data[field],bk[key].data[field],key+' changed '+field+' between builds');
const initial=shadow.slice();
weather(1);weather(0);
relight(new Set(stairs.map(p=>p.i)));relight();
assert.deepEqual(shadow,initial,'contacts drifted after restoring stairs');
console.log('Little Square returns:',triangles,'triangles,',litter.length-scraps.length,'fallen leaves,',
  'floor contacts, door and stair clearance, UVs and replay passed');
