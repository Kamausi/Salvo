// Load the shipping bindings through Classic's actual DataTexture path.
// The Python packer tests exercise synthetic SH. This checks the uploaded
// bytes, masks and sampling footprints without Node canvas or a WebGL context.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.argv[2]||path.join(__dirname,'..');
const THREE=require(path.resolve(root,'tools/three-classic.cjs'));
const read=p=>fs.readFileSync(path.join(root,'src',p));
const lights=p=>read('assets/environment/lighting/'+p);
const manifest=JSON.parse(lights('manifest.json'));
const code=read('environment/indirect.js').toString()
  .replace('@@SALVO_INCLUDE:assets/environment/lighting/bindings.js@@',lights('bindings.js').toString())
  .replace(/@@SALVO_ASSET:([^@]+)@@/g,(_,name)=>read(name).toString('base64'));
assert(!code.includes('@@SALVO_'));
function boot(){
  const SHARED_TEX=new Set();
  const {field,bindings}=vm.runInNewContext(code+'\n({field:indirectField,bindings:CLASSIC_GI})',
    {THREE,SHARED_TEX,atob,Uint8Array});
  const {uIndirectLight,uIndirectY,uIndirectExtent}=field.uniforms;
  const tex=uIndirectLight.value;
  assert(SHARED_TEX.size===1&&SHARED_TEX.has(tex));
  assert(tex.isDataTexture&&!tex.flipY&&!tex.generateMipmaps);
  assert.equal(tex.colorSpace,THREE.NoColorSpace);
  assert.equal(tex.minFilter,THREE.LinearFilter);
  assert.equal(tex.magFilter,THREE.LinearFilter);
  assert.equal(tex.type,THREE.UnsignedByteType);
  assert.equal(tex.format,THREE.RGBAFormat);
  assert.equal(tex.image.width,128);
  assert.equal(tex.image.height,208);
  const bytes=Buffer.from(tex.image.data.buffer,tex.image.data.byteOffset,tex.image.data.byteLength);
  return {field,bindings,tex,bytes,levels:uIndirectY.value,extent:uIndirectExtent.value};
}

const {field,tex,bytes,levels,extent}=boot();
const digest=data=>createHash('sha256').update(data).digest('hex');
const base=128*192*4,meta=manifest.vellara.towers;
field.load(0,30,0);
assert.equal(field.id,0);
assert.equal(bytes.length,128*208*4);
assert.equal(digest(bytes.subarray(0,base)),manifest.vellara.sha256);
assert.equal(digest(bytes.subarray(base)),meta.sha256);
assert.deepEqual(levels.toArray(),[.5,1/1.7,2]);
assert.deepEqual(extent.toArray(),[1/60,.77]);

// Project every physical probe centre onto the two planes used by
// galleryIndirect and readDirection. A and B are the adjacent Y slices,
// X and Z use hardware bilinear filtering clamped to each tile's centres.
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const seen=new Set(),active=[0,0];
const pixel=(x,y)=>Array.from(bytes.subarray(4*(128*y+x),4*(128*y+x+1)));
for(const [side,origin] of meta.origins.entries()){
  for(let z=0;z<8;z++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const [px,py,pz]=origin.map((v,i)=>v+meta.step[i]*[x,y,z][i]);
    const west=pz>0;
    const band=(py-6.62)/.35;
    const col=px/.45+4+8*Math.round(band)+(west?0:64);
    const row=192+(pz-(west?20:-20))/.45+4;
    const i=x+8*y+64*side,j=192+z;
    near(band,y);near(col,i+.5);near(row,j+.5);
    const rgb=pixel(i,j),moment=pixel(i,j+8);
    assert.equal(moment[3],255);
    assert(rgb[3]===0||rgb[3]===255);
    if(!rgb[3]){
      assert.deepEqual(rgb,[0,0,0,0]);
      assert.deepEqual(moment,[128,128,128,255]);
    }else active[side]++;
    seen.add(j*128+i);
  }
}
assert.equal(seen.size,1024);
for(const count of active)assert(count>256&&count<512,'expected occupied and buried probes');

// Neither changing weather nor switching districts should reallocate
// the texture. Only a map change with a light field needs an upload.
const version=tex.version;
field.load(0,30,1);
assert.equal(tex.version,version);
assert.deepEqual(extent.toArray(),[1/60,.53]);
field.load(1,36,0);
assert.equal(tex.version,version+1);
assert.equal(digest(bytes.subarray(0,base)),manifest.ferro.sha256);
assert.deepEqual(levels.toArray(),[.5,1/2.5,0]);
field.load(99,30,0);
assert.equal(field.id,-1);
assert.equal(extent.y,0);
field.load(0,30,0);
assert.equal(tex.version,version+2);
assert.equal(digest(bytes.subarray(base)),meta.sha256);
assert.equal(field.uniforms.uIndirectLight.value,tex);

// Zero-bounce controls may be completely black in an occupied room.
// A missing field must select district-only Vellara, never read Ferro.
const control=boot(),dark=Buffer.alloc(8192);
dark[3]=255;
control.bindings.towers=dark.toString('base64');
control.field.load(0,30,0);
assert.equal(control.bytes[base+3],255);
assert.equal(control.bytes[base+7],0);
const legacy=boot();
delete legacy.bindings.towers;
legacy.field.load(0,30,0);
assert.equal(legacy.levels.z,1);
const malformed=boot();
malformed.field.load(1,36,0);
malformed.bindings.towers=Buffer.alloc(8191).toString('base64');
assert.throws(()=>malformed.field.load(0,30,0),/bell tower probe atlas/);
assert.equal(malformed.field.id,1);
assert.deepEqual(malformed.extent.toArray(),[1/72,.77]);
malformed.field.load(1,36,0);
assert.equal(digest(malformed.bytes.subarray(0,base)),manifest.ferro.sha256);
assert.equal(malformed.levels.z,0);
console.log('Tower probe upload and masks passed. Occupied west/east',active);
