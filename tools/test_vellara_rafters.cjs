// Inspect the cut ends as well as the visible faces. A missing slab
// exposes a complete cross section on each of its surviving neighbours.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const THREE=require('./three-classic.cjs');
const file=p=>fs.readFileSync(path.join(__dirname,'../src',p));
const env=p=>String(file('environment/'+p+'.js')),game=String(file('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-deliveries','vellara-surfaces'].map(env),
  env('vellara-furnishings').split('  return function vellaraFurnishings(')[0]+'stock=kit();return rafters;})();',
  `const MAPID=0,LAMPS=[],vellaraCellar={marketBundles(){}},MAT={},SHARED_MATS=new Set();
   const loadSurfaceTexture=()=>new THREE.Texture(),std=m=>m;
   RND=()=>{throw Error('joist advanced the layout seed')};
   function build(room,s){
     BK={metal:new Batch(),lamp:new Batch()};
     ferroAssembly(room,()=>vellaraFurnishings(room,s,'#775039'));
     return BK;
   }
   return {build,rooms:SalvoRooms,layout:vellaraRoomLayout,plan:vellaraRafterPlan,MAT,
     overlay:vellaraSurfaces.assignment};`
].join('\n'))(THREE);
const wasm=new WebAssembly.Module(file('assets/sim.wasm'));
assert.equal(api.overlay('vellaraOak'),undefined,'world-space plank seams would cross the joists');
const eps=1e-5,close=(a,b)=>Math.abs(a-b)<eps;
const point=new THREE.Vector3(),normal=point.clone(),tri=new THREE.Triangle();
function check(room,s){
  const plan=api.plan(room,s),{vellaraOak:wood,lamp}=api.build(room,s);
  if(!plan){
    assert(!wood&&!lamp.count);
    return 0;
  }
  const {f,center,clear,rows,depth,top,beamH,pendant,slabs}=plan;
  const label=room.name+' floor '+s.level;
  const {bid,position,uv,color}=wood.data;
  const strips=Array.from({length:rows},()=>({area:0,bevel:0,bottom:0,light:0,cuts:new Map()}));
  for(let i=0;i<wood.used;i+=3){
    const a=wood.indices[i],b=wood.indices[i+1],c=wood.indices[i+2];
    tri.a.fromArray(position,3*a);tri.b.fromArray(position,3*b);tri.c.fromArray(position,3*c);
    assert(tri.getArea()>1e-9,label+' collapsed triangle');
    tri.getNormal(normal);tri.getMidpoint(point);
    const across=(point.x-f.cx)*f.nx+(point.z-f.cz)*f.nz;
    const row=Math.floor((across/depth+.5)*rows);
    const band=strips[row],z=((row+.5)/rows-.5)*depth;
    const along=normal.x*f.tx+normal.z*f.tz,ends=Math.abs(along)>.999;
    const cut=band.cuts.get(bid[a])||[0,0];
    if(ends)cut[along<0?0:1]+=tri.getArea();
    band.cuts.set(bid[a],cut);
    for(const k of [a,b,c]){
      assert.equal(bid[k],bid[a],label+' triangle straddles owners');
      assert(point.fromArray(wood.data.normal,k*3).dot(normal)>.95,label+' bad normals');
      point.fromArray(position,k*3);
      const x=point.x-f.cx,v=point.z-f.cz,u=x*f.tx+v*f.tz;
      assert(Math.abs(u-center)<=clear/2+eps&&Math.abs(x*f.nx+v*f.nz-z)<=.062+eps,label+' escaped footprint');
      assert(point.y<=top+eps&&point.y>=top-beamH-.018-eps,label+' changed height');
      if(!ends){
        const distance=(point.x-tri.a.x)*f.tx+(point.z-tri.a.z)*f.tz;
        assert(close(2*(uv[k*2]-uv[2*a]),distance/1.68),label+' cross-grain');
      }
    }
    const area=.5*Math.abs((uv[2*b]-uv[2*a])*(uv[2*c+1]-uv[2*a+1])-
      (uv[2*c]-uv[2*a])*(uv[2*b+1]-uv[2*a+1]));
    assert(2*1024*Math.sqrt(area/tri.getArea())>=512,label+' low-density timber');
    if(!ends&&slabs?.length){
      tri.getMidpoint(point);
      const inside=slabs.filter(p=>point.x>=p.x0-eps&&point.x<=p.x1+eps&&point.z>=p.z0-eps&&point.z<=p.z1+eps);
      if(inside.length===1)assert.equal(bid[a],room.roof?inside[0].i+1:0,label+' detached from slab');
    }
    if(normal.y>.99)band.area+=tri.getArea();
    if(normal.y<-.99){
      band.bottom+=tri.getArea();
      band.light+=tri.getArea()*(color[3*a]+color[3*b]+color[3*c])/3;
    }else if(normal.y<-.25)band.bevel+=tri.getArea();
  }
  for(const cut of strips){
    for(const caps of cut.cuts.values())
      assert(caps.every(area=>area>=beamH*.124),label+' open end on a removable beam');
    assert(close(cut.area,clear*.124),label+' incomplete top');
    assert(cut.bottom>clear*.09&&cut.bevel>clear*.02,label+' missing lower bevel');
    assert(cut.light>cut.bottom*.82,label+' underside loses reflected light');
  }
  assert.equal(!!lamp.count,!!pendant,label+' missing or extra pendant');
  if(pendant)for(let i=0;i<lamp.count;i++){
    const {x,y,z}=point.fromArray(lamp.data.position,3*i);
    assert(Math.hypot(x-pendant.x,z-pendant.z)<=.161+eps&&Math.abs(y-pendant.y)<.043,label+' displaced lamp');
  }
  return wood.used/3;
}

for(const mode of [0,15])for(const opts of [{},{fracture:2,cascade:1},{fracture:3,cascade:2,bedrooms:1}]){
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(mode);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
  const {rooms}=api.rooms.install(sim,{map:0,floorplan:api.rooms.revision,...opts});
  const checksum=sim.sim_checksum();
  let triangles=0;
  for(const room of rooms.values())for(const s of api.layout(room))triangles+=check(room,s);
  assert.equal(sim.sim_checksum(),checksum);
  console.log('Joists',rooms.size,'rooms',triangles,'triangles');
}
for(const key of ['map','normalMap','roughnessMap'])
  assert.deepEqual(api.MAT.vellaraOak[key].repeat.toArray(),[2,2]);
