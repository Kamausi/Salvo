// Wheel-thrown clay shared by the indoor ferns and street nurseries.
function vellaraClay(phase){
  const {sin,cos,PI,max}=Math;
  // Foot, saucer, incised bowl, rolled collar and soil. The last value in
  // each profile sample is the ambient light reaching the turned recess.
  const profile=[
    [.082,0,.31],[.091,.004,.47],[.093,.013,.71],[.106,.021,.85],
    [.107,.029,1],[.101,.031,1.09],[.093,.021,.32],[.078,.021,.27],
    [.079,.034,.57],[.083,.038,.83],[.086,.061,.77],[.093,.09,.92],
    [.101,.128,.86],[.102,.132,.61],[.104,.135,1.07],[.11,.167,.91],
    [.115,.195,.84],[.118,.216,.69],[.118,.221,.42],[.126,.223,.69],
    [.129,.228,1],[.128,.237,.79],[.128,.257,.89],[.131,.264,.94],
    [.13,.272,1.11],[.125,.276,1.06],[.116,.276,.88],[.113,.269,.51],
    [.111,.253,.28],[.087,.256,.19],[.043,.258,.17],[0,.263,.11]
  ];
  const clay=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),28);
  const p=clay.attributes.position,light=clay.userData.roomRadiance=[];
  for(let i=0;i<p.count;i++){
    const j=i%profile.length,[r,h,gain]=profile[j],k=Math.floor(i/profile.length)%28;
    const a=2*PI*k/28,s=sin(a*4+phase),t=cos(a*7-19*h+phase);
    const warp=1+.008*s+.004*t;
    p.setXYZ(i,warp*r*sin(a),h*(1+.006*sin(3*a+phase)),warp*r*cos(a));
    // Chalky deposits at the waterline and uneven firing on the belly.
    const salt=max(0,.45*s+.36*t+.52*sin(13*a+57*h)-.23)*(j>7&&j<26?1:.2);
    const mottling=.98+.14*cos(a*2-23*h)+.092*sin(521*a+147*h+phase);
    const v=gain*mottling;
    if(j>28)light.push(v*.62,v*.69,v*.54);
    else light.push(v*(1+.61*salt),v*(1+1.96*salt),v*(1+3.35*salt));
  }
  // Retain the lathe's seam-matched normals through the small kiln warp.
  return clay;
}

