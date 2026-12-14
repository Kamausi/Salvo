// Verify the production texture export with Node only, including the UV origin.
'use strict';
const assert = require('node:assert/strict');
const {inflateSync, crc32} = require('node:zlib');
const {packORM, cotto, cottoField} = require('./material.cjs');

function decode(png, w, h, color = false) {
  assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a');
  let pixels;
  const types = [];
  for (let i = 8; i < png.length;) {
    const next = i + png.readUInt32BE(i) + 12;
    assert.equal(png.readUInt32BE(next-4), crc32(png.subarray(i+4,next-4)));
    const type = png.toString('ascii', i+4, i+8);
    types.push(type);
    const data = png.subarray(i+8, next-4);
    if (type === 'IHDR') {
      assert.deepEqual([data.readUInt32BE(),data.readUInt32BE(4),data[8],data[9]], [w,h,8,2]);
    }
    if (type === 'IDAT') pixels = inflateSync(data);
    i = next;
  }
  assert.deepEqual(types, color ? ['IHDR','sRGB','IDAT','IEND'] : ['IHDR','IDAT','IEND']);
  assert.equal(pixels.length, (w * 3 + 1)*h);
  for (let y = 0; y < h; ++y) assert.equal(pixels[y*(w*3+1)], 0);
  return pixels;
}

const layer = (...bytes) => ({width:2, height:1, data:Buffer.from(bytes)});
const roughness = layer(3,194);
assert.deepEqual(decode(packORM({roughness}),2,1),Buffer.of(0,255,3,0,255,194,0));
assert.deepEqual(decode(packORM({roughness, occlusion:layer(8,93), metalness:layer(211,0)}),2,1),
  Buffer.of(0,8,3,211,93,194,0));
assert.throws(() => packORM({}), /roughness/);
assert.throws(() => packORM({roughness, occlusion:layer(4)}), /dimensions/);
assert.throws(() => packORM({roughness, metalness:{...layer(0,0),width:1,height:2}}), /dimensions/);

const files = cotto();
const scene = JSON.parse(files['Cotto.gltf']), buf = files['plane.bin'];
const {n, base, normals, finish} = cottoField();
const rgb = decode(files['base.png'], n,n,true);
const normal = decode(files['normal.png'], n,n);
const orm = decode(files['orm.png'], n,n);
assert.equal(scene.buffers[0].byteLength, buf.length);
const mat = scene.materials[0];
assert.equal(scene.images[mat.pbrMetallicRoughness.metallicRoughnessTexture.index].uri,'orm.png');
assert.equal(mat.occlusionTexture.index,mat.pbrMetallicRoughness.metallicRoughnessTexture.index);
const attrs = scene.meshes[0].primitives[0].attributes;
function component(key, i) {
  const view = scene.bufferViews[scene.accessors[attrs[key]].bufferView];
  return buf.readFloatLE(view.byteOffset + i*4);
}
for (let i = 0; i < 4; ++i) {
  assert.equal(component('TANGENT',4*i+3),-1);
  for (let j = 0; j < 2; ++j)
    assert.equal(component('POSITION',3*i+2*j), Math.fround(component('TEXCOORD_0',2*i+j)*2.24));
}
for (let y = 0; y < n; ++y) for (let x = 0; x < n; ++x) {
  const src = 4*((n-y-1)*n+x), dest = y*(n*3+1)+1+3*x;
  if (orm[dest] !== 255 || orm[dest+1] !== finish[src+1] || orm[dest+2] !== 0)
    assert.fail('Incorrect ORM at '+[x,y]);
  for (let c = 0; c < 3; c++)
    if (rgb[dest+c] !== base[src+c] || normal[dest+c] !== normals[src+c])
      assert.fail('Incorrect albedo or tangent normal at '+[x,y]);
}
console.log('Old Town material verified against', n*n, 'native texels');
