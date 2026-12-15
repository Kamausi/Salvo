// Shared offline preparation of square, periodic RGB tiles.
'use strict';
const {execFileSync}=require('node:child_process');

function smooth(t) {
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

// Walk the least-cost connected path across the overlap, minimising
// RGB disagreement with a soft bias towards the centre of the strip.
// Blend just three pixels on either side to preserve fine surface detail.
function seam(image,size,overlap,step,lines) {
  const span=size+overlap;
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

module.exports=function surfaceTile(size,overlap) {
  if(!Number.isInteger(size)||size<1||(size&(size-1))||
      !Number.isInteger(overlap)||overlap<9||overlap>Math.min(size,256))
    throw Error('Expected a power-of-two tile and a 9–256 pixel overlap');
  function readTile(original) {
    const span=size+overlap;
    const image=execFileSync('magick',['png:-','-colorspace','sRGB','-alpha','off',
      '-filter','Lanczos','-resize',span+'x'+span,'-depth','8','RGB:-'],
      {input:original,maxBuffer:span*span*4});
    if (image.length!==span*span*3) throw Error('Expected a square PNG');
    seam(image,size,overlap,1,span);
    seam(image,size,overlap,span,size);
    const rgb=Buffer.alloc(size*size*3);
    for(let y=0;y<size;y++)
      image.copy(rgb,3*y*size,3*y*span,3*(y*span+size));
    return rgb;
  }

  // Every filter tap and derivative wraps in both directions.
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

  // Compare decoded repeat boundaries to the interior's average contrast.
  function decode(file) {
    const dimensions=execFileSync('magick',['identify','-format','%wx%h',file],{encoding:'utf8'});
    if (dimensions!==size+'x'+size) throw Error('Unexpected dimensions at '+file);
    const rgb=execFileSync('magick',[file,'-depth','8','RGB:-'],{maxBuffer:size*size*4});
    if (rgb.length!==size*size*3) throw Error('Unexpected channel count');
    const across=[0,0], total=[0,0];
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const i=3*(y*size+x);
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
      throw Error('Tile boundary has too much contrast at '+file);
    return rgb;
  }
  return {readTile,pixel,field,blur,smooth,decode};
};

// Common square-stock cooker. Keep normal direction, wrapping, colour
// encoding and validation identical across workshop materials.
module.exports.material=function material({name,origin,sourceSHA256,minRough,losslessRough=false,derive}){
  const {createHash}=require('node:crypto');
  const {readFileSync,writeFileSync}=require('node:fs');
  const {join}=require('node:path');
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
  const [source,out]=process.argv.slice(2),size=1024,overlap=128;
  const api=module.exports(size,overlap),{readTile,pixel,field,decode}=api;
  if(!source||!out)throw Error('Usage: node '+name+'.cjs '+name+'.png|--check output-directory');
  const filename=join(out,name+'.json'),check=source==='--check',textures={};
  const recipe={origin,source:name+'.png',sourceSHA256,sourceSize:1254,size,overlap,
    cook:'node tools/studio/'+name+'.cjs '+name+'.png OUTPUT',textures};
  let colour,normal,rough;
  if(!check){
    const original=readFileSync(source);
    if(digest(original)!==sourceSHA256)throw Error('Wrong original '+name+'.png');
    colour=readTile(original);
    normal=Buffer.alloc(colour.length);rough=Buffer.alloc(colour.length);
    const relief=field();
    derive({...api,colour,relief,rough});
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
  }
  for(const [suffix,bytes,s] of [
    ['',colour,{colorSpace:'sRGB',quality:95}],
    ['-nor',normal,{colorSpace:'data',quality:100,lossless:true,channels:['X','Y (OpenGL)','Z']}],
    ['-rough',rough,{colorSpace:'data',...(losslessRough?{quality:100,lossless:true}:{quality:94}),channel:'G',greyscale:true}]]){
    const key=name+suffix+'.webp',file=join(out,key);
    if(!check)execFileSync('magick',['-size',size+'x'+size,'-depth','8','RGB:-','-strip','-define','webp:method=6',
      ...(s.lossless?['-define','webp:lossless=true']:[]),'-quality',String(s.quality),file],{input:bytes});
    const rgb=decode(file);
    if(s.lossless&&!check&&!rgb.equals(bytes))throw Error('Linear data changed during packing');
    if(s.channels)for(let i=0;i<rgb.length;i+=3){
      const x=rgb[i]/127.5-1,y=rgb[i+1]/127.5-1,z=rgb[i+2]/127.5-1;
      if(z<=0||Math.abs(x*x+y*y+z*z-1)>.015)throw Error('Invalid tangent normal');
    }
    if(s.greyscale)for(let i=0;i<rgb.length;i+=3){
      if(rgb[i]!==rgb[i+1]||rgb[i+1]!==rgb[i+2]||rgb[i+1]<minRough)
        throw Error('Invalid '+name+' roughness');
    }
    textures[key]={...s,sha256:digest(readFileSync(file))};
  }
  if(check){
    require('node:assert/strict').deepEqual(JSON.parse(readFileSync(filename,'utf8')),recipe);
    console.log(name+' textures verified');
  }else writeFileSync(filename,JSON.stringify(recipe,null,2)+'\n');
};
