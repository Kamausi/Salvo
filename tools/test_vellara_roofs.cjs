// node tools/test_vellara_roofs.cjs — replay the Old Town roof sites without WebGL.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const env=name=>read('environment/'+name+'.js').toString();
const game=read('game.js').toString();
function part(a,b){
  const i=game.indexOf(a),j=game.indexOf(b,i+1);
  assert(i>=0&&j>i,'Missing source section '+a);
  return game.slice(i,j);
}
const plan=vm.runInNewContext(env('vellara-roofs')+'\nvellaraRoofPlan');
const eps=1e-8;
function checkedPlan(b,random){
  // Every facade after this one depends on exactly the original draws.
  const draws=[];
  const result=plan(b,()=>{const v=random();draws.push(v);return v;});
  let i=0;
  const site=margin=>({x:b.x0+margin+draws[i++]*(b.x1-b.x0-2*margin),
                       z:b.z0+margin+draws[i++]*(b.z1-b.z0-2*margin)});
  const flues=[site(.8),site(.8)];
  const tank=draws[i++]<.6?site(1):null;
  const rod=draws[i++]<.5?site(.6):null;
  assert.equal(i,draws.length,'Flat roof changed the town random stream');
  assert.equal(result.flues.length,2);
  const occupied=[];
  function fitting(p,initial,r){
    if(!initial)return assert.equal(p,null);
    const edge=q=>Math.min(q.x-b.x0,b.x1-q.x,q.z-b.z0,b.z1-q.z)-r;
    const space=q=>occupied.every(s=>Math.max(Math.abs(s.x-q.x),Math.abs(s.z-q.z))>=s.r+r+.06-eps);
    assert(p&&edge(p)>=.125-eps,'Fitting off roof '+JSON.stringify(b));
    assert(space(p),'Intersecting fittings at '+JSON.stringify(p));
    if(edge(initial)>=.125&&space(initial)){
      assert.equal(p.x,initial.x,'Moved clear fitting X');
      assert.equal(p.z,initial.z,'Moved clear fitting Z');
    }
    occupied.push({...p,r});
  }
  fitting(result.tank,tank,.62);
  flues.forEach((p,j)=>fitting(result.flues[j],p,.42));
  fitting(result.rod,rod,.095);
  return result;
}

// Keep the real style, door, window, balcony and omitted bay draws. The art
// sinks and unseeded trim can be skipped. Include all four perimeter rows.
const noop=()=>{};
const ctx=vm.createContext({
  THREE,MAPID:0,MAT:{},LAMPS:[],Batch:{omit:false},townVerge:{tower:noop},
  fbox:noop,fput:noop,box:noop,put:noop,rivieraSurfaces:noop,vellaraDrain:noop,
  vellaraStreetPlate:noop,vellaraEaves:noop,gableRoof:noop,vellaraRoofPlan:checkedPlan
});
vm.runInContext([
  part('function rng32(','function fbox('),
  part('const fpoint =','@@SALVO_INCLUDE:environment/floorplan'),
  ...['floorplan','owners','stairs','landmarks','facades'].map(env),
  part('function roofFor(','@@SALVO_INCLUDE:environment/landmarks'),
  part('function house(b,','// ---------- props built'),
  part('function townContent(boxes)','for (const b of boxes) {')+'}',
  `let CUR_BID=0;
   function rivieraAdvance(n){while(n--)RND();}
   function build(boxes){RND=rng32(7);townContent(boxes);}
   this.rooms=SalvoRooms;this.owner=()=>CUR_BID;`
].join('\n'),ctx);
for(const name of ['buildRoom','roomFront','rivieraShell','rivieraSteeple','rivieraFront',
  'rivieraSign','rivieraStock','rivieraPane','rivieraEndWall','rivieraNumber','vellaraPlinth',
  'towerFace','wallLamp','valeGeraniums','valeBlossom','vellaraBellDoor'])ctx[name]=noop;
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
for(const fracture of new Set([2,ctx.rooms.fractureVersion(0)])){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  ctx.HALF=X.sim_half();
  ctx.floorplan=ctx.rooms.install(X,{map:0,fracture,floorplan:ctx.rooms.revision});
  const houses=[],tanks=[];
  let roofs=0,cisterns=0,rods=0;
  ctx.vellaraRoof=(b,S,sites)=>{
    roofs++;
    if(sites.rod)rods++;
    if(sites.tank)cisterns++;
    if(!Number.isInteger(b.i))return assert.equal(ctx.owner(),0);
    const room=ctx.floorplan.rooms.get(b.i);
    assert.equal(ctx.owner(),room.roof.i+1,room.name);
    houses.push(b.i);
    if(sites.tank)tanks.push(b.i);
    if(b.i===16){
      assert(Math.abs(sites.tank.x+8.03430)<.00001&&Math.abs(sites.tank.z-13.79384)<.00001,
        'Changed the tank outside the West Bell Tower');
    }
  };
  const rooms=[...ctx.floorplan.rooms.values()].sort((a,b)=>a.id-b.id);
  const before=X.sim_checksum();
  ctx.build(rooms.map(r=>r.box));
  assert.equal(X.sim_checksum(),before);
  assert.deepEqual(houses,[4,5,6,7,8,11,12,15,16,17,20,21,22,23]);
  assert.deepEqual(tanks,[4,5,8,12,15,16,17,20,21,23]);
  assert.equal(roofs,34);
  assert.equal(cisterns,23);
  assert.equal(rods,21);
  console.log(`Vellara v${fracture}: ${roofs} flat roofs, ${roofs*2} flues, ${cisterns} tanks, ${rods} rods`);
}
// The narrow annexes must also work when every fitting picks one point.
for(const [w,d] of [[1.5,6],[6,1.5],[4.5,8],[8,4.5]]){
  const b=Object.freeze({x0:-17,x1:w-17,z0:24,z1:24+d});
  for(const value of [0,.25,.49,.5,.59,.6,.999])checkedPlan(b,()=>value);
  for(let n=0;n<512;n++)checkedPlan(b,ctx.rng32(n));
}
