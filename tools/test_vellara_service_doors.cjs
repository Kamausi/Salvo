// Check the two service entrances as assembled on the native Old Town plans.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(__dirname+'/../src/'+file);
const env=key=>read('environment/'+key+'.js').toString();
const game=read('game.js').toString(),sim=new WebAssembly.Module(read('assets/sim.wasm'));
function part(a,b){
  const i=game.indexOf(a),j=game.indexOf(b,i);
  assert(i>=0&&j>i,a);
  return game.slice(i,j);
}
const api=vm.runInNewContext([
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','stairs','vellara-alloy','vellara-shutters','facades'].map(env),
  `const MAPID=0,HALF=30,LAMPS=[],MAT={metal:{},valeStone:{}},SHARED_MATS=new Set(),SHARED_TEX=new Set();
   const std=options=>new THREE.MeshStandardMaterial(options),loadSurfaceTexture=()=>new THREE.Texture();
   vellaraAlloySurface.tile={map:new THREE.Texture(),normalMap:new THREE.Texture()};
   function ferroCasement(){}
   rivieraNumber=valeBlossom=()=>{};
   let floorplan;
   const service=vellaraService.paint,batches=()=>new Proxy({},{get:(o,k)=>o[k]??=new Batch()});
   function assemble(room,id,lit,shell=false){
     const f=facesOf(room.box).find(f=>f.id===id);
     f.openings=room.doors.concat(room.windows).filter(d=>d.face===id);
     const S={wall:'#c67e56',door:'#6d846a',shutter:'#4a7635',plinth:'#8b7254',stone:'#cebbaf',trim:'#e7c199'};
     RND=()=>{throw Error('advanced town seed')};
     if(!shell)BK=batches();
     vellaraService.paint=lit?service:()=>null;
     ferroAssembly(room,()=>{
       const b=room.box;
       if(shell)rivieraShell(b,S,b.w,b.h,b.d,b.cx,b.cz,room);
       roomFront(f,room,S);
       if(shell)vellaraPlinth(f,b,S);
       vellaraEntries(f,b,S);
     });
     vellaraService.paint=service;
     if(CUR_BID||LAMPS.length)throw Error('owner or light escaped');
     return {f,batches:BK};
   }
   // Run the real batch binding, mount, replay reset and layout callback.
   const noop=()=>{},stockSurface=noop,townVerge={joint:noop},vellaraReceivers={tag:noop,mount:noop},
     SalvoLanding={reset:noop},vellaraDeckLighting=()=>noop,vellaraBench={lighting:noop},
     BRK={g:new THREE.Group()},SalvoDestruction={create:(...args)=>args.at(-1)},X={},scene={},
     SalvoFractureSkin={create:noop},SalvoDust=SalvoFractureSkin,SalvoScatter=SalvoFractureSkin,
     vellaraRills={changed:noop},SalvoShelter=vellaraRills,skyReach=null,renderer={shadowMap:{}},
     drawMapBase=noop,WORLD_BOXES=[],refreshAcoustics=noop;
   function street(plan,targets,ambient){
     floorplan=plan;
     const worldGroup=new THREE.Group(),attrs={},spill=vellaraService.spill;
     if(ambient)vellaraService.spill=()=>0;
     BK=batches();
     for(const [id,side] of targets)assemble(plan.rooms.get(id),side,true,true);
     vellaraService.spill=spill;
     for(const k of ['valeLime','vellaraShutter','vellaraWashCoat']){
       const m=BK[k].mesh(new THREE.MeshStandardMaterial());
       ${part('if(MAPID===0 && m && BK[k].serviceLights)','\n')}
       worldGroup.add(m);attrs[k]=m.geometry.attributes;
     }
     ${part('function mountDestruction(h){','function matchHeader(spectate)')}
     return {attrs,mount:()=>mountDestruction({}).layout};
   }
   ({plans:SalvoRooms,assemble,street,service:vellaraService})`
].join('\n'),{THREE});

