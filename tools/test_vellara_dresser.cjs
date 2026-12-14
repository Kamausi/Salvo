// Upper cabinets and night tables use the actual Old Town bedroom layout and breakable batches.
'use strict';
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const game=read('game.js').toString(),env=n=>read('environment/'+n+'.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
const kit=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  part('function rng32(','let RND ='),
  ...['floorplan','owners','room-finish','vellara-household','vellara-damage','vellara-dresser','vellara-bedside'].map(env),
  // Keep cabinet and shelf placement. Skip unrelated stock, pictures and ceiling.
  env('vellara-furnishings').replace('return function vellaraFurnishings(',
    'fittings=(f,u,y)=>({counter(){},clock(){},shelves(){lowShelf=Math.min(y,lowShelf);}});'+
    'rafters=stairReturn=()=>{};return function vellaraFurnishings('),
  `const MAPID=0,LAMPS=[],MAT={ewerBrass:{},vellaraMajolica:{}};
   function vellaraDuck(){} function vellaraWashPaint(){} function freightMaterial(){}
   function vellaraCounterMaterials(){} function vellaraBottleMaterial(){return 'vellaraBottle';}
   function mixHex(){} function vellaraPatterns(){}
   const vellaraLimewash={pictureMark(){}};
   function vellaraWallpaper(){}
   let lowShelf;
   function build(room){
     lowShelf=Infinity;
     const {tables,items}=vellaraHousehold(room),layout=vellaraRoomLayout(room).slice(1);
     const night=items.filter(p=>p.type==='bedside');
     for(const s of layout)s.dressing=[];
     BK=Object.fromEntries(['plain','valeTimber','ewerBrass','ewerMarble','vellaraDuck','vellaraMajolica','vellaraBottle']
       .map(k=>[k,new Batch()]));
     ferroAssembly(room,()=>vellaraFurnishings(room,{},layout,tables));
     const dresser=BK;
     BK=Object.fromEntries(['plain','valeTimber','ewerBrass','ewerMarble','metal','vellaraBottle','vellaraAlarm']
       .map(k=>[k,new Batch()]));
     ferroAssembly(room,()=>vellaraDressFloors(room,night));
     return {dresser,items,night,lowShelf,table:BK};
   }
   ({build,rooms:SalvoRooms})`
].join('\n'),{THREE});

function bedside(room,{night,items,lowShelf,table},hash){
  assert.equal(night.length,1);
  const [t]=night,{f,base,deck}=t,bed=room.parts.find(p=>p.role==='bed');
  assert(bed&&bed.face===f.id&&deck.role==='floor'&&deck.h===base);
  assert(bed.x0>=deck.x0&&bed.x1<=deck.x1&&bed.z0>=deck.z0&&bed.z1<=deck.z1);
  for(const w of room.windows)if(w.face===f.id&&w.top>base)
    assert(Math.abs(t.u+w.u)>=w.width*.5+.29+.2325,'blocked window bay');
  const separate=p=>p.x1<t.x0||p.x0>t.x1||p.z1<t.z0||p.z0>t.z1;
  assert(separate(bed)&&separate(room.stairZone));
  assert(items.every(p=>p===t||p.level!==t.level||p.type==='rug'||separate(p)));
  for(const a of room.routes.flat())if(Math.abs(a.y-base)<.025)
    assert(Math.hypot(Math.max(t.x0-a.x,0,a.x-t.x1),Math.max(t.z0-a.z,0,a.z-t.z1))>=.6);
  assert(table.vellaraAlarm.count&&table.vellaraBottle.count&&table.ewerBrass.count);
  let lo=Infinity,hi=-Infinity,flowers=0;
  for(const [key,b] of Object.entries(table)){
    const {position,normal,bid,uv}=b.data;
    if(!b.count)continue;
    hash.update(key).update(position.subarray(0,b.count*3)).update(b.data.color.subarray(0,b.count*3));
    for(let i=0;i<b.count;i++){
      const j=i*3,x=position[j],y=position[j+1],z=position[j+2];
      const u=(x-f.cx)*f.tx+(z-f.cz)*f.tz-t.u,d=(x-f.cx)*f.nx+(z-f.cz)*f.nz;
      assert.equal(bid[i],deck.i+1,'bedside lost floor owner');
      assert(x>=deck.x0&&x<=deck.x1&&z>=deck.z0&&z<=deck.z1,'unsupported bedside');
      assert(Math.abs(u)<.23251&&d>.05399&&d<(key==='ewerBrass'?.411:.40601),'bedside overhang');
      assert(Math.abs(Math.hypot(normal[j],normal[j+1],normal[j+2])-1)<.0001);
      if(key==='plain'&&y>base+.9)flowers++;
      if(key==='vellaraAlarm'){
        assert(normal[j]*f.nx+normal[j+2]*f.nz>.999,'reversed dial');
        assert(Math.hypot(uv[2*i]-.5,uv[2*i+1]-.5)<.501);
      }
      lo=Math.min(lo,y);hi=Math.max(hi,y);
    }
  }
  assert(flowers&&Math.abs(lo-base)<.00001&&hi>base+1&&hi<base+1.12);
  assert(lowShelf-hi>.3,'flowers obstruct the shelf');
}

