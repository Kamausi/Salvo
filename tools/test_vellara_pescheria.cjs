// Assemble both courtyard walls in actual Classic batches, before WebGL.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(__dirname+'/../src/'+file);
const env=key=>read('environment/'+key+'.js').toString();
const game=read('game.js').toString();
function section(src,a,b){
  const i=src.indexOf(a),j=src.indexOf(b,i+1);
  assert(i>=0&&j>i,a);
  return src.slice(i,j);
}
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const ink='vellaraPescheria',materials={};
for(const k of ['valeLime','valeTimber','metal','lamp','plain'])materials[k]=new THREE.MeshStandardMaterial();
const caps=[];
const context={THREE,MAT:materials,LAMPS:[],SHARED_MATS:new Set(),SHARED_TEX:new Set(),
  std:o=>new THREE.MeshStandardMaterial(o),
  Path2D:class{constructor(d){this.d=d;}},
  canvasTex(w,h,paint){
    assert.equal(w,2048);assert.equal(h,512);
    let depth=0;
    paint({
      beginPath(){},save(){depth++;},restore(){depth--;},scale(){},translate(){},rotate(){},arc(){},
      fillRect(){},strokeRect(){},stroke(){},createLinearGradient:()=>({addColorStop(){}}),
      fill(p){if(p&&this.fillStyle==='#ffedbd'&&p.d.startsWith('M')&&!p.d.startsWith('M-'))caps.push(p.d);}
    },w,h);
    assert.equal(depth,0,'canvas state');
    return new THREE.DataTexture(new Uint8Array(w*h*4),w,h);
  }};
const api=vm.runInNewContext([
  env('floorplan'),env('owners'),env('vellara-pages'),
  section(game,'const COLC =','const SUN ='),
  section(game,'const DUMMY =','const FLOWERS ='),
  section(env('piazza'),'function oasisWaterSkin(','\n}')+'\n}',
  section(env('facades'),'function vellaraBend(','\n}')+'\n}',
  env('vellara-pescheria'),
  `let MAPID=0;
  function hang(rooms,map=0){
    MAPID=map;
    RND=rng32(7);
    BK=Object.fromEntries(Object.keys(MAT).map(k=>[k,new Batch()]));
    vellaraPescheria(rooms);
    if(CUR_BID||RND()!==rng32(7)())throw Error('Leaked wall or changed town RNG');
    return BK;
  }
  ({hang,plans:SalvoRooms,pages:vellaraPages})`
].join('\n'),context);

