// Kessa Ridge, classic renderer. Survey points and snow surface from the
// Ridge / Alpine / Winter passes, with the Sunbreak cornice adapted to
// solid native cabins. Only private seeds are consumed here.
const KESSA_TRAILS = [
  {name:"Gate Road", width:1.15, road:true, points:[
    [-29.2,-.5],[-26,-.48],[-22,-.56],[-18,-.52],[-17,-.48],[-15.45,1.62],
    [-14.45,1.88],[-12.3,1.90],[-10.55,2.00],[-8.85,1.91],[-7.3,1.1],[-4.6,.75],[-2.65,1.42],[0,1.94]
  ]},
  {name:"Cabin to Gate Road", width:.77, points:[
    [-26.35,-8.5],[-26.35,-6.0],[-26.47,-3.65],[-26.28,-1.82],[-26,-.48]
  ]},
  {name:"Cabin to Storehouse", width:.75, points:[
    [-26.35,-8.5],[-26.36,-10.6],[-26.2,-13.45],[-25.98,-16.30],[-25.50,-18.75],
    [-24.4,-20.35],[-22.45,-20.64],[-20.40,-20.74],[-20.40,-21.35]
  ]}
];
function packKessaSnow(ground) {
  // Rasterize short segments directly onto the native ground's regular vertex grid.
  // Keep the strongest imprint at junctions. The original AO and snow texture still show through.
  const colors=ground.attributes.color, stride=ground.parameters.widthSegments+1;
  const rows=ground.parameters.heightSegments+1, step=ground.parameters.width/(stride-1);
  const wear=new Float32Array(colors.count);
  for (const trail of KESSA_TRAILS) for (const side of [1,-1]) {
    const limit=trail.width+.14;
    for (let p=1;p<trail.points.length;p++) {
      const [a,b]=trail.points[p-1], [c,d]=trail.points[p];
      const x0=side*a,z0=side*b,x1=side*c,z1=side*d,dx=x1-x0,dz=z1-z0,len2=dx*dx+dz*dz;
      const ix0=Math.max(0,Math.ceil((Math.min(x0,x1)-limit+HALF)/step));
      const ix1=Math.min(stride-1,Math.floor((Math.max(x0,x1)+limit+HALF)/step));
      const iz0=Math.max(0,Math.ceil((Math.min(z0,z1)-limit+HALF)/step));
      const iz1=Math.min(rows-1,Math.floor((Math.max(z0,z1)+limit+HALF)/step));
      for (let iz=iz0;iz<=iz1;iz++) for (let ix=ix0;ix<=ix1;ix++) {
        const x=ix*step-HALF,z=iz*step-HALF,t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/len2));
        const dist=Math.hypot(x-x0-t*dx,z-z0-t*dz), grain=hash3(ix,0,iz,11);
        const edge=Math.max(0,Math.min(1,(trail.width+(grain-.5)*.26-dist)/.42));
        const rut=trail.road?Math.max(0,1-Math.abs(dist-.54)/.25):0;
        const mark=edge*edge*(3-2*edge)*(.18+.12*grain+.16*rut), i=iz*stride+ix;
        wear[i]=Math.max(wear[i],mark);
      }
    }
  }
  for(let i=0;i<wear.length;i++) if(wear[i]) {
    const w=wear[i];
    colors.setXYZ(i,colors.getX(i)*(1-.98*w),colors.getY(i)*(1-.83*w),colors.getZ(i)*(1-.66*w));
  }
}

// A single lazily generated pair of standard materials for the outpost.
// Existing collision heights, weather pipeline, arc-length paths and AO stay live.
let kessaPowderGround=null,kessaPowderPrints=null;
function kessaSnowField(cols,rows,r){
  const samples=new Float32Array(cols*rows);
  for(let i=0;i<samples.length;i++)samples[i]=2*r()-1;
  // A periodic value lattice. Both periods are powers of two.
  return (u,v)=>{
    u*=cols;v*=rows;
    const a=Math.floor(u),b=Math.floor(v);
    const x=a&(cols-1),y=(b&(rows-1))*cols;
    const x1=(a+1)&(cols-1),y1=((b+1)&(rows-1))*cols;
    u-=a;v-=b;
    const m=u*u*(3-2*u),n=v*v*(3-2*v);
    const p=samples[x+y]*(1-m)+samples[x1+y]*m;
    const q=samples[x+y1]*(1-m)+samples[x1+y1]*m;
    return p+(q-p)*n;
  };
}

