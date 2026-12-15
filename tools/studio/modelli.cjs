#!/usr/bin/env node
// Two fashion plates above two paper blanks. The garment templates run
// across the page in the bottom strip, with their long axes along +U.
'use strict';
const {readFileSync,writeFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const sha=data=>createHash('sha256').update(data).digest('hex');
const [source,out]=process.argv.slice(2);
if(!source||!out)throw Error('Usage: node modelli.cjs modelli.png output-directory');
const input=readFileSync(source),sourceSHA256=sha(input);
if(sourceSHA256!=='bafc7b83b3b1b732f69992a2e21c4d7868fce818ff08669bcee7d5d5949db947')
  throw Error('Wrong modelli.png');
const size=1536, ppcm=12;
const magick=(input,...args)=>execFileSync('magick',['-limit','thread','1',...args],{input,maxBuffer:size*size*4});
const rgb=magick(input,'png:-','-colorspace','sRGB','-alpha','off','-depth','8','rgb:-');
if(rgb.length!==size*1024*3)throw Error('Wrong plate dimensions');
const pixel=Buffer.alloc(size*size*3);
rgb.copy(pixel);
let seed=1936;
function noise(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
const clamp=x=>Math.min(255,Math.max(0,Math.round(x)));
function fold(x,period){
  const t=x-period*Math.round(x/period);
  return -22*Math.exp(-Math.abs(t)/1.25)+9*Math.exp(-Math.abs(t-2)/2.1);
}
// The pressed ridges coincide with the folds in the mesh. Keep the
// broader curl and illumination out of the paper colour.
for(let k=0;k<2;k++){
  const start=768*k;
  for(let y=0;y<512;y++){
    let drift=0;
    for(let x=0;x<768;x++){
      const i=((1024+y)*size+start+x)*3;
      const h=x-18,u=y-256;
      drift=.85*drift+3*(noise()-.5);
      const grain=drift+17*(noise()-.5)+3*Math.sin(.05*x+.015*y)+4*Math.cos(.019*y-.003*x);
      const crease=fold(h+1.8*Math.cos(u*.02),180)+fold(u+1.1*Math.sin(h*.023),108);
      const tone=grain+crease*.78+3*Math.sin(y*1.56)-42*(noise()>.996);
      pixel[i]=clamp(218+tone);
      pixel[i+1]=clamp(181+tone+k*6);
      pixel[i+2]=clamp(129+tone+k*9);
    }
  }
  // Draft in centimetres from the middle of the pattern's upper edge.
  function mark(x,y,r,weight){
    const cx=256+ppcm*x,cy=18+ppcm*y;
    for(let v=Math.floor(cy-r);v<=cy+r+1;v++)for(let u=Math.floor(cx-r);u<=cx+r+1;u++){
      const a=Math.min(1,Math.max(0,r+.45-Math.hypot(cx-u,cy-v)))*weight;
      if(!a)continue;
      if(u<0||u>=512||v<0||v>=768)throw Error('Ink outside tissue');
      const i=((u+1024)*size+start+v)*3;
      for(let c=0;c<3;c++)pixel[i+c]=clamp(pixel[i+c]*(1-a)+a*[62,51,43][c]);
    }
  }
  function line(x,y,u,v,dash=0){
    const n=Math.ceil(ppcm*Math.hypot(u-x,v-y));
    for(let i=0;i<=n;i++){
      if(dash&&i%dash>=dash*.56)continue;
      const t=i/n;
      mark(x+t*(u-x),y+t*(v-y),.64+noise()*.25,.44+noise()*.18);
    }
  }
  const path=(...points)=>points.forEach(([x,y],i)=>{if(i)line(...points[i-1],x,y);});
  const a=k?1:-9,lo=k?9:14,hi=51;
  line(a,lo,a,hi);
  for(const s of [-1,1]){
    line(a,lo,a+.6*s,lo+1.6);
    line(a,hi,a+.6*s,hi-1.6);
  }
  for(const y of [16,30,45]){
    line(a-.85,y,a+.85,y);
    for(const x of [5.3,5.95])mark(x,y,2.3,.66);
  }
  if(k){
    line(-8.8,54,9.4,54,10);
    line(-10.2,57.6,10,57.6);
    path([-10.3,43],[-6.7,40.8],[-10.8,40.4]);
  }else{
    line(-13.3,12,-13.3,54.9,11);
    line(-14.8,43,10,43,12);
    path([-4.8,54.8],[-2,25],[-1.1,54.8]);
    path([13.8,26.7],[3,25.6],[14.2,30.3]);
    line(-14.8,55.3,13.3,55.3);
  }
}
const webp=magick(pixel,'-size','1536x1536','-depth','8','rgb:-','-strip','-quality','94','webp:-');
const spec={source:'modelli.png',sourceSHA256,sourceWidth:1536,sourceHeight:1024,
  art:'Original SALVO dressmaking studies generated with OpenAI image generation. Tissue patterns drawn procedurally.',
  file:'modelli.webp',size,quality:94,colorSpace:'sRGB',sha256:sha(webp),
  plateSize:[768,1024],blankSize:[768,512],pixelsPerCentimetre:ppcm};
writeFileSync(join(out,spec.file),webp);
writeFileSync(join(out,'modelli.json'),JSON.stringify(spec,null,2)+'\n');
