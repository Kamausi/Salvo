// Verify Baker's Row against real Classic cabinet footprints without WebGL.
// node tools/test_vellara_bread.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const game=read('game.js').toString();
const line=s=>game.split('\n').find(row=>row.startsWith(s));
const env=n=>read('environment/'+n+'.js').toString();
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(1123,0,1,1,30);

// UV islands split the paper at panel edges. Weld by position to test
// that the base, gussets and rolled seam still enclose one volume.
function checkPacket(g){
  const {position:p,uv}=g.attributes;
  const ids=[],keys=new Map(),edges=new Set(),idx=g.index.array;
  const rim=new THREE.Box3(),base=new THREE.Box3();
  let left=false,right=false,printed=0,crown=0;
  for(let i=0;i<p.count;i++){
    const v=new THREE.Vector3().fromBufferAttribute(p,i),{x,y,z}=v;
    const key=v.toArray().join(',');
    if(!keys.has(key))keys.set(key,keys.size);
    ids.push(keys.get(key));
    if(y===0)base.expandByPoint(v);
    if(y>.315)rim.expandByPoint(v);
    if(Math.abs(x)<.01)crown=Math.max(crown,y);
    if(y>.25&&y<.28&&Math.abs(z)<.007){
      left||=x<-.06&&x>-.09;
      right||=x>.06&&x<.09;
    }
    // Looking from behind reverses the horizontal direction of the print.
    if(y>.1&&y<.22&&Math.abs(x)<.075){
      const u=uv.getX(i)*1024-842;
      assert(u*x*z>=0&&uv.getY(i)>.29&&uv.getY(i)<.7,'flipped or displaced flour print');
      printed=Math.max(printed,Math.abs(u));
    }
  }
  assert(printed>100&&left&&right,'label or folded side missing');
  assert(base.max.x-base.min.x>.16&&base.max.z-base.min.z>.105,'packet balances on an edge');
  assert(rim.max.y>.33&&rim.max.y<.34&&rim.max.z-rim.min.z<.023,'packet mouth is loose');
  assert(crown>.31&&crown<rim.max.y-.004,'lost the dip in the folded seam');
  // Every oriented edge has exactly one neighbour traversing it in reverse.
  const n=keys.size;
  for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
    const a=ids[idx[i+j]],b=ids[idx[i+(j+1)%3]];
    assert(a!==b&&!edges.has(a*n+b),'collapsed or duplicate edge');
    edges.add(a*n+b);
  }
  for(const edge of edges){
    const from=Math.floor(edge/n),to=edge%n;
    assert(edges.has(to*n+from),'open paper seam');
  }
  assert.equal(n-edges.size/2+idx.length/3,2,'detached cap');
}

