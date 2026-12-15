// Exercise the actual Classic shop allocator, packed vessel meshes and
// transformed fixtures. Texture uploads and unrelated counter displays are inert.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const file=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=name=>file('environment/'+name+'.js').toString();
const wasm=new WebAssembly.Module(file('assets/sim.wasm')),game=file('game.js').toString();
const models=JSON.parse(file('assets/props/vellara/kogus/kogus.json')).models;
const materials={vellaraJug:'jug',vellaraBowl:'bowl'};
function part(a,b){
  const i=game.indexOf(a),j=game.indexOf(b,i);
  assert(i>=0&&j>i,'missing game section '+a);
  return game.slice(i,j);
}
const loaded=new Set();
function loadSurfaceTexture(token,linear=false){
  const data=Buffer.from(require('./asset-bytes.cjs')(token));
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.equal(linear,!token.endsWith('_diff.webp@@'));
  loaded.add(token);
  const texture=new THREE.Texture();
  texture.name=token;
  return texture;
}
const api=new Function('THREE','loadSurfaceTexture','materials','assetBytes','assert',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-damage','vellara-cellar','vellara-wash','vellara-washstand',
    'vellara-stock','vellara-bins','vellara-sieves','vellara-keepsakes','vellara-gallery','vellara-furnishings','props'].map(env),
  env('vellara-crockery').replace(/@@SALVO_ASSET:(assets\/props\/vellara\/kogus\/\w+\.bin)@@/g,
    (_,name)=>file(name).toString('base64')),
  `const MAPID=0,LAMPS=[],SHARED_MATS=new Set(),SHARED_TEX=new Set();
   const MAT=new Proxy({},{get:(m,k)=>materials[k]?m[k]:{}});
   const std=o=>new THREE.MeshStandardMaterial(o);
   function shopFinish(){} function vellaraCounterMaterials(){} function oasisWaterSkin(){} function freightMaterial(){}
   function vellaraRosette(){} function vellaraPatterns(){} function vellaraBakeware(){} function vellaraDuck(){}
   function vellaraOak(){}
   vellaraEwer=()=>{};
   const SalvoCloth={pattern(){}},MarketProduce={tray(){}};
   const fixtures=[],pieces=[];
   const fixture={add(g,m){
     if(!g.boundingBox)g.computeBoundingBox();
     const b=g.boundingBox.clone().applyMatrix4(m);
     if(b.min.y<1.65&&b.max.y>1.37)fixtures.push({b,owner:CUR_BID,solid:g.type==='BoxGeometry'});
   }};
   const submit=fput;
   fput=(key,g,...args)=>{
     if((key==='vellaraOak'&&args[0].id!=='lintel')||materials[key]){
       const light=g.userData.roomRadiance;
       assert(light?.length===3*g.attributes.position.count);
       assert(light.every(v=>v>=.159&&v<=1)&&light.some(v=>v<.54)&&light.some(v=>v>.89));
     }
     if(!materials[key])return submit(key,g,...args);
     const batch=BK[key],start=batch.count,first=batch.used;
     submit(key,g,...args);
     pieces.push({key,batch,start,end:batch.count,first,last:batch.used});
   };
   function draw(room){
     BK=new Proxy({},{get:(b,k)=>materials[k]?b[k]:fixture});
     fixtures.length=pieces.length=0;
     ferroAssembly(room,()=>{
       const s=vellaraRoomLayout(room)[0];
       vellaraRoomStairs(room,s,"#315261");
       for(const l of s.lamps)vellaraOpalLamp(l);
       vellaraRoomGallery(s,VELLARA_PRINTS.findIndex(([key])=>room.name.includes(key)),room);
       for(const l of s.lamps)if(vellaraSwitch(room,s,l))break;
       const counters=new Set(room.parts.filter(p=>p.role==='cabinet'));
       vellaraFurnishings(room,{door:'#614e39'},[s],counters,[],vellaraCrockery);
       if(room.id===12||room.id===13)vellaraWashstand(room,s);
     });
     return {fixtures,pieces};
   }
   return {plans:SalvoRooms,draw,MAT};`
].join('\n'))(THREE,loadSurfaceTexture,materials,require('./asset-bytes.cjs'),assert);

