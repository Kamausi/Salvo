// Build all four canvas roofs in Classic's actual local coordinate frames.
// node tools/test_vellara_market_cloth.cjs
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
function section(file,from,to){
  const src=read(file).toString(),i=src.indexOf(from),j=src.indexOf(to,i+1);
  assert(i>=0&&j>i,'Missing '+from);
  return src.slice(i,j);
}
const MAT={},BK={},SHARED_TEX=new Set(),SHARED_MATS=new Set(),cloth=[],struts=[];
const ctx={THREE,MAT,BK,SHARED_TEX,SHARED_MATS,Math,
  WEATHER:0,SalvoShelter:{uniforms:{}},window:{},
  atmosphereSurface(sh){
    sh.fragmentShader=sh.fragmentShader.replace('#include <shadowmap_pars_fragment>',
      read('environment/old-town-brdf.glsl').toString());
  },
  Batch:class{},box(){},seg:(...s)=>struts.push(s),
  put(key,g,x,y,z,c,{ry}){
    assert.equal(key,'vellaraTickingStripe');
    g.rotateY(ry).translate(x,y,z);
    cloth.push(g);
  },
  canvasTex(width,height,draw){
    const image={width,height};
    draw({createImageData:()=>({data:new Uint8ClampedArray(width*height*4)}),
      putImageData:im=>{image.data=im.data;}});
    const map=new THREE.CanvasTexture(image);
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    return map;
  }
};
const build=vm.runInNewContext([
  section('game.js','function rng32','let RND ='),
  section('game.js','const smooth =','const AOF ='),
  section('game.js','const WET =','const MAT = {'),
  section('environment/oasis.js','function marketFrame','function soukAwning'),
  section('environment/piazza.js','function vellaraMarketRoof','function stall('),
  read('environment/vellara-market-cloth.js'),
  `b=>{
    const cover=vellaraMarketRoof(b);
    vellaraMarketCloth(marketFrame(b),b.w>=b.d?0:-Math.PI/2,(b.cx>0?1:0)+(b.cz>0?2:0),cover);
    return cover;
  }`
].join('\n'),ctx);
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(1123,0,1,1,10000);
const boxes=new Float32Array(sim.memory.buffer,sim.sim_boxes(),sim.sim_box_count()*7);
const stalls=[];
for(let i=0;i<boxes.length/7;i++){
  const [x0,,z0,x1,,z1,kind]=boxes.subarray(7*i,7*i+7);
  if(kind===6)stalls.push({i,cx:(x0+x1)/2,cz:(z0+z1)/2,w:x1-x0,d:z1-z0});
}
assert.equal(stalls.length,4);
const sum=sim.sim_checksum();
// Bound stretching along the worst direction, including diagonals through
// a fold. Each triangle has one horizontal and one vertical edge in UV.
function density(g){
  const {uv,position:p}=g.attributes,id=g.index.array;
  const a=new THREE.Vector3(),b=a.clone(),c=a.clone();
  let stretch=0;
  for(let i=0;i<id.length;i+=3){
    const [u,v,w]=i%6?[id[i+1],id[i+2],id[i]]:[id[i],id[i+1],id[i+2]];
    assert.equal(uv.getX(u),uv.getX(v));
    assert.equal(uv.getY(u),uv.getY(w));
    a.fromBufferAttribute(p,u);
    b.fromBufferAttribute(p,v).sub(a).divideScalar(uv.getY(v)-uv.getY(u));
    c.fromBufferAttribute(p,w).sub(a).divideScalar(uv.getX(w)-uv.getX(u));
    const xx=b.lengthSq(),yy=c.lengthSq(),xy=b.dot(c);
    assert(xx*yy>xy*xy,'collapsed edge or UV');
    stretch=Math.max(stretch,(xx+yy+Math.hypot(xx-yy,2*xy))/2);
  }
  return 1024/Math.sqrt(stretch);
}
function inspect(stall){
  cloth.length=struts.length=0;
  const cover=build(stall),hash=createHash('sha256');
  assert.equal(cloth.length,7);
  assert.equal(struts.length,4);
  let vertices=0;
  const low=[];
  for(const [j,g] of cloth.entries()){
    const {position:p,normal:n,uv}=g.attributes,light=g.userData.roomRadiance;
    vertices+=p.count;
    for(const a of [p,n,uv,g.index])hash.update(a.array);
    hash.update(Float32Array.from(light));
    assert.equal(light.length,p.count*3);
    assert(light.every(v=>v>0&&v<1.6));
    assert(uv.array.every(v=>v>=0&&v<=1));
    low.push(Math.floor(density(g)));
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    assert(min.x>cover.x0-.014&&max.x<cover.x1+.014&&min.z>cover.z0-.014&&max.z<cover.z1+.014);
    const skirt=max.y<1;
    if(skirt)assert(min.y>.19&&min.y<.22&&max.y<.814);
    else assert(min.y>2.249);
    let attached=0;
    for(let i=0;i<p.count;i++){
      const h=p.getY(i),x=p.getX(i),z=p.getZ(i);
      assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);
      if(!j)assert(Math.abs(h-cover.heightAt(x,z))<2e-6,'roof left the rain shelter');
      if(skirt){
        const across=stall.w>stall.d?z-stall.cz:x-stall.cx;
        assert(Math.abs(across)<.602,'skirt reached the face of a price board');
        if(h>.812)attached++;
      }else if(Math.abs(h-cover.heightAt(x,z))<2e-6)attached++;
    }
    assert(attached>=60,'lost hem support');
  }
  assert(vertices<19000);
  console.log('Stall',stall.i,vertices,'vertices, minimum texels/metre by panel',...low);
  assert(Math.min(...low)>=512,'woven texture stretched');
  return hash.digest('hex');
}
const hashes=stalls.map(inspect);
assert.deepEqual(stalls.map(inspect),hashes,'market cloth changed on revisit');
assert.equal(new Set(hashes).size,4);
assert.equal(sim.sim_checksum(),sum);
const m=MAT.vellaraTickingStripe;
assert.equal(SHARED_MATS.size,1);
assert.equal(SHARED_TEX.size,2);
for(const t of [m.map,m.normalMap]){
  assert(SHARED_TEX.has(t)&&t.generateMipmaps);
  assert.equal(t.image.width,1024);assert.equal(t.image.height,1024);
}
assert.equal(m.map.colorSpace,THREE.SRGBColorSpace);
assert.equal(m.normalMap.colorSpace,THREE.NoColorSpace);
assert.equal(m.side,THREE.DoubleSide);
const d=m.normalMap.image.data;
let stitches=0,binding=0;
for(let y=0;y<1024;y++)for(let x=0;x<1024;x++){
  const k=((1023-y)*1024+x)*4;
  if(y>1000&&d[k+2]>128)binding++;
  if((x&255)<14&&d[k+2]>76)stitches++;
}
assert(stitches>2000&&binding>500,'missing relief on seams or binding');
const dry=m.customProgramCacheKey();
for(ctx.WEATHER of [0,1,0]){
  const sh={...THREE.ShaderLib.standard,uniforms:{}};
  m.onBeforeCompile(sh);
  const f=sh.fragmentShader;
  assert(f.indexOf('void townDirect')>=0&&f.indexOf('void townDirect')<f.indexOf('void tickingDirect'));
  assert(f.includes('#define RE_Direct tickingDirect')&&f.includes('texture2D(normalMap'));
  assert.equal(dry===m.customProgramCacheKey(),!ctx.WEATHER);
  if(ctx.WEATHER)assert(f.indexOf('float shelterHeight')>f.indexOf('vec4 cotton'));
}
