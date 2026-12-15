#!/usr/bin/env node
// Old Town shutters. Minimise squared colour error along the two tile seams,
// then derive surface detail from the continuous tile, including its borders.
'use strict';
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {readFileSync,writeFileSync} = require('node:fs');
const {join} = require('node:path');
const [source,out] = process.argv.slice(2);
const size=1024, overlap=128, span=size+overlap, options=['-define','webp:method=6'];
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

const image=execFileSync('magick',['png:-','-colorspace','sRGB','-alpha','off',
  '-filter','Lanczos','-resize',span+'x'+span,'-depth','8','RGB:-'],
  {input:original,maxBuffer:span*span*4});
if (image.length!==span*span*3) throw Error('Expected a square shutter painting');
function smooth(t) {
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

// The last 128 columns overlap the first 128. Walk the cheapest connected
// route through the overlap, crossing as few paint chips as possible. Feather
// only three pixels on either side. Repeat across rows after joining columns.
function seam(step,lines) {
  const across=step===1?span:1;
  const back=new Uint8Array(lines*overlap);
  let prev=new Float64Array(overlap), next=new Float64Array(overlap);
  for(let i=0;i<lines;i++) {
    next.fill(Infinity);
    for(let j=4;j<overlap-4;j++) {
      const p=3*(i*across+j*step), q=p+3*size*step;
      let at=j;
      if(prev[j-1]<prev[at]) at=j-1;
      if(prev[j+1]<prev[at]) at=j+1;
      back[i*overlap+j]=at;
      let cost=prev[at]+0.05*(j-overlap/2)**2;
      for(let k=0;k<3;k++) cost+=(image[p+k]-image[q+k])**2;
      next[j]=cost;
    }
    [prev,next]=[next,prev];
  }
  let cut=prev.indexOf(Math.min(...prev));
  for(let i=lines-1;i>=0;i--) {
    for(let j=0;j<cut+3;j++) {
      const p=3*(i*across+j*step), q=p+3*size*step;
      const w=smooth((cut+3-j)/6);
      for(let k=0;k<3;k++) image[p+k]=Math.round(image[p+k]*(1-w)+image[q+k]*w);
    }
    cut=back[i*overlap+cut];
  }
}
seam(1,span);
seam(span,size);

function pixel(x,y){return (y&(size-1))*size+(x&(size-1))}
const field=()=>new Float32Array(size*size);
function blur(src,d) {
  const tmp=field(), dst=field();
  for(let y=0;y<size;y++) for(let x=0;x<size;x++)
    tmp[pixel(x,y)]=(src[pixel(x-d,y)]+2*src[pixel(x,y)]+src[pixel(x+d,y)])*.25;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++)
    dst[pixel(x,y)]=(tmp[pixel(x,y-d)]+2*tmp[pixel(x,y)]+tmp[pixel(x,y+d)])*.25;
  return dst;
}

const colour=Buffer.alloc(size*size*3), profile=Buffer.alloc(colour.length);
const luma=field(), wood=field();
for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
  const p=3*(y*span+x), i=pixel(x,y);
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

// Check the decoded images. The repeat boundary should behave like a
// neighbouring pair of texels, and the data map must retain independent RGB.
function verify(file,isProfile) {
  const dimensions=execFileSync('magick',['identify','-format','%wx%h',file],{encoding:'utf8'});
  if (dimensions!==size+'x'+size) throw Error('Unexpected shutter dimensions');
  const rgb=execFileSync('magick',[file,'-depth','8','RGB:-'],{maxBuffer:size*size*4});
  if (rgb.length!==size*size*3) throw Error('Unexpected channel count');
  const across=[0,0], total=[0,0];
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=3*(y*size+x);
    if(isProfile) {
      const normal2=(rgb[i]-128)**2+(rgb[i+1]-128)**2;
      if(normal2>127**2 || rgb[i+2]<164 || rgb[i+2]>242) throw Error('Invalid shutter profile');
    }
    for(let k=0;k<3;k++) {
      const dx=Math.abs(rgb[i+k]-rgb[3*pixel(x-1,y)+k]);
      const dy=Math.abs(rgb[i+k]-rgb[3*pixel(x,y-1)+k]);
      if(x===0) across[0]+=dx;
      if(y===0) across[1]+=dy;
      total[0]+=dx;
      total[1]+=dy;
    }
  }
  if(across.some((sum,k)=>total[k]===0 || sum*size>total[k]*1.5))
    throw Error('Shutter tile boundary has too much contrast');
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
