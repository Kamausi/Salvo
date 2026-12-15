#!/usr/bin/env node
// Adapted from ZJU3DV PhysStudio, rainy_gs/physics.py, ImpactWaves.
// Copyright 2026 the PhysStudio authors. Apache-2.0, see licenses/PhysStudio.txt.
// SALVO version: metric uniform bed, CPU finite differences, radial readback
// and a seamless one-second loop of three unequal impacts for the four drains.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const target=path.resolve(__dirname,'../../src/assets/props/vellara/ripples.r8');
const dx=.004,depth=.018,gravity=9.81,damping=2.8;
const width=128,frames=96,reach=.32,frequency=frames*3;
const n=257,half=n>>1,field=()=>new Float64Array(n*n);

function impulse(){
  // A compact displaced ring. The wider convolution cancels the
  // initial impulse's volume, so the level cannot drift between impacts.
  const v=field(),weights=[];
  let sum=0;
  for(let z=-3;z<=3;z++)for(let x=-3;x<=3;x++){
    const w=Math.exp(-.5*(x*x+z*z));
    weights.push([(half+z)*n+half+x,w]);
    sum+=w;
  }
  for(const [index,w] of weights){
    v[index]+=w/sum;
    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)v[index+j*n+i]-=w/(49*sum);
  }
  assert(Math.abs(v.reduce((a,b)=>a+b,0))<1e-12);
  return v;
}
function advance(h,v,dt){
  const gradient=gravity*depth*dt/(dx*dx),decay=Math.exp(-dt*damping);
  assert(dt*Math.sqrt(gravity*depth)/dx<=.45,'unstable wave step');
  // Stop the integration before the crest reaches the outer boundary.
  for(let z=1;z<n-1;z++)for(let i=z*n+1;i<(z+1)*n-1;i++){
    const lap=h[i-1]+h[i+1]+h[i-n]+h[i+n]-4*h[i];
    v[i]=(v[i]+gradient*lap)*decay;
  }
  for(let i=n+1;i<h.length-n;i++)h[i]+=dt*v[i];
}
function profile(h){
  // Angular averaging suppresses the grid axes in the propagated front.
  // Bilinear samples at the centres of the texels used by the GLSL.
  const line=new Float64Array(width);
  for(let a=0;a<16;a++){
    const angle=a*Math.PI/32,c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0;i<width;i++){
      const radius=(i+.5)*reach/(width*dx);
      const x=half+radius*c,z=half+radius*s;
      const j=Math.floor(x),k=Math.floor(z),p=j+n*k;
      const u=x-j,v=z-k;
      line[i]+=((1-u)*((1-v)*h[p]+v*h[p+n])+u*((1-v)*h[p+1]+v*h[p+n+1]))/16;
    }
  }
  return line;
}
function cook(){
  const h=field(),v=impulse();
  const table=new Float64Array(width*frames);
  let volume=0;
  for(let frame=0;frame<frames;frame++){
    const line=profile(h);
    // Three displaced wakes overlap. End each smoothly before the
    // periodic wrap. Keep the centre of the stream and distant paving calm.
    const taper=Math.min(1,(frames-frame)/18);
    for(const [start,strength] of [[0,1],[28,.58],[65,.82]]){
      const row=(frame+start)%frames;
      for(let x=1;x<width-1;x++){
        const slope=(line[x-1]-line[x+1])*.5*width/reach;
        table[row*width+x]+=strength*slope*taper*taper;
      }
    }
    for(let s=0;s<3;s++)advance(h,v,1/frequency);
    volume=Math.max(volume,Math.abs(h.reduce((a,b)=>a+b,0)*dx*dx));
  }
  assert(volume<1e-11,'water volume drift');
  const bytes=Buffer.alloc(table.length);
  const peak=Math.max(...table.map(Math.abs));
  assert(peak>0&&Number.isFinite(peak));
  // Expand small distant slopes with a signed square root. Unorm8 code
  // 128 maps to exactly zero. No colour transform or mip sampling.
  for(let i=0;i<bytes.length;i++){
    const x=table[i]/peak;
    bytes[i]=128+Math.round(127*Math.sign(x)*Math.sqrt(Math.abs(x)));
  }
  for(let j=0;j<frames;j++){
    assert.equal(bytes[j*width],128);
    assert.equal(bytes[(j+1)*width-1],128);
  }
  // Wave travel speed at the three useful radii. A time reversal,
  // transposed axes or a missing metre conversion must fail here.
  for(const x of [19,42,70]){
    const trace=Array.from({length:frames},(_,k)=>Math.abs(table[k*width+x]));
    const expected=(x+.5)*reach/width/Math.sqrt(gravity*depth);
    const actual=trace.indexOf(Math.max(...trace))/frames;
    assert(Math.abs(expected-actual)<.068,'unexpected wave arrival '+x+' '+actual);
  }
  return bytes;
}
const bytes=cook();
if(process.argv[2]==='--bake')fs.writeFileSync(target,bytes);
else if(process.argv[2]!=='--check')throw Error('Choose --bake or --check');
assert(bytes.equals(fs.readFileSync(target)),'Stale outlet slope table');
console.log('Old Town water,',width,'radial samples x',frames,'frames, zero net impact volume and verified travel time');
