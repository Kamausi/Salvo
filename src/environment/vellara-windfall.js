// The smallest leaves cover less than a single cell of the floor mesh.
// Project the triangles once while the six groups of fallen leaves and
// paper are still separate. One RG layer per group, at 3.9 mm per texel.
// Red records the diffuse contact, green the visibility of the sun.
function vellaraWindfall(groups){
  if(!groups.length)return null;
  const n=256,extent=1;
  const size=groups.length*n*n*2;
  const data=new Uint8Array(size),centres=[];
  const scale=n/extent,dx=SUN.x/SUN.y,dz=SUN.z/SUN.y;
  const bounds=new THREE.Box2();
  // Conservative maximum over folded triangles. Double crossings at the
  // crease must not accumulate opacity. Pixel centres lie at i + 0.5.
  function triangle(start,p,i,j,k){
    const ax=p[i],az=p[i+1],bx=p[j],bz=p[j+1],cx=p[k],cz=p[k+1];
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(n-1,Math.floor(Math.max(ax,bx,cx)));
    const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),z1=Math.min(n-1,Math.floor(Math.max(az,bz,cz)));
    const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
    if(Math.abs(det)<1e-8)return;
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const u=((x-ax)*(cz-az)-(z-az)*(cx-ax))/det;
      const v=((bx-ax)*(z-az)-(bz-az)*(x-ax))/det;
      if(u<0||v<0||u+v>1)continue;
      const w=p[i+2]*(1-u-v)+p[j+2]*u+p[k+2]*v;
      const at=start+2*(z*n+x);
      data[at]=Math.max(data[at],Math.round(255*w));
    }
  }
  for(const [layer,cluster] of groups.entries()){
    const box=new THREE.Box2();
    for(const item of cluster)box.expandByPoint(new THREE.Vector2(item.x,item.z));
    const centre=box.getCenter(new THREE.Vector2());
    centres.push(centre);
    bounds.expandByPoint(centre);
    for(const {x,z,ry,g} of cluster){
      const c=Math.cos(ry),s=Math.sin(ry);
      const vertices=g.attributes.position,indices=g.index.array;
      const p=new Float32Array(vertices.count*3);
      for(let channel=0;channel<2;channel++){
        for(let i=0;i<vertices.count;i++){
          const a=vertices.getX(i),b=vertices.getZ(i),h=Math.max(0,vertices.getY(i));
          const u=x-centre.x+c*a+s*b-channel*h*dx;
          const v=z-centre.y-s*a+c*b-channel*h*dz;
          p[i*3]=(u+.5*extent)*scale-.5;
          p[i*3+1]=(v+.5*extent)*scale-.5;
          p[i*3+2]=channel?1:Math.exp(-h*68);
        }
        for(let i=0;i<indices.length;i+=3)
          triangle(layer*n*n*2+channel,p,indices[i]*3,indices[i+1]*3,indices[i+2]*3);
      }
    }
  }
  // Round the contact under a lifted edge. Direct shadow keeps its
  // silhouette, softened by the normal bilinear and mip filters.
  const src=data.slice();
  for(let i=2*n+2;i<size-2*n-2;i+=2){
    const col=i/2%n;
    if(col===0||col===n-1)continue;
    data[i]=(4*src[i]+2*(src[i-2]+src[i+2]+src[i-2*n]+src[i+2*n])+
      src[i-2*n-2]+src[i-2*n+2]+src[i+2*n-2]+src[i+2*n+2]+8)>>4;
  }
  const map=new THREE.DataArrayTexture(data,n,n,groups.length);
  map.name='Little Square leaf contact and sunlight';
  map.format=THREE.RGFormat;
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  bounds.expandByScalar(extent*.5);
  return {map,centres,extent,limits:new THREE.Vector4(bounds.min.x,bounds.min.y,bounds.max.x,bounds.max.y)};
}
