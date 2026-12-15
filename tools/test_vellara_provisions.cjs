// Rear market scales and spring-house walls against Classic's native boxes.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=f=>String(read('environment/'+f+'.js')),game=String(read('game.js'));
function part(a,b,source=game){
  const begin=source.indexOf(a),end=source.indexOf(b,begin);
  assert(begin>=0&&end>begin,'missing section '+a);
  return source.slice(begin,end);
}
const wasm=new WebAssembly.Module(read('assets/sim.wasm'));
const api=new Function('THREE',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-keepsakes','vellara-bench',
    'vellara-stock','vellara-provisions'].map(env),
  part('const MarketProduce =','const vellaraProduce',env('piazza')),
  `const MAPID=0,LAMPS=[],MAT=new Proxy({},{get:()=>({})});
   function vellaraCounterMaterials(){} function vellaraWashMaterial(){return 'vellaraMajolica';} function vellaraDuck(){} function freightMaterial(){}
   function build(r,level=0){
     vellaraBench.begin();
     BK=new Proxy({},{get:(b,k)=>b[k]??=new Batch()});
     const s=vellaraRoomLayout(r)[level];
     ferroAssembly(r,()=>vellaraProvisions(r,s));
     const group=new THREE.Group();
     for(const [key,batch] of Object.entries(BK)){
       const m=batch.mesh(new THREE.MeshBasicMaterial());
       if(!m)continue;
       m.name=key;
       group.add(m);
     }
     return group;
   }
   return {build,bench:vellaraBench,rooms:SalvoRooms};`
].join('\n'))(THREE);

