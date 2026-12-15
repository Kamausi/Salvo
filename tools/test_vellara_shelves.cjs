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
const {SalvoRooms,ferroAssembly,facesOf,draw}=new Function('THREE','assetBytes',[
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','piazza','stairs','facades','vellara-furnishings','vellara-stock','vellara-tailor','vellara-shelves']
    .map(name=>read('environment/'+name+'.js')),
  `const MAPID=0,MAT={metal:{envMap:null},fabric:{},plain:{},valeTimber:{},wood:{},vellaraTailorPrint:{}},LAMPS=[];
   const SHARED_TEX=new Set(),SHARED_MATS=new Set(),canvasTex=()=>({}),reliefMaps=()=>({n:{},r:{}});
   const std=p=>new THREE.MeshStandardMaterial(p);
   const draw=(f,u,sp,w,id)=>{
     for(const k of Object.keys(MAT)) BK[k]??=new Batch();
     for(const batch of Object.values(BK))batch.count=batch.used=0;
     RND=()=>{throw Error("shared layout RNG advanced")};
     dressBay(f,u,sp/2,0,()=>rivieraStock(f,u,w,id));
     return BK;
   };
   return {SalvoRooms,ferroAssembly,facesOf,draw};`
].join('\n'))(THREE,require('./asset-bytes.cjs'));
const X=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,10000);
const {rooms}=SalvoRooms.install(X,{map:0,floorplan:SalvoRooms.revision,fracture:SalvoRooms.fractureVersion(0)});
const materials=['vellaraCrust','vellaraBottle','shelfSkin','fabric','vellaraBottle','vellaraTailorPrint'];
const visits=materials.map(()=>0);
// Classify actual fixtures, independently of the seed and layout code.
// A texture or crust-colour change alone cannot satisfy this variation test.
const courses=new Set(),traySpans=new Set();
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