function kessaPowderMaps(prints){
  const size=256,n=size*size,rand=rng32(prints?4971:13964);
  const albedo=new Uint8ClampedArray(4*n),height=new Float32Array(n);
  const normals=new Uint8ClampedArray(4*n),rough=new Uint8ClampedArray(4*n);
  const broad=kessaSnowField(4,4,rand),curl=kessaSnowField(8,16,rand);
  const streak=kessaSnowField(8,64,rand),grit=kessaSnowField(64,64,rand);
  const clamp=t=>Math.min(1,Math.max(0,t));
  const feather=(d,r)=>{const k=clamp(.5-d/r);return k*k*(3-2*k);};
  const roundBox=(x,y,hx,hy,r)=>{
    const a=Math.abs(x)-hx+r,b=Math.abs(y)-hy+r;
    return Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b))-r;
  };
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    // Store all rows bottom-up. The tip of the boot points towards +V.
    const i=y*size+x,j=i*4,u=x/size,v=y/size;
    const cloud=broad(u,v),eddy=curl(u,v),crust=grit(u,v),speck=rand()-.5;
    let light,opacity=255,pressure;
    if(!prints){
      // Wind stretches fine ripples along the flank of much broader ridges.
      const shear=v+.064*cloud+.009*eddy+.25*Math.sin(6.2831853*u)/6.2831853;
      const drift=streak(u,shear),vein=streak(u+v,shear*2);
      const rib=Math.max(0,drift*.85+vein*.25+.21);
      pressure=clamp(.44-.36*cloud-.16*eddy+.2*crust);
      height[i]=1.68*cloud+.45*eddy+.32*rib*rib+.049*crust+.03*speck;
      light=209+11*cloud+6*eddy+11*rib-8*crust+16*speck;
    }else{
      // Distances in atlas texels. A furrow has an impressed centre, a
      // powder berm and curved paired grousers. The boot has an inset
      // waist, asymmetric toe box, segmented chevrons and a separate heel.
      const track=x<128,dx=x-(track?64:192),dy=255-y;
      const scatter=1.54*crust+2.3*eddy+1.16*speck;
      let d,lug;
      if(track){
        const a=Math.abs(dx);
        const pitch=(dy+16)%64-32;
        d=a-46+scatter;
        const tooth=roundBox(a-23,pitch-12+.34*a,18,11,3);
        const toothEdge=roundBox(a-38,pitch+14,6,5,2);
        lug=feather(Math.min(tooth,toothEdge)+.42*scatter,3.8);
      }else{
        const arch=feather(Math.abs(dy-147)-14,31);
        const toe=roundBox(dx+3,dy-78,40-4*arch,58,29);
        const heel=roundBox(dx-2,dy-196,31,35,20);
        const waist=roundBox(dx-7*arch,dy-147,30-8*arch,37,14);
        d=Math.min(toe,heel,waist)+scatter;
        const a=Math.abs(dx+2),step=(dy-.34*a+38)%22-11;
        const bar=roundBox(a-17,step,13.5,5.9,1.9);
        const shoulder=roundBox(a-34,(dy+24)%20-10,4,7,1.5);
        lug=feather(Math.min(bar,shoulder)+.45*scatter,2.9)*(1-arch*.92);
      }
      const core=feather(d,7),wall=feather(Math.abs(d+2)-2,4);
      const lip=feather(Math.abs(d-3.9)-2.4,6);
      const packed=core*(.51+.42*lug);
      const windFill=clamp(.87-.28*cloud+.14*crust+.13*speck);
      pressure=packed*windFill;
      height[i]=(.66*lip-2.16*core-.91*core*lug+.12*crust)*windFill*1.44;
      light=177+34*lip-87*packed-48*wall+18*eddy+13*speck;
      opacity=269*windFill*feather(d-2,9);
    }
    albedo[j]=light-7;albedo[j+1]=light+1+pressure*4;
    albedo[j+2]=light+8+pressure*19;albedo[j+3]=opacity;
    rough[j]=rough[j+1]=rough[j+2]=243-67*pressure+6*speck;
    rough[j+3]=255;
  }
  // The field wraps both axes. For the print atlas, keep derivatives on
  // their own side of the centre seam and wrap only the continuous track.
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=x+y*size,j=i*4;
    const left=prints&&x%128===0?x:(x-1)&255;
    const right=prints&&x%128===127?x:(x+1)&255;
    const lower=prints&&x>=128&&y===0?y:(y-1)&255;
    const upper=prints&&x>=128&&y===255?y:(y+1)&255;
    const dx=(height[left+y*size]-height[right+y*size])*.5;
    const dy=(height[x+lower*size]-height[x+upper*size])*.5;
    const k=127.5/Math.sqrt(1+dx*dx+dy*dy);
    normals[j]=127.5+dx*k;normals[j+1]=127.5+dy*k;
    normals[j+2]=127.5+k;normals[j+3]=255;
  }
  function texture(data,colour){
    const tex=new THREE.DataTexture(new Uint8Array(data.buffer),size,size,THREE.RGBAFormat);
    tex.colorSpace=colour?THREE.SRGBColorSpace:THREE.NoColorSpace;
    tex.wrapS=tex.wrapT=prints?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;
    tex.anisotropy=ANISO;tex.generateMipmaps=true;
    tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;
    tex.needsUpdate=true;SHARED_TEX.add(tex);return tex;
  }
  return {map:texture(albedo,true),normalMap:texture(normals,false),
          roughnessMap:texture(rough,false),roughness:1};
}
function kessaPowderMaterial(){
  if(!kessaPowderGround){
    kessaPowderGround=std(kessaPowderMaps(false));
    SHARED_MATS.add(kessaPowderGround);
  }
  return kessaPowderGround;
}
function kessaPrintAtlas(){
  if(!kessaPowderPrints){
    kessaPowderPrints=new THREE.MeshStandardMaterial({...kessaPowderMaps(true),
      transparent:true,opacity:.89,vertexColors:true,depthWrite:false,
      polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1});
    SHARED_MATS.add(kessaPowderPrints);
  }
  return kessaPowderPrints;
}

