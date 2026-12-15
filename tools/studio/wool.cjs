#!/usr/bin/env node
// Reconstruct the dye plan and weave the two Vellara runners at print resolution.
// Surface relief and changing lighting belong to the separate pile shader.
'use strict';
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const [src,out]=process.argv.slice(2);
if(!src||!out)throw Error('Usage: node wool.cjs weave.png output-directory');
const size=2560, pixels=size*size, dimensions=size+'x'+size;
const original=readFileSync(src);
if(createHash('sha256').update(original).digest('hex')!=='061331c1e107902ec1e98956ec34b15bf1aae9d7c1851247ef997706b7bc2db0')
  throw Error('Wrong weave.png');
const magick=(input,...args)=>execFileSync('magick',['-limit','thread','1',...args],
  {input,maxBuffer:pixels*4});
const dye=magick(original,'png:-','-colorspace','sRGB','-alpha','off','-filter','Mitchell',
  '-resize',dimensions,'-depth','8','RGB:-');
if(dye.length!==3*pixels)throw Error('Bad dye field');

let seed=120513;
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
// Splat a small, tapered bundle of dyed fibres. Slight bends and overlap
// interrupt the twill. The width includes the pixel footprint.
const nap=new Float32Array(pixels);
function slub(x,y,angle,length,width,tone){
  const c=Math.cos(angle),s=Math.sin(angle),bend=random()-.5;
  const rx=Math.abs(length*c)+width,ry=Math.abs(length*s)+width;
  for(let j=Math.max(0,Math.ceil(y-ry));j<=Math.min(size-1,y+ry);j++){
    for(let i=Math.max(0,Math.ceil(x-rx));i<=Math.min(size-1,x+rx);i++){
      const u=((i-x)*c+(j-y)*s)/length,v=((j-y)*c-(i-x)*s)/width+bend*u*u;
      const f=1-u*u-v*v;
      if(f>0)nap[j*size+i]+=tone*f*f;
    }
  }
}
// Both rugs run lengthwise. In the original their strongest transverse
// bands are roughly 4 and 3.4 source pixels apart. Lay staggered rows
// against those bands, with two twisted strands per half-course.
for(const side of [0,1]){
  const x0=side*size/2,end=x0+size/2,step=side?3.5:4;
  for(let y=-step;y<size+step;y+=step*(.75+.5*random())){
    let lean=random()-.5;
    const beat=random()*6;
    for(let x=x0-4;x<end+4;x+=2.3+3.1*random()){
      lean=.75*lean+.25*(random()-.5);
      const a=lean+.12*(random()-.5);
      let b=y+1.1*Math.sin(.055*x+beat)+random()-.5;
      // Pick up the existing transverse bands from the dye plan. Dip a little
      // into the brighter tuft without dragging its colour across the edge.
      const i=3*(Math.round(b)*size+Math.round(x));
      if(b>3&&b<size-4&&x>x0+3&&x<end-3){
        const rise=dye[i+6*size+1]-dye[i-6*size+1];
        b+=.85*rise/(24+Math.abs(rise));
      }
      const twist=(side?-.23:.29)+a;
      const tone=2*random()-1;
      slub(x,b-.74,twist,2.2+random()*2,1.36,tone);
      slub(x+.5,b+.77,twist,1.9+random()*1.9,1.27,-tone*.85);
      if(random()<.36)slub(x,b,1.57+a,1.6+2*random(),1.3,random()*1.5-.75);
      if(random()<.14)slub(x,b+random()*3,a,3.8+random()*6,1.6,random()*1.8-.9);
    }
  }
}
// Remove the broad component of pigment drift. Keep the original wear
// and limit the amplitude in deep indigo and in the palest undyed tufts.
for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
  const k=y*size+x;
  const drift=nap[k]-.25*(nap[k-1]+nap[k+1]+nap[k-size]+nap[k+size]);
  const variation=.32*drift/Math.sqrt(1+1.05*drift*drift);
  for(let i=k*3;i<k*3+3;i++){
    const v=dye[i], pigment=(v+25)*(255-v)/200;
    dye[i]=Math.max(0,Math.min(255,Math.round(v+pigment*variation)));
  }
}
magick(dye,'-size',dimensions,'-depth','8','RGB:-','-strip','-define','webp:method=5',
  '-quality','90',join(out,'weave.webp'));
