// Market Street. Exercise both return walls on the real native floor plans.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=f=>String(read('environment/'+f+'.js')),game=String(read('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-keepsakes','vellara-receivers','vellara-packing-wall'].map(env),
  `const MAPID=0,LAMPS=[];
   function vellaraOak(){} function vellaraCounterMaterials(){} function freightMaterial(){}
   function vellaraWallPaperStock(){} function vellaraDuck(){} function oasisWaterSkin(){} function vellaraStockPrint(){}
   function build(room,level=0){
     BK=Object.fromEntries(['metal','vellaraPaper','vellaraWallPaperStock','vellaraDuck',
       'vellaraOak','ewerBrass'].map(k=>[k,new Batch()]));
     const storey=vellaraRoomLayout(room)[level];
     ferroAssembly(room,()=>vellaraPackingWall(room,storey));
     return Object.entries(BK).filter(([k,m])=>m.count);
   }
   return {rooms:SalvoRooms,build};`
].join('\n'))(THREE);

const placements=new Map();
for(const options of [{},{fracture:2},{fracture:3,cascade:1},{fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=api.rooms.install(X,{map:0,floorplan:api.rooms.revision,...options});
  const checksum=X.sim_checksum();
  for(const id of [8,9]){
    const room=plan.rooms.get(id),direction=id===8?1:-1;
    const side=id===8?'-x':'+x';
    const wall=room.parts.find(p=>p.role==='wall'&&p.face===side&&p.y0===0&&
      ((p.z0+p.z1)*.5-room.box.cz)*direction>1.6);
    assert(wall);
    const batches=api.build(room);
    assert.equal(batches.length,6);
    let tail=0,low=1,high=0;
    for(const [name,b] of batches){
      assert(b.openings?.length&&b.openings.every(span=>span.room===room),name+' lost its doorway light');
      const {position:p,normal,uv,color,bid}=b.data;
      for(let i=0;i<b.count;i++){
        const j=i*3,y=p[j+1],d=direction*p[j]+23.82,t=(p[j+2]-room.box.cz)*direction;
        assert.equal(bid[i],plan.destructible?wall.i+1:0);
        assert(d>=-.00001&&d<.25,name+' exceeds the wall contact volume '+d);
        assert(t>1.89&&t<3.56&&y>1.12&&y<2.1,name+' crosses a jamb, corner or barrel');
        for(let k=j;k<j+3;k++)assert(Number.isFinite(color[k]+normal[k]));
        const u=uv[i*2],v=uv[i*2+1];
        if(name==='vellaraWallPaperStock'){
          assert(u>.844&&u<1&&v>0&&v<1,'stock picks up wallpaper print');
          if(y<1.53&&(t-2.74)*direction<0){
            low=Math.min(low,d);high=Math.max(high,d);tail++;
          }
        }
        if(name==='vellaraPaper')assert(v>.218&&v<.61,'parcel tag outside the preserves strip');
        if(name==='vellaraDuck')assert(v>.2,'cord samples hotel transfer');
      }
      const key=id+name,positions=p.slice(0,b.count*3);
      if(placements.has(key))assert.deepEqual(positions,placements.get(key),'fit changed with replay layout');
      placements.set(key,positions);
    }
    assert(tail>600&&high-low>.075,'missing paper curl');
    assert(!api.build(room,1).length&&!api.build({...room,map:1}).length);
    assert(!api.build({...room,parts:room.parts.filter(p=>p!==wall)}).length,'moved to another support');
    const doors=room.doors.map(p=>p.face===side?{...p,width:3}:p);
    assert(!api.build({...room,doors}).length,'obstructed delivery door');
  }
  assert(!api.build(plan.rooms.get(12)).length);
  assert.equal(checksum,X.sim_checksum());
}
console.log('Market Street packing walls · four layouts, apron clearance, single wall ownership and paper curl passed');