let cabinet,pieces,trays,slabs,radio,holes,rail,wall;
const plate='vellaraForno';
const ctx={
  THREE,MAPID:0,LAMPS:[],MAT:{},BK:{vellaraCrust:{}},mixHex:c=>c,
  SHARED_MATS:new Set(),WEATHER:0,window:{},SalvoShelter:{uniforms:{}},
  loadSurfaceTexture:()=>new THREE.Texture(),atmosphereSurface(sh){sh.atmosphere=true;},
  vellaraBench:{underShelf(){}},
  vellaraOak(){},
  vellaraStock(){},vellaraBobbin(){},vellaraCounter(){slabs++;},
  vellaraBalance(){assert.fail('a produce scale still occupies the dough board');},
  MarketProduce:{counter(x,y,z,seed,fruit){
    assert.equal(fruit,null);
    trays.push([x,y,z,seed]);
  }},
  freightMaterial(key,w,h,paint,relief,metal,rough){
    if(key==='vellaraBindings')return; // The adjoining bookcase has its own atlas test.
    if(key==='vellaraClockwork')return; // Metal response in test_vellara_alloy.cjs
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
    if(m==='vellaraCrust'){
      const {position:p,uv2:score}=g.attributes;
      assert.equal(score.count,p.count);
      assert(score.array.every(v=>v>=0&&v<=1),'invalid crust masks');
      assert(score.array.some((v,j)=>j%2===0&&v>.8),'lost cut in bread');
      assert(g.userData.hearthLight.every(v=>v>0&&v<2),'overbright loaf');
    }
    if(ctx.inRail){
      assert(['vellaraClockwork','valeTimber'].includes(m));
      assert.equal(id,wall.i+1,'loose peg or mould');
      assert.equal(f.id,wall.face);
      const point=new THREE.Vector3(),box=new THREE.Box3();
      const {position,normal,uv}=g.attributes;
      const rot=new THREE.Euler(o.rx||0,o.ry||0,o.rz||0,'YXZ');
      for(let i=0;i<position.count;i++){
        assert(Math.abs(point.fromBufferAttribute(normal,i).length()-1)<.001,'collapsed metal');
        assert(Number.isFinite(uv.getX(i)+uv.getY(i)));
        point.fromBufferAttribute(position,i).applyEuler(rot);
        const [a,b]=ctx.point(f,x+point.x,z+point.z);
        box.expandByPoint(point.set(a,y+point.y,b));
      }
      assert(box.min.y>1.40&&box.max.y<2.06,'strikes books or ceiling');
      assert(box.min.x>21.84&&box.max.x<22.87,'outside peg rail');
      assert(box.min.z>wall.z0-.14&&box.max.z<=wall.z0+.00001,'touches plaster or lane');
      rail.push([g.type,m,...box.min.toArray(),...box.max.toArray()]);
      return;
    }
    const pin=g.type==='LatheGeometry'&&m==='valeTimber';
    const housing=g.type==='ExtrudeGeometry'||g.type==='ShapeGeometry';
    // Capture the fittings in the leftmost clear strip of the counter.
    // Track sleeve and grille independently to catch a detached owner.
    const u=((cabinet.x0+cabinet.x1)*.5-f.cx)*f.tx+((cabinet.z0+cabinet.z1)*.5-f.cz)*f.tz;
    if(id===cabinet.i+1&&m==='fabric'&&Math.abs(x-u)<.4&&y>cabinet.h+.27)assert.fail('detached fabric seal');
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
    if(m===plate&&g.type==='BoxGeometry')checkPacket(g);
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
  game.slice(game.indexOf('const WET ='),game.indexOf('const MAT = {')),
  game.slice(game.indexOf('function facesOf('),game.indexOf('function fbox(')),
  ...['floorplan','owners','vellara-patterns','room-finish','vellara-bakeware','vellara-furnishings'].map(env),
  `let CUR_BID=0;
   const submitRail=vellaraBakeware;
   vellaraBakeware=(...args)=>{
     globalThis.inRail=true;
     try{submitRail(...args);}finally{globalThis.inRail=false;}
   };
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
  pieces=[];trays=[];slabs=0;radio=[];holes=0;rail=[];
  wall=room.parts.find(p=>p.role==='wall'&&p.face==='+z'&&p.y0===0);
  inspect(room);
  assert.equal(slabs,1);
  assert.equal(trays.length,2);
  assert.deepEqual(pieces.slice(0,3).map(v=>v[0]),['PlaneGeometry','BoxGeometry','LatheGeometry']);
  const bounds=piece=>new THREE.Box3(new THREE.Vector3(...piece.slice(1,4)),new THREE.Vector3(...piece.slice(4)));
  const packet=bounds(pieces[1]);
  for(const other of pieces.slice(2))
    assert(!packet.intersectsBox(bounds(other)),'packet intersects the dough or rolling pin');
  assert.equal(pieces.filter(v=>v[0]==='SphereGeometry').length,id<20?2:3);
  if(id===10){
    assert.equal(radio.filter(([type])=>type==='ExtrudeGeometry').length,1);
    assert.equal(holes,86,'lost grille perforations');
    assert.equal(radio.filter(r=>Math.abs(r[2]-cabinet.h-.018)<1e-6).length,2,'radio feet');
  }else assert.equal(radio.length,0,'radio repeated at another bakery');
  if(id===11){
    const pans=rail.filter(([type,m])=>type==='LatheGeometry'&&m==='vellaraClockwork');
    assert.equal(pans.length,4);
    for(const [j,w] of [.296,.235,.075,.075].entries()){
      assert(Math.abs(pans[j][5]-pans[j][2]-w)<.002,'wrong profile');
      if(j)assert(pans[j][5]<pans[j-1][2],'overlapping cookware');
    }
    assert.equal(rail.filter(([type])=>type==='TubeGeometry').length,10,'bails, wires and whisk');
  }else assert.equal(rail.length,0,'peg rail repeated');
  return {pieces,trays,radio,rail};
}
const ids=[10,11,20,21],first=ids.map(visit);
assert.deepEqual(ids.map(visit),first,'cached placements changed');
assert.equal(sim.sim_checksum(),sum);
const crust=ctx.MAT.vellaraCrust;
assert(ctx.SHARED_MATS.has(crust)&&crust.isMeshStandardMaterial);
const dry=crust.customProgramCacheKey();
for(ctx.WEATHER of [0,1,0]){
  const sh={...THREE.ShaderLib.standard,uniforms:{}};
  crust.onBeforeCompile(sh);
  const frag=sh.fragmentShader,rough=frag.indexOf('roughnessFactor=mix(');
  assert(sh.atmosphere&&sh.vertexShader.includes('vScore=uv2;')&&frag.includes('vScore.x'));
  assert(rough>0&&frag.includes('material.specularColor*='));
  assert.equal(crust.customProgramCacheKey()===dry,!ctx.WEATHER);
  if(ctx.WEATHER)assert(frag.indexOf('float shelterHeight')>rough,'lost rain or roof shelter');
}
console.log('Four Bakers’ Row cabinets, eight lined trays, radio, slab contacts, folded flour packets, four hanging pans and fracture owners verified');
