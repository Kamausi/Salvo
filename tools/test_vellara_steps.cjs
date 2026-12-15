// node tools/test_vellara_steps.cjs — check the final batched positions
// against the installed native stair, wall and divider handles.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const file=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=f=>file('environment/'+f+'.js').toString();
const game=file('game.js').toString();
const X=new WebAssembly.Instance(new WebAssembly.Module(file('assets/sim.wasm'))).exports;
const layout=vm.runInNewContext(env('floorplan')+'\nSalvoRooms');
// The previous layout cuts the straps at a different rivet.
for(const fracture of [2,layout.fractureVersion(0)]){
X.sim_set_map(0);X.sim_set_mode(0);X.sim_spectate(0);X.sim_set_rules(0);
X.sim_init(1123,0,1,1,10000);
const plan=layout.install(X,{map:0,fracture,cascade:1,floorplan:layout.revision});
const world=[...plan.rooms.values()];
const parts=new Map(world.flatMap(r=>r.parts.map(p=>[p.i,p])));
const wash=['vellaraMajolica','ewerMarble','ewerBrass'];
const fruit=['counterSkin','counterReed','counterLeaf'],outdoor=['marketSkin','marketReed','marketLeaf'];
const keys=[...wash,...fruit,'vellaraOak','vellaraSieve','vellaraStone','vellaraSpall','plain','valeStone','wood','valeTimber','metal','plaster','vellaraDistemper','vellaraTrades','vellaraRoomPrint','ferroCasement'];
const MAT=Object.fromEntries([...keys,...outdoor].map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
Object.assign(MAT.ferroCasement,{map:{image:{width:256,height:512}},transparent:true,
  side:THREE.DoubleSide,opacity:.2,depthWrite:false});
const context={assetBytes:require('./asset-bytes.cjs'),THREE,Math,MAT,world,MAPID:0,LAMPS:[],vellaraCounterMaterials(){},freightMaterial(){},oasisWaterSkin(){},
  renderer:{capabilities:{isWebGL2:true},extensions:{has:()=>false}}};
function between(s,from,to){
  const a=s.indexOf(from),b=s.indexOf(to,a);
  assert(a>=0&&b>a,'missing geometry helper '+from);
  return s.slice(a,b);
}
const furniture=env('vellara-furnishings');
const script=[
  ...['const DUMMY =','const _v =','const smooth =','const AOF =','const COLC =','function lin(',
     'let CUR_BID =','const IDENT =','const hash3 =','function mixHex(','function rng32(']
    .map(a=>game.split('\n').find(l=>l.startsWith(a))),
  between(game,'class Batch {','// deterministic randomness'),
  between(game,'function face(id,','const FLOWERS ='),
  between(env('piazza'),'const MarketProduce','const vellaraProduce'),env('vellara-bins'),
  env('owners'),env('vellara-wash'),env('vellara-sieves'),env('room-finish'),env('vellara-damage'),
  between(env('terminal'),'function terminalPanel(','function terminalBoard('),
  between(env('terminal'),'function ferroCasement(','function terminalOfficeLights('),
  between(env('vellara-deliveries'),'function vellaraOak(','let vellaraGoods;'),
  between(furniture,'  const brass=','  const spines='),
  between(furniture,'  function tradePrints(','  // Align the beams'),
  `for(const k in MAT)BK[k]=new Batch();
   for(const r of world)ferroAssembly(r,()=>{
     const trade=VELLARA_PRINTS.findIndex(([key])=>r.name.includes(key));
     for(const s of vellaraRoomLayout(r)){
       vellaraRoomStairs(r,s,'#9a6257');
       for(const side of s.sides)vellaraWallWear(r,side,s);
     }
     if(trade>=0)stairReturn(r,trade);
     for(const w of r.windows){
       const f=facesOf(r.box).find(f=>f.id===w.face);
       FerroOwners.withId(w.i+1,()=>ferroCasement(f,w.u,(w.top+w.bottom)*.5,
         w.width-.008,w.top-w.bottom-.008,-r.thickness*.5));
     }
   });
   return {BK,facesOf,fpoint};`].join('\n');
const {BK,facesOf,fpoint}=vm.compileFunction(script,Object.keys(context))(...Object.values(context));
for(const key of outdoor)assert.equal(BK[key].count,0,'indoor stock leaked into '+key);
// Project the real batches onto the wall. Only the narrow strip between
// the handrail and the order board in these two rooms has a deeper shelf.
const racks=new Map(),shelfMaterials=new Set([...fruit,'wood','valeTimber','metal']);
for(const id of [8,9]){
  const r=plan.rooms.get(id),wall=r.parts.find(p=>p.role==='wall'&&p.face===r.edge);
  const f=facesOf(r.box).find(f=>f.id===r.edge);
  // Both racks are on X-facing walls. Their room tangents reverse the
  // exterior face, and the stair descends towards the positive end.
  assert(Math.abs(f.nx)===1);
  const step=r.parts.filter(p=>p.role==='step').sort((a,b)=>a.h-b.h)[0];
  const foot=Math.max(-(step.z0-f.cz)*f.tz,-(step.z1-f.cz)*f.tz);
  const center=(foot+f.W/2-r.thickness)/2;
  // The skin atlas is ordered citrus, apple, lemon, pear. Distinguish
  // the two halves of each shelf by UV, not by the requested fruit list.
  racks.set(wall.i,{f,center,back:f.cx-f.nx*r.thickness,
    tiles:id===8?[3,0,2,1]:[1,2,3,0],bins:[0,0,0,0],lips:new Set()});
}
const group=new THREE.Group(),seen=new Map();
// The four shop pairs have three different stair widths. Check both
// leaves and the two hinge barrels on each against their individual cuts.
const cupboards=new Map();
for(const id of [4,5,10,11,12,13,20,21]){
  const room=plan.rooms.get(id),axis=room.edge[1]==='x'?'z':'x';
  const steps=room.parts.filter(p=>p.role==='step'&&p.y0===0&&p.h>=1.81);
  const mid=(Math.min(...steps.map(p=>p[axis+0]))+Math.max(...steps.map(p=>p[axis+1])))/2;
  const site={axis,mid,steps,oak:new Set(),hinges:new Set(),pulls:new Set(),seams:new Map(),pairs:0};
  for(const p of steps)cupboards.set(p.i,site);
}
let triangles=0;
for(const key of keys){
  const m=BK[key].mesh(MAT[key]);
  assert(m,'missing '+key);
  group.add(m);
  const {attributes:a,index}=m.geometry;
  triangles+=index.count/3;
  if(key==='ferroCasement')continue;
  for(const field of Object.values(a))assert(field.array.every(Number.isFinite),'invalid '+key);
  for(let i=0;i<index.count;i+=3){
    const id=a.bid.getX(index.getX(i));
    for(const d of [1,2])assert.equal(a.bid.getX(index.getX(i+d)),id,'triangle spans supports');
  }
  for(let i=0;i<a.position.count;i++){
    const part=parts.get(a.bid.getX(i)-1);
    assert(part,'missing native support '+key);
    const {role,x0,x1,z0,z1,y0,h}=part;
    const x=a.position.getX(i),y=a.position.getY(i),z=a.position.getZ(i);
    const dx=Math.max(x0-x,0,x-x1),dz=Math.max(z0-z,0,z-z1);
    const id=part.i;
    if(!seen.has(id))seen.set(id,new Set());
    const tags=seen.get(id);
    const rack=racks.get(id);
    const u=rack?-(z-rack.f.cz)*rack.f.tz-rack.center:Infinity;
    const shelf=Math.abs(u)<.646&&y>.96&&y<1.54&&shelfMaterials.has(key)&&
      (rack.back-x)*rack.f.nx>0;
    if(shelf&&key==='valeTimber'&&dx>.2)rack.lips.add(y>=1.28?1:0);
    if(fruit.includes(key)){
      assert(shelf&&dx>0&&dz===0,'produce outside the shelf or wrong owner '+id);
      const tier=y>=1.28?1:0;
      assert(y>1.04+.27*tier&&y<1.263+.27*tier,'stock between tiers '+y);
      if(key==='counterSkin'){
        const bin=2*tier+Number(u>0);
        const tile=Number(a.uv.getX(i)>.5)+2*Number(a.uv.getY(i)<.5);
        assert.equal(tile,rack.tiles[bin],'wrong fruit tile on wall '+id+' bin '+bin);
        rack.bins[bin]++;
      }
    }
    if(role==='step'){
      assert(Math.max(dx,dz)<.061&&y<=h+.008&&y>=Math.max(-.001,y0-.306),'stair clearance '+id);
      const site=cupboards.get(id);
      if(key==='vellaraOak')assert(site,'cupboard on another stair');
      if(site&&(key==='vellaraOak'||key==='metal')){
        const {axis,mid,oak,hinges,pulls,seams}=site,d=Math.max(dx,dz);
        const t=axis==='x'?x:z,sign=Math.sign(t-mid);
        const gap=Math.min(t-part[axis+0],part[axis+1]-t);
        assert(gap>-.00001&&d<.05701&&y>.186&&y<1.45,'cupboard crosses riser '+id);
        if(key==='vellaraOak'){
          oak.add(id);
          if(gap<.00001&&Math.abs(d-.026)<.00001&&Math.abs(y-.818)<.565&&
            Math.abs(axis==='x'?a.normal.getZ(i):a.normal.getX(i))>.99){
            const k=[x,y,z].join(),uv=[a.uv.getX(i),a.uv.getY(i)];
            if(seams.has(k)){
              assert.deepEqual(uv,seams.get(k),'broken grain at riser '+id);
              site.pairs++;
            }
            else seams.set(k,uv);
          }
        }else if(d>.05){
          if(Math.abs(y-.818)>.36)hinges.add(sign*(y>.818?2:1));
          if(y>.74&&y<.77)pulls.add(sign);
        }
      }
      if(key==='vellaraStone'&&y>h+.001&&a.normal.getY(i)>.93)tags.add('tread');
      if(key==='wood'&&y<y0-.03)tags.add('stringer');
      if(key==='valeStone'&&y>.18)tags.add('side');
    }else if(role==='landing'){
      assert(Math.max(dx,dz)<.001&&y<=y0+.001&&y>=y0-.16,'landing frame '+id);
      tags.add('header');
    }else{
      assert(['wall','divider'].includes(role),'fittings attached to '+role);
      const reach=(wash.includes(key)||shelf) ? .219 : .106;
      assert(Math.max(dx,dz)<reach&&y>=y0-.001&&y<h+.001,'wall fixture '+id);
      if(key==='metal')tags.add('bracket');
      if(key==='vellaraRoomPrint'){
        const u=a.uv.getX(i)*1024,v=(1-a.uv.getY(i))*1024;
        assert(u>512&&u<1024&&v>832&&v<896,'market slip sampled a wayfinding sign');
        tags.add('orders');
      }
    }
  }
}
for(const {steps,oak,hinges,pulls,seams,pairs} of new Set(cupboards.values())){
  assert.equal(oak.size,steps.length,'missing oak leaf section');
  assert.equal(hinges.size,4,'missing knuckle');
  assert.equal(pulls.size,2,'missing drop ring');
  assert(pairs>0&&seams.size===pairs,'missing plank cut');
}
for(const [id,rack] of racks){
  assert.equal(rack.lips.size,2,'missing shelf lip on wall '+id);
  assert(rack.bins.every(n=>n>0),'missing fruit on wall '+id);
}
let treads=0,open=0;
for(const r of world){
  const divider=r.parts.find(p=>p.role==='divider');
  const wall=r.parts.find(p=>p.role==='wall'&&p.face===r.edge);
  if(r.name.includes('Market'))assert(seen.get(wall.i)?.has('orders'),'missing market slips');
  if(divider)assert(seen.get(divider.i)?.has('bracket'),'missing return rail');
  if(wall)assert(seen.get(wall.i)?.has('bracket'),'missing wall rail');
  for(const p of r.parts){
    const tags=seen.get(p.i);
    if(p.role==='step'){
      assert(tags?.has('tread'),'missing upward face '+p.i);
      assert(tags.has(divider?'stringer':'side'),'unsupported step '+p.i);
      treads++;if(divider)open++;
    }
    if(p.role==='landing')assert(tags?.has('header'),'unsupported landing '+p.i);
  }
}
const test=fs.readFileSync(path.join(__dirname,'check_portals.js'),'utf8');
const portals=vm.compileFunction('return ('+test+')();',
  ['THREE','MAPID','MAT','floorplan','worldGroup','facesOf','fpoint']);
// This isolated pass has the glass and stairs, without the separate counter props.
const count=portals(THREE,0,MAT,{rooms:plan.rooms,destructible:false},group,facesOf,fpoint);
assert.equal(count,world.reduce((sum,r)=>sum+r.windows.length+r.doors.length,0));
console.log('Vellara stairs verified, 8 cupboards, '+treads+' treads, '+open+' open steps, '+count+' openings, '+triangles+' triangles.');
}
