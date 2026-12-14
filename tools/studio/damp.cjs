// Offline cook. Point this at extension/decals/starter from the pinned
// DetailKit tree. Only the CC0 alpha texture is read, never upstream code.
'use strict';
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const {join,resolve}=require('node:path');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const [source,dir=resolve(__dirname,'../../src/assets/props/vellara')]=process.argv.slice(2);
if(!source)throw Error('node tools/studio/damp.cjs <DetailKit starter decal directory> [output directory]');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const name='detail_wet_sole_print.png';
const input=readFileSync(join(source,name)),notice=readFileSync(join(source,'ARTWORK-LICENSE.txt'));
if(sha(input)!=='4237a1f43ac2a00a753ee1302db4695e33ea11efb7dfc6f8ab2c04b7131ec28e'||
   sha(notice)!=='b9eab2e0637c39cad25087434cb5ab00592281e104ed4e52c7523900f2bd5be3')
  throw Error('Unexpected DetailKit texture or license. Check the pinned revision.');
// ImageMagick 6/7 with lossless WebP is needed only to cook the two masks.
const convert=(input,...args)=>execFileSync('convert',args,{input,maxBuffer:4*1024*1024});
const alpha=convert(input,'png:-','-alpha','extract','-depth','8','gray:-');
if(alpha.length!==208*418)throw Error('Unexpected sole dimensions');

// One 42 cm wide strip. The green channel holds a soft capillary stain
// beneath each tread. The red channel carries the raised chevrons. Each
// successive contact leaves less water on the glazed tiles.
const side=512,height=2048;
// Preserve the size of the print in metres. Reconstruct its alpha at
// texel centres and evaluate fresh pressure and capillary fields there.
function tread(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  if(i<0||i>=207||j<0||j>=417)return 0;
  const k=i+j*208;
  return ((1-v)*((1-u)*alpha[k]+u*alpha[k+1])+v*((1-u)*alpha[k+208]+u*alpha[k+209]))/145;
}
const field=Buffer.alloc(side*height*3);
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const step=.42/side;
for(const [cx,cz,yaw,strength,sign] of [[-.075,.232,-.11,1,1],[.073,.793,.08,.76,-1],[-.069,1.384,-.17,.49,1]]){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(let j=0;j<height;j++){
    const z=(j+.5)*step-cz;
    if(Math.abs(z)>.185)continue;
    for(let i=0;i<side;i++){
      const x=(i+.5)*step-.21-cx;
      const a=sign*(c*x-s*z),b=c*z+s*x;
      const chevron=tread(104.5+a*680,202.5-b*1190);
      const ball=Math.hypot((a+.004)/.059,(b-.055)/.101);
      const heel=Math.hypot((a-.006)/.045,(b+.096)/.056);
      const sole=smooth((1.07-Math.min(ball,heel))/.29);
      const pressure=.8+.09*Math.sin(152*a+75*b)+.11*Math.sin(46*b-54*a);
      const id=((height-1-j)*side+i)*3;
      field[id]=Math.round(255*strength*pressure*chevron*(.48+.52*sole));
      field[id+1]=Math.round(255*strength*pressure*Math.sqrt(sole));
    }
  }
}
const packed=convert(field,'-size',side+'x'+height,'-depth','8','rgb:-','-define','webp:lossless=true','webp:-');
if(!convert(packed,'webp:-','-depth','8','rgb:-').equals(field))throw Error('Wetness mask changed during packing');
mkdirSync(dir,{recursive:true});
writeFileSync(join(dir,'damp.webp'),packed);
const report={
  source:'https://github.com/LucasQ520/DetailKit/tree/adc11a9ee81156b11ce890cf0db8a7b491633bb9/extension/decals/starter',
  artwork:name,sourceSHA256:sha(input),license:'CC0-1.0',notice:notice.toString().trim(),
  cook:'node tools/studio/damp.cjs /path/to/DetailKit/extension/decals/starter',
  asset:'damp.webp',width:side,height,channels:['tread','moisture','unused'],linearSHA256:sha(field)
};
writeFileSync(join(dir,'damp.json'),JSON.stringify(report,null,2)+'\n');
console.log(report.asset,packed.length,'bytes',report.linearSHA256);
