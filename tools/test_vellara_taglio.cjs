// Exercise the real wall allocator and the same indexed templates as Classic.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const env=name=>read('environment/'+name+'.js').toString();
const code=read('game.js').toString();
const part=(a,b)=>code.slice(code.indexOf(a),code.indexOf(b,code.indexOf(a)));
const {rooms,draw}=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-taglio','vellara-household',
    'vellara-tailor','vellara-damage'].map(env),
  env('vellara-furnishings').replace('return function vellaraFurnishings(',`
    fittings=()=>({counter(){},shelves(){}});
    rafters=stairReturn=()=>{};
    return function vellaraFurnishings(`),
  `const MAPID=0,LAMPS=[],MAT={},SHARED_MATS=new Set();
   function vellaraPatterns(){}function vellaraRoomPanel(){}
   function loadSurfaceTexture(url){
     if(!url.includes('/modelli.webp'))throw Error('Unexpected texture '+url);
     return new THREE.Texture();
   }
   function std(options){return new THREE.MeshStandardMaterial(options)}
   RND=()=>{throw Error('Pattern placement advanced the layout RNG')};
   let recording,parts;
   const add=Batch.prototype.add;
   Batch.prototype.add=function(g,m,...args){
     if(recording)parts.push({g,m:m.clone(),material:Object.keys(BK).find(k=>BK[k]===this)});
     add.call(this,g,m,...args);
   };
   function draw(room,omit){
     const storey=vellaraRoomLayout(room)[0],{items,tables}=vellaraHousehold(room);
     ferroAssembly(room,()=>{
       BK={plain:new Batch(),valeTimber:new Batch(),wood:new Batch(),metal:new Batch(),vellaraTailorPrint:new Batch()};
       vellaraRoomGallery(storey,6,room);
       if(omit==='stair')storey.dressing.find(d=>d.kind==='stair-guide').kind='art';
       if(omit==='rack')for(const {f} of storey.sides)storey.dressing.push({u:-1.56,w:1.14,f});
       parts=[];recording=true;
       vellaraFurnishings(room,{door:"#814531"},[storey],tables,items);
       recording=false;
     });
     return {storey,parts,BK,material:MAT.vellaraModelli,
       cache:SHARED_MATS.size};
   }
   return {rooms:SalvoRooms,draw};`
].join('\n'))(THREE);
const wasm=new WebAssembly.Module(read('assets/sim.wasm'));
const stable=new Map();
for(const options of [{},{fracture:2},{fracture:3,cascade:1},{fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(wasm).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=rooms.install(X,{map:0,floorplan:rooms.revision,...options});
  const checksum=X.sim_checksum();
  for(const id of [22,23]){
    const room=plan.rooms.get(id),{storey,parts,BK,material,cache}=draw(room);
    const sign=storey.dressing.find(d=>d.kind==='stair-guide'), f=sign.f;
    const wall=room.parts.find(p=>p.role==='wall'&&p.face===f.id&&p.y0===0);
    assert(wall);
    assert.equal(cache,1);
    assert.equal(material.side,THREE.DoubleSide);
    const paper=parts.filter(p=>p.material==='vellaraModelli');
    assert.equal(paper.length,3);
    const swatches=parts.filter(p=>p.material==='vellaraTailorPrint');
    assert.equal(swatches.length,1);
    for(const key of ['vellaraModelli','vellaraTailorPrint']){
      const {count,data:{bid}}=BK[key];
      for(let i=0;i<count;i++)assert.equal(bid[i],plan.destructible?wall.i+1:0);
    }
    function examine({g,m},index){
      const {position,uv,normal}=g.attributes;
      const bounds=new THREE.Box3(),q=new THREE.Vector3();
      for(let i=0;i<position.count;i++){
        q.fromBufferAttribute(position,i).applyMatrix4(m);
        const a=(q.x-f.cx)*f.tx+(q.z-f.cz)*f.tz;
        const d=(q.x-f.cx)*f.nx+(q.z-f.cz)*f.nz;
        assert(d>.006&&d<.088,'piece embedded in the wall or too far out');
        assert(a<-1||q.y>1.68,'obstructed stair guide');
        assert(q.y<2.19&&q.y>1.36&&a<-.196,'lamp, shelf or machine overlap');
        bounds.expandByPoint(new THREE.Vector3(a,q.y,d));
        assert(normal.getZ(i)>.25,'inverted cut edge');
        const u=uv.getX(i)*1536,v=1536*(1-uv.getY(i));
        if(index<2){
          assert(u>768*index&&u<768*(index+1)&&v>1028&&v<1532);
        }else if(index===2){
          const start=id===23?768:0;
          assert(u>start&&u<start+768&&v>5&&v<1020);
        }
      }
      assert(bounds.max.z-bounds.min.z>.005,'paper hangs flat');
      return bounds;
    }
    const boxes=[...paper,...swatches].map(examine);
    for(let i=0;i<boxes.length;i++)for(let j=0;j<i;j++)
      assert(!boxes[i].intersectsBox(boxes[j]),'pieces overlap '+[id,i,j]);
    const key=JSON.stringify(boxes);
    if(!stable.has(id))stable.set(id,key);
    assert.equal(key,stable.get(id));
    const count=omit=>draw(room,omit).parts.filter(p=>p.material==='vellaraModelli').length;
    assert.equal(count('stair'),2);
    assert.equal(count('rack'),0);
  }
  assert.equal(X.sim_checksum(),checksum);
}
console.log('Tanners’ Lane pattern pieces, fashion plates, wall ownership and alternate layouts passed');
