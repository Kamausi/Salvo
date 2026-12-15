#!/usr/bin/env node
// Draw each runner in dye coordinates, then knot the yarn over the design.
// The independently tiled normal map in vellara-surfaces.js supplies the pile.
'use strict';
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const [out]=process.argv.slice(2);
if(!out)throw Error('Usage: node wool.cjs output-directory');
const size=2560,pixels=size*size,dimensions=size+'x'+size;
const dye=Buffer.alloc(3*pixels);
const {abs,min,max,floor,round,sin}=Math;
const clamp=x=>min(1,max(0,x));
const repeat=(x,period)=>x-period*round(x/period);
const ink=[35,27,26],blue=[32,36,49],red=[132,44,34],rose=[178,86,55],gold=[186,126,64],
  flax=[195,160,119],cream=[221,188,143],sage=[77,84,75],lake=[40,59,59],bark=[91,51,36];

// A flower with eight lobes, lobed husks and a contrasting seed. Fold each
// quadrant onto one petal so the side stitches meet their neighbours.
function flower(x,y,r,petal,heart,ground){
  const u=max(x,y),v=min(x,y);
  if(u>r)return ground;
  const a=max(u,(u+v)*.7071)/r,b=min(v,(u-v)*.7071)/r;
  if(a<.31)return a<.055?cream:a<.11?ink:a<.235?heart:ink;
  const edge=abs(a-.58)*.47+b;
  if(edge>.203)return ground;
  if(edge>.142||b<.032&&a<.62)return ink;
  return a>.81?flax:b<.018?rose:petal;
}

// Alternating stars in a fret of stepped ivory stems. The edge is a
// separate pair of narrow, chevron-shaped guard stripes around the field.
function border(u,edge,green){
  const w=abs(edge-89);
  if(w>53){
    const line=abs(w-69);
    if(line>12)return green?bark:blue;
    if(line>9)return flax;
    const chevron=abs(abs(repeat(u,32))*.79-6-(w-69));
    return chevron<3?gold:green?lake:red;
  }
  if(w>48)return ink;
  if(w>43)return rose;
  const x=abs(repeat(u,144)),y=edge-89;
  const bg=green?flax:gold;
  const f=flower(x,w,37,green?bark:red,cream,null);
  if(f)return f;
  const stem=abs((72-x)*.68-21-y);
  if(stem<5)return blue;
  if(abs(x-43)+abs(y+21)<15)return bark;
  return flower(72-x,abs(y-15),24,green?sage:blue,red,bg);
}

// A chain of hooked medallions with an almond-shaped pendant at each pole.
// Stitch the outer steps and the fine inner sawteeth at different pitches.
function madder(x,y){
  const a=abs(x),b=abs(repeat(y,640)),mid=abs(y)<320;
  const bg=mid?flax:blue,fg=mid?red:gold;
  const u=max(a,b),v=min(a,b);
  const step=max(u+32*floor((v+16)/32),v+32*floor((u+16)/32));
  // Finish the last link with a pendant. Fold dark spandrels over the
  // two corners so the diamond chain finishes inside the guard stripe.
  const hem=abs(y)+a-1448;
  if(hem>0){
    if(hem<15)return hem<6?blue:hem<11?gold:ink;
    return flower(abs(434-a),abs(1073-abs(y)),31,rose,flax,blue);
  }
  if(abs(y)>960&&a<120){
    const p=abs(y)-960;
    const f=flower(a,abs(p-80),63,gold,cream,null);
    if(f)return f;
    const rim=a+abs(p-80);
    if(rim<86)return rim<77?blue:rim<81?flax:ink;
    return flower(abs(a-100),abs(p-50),26,rose,cream,red);
  }
  if(abs(y)<=960&&step<318){
    if(step>283){
      const d=step-300;
      if(abs(d)<4)return cream;
      if(abs(d)<9)return ink;
      return abs(d)<13?rose:blue;
    }
    const edge=u+v+abs(repeat(v-u,22))*.85;
    if(edge<134){
      if(edge>104)return edge>129||edge<109?ink:edge>119?fg:cream;
      return flower(a,b,83,cream,gold,red);
    }
    if(v<23){
      const f=abs(u-212)*.36+v;
      if(f<23)return f<6?cream:f<15?red:ink;
      if(v<6)return v<3?rose:ink;
    }
    const bloom=flower(abs(a-94),abs(b-94),48,mid?blue:rose,cream,null);
    if(bloom)return bloom;
    const sprig=abs(u-162)+abs(v-58);
    if(sprig<23)return sprig<6?ink:sprig<13?bg:sprig<20?fg:ink;
    if(abs(u+v-251)<4&&v>30)return fg;
    return bg;
  }
  // Flower heads alternate with little stepped leaves between medallions.
  if(a<32&&b>291)return flower(a,320-b,26,rose,cream,blue);
  const u1=abs(a-313),v1=320-b;
  const bud=flower(u1,v1,108,abs(y)<640?gold:flax,red,null);
  if(bud)return bud;
  const stem=abs(u1+v1-141)+abs(repeat(u1-v1,38))*.4;
  if(stem<10)return stem<5?gold:blue;
  const cx=58+114*round((a-58)/114),cy=145*round(b/145);
  if(cx+cy>370&&abs(cx-313)+320-cy>180){
    const sprays=flower(abs(a-cx),abs(b-cy),35,gold,sage,null);
    if(sprays)return sprays;
  }
  const budlet=abs(repeat(a,57))+abs(repeat(b,72));
  if(budlet<14)return budlet<4?gold:budlet<9?blue:rose;
  return red;
}

