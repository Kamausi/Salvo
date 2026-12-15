// Run the Classic room builder on the native map. Inspect the final batched
// vertices of each floor prop, independent of canvas painting and GPU upload.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const file=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=name=>file('environment/'+name+'.js').toString();
const game=file('game.js').toString();
function between(src,from,to){
  const a=src.indexOf(from),b=src.indexOf(to,a);
  assert(a>=0&&b>a,'Missing Classic helper '+from);
  return src.slice(a,b);
}
const materials=[
  'plaster','entryTiles','vellaraBoards','plain','metal','wood','fabric','valeLime','valeTimber','valeStone',
  'planks','ply','docket','marketSkin','marketLeaf','marketReed','vellaraForno','vellaraTrade','vellaraDuck',
  'vellaraBottle','vellaraPaper','vellaraCrust','vellaraTailorPrint'
];
const MAT=Object.fromEntries(materials.map(k=>[k,new THREE.MeshStandardMaterial()]));
const program=[
  between(game,'const COLC =','const SUN ='),between(game,'const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-cover','vellara-stock','vellara-baggage','vellara-supper',
    'vellara-household','vellara-tailor','vellara-damage','vellara-light','vellara-surfaces','props'].map(env),
  between(env('piazza'),'const MarketProduce','const vellaraProduce'),
  env('vellara-furnishings').split('function vellaraCrust(')[0],
  between(env('stairs'),'function buildRoom(','function vellaraCabinet('),
  `const MAPID=0,WEATHER=0,LAMPS=[],SUN=new THREE.Vector3(.46,.71,.54);
   const std=o=>new THREE.MeshStandardMaterial(o);
   function packingMaterials(){} function freightMaterial(){} function oasisWaterSkin(){} function vellaraCrust(){}
   function vellaraBoards(){} function vellaraTileMaterial(){} function vellaraCabinet(){} function vellaraRoomFinish(){return [];}
   function vellaraFurnishings(){} function vellaraReturns(){} function vellaraWashstand(){} function vellaraCrockery(){}
   function vellaraDeliveries(){} function vellaraFornoWall(){}
   function vellaraMerchant(){}
   const vellaraReceivers={furnish(){}};
   let entries,brick;
   const putProp=fput;
   fput=(material,g,...args)=>{
     if(g===propSources.get('brickChips')||g===propSources.get('brokenBrick'))
       brick={name:g===propSources.get('brickChips')?'brick-chips':'broken-brick',
         start:BK[material].count,count:g.attributes.position.count};
     putProp(material,g,...args);
   };
   function watch(type,draw){
     return (...args)=>{
       const start=Object.fromEntries(Object.entries(BK).map(([k,b])=>[k,b.count]));
       brick=null;
       draw(...args);
       const ranges=Object.entries(BK).filter(([k,b])=>b.count>(start[k]||0))
         .map(([k,b])=>[k,start[k]||0,b.count]);
       entries.push({type,ranges,brick});
     };
   }
   vellaraSupper=watch('table',vellaraSupper);
   vellaraMillDelivery=watch('flour',vellaraMillDelivery);
   vellaraWaterJars=watch('urn',vellaraWaterJars);
   vellaraBarrel=watch('barrel',vellaraBarrel);
   vellaraBaggage=watch('bag',vellaraBaggage);
   vellaraClothHamper=watch('bolts',vellaraClothHamper);
   vellaraChips=watch('chips',vellaraChips);
   vellaraRunner=watch('rug',vellaraRunner);
   return {plans:SalvoRooms,footing:vellaraFooting,layout:vellaraRoomLayout,wear:vellaraWearSites,props:vellaraHousehold,lighting:vellaraDeckLighting,
     build(room){
       entries=[];
       BK=Object.fromEntries(Object.keys(MAT).map(k=>[k,new Batch()]));
       ferroAssembly(room,()=>buildRoom(room,{stone:'#dcbfaa',band:'#ab7251',tower:room.levels.length>2}));
       return {entries,batches:BK};
     }}`
].join('\n');
const context={assetBytes:require('./asset-bytes.cjs'),
  THREE,MAT,SHARED_MATS:new Set(),renderer:{capabilities:{isWebGL2:true}},
  loadSurfaceTexture(token){
    const asset=file(token.match(/^@@SALVO_ASSET:(.*)@@$/)[1]);
    assert.equal(asset.subarray(8,12).toString(),'WEBP');
    return new THREE.Texture();
  }
};
const api=vm.compileFunction(program,Object.keys(context))(...Object.values(context));
const clay=JSON.parse(file('assets/props/vellara/detailkit.json'));
for(const m of clay.models){
  const bytes=file('assets/props/vellara/'+m.name+'.bin');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),m.sha256);
}

