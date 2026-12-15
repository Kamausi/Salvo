// East bakery, above the order books. Local coordinates in metres relative
// to the centre of the peg rail. The rail and its contents share the wall's
// batch owner. No independent supports survive if that section comes down.
function vellaraBakeware(f,u,base){
  const alloy=vellaraAlloy(),oak="valeTimber",tau=2*Math.PI;
  const copper="#f89d62",iron="#443834",tin="#cdc9b7",brass="#e5b168";
  function add(m,g,x,y,z,tint,o){
    fput(m,g,f,u+x,base+y,z,tint,o);
  }
  function bar(m,x,y,z,w,h,d,tint){
    fbox(m,f,u+x,base+y,z,w,h,d,tint,{tu:.66,tv:.43});
  }
  function pin(x,y,z,r,h,c){
    const g=new THREE.CylinderGeometry(r,r,h,12);
    add(alloy,g,x,y,z,c,{rx:Math.PI/2});
  }
  function wire(x,y,z,path,r,tint,closed=false,n=14){
    const line=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)),closed);
    add(alloy,new THREE.TubeGeometry(line,n,r,6,closed),x,y,z,tint);
  }
  bar(oak,0,0,.012,.998,.078,.024,"#bc8054");
  bar(oak,0,.041,.015,1.01,.007,.03,"#e9ae79");
  bar(oak,0,-.036,.024,.998,.004,.005,"#5a3823");
  for(const side of [-1,1]){
    for(const y of [-.017,.017])pin(.476*side,y,.026,.004,.005,brass);
  }

  // Peg heads overlap the opening in each loop. The inner radius touches
  // the top of the shaft. The long pan has a second handle at its foot.
  function peg(x){
    pin(x,0,.025,.014,.005,iron);
    pin(x,0,.041,.004,.03,brass);
    pin(x,0,.058,.009,.005,brass);
  }
  function loop(x,y,z,r,tint){
    add(alloy,new THREE.TorusGeometry(r,.0022,6,18),x,y,z,tint);
  }

  // Revolve a stepped sheet profile around the wall normal. Radius and
  // depth are relative to the lip and crown. Vary the amplitude by section
  // so the rolling at the edges and the central mould stay circular.
  function press(x,y,r,d,profile,count,phase,tint){
    const n=count?count*10:84;
    const g=new THREE.LatheGeometry(profile.map(([a,h])=>new THREE.Vector2(a*r,h*d)),n);
    const {position:p,uv}=g.attributes,light=g.userData.roomRadiance=new Float32Array(3*p.count);
    // Measure from the centre over the foot and up the rolled rim. A
    // rectangular wrap pulls the entire tile into a pinwheel at the base.
    const distance=[r*profile[0][0]];
    for(let j=1;j<profile.length;j++){
      const [a,h]=profile[j-1],[b,k]=profile[j];
      distance.push(distance[j-1]+Math.hypot((a-b)*r,(h-k)*d));
    }
    const span=distance.at(-1);
    for(let i=0;i<p.count;i++){
      const j=i%profile.length,[a,h,rib,gain]=profile[j],s=uv.getX(i)*tau;
      const face=s*count+h*phase;
      // Leave the flat of a solid base undented. Carrying a dent across
      // the last row would draw a spoke to the centre of the triangle fan.
      const faceGain=(count===14?1:Math.max(0,Math.min(1,(a-.67)*9)));
      const dent=faceGain*(Math.sin(7*s-.51)*Math.sin(14*s+3*h)+.6*Math.cos(17*s+15*h));
      const valley=(.5+.5*Math.cos(face))**2;
      const radius=1+.006*dent*a-rib*valley;
      const up=-Math.cos(s);
      p.setXYZ(i,p.getX(i)*radius,p.getY(i)+.00062*a*dent,p.getZ(i)*radius);
      // Cooler oxidation in the die creases, soot below the lip.
      const worn=Math.min(.85,Math.max(0,rib*valley*4-.15*dent));
      const k=gain*(1+.16*up*faceGain+.044*dent);
      light.set([k*(1-.60*worn),k*(1-.12*worn),k*(1+.29*worn)],3*i);
      const tileRadius=2.36*(span-distance[j]+r*profile.at(-1)[0]);
      uv.setXY(i,.5+tileRadius*Math.sin(s)+x,.64+tileRadius*Math.cos(s));
    }
    g.computeVertexNormals();
    // Match the split seam after deformation, retaining both sets of UVs.
    const normal=g.attributes.normal,l=profile.length;
    const a=new THREE.Vector3(),b=a.clone();
    for(let i=0;i<l;i++){
      a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,i+n*l)).normalize();
      normal.setXYZ(i,a.x,a.y,a.z);
      normal.setXYZ(i+n*l,a.x,a.y,a.z);
    }
    add(alloy,g,x,y,.038,tint,{rx:Math.PI/2});
  }

  const small=[
    [.98,.026,0,.49],[1,0,0,.82],[1,.026,0,1.54],[.91,.04,0,1.17],[.88,.07,.07,.78],
    [.87,.16,.1,.94],[.78,.87,.11,1.16],[.705,.99,.1,1.3],[.635,1,.046,.87],
    [.565,.99,0,1.1],[.501,.958,0,.62],[.482,.973,0,1.05],[.003,.973,0,.94]
  ];
  const big=[
    [.985,.028,0,.6],[.991,0,0,.85],[1,.023,0,1.62],[.994,.055,0,1.39],[.95,.064,0,.72],
    [.94,.104,.05,.82],[.928,.143,.089,.97],[.884,.81,.114,.99],[.87,.9,.12,1.28],
    [.805,.984,.12,1.42],[.75,1,.084,1.32],[.658,.993,.06,1.14],[.591,.968,.074,.83],
    [.431,.93,.073,.97],[.346,.84,.057,1.07],[.309,.74,0,.66],[.263,.673,0,.58],
    [.254,.647,0,1.1],[.245,.6,0,.93],[.21,.034,0,.28],[.207,.012,0,.33]
  ];
  const cx=-.313;
  peg(cx);
  loop(cx,-.009,.041,.0152,brass);
  bar(alloy,cx,-.025,.04,.012,.014,.005,copper);
  press(cx,-.174,.148,.093,big,14,1.08,copper);
  // The spun pan is hung by a riveted bail. Its folded rim and stamped
  // foot catch different highlights from the deeper fluted ring.
  peg(.006);
  press(.006,-.16,.1175,.073,[
    [.971,.024,0,.5],[.99,0,0,.6],[1,.032,0,1.64],[.99,.061,0,1.15],
    [.97,.09,0,.77],[.953,.106,0,.7],[.953,.135,0,1.18],[.91,.68,0,.96],
    [.889,.82,0,1.26],[.837,.921,0,1.34],[.76,.96,0,.98],[.7,.96,0,.62],
    [.683,1,0,1.39],[.657,1,0,1.04],[.625,.96,0,.86],[.003,.953,0,1.11]
  ],0,0,"#cf7144");
  for(const d of [-1,1]){
    const start=-.16+d*.115;
    wire(.006,start,.042,[[-.045,-.012*d,.013],[-.05,.006*d,.012],[-.04,.04*d,0],
      [0,.045*d,0],[.04,.04*d,0],[.05,.006*d,.012],[.045,-.012*d,.013]],.004,iron,false,22);
    for(const side of [-1,1]){
      const g=new THREE.SphereGeometry(.0065,10,8);
      add(alloy,g,.006+.045*side,start-.01*d,.056,brass);
    }
  }
  for(const x of [.202,.304]){
    peg(x);
    const length=x<.3?.059:.185;
    loop(x,-.006,.043,.0122,iron);
    wire(x,-.015,.043,[[0,0,0],[.003,-length*.35,0],[-.001,-length*.8,0],[0,-length,0]],.0019,iron);
    press(x,-.049-length,.0375,.045,small,12,0,tin);
  }
  // Hand whisk. Individual steel wires return into a rolled metal ferrule.
  const x=.419;
  peg(x);
  loop(x,-.006,.043,.0122,brass);
  const handle=new THREE.LatheGeometry([[.001,-.175],[.008,-.175],[.01,-.17],[.011,-.13],
    [.008,-.052],[.012,-.03],[.011,-.019],[.006,-.015],[.001,-.015]].map(p=>new THREE.Vector2(...p)),16);
  add(oak,handle,x,0,.043,"#e1a65f");
  add(alloy,new THREE.CylinderGeometry(.0098,.01,.029,16),x,-.17,.043,brass);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/6;
    const loop=[[-.004,0],[-.019,-.055],[-.031,-.093],[-.035,-.126],
      [-.025,-.155],[0,-.166],[.025,-.155],[.035,-.126],[.031,-.093],[.019,-.055],[.004,0]];
    wire(x,-.18,.043,loop.map(([r,h])=>[r*Math.cos(a),h+i*.0008,r*Math.sin(a)]),
        .0011,i%2?tin:"#a18d7a",false,24);
  }
}