function check(bedrooms){
  sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(1123,0,1,1,30);
  const plan=kit.rooms.install(sim,{map:0,fracture:3,cascade:2,floorplan:kit.rooms.revision,bedrooms});
  const before=sim.sim_checksum(),ids=[],nightIds=[],hash=createHash('sha256');
  for(const room of plan.rooms.values()){
    const row=kit.build(room),batches=row.dresser;
    if(row.night.length){nightIds.push(room.id);bedside(room,row,hash);}
    const all=Object.entries(batches).filter(([,b])=>b.count);
    if(!all.length)continue;
    ids.push(room.id);
    const p=room.parts.find(p=>p.role==='cabinet'&&p.y0===room.levels[1]);
    const wash=room.id%3!==1;
    assert(p&&batches.ewerBrass.count&&batches.vellaraBottle.count&&batches.vellaraDuck.count);
    assert.equal(batches.vellaraMajolica.count>0,wash);
    assert((wash?batches.ewerMarble:batches.valeTimber).count);
    let lo=Infinity,hi=-Infinity;
    for(const [key,b] of all){
      const {position,normal,color,bid,uv}=b.data;
      hash.update(key).update(position.subarray(0,b.count*3)).update(color.subarray(0,b.count*3));
      for(let i=0;i<b.count;i++){
        const j=i*3,x=position[j],y=position[j+1],z=position[j+2],u=uv[i*2],v=uv[i*2+1];
        assert.equal(bid[i],p.i+1,'floating contents after collapse');
        assert(x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1,'overhang');
        const back=p.face[1]==='x'?x-p.x0:z-p.z0;
        assert((p.face[0]==='+'?.4-back:back)>.046,'wall finish collision');
        lo=Math.min(lo,y);hi=Math.max(hi,y);
        assert(Math.abs(Math.hypot(normal[j],normal[j+1],normal[j+2])-1)<.0001);
        assert(color[j]>0&&color[j+1]>0&&color[j+2]>0,'invalid dye or shadow');
        if(key==='vellaraDuck')assert(u>0&&u<1&&v>.22&&v<1,'luggage label bleed');
        if(key==='vellaraMajolica')assert(Math.hypot(u*512-256,(1-v)*512-192)<102,'spout bleed');
      }
    }
    assert(Math.abs(lo-p.h)<.00001&&hi>p.h+.4&&hi<Math.min(p.y0+1.433,row.lowShelf),'worktop or shelf clearance');
  }
  assert.deepEqual(ids,bedrooms?Array.from({length:16},(_,i)=>i+8):[]);
  assert.deepEqual(nightIds,bedrooms?[4,5,8,9,10,11,12,13,14,15,16,17,20,21]:[]);
  assert.equal(sim.sim_checksum(),before);
  return hash.digest('hex');
}
check();
assert.equal(check(1),check(1),'unstable dresser batch');
console.log('Old Town dresser variants passed 16 cabinet sites, 14 bedside tables, atlas, clearance, ownership and legacy checks');