// The sage field has pinwheels with pointed rays and two rings of florets.
// Neighbouring centres exchange their light and dark wool.
function stars(x,y){
  y+=139;
  const col=round(x/302),row=round(y/278),odd=(row+col)&1;
  const a=abs(x-col*302),b=abs(y-row*278),u=max(a,b),v=min(a,b);
  const d=max(u,(u+v)*.7071)+2.35*min(v,(u-v)*.7071);
  const bg=odd?bark:flax,fg=odd?cream:bark;
  if(d<123){
    if(d>93)return d>114?lake:d>108?flax:d>98?bg:gold;
    if(d>78)return lake;
    return flower(a,b,69,fg,rose,bg);
  }
  const bloom=flower(151-a,139-b,66,flax,rose,null);
  if(bloom)return bloom;
  const trellis=abs(a-b+3*sin(.22*a));
  if(trellis<6)return trellis<3?flax:lake;
  const bud=abs(v)+abs(148-u);
  if(bud<37)return bud<11?lake:bud<22?rose:bud<31?flax:lake;
  return flower(abs(u-127),abs(v-54),23,gold,flax,sage);
}

function pattern(x,y,green){
  const a=640-abs(x),b=1280-abs(y),edge=min(a,b);
  if(edge<171)return border(a<b?y:x,edge,green);
  return green?stars(x,y):madder(x,y);
}

let seed=120513;
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}

// Correlated changes in tension, fading across bundles of fibres and
// narrow horizontal bars of slightly different dye batches (abrash).
const atlas=Float32Array.from({length:256*256},()=>2*random()-1);
function noise(x,y){
  const i=floor(x),j=floor(y),dx=x-i,dy=y-j;
  const a=(i&255),b=((i+1)&255),c=(j&255)<<8,d=((j+1)&255)<<8;
  return (1-dy)*((1-dx)*atlas[a+c]+dx*atlas[b+c])+dy*((1-dx)*atlas[a+d]+dx*atlas[b+d]);
}
for(let j=0,k=0;j<size;j++){
  const shift=2.2*noise(j/38,0)+1.5*noise(j/8,0);
  for(let i=0;i<size;i++){
    const green=i>=size/2,x=i-(green?1920:640),y=j-1280;
    const r=noise(i/6,j/3),slip=noise(i/101,j/80),pull=noise(i/128,j/214);
    const weft=y+1.6*noise(i/45,j/70)+2.7*pull+.6*r;
    const stitch=abs(repeat(weft,4));
    const course=round(weft/4);
    const u=x+shift+slip*2+noise(i/9,course)*1.2+random()-.5;
    const v=weft+slip*2+.4*r+random()-.5;
    const tint=pattern(u,v,green);
    const bar=noise(i/64,course+17);
    const thin=noise(i/52,j/22)*.16+noise(i/240,j/167)*.4+noise(i/204,j/314)*.26;
    const loss=thin+.23*bar+.21*r+.18*noise(i/33,j/9)+.39*random()-.29;
    const wear=clamp(loss*1.16);
    const lint=random()<.065+wear*.12?random()*.41:0;
    const shade=.985+.038*slip+.062*noise(i/320,j/20)+.075*bar+.14*r
      +.14*(random()-.5)+.13*(1-stitch);
    for(let c=0;c<3;c++){
      const pigment=tint[c]+(wear*.67+lint)*(flax[c]-tint[c]);
      dye[k++]=min(255,round((pigment*.95+6)*shade));
    }
  }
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
// Stagger the fine coloured tufts against the horizontal weft.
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
  const variation=.25*drift/Math.sqrt(1+1.05*drift*drift);
  for(let i=k*3;i<k*3+3;i++){
    const v=dye[i], pigment=(v+25)*(255-v)/200;
    dye[i]=Math.max(0,Math.min(255,Math.round(v+pigment*variation)));
  }
}
execFileSync('magick',['-limit','thread','1','-size',dimensions,
  '-depth','8','RGB:-','-strip','-define','webp:method=5',
  '-quality','80',join(out,'weave.webp')],{input:dye});