// A shallow normal field on the existing grid gives snow its broad lee-side
// shape. Vary the sampling phase continuously so the tile has no fixed repeat.
function kessaDriftSurface(geometry){
  const {position:p,uv,normal,color}=geometry.attributes;
  const {widthSegments:nx,heightSegments:nz,width,height}=geometry.parameters;
  const stride=nx+1,relief=new Float32Array(p.count);
  const r=rng32(7381),swell=kessaSnowField(16,8,r),gust=kessaSnowField(32,64,r);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),a=x/width,b=z/height;
    const drift=swell(a,b),breakup=gust(a+.023*drift,b);
    const u=x+.43*drift+.18*Math.cos(z*.46+x*.22);
    const v=z+.31*drift+.18*Math.sin(x*.62-z*.24);
    uv.setXY(i,u/4.72,-v/4.72);
    const crest=Math.max(0,.25+.72*breakup+.26*drift);
    // Remove the shared ground tint before estimating contact darkness.
    const block=.9+.1*rivieraNoise(x/3,z/3,3);
    const shade=(.762+.094*drift-.121*crest+.046*breakup)/block;
    const contact=1-Math.min(1,color.getY(i)/block);
    relief[i]=.188*drift+.071*crest*crest;
    color.setXYZ(i,color.getX(i)*shade*(.935-.31*contact),
                   color.getY(i)*shade*(.971-.25*contact),
                   color.getZ(i)*(.78*shade+.215/block)*(1-.13*contact));
  }
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const k=i+stride*j;
    const dx=(relief[i?k-1:k]-relief[i<nx?k+1:k])*nx/(2*width);
    const dz=(relief[j?k-stride:k]-relief[j<nz?k+stride:k])*nz/(2*height);
    const q=1/Math.sqrt(1+dx*dx+dz*dz);
    normal.setXYZ(k,dx*q,q,dz*q);
  }
}

