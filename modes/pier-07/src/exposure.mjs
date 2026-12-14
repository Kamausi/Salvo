// Top-down weather exposure of the playable pavement. R stores sky exposure
// softened at the eaves, G stores contact shading around the feet of objects.
// Shared geometry owns the mask, so a roof or crate edit updates it on load.
export const pavementBounds=[-14,-19,28,33], density=12;
const [ox,oz,spanX,spanZ]=pavementBounds, width=spanX*density, height=spanZ*density;

export function weatherField({tris,colliders},roof){
  const count=width*height, exposed=new Uint8Array(count).fill(255);
  const contact=new Uint8Array(count).fill(255);
  function visit(x0,z0,x1,z1,sample){
    const u0=Math.max(0,Math.floor((x0-ox)*density)),v0=Math.max(0,Math.floor((z0-oz)*density));
    const u1=Math.min(width,Math.ceil((x1-ox)*density)),v1=Math.min(height,Math.ceil((z1-oz)*density));
    for(let v=v0;v<v1;v++)for(let u=u0;u<u1;u++)
      sample(ox+(u+.5)/density,oz+(v+.5)/density,u+v*width);
  }
  for(const t of tris){
    if(t.i!==roof||t.n[1]<.25)continue;
    const [[x0,,z0],[x1,,z1],[x2,,z2]]=t.pos;
    const ax=x1-x0,az=z1-z0,bx=x2-x0,bz=z2-z0;
    const denom=ax*bz-az*bx;
    if(Math.abs(denom)<.018)continue;
    visit(Math.min(x0,x1,x2),Math.min(z0,z1,z2),Math.max(x0,x1,x2),Math.max(z0,z1,z2),(x,z,i)=>{
      const u=((x-x0)*bz-(z-z0)*bx)/denom,v=((z-z0)*ax-(x-x0)*az)/denom;
      if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)exposed[i]=0;
    });
  }
  for(const {min:[x,y,z],max:[x1,y1,z1]} of colliders){
    if(y>.09||y1<.13)continue;
    visit(x-.48,z-.48,x1+.48,z1+.48,(u,v,i)=>{
      const dist=Math.hypot(Math.max(x-u,u-x1,0),Math.max(z-v,v-z1,0));
      const occlusion=Math.min(.84,y1)*Math.exp(-dist*9);
      contact[i]=Math.min(contact[i],Math.round(255*(1-occlusion)));
    });
  }
  // Separable tent filter. Broad transition for wind-blown spray, sharper
  // contact channel for the small amount of occlusion absent from the atlas.
  const out=new Uint8Array(2*count),row=new Uint16Array(count);
  const clamp=(i,n)=>Math.min(n-1,Math.max(0,i));
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    for(let k=-5;k<=5;k++)row[i+j*width]+=(6-Math.abs(k))*exposed[clamp(i+k,width)+j*width];
  }
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    let sum=0;
    for(let k=-5;k<=5;k++)sum+=(6-Math.abs(k))*row[i+clamp(j+k,height)*width];
    const p=i+j*width;
    out[p*2]=Math.round(sum/(36*36));out[p*2+1]=contact[p];
  }
  return {width,height,data:out};
}
