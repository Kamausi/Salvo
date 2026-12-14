// Coat check at the pensione. Keep the whole rail in the caller's wall batch.
// The folds are at rest under gravity. The collar takes the weight at one peg.
function vellaraCoatRail(f,u,floor,seed){
  const rnd=rng32(seed),pi=Math.PI,tau=2*pi;
  const blue=rnd()<.5,phase=rnd()*tau,sway=(rnd()-.5)*.039;
  const wool=blue?"#526679":"#69674c",edge=blue?"#394956":"#49432f";
  const seam=blue?"#788492":"#908368",brass="#bc8d4f",bronze="#835530";
  const neck=-.199,hat=.276,drop=1.196+.063*rnd();
  // Same unprinted weave as the supper cloth. No new painter or draw layer.
  freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
  function put(m,g,color,x=0,y=0,z=0,o){
    fput(m,g,f,u+x,floor+y,z,color,o);
  }
  function cord(points,r,c,m="plain",segments=points.length-1){
    const curve=new THREE.CatmullRomCurve3(points.map(([x,y,z])=>new THREE.Vector3(x,y,z)));
    put(m,new THREE.TubeGeometry(curve,segments,r,4,false),c);
  }
  // Use a common sampler for the fabric, piping and applied trim, so a seed
  // changing a fold cannot detach its seam. Last coordinate is local occlusion.
  function drape(cols,rows,sample,color,wrap=false){
    const g=new THREE.PlaneGeometry(1,1,cols,rows);
    const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const a=i%(cols+1)/cols,t=Math.floor(i/(cols+1))/rows;
      const [x,y,z,k]=sample(a,t);
      p.setXYZ(i,x,y,z);
      uv.setXY(i,.018+a*.964,.974-.724*t);
      shade[i]=k;
    }
    g.computeVertexNormals();
    if(wrap){
      const v=new THREE.Vector3(),n=g.attributes.normal;
      for(let j=0;j<=rows;j++){
        const first=j*(cols+1),last=first+cols;
        v.fromBufferAttribute(n,first).add(new THREE.Vector3().fromBufferAttribute(n,last)).normalize();
        n.setXYZ(first,v.x,v.y,v.z);n.setXYZ(last,v.x,v.y,v.z);
      }
    }
    put("vellaraDuck",g,color);
  }

  // Stained oak, with rounded ends, a dark return against the plaster, and
  // distinct areas of occlusion behind the clothes and hook escutcheons.
  const pegs=[-.426,neck,.037,hat,.468],rail=1.791;
  const board=new THREE.BoxGeometry(1.048,.129,.031,36,3,1);
  const {position:p,uv}=board.attributes,ao=board.userData.hearthLight=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const corner=Math.min(1,(y/.065)**2+Math.abs(z/.016)**4*.17);
    p.setX(i,x-Math.sign(x)*.031*corner*Math.abs(x/.524)**18);
    uv.setXY(i,x*1.22,y*1.22);
    const hook=Math.min(...pegs.map(a=>Math.abs(x-a)));
    ao.push(z<0?.34:(1-.49*Math.exp(-900*hook*hook))*
      (1-.65*Math.exp(-88*(x-neck)**2)-.61*Math.exp(-57*(x-hat)**2)));
  }
  board.computeVertexNormals();
  put("wood",board,"#885032",0,rail,.017);
  const bead=new THREE.SphereGeometry(1,7,4);
  const stud=(x,y,z,w,h,d,c)=>put("metal",bead,c,x,y,z,{sx:w,sy:h,sz:d});
  for(const x of pegs){
    if(x===hat||x===neck){
      // The concealed peg ends inside the sweatband or the turned collar.
      cord([[x,rail,.029],[x,rail,.076],[x,rail+.024,.092]],.007,bronze,"metal",5);
      continue;
    }
    stud(x,rail,.033,.022,.047,.008,bronze);
    for(const sign of [-1,1])stud(x,rail+sign*.031,.040,.004,.004,.003,brass);
    cord([[x,rail,.036],[x,rail-.014,.07],[x,rail-.004,.099],[x,rail+.031,.108]],.007,brass,"metal",8);
    stud(x,rail+.038,.109,.012,.015,.012,brass);
  }

  // A folded back, running pleats and a low flared hem. A single silhouette
  // runs around the coat, with the UV join behind it against the wall.
  const gather=t=>1-Math.exp(-21*t);
  const width=t=>.042+.124*gather(t)-.023*Math.sin(t*pi)+.037*t*t;
  const axis=t=>neck+t*sway+.016*Math.sin(5*t);
  const lap=t=>.066+.102*Math.sin(4.6*t+.3)+t*sway;
  function coat(a,t){
    const x=Math.sin(a),z=Math.cos(a),fan=gather(t),swing=Math.sin(pi*t);
    const roll=Math.cos(9*a+phase+.77*Math.sin(4*t+3*a))+.34*Math.sin(15*a-5*t);
    const crease=Math.sin(27*t+3*x+phase)*Math.exp(-49*(t-.43)**2);
    const fold=(.008+.013*t)*fan*roll+.008*crease;
    const k=(.53+.43*Math.max(0,z)+.157*roll*fan)*(1-.39*Math.exp(-115*(t-.09)**2));
    const lower=t**4*(.019*Math.cos(5*a+phase)+.018*x);
    return [axis(t)+x*(width(t)+fold*.66),1.816-t*drop+lower+.023*x*swing,
      .095+(.019+.029*fan+fold)*z+.006*Math.sin(11*t+2*x)*swing,k];
  }
  drape(40,22,(a,t)=>coat(tau*(a-.5),t),wool,true);
  const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  // Turn the hem under and close the neck band where it folds over the peg.
  drape(40,2,(s,t)=>{
    const a=tau*(s-.5),p=coat(a,1);
    p[0]-=.012*t*Math.sin(a);p[1]+=t*(t-.5)*.015;p[2]-=.011*t*Math.cos(a);
    p[3]*=1-.63*t;return p;
  },edge,true);
  drape(24,3,(s,t)=>{
    const a=-tau*(s-.5),r=1.22-.87*t**4;
    return [neck+.044*r*Math.sin(a),1.815+.033*t,.095+.021*r*Math.cos(a),.64+.29*Math.sin(t*pi)];
  },edge,true);
  // Velvet lining narrows to the first button. Roll the lapels over it
  // with a tailored notch and a contrasting line of topstitching.
  function collar(a,t,lift){
    const v=coat(a,t);v[2]+=lift;return v;
  }
  drape(8,9,(s,t)=>collar(lap(t*.26)+(s-.5)*(1.55-1.47*t),.26*t,.003),"#251d18");
  for(const side of [-1,1]){
    const cuts=[[0,.72,1.53],[.036,.52,1.31],[.069,.44,.96],[.075,.42,.67],
      [.087,.4,1.10],[.122,.34,.82],[.17,.19,.66],[.219,.11,.39],[.274,.015,.068]];
    function lapel(s,v){
      const [t,inner,outer]=cuts[Math.round(v*(cuts.length-1))];
      const a=lap(t)+side*(inner+(outer-inner)*s);
      const p=collar(a,t,.013+.014*Math.sin(pi*s));
      p[3]=.81+.33*Math.sin(s*pi)+.11*s;
      return p;
    }
    drape(6,cuts.length-1,(s,v)=>lapel(side<0?1-s:s,v),wool);
    cord(path(cuts.length-1,v=>lapel(.88,v)),.0013,seam);
  }
  // A raised overlap, with a row of dark horn buttons.
  drape(4,19,(s,t)=>collar(lap(.26+.735*t)+(s-.41)*.24,.26+.735*t,.004+.004*s),wool);
  cord(path(21,v=>{const t=.26+.73*v;return collar(lap(t)+.134,t,.009);}),.0017,edge);
  for(const t of [.288,.389,.49,.591]){
    const [x,y,z]=coat(lap(t),t);
    stud(x,y,z+.008,.014,.014,.004,"#241c15");
    stud(x,y,z+.012,.011,.011,.004,"#785438");
  }

  // Two slant pockets follow the shifting contour of the skirt.
  for(const side of [-1,1]){
    function welt(s,v){
      const a=side*(.82-.37*s);
      const p=collar(a,.524+.106*s+.021*v,.006+.006*Math.sin(pi*v));
      p[3]*=.68+.39*Math.sin(pi*v);return p;
    }
    drape(6,3,(s,v)=>welt(side>0?1-s:s,v),wool);
    cord(path(7,s=>welt(s,1)),.0021,edge);
  }

  // The sleeve heads collapse towards the neck. One cuff drifts across
  // the body. Short diagonal compression folds bunch above both cuffs.
  for(const side of [-1,1]){
    const forward=side===(blue?-1:1);
    const length=(forward?.707:.764)+.021*rnd();
    function sleeve(a,t,pad=0){
      const open=1-Math.exp(-14*t),bend=Math.sin(pi*t);
      const elbow=Math.exp(-95*(t-.59)**2),wrist=Math.exp(-150*(t-.823)**2);
      const crease=(elbow+wrist)*Math.sin(66*t+2.2*Math.cos(a)+phase);
      const tuck=.004*Math.sin(5*a+6*t+phase)+.006*crease;
      const rx=.022+.038*open-.019*t+tuck+pad;
      const dz=.021+.023*open-.013*t+tuck+pad;
      const drift=.058+.139*open+(forward?-.086*t*t:.014*bend-.014*t);
      const x=axis(t*.6)+side*drift;
      const y=1.764-length*t+side*.012*Math.sin(a);
      const z=.105+(forward?.074*t:.012*t)+bend*.007;
      return [x+rx*Math.sin(a),y,z+dz*Math.cos(a),.71+.26*Math.cos(a)+.15*crease];
    }
    drape(16,22,(s,t)=>sleeve((s-.5)*tau,t),wool,true);
    drape(16,3,(s,t)=>sleeve((s-.5)*tau,.905+.095*t,.003),edge,true);
    for(const t of [.917,.987])cord(path(13,v=>sleeve((v-.5)*pi*1.12,t,.004)),.0011,seam);
    const [x,y,z]=sleeve(side*.49,.948,.004);
    stud(x,y,z,.008,.008,.004,bronze);
  }

  // A sun-creased straw hat hangs by its sweatband. The brim has a back,
  // a bound edge and a rolled front. The tapered crown has a pinched top.
  const tilt=.02*(rnd()-.5),middle=rail-.044;
  const shape=[[.09,.001,.46],[.151,.004,.58],[.185,.006,.65],[.188,.01,.81],
    [.185,.014,1.1],[.156,.013,1.02],[.13,.014,.88],[.106,.016,.57],
    [.103,.023,.66],[.098,.056,.85],[.092,.093,.98],[.087,.108,1.1],
    [.076,.114,1.13],[.057,.111,.92],[.034,.095,.72],[.001,.093,.61]];
  function straw(a,[r,h,k]){
    const x=Math.cos(a),y=Math.sin(a);
    const brim=Math.max(0,(r-.101)/.09);
    const dip=.019*Math.sin(2*a+phase)+.008*Math.cos(5*a)+tilt*x;
    const pinch=Math.max(0,(h-.056)/.06)*Math.min(1,r/.057);
    return [hat+r*x*(.958-.14*y*pinch),middle+r*y*1.045,
      .057+h+brim*dip+.011*y*pinch-.006*pinch*Math.cos(3*a),k*(1+.085*Math.sin(23*a))];
  }
  drape(36,shape.length-1,(s,t)=>straw(-tau*s,shape[Math.round(t*(shape.length-1))]),"#e3ba72",true);
  const ribbon=[[.105,.019,.64],[.105,.022,1],[.1,.05,.87],[.098,.052,.73]];
  drape(36,3,(s,t)=>straw(-tau*s,ribbon[Math.round(t*3)]),blue?"#55302a":"#423524",true);
  for(const r of [.121,.142,.164,.185]){
    const line=path(30,s=>straw(tau*s,[r,r===.185?.014:.0139,1]));
    cord(line,r===.185?.0029:.0013,r===.185?"#98643a":"#cda562");
  }
}