// The wine shops seat their pots on the cornice. The other four shops
// use the lid of the wall shelf, with a raised back and two end stiles.
function check(room,fixtures,{key,batch,start,end,first,last},occupied){
  const label=room.name+' '+key,model=models.find(m=>m.id===materials[key]);
  const mat=api.MAT[key];
  assert.equal(mat.side,THREE.FrontSide);
  assert.deepEqual(mat.normalScale.toArray(),[1,-1]);
  assert(mat.aoMap===mat.roughnessMap&&mat.aoMap===mat.metalnessMap,label+' packed ORM');
  for(const [tex,slot] of [[mat.map,'diff'],[mat.normalMap,'nor_gl'],[mat.aoMap,'arm']]){
    assert(tex.name.endsWith('/'+model.id+'_'+slot+'.webp@@'),label+' wrong texture set');
    assert(!tex.flipY&&tex.wrapS===THREE.RepeatWrapping&&tex.wrapT===THREE.ClampToEdgeWrapping);
  }
  assert.equal(end-start,model.mesh.vertices);
  assert.equal(last-first,3*model.mesh.triangles);
  const {position,normal,uv,bid}=batch.data,eps=.00001;
  const v=new THREE.Vector3(),box=new THREE.Box3(),foot=new THREE.Box3();
  const top=room.id<=5?1.395:1.376;
  for(let i=start;i<end;i++){
    box.expandByPoint(v.fromArray(position,i*3));
    if(v.y<top+.0001)foot.expandByPoint(v);
    assert(Math.abs(v.fromArray(normal,i*3).length()-1)<eps,label+' normal');
    assert(Number.isFinite(uv[i*2]+uv[i*2+1]),label+' UV');
    assert.equal(bid[i],bid[start],label+' crossed owner seam');
  }
  assert(Math.abs(box.min.y-top)<eps&&Math.abs(box.max.y-top-model.mesh.max[1])<eps,label+' seat or height');
  assert(foot.max.x-foot.min.x>.025&&foot.max.z-foot.min.z>.025,label+' balanced on an edge');
  assert(!occupied.some(b=>b.intersectsBox(box)),label+' touches another vessel');
  occupied.push(box);
  const seats=fixtures.filter(({b,solid})=>solid&&Math.abs(b.max.y-top)<eps&&
    b.min.x<foot.min.x&&b.min.z<foot.min.z&&b.max.x>foot.max.x&&b.max.z>foot.max.z);
  assert.equal(seats.length,1,label+' foot outside shelf');
  const owner=seats[0].owner;
  assert.equal(bid[start],owner,label+' must fall with the supporting shelf');
  if(room.roof)assert(room.parts.some(p=>p.role==='wall'&&p.i+1===owner),label+' missing wall owner');
  else assert.equal(owner,0,label+' unexpected owner in legacy replay');

  // The rim can project beyond the foot. Test packed triangles against the
  // raised joinery, including thin ribs a bounding box would falsely hit.
  const nearby=fixtures.filter(({b})=>b.max.y>top+eps&&b.intersectsBox(box));
  const triangle=new THREE.Triangle(),corners=[triangle.a,triangle.b,triangle.c];
  for(let i=first;i<last;i+=3){
    for(let j=0;j<3;j++){
      const k=batch.indices[i+j];
      assert(k>=start&&k<end,label+' displaced index');
      corners[j].fromArray(position,k*3);
    }
    assert(!nearby.some(({b})=>b.intersectsTriangle(triangle)),label+' clips existing joinery');
  }
}

const shops={4:'jug bowl',5:'jug',8:'',9:'',10:'',11:'',12:'jug',13:'jug bowl',20:'bowl bowl',21:'bowl'};
for(const opts of [{},{fracture:2,cascade:1},{fracture:3},{fracture:3,cascade:2,bedrooms:1}])
for(const mode of [0,15]){
  const sim=new WebAssembly.Instance(wasm).exports;
  sim.sim_set_map(0);sim.sim_set_mode(mode);sim.sim_set_rules(0);sim.sim_init(1123,0,1,1,10000);
  const plan=api.plans.install(sim,{map:0,floorplan:api.plans.revision,...opts});
  const sum=sim.sim_checksum();
  for(const [id,expected] of Object.entries(shops)){
    const room=plan.rooms.get(+id),{fixtures,pieces}=api.draw(room);
    assert.equal(pieces.map(p=>materials[p.key]).join(' '),expected,room.name+' shelf');
    const occupied=[];
    for(const piece of pieces)check(room,fixtures,piece,occupied);
  }
  assert.equal(sum,sim.sim_checksum(),'shelf dressing changed simulation');
}
assert.equal(loaded.size,6,'missing texture');
console.log('Old Town crockery passed on six shelves, both playlists and four room plans.');