// Both motifs are drawn at full atlas resolution by studio/wool.cjs.
// Measure each direction independently on the flat cut, before curling.
// An area average can conceal stretching along the length of a runner.
const weave=file('assets/props/vellara/weave.webp');
assert.equal(weave.toString('ascii',12,16),'VP8 ');
const weaveWidth=weave.readUInt16LE(26)&16383,weaveHeight=weave.readUInt16LE(28)&16383;
assert.deepEqual([weaveWidth,weaveHeight],[2560,2560]);
let minRunnerDensity=Infinity;
const eps=.00001;
function inside(a,b){
  return a.x0>=b.x0-eps&&a.z0>=b.z0-eps&&a.x1<=b.x1+eps&&a.z1<=b.z1+eps;
}
function separated(a,b){
  return a.x1<=b.x0||a.z1<=b.z0||a.x0>=b.x1||a.z0>=b.z1;
}
function checkSpace(room,item,label){
  const {type,level}=item;
  const {box:b,thickness:t}=room,floor=room.levels[level];
  assert(inside(item,{x0:b.x0+t,x1:b.x1-t,z0:b.z0+t,z1:b.z1-t}),label+' outside room');
  for(const part of room.parts){
    if(part.i===item.i||part.y0>=floor+.78||part.h<=floor+.013)continue;
    assert(separated(item,part),label+' obstructs '+part.role);
  }
  assert(!room.stairZone||separated(item,room.stairZone),label+' into stairwell');
  if(type==='rug')return; // A flat runner can cross a doorway approach.
  // Straight flights extend beyond the stair hole at the top. Reserve
  // the turn on each deck as well as the visible risers and open well.
  for(const {x,y,z} of room.routes.flat())if(Math.abs(y-room.levels[level])<eps){
    const dx=Math.max(item.x0-x,0,x-item.x1),dz=Math.max(item.z0-z,0,z-item.z1);
    assert(Math.hypot(dx,dz)>=.6-eps,label+' on a stair approach');
  }
  for(const {f,bays} of api.layout(room)[level].sides){
    const x=(item.x0+item.x1)*.5-f.cx,z=(item.z0+item.z1)*.5-f.cz;
    const u=x*f.tx+z*f.tz,depth=x*f.nx+z*f.nz;
    const w=item.x1-item.x0,d=item.z1-item.z0;
    for(const bay of bays){
      const front=depth-(f.nx?w:d)*.5,side=Math.abs(u-bay.u)-(f.nx?d:w)*.5-bay.width*.5;
      assert(front>=(bay.door?1.38:1.04)-eps||side>=.29-eps,label+' obstructs '+f.id+' bay '+bay.u);
    }
  }
}

// Permanent rugs must retain their wall-lamp owners. Replaying a collapse
// and seeking back must restore the exact colour of every lit vertex.
function checkLight(room,batch,expanded){
  if(!batch?.count)return;
  const group=new THREE.Group(),mesh=batch.mesh(MAT.vellaraWeave);
  if(expanded)mesh.geometry=mesh.geometry.toNonIndexed();
  group.add(mesh);
  const update=api.lighting(group),color=mesh.geometry.attributes.color.array;
  const {position,woolWear}=mesh.geometry.attributes;
  assert(woolWear.normalized&&woolWear.array instanceof Uint8Array);
  assert.equal(woolWear.array.byteLength,position.count);
  for(const run of batch.vellaraRanges){
    const start=expanded?run.index:run.vertex,end=start+(expanded?run.indices:run.vertices);
    for(let i=start;i<end;i++){
      const expected=run.wearAt(position.getX(i),position.getZ(i));
      assert(Math.abs(woolWear.getX(i)-expected)<=.5/255,room.name+' pile drifted off the traffic path');
    }
  }
  const wear=woolWear.array.slice();
  const before=color.slice(),removed=new Set();
  for(const range of batch.vellaraRanges)for(const {owner} of range.lamps){
    assert(owner>=0,room.name+' lost a lamp owner on the rug');
    removed.add(owner);
  }
  if(!removed.size)return;
  update(removed);
  assert(color.some((v,i)=>v<before[i]),room.name+' stale light after lamp removal');
  update(new Set());
  assert.deepEqual(color,before,room.name+' stale light after reset');
  api.lighting(group);
  assert.equal(mesh.geometry.attributes.woolWear,woolWear);
  assert.deepEqual(woolWear.array,wear,room.name+' replay changed the flattened pile');
}

