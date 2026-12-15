// node tools/test_vellara_sieves.cjs
// Sweep the actual stair rail and its supports against both peel shafts.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=read('game.js').toString();
const line=s=>game.split('\n').find(row=>row.startsWith(s));
const env=n=>read('environment/'+n+'.js').toString();
let fixture,record,texture=false;
function freightMaterial(name,w,h,paint,relief,metal,roughness){
  assert.equal(name,'vellaraSieve');
  if(texture)return;
  assert(relief>0&&roughness>.7&&metal<.1);
  const image={data:new Uint8ClampedArray(w*h*4)};
  paint({createImageData:()=>image,putImageData(){},beginPath(){},moveTo(){},lineTo(){},
    stroke(){},fillRect(){}},w,h);
  const values=[];
  for(let j=0;j<512;j+=17)for(let i=0;i<512;i+=7)values.push(image.data[(j*w+i)*4]);
  assert(Math.max(...values)-Math.min(...values)>145,'missing wire texture');
  const mean=values.reduce((a,b)=>a+b)/values.length;
  assert(mean>155&&mean<205,'sieve cloth should read grey at a distance');
  texture=true;
}
function submit(owner,m,g,f,x,y,z,c,o={}){
  const {position,normal,uv}=g.attributes;
  const {rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}=o;
  const transform=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));
  transform.scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y,z);
  const bounds=new THREE.Box3(),v=new THREE.Vector3();
  for(let i=0;i<position.count;i++)bounds.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(transform));
  const {min,max}=bounds;
  if(!fixture){
    if(f.id===record.room.edge&&min.y<.94&&max.y>.28)record.obstacles.push(bounds);
    return;
  }
  assert.equal(f.id,record.room.edge);
  if(record.room.roof){
    const p=record.room.parts.find(p=>p.i===owner-1);
    assert(p&&p.role==='wall'&&p.face===f.id,'wrong wall owner');
  }else assert.equal(owner,0);
  assert(min.z>=-1e-6&&max.z<=.105,'projection into walking lane');
  assert(min.x>=record.foot+.045&&max.x<f.W/2-.04,'crossing stair or corner');
  assert(min.y>.25&&max.y<2.28);
  if(min.y<.94){
    assert(g.type==='LatheGeometry');
    const lower=new THREE.Box3();
    for(let i=0;i<position.count;i++)if(position.getY(i)<=.94)
      lower.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(transform));
    assert(lower.min.z>.009&&lower.max.z<.031);
    for(const b of record.obstacles)
      assert(!b.intersectsBox(lower),'shaft strikes the handrail');
    record.handles.push(bounds);
  }
  if(m!=='vellaraSieve')return;
  assert(uv.array.every(v=>Number.isFinite(v)&&v>0&&v<1));
  assert(normal.array.every(Number.isFinite));
  const light=g.userData.hearthLight;
  assert(light.length===position.count&&light.every(v=>v>0&&Number.isFinite(v)));
  if(g.type==='RingGeometry'){
    assert(Math.min(...light)<.34&&Math.max(...light)>1,'missing rim shadows');
    let radius=0;
    for(let i=0;i<position.count;i++){
      radius=Math.max(radius,Math.hypot(position.getX(i),position.getY(i)));
      assert(uv.getX(i)<.5,'wire samples timber');
    }
    record.screens.push({bounds,radius,x,y,z});
  }else if(g.type==='ExtrudeGeometry')record.blades.push(bounds);
  else if(g.type==='ShapeGeometry')record.caps++;
  else if(g.type==='LatheGeometry'&&min.y>.94){
    // Unroll the actual profile. A single closed tube has no lap.
    let angle,span=0,inner=Infinity,outer=0;
    for(let i=0;i<position.count;i++){
      const a=position.getX(i),b=position.getZ(i),r=Math.hypot(a,b);
      const next=Math.atan2(a,b);
      if(i)span+=Math.atan2(Math.sin(next-angle),Math.cos(next-angle));
      angle=next;inner=Math.min(inner,r);outer=Math.max(outer,r);
      assert(uv.getX(i)>.5&&uv.getY(i)>.8125,'hoop samples the wrong grain');
    }
    const lap=(span-2*Math.PI)*inner;
    assert(lap>.04&&lap<.09,'missing or excessive beech overlap');
    assert(outer-inner<.011,'thick rim');
    record.hoops.push({bounds,x,y,inner,angle});
  }
}
function checkRack(count){
  const {screens,hoops,handles,blades,obstacles}=record;
  assert.equal(screens.length,count);assert.equal(hoops.length,count*2);
  assert.equal(record.caps,count*4);
  assert.equal(handles.length,count?2:0);assert.equal(blades.length,handles.length);
  if(!count)return;
  assert(obstacles.length>4,'rail not exercised');
  for(const [i,s] of screens.entries()){
    if(i)assert(s.bounds.min.x>screens[i-1].bounds.max.x+.03);
    const pair=hoops.filter(h=>Math.hypot(h.x-s.x,h.y-s.y)<1e-6);
    assert.equal(pair.length,2,'screen missing its reinforcing hoop');
    const [band,rim]=pair.sort((a,b)=>a.bounds.max.z-b.bounds.max.z);
    const depth=band.bounds.max.z-band.bounds.min.z;
    assert(depth>.039&&depth<.051&&Math.cos(band.angle-rim.angle)<0,'stagger the joints');
    assert(band.bounds.min.z<s.z&&s.z<rim.bounds.min.z,'screen not behind rim');
    assert(s.radius>=band.inner&&s.radius<band.inner+.002,'mesh not trapped');
  }
  for(const [i,b] of blades.entries()){
    assert(b.intersectsBox(handles[i]),'detached shaft');
    assert(b.max.x-b.min.x>.215&&b.max.x-b.min.x<.27);
    if(!i)assert(Math.abs(b.max.y-handles[i].min.y-1.845)<.001,'long peel scale');
  }
}
const {rooms,inspect}=vm.runInNewContext([
  line('function rng32('),line('const fpoint ='),line('function face(id,'),line('const hash3 ='),
  game.slice(game.indexOf('function facesOf('),game.indexOf('function fbox(')),
  ...['floorplan','owners','room-finish','vellara-sieves'].map(env),
  `let CUR_BID=0;
   function fput(...args){submit(CUR_BID,...args);}
   function fbox(m,f,x,y,z,w,h,d,c,o){fput(m,new THREE.BoxGeometry(w,h,d),f,x,y,z,c,o);}
   function inspect(room){
     vellaraStairWorkshop=(room,f,foot,dir,base)=>{
       mark(foot);
       if(vellaraSieves(room,f,foot,dir,base)!==[10,11].includes(room.id))
         throw Error('Incorrect bakery selection');
     };
     ferroAssembly(room,()=>vellaraRoomStairs(room,vellaraRoomLayout(room)[0],'#445566'));
   }
   ({rooms:SalvoRooms,inspect})`
].join('\n'),{THREE,MAPID:0,LAMPS:[],submit,freightMaterial,
  MAT:{vellaraDistemper:new THREE.MeshStandardMaterial()},BK:{vellaraDistemper:{}},
  mark(foot){record.foot=foot;fixture=true;}});
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
for(const fracture of [undefined,2,rooms.fractureVersion(0)]){
  sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(1123,0,1,1,30);
  const plan=rooms.install(sim,{map:0,fracture,floorplan:rooms.revision}),sum=sim.sim_checksum();
  for(const id of [10,11,20,21]){
    fixture=false;
    record={room:plan.rooms.get(id),obstacles:[],screens:[],handles:[],blades:[],hoops:[],caps:0};
    inspect(record.room);
    checkRack(id<12?3:0);
  }
  assert.equal(sim.sim_checksum(),sum);
}
console.log('Bakers’ Row sieve mounts, mesh, peel clearance, stairs and replay layouts passed');
