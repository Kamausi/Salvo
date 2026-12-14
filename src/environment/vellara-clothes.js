// Stray garments above the market. Warp the panels before sewing, so the
// placket, stripes and piping follow the same folds as the cotton beneath.
function vellaraGarment(f,floor,style,seed){
  const rand=rng32(seed),phase=2*Math.PI*rand(),cotton="vellaraDuck";
  const {sin,cos,PI}=Math,sq=x=>x*x;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const mirror=rand()<.5?-1:1;
  freightMaterial(cotton,512,256,vellaraDuck,.31,0,.91);
  function put(g,tint,mat=cotton){
    fput(mat,g,f,0,floor,0,tint);
  }
  // The asymmetric pull runs across the grain. Fine puckers gather at
  // the sides, with dark valleys visible even in covered rooms.
  function panel(nx,nz,at,col,striped=false){
    const g=new THREE.PlaneGeometry(1,1,nx,nz);
    const {position:p,uv}=g.attributes,light=g.userData.roomRadiance=[];
    for(let j=0,k=0;j<=nz;j++)for(let i=0;i<=nx;i++,k++){
      const s=i/nx,t=j/nz,[x,y,z,gain=1]=at(2*s-1,t);
      p.setXYZ(k,x,y,z);
      uv.setXY(k,.02+.96*s,.986-.742*t);
      const shade=gain*(.55+.72*clamp(35*y))*(striped&&i%4===1?.56:1);
      light.push(shade*1.32,shade*1.13,shade);
    }
    g.computeVertexNormals();
    put(g,col);
  }
  function stitch(n,sample,r,tint){
    const pts=Array.from({length:n+1},(_,i)=>{
      const [x,y,z]=sample(i/n);
      return new THREE.Vector3(x,y+.0007,z);
    });
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),n,r,4),tint,"plain");
  }
  function button(p,r){
    fput("plain",new THREE.CylinderGeometry(r,r,.0032,10),f,p[0],floor+p[1]+.003,p[2],"#e9d2a4");
  }
  function crumple(a,t){
    const fold=sin(9*a+12*t+1.7*cos(t*9+phase)+phase);
    const bunch=cos(23*t-4*a+.82*sin(13*a+phase));
    return .016+.008*fold+.006*bunch+.005*sin(42*t+13*a)**2+
      .028*Math.exp(-sq((t-.48+.21*a+.038*cos(8*a+phase))*22));
  }
  function relief(a,t){
    return .004+(.027+crumple(a,t))*Math.sqrt(Math.max(0,1-a**8))*
      Math.min(1,13*t,13*(1-t));
  }
  if(style==="shirt"){
    const striped=rand()<.63;
    const tint=striped?"#a1b4bf":"#f0e0c6",piping=striped?"#8294a4":"#c6ae8c";
    function body(a,t){
      const neck=Math.max(0,1-2.9*Math.abs(a));
      const w=.186+.021*sin(t*8+phase)+.008*cos(31*t+phase);
      return [a*w+.026*sin(5*t+phase),relief(a,t)*.78,-.329+.643*t+.075*neck*(1-t)**6+
        .013*sin(9*a+phase)+.012*cos(13*t+4*a)];
    }
    panel(64,38,body,tint,striped);
    // Fold one sleeve over the chest. The other gathers beside the hip.
    for(const side of [-1,1]){
      const cross=side===mirror;
      function sleeve(a,t){
        const x=.158+.099*sin(t*(cross?3.45:2.62))-.013*t;
        const z=-.221+.471*t;
        const w=.065-.027*t;
        const drift=cross?.097*t**3:0;
        const shift=.034*sin(phase+5*(z+.31)/.61);
        const bend=cross?clamp((t-.55)*3.8):clamp((t-.72)*2.7);
        const lift=cross?.047*bend:0;
        return [shift+side*(x-drift)+a*w*(1-.49*bend),
          .002+.72*relief(a,t)+lift+.014*(1-t)**5,
          z+side*a*w*bend+.009*sin(t*21+phase)-(cross?.14*t**4:0)];
      }
      panel(24,25,sleeve,tint,striped);
      for(const t of [.86,.88,.97])stitch(10,k=>sleeve(2*k-1,t),.0013,piping);
      button(sleeve(.24*side,.918),.0054);
    }
    panel(6,38,(s,t)=>{
      const [x,y,z]=body(.069*s,.13+.86*t);
      return [x,y+.003,z];
    },piping);
    for(const side of [-1,1]){
      stitch(31,t=>body(side*.052,.13+.86*t),.0014,tint);
      // Triangular collar points slope into the neck opening.
      panel(9,12,(a,t)=>{
        const s=(a+1)/2;
        const [x,y,z]=body(side*(.253+.074*t)+a*(.243-.218*t),.024+.223*t);
        return [x,y+.006+(.032+.01*s)*(1-t),z+.025*a*side,1+.15*t];
      },"#f6e7c9");
    }
    for(let i=0;i<5;i++)button(body(0,.267+i*.143),.0062);
    stitch(28,k=>body(2*k-1,.97),.0014,piping);
  }else if(style==="trousers"){
    const wool=rand()<.5?"#635749":"#415265",seam="#8b755c";
    function waist(a,t){
      return [.181*a+.034*mirror*cos(3*t),relief(a,t),-.36+.269*t+.034*a*mirror+.007*cos(11*a+phase)];
    }
    panel(28,15,waist,wool);
    for(const side of [-1,1]){
      function leg(a,t){
        const bend=side===mirror,angle=sin(4*t+phase);
        const dx=side*(.088+.018*angle-(bend?.191*t**2:0));
        return [dx+a*(.092-.018*t)+.017*sin(9*t),relief(a,t)+
          (bend?.007+.036*clamp(t*2-.48):0)+.009*cos(t*13)**2,
          -.177+.517*t+(bend?.043*a*t*side-.071*t**3:0)+.014*sin(4*a+t*10)];
      }
      panel(13,26,leg,wool);
      stitch(19,t=>leg(.78*side,t),.0016,seam);
      stitch(10,s=>leg(2*s-1,.956),.0021,seam);
      stitch(10,t=>waist((.44+.46*t)*side,.21+.23*t),.003,seam);
    }
    for(const t of [.065,.194])stitch(20,k=>waist(2*k-1,t),.0018,seam);
    for(const a of [-.72,-.23,.23,.72])
      stitch(6,t=>waist(a,.035+t*.199),.0061,seam);
    button(waist(.045,.123),.0081);
  }else{
    const wool=rand()<.6?"#aa5034":"#577269",thread="#e8c692";
    function scarf(a,t){
      const x=.091*sin(7*t+phase)+.016*cos(17*t+phase);
      return [x+.081*a,.66*relief(a,t)+.011*sin(17*t+phase)**2,
        -.33+.66*t+.029*a*cos(6*t+phase)+.009*cos(a*5),.86+.23*cos(12*a-6*t)];
    }
    panel(24,44,scarf,wool);
    for(const side of [-1,1]){
      for(const band of [.61,.72])
        panel(2,44,(a,t)=>{
          const [x,y,z]=scarf(side*band+.025*a,t);
          return [x,y+.002,z];
        },thread);
      for(let i=0;i<21;i++){
        const [x,y,z]=scarf(-.96+.096*i,side<0?0:1);
        const len=.019+.009*rand();
        stitch(4,t=>[x+.005*sin(9*t),y*(1-t)+.002,t*side*len+z],.002,i%3?wool:thread);
      }
    }
  }
}