const details={
  chips:['vellaraSpall',.01,.098],flour:['vellaraForno',.43,.85],urn:['valeLime',.49,.85],
  table:['vellaraCrust',.94,1.17],barrel:['vellaraTrade',.79,1.15],
  rug:['vellaraWeave',.006,.045],bag:['vellaraTravel',.30,.405],bolts:['vellaraTailorPrint',.84,.9]
};
// Measure each delivery sack in the wall frame. A single combined box
// could pass with one sack hanging above the floor or inside the other.
function checkDelivery(item,ranges,batches,label){
  const {f,u,base}=item,v=new THREE.Vector3();
  const pair=[0,1].map(()=>({body:new THREE.Box3(),foot:new THREE.Box3(),
    tie:new THREE.Box3(),hem:new THREE.Box3()}));
  for(const [key,start,end] of ranges){
    const {position,normal,uv}=batches[key].data;
    for(let i=start;i<end;i++){
      const x=position[3*i]-f.cx,z=position[3*i+2]-f.cz;
      const along=x*f.tx+z*f.tz-u;
      assert(Math.abs(along)>.002,label+' sacks collide at centre');
      const sack=pair[Number(along>0)];
      assert(v.fromArray(normal,3*i).lengthSq()>.98,label+' collapsed surface');
      v.set(along,position[3*i+1]-base,x*f.nx+z*f.nz);
      if(key==='vellaraDuck'){
        sack.body.expandByPoint(v);
        if(v.y<eps)sack.foot.expandByPoint(v);
        assert(uv[2*i+1]>.21&&uv[2*i+1]<1,label+' printed luggage tape on cloth');
      }else if(key==='vellaraForno'){
        assert(uv[2*i]*1024<704,label+' paper label on cord');
        if(v.y>.4)sack.tie.expandByPoint(v);
      }else if(key==='fabric')sack.hem.expandByPoint(v);
    }
  }
  for(const {body,foot,tie,hem} of pair){
    const contact=foot.getSize(v);
    assert(contact.x>.27&&contact.z>.22,label+' needs a broad, grounded base');
    assert(body.max.y>.56&&body.max.y<.77,label+' unsuitable sack height');
    assert(tie.intersectsBox(body)&&tie.getSize(v).x>.2,label+' missing cinch');
    assert(hem.intersectsBox(body)&&hem.min.y>body.max.y-.17,label+' detached fringe');
  }
  assert(pair[0].body.max.y>pair[1].body.max.y+.08,label+' deliveries must differ');
}
function inspect(room,hash,totals){
  const {tables,items}=api.props(room);
  const expected=[...tables].map(p=>({...p,type:'table',level:room.levels.indexOf(p.y0)})).concat(items);
  if(!room.edge)assert.equal(expected.length,0,'Narrow passage must remain empty');
  else for(const level of room.levels.keys())
    assert(expected.some(p=>p.level===level),room.name+' L'+level+' left empty');
  const {entries,batches}=api.build(room);
  if(room.levels.length===3){
    const p=room.parts.find(part=>part.role==='divider');
    const {position,bid,normal,uv}=batches.valeLime.data;
    const v=new THREE.Vector3();
    let corners=0;
    for(let i=0;i<batches.valeLime.count;i++)if(bid[i]===p.i+1){
      const {x,y,z}=v.fromArray(position,3*i);
      assert(x>=p.x0-eps&&x<=p.x1+eps&&z>=p.z0-eps&&z<=p.z1+eps&&
        y>=p.y0-eps&&y<=room.ceiling+eps,'Stone protrudes into a bell tower stair');
      assert(v.fromArray(normal,3*i).length()>.99&&Number.isFinite(uv[2*i]+uv[2*i+1]));
      corners++;
    }
    assert(corners>2000,'Missing masonry or incorrect divider ownership');
  }
  checkLight(room,batches.vellaraWeave,false);
  checkLight(room,batches.vellaraWeave,true);
  assert.equal(entries.length,expected.length,room.name+' lost a prop in buildRoom');
  for(const [index,item] of expected.entries()){
    const {type,level}=item,label=room.name+' L'+level+' '+type;
    checkSpace(room,item,label);
    if(type==='chips'){
      const deck=api.layout(room)[level];
      const scars=deck.sides.flatMap(side=>api.wear(room,side,deck));
      const scar=scars.find(p=>p.seed===item.seed&&p.f.id===item.f.id);
      assert(scar&&scar.tile===item.tile&&scar.u===item.u,label+' no matching scar above debris');
      assert.notEqual(scar.wall.i+1,level?item.deck.i+1:0,label+' debris stuck to wall');
    }
    for(const p of expected.slice(0,index))if(p.level===level)
      assert(separated(item,p),label+' overlaps '+p.type);
    const {ranges,type:drawn}=entries[index];
    const bolts=type==='bag'&&!level&&(room.id===22||room.id===23);
    assert.equal(drawn,bolts?'bolts':type,label);
    if(type==='flour')checkDelivery(item,ranges,batches,label);
    const floor=room.levels[level]+(level?0:.017);
    if(type==='chips'){
      const {brick}=entries[index];
      assert.equal(!!brick,item.tile===0,label+' masonry must match exposed brick');
      if(brick){
        totals[brick.name]++;
        assert.equal(brick.count,clay.models.find(m=>m.name===brick.name).vertices);
        const ys=batches.valeLime.data.position.subarray(3*brick.start,3*(brick.start+brick.count))
          .filter((_,i)=>i%3===1);
        assert(Math.abs(Math.min(...ys)-floor)<eps,label+' ungrounded brick');
        assert(Math.max(...ys)-floor>.055,label+' undersized brick');
      }
    }
    const support=level&&room.parts.find(p=>p.role==='floor'&&Math.abs(p.h-floor)<eps&&inside(item,p));
    if(level&&type!=='table')assert(support,label+' crosses an upper deck edge');
    const owner=type==='table'?item.i+1:level?support.i+1:0;
    const bounds=new THREE.Box3(),v=new THREE.Vector3();
    const [required,low,high]=details[drawn];
    assert(ranges.some(([key])=>key===required),label+' missing '+required);
    for(const [key,start,end] of ranges){
      const {position,uv,bid,color,normal}=batches[key].data;
      const span=new THREE.Box2(),point=new THREE.Vector2();
      for(const a of [position,normal,color,uv,bid]){
        const n=a===bid?1:a===uv?2:3,values=a.subarray(n*start,n*end);
        assert(values.every(Number.isFinite),label+' invalid '+key);
        hash.update(values);
      }
      for(let i=start;i<end;i++){
        assert.equal(bid[i],owner,label+' lost owner in '+key);
        bounds.expandByPoint(v.fromArray(position,3*i));
        if(key==='vellaraTravel'){
          const a=uv[2*i],b=uv[2*i+1];
          assert(a>0&&a<1&&b>0&&b<1&&Math.abs(b-.5)>.008,label+' crossed luggage atlas edge');
        }
        if(key==='vellaraDuck'&&type==='bag'){
          assert(uv[2*i]>=0&&uv[2*i]<=1&&uv[2*i+1]>0&&uv[2*i+1]<.19,label+' outside luggage label');
        }
        if(key==='vellaraDuck'&&type==='table'){
          assert(uv[2*i]>=0&&uv[2*i]<=1&&uv[2*i+1]>.21&&uv[2*i+1]<1,label+' crossed the tape strip');
        }
        if(key==='vellaraForno'){
          assert(uv[2*i]>.65&&uv[2*i]<1&&uv[2*i+1]>0&&uv[2*i+1]<1,label+' left the flour label');
        }
        if(key==='vellaraWeave'){
          const u=uv[2*i]-.5*item.tile,t=uv[2*i+1];
          assert(u>0&&u<.5&&t>0&&t<1,label+' crossed weave atlas edge');
          span.expandByPoint(point.set(u,t));
          const knots=batches[key].data.uv2;
          assert(Math.abs(knots[2*i]-2*(u-.25)/.488*(item.w-.04))<eps&&
                 Math.abs(knots[2*i+1]-2*(t-.5)/.99*(item.l-.12))<eps,
                 label+' pile stretched with the ornament');
        }
      }
      if(key==='vellaraWeave'){
        const {x,y}=span.getSize(point);
        const density=Math.min(x*weaveWidth/(item.w-.04),y*weaveHeight/(item.l-.12));
        assert(density>=512,label+' ornament below 512 texels/m');
        minRunnerDensity=Math.min(minRunnerDensity,density);
      }
    }
    const {min,max}=bounds;
    assert(inside({x0:min.x,x1:max.x,z0:min.z,z1:max.z},item),label+' outside footprint');
    assert(min.y>=floor-eps&&min.y<=floor+.003,label+' off deck '+(min.y-floor));
    const height=max.y-floor;
    if(ranges.some(([key])=>key==='counterSkin'))totals.fruit++;
    assert(height>=low&&height<=high,label+' unexpected height '+height);
    totals[drawn]++;
  }
}

