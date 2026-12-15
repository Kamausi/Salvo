// Build both orientations of Old Town's four fruit stands on the native map.
// node tools/test_vellara_market.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm'),{createHash}=require('node:crypto'),THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=k=>read('environment/'+k+'.js').toString(),game=read('game.js').toString();
function part(src,a,b){
  const i=src.indexOf(a),j=src.indexOf(b,i+1);
  assert(i>=0&&j>i,'Missing '+a);
  return src.slice(i,j);
}
const stock=['marketSkin','marketReed','marketLeaf'];
const MAT=Object.fromEntries([...stock,'vellaraCanvas','vellaraPlacard','vellaraTickingStripe',
  'wood','metal','valeTimber','vellaraOak'].map(key=>[key,new THREE.MeshStandardMaterial({
    vertexColors:true,map:new THREE.Texture(),normalMap:key==='marketLeaf'?null:new THREE.Texture(),
    roughnessMap:key==='marketSkin'?new THREE.Texture():null
  })]));
const WORLD_EXTRA=[],trays=[],loose=[],SHARED_MATS=new Set();
const theme=vm.runInNewContext(part(game,'const THEMES =','const SHARED_MATS')+'\nTHEMES[0]');
const SUN=new THREE.Vector3(...theme.sun).normalize();
const api=vm.runInNewContext([
  env('owners'),env('floorplan'),part(game,'const COLC =','const SUN ='),
  part(game,'const WET =','const MAT = {'),part(game,'const DUMMY =','const FLOWERS ='),
  game.split('\n').find(line=>line.startsWith('const PRODUCE =')),
  part(env('oasis'),'function marketFrame','function soukAwning'),
  env('vellara-market-cloth'),part(env('piazza'),'const MarketProduce','// Garden loam'),
  `const basket=MarketProduce.basket,fruit=MarketProduce.fruit;
   MarketProduce.basket=(...args)=>{trays.push(args);basket(...args);};
   MarketProduce.fruit=(...args)=>{loose.push(BK.marketSkin.count);fruit(...args);};
   function vellaraOak(){}
   ({
     rooms:SalvoRooms,rng32,next:()=>RND(),stall,cart,
     init(){RND=rng32(7);},
     weather(value){WEATHER=value;},
     clear(){BK=Object.fromEntries(Object.keys(MAT).map(k=>[k,new Batch()]));WORLD_EXTRA.length=0;},
     get batches(){return BK;}
   })`
].join('\n'),{THREE,MAT,WORLD_EXTRA,trays,loose,SHARED_MATS,assetBytes:require('./asset-bytes.cjs'),
  renderer:{capabilities:{isWebGL2:true}},SUN,
  WEATHER:0,window:{},SalvoShelter:{uniforms:{}},reliefFor:()=>0,atmosphereSurface(sh){sh.town=true;}});
