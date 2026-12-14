// Cosmetic windrows for the outdoor paving. A placement seed is independent of
// the baked scene seed. No runtime motion, physics, or ambient random source.
export function debris(colliders, seed = 0x27d4eb2d) {
  const rand=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const {sin,cos,PI,abs}=Math, tau=2*PI;
  const palette=tones=>tones.map(hex=>[16,8,0].map(k=>{
    const s=((hex>>k)&255)/255;
    return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
  }));
  const leafInk=palette([0xa56223,0xd99825,0xc08618,0xe6ae36,0xb35416,0x84502a,0x88812c]);
  const stoneInk=palette([0x6b6255,0xaba492,0x635950,0x756762,0x956d52,0xb29878]);
  const ground=colliders.filter(b=>b.min[1]<.25&&b.max[1]>.01);
  const grates=[[2.05,7.91],[-1.75,-4.1],[-1.75,-12.55]];
  const placed=[], packed=[];
  function accept(x,z,r) {
    if(abs(x)+r>12.42||z-r< -18.25||z+r>12.86)return false;
    if((x-r< -3.35&&z+r> -4.12)||(x+r>4.28&&z+r> -9.12))return false;
    if(abs(x+2.83)<r+.055||abs(x-3.47)<r+.055)return false;
    for(const [u,v] of grates)if(abs(x-u)<r+.38&&abs(z-v)<r+.26)return false;
    for(const {min,max} of ground)if(x+r>min[0]&&x-r<max[0]&&z+r>min[2]&&z-r<max[2])return false;
    for(const [u,v,w] of placed)if((u-x)**2+(v-z)**2<(r+w)**2)return false;
    placed.push([x,z,r]);return true;
  }
  // The packed output contains position triples, a face normal, and linear RGB.
  function face(a,b,c,ink,k) {
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const i=c[0]-a[0],j=c[1]-a[1],l=c[2]-a[2];
    const nx=y*l-z*j,ny=z*i-x*l,nz=x*j-y*i,n=Math.hypot(nx,ny,nz);
    packed.push(...a,...b,...c,nx/n,ny/n,nz/n,ink[0]*k,ink[1]*k,ink[2]*k);
  }
  const blade=[
    [0,-.32],[-.34,-.43],[-.24,-.22],[-.59,-.04],[-.26,.05],[-.35,.34],
    [-.12,.26],[0,.64],[.12,.26],[.35,.34],[.26,.05],[.59,-.04],[.24,-.22],[.34,-.43]
  ];
  function place(x,z,leaf,turn){
    const size=leaf?.052+.063*rand():.011+.041*rand()**2;
    if(!accept(x,z,size*.76))return;
    const palette=leaf?leafInk:stoneInk,ink=palette[Math.floor(rand()*palette.length)];
    const u=cos(turn)*size,v=sin(turn)*size;
    const p=(a,b,h)=>[x+a*u-b*v,.0038+h*size,z+a*v+b*u];
    const rim=[];
    if(leaf){
      const curl=rand()*.39;
      for(const [a,b] of blade)rim.push(p(a*(.85+.19*rand()),b,.016+curl*b*b+rand()*.031));
      face(p(-.022,-.23,.055),p(.024,-.23,.055),p(0,-.69,.035),ink,.42);
    }else{
      for(let i=0;i<5;i++){
        const t=-i*tau/5;
        rim.push(p(cos(t)*(.4+.25*rand()),sin(t)*(.24+.21*rand()),-.09));
      }
    }
    const mid=p(.06,0,leaf?.113:.26+rand()*.33);
    for(let i=0;i<rim.length;i++)
      face(mid,rim[i],rim[(i+1)%rim.length],ink,(leaf?.72:.53)+.26*rand()+(i%3)*.056);
  }
  // Plane tree, workshop threshold, lee of the crates, drain catches, quay.
  // Elliptical eddies have a dense core and a thin scatter of outliers.
  const clusters=[
    [3.92,8,.43,1.39,37],[3.09,6.3,.36,1.47,24],[2.61,8.1,.47,.67,17],
    [3.96,3.75,.35,1.4,15],[-2.35,6.64,.36,1.01,24],[-3.08,5.47,.23,.67,14],
    [-3.07,2.28,.24,.77,12],[-2.45,1.67,.37,.79,13],[-3.04,-.39,.21,1.23,12],
    [-2.23,-3.35,.34,.66,14],[3.92,-1.91,.31,.84,11],[3.09,-3.6,.31,.89,8],
    [-1.38,-4.4,.55,.4,12],[-4.98,-4.42,1.2,.28,10],[-8,-4.38,.82,.25,13],
    [5.1,-9.48,1.3,.39,10],[-4.1,-17.99,1.05,.19,8],[2.61,-15.88,1.42,.23,9],
    [-2.04,-12.06,.52,.36,7],[1.5,11.93,1,.47,7]
  ];
  for(const [cx,cz,rx,rz,count] of clusters) {
    const sweep=rand()*tau;
    for(let i=0;i<count*2;i++){
      const a=rand()*tau,d=rand()**.79*(rand()<.88?1:1.94);
      const x=cx+cos(a)*rx*d,z=cz+sin(a)*rz*d;
      place(x,z,i<count,sweep+rand()*2.15+a*.17);
    }
  }
  return Float32Array.from(packed);
}

if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  self.onmessage=({data})=>{
    const tris=debris(data);
    self.postMessage(tris,[tris.buffer]);
  };
}
