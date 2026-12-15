// node tools/studio/cartwheel/measure.cjs [--points]
// Measure the wheel before the batch merges it with the rest of the cart.
// Coordinates are in metres along the bed, up and out from the axle centre.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {values:options}=require('node:util').parseArgs({options:{points:{type:'boolean'}}});
const THREE=require('../../three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../../../src',file));
function section(file,start,end){
  const src=read(file).toString(),a=src.indexOf(start),b=src.indexOf(end,a+1);
  assert(a>=0&&b>a,'Cannot find '+start+' in '+file);
  return src.slice(a,b);
}

// Capture the exact indexed geometry and placement matrix passed to Batch.add.
// The game reuses DUMMY.matrix for each part. Cargo and paint need no renderer.
const pieces=[],BK={};
for(const material of ['metal','wood','valeTimber','marketReed','vellaraCanvas']){
  BK[material]={add(g,m){
    if(material==='wood'||material==='metal')pieces.push({material,g,m:m.clone()});
  }};
}
const {cart,marketFrame}=vm.runInNewContext([
  section('game.js','function box(','function makeStyle('),
  section('environment/oasis.js','function marketFrame(','function soukAwning('),
  section('environment/piazza.js','function cart(','function piazzaEarth('),
  '({cart,marketFrame})'
].join('\n'),{THREE,DUMMY:new THREE.Object3D(),BK,
  vellaraMarket(){},vellaraBasket(){},MarketProduce:{basket(){},finish(){}}});

const V=THREE.Vector3,eps=1e-6;
const radius=p=>Math.hypot(p.x,p.y);
const angle=p=>Math.atan2(p.y,p.x);
const box=points=>new THREE.Box3().setFromPoints(points);
const close=(a,b,tol=eps)=>assert(Math.abs(a-b)<=tol,`Unexpected wheel dimension: ${a} vs ${b}`);

// Phase of a vertex counterclockwise from +X, modulo one pitch.
// Repeated seam vertices and separate face normals can share a direction.
function phase(points,count){
  const pitch=2*Math.PI/count,first=angle(points[0]);
  let offset=first-pitch*Math.floor(first/pitch);
  if(offset>pitch-eps)offset=0;
  const slots=new Set();
  for(const p of points){
    const a=angle(p)-offset,k=Math.round(a/pitch);
    close(a,k*pitch);
    slots.add((k+count)%count);
  }
  assert.equal(slots.size,count,'Missing radial repeat');
  return offset;
}

function torus({g,points}){
  const {tubularSegments:segments,radialSegments:sides}=g.parameters;
  const radii=points.map(radius),outer=Math.max(...radii),inner=Math.min(...radii);
  const r=(outer+inner)/2,tube=(outer-inner)/2;
  for(const p of points)close(Math.hypot(radius(p)-r,p.z),tube);
  close(phase(points,segments),0);
  return {radius:r,tube,segments,sides};
}

function cylinder({g,points}){
  const {min,max}=box(points),sides=g.parameters.radialSegments;
  const edge=points.filter(p=>radius(p)>eps),r=radius(edge[0]);
  for(const p of edge)close(radius(p),r);
  return {radius:r,depth:max.z-min.z,z:(min.z+max.z)/2,sides,phase:phase(edge,sides)};
}

function spokes(blades){
  const start=phase(blades.map(b=>b.centre),blades.length);
  const aligned=blades.map(({centre,points})=>{
    const turn=new THREE.Matrix4().makeRotationZ(-angle(centre));
    return box(points.map(p=>p.clone().applyMatrix4(turn)));
  });
  const {min,max}=aligned[0];
  // Object3D.lookAt tips a vertical spoke slightly to resolve its up vector.
  for(const b of aligned){
    for(const k of ['x','y','z']){
      close(b.min[k],min[k],.00002);
      close(b.max[k],max[k],.00002);
    }
  }
  return {inner:min.x,outer:max.x,width:max.y-min.y,depth:max.z-min.z,phase:start};
}

