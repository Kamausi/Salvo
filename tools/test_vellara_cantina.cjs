// Verify both hanging samples against the actual wall intervals in the
// current and replay lots, using the same transforms as the game.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=f=>String(read('environment/'+f+'.js')),game=String(read('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const wasm=new WebAssembly.Module(read('assets/sim.wasm'));
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-bench','vellara-cover','vellara-cantina'].map(env),
  `const MAPID=0,LAMPS=[],MAT={vellaraTrade:{},flask:{envMap:new THREE.Texture()}};
   const SHARED_MATS=new Set(),std=o=>new THREE.MeshStandardMaterial(o);
   function vellaraOak(){}
   function build(room,level=0){
     vellaraBench.begin();
     BK=new Proxy({},{get:(b,k)=>b[k]??=new Batch()});
     const s=vellaraRoomLayout(room)[level];
     ferroAssembly(room,()=>vellaraCantina(room,s,{room,trade:'wine',glass:'flask',copper:'brass'}));
     const g=new THREE.Group();
     for(const [name,b] of Object.entries(BK)){
       const mesh=b.mesh(new THREE.MeshBasicMaterial());
       mesh.name=name;g.add(mesh);
     }
     return {g,s};
   }
   return {build,bench:vellaraBench,rooms:SalvoRooms,MAT};`
].join('\n'))(THREE);

const lights=[];
for(const settings of [{},{fracture:2},{fracture:3,cascade:1},{fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(wasm).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=api.rooms.install(X,{map:0,floorplan:api.rooms.revision,...settings});
  const before=X.sim_checksum();
  assert.equal(api.build(plan.rooms.get(10)).g.children.length,0);
  for(const id of [4,5]){
    const room=plan.rooms.get(id),east=id===5,side=east?1:-1;
    assert.equal(api.build(room,1).g.children.length,0);
    const {g,s}=api.build(room);
    const frames=new Map(),glass=east?'vellaraGobletEast':'vellaraGobletWest';
    const mat=api.MAT[glass];
    assert(mat.transparent&&!mat.depthWrite&&mat.envMap===api.MAT.flask.envMap);
    const sh={fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    mat.onBeforeCompile(sh);
    assert(sh.fragmentShader.includes('diffuseColor.a=.063+.47*pow(grazing,2.5)'));
    assert(g.getObjectByName(glass));
    for(const mesh of g.children){
      const {position:p,normal:n,bid,uv}=mesh.geometry.attributes;
      let minY=Infinity;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i)-s.floor,z=p.getZ(i);
        minY=Math.min(minY,y);
        const barrel=side*x>23.5;
        const face=barrel?east?'+x':'-x':east?'+z':'-z';
        const f=s.sides.find(o=>o.f.id===face).f;
        const u=(x-f.cx)*f.tx+(z-f.cz)*f.tz,d=(x-f.cx)*f.nx+(z-f.cz)*f.nz;
        assert(Number.isFinite(uv.getX(i)+uv.getY(i)+n.getX(i)+n.getY(i)+n.getZ(i)));
        assert(d>=-1e-5&&d<.169&&y>s.rail&&y<2.22,[mesh.name,x,y,z,d].join(' '));
        assert(Math.abs(u+(barrel?3.94:2.18))<=(barrel?.49:.83));
        if(barrel){
          assert(u< -3.4,'covers the stair sign');
          assert(Math.abs(x)>23.62,'intrudes on stairs or table');
        }else assert(u< -1.34,'covers the door lining');
        const parent=room.parts.find(p=>p.face===face&&p.role==='wall'&&p.y0<=y&&p.h>y
          &&(barrel?z>=p.z0&&z<=p.z1:x>=p.x0&&x<=p.x1));
        assert(parent);
        assert.equal(bid?.getX(i)??0,plan.destructible?parent.i+1:0);
        if(frames.has(face))assert.equal(frames.get(face),parent);
        frames.set(face,parent);
        if(mesh.name==='vellaraEtichette'){
          assert(!barrel&&uv.getX(i)>.003&&uv.getX(i)<.997);
          const v=uv.getY(i)-(east?0:.5);
          assert(v>.003&&v<.497);
        }
        if(mesh.name==='vellaraTrade')assert(barrel&&uv.getY(i)<.5&&uv.getX(i)<.5);
        if(mesh.name===glass&&y>=1.35)assert(d>.0635&&d<.148,'glass intersects frame');
      }
      if(mesh.name===glass)assert(Math.abs(minY-1.261)<1e-5,'tasting glass off ledge');
    }
    assert.equal(frames.size,2);
    assert(g.getObjectByName('vellaraEtichette')&&g.getObjectByName('vellaraTrade'));
    const oak=g.getObjectByName('vellaraOak').geometry.attributes.color.array;
    const off=oak.slice();
    api.bench.finish(g);
    const mounts=api.bench.emitters(g);
    assert.equal(mounts.length,Number(plan.destructible));
    if(!plan.destructible)continue;
    const [l]=mounts;
    assert.equal(l.counter,frames.get(east?'+x':'-x').i);
    const on=oak.slice(),update=api.bench.lighting(g);
    assert(oak.filter((v,i)=>v>1.25*off[i]).length>360);
    update(new Set([l.support]));assert.deepEqual(oak,off);
    update();assert.deepEqual(oak,on);
    if(settings.bedrooms)lights.push(l);
  }
  assert.equal(before,X.sim_checksum());
}
module.exports=lights;
console.log('Wine Street · wall intervals, art, glass seats, cask illumination and replay resets passed.');
