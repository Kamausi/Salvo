// Native shop wall ownership, cross-part lighting and lossless replay resets.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const game=read('game.js').toString();
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const env=f=>read('environment/'+f+'.js').toString();
const stairs=env('stairs');
const kit=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  game.split('\n').find(line=>line.startsWith('function rng32(')),
  ...['floorplan','owners','vellara-patterns','room-finish','vellara-bench'].map(env),
  stairs.slice(stairs.indexOf('function vellaraCabinet('),stairs.indexOf('function vellaraBoards(')),
  // Run the actual shelf allocator. Omit loose props, ceiling and food in
  // this fixture. A pale slab samples the cross-part light at each counter.
  env('vellara-furnishings').replace('function fittings(f,u,base,rand){',
    'function fittings(){return {shelves(){},counter(){}}} function skip(){')
    .replace('if(trade>=0)stairReturn(room,trade);','').replace('rafters(room,storey,tint);',''),
  `const MAPID=0,LAMPS=[],renderer={capabilities:{isWebGL2:true}};
  function vellaraCounterMaterials(){}
  function freightMaterial(k,w,h,paint){
    if(BK[k])return;
    paint({createImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),fillRect(){},
      putImageData(im){
        let lo=255,hi=0;
        for(let k=0;k<im.data.length;k+=4){
          lo=Math.min(lo,im.data[k]);hi=Math.max(hi,im.data[k]);
          if(im.data[k+3]!==255)throw Error("Transparent joinery paint");
        }
        if(lo<80||hi<205||hi-lo<30)throw Error("Missing oak grain");
      }},w,h);
    BK[k]=new Batch();
  }
  function build(sim){
    BK=Object.fromEntries(['valeTimber','plain','metal','lamp','ewerMarble','slab','wood','vellaraRoomPrint','ewerBrass']
      .map(k=>[k,new Batch()]));
    vellaraBench.begin();
    const plan=SalvoRooms.install(sim,{map:0,fracture:3,floorplan:SalvoRooms.revision});
    for(const room of plan.rooms.values()){
      if(![8,9,10,11,12,13,16,17,18,19,20,21].includes(room.id))continue;
      ferroAssembly(room,()=>{
        const s=vellaraRoomLayout(room)[0];
        vellaraRoomGallery(s,VELLARA_PRINTS.findIndex(([key])=>room.name.includes(key)));
        const p=room.parts.find(p=>p.role==='cabinet'&&!p.y0);
        FerroOwners.withId(p.i+1,()=>vellaraCabinet(room,p,{door:'#745331',shutter:'#629578'}));
        const {f}=s.sides.find(s=>s.f.id===p.face);
        const u=((p.x0+p.x1)*.5-f.cx)*f.tx+((p.z0+p.z1)*.5-f.cz)*f.tz;
        const g=new THREE.PlaneGeometry(1.72,.36,24,8).rotateX(-Math.PI/2);
        FerroOwners.withId(p.i+1,()=>fput('slab',g,f,u,p.h+.018,.213,'#949494'));
        vellaraFurnishings(room,{door:'#745331'},[s]);
      });
    }
    const group=new THREE.Group();
    for(const [key,b] of Object.entries(BK)){
      const m=b.mesh(new THREE.MeshBasicMaterial());
      if(m){m.name=key;group.add(m);}
    }
    return {plan,group};
  }
  ({build,bench:vellaraBench})`
].join('\n'),{THREE,mixHex:c=>c});
function scene(expand){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const {group,plan}=kit.build(X);
  if(expand)for(const o of group.children)o.geometry=o.geometry.toNonIndexed();
  const before=X.sim_checksum();
  const boxes=new Map([...plan.rooms.values()].flatMap(r=>r.parts.map(p=>[p.i+1,p])));
  for(const name of ['vellaraJoinery','ewerBrass']){
    const {position:p,normal:n,bid,uv}=group.getObjectByName(name).geometry.attributes;
    const counts=new Map();
    assert.equal(uv.count,p.count);
    assert(uv.array.every(Number.isFinite)&&n.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++){
      const key=bid.getX(i),b=boxes.get(key),x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.equal(b.role,'cabinet');
      // The knob, at 413 mm, is the only detail proud of the case.
      const margin=name==='ewerBrass'?.01301:.00001;
      assert(x>=b.x0-margin&&x<=b.x1+margin&&z>=b.z0-margin&&z<=b.z1+margin&&y>b.y0&&y<b.h,
             name+' extends beyond cabinet '+key);
      counts.set(key,(counts.get(key)||0)+1);
    }
    assert.equal(counts.size,12);
    assert(new Set(counts.values()).size===1&&counts.values().next().value>900);
  }
  const {color,bid}=group.getObjectByName('slab').geometry.attributes;
  const unlit=color.array.slice();
  kit.bench.finish(group);
  const lit=color.array.slice(),lights=kit.bench.emitters(group);
  const update=kit.bench.lighting(group);
  assert.equal(lights.length,8);
  const cabinets=new Set(),walls=new Set();
  for(const l of lights){
    const room=[...plan.rooms.values()].find(r=>r.parts.some(p=>p.i===l.counter));
    const wall=room.parts.find(p=>p.i===l.support);
    assert.equal(wall.role,'wall');
    assert.equal(l.f.id,wall.face);
    assert(l.y-.017>l.base+.39 && l.half>.32);
    walls.add(l.support);cabinets.add(l.counter);
    for(const s of [-1,1]){
      const a=l.u+s*(l.half+.042);
      const x=l.f.cx+a*l.f.tx,z=l.f.cz+a*l.f.tz;
      assert(wall.x0-.001<=x&&wall.x1+.001>=x&&wall.z0-.001<=z&&wall.z1+.001>=z,
             'Emitter extends across neighbouring wall in '+room.name);
    }
    update(new Set([l.support]));
    let dimmed=0;
    for(let i=0;i<bid.count;i++){
      const match=bid.getX(i)===l.counter+1;
      const a=match?unlit:lit,j=i*3;
      for(let k=j;k<j+3;k++)assert.equal(color.array[k],a[k]);
      if(match&&lit[j]>unlit[j]){
        assert(lit[j]>lit[j+1]&&lit[j+1]>lit[j+2]);dimmed++;
      }
    }
    assert(dimmed>50);
    const version=color.version;
    update(new Set([l.support]));
    assert.equal(color.version,version);
    update(new Set());
    assert.deepEqual(color.array,lit);
  }
  assert.equal(cabinets.size,8);
  assert.equal(walls.size,8);
  const lamp=group.getObjectByName('lamp').geometry.attributes;
  for(const v of lamp.bid.array)assert(walls.has(v-1));
  update(walls);
  assert.deepEqual(color.array,unlit);
  kit.bench.lighting(group);
  assert.deepEqual(color.array,lit);
  assert.equal(X.sim_checksum(),before);
  return group;
}
const indexed=scene(false);
scene(true);
assert.equal(kit.bench.emitters(indexed).length,8);
console.log('Old Town work lights passed on all eight shelves with indexed and expanded meshes');

