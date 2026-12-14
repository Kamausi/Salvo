// node tools/test_vellara_fronts.cjs — Classic WASM, real wall breaks and batched geometry
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('../src/vendor/three-r128.js');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=read('game.js').toString();
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const build=vm.runInNewContext([
  read('environment/room-finish.js'),read('environment/stores.js').toString().split('function freightSurfaces')[0],
  read('environment/floorplan.js'),read('environment/owners.js'),read('environment/facades.js'),
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  `const MAPID=0,LAMPS=[];
  let HALF,attachments,splits,active;
  const split=vellaraFinishWall;
  vellaraFinishWall=function(g,r,face,x,y,z,col){
    // Batch the original box before the indoor UV and lighting views mutate it.
    const reference=new Batch();
    submit.call(reference,g,new THREE.Matrix4().makeTranslation(x,y,z),col);
    active={reference,r,face,id:CUR_BID-1,panels:[]};
    splits.push(active);
    try{split(g,r,face,x,y,z,col);}
    finally{active=null;}
  };
  const submit=Batch.prototype.add;
  Batch.prototype.add=function(g,m,c,ao){
    if(active){
      active.panels.push({batch:this,base:this.count,start:this.used,n:g.attributes.position.count,
        size:g.index.count});
    }else if(this!==BK.valeLime&&this!==BK.valeStone||!g.userData.roomRadiance){
      const box=new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(m);
      attachments.push({id:CUR_BID-1,box});
    }
    submit.call(this,g,m,c,ao);
  };
  function assemble(X){
    HALF=X.sim_half();
    const layout=SalvoRooms.install(X,{map:0,fracture:SalvoRooms.fractureVersion(0),floorplan:SalvoRooms.revision});
    const rooms=[...layout.rooms.values()];
    SOLIDS=rooms.map(r=>r.box);
    attachments=[];splits=[];
    BK={};delete MAT.vellaraWashCoat;
    for(const k of ['metal','plain','lamp','valeBloom','valeLime','valeStone'])BK[k]=new Batch();
    RND=rng32(42);
    for(const room of rooms){
      const b=room.box;
      ferroAssembly(room,()=>rivieraShell(b,{tower:b.h>9,wall:'#eacfab',trim:'#d5bd8b',
        plinth:'#bca588',shutter:'#585051',door:'#484342',stone:'#d8c5aa'},b.w,b.h,b.d,b.cx,b.cz,room));
    }
    return {BK,rooms,attachments,splits,next:RND(),expected:rng32(42)()};
  }
  assemble`
].join('\n'),{THREE,MAT:{valeStone:true,valeBloom:true},SHARED_MATS:new Set(),
  std:params=>new THREE.MeshStandardMaterial(params),
  loadSurfaceTexture:(token,normal)=>{
    const suffix=normal?'nor_gl':'diff';
    const file='assets/environment/riviera/plastered_wall_03_'+suffix+'.webp';
    assert.equal(token,'@@SALVO_ASSET:'+file+'@@');
    assert(read(file).length>0);
    return new THREE.Texture();
  }});

// Match the batched positions, normals, indices and owner attributes against
// an unsplit copy. Only the single face pointing into the room may change.
function checkCoat(BK,walls,splits){
  const phases=new Map(),seen=new Set(),market=new Set();
  let finished=0,joins=0;
  for(const {reference:ref,r,face,id,panels} of splits){
    const {p,r:room}=walls.get(id),label=r.id+face+' / '+id;
    assert(room===r&&p.face===face&&r.id<24&&!seen.has(id),label+' wrong or duplicate wall');
    seen.add(id);
    if(r.id===16||r.id===17)market.add(r.id);
    // Outer normal names the wall. Measure U along the inside tangent,
    // independently of the BoxGeometry group order and native subdivisions.
    const xWall=face.endsWith('x'),sign=face[0]==='+'?-1:1;
    const nx=xWall?sign:0,nz=xWall?0:sign,key=r.id+face;
    const plane=p[face[1]+(sign<0?'0':'1')],axis=xWall?'z':'x';
    if(phases.has(key))joins++;
    const source=ref.data;
    let vertex=0,index=0,indoor=0;
    assert(panels.length===2||panels.length===3,label+' split ranges');
    for(const {batch,base,start,n,size} of panels){
      const d=batch.data,wash=batch===BK.vellaraWashCoat;
      assert(n>0&&size>0&&size%3===0,label+' empty or incomplete range');
      if(wash){indoor++;finished+=n;}
      else assert.equal(batch,BK.valeLime,label+' exterior material');
      for(let i=0;i<size;i++){
        const local=batch.indices[start+i]-base;
        assert(local>=0&&local<n&&local+vertex===ref.indices[index++],label+' triangle changed');
      }
      for(let i=0;i<n;i++,vertex++){
        const j=base+i,k=vertex;
        assert.equal(d.bid[j],id+1,label+' owner');
        for(let c=0;c<3;c++){
          assert.equal(d.position[3*j+c],source.position[3*k+c],label+' position');
          assert.equal(d.normal[3*j+c],source.normal[3*k+c],label+' normal');
          if(!wash)assert.equal(d.color[3*j+c],source.color[3*k+c],label+' exterior light');
        }
        const inside=d.normal[3*j]===nx&&d.normal[3*j+2]===nz;
        assert.equal(wash,inside,label+' wrong side');
        const u=d.uv[2*j],v=d.uv[2*j+1];
        if(!wash){
          assert(u===source.uv[2*k]&&v===source.uv[2*k+1],label+' exterior UV');
          continue;
        }
        const x=d.position[3*j],y=d.position[3*j+1],z=d.position[3*j+2];
        const along=xWall?z:x;
        assert(Math.abs((xWall?x:z)-plane)<.00001&&y>=p.y0-.00001&&y<=p.h+.00001&&
          along>=p[axis+'0']-.00001&&along<=p[axis+'1']+.00001,label+' off wall');
        const du=u-(nz*x-nx*z)/4,dv=v-y/4;
        if(!phases.has(key))phases.set(key,[du,dv]);
        const [u0,v0]=phases.get(key);
        assert(Math.abs(du-u0)<.000002&&Math.abs(dv-v0)<.000002,label+' discontinuous four-metre UV');
      }
    }
    assert(indoor===1&&vertex===ref.count&&index===ref.used,label+' dropped or repeated group');
  }
  assert.deepEqual(seen,new Set([...walls].filter(([,w])=>w.r.id<24).map(([id])=>id)));
  assert.deepEqual(market,new Set([16,17]));
  assert.equal(finished,BK.vellaraWashCoat.count,'unexpected wash on a tower or detail');
  assert(joins>0&&phases.size===80,'all four directions in all twenty houses');
  return {sections:seen.size,joins,finished};
}

