// Cosmetic windrows for the outdoor paving. A placement seed is independent of
// the baked scene seed. No runtime motion, physics, or ambient random source.
export const faceStride=16;
export const litterBlade=[
  [0,-.31],[-.43,-.41],[-.365,-.16],[-.635,-.08],[-.59,.134],[-.267,.196],
  [-.213,.352],[0,.65],[.198,.334],[.25,.21],[.6,.143],[.61,-.105],[.317,-.14],[.412,-.397]
];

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
  const leafInk=palette([0xb87129,0xda9b46,0xc19848,0xe5b352,0x994627,0x824d22,0x94883d]);
  const ochre=palette([0xce8244,0xd7b76a,0xe7c78c,0xefbc52,0xdd9a40,0x95623c,0xe5c67c]);
  const twigInk=palette([0x7f4d2e,0xa68958,0x685139,0x876337]);
  const stoneInk=palette([0x6b6255,0xaba492,0x635950,0x756762,0x956d52,0xb29878]);
  const ground=colliders.filter(b=>b.min[1]<.25&&b.max[1]>.01);
  const grates=[[2.05,7.91],[-1.75,-4.1],[-1.75,-12.55]];
  // Index footprints in 25 cm squares. The yard spans fewer than 128
  // columns, so adjacent squares never alias across a row boundary.
  const cells=new Map(),packed=[];
  const cell=(x,z)=>x+128*z;
  function accept(x,z,r,drift=false) {
    if(abs(x)+r>12.42||z-r< -18.25||z+r>12.86)return false;
    if((x-r< -3.35&&z+r> -4.12)||(x+r>4.28&&z+r> -9.12))return false;
    if(!drift&&(abs(x+2.83)<r+.055||abs(x-3.47)<r+.055))return false;
    if(abs(x-3.86)<r+.48&&abs(z-8)<r+.58)return false;
    for(const [u,v] of grates)if(abs(x-u)<r+.38&&abs(z-v)<r+.26)return false;
    for(const {min,max} of ground)if(x+r>min[0]&&x-r<max[0]&&z+r>min[2]&&z-r<max[2])return false;
    // The dry windrows overlap at the tips and lift their curled edges.
    const padding=drift ? .58 : 1;
    const l=Math.floor((x-r)*4),h=Math.floor((x+r)*4);
    const t=Math.floor((z-r)*4),b=Math.floor((z+r)*4);
    for(let j=t;j<=b;j++)for(let i=l;i<=h;i++){
      const near=cells.get(cell(i,j));
      if(near)for(const [u,v,w] of near)if((u-x)**2+(v-z)**2<(padding*(r+w))**2)return false;
    }
    const item=[x,z,r];
    for(let j=t;j<=b;j++)for(let i=l;i<=h;i++){
      const key=cell(i,j);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(item);
    }
    return true;
  }
  // Per face: XYZ triples, face normal, linear RGB and the corresponding
  // blade-edge index for the vein pattern. Negative means stone or twig.
  function face(a,b,c,ink,k,edge=-1) {
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const i=c[0]-a[0],j=c[1]-a[1],l=c[2]-a[2];
    const nx=y*l-z*j,ny=z*i-x*l,nz=x*j-y*i,n=Math.hypot(nx,ny,nz);
    packed.push(...a,...b,...c,nx/n,ny/n,nz/n,ink[0]*k,ink[1]*k,ink[2]*k,edge);
  }
  // The painted lane marker sits 6.5 mm above the quayside stones.
  const floorHeight=(x,r)=>abs(x+2.83)<.043+r||abs(x-3.47)<.043+r ? .0071 : .0009;
  function place(x,z,leaf,turn,drift=false){
    const size=leaf ? (drift ? .058+.108*rand() : .052+.063*rand()) : .011+.041*rand()**2;
    if(!accept(x,z,size*.76,drift))return;
    const palette=leaf?(drift?ochre:leafInk):stoneInk,ink=palette[Math.floor(rand()*palette.length)];
    const u=cos(turn)*size,v=sin(turn)*size;
    const y=floorHeight(x,size*.65);
    const p=(a,b,h)=>[x+a*u-b*v,y+h*size,z+a*v+b*u];
    const rim=[];
    if(leaf){
      // Parched lobes twist up and in. At the petiole the blade always
      // rests against the paving, even on the paint by the crate tracks.
      const curl=rand(),cupped=curl>.19;
      for(const [a,b] of litterBlade){
        const r=rand(),noise=rand();
        const bent=cupped?(a*a+.78*b*b)*curl*.92*(1+a*cos(turn)*.35):.12*b*b;
        const w=1-.64*curl*Math.abs(a);
        rim.push(p(a*(.759+.31*r)*w,b*(.806+.216*noise),bent*(.78+.45*r)+noise*.033));
      }
      rim[0]=p(0,-.31,.006);
      face(rim[0],p(.044,-.321,.035),p(.094*curl,-.693,.015),ink,.42);
    }else{
      for(let i=0;i<5;i++){
        const t=-i*tau/5;
        rim.push(p(cos(t)*(.4+.25*rand()),sin(t)*(.24+.21*rand()),-.09));
      }
    }
    const mid=p(.03,0,leaf ? .031 : .26+rand()*.33);
    for(let i=0;i<rim.length;i++)
      face(mid,rim[i],rim[(i+1)%rim.length],ink,(leaf ? .8 : .53)+.26*rand()+(i%3)*.056,leaf?i:-1);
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
  // The long edges of the plinth, racks and tree well catch dried leaves
  // and splinters. Keep these narrow trails separate from the older drifts.
  function fragment(x,z,a){
    const length=.016+.101*rand()**2,twig=length>.064;
    const width=twig ? .002+.003*rand() : length*(.17+.33*rand());
    if(!accept(x,z,.54*length,true))return;
    const ink=twig?twigInk:rand()<.5?leafInk:ochre,color=ink[Math.floor(rand()*ink.length)];
    const y=floorHeight(x,length*.5);
    const u=cos(a),v=sin(a);
    const p=(t,w,h)=>[x+u*t*length-v*w*width,y+width*h,z+v*t*length+u*w*width];
    const left=p(-.49,.29,.34),right=p(.48,.54,.22),mid=p(.06,-.4,.76);
    face(left,right,mid,color,.91);
    face(left,mid,p(.03,-.84,0),color,.62);
    face(mid,right,p(.45,-.28,0),color,.72);
  }
  const drifts=[
    [-3.16,7.75,-3.26,9.31,.26,49],[-2.48,6.89,-2.48,7.85,.18,41],
    [-3.25,7.802,-2.47,7.95,.159,56],[-2.41,7.68,-2.38,6.35,.37,73],
    [-2.97,8.74,-2.14,7.76,.235,37],[-2.88,5.03,-2.69,6.11,.24,35],
    [-3.13,5.23,-3.12,6.73,.18,46],[-2.54,8.12,-1.67,8.91,.43,19],
    [-3.18,2.68,-2.4,5.42,.48,33],[-3.12,.41,-3.13,2.22,.136,32],
    [3.22,6.89,3.27,7.84,.294,26],[3.18,8.55,4.19,8.77,.269,16],
    [1.69,8.34,2.61,8.06,.245,14],[3.86,2.21,4.04,5.82,.24,21],
    [-2.34,-2.19,-2.37,-3.68,.124,22],[-3.27,-4.24,-5.41,-4.26,.19,16]
  ];
  for(const [x,z,x1,z1,spread,n] of drifts){
    const heading=Math.atan2(z1-z,x1-x);
    for(let j=0;j<n*3;j++){
      const t=rand(),jitter=rand()*2-1,k=spread*jitter*(.27+.73*jitter*jitter);
      const u=x+t*(x1-x)-sin(heading)*k,v=z+t*(z1-z)+cos(heading)*k;
      const angle=heading+rand()*4.63;
      if(j<n)place(u,v,true,angle,true);else fragment(u,v,angle);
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
