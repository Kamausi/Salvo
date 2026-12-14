// Export the game's actual cotto field and pack scalar maps for glTF.
// PNG rows are explicit. No colour transformations on numerical data.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {parseArgs} = require('node:util');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {crc32, deflateSync} = require('node:zlib');
const vm = require('node:vm');

const signature = Buffer.from('89504e470d0a1a0a', 'hex');
const json = obj => JSON.stringify(obj, null, 2) + '\n';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function chunk(kind, bytes) {
  const result = Buffer.alloc(12 + bytes.length);
  result.writeUInt32BE(bytes.length);
  result.write(kind, 4, 'ascii');
  bytes.copy(result, 8);
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4);
  return result;
}

function png(width, height, rgb, srgb = false) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8);
  const stride = width * 3;
  if (rgb.length !== stride * height) throw Error('Unexpected RGB buffer length');
  // Filter 0 at each row start. Keep scalar values byte-exact.
  const rows = Buffer.alloc(rgb.length + height);
  for (let y = 0; y < height; y++) {
    rgb.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([signature, chunk('IHDR', header),
    ...(srgb ? [chunk('sRGB', Buffer.of(0))] : []),
    chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

function packORM({occlusion, roughness, metalness}) {
  if (!roughness) throw Error('Supply a roughness map');
  const {width, height} = roughness;
  for (const layer of [roughness, occlusion, metalness]) {
    if (layer && (layer.width !== width || layer.height !== height ||
        layer.data.length !== width * height)) throw Error('Mask dimensions differ');
  }
  const bytes = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    bytes[i*3] = occlusion ? occlusion.data[i] : 255;
    bytes[i*3+1] = roughness.data[i];
    bytes[i*3+2] = metalness ? metalness.data[i] : 0;
  }
  return png(width, height, bytes);
}

function readMask(file) {
  const data = fs.readFileSync(file);
  if (!data.subarray(0, 8).equals(signature) || data[24] !== 8 ||
      ![0, 2].includes(data[25])) throw Error('Expected 8-bit grey or RGB PNG: ' + file);
  const width = data.readUInt32BE(16), height = data.readUInt32BE(20);
  const size = width * height;
  if (!size || size > 8192 * 8192) throw Error('Invalid or oversized mask: ' + file);
  // Feed bytes through stdin so image names never become ImageMagick options.
  const rgb = execFileSync('magick', ['png:-', '-strip', '-depth', '8', 'rgb:-'],
    {input: data, maxBuffer: 3 * size + 65536});
  if (rgb.length !== size * 3) throw Error('Unexpected decoded length for ' + file);
  const values = Buffer.alloc(size);
  for (let i = 0; i < size; i++) {
    const r = rgb[i*3];
    if (rgb[i*3+1] !== r || rgb[i*3+2] !== r) throw Error('Expected one scalar per pixel: ' + file);
    values[i] = r;
  }
  return {width, height, data: values, sha256: hash(data)};
}

function cottoField() {
  const src = file => fs.readFileSync(path.join(__dirname, '../../src', file), 'utf8');
  const game = src('game.js');
  const random = game.substring(game.indexOf('function rng32('), game.indexOf('let RND = rng32('));
  return vm.runInNewContext(['const Math = globalThis.Math;', random,
    src('environment/vellara-glaze.js'), 'vellaraGlazeField()'].join('\n'));
}

function swatch(size) {
  // XZ floor. U follows +X and V follows +Z, giving the tangent negative handedness.
  const attributes = [
    ['POSITION', 3, [0,0,0, 0,0,size, size,0,size, size,0,0]],
    ['NORMAL', 3, Array(4).fill([0,1,0]).flat()],
    ['TANGENT', 4, Array(4).fill([1,0,0,-1]).flat()],
    ['TEXCOORD_0', 2, [0,0, 0,1, 1,1, 1,0]]
  ];
  const buffers = [], bufferViews = [], accessors = [];
  let offset = 0;
  function add(bytes, target, accessor) {
    accessors.push({bufferView: bufferViews.length, ...accessor});
    bufferViews.push({buffer:0, byteOffset:offset, byteLength:bytes.length, target});
    offset += bytes.length;
    buffers.push(bytes);
  }
  for (const [name, dim, values] of attributes) {
    const bytes = Buffer.alloc(values.length * 4);
    values.forEach((v,i) => bytes.writeFloatLE(v, i*4));
    const bounds = name === 'POSITION' ? {min:[0,0,0],max:[size,0,size]} : {};
    add(bytes, 34962, {componentType:5126, count:4, type:'VEC'+dim, ...bounds});
  }
  add(Buffer.of(0,1,2,0,2,3), 34963, {componentType:5121, count:6, type:'SCALAR'});
  const gltf = {
    asset:{version:'2.0',generator:'SALVO Studio'}, scene:0,
    scenes:[{nodes:[0]}], nodes:[{name:'Old Town cotto',mesh:0}],
    meshes:[{primitives:[{attributes:Object.fromEntries(attributes.map(([name], i) => [name, i])),
      indices:4,material:0}]}],
    materials:[{name:'Vellara cotto', pbrMetallicRoughness:{
      baseColorTexture:{index:0}, metallicRoughnessTexture:{index:2}},
      normalTexture:{index:1}, occlusionTexture:{index:2}}],
    images:['base.png','normal.png','orm.png'].map(uri => ({uri})),
    textures:[0,1,2].map(source => ({source})),
    buffers:[{uri:'plane.bin',byteLength:offset}], bufferViews, accessors
  };
  return {'Cotto.gltf':json(gltf), 'plane.bin':Buffer.concat(buffers)};
}

function cotto() {
  const {base, normals, finish, n} = cottoField();
  const albedo = Buffer.alloc(3*n*n), tangent = Buffer.alloc(3*n*n), rough = Buffer.alloc(n*n);
  // CanvasTexture flips vertically when uploading. glTF loads the first row at v=0.
  for (let i = 0; i < n*n; i++) {
    const p = ((n - 1 - Math.floor(i/n))*n + i%n)*4;
    for (let c = 0; c < 3; c++) {
      albedo[3*i+c] = base[p+c];
      tangent[3*i+c] = normals[p+c];
    }
    rough[i] = finish[p+1];
  }
  const orm = packORM({roughness:{width:n, height:n, data:rough}});
  return {...swatch(2.24), 'base.png':png(n,n,albedo,true),
    'normal.png':png(n,n,tangent), 'orm.png':orm};
}

function main() {
  const channels = ['occlusion','roughness','metalness'];
  const {values, positionals} = parseArgs({allowPositionals:true,
    options:Object.fromEntries(channels.map(c => [c,{type:'string'}]))});
  const [mode, out] = positionals;
  if (positionals.length !== 2 || !['cotto','pack'].includes(mode) ||
      (mode === 'cotto' && Object.keys(values).length)) {
    throw Error('Usage: material.cjs cotto OUT | pack OUT --roughness PNG [--occlusion PNG] [--metalness PNG]');
  }
  const masks = Object.fromEntries(Object.entries(values).map(([k,file]) => [k,readMask(file)]));
  const files = mode === 'cotto' ? cotto() : {'orm.png':packORM(masks)};
  const manifest = {mode, orm:channels, encoding:{'orm.png':'linear RGB8'},
    width:files['orm.png'].readUInt32BE(16), height:files['orm.png'].readUInt32BE(20),
    inputs:Object.fromEntries(channels.map(k => [k,masks[k]?.sha256 ??
      (k === 'roughness' ? 'vellaraGlazeField.finish.g' : k === 'occlusion' ? 255 : 0)])),
    sha256:Object.fromEntries(Object.entries(files).map(([key,bytes]) => [key,hash(bytes)]))};
  if (mode === 'cotto') {
    manifest.encoding['base.png'] = 'sRGB';
    manifest.encoding['normal.png'] = 'linear tangent +Y';
    manifest.repeatMetres = 2.24;
  }
  fs.mkdirSync(out);
  for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(out,name), data);
  fs.writeFileSync(path.join(out,'material.json'), json(manifest));
  console.log('Wrote ' + Object.keys(files).join(', ') + ' to ' + out);
}

module.exports = {packORM, cotto, cottoField, readMask};
if (require.main === module) main();
