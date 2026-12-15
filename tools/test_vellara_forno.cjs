// Build both shop walls against Classic's native boxes, including static replays.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const env=n=>String(read('environment/'+n+'.js')),game=String(read('game.js'));
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  env('floorplan'),env('owners'),env('room-finish'),env('vellara-furnishings'),env('vellara-bench'),env('vellara-forno'),
  `const MAPID=0,LAMPS=[];
   function freightMaterial(k,w,h){
     if(k==='vellaraLavagna'&&(w!==1536||h!==1536))throw Error("Bad slate size");
     BK[k]??=new Batch();
   }
   function render(room,level=0){
     vellaraBench.begin();
     BK=Object.fromEntries(["metal","plain","lamp","valeTimber","vellaraJoinery","vellaraSieve"].map(k=>[k,new Batch()]));
     const s=vellaraRoomLayout(room)[level];
     ferroAssembly(room,()=>vellaraFornoWall(room,s));
     return Object.entries(BK).filter(([name,b])=>b.count);
   }
   return {rooms:SalvoRooms,render,bench:vellaraBench,rail:r=>vellaraRoomLayout(r)[0].rail};`
].join('\n'))(THREE);

function checkStrip(batches,r,wall,destructible){
  const group=new THREE.Group();
  for(const [name,b] of batches){
    const m=b.mesh(new THREE.MeshBasicMaterial());
    m.name=name;
    group.add(m);
  }
  const g=group.getObjectByName('valeTimber').geometry;
  const color=g.attributes.color.array,unlit=color.slice();
  api.bench.finish(group);
  const lights=api.bench.emitters(group);
  assert.equal(lights.length,Number(destructible));
  if(!destructible)return;
  const [l]=lights;
  assert.equal(l.support,wall.i);
  const tube=group.getObjectByName('lamp').geometry;
  tube.computeBoundingBox();
  const center=tube.boundingBox.getCenter(new THREE.Vector3());
  const size=tube.boundingBox.getSize(new THREE.Vector3());
  assert(Math.abs(center.y-l.y)<1e-5&&Math.abs(size.x-2*l.half)<1e-5);
  assert(Math.abs(center.x-l.f.cx-l.u*l.f.tx)<1e-5&&Math.abs(center.z-l.f.cz-l.out*l.f.nz)<1e-5);
  let count=0;
  for(let i=0;i<color.length;i+=3)if(color[i]>unlit[i]){
    const v=i/3,p=g.attributes.position;
    assert(Math.abs(p.getX(v)-center.x)<.568&&p.getY(v)<l.y&&p.getY(v)>1.42);
    assert(color[i]/unlit[i]>color[i+2]/unlit[i+2],'cold strip');
    count++;
  }
  assert(count>900,r.name+' missing light on backing');
  const on=color.slice(),update=api.bench.lighting(group);
  update(new Set([wall.i]));
  assert.deepEqual(color,unlit);
  update(new Set());
  assert.deepEqual(color,on);
  return l;
}

// The optional full-scene bake check in test_vellara_bench.cjs uses the
// very same placements checked against the visible tube vertices above.
const strips=[];
const expected=new Map();
for(const settings of [{},{fracture:2},{fracture:3,cascade:1},{fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=api.rooms.install(X,{map:0,floorplan:api.rooms.revision,...settings});
  const before=X.sim_checksum();
  for(const id of [10,11]){
    const r=plan.rooms.get(id),east=id===11,side=east?1:-1;
    assert(!api.render(r,1).length);
    const wall=r.parts.find(p=>p.role==='wall'&&p.face===(east?'+z':'-z'));
    const batches=api.render(r);
    assert(wall);
    const strip=checkStrip(batches,r,wall,plan.destructible);
    if(settings.bedrooms)strips.push(strip);
    for(const [name,b] of batches){
      const {position:p,bid,uv,normal,color}=b.data;
      for(let i=0;i<b.count;i++){
        const j=3*i,u=(r.box.cx-p[j])*side,v=p[j+1],d=15.82-p[j+2]*side;
        assert.equal(bid[i],plan.destructible?wall.i+1:0);
        assert(u>=-3.301&&u<3.301&&v>.15&&v<2.41,'outside the back wall');
        assert(d>-.00001&&d<.27,'exceeds the wall contact depth');
        assert(p[j+2]*side>Math.max(side*r.stairZone.z0,side*r.stairZone.z1)+2,'stair approach');
        assert(v<.84||Math.abs(u)>.6,'crosses framed bakery print '+[name,id,u,v,d]);
        for(let k=j;k<j+3;k++)assert(Number.isFinite(normal[k]+color[k]));
        if(name==='vellaraSieve')assert(uv[i*2]>.5&&uv[i*2+1]>.81,'pin outside beech veneer');
        if(name==='vellaraLavagna'){
          const a=uv[i*2],t=uv[i*2+1];
          assert(a>0&&a<1&&t>0&&t<1&&east===(a>.5),'incorrect slate or ceramic');
          assert.equal(t<.25,v<.84,'ceramic overlaps chalk');
        }
      }
      const key=id+name+api.rail(r)+Number(plan.destructible),pos=p.slice(0,b.count*3);
      if(expected.has(key))assert.deepEqual(pos,expected.get(key),'wall varied between layouts');
      expected.set(key,pos);
    }
  }
  assert(!api.render(plan.rooms.get(12)).length);
  assert.equal(before,X.sim_checksum());
}
console.log('Bakers’ Row · 2 back walls across 4 layouts, ownership, clearance, strip lighting and print UVs passed');
assert.equal(strips.length,2);
module.exports=strips;
