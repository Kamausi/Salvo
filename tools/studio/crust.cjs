#!/usr/bin/env node
// Old Town bakery. Periodic sRGB colour, OpenGL tangent normal and roughness.
'use strict';
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {readFileSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const [source,out]=process.argv.slice(2);
const size=1024,overlap=128;
const {readTile,pixel,field,blur,smooth,decode}=require('./surface-tile.cjs')(size,overlap);
const sourceSHA256='8c40cfccd0279fcbe9494be2623de701efcf0d1fe391ea74651ba091453ef18f';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const settings={
  'crust.webp':{colorSpace:'sRGB',quality:95},
  'crust-nor.webp':{colorSpace:'data',quality:100,lossless:true,channels:['X','Y (OpenGL)','Z']},
  'crust-rough.webp':{colorSpace:'data',quality:94,channel:'G',greyscale:true}
};

function verify(name) {
  const rgb=decode(join(out,name));
  if(name==='crust-nor.webp')for(let i=0;i<rgb.length;i+=3){
    const x=rgb[i]/127.5-1,y=rgb[i+1]/127.5-1,z=rgb[i+2]/127.5-1;
    if(z<=0||Math.abs(x*x+y*y+z*z-1)>.015)throw Error('Invalid tangent normal');
  }
  if(name==='crust-rough.webp')for(let i=0;i<rgb.length;i+=3){
    if(rgb[i]!==rgb[i+1]||rgb[i+1]!==rgb[i+2]||rgb[i+1]<150)
      throw Error('Invalid crust roughness');
  }
  return rgb;
}
if(!source||!out)throw Error('Usage: node crust.cjs crust.png|--check output-directory');
if(source==='--check'){
  const recipe=JSON.parse(readFileSync(join(out,'crust.json'),'utf8'));
  if(recipe.sourceSHA256!==sourceSHA256||recipe.size!==size||recipe.overlap!==overlap)
    throw Error('Wrong crust recipe');
  for(const name of Object.keys(settings)){
    if(digest(readFileSync(join(out,name)))!==recipe.textures[name].sha256)
      throw Error('Crust checksum mismatch at '+name);
    verify(name);
  }
  console.log('Crust textures verified');
  process.exit(0);
}

const original=readFileSync(source);
if(digest(original)!==sourceSHA256)throw Error('Wrong original crust.png');
const colour=readTile(original);
const normal=Buffer.alloc(colour.length),rough=Buffer.alloc(colour.length);
const dough=field(),flour=field();
for(let i=0;i<dough.length;i++){
  const r=colour[3*i],g=colour[3*i+1],b=colour[3*i+2];
  const luma=.2126*r+.7152*g+.0722*b;
  // Pale, low-chroma flour catches light but sits only slightly proud.
  // Separate it before inferring relief so it cannot swell into a blister.
  flour[i]=smooth((luma-.55*(r-b)-80)/90);
  dough[i]=luma-44*flour[i];
}

// Undecimated band-pass pyramid. Keep the pores sharp, allow a softer
// blister crown, and reject broad changes in browning as a source of slope.
const skin=blur(dough,1),bubble=blur(blur(skin,2),4);
const base=blur(blur(bubble,8),16),dust=blur(flour,1);
const relief=field();
for(let i=0;i<relief.length;i++){
  const grain=dough[i]-skin[i],rim=skin[i]-bubble[i];
  const pore=smooth((-rim-8)/26)*smooth((103-dough[i])/42);
  relief[i]=.008*grain+.015*rim+.037*(bubble[i]-base[i])-.42*pore+.15*dust[i];
  // Matte flour and torn pores scatter more light than taut golden crust.
  const matte=.69+.13*flour[i]+.077*dust[i]+.109*pore+
    .076*smooth((134-bubble[i])/66)+.045*smooth(Math.abs(grain)/23);
  const v=Math.round(255*Math.min(.97,matte));
  rough[3*i]=rough[3*i+1]=rough[3*i+2]=v;
}
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=3*pixel(x,y);
  const dx=(relief[pixel(x-1,y)]-relief[pixel(x+1,y)])*.5;
  // Image rows descend while tangent +Y runs up the tile.
  const dy=(relief[pixel(x,y+1)]-relief[pixel(x,y-1)])*.5;
  const k=127.5/Math.sqrt(1+dx*dx+dy*dy);
  normal[i]=Math.round(127.5+dx*k);
  normal[i+1]=Math.round(127.5+dy*k);
  normal[i+2]=Math.round(127.5+k);
}

const textures={};
for(const [name,bytes] of Object.entries({'crust.webp':colour,'crust-nor.webp':normal,'crust-rough.webp':rough})){
  const file=join(out,name),s=settings[name];
  execFileSync('magick',['-size',size+'x'+size,'-depth','8','RGB:-','-strip','-define','webp:method=6',
    ...(s.lossless?['-define','webp:lossless=true']:[]),'-quality',String(s.quality),file],{input:bytes});
  const packed=verify(name);
  if(s.lossless&&!packed.equals(bytes))throw Error('Normal changed during packing');
  textures[name]={...s,sha256:digest(readFileSync(file))};
}
const recipe={
  origin:'Original image-generated bread crust for SALVO Old Town',
  source:'crust.png',sourceSHA256,sourceSize:1254,size,overlap,
  cook:'node tools/studio/crust.cjs crust.png OUTPUT',textures
};
writeFileSync(join(out,'crust.json'),JSON.stringify(recipe,null,2)+'\n');