function verify(room,destructible){
  const {id}=room,well=id>=12,east=id%2===1,sign=east?1:-1;
  const group=api.build(room);
  const glaze=group.getObjectByName('vellaraBottega').geometry,key=glaze.attributes,ends=new Set();
  const before=key.color.array.slice(),touched=new Set();
  assert.equal(!!group.getObjectByName('counterSkin'),!well);
  assert.equal(!!group.getObjectByName('vellaraDuck'),well);
  for(const m of group.children){
    const {position:p,normal:n,uv,bid,color}=m.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=(x-room.box.cx)*sign;
      const rear=(z-room.box.cz)*sign<0;
      const d=room.box.d/2-room.thickness-Math.abs(z-room.box.cz);
      assert(d>=-.00001&&d<.26,m.name+' exceeds wall depth '+d);
      if(!well){
        assert(rear&&u>=-2.2&&u<-.945&&y>.965&&y<2.22,'market opening or first flight');
        if(u<-1.63)assert(d<.2,'overhang at stair return');
      }else if(rear){
        assert(y>.654&&y<2.23&&u<1.84,'curtain');
        assert(u>.872||u<-.879&&y<.81,'door casing or stair guide');
        assert(y>.9||d<.025,'projects through rail');
      }else if(y<.81){
        assert(y>.65&&Math.abs(u)<3.217&&d<.025,'trim beneath counter or cask');
      }else if(u>3.18){
        assert(u<3.952&&u>3.189&&y>.951&&y<2.094,'counter or neighbouring bookshelf');
      }else{
        assert(u< -1.022&&u> -3.06&&y>=1.06&&y<2.22&&d<.186,
          'crockery encroaches on the print or cask '+[m.name,x,y,z,u,d]);
      }
      if(destructible){
        const panel=room.parts.find(p=>p.i===bid.getX(i)-1);
        assert(panel&&panel.role==='wall'&&x>panel.x0&&x<panel.x1&&y>=panel.y0&&y<=panel.h);
        assert.equal(panel.face,rear===east?'-z':'+z');
        touched.add(panel.i);
      }else assert(!bid);
      for(let k=3*i;k<3*i+3;k++)assert(Number.isFinite(n.array[k]+color.array[k]));
      if(m.name==='vellaraBottega'){
        const a=uv.getX(i),b=uv.getY(i);
        assert(a>0&&a<1&&b>0&&b<1&&east===(a>.5)&&well===(b<.375));
        if(well)assert.equal(rear||u<0||y<.81,b>.25,'spring panel on trim');
        if(well&&y<.81){
          const [center,count]=!rear?[0,48]:u<0?[-2.559,25]:[1.357,7];
          const end=Math.abs(u-center)-.067*(count-1);
          assert(end<.06551&&d>.020&&d<.02381,'trim left its grout');
          if(end>.045&&Math.abs(y-.731)<.05){
            assert(Math.abs((8*b-2.5)*.134-end)<.00001,'unturned border');
            ends.add(count*Math.sign(u-center));
          }
        }
      }
    }
  }
  if(well){
    assert.equal(ends.size,6,'missing border termination');
    // Both parts of each mitre together must still cover one whole tile.
    const ids=glaze.index.array,q=key.position;
    let area=0;
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i],b=ids[i+1],c=ids[i+2];
      if(q.getY(a)>.81)continue;
      area+=Math.abs((q.getX(b)-q.getX(a))*(q.getY(c)-q.getY(a))-
        (q.getX(c)-q.getX(a))*(q.getY(b)-q.getY(a)))/2;
    }
    assert(Math.abs(area-(48+25+7)*.131**2)<.00003,'gap or overlap in tile bands');
    const {position:p,uv,color}=group.getObjectByName('vellaraMajolica').geometry.attributes;
    const plates=new Set(),jugs=new Set(),angles=new Set(),tones=new Set();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const d=room.box.d/2-room.thickness-Math.abs(z-room.box.cz);
      const shelf=y<1.68?1.243:1.685;
      assert(y>shelf-.00001&&y<shelf+.349&&d>.034&&d<.178,'ceramic seat or depth');
      if(Math.abs(y-1.685)<.00001){
        plates.add(Math.round(x*1000));
        angles.add(Math.round(uv.getX(i)*1000));
      }
      if(y<1.62&&color.getY(i)>1)tones.add(Math.round(color.getX(i)/color.getY(i)*1000));
      if(Math.abs(y-1.243)<.00001)jugs.add(Math.floor(Math.abs(x-room.box.cx)/.2));
    }
    assert.equal(plates.size,5,'plate feet');
    assert(jugs.size>=4,'jug feet');
    assert.equal(angles.size,5,'repeated plate orientation');
    assert.equal(tones.size,4,'repeated jug wash');
  }
  assert.equal(touched.size,destructible?(well?3:1):0);
  api.bench.finish(group);
  const lights=api.bench.emitters(group);
  assert.equal(lights.length,Number(destructible));
  if(!destructible)return;
  const [l]=lights;
  assert(touched.has(l.support)&&l.support===l.counter);
  assert.equal(l.f.id,east?'-z':'+z');
  const g=group.getObjectByName('lamp').geometry;
  g.computeBoundingBox();
  const c=g.boundingBox.getCenter(new THREE.Vector3());
  assert(Math.abs(c.x-l.f.cx-l.u*l.f.tx)<1e-5&&Math.abs(c.z-l.f.cz-l.out*l.f.nz)<1e-5);
  assert(Math.abs(c.y-l.y)<1e-5&&Math.abs(g.boundingBox.max.x-c.x-l.half)<1e-5);
  const bright=key.color.array.slice(),update=api.bench.lighting(group);
  let count=0;
  for(let i=0;i<key.position.count;i++){
    const k=3*i;
    if(bright[k]===before[k])continue;
    assert.equal(key.bid.getX(i),l.support+1);
    assert(bright[k]/before[k]>bright[k+2]/before[k+2]);
    count++;
  }
  assert(count>270,'unlit back wall');
  update(new Set([l.support]));
  assert.deepEqual(key.color.array,before);
  update(new Set());
  assert.deepEqual(key.color.array,bright);
  return l;
}

const lights=[];
for(const settings of [{},{fracture:2},{fracture:3,cascade:1},{fracture:3,cascade:2,bedrooms:1}]){
  const X=new WebAssembly.Instance(wasm).exports;
  X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,30);
  const plan=api.rooms.install(X,{map:0,floorplan:api.rooms.revision,...settings});
  const before=X.sim_checksum();
  for(const id of [8,9,12,13]){
    const room=plan.rooms.get(id);
    assert(!api.build(room,1).children.length);
    assert(!api.build({...room,map:1}).children.length);
    const l=verify(room,plan.destructible);
    if(settings.bedrooms){
      lights.push(l);
      // Removing only the strip's pier must also remove every supported
      // fixture and leave the other two Well Street walls untouched.
      const missing=api.build({...room,parts:room.parts.filter(p=>p.i!==l.support)});
      api.bench.finish(missing);
      assert.equal(api.bench.emitters(missing).length,0);
      assert.equal(!!missing.children.length,id>=12);
      assert(!missing.getObjectByName('lamp')&&!missing.getObjectByName('vellaraDuck'));
    }
  }
  assert(!api.build(plan.rooms.get(10)).children.length);
  assert.equal(before,X.sim_checksum());
}
assert.equal(new Set(lights.map(l=>l.support)).size,4);
module.exports=lights;
console.log('Market and Well Street · 4 layouts, mounts, clearances, glazed trim and light removal passed');