const x=new WebAssembly.Instance(new WebAssembly.Module(file('assets/sim.wasm'))).exports;
x.sim_set_map(0);x.sim_set_mode(0);x.sim_set_rules(0);x.sim_init(1123,0,1,1,10000);
const {plans}=api;
const {rooms}=plans.install(x,{map:0,floorplan:plans.revision,fracture:plans.fractureVersion(0),cascade:2});
const boxes=()=>new Float32Array(x.memory.buffer,x.sim_boxes(),7*x.sim_box_count());
const before=boxes().slice(),sum=x.sim_checksum();
function run(){
  const hash=createHash('sha256'),totals=Object.fromEntries([...Object.keys(details),'fruit',
    'broken-brick','brick-chips'].map(k=>[k,0]));
  for(const room of rooms.values())inspect(room,hash,totals);
  for(const [type,count] of Object.entries(totals))assert(count>0,'Missing '+type);
  assert.deepEqual(totals,{chips:26,flour:4,urn:2,table:7,barrel:10,rug:42,bag:24,bolts:2,fruit:9,
    'broken-brick':5,'brick-chips':3});
  assert.deepEqual(boxes(),before);
  assert.equal(x.sim_checksum(),sum);
  return {digest:hash.digest('hex'),totals};
}
const footsteps=api.footing({rooms});
for(const room of rooms.values())for(const item of api.props(room).items){
  if(item.type!=='rug'&&item.type!=='chips')continue;
  const p={x:(item.x0+item.x1)*.5,z:(item.z0+item.z1)*.5,y:room.levels[item.level]};
  const sound=item.type==='rug'?'carpet':'gravel';
  assert.equal(footsteps(p,()=>true),sound);
  assert.equal(footsteps(p,()=>false),item.level?null:sound);
  assert.equal(footsteps({...p,y:p.y+.5},()=>true),null);
}
const recipes=vm.runInNewContext(between(game,'const RiposteFoley =','if(typeof module')+'\nRiposteFoley');
const carpet=recipes.step('carpet',1,()=>.4);
assert(carpet.every(n=>n.gain>0&&n.attack>0&&n.duration>n.attack&&n.f0>0&&n.f1>0));
assert.notDeepEqual(carpet,recipes.step('concrete',1,()=>.4));
const first=run();
assert.deepEqual(run(),first,'Warm material cache changed the seeded room dressing');
console.log('Lowest runner density along either axis',minRunnerDensity.toFixed(1),'texels/m');
console.log('Old Town floor dressing passed',rooms.size,'rooms',first.totals);