// Inspect both receivers of stock contact shadows. Leave every optional
// slot empty, then fill the same shelf without moving the camera or board.
const source=env('vellara-furnishings').split('  return function vellaraFurnishings(')[0];
const surfaces=[];
const shelves=vm.runInNewContext(env('vellara-stock')+'\n'+source+
  'stock=kit();return fittings;})();\nvellaraFurnishings',{
    THREE,BK:{vellaraBottle:{}},MAT:{vellaraBottle:{}},oasisWaterSkin(){},fbox(){},
    fput(key,g,f,x,y,z){
      if(key==='valeTimber'&&g.type==='PlaneGeometry')surfaces.push({g,x,y,z});
    }
  });
for(const type of ['jar','bottle']){
  surfaces.length=0;
  for(const fill of [0,.95])shelves({},0,0,()=>fill).shelves(1.52,type,1);
  assert.equal(surfaces.length,4);
  for(let i=0;i<2;i++){
    const {g,x,y,z}=surfaces[i],full=surfaces[i+2];
    assert.deepEqual([x,y,z],[full.x,full.y,full.z]);
    const open=g.userData.hearthLight,shaded=full.g.userData.hearthLight;
    assert(open.every((k,j)=>k>0&&k<=1&&shaded[j]>0&&shaded[j]<=1));
    assert(open.some((k,j)=>k>.8&&shaded[j]<.5&&Math.abs(g.attributes.position.getX(j))<.23),type+' does not shade the '+(i?'backboard':'plank'));
    const expected=i?'getZ':'getY';
    const {position,normal}=g.attributes;
    for(let j=0;j<position.count;j++){
      assert(Math.abs(normal[expected](j)-1)<1e-5);
      assert(Math.abs(position[expected](j)+(i?z:y)-(i?.0385:.041))<1e-5);
    }
  }
}
console.log('Jar and bottle shade follows occupied slots on both faces. Cabinet hardware bounds passed.');

// Optional cross-check against the real browser export (coordinates are
// rounded to five decimals). No shader, texture or browser stub in this input.
if(process.argv[2]){
  const rows=fs.readFileSync(process.argv[2],'utf8').split('\n')
    .filter(s=>s.endsWith(' 8.8 5.24 2.24 0')).map(s=>s.split(' ').map(Number));
  const emitters=[...kit.bench.emitters(indexed),...require('./test_vellara_forno.cjs'),
    ...require('./test_vellara_showcase.cjs'),...require('./test_vellara_provisions.cjs'),
    ...require('./test_vellara_cantina.cjs'),...require('./test_vellara_guide.cjs')];
  assert.equal(emitters.length,22);
  assert.equal(new Set(emitters.map(l=>l.counter)).size,emitters.length,'overlapping light receivers');
  assert.equal(rows.length,2*emitters.length);
  const owners=new Map();
  for(const row of rows){
    const corners=[0,5,10].map(i=>new THREE.Vector3().fromArray(row,i));
    const [a,b,c]=corners;
    const n=b.clone().sub(a).cross(c.clone().sub(a));
    assert(n.y<0&&n.x===0&&n.z===0);
    const l=emitters.find(({f,u,y,out,half})=>corners.every(p=>{
      const x=p.x-f.cx,z=p.z-f.cz;
      return Math.abs(Math.abs(x*f.tx+z*f.tz-u)-half)<.00001
        &&Math.abs(Math.abs(x*f.nx+z*f.nz-out)-.017)<.00001&&Math.abs(p.y-y+.017)<.00001;
    }));
    assert(l,'Emitter does not line up with rendered diffuser');
    const points=owners.get(l)??[];
    points.push(...corners.map(p=>p.toArray().join(',')));
    owners.set(l,points);
  }
  assert.equal(owners.size,emitters.length);
  for(const points of owners.values())assert(points.length===6&&new Set(points).size===4);
  console.log('All 22 baked emitters match the runtime positions and face down.');
}