function wheel({pt,D},tyre){
  const origin=pt(0,0,0),centre=new V().setFromMatrixPosition(tyre.m);
  const u=pt(1,0,0).sub(origin),out=pt(0,0,1).sub(origin);
  if(out.dot(centre.clone().sub(origin))<0)out.negate();
  const inverse=new THREE.Matrix4().makeBasis(u,new V(0,1,0),out).setPosition(centre).invert();
  // The two tori share a centre. The axle extends between wheels, so it
  // belongs to the chassis and is excluded from the three coaxial fittings.
  const local=pieces.map(({g,m,material})=>{
    const transform=inverse.clone().multiply(m);
    return {g,material,transform,centre:new V().setFromMatrixPosition(transform)};
  });
  const rings=local.filter(p=>p.g.type==='TorusGeometry'&&p.centre.length()<eps);
  const blades=local.filter(p=>p.g.type==='BoxGeometry'&&p.material==='wood'&&Math.abs(p.centre.z)<eps);
  const fittings=local.filter(p=>p.g.type==='CylinderGeometry'&&radius(p.centre)<eps&&p.centre.z>=-eps)
    .sort((a,b)=>a.centre.z-b.centre.z);
  assert.equal(rings.length,2);
  assert.equal(fittings.length,3);
  assert(blades.length>0);
  let triangles=0;
  const all=[];
  for(const p of [...rings,...blades,...fittings]){
    const {position}=p.g.attributes;
    p.points=Array.from({length:position.count},(_,i)=>new V().fromBufferAttribute(position,i).applyMatrix4(p.transform));
    all.push(...p.points);
    triangles+=p.g.index.count/3;
  }
  const {min,max}=box(all);
  close(min.y+centre.y,0);
  assert(max.z+out.dot(centre.clone().sub(origin))<=D/2+eps,'Cap outside cart');
  const [hub,collar,cap]=fittings.map(cylinder);
  close(hub.z,0);
  assert(cap.z>collar.z&&collar.z>hub.z,'Cap must face out');
  return {all,units:'m',diameter:max.y-min.y,spokes:blades.length,spoke:spokes(blades),
    rim:torus(rings.find(p=>p.material==='wood')),tyre:torus(rings.find(p=>p.material==='metal')),
    hub,collar,cap,vertices:all.length,triangles,bounds:[min.toArray(),max.toArray()]};
}

// Survey every native handcart. Both sides and both street directions must
// produce the same fixture after dropping Float32 roundoff below 0.1 µm.
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
const boxes=new Float32Array(sim.memory.buffer,sim.sim_boxes(),sim.sim_box_count()*7);
const orientations=new Set();
const encode=obj=>JSON.stringify(obj,(_,v)=>typeof v==='number'?+v.toFixed(7):v);
let record,points;
for(let i=0;i<sim.sim_box_count();i++){
  const [x0,y0,z0,x1,h,z1,kind]=boxes.subarray(i*7,i*7+7);
  if(kind!==8)continue;
  const b={i,kind,x0,y0,z0,x1,h,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0};
  orientations.add(b.w>b.d);
  pieces.length=0;
  cart(b);
  const tyres=pieces.filter(p=>p.g.type==='TorusGeometry'&&p.material==='metal');
  assert.equal(tyres.length,2,'Missing handcart wheel');
  for(const tyre of tyres){
    const {all,...measurements}=wheel(marketFrame(b),tyre);
    record??=measurements;
    assert.equal(encode(measurements),encode(record),'Different wheel on cart '+i);
    // Retain the small vertical-spoke tilt from the first wheel. Collapse
    // only duplicated positions along UV seams and hard normal boundaries.
    if(options.points&&!points){
      const unique=new Map();
      for(const p of all)unique.set(encode(p.toArray()),p.toArray());
      points=[...unique.values()];
    }
  }
}
assert.equal(orientations.size,2,'Missing handcart orientation');
console.log(encode({...record,points}));
