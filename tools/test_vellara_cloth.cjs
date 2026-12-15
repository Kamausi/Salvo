// Exercise Old Town windows, washing lines, wall fittings and draw buffers offline.
// node tools/test_vellara_cloth.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const game=read('game.js');
const between=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const world=[], material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});
const MAT={wood:material,metal:material};
// Record the native weave before secondary stains and letterpress. No browser
// canvas is required to run the actual per-pixel fabric painters.
function canvasTex(width,height,paint){
  let image;
  const labels=[];
  paint({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:im=>{image=im;},
    fillText:(text,x,y,w)=>labels.push([x,y,w]),
    fillRect(){},createRadialGradient:()=>({addColorStop(){}})
  },width,height);
  assert.equal(image.width,width);
  assert.equal(image.height,height);
  image.labels=labels;
  return new THREE.CanvasTexture(image);
}
const {cloth,rooms,build,ferroAssembly,facesOf,vellaraRoomLayout,vellaraWainscot,
  vellaraDrain,BK,Batch,vellaraDuck,vellaraGingham}=vm.runInNewContext([
  ...['const DUMMY =','const _v =','const smooth =','const AOF =','const COLC =','function lin(',
    'let CUR_BID =','const IDENT =','const LAUNDRY =','const pick =','function rng32(']
    .map(prefix=>game.split('\n').find(l=>l.startsWith(prefix))),
  between('class Batch {','// deterministic randomness'),
  between('function face(id,','const FLOWERS ='),
  ...['floorplan','owners','cloth','vellara-curtains','room-finish','old-town','piazza',
    'vellara-baggage','vellara-cellar'].map(f=>read('environment/'+f+'.js')),
  `let RND,floorplan;
   function build(plan){
     floorplan=plan;RND=rng32(7);
     for(const key of ['wood','metal','valeTimber','vellaraStone'])BK[key]=new Batch();
     for(const room of plan.rooms.values()){
       ferroAssembly(room,()=>{
         for(const {sides,floor} of vellaraRoomLayout(room))
           for(const {f,bays} of sides)for(const d of bays)
             if(!d.door)vellaraRoomWindow(f,d,'#987654',floor);
       });
     }
     vellaraWashing();
     SalvoCloth.batch();
   }
   ({cloth:SalvoCloth,rooms:SalvoRooms,build,ferroAssembly,facesOf,vellaraRoomLayout,
     vellaraWainscot,vellaraDrain,BK,Batch,vellaraDuck,vellaraGingham})`
].join('\n'),{THREE,Math,canvasTex,loadSurfaceTexture:()=>new THREE.Texture(),WORLD_EXTRA:world,LAMPS:[],MAT,SHARED_TEX:new Set(),SHARED_MATS:new Set(),
  std:options=>new THREE.MeshStandardMaterial({vertexColors:true,...options})});
const sim=new WebAssembly.Module(fs.readFileSync(path.join(__dirname,'../src/assets/sim.wasm')));
function layout(fracture){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  return rooms.install(X,{map:0,fracture,floorplan:rooms.revision});
}
const plan=layout(rooms.fractureVersion(0));
// Shop 16's full-width cornice used to fall with the perpendicular wall,
// leaving a 6.64 m strip in mid-air. Check the actual vertex ownership on
// every wall, including both possible return positions of each downpipe.
let drains=0,trimVertices=0;
for(const key of ['plaster','wood','metal','vellaraStone','vellaraDistemper','valeTimber'])BK[key]=new Batch();
for(const room of plan.rooms.values())ferroAssembly(room,()=>{
  const walls=new Map(room.parts.filter(p=>p.role==='wall').map(p=>[p.i+1,p]));
  for(const floor of vellaraRoomLayout(room))for(const side of floor.sides){
    const before=Object.values(BK).map(b=>b.count);
    vellaraWainscot(room,side,floor,'#aabbcc','#ffeedd');
    for(const [k,b] of Object.values(BK).entries()){
      const {position:v,bid}=b.data;
      for(let i=before[k];i<b.count;i++){
        const p=walls.get(bid[i]);
        assert.equal(p?.face,side.f.id,'trim attached to another wall or slab');
        const axis=side.f.nx?'z':'x',u=v[3*i+(axis==='z'?2:0)];
        assert(u>=p[axis+'0']-.0001&&u<=p[axis+'1']+.0001,'trim crosses a wall joint');
        trimVertices++;
      }
    }
  }
  for(const f of facesOf(room.box))for(const sign of [-1,1]){
    const first=BK.metal.count;
    vellaraDrain(f,sign*(f.W/2-.2),room.box.h);
    const ids=new Set(BK.metal.data.bid.subarray(first,BK.metal.count));
    assert.equal(ids.size,1,'pipe, collector and clamps have different supports');
    assert.equal(walls.get([...ids][0])?.face,f.id,'drain suspended from roof or another wall');
    drains++;
  }
});
assert(trimVertices>0&&drains===8*plan.rooms.size,'wall fittings were not exercised');
build(plan);
const sheets=world.filter(m=>m.userData.salvoCloth);
const owners=m=>m.userData.partIds??(m.userData.partId!==undefined?[m.userData.partId]:[]);
const cables=world.filter(m=>m.name==='Vellara / clothesline');
const two=cables.filter(m=>owners(m).length===2);
assert.equal(two.length,25,'every span needs two owners for the cable and any pegs');
for(const m of world){
  for(const id of owners(m))assert(plan.shellIds.has(id),'support outside the installed layout');
}
for(const m of cables)assert(sheets.some(s=>owners(s).join()===owners(m).join()),
  'hardware left hanging after a structural failure');