const targets=new Map([[23,'-x'],[20,'-z']]);
for(const [fracture,mode] of [[2,0],[3,0],[3,15]]){
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(0);x.sim_set_mode(mode);x.sim_init(1123,0,1,1,30);
  const plan=api.plans.install(x,{map:0,fracture,floorplan:api.plans.revision});
  const {rooms}=plan,sources=new Map();
  const seed=x.sim_checksum();
  for(const [id,room] of rooms){
    for(const side of ['+x','-x','+z','-z'])
      assert.equal(!!api.service.paint(id,side),targets.get(id)===side,'unrelated entrance '+id+side);
    const side=targets.get(id);
    if(!side)continue;
    const {batches:b,f}=api.assemble(room,side,true);
    const base=api.assemble(room,side,false).batches;
    const lamp=b.lamp,leaf=b.vellaraShutter,plain=base.vellaraShutter;
    const d=room.doors.find(d=>d.face===side);
    const lintel=room.parts.find(p=>p.face===side&&p.role==='wall'&&Math.abs(p.y0-d.height)<.002);
    assert(lintel&&lamp.count>0&&leaf.count>0);
    const jambs=new Set(leaf.data.bid.subarray(0,leaf.count));
    assert.equal(jambs.size,2);
    assert(!jambs.has(lintel.i+1));
    sources.set(lintel.i,jambs);
    assert.deepEqual(Object.keys(base).sort(),Object.keys(b).sort(),'unexpected material');
    const lamps=new Set();
    function at(batch,i){
      const p=batch.data.position,x=p[3*i]-f.cx,z=p[3*i+2]-f.cz;
      return [x*f.tx+z*f.tz,p[3*i+1],x*f.nx+z*f.nz];
    }
    for(const [key,batch] of Object.entries(b)){
      const {position,normal,color,bid}=batch.data;
      assert([position,normal,color,bid].every(a=>a.every(Number.isFinite)),key+' invalid attributes');
      for(let i=0;i<batch.count;i++){
        const [u,y,out]=at(batch,i);
        if(key==='lamp'){
          assert.equal(bid[i],lintel.i+1,'detached lamp');
          assert(y>2.63&&y<2.88&&out>.28&&out<.78&&Math.abs(u)<.925,'lamp casing');
          lamps.add(Math.sign(u));
        }
        if(out>.19&&Math.abs(u)<d.width*.5&&y<3.06)
          assert(y>=d.height,'obstructed entrance '+key);
      }
    }
    assert.deepEqual(lamps,new Set([-1,1]));
    assert.equal(leaf.count,plain.count);
    for(const key of ['position','normal','uv','uv2','bid'])
      assert.deepEqual(leaf.data[key],plain.data[key],'altered folded doorway '+key);
    const mean=[[0,0,0,0],[0,0,0,0],[0,0,0,0]];
    for(let i=0;i<leaf.count;i++){
      const [,y]=at(leaf,i),row=mean[y<.12?0:y>1.95?2:1];
      if(y<1.95&&y>.7)continue;
      for(let k=0;k<3;k++)row[k]+=leaf.data.color[3*i+k]/plain.data.color[3*i+k];
      row[3]++;
    }
    const gain=([r,g,b,n])=>[r/n,g/n,b/n];
    const [rail,foot,head]=mean.map(gain);
    assert(rail[1]<.8*foot[1],'absorbed moisture at bottom rail');
    assert(foot[1]>1.5&&head[0]>foot[0]*1.85,'ambient lift and warm falloff');
    assert(head[0]/foot[0]>head[2]/foot[2],'hot end should be warmer at the moulding');
  }
  // A second assembly with no emitted spill supplies the ambient-only colors,
  // including damp timber, chipped plaster, interior lights and wall contact.
  const {attrs,mount}=api.street(plan,targets,false);
  const ambient=api.street(plan,targets,true).attrs;
  const on={},[a,b]=sources.keys();
  for(const [key,g] of Object.entries(attrs))on[key]=g.color.array.slice();
  function check(...off){
    const jambs=new Set(off.flatMap(id=>[...sources.get(id)]));
    for(const [key,{color,bid}] of Object.entries(attrs)){
      const expected=on[key].slice(),dark=ambient[key].color.array,touched=new Set();
      if(jambs.size)for(let i=0;i<bid.count;i++){
        const id=bid.getX(i);
        if(!jambs.has(id))continue;
        for(let j=3*i;j<3*i+3;j++){
          if(expected[j]>dark[j])touched.add(id);
          expected[j]=dark[j];
        }
      }
      if(key!=='vellaraWashCoat')assert.deepEqual(touched,jambs,'both hinges in '+key);
      assert.deepEqual(color.array,expected,key+' light after removing '+off);
    }
  }
  const layout=mount(),versions=()=>Object.values(attrs).map(g=>g.color.version);
  const initial=versions();
  layout(new Set([rooms.get(20).roof.i]));
  assert.deepEqual(versions(),initial,'unrelated removal uploaded colors');
  layout(new Set([a]));check(a);
  const changed=versions();
  assert.deepEqual(changed,initial.map((v,i)=>v+(i===2?0:1)));
  layout(new Set([a]));assert.deepEqual(versions(),changed,'duplicate upload');
  layout(new Set([a,b]));check(a,b);
  layout(new Set());check();
  layout(new Set([b]));check(b);
  mount();check();
  assert.equal(x.sim_checksum(),seed);
}
const light=api.service.spill;
assert(light(.6,2.5,0)>light(.6,1.5,0)&&light(.6,1.5,0)>light(.6,.4,0));
assert.equal(light(.6,3,0),0,'shade cutoff');
assert.equal(light(3,2.6,0),0,'off-site spill');
console.log('Old Town service entrances retain their folds, clear spans, lamp ownership and replay lighting.');
