// Run the production fruit builder against the packed Infinigen rings.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs'),assetBytes=require('./asset-bytes.cjs');
const src=fs.readFileSync(path.join(__dirname,'../src/environment/piazza.js'),'utf8');
const start=src.indexOf('const MarketProduce'),end=src.indexOf('const vellaraProduce',start);
assert(start>=0 && end>start);
const market=src.slice(start,end).replace('return {basket,fruit,sprig,finish,counter,tray};','return {fruitParts};');
function builder(read){
  return vm.runInNewContext(market+'\nMarketProduce.fruitParts',{
    THREE,assetBytes:read,smooth:x=>x*x*(3-2*x)
  });
}

function check({peel,twig,base},cols,rows){
  const {position:p,normal:n,uv}=peel.attributes,idx=peel.index.array;
  assert.equal(p.count,(cols+1)*(rows+1));
  assert.equal(idx.length,6*cols*(rows-1),'single triangle per segment at the poles');
  const vec=(i,attr=p)=>new THREE.Vector3().fromBufferAttribute(attr,i);
  const keys=[];
  for(let i=0;i<p.count;i++){
    const point=vec(i);
    assert(Math.hypot(point.x,point.z)<=1 && point.y>=-.80 && point.y<=.83,'tray clearance');
    assert(Math.abs(vec(i,n).length()-1)<1e-5 && base[i]>0 && base[i]<=1,'finite unit normals and shading');
    assert(uv.getX(i)>=.50399 && uv.getX(i)<=.99601 && uv.getY(i)>=.50999 && uv.getY(i)<=.99001,
      'UV crossed atlas gutter');
    keys.push(point.toArray().join(','));
  }
  for(let first=0;first<p.count;first+=cols+1){
    assert.equal(keys[first],keys[first+cols],'open seam');
    assert(vec(first,n).equals(vec(first+cols,n)),'split normals');
    assert(uv.getX(first+cols)-uv.getX(first)>.49,'collapsed UV seam');
  }

  // Weld the duplicate pole and seam positions for topology checks. The
  // dimples are concave, so use signed volume instead of a radial normal test.
  const edges=new Map();
  let volume=0;
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2],origin=vec(a);
    const face=vec(b).sub(origin).cross(vec(c).sub(origin));
    assert(face.lengthSq()>1e-12,'degenerate peel triangle');
    volume+=origin.dot(face)/6;
    assert(face.dot(vec(a,n).add(vec(b,n)).add(vec(c,n)))>0,'inverted shading');
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const edge=keys[u]+'>'+keys[v];
      assert(!edges.has(edge),'duplicate directed edge');
      edges.set(edge,keys[v]+'>'+keys[u]);
    }
  }
  for(const reverse of edges.values())assert(edges.has(reverse),'open or reversed edge');
  assert(volume>0,'inside-out peel');
  const stem=peel.userData.stemHeight;
  assert(vec(p.count-1).equals(new THREE.Vector3(0,stem,0)),'off-centre stalk');
  twig.computeBoundingBox();
  assert(twig.boundingBox.min.y<stem && twig.boundingBox.max.y>stem,'detached stalk');
  return keys.join(';');
}

let reads=0;
const fruitParts=builder(token=>{reads++;return assetBytes(token);});
fruitParts('pear',false,false,0);
assert.equal(reads,0,'loaded apple data for a different species');
for(const [hero,lower,cols,rows] of [[true,false,32,24],[false,false,16,12],[false,true,8,8]]){
  const shapes=new Set();
  for(const seed of [0,1,2]){
    const parts=fruitParts('apple',hero,lower,seed);
    assert.equal(fruitParts('apple',hero,lower,seed+3),parts,'lost seed cache');
    shapes.add(check(parts,cols,rows));
  }
  assert.equal(shapes.size,3,'duplicate orchard variants');
}
assert.equal(reads,1,'decoded data multiple times');
for(const offset of [0,4,6,8,10,-1]){
  const bad=builder(token=>{
    const data=assetBytes(token);
    if(offset===-1)return data.slice(0,-1);
    new Uint8Array(data)[offset]^=1;
    return data;
  });
  assert.throws(()=>bad('apple',true,false,0),/Invalid Vellara orchard geometry/);
}
// Run both stock entry points. Counter and stand use the same painted
// sheets, even if a room was furnished before the first outdoor stand.
const game=fs.readFileSync(path.join(__dirname,'../src/game.js'),'utf8');
const MAT={vellaraTravertine:{}},SHARED_TEX=new Set();
vm.runInNewContext([
  game.split('\n').find(l=>l.startsWith('function rng32(')),src,
  'MarketProduce.tray([],"pear");vellaraMarket();vellaraFountainTiles();piazzaEarth({});'
].join('\n'),{
  THREE,MAT,BK:{},SHARED_TEX,SHARED_MATS:new Set(),Batch:class {},
  std:o=>new THREE.MeshStandardMaterial(o),
  canvasTex:(width,height)=>new THREE.Texture({width,height}),
  reliefMaps:t=>({n:t.clone(),r:t.clone()}),
  freightMaterial:(key,width,height)=>{MAT[key]={map:new THREE.Texture({width,height})};},
  valeMaterials(){},vellaraAlloy(){},box(){}
});
for(const name of ['Reed','Leaf','Skin']){
  const stand=MAT['market'+name],counter=MAT['counter'+name];
  for(const key of ['map','normalMap','roughnessMap'])if(stand[key]){
    assert.equal(stand[key],counter[key],name+' duplicated '+key);
    assert(SHARED_TEX.has(stand[key]));
  }
}
for(const [name,aspect] of Object.entries({
  marketReed:4,marketLeaf:.5,marketSkin:2,vellaraPlacard:2,vellaraFrieze:4,piazzaEarth:1
})){
  const {width,height}=MAT[name].map.image;
  assert(Math.min(width,height)>=512,name+' undersized');
  assert.equal(width/height,aspect,name+' UV aspect changed');
}
console.log('Old Town orchard passed for 3 fruit variants, shared stock and full-size piazza sheets.');
