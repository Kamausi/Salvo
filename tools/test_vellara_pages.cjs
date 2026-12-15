// Verify every texel (including overscan) without a GPU or a canvas package.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const code=fs.readFileSync(__dirname+'/../src/environment/vellara-pages.js','utf8');
const pages=vm.runInNewContext(code+'\nvellaraPages',{THREE,Uint8Array,Uint32Array});
let checked=0;
function verify(w,h,flipY,wrapS,wrapT){
  const src=new Uint32Array(w*h);
  for(let i=0;i<src.length;i++)src[i]=Math.imul(i,2654435761);
  const map=new THREE.DataTexture(new Uint8Array(src.buffer),w,h);
  Object.assign(map,{flipY,wrapS,wrapT,generateMipmaps:true,anisotropy:4,
    colorSpace:THREE.SRGBColorSpace,minFilter:THREE.LinearMipmapLinearFilter});
  const baked=pages.bake(map),{image}=baked;
  assert.equal(pages.bake(map),baked);
  assert.equal(image.width,image.height);
  assert.equal(baked.flipY,false);
  assert.equal(baked.colorSpace,map.colorSpace);
  assert.equal(baked.anisotropy,4);
  assert.equal(baked.minFilter,map.minFilter);
  const {tile,cols,rows,border,side}=baked.userData.page;
  assert.equal(image.depth,cols*rows);
  assert.equal(image.width,side);
  assert.equal(tile+2*border,side);
  assert.equal(cols,Math.ceil(w/tile));
  assert.equal(rows,Math.ceil(h/tile));
  function coordinate(x,n,mode){
    if(mode===THREE.ClampToEdgeWrapping)return Math.min(n-1,Math.max(0,x));
    const block=Math.floor(x/n),r=x-block*n;
    return mode===THREE.MirroredRepeatWrapping&&block%2?n-1-r:r;
  }
  const pixels=new Uint32Array(image.data.buffer);
  for(let k=0;k<image.depth;k++){
    for(let j=0;j<side;j++){
      const y=coordinate(Math.floor(k/cols)*tile+j-border,h,wrapT);
      for(let i=0;i<side;i++){
        const x=coordinate(k%cols*tile+i-border,w,wrapS);
        if(pixels[(k*side+j)*side+i]!==src[(flipY?h-y-1:y)*w+x])
          assert.fail('Changed texel at '+[k,i,j]);
        checked++;
      }
    }
  }
  let disposed=0;
  baked.addEventListener('dispose',()=>disposed++);
  map.needsUpdate=true;
  const next=pages.bake(map);
  assert.notEqual(baked,next);
  assert.equal(disposed,1);
  next.addEventListener('dispose',()=>disposed++);
  map.dispose();
  assert.equal(disposed,2);
}
const {ClampToEdgeWrapping:C,RepeatWrapping:R,MirroredRepeatWrapping:M}=THREE;
for(const shape of [[2048,512,true,R,C],[512,2048,false,C,R],[1152,1024,true,C,C],
  [2112,1400,true,R,R],[2048,1368,false,C,C],[1536,1024,true,M,M],
  [1024,512,true,C,C],[512,1024,true,C,C],[1536,512,true,R,R],[2048,1024,true,R,R]])
  verify(...shape);

// The ledger's two facing pages meet at the centre of a clamped spread.
// Its companion covers and wall paint already occupy square textures.
for(const [name,expectedWidth] of [['accounts',2048],['bookseller',1024],['distemper',1024]]){
  const bytes=fs.readFileSync(__dirname+'/../src/assets/props/vellara/'+name+'.webp');
  assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ',name);
  const w=bytes.readUInt16LE(26)&0x3fff,h=bytes.readUInt16LE(28)&0x3fff;
  assert.deepEqual([w,h],[expectedWidth,1024],name);
  if(w!==h)verify(w,h,true,C,C);
}

const map=new THREE.DataTexture(new Uint8Array(2*2*4),2,2);
const mat=new THREE.MeshStandardMaterial({map,metalnessMap:map,roughnessMap:map});
const base=new THREE.Group();
base.add(new THREE.Mesh(new THREE.BoxGeometry(),mat));
mat.onBeforeCompile=sh=>{sh.uniforms.prior={value:1};};
function compile(){
  const sh={uniforms:{},fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  mat.onBeforeCompile(sh);
  assert(sh.uniforms.prior);
  return sh;
}
pages.bind(base,0);
assert(!compile().uniforms.town_map);
map.image={width:1024,height:512,data:new Uint8Array(4*1024*512)};
map.needsUpdate=true;
pages.decoded(map);
const first=compile(),tex=first.uniforms.town_map.value;
assert.equal(mat.map,map);
assert.equal(first.uniforms.town_roughnessMap.value,tex);
assert.equal(first.uniforms.town_metalnessMap.value,tex);
assert.match(first.fragmentShader,/read_map\( vMapUv/);
assert.match(first.fragmentShader,/textureGrad\(town_map/);
const key=mat.customProgramCacheKey();
pages.bind(base,4);
assert.notEqual(mat.customProgramCacheKey(),key);
// r187 retains the most recently compiled uniform table when it goes
// back to an earlier cached program. Do not compile the town shader again.
const other=compile();
assert.doesNotMatch(other.fragmentShader,/town_map|read_map/);
assert(other.uniforms.town_map===first.uniforms.town_map,'inactive shader lost binding handle');
assert.equal(other.uniforms.town_map.value,null);
pages.bind(base,0);
assert(other.uniforms.town_map.value===tex,'cached town program lost its array');
assert(other.uniforms.town_metalnessMap.value===tex,'metalness array lost');
assert.equal(mat.customProgramCacheKey(),key);
assert.equal(compile().uniforms.town_map.value,tex);
// A refreshed image of the same shape reuses its program. Every prior
// variant must see the new texture rather than the disposed array.
map.needsUpdate=true;
pages.decoded(map);
assert.equal(mat.customProgramCacheKey(),key);
assert(first.uniforms.town_map.value!==tex,'stale array retained');
assert(first.uniforms.town_map.value===pages.bake(map));
assert(other.uniforms.town_roughnessMap.value===first.uniforms.town_map.value);
console.log(checked,'square page texels including seams, flipY, repeat, clamp, mirror, ORM reuse and re-entry');
