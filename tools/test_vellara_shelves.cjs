// node tools/test_vellara_shelves.cjs
// Use the actual stock entry point, structural batches and native shop bays.
// Canvas uploads are inert here. All product meshes and poses are real.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=read('game.js').toString();
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const {SalvoRooms,ferroAssembly,facesOf,draw,fixtures,goods}=new Function('THREE','assetBytes',[
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','piazza','stairs','facades','vellara-furnishings','vellara-stock','vellara-tailor','vellara-shelves']
    .map(name=>read('environment/'+name+'.js')),
  `const MAPID=0,MAT={metal:{envMap:null},fabric:{},plain:{},valeTimber:{},wood:{},vellaraTailorPrint:{}},LAMPS=[];
   const SHARED_TEX=new Set(),SHARED_MATS=new Set(),canvasTex=()=>({}),reliefMaps=()=>({n:{},r:{}});
   const loadSurfaceTexture=()=>new THREE.Texture(),std=p=>new THREE.MeshStandardMaterial(p);
   const fixtures=[],goods=[],add=Batch.prototype.add;
   let trade;
   Batch.prototype.add=function(g,m,c,ao){
     const first=this.count,index=this.used;
     add.call(this,g,m,c,ao);
     if(first===this.count||![0,2,3].includes(trade))return;
     if(g.type==='BoxGeometry'&&[BK.vellaraBoards,BK.valeTimber,BK.metal].includes(this)){
       g.computeBoundingBox();
       const box=g.boundingBox.clone(),bounds=box.clone().applyMatrix4(m);
       fixtures.push({bounds,inverse:m.clone().invert(),solid:box.expandByScalar(-.00005),
         deck:this===BK.vellaraBoards});
     }else if(this===BK.vellaraCrust||[BK.shelfSkin,BK.shelfReed,BK.shelfLeaf].includes(this)||
          trade===3&&(this===BK.plain||this===BK.fabric||
            this===BK.metal&&g.parameters?.thetaLength===Math.PI)){
       goods.push({batch:this,first,last:this.count,index,end:this.used});
     }
   };
   const draw=(f,u,sp,w,id)=>{
     trade=id;fixtures.length=goods.length=0;
     for(const k of Object.keys(MAT)) BK[k]??=new Batch();
     for(const batch of Object.values(BK))batch.count=batch.used=0;
     RND=()=>{throw Error("shared layout RNG advanced")};
     dressBay(f,u,sp/2,0,()=>rivieraStock(f,u,w,id));
     return BK;
   };
   return {SalvoRooms,ferroAssembly,facesOf,draw,fixtures,goods};`
].join('\n'))(THREE,require('./asset-bytes.cjs'));
const X=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,10000);
const {rooms}=SalvoRooms.install(X,{map:0,floorplan:SalvoRooms.revision,fracture:SalvoRooms.fractureVersion(0)});
const materials=['vellaraCrust','vellaraBottle','shelfSkin','fabric','vellaraBottle','vellaraTailorPrint'];
const visits=materials.map(()=>0);
// Classify actual fixtures, independently of the seed and layout code.
// A texture or crust-colour change alone cannot satisfy this variation test.
const courses=new Set(),traySpans=new Set();
// Test the final batched triangles in each piece of timber or iron's
// own axes. In particular, a diagonal stay's world AABB includes empty air.
// Allow 0.05 mm of float error at a contact and 2 mm of linen under bread.
function clearance(bk,label){
  assert(fixtures.length&&goods.length,'missing shelf or merchandise '+label);
  const bounds=new THREE.Box3(),point=new THREE.Vector3(),foot=point.clone();
  const tri=new THREE.Triangle();
  for(const {batch,first,last,index,end} of goods){
    const {position,normal}=batch.data;
    bounds.makeEmpty();
    for(let i=first;i<last;i++){
      point.fromArray(position,i*3);
      if(point.y<bounds.min.y)foot.copy(point);
      bounds.expandByPoint(point);
      if(batch===bk.shelfLeaf)
        assert(Math.abs(point.fromArray(normal,i*3).length()-1)<.0001,'leaf normal '+label);
    }
    let seated=false;
    for(const {bounds:b,inverse,solid,deck} of fixtures){
      const gap=foot.y-b.max.y;
      if(deck&&gap>=-.00005&&gap<=(batch===bk.vellaraCrust?.00225:.00005)&&
         foot.x>=b.min.x&&foot.x<=b.max.x&&foot.z>=b.min.z&&foot.z<=b.max.z)seated=true;
      if(!b.intersectsBox(bounds)||gap>=-.00005)continue;
      for(let i=index;i<end;i+=3){
        tri.a.fromArray(position,3*batch.indices[i]).applyMatrix4(inverse);
        tri.b.fromArray(position,3*batch.indices[i+1]).applyMatrix4(inverse);
        tri.c.fromArray(position,3*batch.indices[i+2]).applyMatrix4(inverse);
        if(solid.intersectsTriangle(tri))assert.fail(label+' stock crosses fixture at '+foot.toArray());
      }
    }
    if(batch===bk.shelfSkin||batch===bk.vellaraCrust)
      assert(seated,label+' unsupported produce at '+foot.toArray());
  }
}
function bakery(bk,f){
  const cloth=bk.fabric.data.position,glass=bk.vellaraBottle.data.position;
  let low=Infinity,left=Infinity,right=-Infinity,jar=Infinity;
  for(let i=0;i<bk.fabric.count;i++){
    const x=cloth[3*i]-f.cx,z=cloth[3*i+2]-f.cz;
    if(x*f.nx+z*f.nz<.219)continue;
    low=Math.min(low,cloth[3*i+1]);
    left=Math.min(left,x*f.tx+z*f.tz);
    right=Math.max(right,x*f.tx+z*f.tz);
  }
  for(let i=0;i<bk.vellaraBottle.count;i++)jar=Math.min(jar,glass[3*i+1]);
  assert(right-left>.48&&Number.isFinite(jar),'missing country-bread liner or preserves');
  courses.add([Math.round(low*10),Math.round(jar*10)].join('/'));
  traySpans.add(Math.round((right-left)*100));
}
let skipped=0,projection=0;
for(const room of rooms.values())ferroAssembly(room,()=>{
  if(room.id>=24)return;
  const walls=new Map(room.parts.filter(p=>p.role==='wall').map(p=>[p.i+1,p]));
  for(const f of facesOf(room.box)){
    const n=Math.max(1,Math.floor(f.W/2.5)),sp=f.W/n;
    if(sp<2.3)continue;
    f.openings=room.doors.concat(room.windows).filter(d=>d.face===f.id);
    for(let j=0;j<n;j++){
      const u=sp*(j+.5)-f.W/2,w=Math.min(sp-.55,2.27);
      const blocked=f.openings.some(d=>(d.height||d.bottom<2.38)&&Math.abs(d.u-u)<(d.width+sp)/2+.12);
      for(let id=0;id<materials.length;id++){
        const bk=draw(f,u,sp,w,id);
        if(blocked){
          assert(Object.values(bk).every(b=>!b.count),'rack fitted across a portal');
          skipped++;
          break;
        }
        const label=room.id+f.id+' / '+u+' / trade '+id;
        assert(bk[materials[id]].count>0,'missing stock '+label);
        assert(bk.vellaraBoards.count>0,'missing shelf '+label);
        if([0,2,3].includes(id))clearance(bk,label);
        if(id===0)bakery(bk,f);
        if(id===4){
          const {count,data:{uv}}=bk.vellaraPaper;
          assert(count>0);
          for(let i=0;i<count;i++)if(uv[2*i+1]>.61)
            assert(uv[2*i]>.75,'non-mineral bottle in Well Street window');
        }
        if(id===5)assert(!bk.vellaraBottle.count&&!bk.vellaraCrust.count,'food on the tailor rack');
        const ids=new Set();
        for(const [key,batch] of Object.entries(bk)){
          if(!batch.count)continue;
          assert(!['rivieraGlass','vellaraGlass','glass','marketSkin','marketLeaf','marketReed'].includes(key),
            'display uses glazing or a detached stall batch');
          const {position:v,bid,normal,color}=batch.data;
          for(let i=0;i<batch.count;i++){
            const p=walls.get(bid[i]),x=v[3*i],y=v[3*i+1],z=v[3*i+2];
            assert.equal(p?.face,f.id,'wrong support '+label);
            ids.add(bid[i]);
            const du=(x-f.cx)*f.tx+(z-f.cz)*f.tz-u,d=(x-f.cx)*f.nx+(z-f.cz)*f.nz;
            projection=Math.max(projection,d);
            if(Math.abs(du)>w/2+.0001||d<-.005||d>.23||y<.61||y>2.38)
              assert.fail(label+' '+key+' overruns shelf '+[du,y,d]);
            const a=f.nx?'z':'x',s=f.nx?z:x;
            if(s<p[a+'0']-.001||s>p[a+'1']+.001||y<p.y0||y>p.h)
              assert.fail(label+' spans broken wall');
            if(!Number.isFinite(normal[i*3]+normal[i*3+1]+normal[i*3+2]+color[i*3]+color[i*3+1]+color[i*3+2]))
              assert.fail('invalid shading '+label);
          }
        }
        assert.equal(ids.size,1,'split display '+label);
        visits[id]++;
      }
    }
  }
});
assert(visits.every(n=>n>0)&&skipped>0);
assert(courses.size>=5&&traySpans.size>12,'repeated bakery layout');
console.log('All trade displays clear native openings and collapse with one wall',{visits,skipped,projection,courses:courses.size,traySpans:traySpans.size});
