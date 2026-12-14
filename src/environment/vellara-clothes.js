// Dropped civilian clothing. Sew onto the displaced cloth, so trims and
// closures follow the folds even where a sleeve doubles back over the shirt.
function vellaraGarment(f,floor,style,seed){
  const rand=rng32(seed),phase=2*Math.PI*rand(),mirror=rand()<.5?-1:1;
  const {sin,cos,PI,abs,max,min,exp}=Math,cotton="vellaraDuck";
  const clamp=x=>max(0,min(1,x)),bell=x=>exp(-x*x);
  freightMaterial(cotton,1024,512,vellaraDuck,.31,0,.91);
  // Local, centimetre-spaced cloth heights. Each new piece settles onto
  // the previous pieces. The same field shades creases and overlaps.
  const stride=96,mid=stride/2,field=new Float32Array(stride*stride),layers=[];
  const cell=(x,z)=>Math.round(mid+100*x)+stride*Math.round(mid+100*z);
  function support(x,z){
    const u=mid+100*x,v=mid+100*z,i=Math.floor(u),j=Math.floor(v);
    const s=u-i,t=v-j,k=i+j*stride;
    return (1-t)*((1-s)*field[k]+s*field[k+1])+t*((1-s)*field[k+stride]+s*field[k+stride+1]);
  }
  function panel(nx,nz,at,col,{stripe=false,layer=false,trim=false}={}){
    const g=new THREE.PlaneGeometry(1,1,nx,nz);
    const {position:p,uv}=g.attributes,light=g.userData.roomRadiance=[];
    for(let j=0,k=0;j<=nz;j++)for(let i=0;i<=nx;i++,k++){
      const s=i/nx,t=j/nz,[x,y,z,gain=1]=at(2*s-1,t);
      const below=layer?support(x,z):0;
      p.setXYZ(k,x,layer?max(y,below+.003+.52*y):y,z);
      uv.setXY(k,.02+.96*s,.986-.742*t);
      const shade=gain*(stripe&&i%4===1?.58:1);
      light.push(shade*1.32,shade*1.13,shade);
    }
    // Stamp a sloping shoulder around each sample to bridge gaps between
    // vertices. Do this only after draping the entire panel.
    if(!trim)for(let k=0;k<p.count;k++){
      const c=cell(p.getX(k),p.getZ(k)),y=p.getY(k);
      for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
        const q=c+i+stride*j;
        field[q]=max(field[q],y-.004*(i*i+j*j));
      }
    }
    g.computeVertexNormals();
    layers.push({g,col});
    // A turned seam gives draped cuffs and collars a dark underside.
    if(layer){
      const border=[];
      for(let i=0;i<nx;i++)border.push(i);
      for(let j=0;j<nz;j++)border.push((j+1)*(nx+1)-1);
      for(let i=0;i<nx;i++)border.push(p.count-1-i);
      for(let j=nz;j>0;j--)border.push(j*(nx+1));
      border.push(0);
      const rim=new THREE.PlaneGeometry(1,1,border.length-1,1);
      const {position:r,uv:u}=rim.attributes,shade=rim.userData.roomRadiance=[];
      for(let i=0;i<r.count;i++){
        const k=border[i%border.length],top=i>=border.length;
        r.setXYZ(i,p.getX(k),top?p.getY(k):max(.001,p.getY(k)-.026),p.getZ(k));
        u.setXY(i,uv.getX(k),uv.getY(k)-(top?0:.01));
        shade.push(...(top?[.97,.87,.84]:[.4,.35,.33]));
      }
      rim.computeVertexNormals();
      layers.push({g:rim,col});
    }
    // Sample the exact triangle under a button or seam, including drape.
    return (a,t)=>{
      const u=(a+1)*.5*nx,v=t*nz,i=min(nx-1,Math.floor(u)),j=min(nz-1,Math.floor(v));
      const s=u-i,r=v-j,k=j*(nx+1)+i,flip=s+r>1;
      const h=flip?k+nx+2:k,b=k+1,d=k+nx+1;
      const w=flip?1-r:s,q=flip?1-s:r;
      return [0,1,2].map(c=>p.array[3*h+c]*(1-w-q)+p.array[3*b+c]*w+p.array[3*d+c]*q);
    };
  }
  function stitch(n,sample,r,tint){
    const pts=Array.from({length:n+1},(_,i)=>{
      const [x,y,z]=sample(i/n);
      return new THREE.Vector3(x,y+.0007,z);
    });
    fput("plain",new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),n,r,4),f,0,floor,0,tint);
  }
  function button([x,y,z],r,col="#dccdb3"){
    fput("plain",new THREE.CylinderGeometry(r,r,.0032,10),f,x,floor+y+.002,z,col);
  }
  // Broad rolls along the grain intersect sharper pinches at an elbow,
  // knee or twist. Recess the slack cloth on the inside of each pinch.
  function fold(a,t,bend,hand){
    const v=t-bend+.135*hand*a+.027*sin(4*a+phase);
    const roll=sin(6*a+2*cos(7*t+phase)+phase);
    const crease=bell(17*v)-.42*bell(20*(v+.07))+.6*bell(24*(v-.1));
    const pull=bell(4*(a-.46*sin(6*t+phase)))*(.7+.3*cos(17*t));
    return .029+.011*roll+.024*crease+.026*pull+
      .005*cos(13*a+18*t+phase)+.004*cos(35*t+7*a+2*roll);
  }
  const edge=(a,t)=>Math.sqrt(max(0,1-a**6))*min(1,t*14,(1-t)*14);
  if(style==="shirt"){
    const stripe=rand()<.63,tint=stripe?"#acbdc8":"#f3e6cf",piping=stripe?"#8294a4":"#c6ae8c";
    const chest=panel(64,44,(a,t)=>{
      const neck=bell(3.8*a)*(1-t)**4;
      const waist=.185+.021*sin(8*t+phase)+.01*cos(22*t+phase)-.03*t**5-.044*(1-t)**9;
      const x=a*waist+.028*sin(5*t+phase);
      const tuck=.02*bell(9*(t-.16+.09*a))*(1+sin(32*a+phase))*.5;
      const y=.003+edge(a,t)*(.88*fold(a,t,.66,mirror)+tuck);
      return [x,y,-.327+.63*t+.049*neck+.011*cos(7*a+phase)+.033*a*mirror*t+.012*t*t*sin(4*a+phase),1-.52*neck];
    },tint,{stripe});
    const neckX=.028*sin(.16+phase);
    // The shadowed inside of the back yoke is visible through the neck.
    panel(12,6,(a,t)=>[neckX+.069*a,.002+.016*edge(a,t),-.331+.099*t,.55],tint,{trim:true});
    const collar=panel(20,6,(a,t)=>{
      const rise=1-.72*a*a;
      return [neckX+.08*a,.005+(.048+.012*rise)*t**.75,
        -.337+.041*a*a+.041*t,.52+.47*t];
    },tint,{layer:true});
    stitch(20,k=>collar(2*k-1,.95),.0011,piping);
    const placket=panel(4,43,(s,t)=>{
      const [x,y,z]=chest(.069*s,.111+.87*t);
      return [x,y+.0035-.001*s*s,z];
    },tint,{stripe});
    for(const side of [-1,1]){
      stitch(43,t=>placket(side*.84,t),.00095,piping);
      // The leaf turns down over a raised collar stand.
      const leaf=panel(10,12,(a,t)=>{
        const u=side*(.236+.113*t)+a*(.213-.178*t);
        const x=.184*u+neckX,z=-.311+.12*t+.011*a*side;
        return [x,.009+.037*(1-t**1.6)+.012*a*side*(1-t),z,1-.13*side*a];
      },tint,{trim:true,layer:true});
      stitch(12,t=>leaf(.91*side,t),.001,piping);
    }
    for(let i=0;i<5;i++)button(placket(0,.148+i*.184),.0062);
    stitch(46,k=>chest(2*k-1,.975),.0011,piping);
    for(const side of [-1,1]){
      const cross=side===mirror,reach=.139+.081*rand(),elbow=.49+.073*rand();
      const sleeve=panel(18,34,(a,t)=>{
        const arc=sin(PI*t*.84),turn=clamp((t-elbow)/(1-elbow));
        const x=.123+.101*arc-(cross?reach*turn*turn:.071*t*t);
        const w=.065-.018*t+.006*cos(19*t+phase);
        const y=.003+edge(a,t)*.87*fold(a,t,elbow,side);
        return [side*x+a*w*(1-(cross?.77:.2)*turn),y,
          -.295+.517*t+.021*a*a*(1-t)**6+(cross?turn*(.053*a*side-.156*t):.015*a*side*t)+.008*sin(18*t+phase)];
      },tint,{stripe,layer:true});
      for(const t of [.86,.88,.986])stitch(16,k=>sleeve(2*k-1,t),.0012,piping);
      button(sleeve(.24*side,.923),.0054);
    }
  }else if(style==="trousers"){
    const dark=rand()<.5,wool=dark?"#766454":"#596574",seam=dark?"#54483e":"#434f5b";
    const bend=.41+.16*rand(),reach=.155+.061*rand();
    for(const side of [-mirror,mirror]){
      const cross=side===mirror;
      const leg=panel(20,36,(a,t)=>{
        const knee=bell(5*(t-bend)),turn=clamp((t-bend+.25)*1.47);
        const x=side*(.066+(cross?.025:.003)*knee+.01*sin(8*t+phase)-(cross?reach*turn**2:0));
        const w=.096-.014*t+.008*cos(13*t+phase);
        const y=.003+edge(a,t)*fold(a,t,bend,side)+.02*knee*(1-a*a);
        return [x+a*w,y,-.159+.525*t+.012*cos(3*a+phase)+
          (cross?.057*a*side*turn-.086*t**3:-.024*a*side*t)];
      },wool,{layer:cross});
      stitch(36,t=>leg(.79*side,t),.0014,seam);
      for(const t of [.924,.98])stitch(20,k=>leg(2*k-1,t),.0015,seam);
    }
    const waist=panel(34,21,(a,t)=>{
      const w=.16+.016*sin(4*t+phase)-.029*t*t;
      return [w*a+.023*mirror*cos(3*t),.003+.87*edge(a,t)*fold(a,t,.63,mirror),
        -.365+.277*t+.033*a*mirror+.006*cos(11*a+phase)+.021*t*t*cos(4*a+phase)];
    },wool,{layer:true});
    for(const side of [-1,1])stitch(12,t=>waist((.44+.46*t)*side,.21+.23*t),.0025,seam);
    for(const t of [.05,.204])stitch(34,k=>waist(2*k-1,t),.0017,seam);
    for(const a of [-.72,-.23,.23,.72])
      stitch(8,t=>waist(a,.035+t*.202),.0052,wool);
    stitch(14,t=>waist(.09-.11*t**4,.18+.46*t),.0016,seam);
    button(waist(.045,.123),.0081,"#af9467");
  }else{
    const wool=rand()<.6?"#a65342":"#637c70",thread="#d8b382";
    const knot=.36+.23*rand();
    const scarf=panel(28,50,(a,t)=>{
      const turn=bell(8*(t-knot)),x=.078*sin(8*t+phase)+.014*cos(17*t+phase);
      const w=.094+.012*cos(13*t+phase)-.047*turn;
      const y=.003+edge(a,t)*(fold(a,t,knot,mirror)+.039*turn*(1+.7*a*mirror));
      return [x+w*a,y,-.321+.642*t-.019*a*cos(8*t+phase)+.005*cos(a*5+phase),
        .86+.19*cos(12*a-6*t)];
    },wool);
    for(const side of [-1,1]){
      for(const band of [.54,.68])
        panel(2,50,(a,t)=>{
          const [x,y,z]=scarf(side*band+.027*a,t);
          return [x,y+.0015,z];
        },thread,{trim:true});
      for(let i=0;i<25;i++){
        const a=(i-12)*.079,[x,y,z]=scarf(a,side<0?0:1);
        const len=.019+.021*rand(),kink=rand()*6.28,pull=.012*a+.014*(rand()-.5);
        stitch(6,t=>[x+pull*t+.004*sin(7*t+kink)*t,y+.002*sin(PI*t)**2,
          z+side*len*t],.0016,abs(abs(a)-.61)<.1?thread:wool);
      }
    }
  }
  const neighbors=[-3,3,-3*stride,3*stride];
  for(const {g,col} of layers){
    const p=g.attributes.position,light=g.userData.roomRadiance;
    for(let k=0;k<p.count;k++){
      const c=cell(p.getX(k),p.getZ(k)),y=p.getY(k);
      let shade=0;
      for(const d of neighbors)shade+=clamp((field[c+d]-y)*22);
      const gain=(.49+.83*clamp(34*y))*(1-.175*shade);
      for(let i=k*3;i<k*3+3;i++)light[i]*=gain;
    }
    fput(cotton,g,f,0,floor,0,col);
  }
}
