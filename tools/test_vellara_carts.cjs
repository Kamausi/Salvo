// node tools/test_vellara_carts.cjs — build both handcart orientations against
// the actual Old Town collision boxes. Only the shared texture maps are stubbed.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=k=>read('environment/'+k+'.js').toString();
const game=read('game.js').toString(),piazza=env('piazza');
function part(src,a,b){
  const i=src.indexOf(a),j=src.indexOf(b,i+1);
  assert(i>=0&&j>i,'Missing '+a);
  return src.slice(i,j);
}
const market=['marketSkin','marketReed','marketLeaf'];
const MAT=Object.fromEntries([...market,'valeTimber','wood','metal','vellaraCanvas']
  .map(k=>[k,new THREE.MeshStandardMaterial({vertexColors:true})]));
const WORLD_EXTRA=[],trays=[];
const api=vm.runInNewContext([
  env('owners'),env('floorplan'),part(game,'const COLC =','const SUN ='),
  part(game,'const DUMMY =','const FLOWERS ='),part(env('oasis'),'function marketFrame','function soukAwning'),
  part(piazza,'const MarketProduce','// Garden loam'),
  `const basket=MarketProduce.basket;
  MarketProduce.basket=(...args)=>{trays.push(args);basket(...args);};
  ({
    rooms:SalvoRooms,rng32,next:()=>RND(),cart,
    init(){RND=rng32(7);},
    clear(){BK=Object.fromEntries(Object.keys(MAT).map(k=>[k,new Batch()]));WORLD_EXTRA.length=0;},
    get batches(){return BK;}
  })`
].join('\n'),{THREE,MAT,WORLD_EXTRA,trays,assetBytes:require('./asset-bytes.cjs'),renderer:{capabilities:{isWebGL2:true}}});
const x=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
x.sim_set_map(0);x.sim_set_mode(0);x.sim_set_rules(0);x.sim_init(1123,0,1,1,10000);
api.rooms.install(x,{map:0,floorplan:api.rooms.revision,fracture:api.rooms.fractureVersion(0),cascade:1});
const raw=()=>new Float32Array(x.memory.buffer,x.sim_boxes(),x.sim_box_count()*7);
const before=raw().slice(),checksum=x.sim_checksum(),carts=[];
for(let i=0;i<x.sim_box_count();i++){
  const [x0,y0,z0,x1,h,z1,kind]=before.subarray(i*7,i*7+7);
  if(kind!==8)continue;
  assert.equal(x.sim_box_hp(i),0);
  carts.push(Object.freeze({i,kind,x0,y0,z0,x1,h,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0}));
}
assert.deepEqual(carts.map(b=>b.i),[68,69,70,71]);
assert.equal(carts.filter(b=>b.w>b.d).length,2);
function build(){
  const hash=createHash('sha256'),expected=api.rng32(7);
  api.init();
  let triangles=0;
  for(const b of carts){
    api.clear();
    trays.length=0;
    api.cart(b);
    const stock=trays.filter(t=>t[5]);
    assert.equal(stock.length,6);
    assert.equal(trays.length,7);
    for(let j=0;j<3;j++){
      const seed=Math.floor(expected()*100000);
      assert.equal(stock[2*j][4],seed-1);
      assert.equal(stock[2*j+1][4],seed+1);
    }
    assert.deepEqual(WORLD_EXTRA.map(m=>m.name),market.map(k=>'Vellara / market '+b.i+' / '+k));
    const meshes=WORLD_EXTRA.slice();
    for(const [key,batch] of Object.entries(api.batches)){
      if(market.includes(key))assert.equal(batch.count,0);
      if(batch.count)meshes.push(batch.mesh(MAT[key]));
    }
    const bounds=new THREE.Box3();
    const canvas=api.batches.vellaraCanvas;
    for(let i=0;i<canvas.used;i+=3){
      const uv=canvas.data.uv,[a,b,c]=canvas.indices.subarray(i,i+3).map(k=>2*k);
      assert(Math.abs((uv[b]-uv[a])*(uv[c+1]-uv[a+1])-(uv[c]-uv[a])*(uv[b+1]-uv[a+1]))>1e-10,
        'Roll end lost its UV projection');
    }
    for(const mesh of meshes){
      const g=mesh.geometry;
      assert(!g.attributes.bid&&mesh.castShadow&&mesh.receiveShadow);
      for(const attr of [...Object.values(g.attributes),g.index]){
        assert(attr.array.every(Number.isFinite));
        hash.update(attr.array);
      }
      triangles+=g.index.count/3;
      g.computeBoundingBox();
      bounds.union(g.boundingBox);
      g.dispose();
    }
    const eps=1e-5;
    assert(bounds.min.x>=b.x0-eps&&bounds.max.x<=b.x1+eps&&
      bounds.min.z>=b.z0-eps&&bounds.max.z<=b.z1+eps&&
      Math.abs(bounds.min.y-b.y0)<eps&&bounds.max.y<=b.h+eps,
      'Cart '+b.i+' exceeds native box '+JSON.stringify(bounds));
    assert.equal(!!api.batches.vellaraCanvas.count,b.i>=70);
    assert(WORLD_EXTRA[1].geometry.boundingBox.min.y<.5,'Missing willow basket below bed');
  }
  assert.equal(api.next(),expected(),'Changed the remaining town scenery');
  return {triangles,digest:hash.digest('hex')};
}
const result=build();
assert.deepEqual(build(),result);
assert.deepEqual(raw(),before);
assert.equal(x.sim_checksum(),checksum);
console.log('Old Town handcarts passed',result);