function review(mode){
  const X=new WebAssembly.Instance(sim).exports;
  X.sim_set_map(0);X.sim_set_mode(mode);X.sim_set_rules(0);X.sim_spectate(0);
  X.sim_init(1123,0,1,1,10000);
  const {BK,rooms,attachments,splits,next,expected}=build(X);
  assert.equal(next,expected,'changed the dressing stream');
  const walls=new Map(),groups=new Map();
  for(const r of rooms)for(const p of r.parts)if(p.role==='wall')walls.set(p.i,{p,r});
  for(const {id,box} of attachments){
    assert(walls.has(id),'detail without explicit wall owner '+id);
    const {r,p}=walls.get(id),across=p.face.endsWith('x')?'z':'x',along=across==='z'?'x':'z';
    const front=p.face[0]==='+',label=r.id+p.face+' / '+p.i;
    // Full projection lies over one physical wall. That also rules out
    // spans across any door, glazed aperture, lintel or break line.
    assert(box.min[across]>=p[across+'0']-.001&&box.max[across]<=p[across+'1']+.001,label+' off pier');
    assert(box.min.y>=p.y0&&box.max.y<=p.h,label+' off wall');
    const depth=front?box.max[along]-p[along+'1']:p[along+'0']-box.min[along];
    assert(depth<=(box.min.y<2.1?.22:.8),label+' exceeds standing clearance');
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(box);
  }
  for(const [id,pieces] of groups){
    const {p,r}=walls.get(id);
    const connected=[new THREE.Box3(new THREE.Vector3(p.x0,p.y0,p.z0),new THREE.Vector3(p.x1,p.h,p.z1))];
    const pending=new Set(pieces.map(b=>b.clone().expandByScalar(.002)));
    for(const box of connected)for(const piece of pending)if(piece.intersectsBox(box)){
      pending.delete(piece);connected.push(piece);
    }
    assert.equal(pending.size,0,'unattached detail at '+r.id+p.face+' '+JSON.stringify([...pending][0]));
  }
  const market=rooms.find(r=>r.id===16),piers=market.parts.filter(p=>p.face==='+x'&&p.role==='wall'&&!p.y0);
  assert.equal(piers.length,2);
  for(const p of piers)assert(groups.has(p.i),'missing Market Street details');
  const has=(p,k)=>BK[k].data.bid.subarray(0,BK[k].count).includes(p.i+1);
  // Look up walls by native room and their position, since panel IDs
  // move when the mode preallocates more colliders.
  for(const [id,face,axis,at,material] of [
    [11,'-z','x',22.68,'plain'],[23,'-x','z',29.05,'valeBloom'],[24,'+z','x',1.21,'metal']
  ]){
    const room=rooms.find(r=>r.id===id);
    const wall=room.parts.find(p=>p.role==='wall'&&p.face===face&&!p.y0&&
      p[axis+'0']<at&&p[axis+'1']>at);
    assert(wall&&groups.has(wall.i)&&has(wall,material)&&has(wall,'metal'),
      'lost courtyard fixture or wall ownership at '+id+face);
  }
  assert(piers.some(p=>has(p,'lamp')&&!has(p,'valeBloom'))&&piers.some(p=>has(p,'valeBloom')&&!has(p,'lamp')),
    'lamp and planter should break off independently');
  const hash=createHash('sha256');
  for(const batch of Object.values(BK)){
    for(const attr of ['position','normal','color']){
      const values=batch.data[attr].subarray(0,batch.count*3);
      assert(values.every(Number.isFinite),'invalid '+attr);
      hash.update(values);
    }
  }
  return {...checkCoat(BK,walls,splits),walls:groups.size,parts:attachments.length,hash:hash.digest('hex')};
}
const a=review(0);
assert(a.walls>8,'insufficient frontage coverage');
assert.deepEqual(review(15),a,'mode-specific colliders moved the frontage');
console.log('Old Town frontage contact, owner, clearance and seed checks passed',a);