const coords=m=>m.geometry.attributes.position.array;
const initial=sheets.map(m=>coords(m).slice());
const near={x:0,y:0,z:0}, far={x:100,y:0,z:100};
function step(n,rate,player){for(let i=0;i<n;i++)cloth.update(1/rate,player);}
step(1,60,far);
sheets.forEach((m,i)=>assert.deepEqual(coords(m),initial[i],'distant fabric advanced'));
cloth.rewind();
step(4,60,near);
const moved=sheets.map(m=>coords(m).slice());
cloth.rewind();
step(2,30,near);
sheets.forEach((m,i)=>assert.deepEqual(coords(m),moved[i],'render cadence changed shape'));
cloth.rewind();
// Check the entire clear width, including the edges outside the portal
// probe's safety margin. All vertices of a panel must stay on the same
// side, so even the interiors of triangles are clear of the opening.
const windows=[];
for(const room of plan.rooms.values())for(const {floor,sides} of vellaraRoomLayout(room)){
  for(const {f,bays} of sides)for(const hole of bays){
    if(!hole.door)windows.push({f,hole,floor,sides:new Set(),walls:room.parts
      .filter(p=>p.role==='wall'&&p.face===f.id).map(p=>p.i)});
  }
}
function curtain(m,k,cols,start){
  assert.equal(m.material,MAT.vellaraVoile);
  const [owner]=owners(m);
  const bay=windows.find(w=>w.walls.includes(owner)&&
    Math.abs(w.hole.top+.106-start[3*k+1])<.001);
  assert(bay,'panel is supported by a different wall');
  const {f,hole,floor}=bay;
  const along=(v,i)=>(v[i]-f.cx)*f.tx+(v[i+2]-f.cz)*f.tz-hole.u;
  const sign=Math.sign(along(start,k*3));
  bay.sides.add(sign);
  const hem=k+cols*16;
  const breadth=i=>Math.abs(along(start,3*i)-along(start,3*(i+cols-1)));
  assert(breadth(k+cols*9)<.7*breadth(k),'tieback did not gather the folds');
  assert(breadth(hem)>breadth(k),'hem did not flare');
  for(let i=hem;i<hem+cols;i++)
    assert(start[i*3+1]-floor<.072,'drape stops above the baseboard');
  const p=coords(m);
  function clear(){
    for(let i=3*k;i<3*(hem+cols);i+=3){
      assert(p[i+1]>=floor+.007,'panel through the floor');
      assert(along(p,i)*sign>hole.width*.5,'curtain inside window');
      const depth=(p[i]-f.cx)*f.nx+(p[i+2]-f.cz)*f.nz;
      assert(depth>.031&&depth<.27,'drape buried in trim or overhanging a walkway');
    }
  }
  clear();
  const vantage={x:start[3*hem]+.18*f.nx,y:floor,z:start[3*hem+2]+.18*f.nz};
  step(7,60,vantage);
  clear();
  cloth.impulse({...vantage,y:floor+.33},1.4,5);
  step(11,60,far);
  clear();
  cloth.rewind();
}
const pos=new THREE.Vector3();
let tied=0,banners=0,laundry=0;
for(const [i,m] of sheets.entries()){
  const {position,normal,uv,color,bid}=m.geometry.attributes;
  assert.equal(bid,undefined,'fabric was copied into falling masonry');
  assert.equal(position.usage,THREE.DynamicDrawUsage);
  assert.equal(normal.usage,THREE.DynamicDrawUsage);
  assert(Math.min(...color.array)>0);
  const p=coords(m),start=initial[i];
  for(let k=0;k<position.count;){
    // Each pattern starts with a complete UV.y=1 seam.
    let cols=0;
    while(uv.getY(k+cols)===1)cols++;
    const rows=Math.round(1/(1-uv.getY(k+cols)));
    if(rows===16){
      tied++;
      assert.equal(owners(m).length,1);
      curtain(m,k,cols,start);
    }
    else if(rows===4)banners++;
    else {assert.equal(rows,6);laundry++;}
    const end=k+cols*(rows+1);
    if(k===0){
      pos.fromBufferAttribute(position,cols*rows);
      cloth.impulse({x:pos.x+.16,y:pos.y-.09,z:pos.z+.23},1,4);
      cloth.update(0,far);
      assert.deepEqual(p,start,'impulse advanced a paused scene');
      step(2,60,far);
      assert.notDeepEqual(p,start,'impact did not wake affected fabric');
    }
    for(let j=k;j<end;j++){
      if(uv.getY(j)===1 || (rows===16&&uv.getY(j)===.4375))
        assert.deepEqual(p.slice(3*j,3*j+3),start.slice(3*j,3*j+3),'pin drift');
      assert(m.geometry.boundingSphere.containsPoint(pos.fromBufferAttribute(position,j)));
      assert(Math.abs(pos.fromBufferAttribute(normal,j).length()-1)<.0001,'invalid normal');
      if(rows===16){
        const tangentX=Math.abs(start[3*k]-start[3*(k+cols-1)])>.1;
        const side=3*j+(tangentX?0:2),depth=3*j+(tangentX?2:0);
        assert(Math.abs(p[side]-start[side])<.02301,'fold crossed a jamb');
        assert(Math.abs(p[depth]-start[depth])<.10501,'curtain left its reveal');
      }
    }
    k=end;
  }
  m.visible=false;
  const frozen=p.slice();
  cloth.update(1/60,near);
  assert.deepEqual(p,frozen,'removed support kept simulating');
  m.visible=true;
  cloth.rewind();
  assert.deepEqual(p,start,'replay retained damage');
}
assert.equal(tied,56,'window dressing missing');
for(const bay of windows)assert.equal(bay.sides.size,2,'missing a curtain');
const voile=MAT.vellaraVoile;
assert(voile.transparent&&!voile.depthWrite&&voile.side===THREE.DoubleSide);
const duck=canvasTex(1024,512,vellaraDuck).image;
const checked=canvasTex(512,512,vellaraGingham).image;
assert.deepEqual(duck.labels,[[256,478,444],[768,478,444]],'luggage label atlas moved');
assert(checked.data[4*(80*checked.width+80)+1]>checked.data[1]+100,'missing red-on-red check');
for(const image of [duck,checked,MAT.vellaraLinen.map.image,voile.map.image]){
  const {width,height,data}=image;
  assert(Math.min(width,height)>=512);
  let warp=0,weft=0;
  for(let y=32;y<96;y++)for(let x=32;x<96;x++){
    const i=4*(x+y*width);
    if(data[i]!==data[i+4])warp++;
    if(data[i]!==data[i+4*width])weft++;
  }
  assert(warp>3000&&weft>3000,'missing native thread detail');
}
const mask=voile.map.image.data.filter((_,i)=>i%4===3);
assert(mask.some(v=>v===0)&&mask.some(v=>v>0&&v<225)&&mask.some(v=>v>248),
  'lace, voile or reinforced hem missing');
const {width,height}=voile.map.image;
for(let i=0;i<8;i++){
  const x=(i+.5)*width/8;
  assert.equal(mask[x+width*(18*height/512)],0,'missing hem eyelet');
  assert(mask[x+width*(22*height/512)]>0,'missing woven centre');
}
assert.equal(banners,68,'pennant strip missing');
assert(laundry>35,'washing lines missing');
assert(sheets.length<tied+banners+laundry,'individual panel draw calls');
let disposed=0;
for(const m of sheets)m.geometry.addEventListener('dispose',()=>disposed++);
cloth.reset();
assert.equal(disposed,sheets.length,'shared geometry disposal mismatch');
world.length=0;
build(layout(undefined));
assert.equal(MAT.vellaraVoile,voile,'duplicate weave allocated on rebuild');
assert(world.length>0 && world.every(m=>m.userData.salvoCloth&&!owners(m).length),
  'legacy rooms acquired destructible supports');
cloth.reset();
assert.equal(world.length,0);
console.log('Old Town cloth passed',{tied,banners,laundry,batches:sheets.length,drains,trimVertices});