let previous;
function check(mode,fracture){
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(0);x.sim_set_mode(mode);x.sim_set_rules(0);x.sim_init(1123,0,1,1,10000);
  const {rooms}=api.plans.install(x,{map:0,floorplan:api.plans.revision,fracture,...(fracture===3?{cascade:2,bedrooms:1}:{cascade:1})});
  const boxes=()=>new Float32Array(x.memory.buffer,x.sim_boxes(),7*x.sim_box_count());
  const before=boxes().slice(),seed=x.sim_checksum();
  const arcade=rooms.get(19),baker=rooms.get(11);
  const facade=arcade.parts.find(p=>p.face==='+x'&&p.role==='wall');
  const pier=baker.parts.find(p=>p.face==='-z'&&p.role==='wall'&&p.x0>21&&p.y0===0);
  assert(facade&&pier);
  const ladders=new Float32Array(x.memory.buffer,x.sim_ladders(),6*x.sim_ladder_count());
  const climbs=[];
  for(let i=0;i<ladders.length;i+=6){
    const [x,z,nx,nz]=ladders.subarray(i,i+6);
    climbs.push([x+.42*nx,z+.42*nz]);
  }
  assert(climbs.some(([x,z])=>Math.abs(x-12.54)<.01&&z===-1.5));
  assert(!Object.values(api.hang(rooms,4)).some(b=>b.count),'painted a different settlement');
  if(!previous)assert(!materials[ink]);
  const bk=api.hang(rooms);
  let triangles=0;
  const lamps=new Set(),bounds=new Map(),panels=[];
  for(const [key,b] of Object.entries(bk)){
    const m=b.mesh(materials[key]);
    assert(m,key+' empty');
    const {position:p,normal:n,uv,color,bid}=m.geometry.attributes;
    assert([n,uv,color,p].every(a=>a.array.every(Number.isFinite)),key+' invalid attributes');
    const q=new THREE.Vector3();
    triangles+=m.geometry.index.count/3;
    for(let i=0;i<p.count;i++){
      assert(Math.abs(q.fromBufferAttribute(n,i).length()-1)<.001,key+' normal');
      const {x,y,z}=q.fromBufferAttribute(p,i);
      const id=bid.getX(i),stall=id===facade.i+1;
      assert(stall||id===pier.i+1,key+' owner');
      if(!bounds.has(id))bounds.set(id,new THREE.Box3());
      bounds.get(id).expandByPoint(q);
      assert(y>2.36,key+' overhang below head clearance at '+q.toArray());
      if(stall){
        // Keep the whole span to one side of the climb, including
        // triangles with no vertices at the width of the drainpipe.
        for(const [cx,cz] of climbs)if(Math.abs(cx-12)<1)assert(z>cz+.6,key+' climb axis');
        assert(x>11.999&&x<13.18&&Math.abs(z-.89)<1.77&&y<3.433,key+' arcade and sill clearance');
        if(key!==ink&&Math.abs(z-.89)<1.665&&Math.abs(y-3.045)<.248)
          assert(x<13.097,key+' breaks through painted sign');
        if(key==='lamp')lamps.add(Math.round((z-.89)/1.11));
        if(key===ink&&Math.abs(n.getX(i)-1)<.001){
          assert(uv.getY(i)>=.34, 'sampled the bottom strip on the front');
          panels.push([z,uv.getX(i),y,uv.getY(i)]);
        }else if(key===ink){
          assert(uv.getY(i)<.3, 'sampled lettering on a return');
        }
      }else{
        assert(z<7.001&&z>6.16&&x>pier.x0&&x<pier.x1&&y<3.85,key+' planter bounds '+q.toArray());
        assert(!(z>6.91&&Math.abs(x-22.29)<.065&&y<3.0),key+' conduit');
      }
    }
    m.geometry.dispose();
  }
  assert.deepEqual(lamps,new Set([-1,0,1]));
  assert.equal(bounds.size,2);
  for(const box of bounds.values())assert(box.min.x<=12||box.max.z>=7,'floating mount');
  const lo=panels.find(([z,u,y])=>z>2.56&&u<.01&&y<2.75);
  const hi=panels.find(([z,u,y])=>z< -.78&&u>.99&&y>3.34);
  assert(lo&&hi&&2048*(hi[1]-lo[1])/(lo[0]-hi[0])>=512,'undersampled or mirrored letters');
  assert(512*(hi[3]-lo[3])/(hi[2]-lo[2])>=512,'undersampled or inverted letters');
  assert(triangles<30000,"Budget "+triangles);
  const frames=Object.values(bk).map(b=>b.data.position.slice(0,b.count*3));
  if(previous)assert.deepEqual(previous,frames,'mounts moved with slots or restart');
  previous=frames;
  assert.deepEqual(boxes(),before);assert.equal(x.sim_checksum(),seed);
  assert.equal(context.LAMPS.length,0);
  // A narrower replacement wall must veto the entire canopy.
  const changed={...arcade,parts:arcade.parts.map(p=>p===facade?{...p,z1:1.25}:p)};
  const empty=api.hang(new Map([[19,changed]]));
  assert(!Object.values(empty).some(b=>b.count));
  return triangles;
}
for(const mode of [0,15])for(const v of [2,3])check(mode,v);
assert.equal(caps.length,9,'nine capitals on one shared paint canvas');
assert.equal(caps[1],caps[5]);
assert.equal(context.SHARED_TEX.size,1);
const {w,h,cols,rows,tile,side}=api.pages.bake(materials[ink].map).userData.page;
assert.deepEqual([w,h,cols,rows,tile,side],[2048,512,4,1,512,544]);
console.log('East arcade and bakery sign, lamps, lettering density, mounts and clearance passed.');