// Old Town stair return. Hand-thrown red clay with a Boston fern. All
// measurements are in metres about the planter, in the supporting face.
function vellaraFern(f,u,floor,seed){
  const rand=rng32(seed),{sin,cos,PI}=Math,phase=2*PI*rand();
  const add=(g,tint,x=0,y=0,z=0,o)=>fput("plain",g,f,u+x,floor+y,.203+z,tint,o);

  add(vellaraClay(phase),"#be754e");
  const shale=new THREE.OctahedronGeometry(1);
  for(let i=0;i<16;i++){
    const a=i*2.4,r=.043+.054*rand(),size=.004+.009*rand();
    add(shale,i%4?"#4c3323":"#725039",r*sin(a),.256,r*cos(a),
      {sx:size,sy:.55*size,sz:.77*size,ry:a});
  }

  // Build in round space, then compress the whole crown toward the wall.
  // One mesh holds all the arched stems and folded, two-sided leaflets.
  const pos=[],rgb=[],index=[],V=THREE.Vector3;
  function vertex(point,tint,gain){
    pos.push(point.x,point.y,.68*point.z);
    rgb.push(tint.r*gain,tint.g*gain,tint.b*gain);
    return pos.length/3-1;
  }
  const greens=["#52712e","#6b812a","#799437","#95a549"].map(c=>new THREE.Color(c));
  const dry=new THREE.Color("#a36b32"),stem=new THREE.Color("#839441");
  // Across each leaflet two triangular sections give a raised midrib
  // and a darker underside. The root and point close all twelve faces.
  function leaflet(root,direction,normal,len,width,tint,gain,brown){
    const span=new V().crossVectors(normal,direction).normalize();
    const bend=(rand()-.5)*.31,sag=.075+.165*rand();
    function point(t){
      const v=root.clone().addScaledVector(direction,t*len);
      v.addScaledVector(span,bend*len*t*t);
      v.y+=len*(.075*sin(PI*t)-sag*t*t);
      return v;
    }
    const start=vertex(root,tint,gain*.52);
    for(const t of [.24,.66]){
      const v=point(t),w=t<.5?width:width*.81,c=brown&&t>.5?dry:tint;
      vertex(v.clone().addScaledVector(span,-w),c,gain*.78);
      vertex(v.addScaledVector(normal,.39*w),c,gain*1.25);
      vertex(point(t).addScaledVector(span,w),c,gain*.92);
    }
    const tip=vertex(point(1),brown?dry:tint,gain*1.14);
    for(let i=0;i<3;i++){
      const a=start+1+i,b=start+1+(i+1)%3;
      index.push(start,a,b,a,a+3,b,b,a+3,b+3,a+3,tip,b+3);
    }
  }
  // Splayed older leaves hang over the pot. Young growth stands up in
  // the centre. Space opposite pinnae by arc length around each bend.
  for(let i=0;i<17;i++){
    const tier=i<8?0:i<14?1:2,angle=phase+2.39996*i,side=new V(sin(angle),0,-cos(angle));
    const reach=[.212,.176,.095][tier]+.022*rand();
    const height=[.205,.393,.551][tier]+.139*rand();
    const lift=[.168,.128,.046][tier]+.041*rand();
    const radial=(r,h)=>new V(r*cos(angle),h,r*sin(angle));
    const control=radial(reach*.39,(.251+height)*.5+2*lift).addScaledVector(side,.091*(rand()-.5));
    const curve=new THREE.QuadraticBezierCurve3(radial(.036-.014*tier,.251),control,radial(reach,height));
    const tint=greens[tier+(rand()>.53?1:0)],pairs=15-2*tier;
    const spine=[];
    for(let k=0;k<=12;k++){
      const t=k/12,c=curve.getPointAt(t),n=curve.getTangentAt(t).cross(side);
      spine.push(c);
      const r=.0028-.00187*t;
      for(let j=0;j<3;j++){
        const a=2*PI*j/3;
        const v=vertex(c.clone().addScaledVector(side,r*cos(a)).addScaledVector(n,r*sin(a)),
          stem,.43+.65*t);
        if(k){
          const w=j===2?v-2:v+1;
          index.push(v-3,w-3,v,w-3,w,v);
        }
      }
    }
    for(let k=0;k<pairs;k++)for(const sign of [-1,1]){
      const t=.119+.894*(k+.23*sign)/pairs;
      // Pin to the actual stem segment. A point on the smooth curve can
      // miss the thin stem on the outside of its tightest bend.
      const segment=Math.floor(12*t);
      const root=spine[segment].clone().lerp(spine[segment+1],12*t-segment);
      const axis=curve.getTangentAt(t);
      const roll=.43*sin(angle+4*t);
      const n=axis.clone().cross(side).normalize().applyAxisAngle(axis,roll);
      const dir=n.clone().cross(axis).multiplyScalar(sign).addScaledVector(axis,.33+.53*t*t)
        .addScaledVector(n,.09+.28*rand()).normalize();
      const w=sin(t*PI)**.65;
      const len=(.019+.052*w)*(.88+.18*rand())*(1-.092*tier);
      const gain=(.37+.91*t)*(.92+.23*rand());
      leaflet(root,dir,n,len,.005+.006*w,tint,gain,tier===0&&t>.75&&rand()<.21);
    }
    const end=curve.getPointAt(1),tip=curve.getTangentAt(1);
    leaflet(end,tip,tip.clone().cross(side),.024,.005,tint,1.08,tier===0&&rand()<.27);
  }
  // Short crowns break up the line where the petioles meet the soil.
  for(let i=0;i<9;i++){
    const a=phase+i*2.4,dir=new V(cos(a),.82+.84*rand(),sin(a)).normalize();
    const n=dir.clone().cross(new V(sin(a),0,-cos(a)));
    leaflet(new V(.018*cos(a),.254,.018*sin(a)),dir,n,.08+.032*rand(),.012,greens[i%3],.66,false);
  }
  const crown=new THREE.BufferGeometry();
  crown.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  crown.setIndex(index);
  crown.userData.roomRadiance=rgb;
  crown.computeVertexNormals();
  add(crown,"#ffffff");
}