const X=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_set_rules(0);X.sim_init(1123,0,1,1,10000);
const plan=api.rooms.install(X,{map:0,floorplan:api.rooms.revision,fracture:api.rooms.fractureVersion(0),cascade:1});
const raw=()=>new Float32Array(X.memory.buffer,X.sim_boxes(),X.sim_box_count()*7);
const before=raw().slice(),checksum=X.sim_checksum(),stands=[];
let cart;
for(let i=0;i<X.sim_box_count();i++){
  const [x0,y0,z0,x1,h,z1,kind]=before.subarray(i*7,i*7+7);
  const b=Object.freeze({i,kind,x0,y0,z0,x1,h,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0});
  if(kind===8)cart=b;
  if(kind===6)stands.push(b);
}
assert.deepEqual(stands.map(b=>b.i),[42,43,44,45]);
assert.equal(stands.filter(b=>b.w>b.d).length,2);
const near=(a,b,msg)=>assert(Math.abs(a-b)<1e-5,msg+' '+[a,b]);
function verifyTable(b){
  const boards=api.batches.vellaraOak.mesh(MAT.vellaraOak);
  const {position:p,normal:n,color,uv}=boards.geometry.attributes;
  const v=new THREE.Vector3();
  let bevels=0;
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    assert(v.x>=b.x0-.0001&&v.x<=b.x1+.0001&&v.z>=b.z0-.0001&&v.z<=b.z1+.0001,'timber intrudes into street');
    near(v.fromBufferAttribute(n,i).length(),1,'bad bevel normal');
    if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<.85)bevels++;
  }
  assert(bevels>128,'missing softened board edges');
  const {index}=boards.geometry;
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const area=(uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-
      (uv.getX(c)-uv.getX(a))*(uv.getY(b)-uv.getY(a));
    assert(Math.abs(area)>1e-11,'collapsed oak chart');
  }
  const {position:reed}=WORLD_EXTRA[1].geometry.attributes;
  const trayPositions=new Set(),ray=new THREE.Raycaster();
  ray.ray.direction.set(0,-1,0);
  for(const [x,y,z,r] of trays){
    near(y,.9505,'moved basket base');near(r,.223,'changed basket size');
    const u=b.w>b.d?x-b.cx:z-b.cz,t=b.w>b.d?z-b.cz:b.cx-x;
    near(u,Math.round(2*u)*.5,'basket course');
    near(Math.abs(t),.27,'basket row');
    trayPositions.add([x,z].join());
    // Probe a point under each willow foot and the adjacent exposed face
    // of the same board. The ring is darker even in full shade.
    const light=d=>{
      ray.ray.origin.set(x+(b.w>b.d?d:0),1.1,z+(b.w>b.d?0:d));
      const hit=ray.intersectObject(boards)[0];
      near(hit.point.y,y,'shelf and basket contact');
      return hit.barycoord.dot(v.set(...['a','b','c'].map(k=>color.getX(hit.face[k]))));
    };
    const sign=u>0?-1:1;
    assert(light(sign*.151)<.65*light(sign*.245),'missing contact ring');
  }
  for(let i=0;i<reed.count;i++)assert(reed.getY(i)>.95048,'willow descends below the oak');
  assert.equal(trayPositions.size,10);
  const {position:peel}=WORLD_EXTRA[0].geometry.attributes;
  assert.equal(loose.length,2);
  for(const [j,start] of loose.entries()){
    let y=Infinity;
    for(let i=start;i<(loose[j+1]??peel.count);i++)y=Math.min(y,peel.getY(i));
    near(y,.9505,'unseated loose fruit');
  }
}
function verifyDaylight(){
  const cloth=api.batches.vellaraTickingStripe.mesh(MAT.vellaraTickingStripe);
  cloth.material.side=THREE.DoubleSide;
  const {position:p,marketOpen:a}=WORLD_EXTRA[0].geometry.attributes;
  // Test clear and occluded rays against the rendered triangles. Points
  // in the soft transition can see either side of the scalloped edge.
  const ray=new THREE.Raycaster(new THREE.Vector3(),SUN);
  for(const open of [true,false]){
    let tested=0;
    for(let i=0;i<p.count&&tested<12;i+=227){
      const exposure=a.array[i]/255;
      if(open?exposure<.93:exposure>.07)continue;
      ray.ray.origin.fromBufferAttribute(p,i);
      assert.equal(ray.intersectObject(cloth).length===0,open,'solar projection missed canvas');
      tested++;
    }
    assert.equal(tested,12);
  }
  cloth.geometry.dispose();
}
// At the easternmost apple basket the upper storey blocks the sun even
// where the ray clears the canopy. Dropping that wall must restore the
// direct response without rebuilding the vertex stream.
function verifyAppleLight(b,fragment){
  const {position:p,normal:n,uv,marketOpen:open}=WORLD_EXTRA[0].geometry.attributes;
  const ray=new THREE.Ray(new THREE.Vector3(),SUN),normal=new THREE.Vector3();
  let sample;
  for(let i=0;i<p.count;i++){
    if(p.getX(i)>b.cx||p.getZ(i)<b.cz+.91||open.array[i]<250||uv.getX(i)<.5||uv.getY(i)<.5)continue;
    if(normal.fromBufferAttribute(n,i).dot(SUN)<.77)continue;
    if(sample==null||p.getY(i)>p.getY(sample))sample=i;
  }
  assert(sample!=null,'missing apple clear of the canvas');
  ray.origin.fromBufferAttribute(p,sample);
  normal.fromBufferAttribute(n,sample);
  const hits=[];
  for(const room of plan.rooms.values())for(const part of room.parts){
    const {x0,y0,z0,x1,h,z1}=part;
    if(ray.intersectsBox(new THREE.Box3(new THREE.Vector3(x0,y0,z0),new THREE.Vector3(x1,h,z1))))hits.push(part);
  }
  assert.equal(hits.length,1);
  assert.equal(hits[0].role,'wall');
  const code=fragment.match(/float marketShade\(float direct,float indirect\)\{([^}]+)\}/)[1];
  const shade=vm.runInNewContext('(direct,indirect)=>{'+code+'}',{
    max:Math.max,smoothstep:(a,b,x)=>THREE.MathUtils.smoothstep(x,a,b)});
  const bounce=new THREE.Vector3(-SUN.x,.25,-SUN.z).normalize();
  const fill=theme.bounceI*Math.max(0,bounce.dot(normal)),solar=theme.sunI*SUN.dot(normal);
  for(const transfer of [0.12,1]){
    const light=visibility=>shade(transfer*(fill+visibility*solar),transfer*theme.hemiI);
    assert(light(0)>.94&&light(1)<.06,'building shade or full daylight lost');
    assert(light(.26)>light(.5)&&light(.5)>light(.88),'abrupt transition at the shadow edge');
  }
  assert.match(fragment,/marketShade\(dot\(reflectedLight\.directDiffuse,weights\),\s*dot\(reflectedLight\.indirectDiffuse,weights\)\)/);
  assert.match(fragment,/vMapUv\.x>\.5 && vMapUv\.y>\.5/);
  assert.match(fragment,/blocked\*vMarketOpen\*sky\*sky/);
}
function build(){
  api.init();
  const hash=createHash('sha256'),expected=api.rng32(7);
  for(const b of stands){
    api.clear();
    trays.length=loose.length=0;
    api.stall(b);
    assert.equal(trays.length,10);
    for(let i=0;i<6;i++)expected();
    assert.deepEqual(WORLD_EXTRA.map(m=>m.name),stock.map(k=>'Vellara / market '+b.i+' / '+k));
    verifyTable(b);
    verifyDaylight();
    for(const [i,m] of WORLD_EXTRA.entries()){
      const g=m.geometry,src=MAT[stock[i]],mat=m.material;
      assert.notEqual(mat,src,'changed shared cart finish');
      assert(SHARED_MATS.has(mat)&&m.castShadow&&m.receiveShadow);
      for(const k of ['map','normalMap','roughnessMap'])assert.equal(mat[k],src[k]);
      const {marketOpen:a,position:p}=g.attributes;
      assert(a.normalized&&a.count===p.count);
      assert(a.array.some(v=>v<22)&&a.array.some(v=>v>232)&&a.array.some(v=>v>70&&v<164),
        'missing direct, filtered or mixed daylight on '+m.name);
      const dry=mat.customProgramCacheKey();
      for(const weather of [0,1,0]){
        api.weather(weather);
        const sh={...THREE.ShaderLib.standard,uniforms:{}};
        mat.onBeforeCompile(sh);
        const f=sh.fragmentShader;
        assert(sh.town&&sh.vertexShader.includes('marketOpen')&&f.includes('vMarketOpen'));
        assert.equal(f.includes('marketMottle(vec3'),i===0,'blush needs all three axes');
        assert.equal(f.includes('marketShade('),i===0,'apple lighting leaked to reed or leaves');
        if(!i&&b.cx>0&&b.cz>0)verifyAppleLight(b,f);
        assert.equal(dry===mat.customProgramCacheKey(),!weather);
        assert.equal(f.includes('float shelterHeight'),!!weather);
        if(weather)assert(f.indexOf('float shelterHeight')>f.indexOf('#include <roughnessmap_fragment>'));
      }
      for(const attr of [...Object.values(g.attributes),g.index])hash.update(attr.array);
      g.dispose();
    }
  }
  assert.equal(api.next(),expected(),'altered town placement seed');
  api.clear();api.cart(cart);
  for(const [i,m] of WORLD_EXTRA.entries()){
    assert.equal(m.material,MAT[stock[i]]);
    assert(!m.geometry.attributes.marketOpen);
  }
  return hash.digest('hex');
}
assert.equal(build(),build(),'unstable market on return');
assert.deepEqual(raw(),before);
assert.equal(X.sim_checksum(),checksum);
console.log('Four Vellara stalls passed. 40 basket contacts, eight loose fruit, awning light and open cart verified.');