function kessaWindAndPrints(gr,snow,houses){
  kessaDriftSurface(snow.geometry);
  const pos=[], uv=[], index=[], shade=[], random=rng32(0x8f26);
  // Lift the loose edge of each boot impression above the compacted snow.
  // A broken crescent catches the sun without disturbing the walking plane.
  const berm=[],bermUV=[],bermShade=[],bermIndex=[];
  const crust=rng32(88234);
  function kickedSnow(verts,amount){
    const count=18,start=berm.length/3;
    const [a,b,c,d]=verts;
    const X=(a[0]+b[0]+c[0]+d[0])*.25,Z=(a[1]+b[1]+c[1]+d[1])*.25;
    const dx=c[0]+d[0]-a[0]-b[0],dz=c[1]+d[1]-a[1]-b[1];
    const len=Math.hypot(dx,dz);
    if(len<1e-6)return;
    const ux=dx/len,uz=dz/len;
    const wind=crust()*Math.PI*2;
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count;
      const k=berm.length/3,prev=i===0?start+(count-1)*3:k-3;
      const push=.46+.51*crust()+.35*Math.cos(angle-wind);
      for(const [radius,y,shade] of [[-.007,-.008,.39],[.016,.044*push,.88],[.093*push,-.014,.74]]){
        const side=(.076+radius)*Math.cos(angle),long=(.175+radius)*Math.sin(angle);
        const x=X+ux*long-uz*side,z=Z+uz*long+ux*side;
        const v=shade*amount;
        berm.push(x,y,z);bermShade.push(v*.92,v*.96,v);bermUV.push(x/4.72,-z/4.72);
      }
      for(let j=0;j<2;j++){
        const u=prev+j,v=k+j;
        bermIndex.push(u,u+1,v,v,u+1,v+1);
      }
    }
  }
  // Space imprints by arc length, independent of waypoint density.
  for(const trail of KESSA_TRAILS)for(const side of [-1,1]){
    const path=new THREE.CatmullRomCurve3(trail.points.map(([x,z])=>new THREE.Vector3(side*x,0,side*z)));
    const length=path.getLength(), road=trail.road;
    function sample(d,off){
      // Average heading across a wheelbase so the inner tread stays upright on bends.
      const p=path.getPointAt(d/length);
      const v=path.getPointAt(Math.min(1,(d+1.1)/length))
        .sub(path.getPointAt(Math.max(0,(d-1.1)/length))).normalize();
      return [p.x-v.z*off,p.z+v.x*off];
    }
    function link(a,b,offset,width,amount){
      const half=width*.5, k=pos.length/3;
      const cant=road?0:Math.sign(offset)*(.018+Math.abs(offset)*.075);
      const verts=[sample(a,offset-half-cant),sample(a,offset+half-cant),
                   sample(b,offset+half+cant),sample(b,offset-half+cant)];
      if(verts.some(([x,z])=>houses.some(q=>x>=q.x0-.08&&x<=q.x1+.08&&z>=q.z0-.08&&z<=q.z1+.08)))return;
      for(const [x,z] of verts){
        pos.push(x,.001,z);shade.push(amount,amount,amount);
      }
      if(!road)kickedSnow(verts,amount);
      const u0=road?.006:.506,u1=u0+.488;
      const flip=!road&&offset<0;
      const l=flip?u1:u0,r=flip?u0:u1;
      uv.push(l,.004,r,.004,r,.996,l,.996);
      index.push(k,k+1,k+2,k,k+2,k+3);
    }
    if(road){
      for(const sign of [-1,1])for(let d=.1;d<length-.55;d+=.56)
        link(d,d+.56,.54*sign,.48,.7+random()*.27);
    }else{
      let stride=1;
      for(let d=.26;d<length-.43;d+=.58+.14*random()){
        link(d,d+.405,.111*stride+(random()-.5)*.055,.216,.65+random()*.21);
        stride=-stride;
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(shade,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const material=kessaPrintAtlas();
  const prints=new THREE.Mesh(geometry,material);
  prints.name="kessa-trail-impressions";
  prints.raycast=()=>{}; // The original snow remains the pickable surface.
  prints.receiveShadow=true;gr.add(prints);
  const edge=new THREE.BufferGeometry();
  edge.setAttribute("position",new THREE.Float32BufferAttribute(berm,3));
  edge.setAttribute("color",new THREE.Float32BufferAttribute(bermShade,3));
  edge.setAttribute("uv",new THREE.Float32BufferAttribute(bermUV,2));
  edge.setIndex(bermIndex);edge.computeVertexNormals();
  const banks=new THREE.Mesh(edge,kessaPowderMaterial());
  banks.name="kessa-powder-rims";banks.receiveShadow=true;
  banks.raycast=()=>{};gr.add(banks);
}

function kessaWinterGround(gr,aoAt,boxes){
  const ground=groundPlane(2*HALF,2*HALF,0,120,120,9,0,aoAt,'#ffffff');
  packKessaSnow(ground);
  const snow=new THREE.Mesh(ground,kessaPowderMaterial());
  snow.receiveShadow=true;snow.name="kessa-packed-snow";
  gr.add(snow);
  // Only the base plane can answer a pick. Stamps have no gameplay state.
  kessaWindAndPrints(gr,snow,boxes.filter(b=>b.kind===2));
}

// Local X is parallel to the ridge. Sweep a continuous blanket across both
// pitches and around the eaves, including the underside of each curled lip.
function ridgeCornice(b,ridgeX,rise,ov){
  const half=(ridgeX?b.d:b.w)*.5,span=(ridgeX?b.w:b.d)*.5+.6*ov;
  const pitch=rise/half,reach=half+ov,y=b.h-pitch*ov;
  const seed=b.i*7981,rand=rng32(seed);
  const yaw=ridgeX?0:Math.PI*.5;
  const phase=rand()*6.28, wind=ridgeX?1:-1;
  const along=Math.ceil(span*2/.242),across=Math.ceil(reach/.41);
  const P=[],C=[],U=[],I=[];
  // Wind deposits more powder on the lee pitch and scours the crest.
  // Give the edge its own shorter wavelength so icicles sit in drip pockets.
  function scallop(x,side){
    return .43*Math.sin(3.3*x+phase*side)+.26*Math.sin(6.1*x+side*2)
          +.15*Math.cos(1.8*x+phase)+.16*Math.sin(11.37*x+phase+side);
  }
  const nx=along+5,nz=across*2+7;
  for(let j=0;j<nz;j++){
    const v=j-across-3,k=Math.max(0,Math.abs(v)-across),side=v<0?-1:1;
    const t=Math.min(1,Math.abs(v)/across),z=reach*t*side;
    for(let i=0;i<nx;i++){
      const end=i<2?-1:1,lip=Math.max(0,2-i,i-along-2);
      const x=span*(Math.min(along,Math.max(0,i-2))*2/along-1);
      const lee=(1+wind*z/reach)*.5;
      const ripple=scallop(x,side),ridge=.5+.5*Math.cos(x*1.4-z*1.7+phase);
      const sheet=.142+.063*lee+.045*ridge+.019*Math.sin(2.1*z+.9*x+phase)
                  +.092*ripple*t*t+.067*Math.exp(-3.7*Math.abs(z));
      const radius=.169+.102*ripple+.047*lee;
      const trim=.06+.024*Math.cos(z*3.1+phase+end);
      // The verge turns under into the timber, including at the peak, so
      // a player looking up never sees sky through the snow.
      const h=[sheet,sheet*.56,-.029+.083*ripple,-.068+.052*ripple][k];
      const height=lip===2?Math.min(-.049,h-.035):h-(lip===1?.061:0);
      const u=x+end*[.025,trim+.104,.014][lip];
      const d=z+side*[0,radius,radius*.93,.003][k];
      const shade=[.865,.732,.49,.34][k]*[1,.827,.536][lip];
      P.push(u,b.h+rise-Math.abs(z)*pitch+height,d);
      U.push((u+end*lip*.07)*.5,(z+side*k*.18)*.5);
      C.push(shade*(.893+.107*shade),shade*(.951+.049*shade),shade);
      if(i&&j){
        const a=j*nx+i;
        I.push(a-nx-1,a-1,a,a-nx-1,a,a-nx);
      }
    }
  }
  const load=new THREE.BufferGeometry();
  load.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  load.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  load.setIndex(I);load.computeVertexNormals();
  load.userData.roomRadiance=new Float32Array(C);
  put('snow',load,b.cx,0,b.cz,SNOWW,{ry:yaw});

  // A drip tapers twice. Bright opposing facets and a blue root give the ice
  // a distinct value against the dark timber using the existing color batch.
  function ice(f,u,top,out,len,r){
    const g=new THREE.CylinderGeometry(.004,r,len,5,2,true).rotateX(Math.PI);
    const p=g.attributes.position,rgb=[];
    const shift=(rand()-.5)*.035,rotation=rand()*6.28;
    for(let i=0;i<p.count;i++){
      const t=.5-p.getY(i)/len,band=Math.round(t*2);
      const radius=band===1?.69:1;
      p.setXYZ(i,p.getX(i)*radius+t*shift,p.getY(i),p.getZ(i)*radius+.017*t);
      const value=([.67,1.21,1.48][band])*(.94+.32*Math.cos((i%6)*2.513+rotation));
      rgb.push(value*(.45+t*.36),value*(.7+t*.21),value);
    }
    g.computeVertexNormals();g.userData.roomRadiance=new Float32Array(rgb);
    fput('plain',g,f,u,top-len/2,out,'#ffffff');
  }
  function drips(f,u,top,out,longest,slope){
    const n=3+Math.floor(rand()*4);
    for(let i=0;i<n;i++){
      const d=(i-(n-1)*.5)*.107+.033*Math.sin(i*5.1+u);
      const L=longest*(1-.98*Math.abs(i/(n-1)-.5))*(.39+rand()*.69);
      ice(f,u+d,top+d*slope,out+rand()*.016,L,.019+.014*rand());
    }
  }
  function festoon(f,width,top,out,drop){
    // Both eyelets mount to the face. Sample a catenary through their span.
    const n=Math.round(width/.36),gap=width/n;
    const a=width*width/(8*drop),edge=Math.cosh(width/(2*a));
    const dark='#3a3028';
    let last;
    for(let i=0;i<=n;i++){
      const u=i*gap-width/2,h=top+a*(Math.cosh(u/a)-edge);
      const [x,z]=fpoint(f,u,out),here=new THREE.Vector3(x,h,z);
      if(i)seg('metal',last,here,.017,dark);
      if(!i||i===n)fbox('metal',f,u,h,out-.052,.09,.088,.148,dark);
      else{
        fbox('metal',f,u,h-.035,out,.049,.081,.048,dark);
        const bulb=new THREE.IcosahedronGeometry(.056,0);
        const points=bulb.attributes.position;
        bulb.userData.hearthLight=Float32Array.from({length:points.count},(_,j)=>1.78-9*points.getY(j));
        fput('lamp',bulb,f,u,h-.109,out,i%4===2?'#ffb55e':'#ffdf92',{sy:1.36});
      }
      last=here;
    }
  }
  for(const f of facesOf(b)){
    if(!!f.nx===ridgeX){
      // The legacy cabin has a solid gable. Seat the verge boards under
      // the snow return and hang each catenary from a real timber tie.
      const edge=.6*ov;
      fbox('wood',f,0,b.h-.072,edge-.063,half*2,.169,.168,'#684335',{tu:2});
      for(const s of [-1,1]){
        const u=s*reach/2;
        // The native gable mesh is single-sided. Board the underside all
        // the way to the wall so the sky cannot show through the verge.
        fbox('wood',f,u,b.h+rise-reach*pitch*.5-.054,edge*.5,
          Math.hypot(reach,reach*pitch)+.052,.085,edge+.026,
          '#886246',{tu:2,rz:-s*Math.atan(pitch)});
        fbox('wood',f,u,b.h+rise-reach*pitch*.5-.093,edge-.033,
          Math.hypot(reach,reach*pitch)+.097,.183,.163,'#694930',{tu:2,rz:-s*Math.atan(pitch)});
      }
      if(b.i<=5 || b.i>=12)festoon(f,Math.min(3.83,f.W-.51),b.h-.06,edge+.14,.236);
      for(const s of [-1,1]){
        const u=s*(reach-.455);
        drips(f,u,b.h+rise-pitch*Math.abs(u)+.077,.6*ov+.086,.36,-s*pitch);
      }
    }else{
      // The cut rafters and fascia close the underside of the swept eave.
      fbox('wood',f,0,b.h-pitch*ov*.5-.052,ov*.5,
        f.W,.084,ov*Math.hypot(1,pitch)+.028,'#735036',{rx:Math.atan(pitch),tu:2});
      fbox('wood',f,0,y-.115,ov-.045,span*2,.176,.14,'#563a2a',{tu:2});
      const count=Math.max(3,Math.floor((span*2-.8)/.92));
      for(let j=0;j<=count;j++){
        const u=(j/count-.5)*(span*2-.78);
        fbox('wood',f,u,b.h-.097-pitch*ov*.5,ov*.5,.116,.184,ov*Math.hypot(1,pitch)+.103,
          '#89674b',{rx:Math.atan(pitch),tu:1.8});
      }
      const low=b.i>=12,host=b.i<=7&&f.nx*b.cx<0;
      if(host)festoon(f,f.W-.55,y-.125,ov+.087,.307);
      for(const s of [-1,1]){
        const u=s*(span-.61-rand()*.33);
        // Keep the radio huts' lowest ice above the 2.82 m clearance line.
        drips(f,u,y+.042,ov+.085,low ? .211 : host ? .32 : .58,0);
      }
      if(!low&&!host)drips(f,(rand()-.5)*1.25,y+.045,ov+.092,.38,0);
    }
  }
}

// A section through wind-packed snow. The lip rises just off the wall
// before settling into the walking surface. Each row shares the same
// world-aligned snow grain and contact shading, even round a corner.
function ridgeDriftMesh(path) {
  const profile=[[0,.79,.29],[.16,1,.49],[.31,.93,.66],[.57,.55,.79],[.83,.18,.74],[1,0,.79]];
  const n=profile.length, size=n*path.length;
  const geom=new THREE.BufferGeometry(),pos=new Float32Array(3*size),uv=new Float32Array(2*size);
  const light=new Float32Array(size),idx=[];
  for(let i=0;i<path.length;i++){
    const {x,z,dx,dz}=path[i];
    // Long lobes along the prevailing wind, crossed by smaller scallops.
    const swell=.54*Math.sin(.91*x+.66*z)+.31*Math.cos(2.07*z-1.54*x)+.15*Math.sin(4.5*x+4.9*z);
    // Smaller corrugations collect near the wall where the eddies slow.
    // Sample in world space to preserve the seam around corners.
    const crust=.64*Math.cos(5.31*x+3.04*z)+.36*Math.sin(11.7*z-9.3*x);
    const height=.291+.206*swell+.074*crust;
    const reach=.495+.155*swell+.081*crust;
    for(let j=0;j<n;j++){
      const [t,k,shade]=profile[j],r=.012+reach*t;
      const X=x+dx*r,Z=z+dz*r, a=i*n+j;
      const fine=Math.sin(9*X+3*Z)*Math.cos(6*Z-5*X);
      const y=height*k*(1+.141*fine)-.038;
      pos.set([X,y,Z],3*a);uv.set([X*.47,Z*.47],2*a);
      light[a]=shade*(.657+.059*fine);
      if(i&&j)idx.push(a-n-1,a-n,a-1,a-1,a-n,a);
    }
  }
  geom.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geom.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  geom.userData.hearthLight=light;
  put("snow",geom,0,0,0,"#d8e2f4");
}

// The legacy cabin is a closed footprint, so the bank wraps the four
// corners in a single sweep and never crosses a path between buildings.
function ridgeFoundation(b){
  const path=[];
  const faces=facesOf(b);
  for(const f of [faces[2],faces[0],faces[3],faces[1]]){
    const steps=Math.ceil(f.W/.174);
    for(let i=0;i<=steps;i++){
      const u=(i/steps-.5)*f.W,[x,z]=fpoint(f,u,0);
      path.push({x,z,dx:f.nx,dz:f.nz});
    }
    const [x,z]=fpoint(f,f.W*.5,0);
    for(let i=1;i<5;i++){
      const theta=i*Math.PI/10,c=Math.cos(theta),s=Math.sin(theta);
      path.push({x,z,dx:f.nx*c+f.tx*s,dz:f.nz*c+f.tz*s});
    }
  }
  path.push(path[0]);
  ridgeDriftMesh(path);
}

// A latched, boarded supply hatch above a stone sill. This occupies the
// existing blocked facade slot without suggesting a usable ground-level door.
function ridgeStorage(f,u){
  const dark='#624337',iron='#584c46',stain='#ae7958';
  const timber=(v,h,d,w,a,t,c,rz=0)=>
    kessaBoard(f,u+v,h,d,w,a,t,c,rz);
  const hardware=(v,h,d,w,a,t)=>fbox('metal',f,u+v,h,d,w,a,t,iron);
  // Offset the halves at their meeting rail. Keep the low wall visible.
  timber(0,1.66,.037,1.58,1.44,.087,dark);
  for(let j=-4;j<=4;j++)
    timber(j*.155,1.654,.096,.148,1.222,.058,j%2?stain:'#a26e52');
  for(const s of [-1,1]){
    timber(s*.741,1.663,.122,.112,1.47,.128,dark);
    timber(0,1.655+s*.657,.124,1.468,.105,.113,'#674530');
    for(const y of [1.255,2.054]){
      hardware(s*.579,y,.155,.302,.055,.036);
      hardware(s*.701,y,.205,.047,.104,.057);
    }
    timber(0,1.655,.182+.032*s,1.735,.111,.052,s>0?'#cfa57f':'#c99164',s*.706);
  }
  hardware(0,1.683,.252,.311,.077,.036);
  hardware(.049,1.611,.271,.083,.159,.048);
  fbox('metal',f,u+.049,1.58,.303,.142,.119,.052,'#b99b61');
  fbox('stone',f,u,.932,.122,1.801,.128,.374,'#929293',{tu:1.306});
  kessaSnowCap(f,u,.975,.204,1.755,.098,.276);
  // The hood slopes away from the wall, independently of the wall's yaw.
  for(const v of [-.633,.633])
    fbox('wood',f,u+v,2.354,.302,.087,.102,.713,dark,{rx:-.436});
  fbox('wood',f,u,2.522,.388,1.953,.101,.904,dark,{rx:.182});
  kessaSnowCap(f,u,2.537,.394,2.018,.177,.926,.184);
  // Keep the lamp and halo at the original map anchor.
  hardware(.95,2.237,.104,.094,.047,.238);
  fbox('lamp',f,u+.95,2.1,.18,.16,.235,.16,'#ffcf88');
  for(const y of [1.964,2.232])hardware(.95,y,.18,.205,.059,.202);
  for(const v of [.882,1.018])hardware(v,2.10,.269,.015,.231,.019);
}

// Build an actual ring of linked snowfields above the tree line. This
// follows the Ridge survey's layered relief without a panorama texture.
function kessaSummits(){
  const peaks=[];
  for(let i=0;i<18;i++){
    // Preserve all seven original mountain draws, in their original order.
    const angle=i*Math.PI/9+RND()*.2,r=103+RND()*24;
    const height=30+RND()*23,aspect=.84+RND()*.87;
    const slope=.69+RND()*.37,bearing=angle+1.18*(RND()-.5);
    peaks.push({x:Math.cos(angle)*r,z:Math.sin(angle)*r,height,aspect,
      slope,cs:Math.cos(bearing),sn:Math.sin(bearing),drift:(RND()-.5)*.34});
  }
  // Two steep buttresses frame the saddle beyond the lodge roofs. They
  // start outside the playable perimeter and consume no layout draws.
  for(const [x,z,height,drift] of [[29,-104,47,.21],[65,-90,46,-.17]]){
    peaks.push({x,z,height,aspect:1.17,slope:1.08,cs:.6,sn:-.8,drift});
  }
  const rand=rng32(16309),field=kessaSnowField(128,128,rand);
  const noise=(x,z,scale)=>field(x/(128*scale),z/(128*scale));
  const fade=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  // The outermost pines stand on the lower foothills. The peaks rise
  // within the winter sky rig’s dry-weather fog range.
  function elevation(x,z,r){
    const u=x+7.6*noise(x,z,14)+2.16*noise(x,z,4);
    const v=z+8.7*noise(z,-x,15)+1.98*noise(z,-x,4);
    let h=0;
    for(const peak of peaks){
      const dx=u-peak.x,dz=v-peak.z;
      const along=dx*peak.cs+dz*peak.sn;
      const cross=peak.aspect*(dz*peak.cs-dx*peak.sn);
      h=Math.max(h,peak.height+peak.drift*cross-peak.slope*Math.sqrt(along*along+cross*cross));
    }
    for(let s=15;s>1;s*=.49)h+=s*(.36-Math.abs(noise(u,v,s)))*.81;
    return (h+9)*fade((r-68)/37)*fade((159-r)/32)-.27;
  }
  const slices=640,bands=42,n=(slices+1)*(bands+1);
  const p=new Float32Array(3*n),uv=new Float32Array(2*n);
  const rgb=new Float32Array(3*n),indices=new Uint16Array(slices*bands*6);
  for(let i=0;i<slices;i++){
    const angle=i*Math.PI*2/slices;
    for(let j=0;j<=bands;j++){
      // Stay within a fifth of the nominal grid spacing to preserve
      // winding and close both rims below grade.
      const r=68+91*(j+(j>0&&j<bands ? .34*(rand()-.5) : 0))/bands;
      const a=angle+2.2*(rand()-.5)/slices;
      const x=r*Math.cos(a),z=r*Math.sin(a),k=i*(bands+1)+j;
      p[3*k]=x;p[3*k+1]=elevation(x,z,r);p[3*k+2]=z;
      if(j){
        const b=(i+1)*(bands+1)+j;
        const a=(i*bands+j-1)*6;
        indices[a]=k-1;indices[a+1]=b-1;indices[a+2]=k;
        indices[a+3]=b-1;indices[a+4]=b;indices[a+5]=k;
      }
    }
  }
  // Duplicate the first meridian for wrapped UVs. Share the normals
  // explicitly across this edge after reconstructing the surface.
  const last=slices*(bands+1);
  p.set(p.subarray(0,3*(bands+1)),3*last);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  g.setIndex(new THREE.BufferAttribute(indices,1));g.computeVertexNormals();
  const normal=g.attributes.normal,first=new THREE.Vector3(),end=new THREE.Vector3();
  for(let j=0;j<=bands;j++){
    first.fromBufferAttribute(normal,j).add(end.fromBufferAttribute(normal,last+j)).normalize();
    normal.setXYZ(j,first.x,first.y,first.z);
    normal.setXYZ(last+j,first.x,first.y,first.z);
  }
  const retention=new Float32Array(n);
  // Fresh powder collects on shelves and in cirques. Harder vertical
  // faces reveal bands of older, wind-polished schist.
  for(let k=0;k<n;k++){
    const x=p[3*k],y=p[3*k+1],z=p[3*k+2],up=g.attributes.normal.getY(k);
    const band=Math.sin(y*1.11+x*.31+z*.26);
    const crest=k%(bands+1);
    const cleft=crest&&crest<bands ? 2*y-p[(k-1)*3+1]-p[(k+1)*3+1] : 0;
    const shadow=.55+.45*fade(.5+.23*cleft);
    retention[k]=up-.59+.18*noise(x,z,1.3)+.068*band+.15*fade((y-22)/37);
    const light=shadow*(.64+.35*up+.09*band);
    uv[2*k]=Math.floor(k/(bands+1))/slices;uv[2*k+1]=crest/bands;
    rgb[3*k]=rgb[3*k+1]=rgb[3*k+2]=light;
  }
  // Interpolate the slope field on the ridge itself, then break up the
  // snow line at sub-triangle scale with runoff channels and rock strata.
  freightMaterial('kessaCliff',2048,512,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h),pixels=image.data;
    const field=kessaSnowField(256,128,rng32(12552)),chips=rng32(730);
    for(let y=0;y<h;y++){
      const v=1-(y+.5)/h,j=Math.floor(v*bands),dv=v*bands-j;
      for(let x=0;x<w;x++){
        const u=(x+.5)/w,i=Math.floor(u*slices),du=u*slices-i;
        const a=i*(bands+1)+j,b=a+bands+1;
        const slope=((1-du)*retention[a]+du*retention[b])*(1-dv)
          +((1-du)*retention[a+1]+du*retention[b+1])*dv;
        const rill=field(2*u+.003*v,v),ice=field(4*u,2*v),dust=field(7*u,3*v);
        const strata=Math.sin(152*v+4*rill+ice+Math.sin(u*314.1593));
        const chip=chips()-.5;
        const snow=fade((slope+.21*rill+.17*ice+.16*dust+.096*strata+.23*chip)/.045);
        const shade=(26*rill+24*ice+43*dust+19*strata+46*chip)*(1-.65*snow);
        const offset=4*(y*w+x);
        pixels[offset]=77+shade+157*snow;
        pixels[offset+1]=83+shade+157*snow;
        pixels[offset+2]=97+shade+153*snow;
        pixels[offset+3]=255;
      }
    }
    ctx.putImageData(image,0,0);
  },.69,0,.96);
  g.userData.roomRadiance=rgb;
  put('kessaCliff',g,0,0,0,'#ffffff');
}
