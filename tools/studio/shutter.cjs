#!/usr/bin/env node
// Old Town shutters. Minimise squared colour error along the two tile seams,
// then derive surface detail from the continuous tile, including its borders.
'use strict';
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {readFileSync,writeFileSync} = require('node:fs');
const {join} = require('node:path');
const [source,out] = process.argv.slice(2);
const size=1024, overlap=128, options=['-define','webp:method=6'];
const {readTile,pixel,field,blur,smooth,decode}=require('./surface-tile.cjs')(size,overlap);
const sourceSHA256='8fc2deb657db76400cf056bb84c20f8334c1c27a990da2c37485f285cb553ff7';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
if (!source || !out) throw Error('Usage: node shutter.cjs shutter.png|--check output-directory');
if (source==='--check') {
  const recipe=JSON.parse(readFileSync(join(out,'shutter.json'),'utf8'));
  if (recipe.sourceSHA256!==sourceSHA256) throw Error('Wrong shutter recipe');
  for(const name of ['shutter.webp','shutter-profile.webp']) {
    const file=join(out,name);
    if (digest(readFileSync(file))!==recipe.textures[name].sha256)
      throw Error('Shutter checksum mismatch at '+name);
    verify(file,name==='shutter-profile.webp');
  }
  console.log('Shutter textures verified');
  process.exit(0);
}
const original = readFileSync(source);
if (digest(original)!==sourceSHA256) throw Error('Wrong original shutter.png');

const image=readTile(original);
const colour=Buffer.alloc(size*size*3), profile=Buffer.alloc(colour.length);
const luma=field(), wood=field();
for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
  const i=pixel(x,y), p=3*i;
  const r=image[p], g=image[p+1], b=image[p+2];
  // Warm, ochre fibres exposed beneath the cool olive finish.
  wood[i]=smooth((r-g-9)/16)*smooth((g-b-13)/13);
  luma[i]=.2126*r+.7152*g+.0722*b;
  const coat=1-wood[i];
  colour[3*i]=Math.max(0,Math.round(r-8*coat));
  colour[3*i+1]=g;
  colour[3*i+2]=Math.max(0,Math.round(b-3*coat));
}

const grain=blur(luma,1), base=blur(blur(blur(grain,2),4),8);
const worn=blur(wood,1), relief=field();
for(let i=0;i<relief.length;i++)
  relief[i]=.039*(luma[i]-base[i])-1.52*(.45*wood[i]+.55*worn[i]);

for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
  const i=pixel(x,y);
  const dx=(relief[pixel(x-1,y)]-relief[pixel(x+1,y)])*.5;
  // Pixel rows run down. The positive OpenGL tangent Y axis runs up.
  const dy=(relief[pixel(x,y+1)]-relief[pixel(x,y-1)])*.5;
  const scale=127/Math.sqrt(1+dx*dx+dy*dy);
  profile[3*i]=128+Math.round(dx*scale);
  profile[3*i+1]=128+Math.round(dy*scale);
  const rough=.78+.075*Math.tanh((base[i]-151)*.17)
    +.075*Math.tanh((luma[i]-grain[i])*.15)+.14*worn[i];
  profile[3*i+2]=Math.max(164,Math.min(242,Math.round(255*rough)));
}

function verify(file,isProfile) {
  const rgb=decode(file);
  if(isProfile)for(let i=0;i<rgb.length;i+=3) {
    const normal2=(rgb[i]-128)**2+(rgb[i+1]-128)**2;
    if(normal2>127**2 || rgb[i+2]<164 || rgb[i+2]>242) throw Error('Invalid shutter profile');
  }
  return rgb;
}
function save(name,bytes,encoding,settings) {
  const file=join(out,name);
  execFileSync('magick',['-size',size+'x'+size,'-depth','8','RGB:-','-strip',
    ...options,...encoding,file],{input:bytes});
  const decoded=verify(file,settings.colorSpace==='data');
  if(settings.lossless && !decoded.equals(bytes)) throw Error('Shutter data changed during packing');
  return {...settings,sha256:digest(readFileSync(file))};
}
const textures={
  'shutter.webp':save('shutter.webp',colour,['-quality','96'],{colorSpace:'sRGB',quality:96}),
  // Lossless storage keeps roughness independent of both normal components.
  'shutter-profile.webp':save('shutter-profile.webp',profile,
    ['-define','webp:lossless=true','-quality','100'],{
      colorSpace:'data',lossless:true,channels:['normal X','normal Y (OpenGL)','roughness'],
      normalZero:128,normalScale:127,roughnessBytes:[164,242]
    })
};
const recipe={
  origin:'Original image-generated shutter surface for SALVO',
  source:'shutter.png',sourceSHA256,sourceSize:1254,size,overlap,
  cook:'node tools/studio/shutter.cjs shutter.png OUTPUT',textures
};
writeFileSync(join(out,'shutter.json'),JSON.stringify(recipe,null,2)+'\n');
