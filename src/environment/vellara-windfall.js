// Dry plane leaves blown into doorways and along stonework. The mesh starts at
// the broken end of the petiole and widens into an asymmetric, cupped
// blade. Keep the square's branching vein texture but no live wind sway.
function vellaraFallenLeaf(length,r){
  const lobed=r()<.67,phase=r()*6.28,tilt=.92*r()-.46,curl=.045+.135*r();
  const rows=[-.20,-.11,-.05,0,.055,.11,.17,.255,.31,.40,.51,.59,.66,.73,.815,.89,.95,1];
  const lobes=[0,0,0,0,.22,.37,.34,.52,.29,.37,.48,.30,.18,.23,.12,.095,.04,0];
  const ribs=[-1,-.54,-.042,0,.042,.54,1];
  const g=new THREE.PlaneGeometry(1,1,ribs.length-1,rows.length-1);
  const {position:p,uv}=g.attributes,k=g.userData.hearthLight=[];
  for(let j=0;j<rows.length;j++){
    const t=rows[j],vein=.04*Math.sin(phase+5*t),blade=Math.max(0,t);
    const width=lobed?lobes[j]:.265*Math.sin(Math.PI*blade)**.82;
    const sides=[.76+.25*r(),.77+.24*r()];
    for(let a=0;a<ribs.length;a++){
      const i=j*ribs.length+a,s=ribs[a],tip=Math.abs(s);
      const wave=Math.sin(18*t+phase+s);
      const spread=s*(.009+width*sides[s<0?0:1]*(1+.09*wave));
      const fold=Math.abs(spread)*(.24+tilt*s*.35+.09*Math.sin(18*t+phase));
      const y=fold+.042*(t-.31)**2+curl*blade**6+(tip===0?.003:0);
      const sweep=Math.abs(spread)*(.11+tilt*s*.082);
      p.setXYZ(i,length*(spread+vein),length*y,length*(t-.44+sweep));
      uv.setXY(i,.5+spread*.82,.045+.915*blade);
      // Dark, brittle edges and an elevated paler midrib.
      k[i]=(t<=0?.45:.62+.57*r())*(1-.51*tip**3)*(tip===0?1.42:1);
    }
  }
  return g;
}

// The smallest leaves cover less than a single cell of the floor mesh.
// Project the triangles once while the groups of fallen leaves and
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
