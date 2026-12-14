// Verify Baker's Row against real Classic cabinet footprints without WebGL.
// node tools/test_vellara_bread.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const THREE=require('../src/vendor/three-r128.js');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=read('game.js').toString();
const line=s=>game.split('\n').find(row=>row.startsWith(s));
const env=n=>read('environment/'+n+'.js').toString();
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(1123,0,1,1,30);

let cabinet,pieces,trays,slabs,radio,holes;
const plate='vellaraForno';
const ctx={
  THREE,MAPID:0,LAMPS:[],MAT:{vellaraCrust:{}},BK:{vellaraCrust:{}},mixHex:c=>c,
  vellaraBench:{underShelf(){}},
  vellaraStock(){},vellaraBobbin(){},vellaraCounter(){slabs++;},
  vellaraBalance(){assert.fail('a produce scale still occupies the dough board');},
  MarketProduce:{counter(x,y,z,seed,fruit){
    assert.equal(fruit,null);
    trays.push([x,y,z,seed]);
  }},
  freightMaterial(key,w,h,paint,relief,metal,rough){
    if(key==='vellaraBindings')return; // The adjoining bookcase has its own atlas test.
    assert.equal(key,plate);
    if(ctx.MAT[key])return;
    assert(relief>0&&metal===0&&rough>.65);
    const labels=[];
    paint({fillRect(){},beginPath(){},stroke(){},moveTo(){},lineTo(){},quadraticCurveTo(){},
      fillText(s){labels.push(s);},ellipse(){},fill(){},getImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData(){}},w,h);
    assert(labels.includes('FARINA')&&labels.includes('TIPO 00'));
    ctx.MAT[key]={};
  },
  mesh(id,m,g,f,x,y,z,c,o={}){
    const pin=g.type==='LatheGeometry'&&m==='valeTimber';
    const housing=g.type==='ExtrudeGeometry'||g.type==='ShapeGeometry';
    // Capture the fittings in the leftmost clear strip of the counter.
    // Track sleeve and grille independently to catch a detached owner.
    const u=((cabinet.x0+cabinet.x1)*.5-f.cx)*f.tx+((cabinet.z0+cabinet.z1)*.5-f.cz)*f.tz;
    const set=housing||id===cabinet.i+1&&x-u<-.76;
    if(!pin&&m!==plate&&!set)return;
    assert.equal(id,cabinet.i+1,'detached from the actual cabinet');
    const {rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}=o;
    const [a,b]=ctx.point(f,x,z);
    const mat=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry+f.yaw,rz,'YXZ'))
      .scale(new THREE.Vector3(sx,sy,sz)).setPosition(a,y,b);
    if(set){
      if(g.type==='ShapeGeometry')holes+=g.parameters.shapes.holes.length;
      const bounds=new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(mat);
      const {min,max}=bounds;
      assert(min.y>=cabinet.h+.018-1e-6&&max.y<1.405,'radio leaves the tabletop');
      assert(min.x>=cabinet.x0+.027&&max.x<=cabinet.x0+.399&&
        min.z>=cabinet.z0+.016&&max.z<=cabinet.z1-.016,'radio overhangs slab');
      for(const [x,,z] of trays)assert(bounds.distanceToPoint(new THREE.Vector3(x,min.y,z))>.16,
        'radio overlaps a tray');
      radio.push([g.type,...min.toArray(),...max.toArray()]);
      return;
    }
    const {position,normal,uv}=g.attributes,k=g.userData.hearthLight;
    assert(k.length===position.count&&k.every(v=>Number.isFinite(v)&&v>0));
    if(m===plate)assert(uv.array.every(v=>v>0&&v<1),'atlas overflow');
    const bounds=new THREE.Box3(),v=new THREE.Vector3();
    // SphereGeometry has two unused pole vertices with no adjacent faces.
    for(const i of new Set(g.index.array)){
      assert(v.fromBufferAttribute(normal,i).length()>.99,'collapsed normal');
      bounds.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(mat));
    }
    const {min,max}=bounds;
    assert(min.x>=cabinet.x0&&max.x<=cabinet.x1&&min.z>=cabinet.z0&&max.z<=cabinet.z1);
    assert(max.y<1.405,'overhead shelf clearance');
    const top=cabinet.h+.018+.044;
    if(g.type==='PlaneGeometry'){
      assert(Math.abs(max.y-top)<1e-5&&Math.min(...k)<.2,'work surface or contact shade missing');
    }else assert(Math.abs(min.y-top)<1e-5,'prop does not sit on board');
    pieces.push([g.type,...min.toArray(),...max.toArray()]);
  }
};
const {rooms,inspect,point}=vm.runInNewContext([
  line('function rng32('),line('const fpoint ='),line('function face(id,'),line('const hash3 ='),
  game.slice(game.indexOf('function facesOf('),game.indexOf('function fbox(')),
  ...['floorplan','owners','vellara-patterns','room-finish','vellara-furnishings'].map(env),
  `let CUR_BID=0;
   function fput(...args){mesh(CUR_BID,...args);}
   function fbox(m,f,x,y,z,w,h,d,c,o){
     if(CUR_BID)mesh(CUR_BID,m,new THREE.BoxGeometry(w,h,d),f,x,y,z,c,o);
   }
   function inspect(room){
     ferroAssembly(room,()=>{
       const storey=vellaraRoomLayout(room)[0];
       vellaraRoomGallery(storey,1);
       vellaraFurnishings(room,{door:'#765432'},[storey]);
     });
   }
   ({rooms:SalvoRooms,inspect,point:fpoint})`
].join('\n'),ctx);
ctx.point=point;
const plan=rooms.install(sim,{map:0,fracture:rooms.fractureVersion(0),floorplan:rooms.revision});
const sum=sim.sim_checksum();
function visit(id){
  const room=plan.rooms.get(id);
  cabinet=room.parts.find(p=>p.role==='cabinet'&&p.y0===0);
  pieces=[];trays=[];slabs=0;radio=[];holes=0;
  inspect(room);
  assert.equal(slabs,1);
  assert.equal(trays.length,2);
  assert.deepEqual(pieces.slice(0,3).map(v=>v[0]),['PlaneGeometry','CylinderGeometry','LatheGeometry']);
  assert.equal(pieces.filter(v=>v[0]==='SphereGeometry').length,id<20?2:3);
  if(id===10){
    assert.equal(radio.filter(([type])=>type==='ExtrudeGeometry').length,1);
    assert.equal(holes,86,'lost grille perforations');
    assert.equal(radio.filter(r=>Math.abs(r[2]-cabinet.h-.018)<1e-6).length,2,'radio feet');
  }else assert.equal(radio.length,0,'radio repeated at another bakery');
  return {pieces,trays,radio};
}
const ids=[10,11,20,21],first=ids.map(visit);
assert.deepEqual(ids.map(visit),first,'cached placements changed');
assert.equal(sim.sim_checksum(),sum);
console.log('Four Bakers’ Row cabinets, eight lined trays, radio, slab contacts, mill labels and fracture owners verified');
