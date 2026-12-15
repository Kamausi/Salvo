// The dresser or the spring house can populate the shared cache first.
function vellaraWashMaterial(){
  const glaze="vellaraMajolica";
  freightMaterial(glaze,768,768,vellaraWashPaint,.045,0,.305,{roomLight:true});
  MAT[glaze].envMap=MAT.ewerBrass.envMap;
  MAT[glaze].envMapIntensity=.63;
  return glaze;
}

// The spring houses on Well Street. Local Z points into the room. The
// original straight run of handrail and the upper floor remain continuous.
// Every piece is part of the blind wall at the foot of that flight.
function vellaraWash(f,u,base){
  vellaraCounterMaterials();
  const stone="ewerMarble",metal="ewerBrass",glaze=vellaraWashMaterial();
  const pi=Math.PI,r=.402,bottom=1.098,pitch=r/3,spring=bottom+5*pitch;
  const place=(mat,g,x,y,z,c,o)=>fput(mat,g,f,u+x,base+y,z,c,o);
  const copper="#da8150",brass="#ffd38a",dark="#603c2e",aged="#83af98";
  function turn(x,y,z,r0,r1,len,c,axis="z",sides=12){
    const g=new THREE.CylinderGeometry(r1,r0,len,sides);
    place(metal,g,x,y,z,c,{rx:axis==="z"?pi/2:0,rz:axis==="x"?-pi/2:0});
  }

  // A mortared arch backs the joints and closes the sides when viewed
  // obliquely. The ceramic faces have a rolled edge and share one painting.
  const board=new THREE.Shape();
  board.moveTo(-r,bottom);board.lineTo(r,bottom);board.lineTo(r,spring);
  board.absarc(0,spring,r,0,pi,false);board.closePath();
  place(stone,new THREE.ExtrudeGeometry(board,{depth:.021,bevelEnabled:false,curveSegments:24}),
    0,0,.001,"#786751");
  function tile(at,segments=6){
    const g=new THREE.PlaneGeometry(1,1,segments,6);
    const {position:p,uv}=g.attributes;
    const shade=g.userData.hearthLight=new Float32Array(p.count);
    const [cx,cy]=at(.5,.5),tint=1.19+.16*hash3(cx,cy,u,386);
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i),b=uv.getY(i),[x,y]=at(a,b);
      // Feather the bevel where the fan narrows to its central point.
      const edge=Math.min(a,b,1-a,1-b)<.001&&Math.hypot(x,y-spring)>.052;
      p.setXYZ(i,x,y,edge?.0225:.026+.0003*Math.sin(51*y+35*x));
      uv.setXY(i,.5+x/(8*pitch),(y-bottom)/(8*pitch));
      const rim=r-Math.hypot(x,Math.max(0,y-spring));
      const contact=Math.max(0,y-1.159)+Math.max(0,Math.abs(x)-.314);
      const tap=Math.hypot(x,y-1.453);
      shade[i]=tint*(edge?.75:1)*(1-.41*Math.exp(-41*rim))*
        (1-.57*Math.exp(-23*contact))*(1-.71*Math.exp(-25*Math.max(0,tap-.057)));
    }
    g.computeVertexNormals();
    place(glaze,g,0,0,0,"#fffdf6");
  }
  for(let j=0;j<5;j++)for(let i=-3;i<3;i++)
    tile((a,b)=>[(i+a)*pitch+(.5-a)*.003,bottom+(j+b)*pitch+(.5-b)*.003]);
  for(const [ring,n] of [[0,1],[1,8],[2,12]])for(let k=0;k<n;k++){
    tile((a,b)=>{
      const d=(ring+b)*pitch+(.5-b)*.003;
      const phi=pi*(k+1-a)/n+(a-.5)*.003/((ring+.5)*pitch);
      return [d*Math.cos(phi),spring+d*Math.sin(phi)];
    },ring?6:32);
  }

  // Cut limestone architrave with mitred returns. Each course follows
  // the same radii as the ceramic, including the small projecting lip.
  function trim(at,n){
    const profile=[[0,.002,.36],[0,.032,.62],[.006,.038,1.19],[.014,.038,1.07],
      [.017,.034,.78],[.039,.034,1],[.045,.027,.76],[.045,.001,.42]];
    const g=new THREE.PlaneGeometry(1,1,n,profile.length-1),{position:p,uv}=g.attributes;
    const shade=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const t=uv.getX(i),j=Math.round(uv.getY(i)*(profile.length-1));
      const [dr,z,k]=profile[j],[x,y]=at(t,r+dr);
      p.setXYZ(i,x,y,z);uv.setXY(i,x*.88+z,y*1.8+dr);
      shade[i]=k;
    }
    g.computeVertexNormals();
    place(stone,g,0,0,0,"#ffedcf");
  }
  trim((t,d)=>[d*Math.cos(pi*(1-t)),spring+d*Math.sin(pi*t)],48);
  for(const s of [-1,1])
    trim((t,d)=>[d*s,bottom+(s<0?t:1-t)*(spring-bottom)],1);

  // Wash bowl. Its deeper flutes fade before the rolled rim, leaving
  // the polished interior smooth. Compress the back towards the wall.
  const section=[[.026,.955,.35],[.372,.959,.43],[.504,.978,.59],[.69,1.008,.78],
    [.851,1.056,.93],[.915,1.108,1.1],[.93,1.122,.71],[.991,1.13,1.08],
    [1,1.14,1.3],[.99,1.155,1.2],[.965,1.161,1.34],[.881,1.161,1.05],
    [.856,1.154,.84],[.81,1.1,.61],[.694,1.068,.64],[.421,1.031,.77],
    [.22,1.022,.61],[.02,1.019,.26]];
  const bowl=new THREE.LatheGeometry(section.map(([d,y])=>new THREE.Vector2(d,y)),96,pi);
  const {position:p,uv}=bowl.attributes;
  const shade=bowl.userData.hearthLight=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const j=i%section.length,[d,y,k]=section[j],t=uv.getX(i),phi=pi*(1+2*t);
    const flute=j>=2&&j<=5?.5+.5*Math.cos(24*phi):0;
    const radial=d-.018*flute,cs=Math.cos(phi);
    p.setXYZ(i,.369*radial*Math.sin(phi),y,.122+.096*radial*(cs-.34*(1-cs*cs)));
    uv.setXY(i,t*2,.02+j*.052);
    shade[i]=k*(1-.18*flute)*(.78+.34*Math.max(0,cs));
  }
  bowl.computeVertexNormals();
  place(stone,bowl,0,0,0,"#ffefd8");
  for(const s of [-1,1]){
    // Stone mounting ears at the back and a pair of warm brass fixings.
    fbox(stone,f,u+s*.295,base+1.096,.054,.088,.102,.107,"#c8ac8a");
    turn(s*.312,1.095,.114,.019,.014,.018,brass);
  }
  turn(0,1.024,.122,.025,.026,.01,dark,"y");
  turn(0,1.029,.122,.022,.022,.004,brass,"y");
  for(let i=0;i<6;i++){
    const a=pi*i/3;
    turn(.014*Math.cos(a),1.031,.122+.014*Math.sin(a),.003,.003,.002,"#241d16","y",7);
  }

  // Bent copper rising main, socket joints and oxidised pipe saddles.
  // Bends have tangent-continuous centre lines through the elbows.
  function pipe(points,radius,n,c){
    const track=new THREE.CurvePath();
    let start=new THREE.Vector3(...points[0]);
    for(const point of points.slice(1)){
      const end=new THREE.Vector3(...point);
      if(point.length===3)track.add(new THREE.LineCurve3(start,end));
      else track.add(new THREE.QuadraticBezierCurve3(start,new THREE.Vector3(...point.slice(3)),end));
      start=end;
    }
    place(metal,new THREE.TubeGeometry(track,n,radius,12),0,0,0,c);
  }
  for(const [x,y] of [[-.526,1.065],[.19,2.262],[.511,1.14],[.511,1.785]]){
    turn(x,y,.007,.043,.043,.014,dark);
    turn(x,y,.014,.043,.029,.012,brass);
  }
  pipe([[-.526,1.065,.006],[-.526,1.125,.063,-.526,1.065,.063],
    [-.526,2.195,.063],[-.459,2.262,.063,-.526,2.262,.063],
    [.133,2.262,.063],[.19,2.262,.006,.19,2.262,.063]],.022,86,copper);
  pipe([[.511,1.14,.006],[.511,1.199,.054,.511,1.14,.054],
    [.511,1.726,.054],[.511,1.785,.006,.511,1.785,.054]],.015,41,copper);
  for(const [x,z,radius,ys] of [[-.526,.063,.022,[1.204,1.809,2.145]],[.511,.054,.015,[1.262,1.662]]]){
    for(const y of ys){
      turn(x,y,.013,.043,.035,.026,dark);
      turn(x,y,z*.5,.012,.012,z,brass);
      turn(x,y,z,radius+.006,radius+.006,.054,aged,"y");
      for(const t of [-1,1])turn(x,y+t*.023,z,radius+.009,radius+.009,.01,brass,"y");
    }
  }
  for(const x of [-.401,-.19,.096]){
    turn(x,2.262,.032,.033,.015,.064,dark);
    turn(x,2.262,.063,.03,.03,.052,brass,"x");
  }
  // Brass escutcheon and wing handle. The gooseneck discharges over the
  // actual bowl rather than ending at the face of the wall.
  const y=1.453;
  for(const [d,r0,r1,h,c] of [[.033,.071,.072,.014,dark],[.045,.069,.046,.014,brass],
      [.059,.047,.036,.017,copper],[.072,.041,.041,.016,brass],[.097,.028,.028,.044,brass]])
    turn(0,y,d,r0,r1,h,c);
  pipe([[0,y,.106],[0,y,.136],[0,y-.046,.182,0,y,.182],[0,y-.093,.182]],.018,17,brass);
  turn(0,y-.098,.182,.026,.026,.029,brass,"y");
  turn(0,y-.115,.182,.017,.017,.006,"#3d291b","y");
  turn(0,y+.032,.102,.032,.027,.054,brass,"y",6);
  turn(0,y+.075,.102,.012,.012,.047,dark,"y");
  turn(0,y+.1,.102,.013,.013,.123,brass,"x");
  for(const s of [-1,1])
    place(metal,new THREE.SphereGeometry(.019,12,8),s*.059,y+.1,.102,brass);
  turn(0,y+.105,.102,.024,.017,.03,brass,"y");
}

// One hand-painted cobalt and ochre transfer for all the fired tiles.
// Each of the eight courses occupies 64 design units. The radial joints,
// spout and dresser bowl share that layout regardless of raster size.
function vellaraWashPaint(g,w,h){
  const ink="#204b7c",blue="#2675a3",ivory="#fff1cf",gold="#e7a33e";
  const rand=rng32(7642301),pi=Math.PI;
  function dot(c,x,y,r){
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,pi*2);g.fill();
  }
  function stroke(c,x,y,r,a,b,s){
    g.strokeStyle=c;g.lineWidth=s;g.beginPath();g.arc(x,y,r,a,b);g.stroke();
  }
  function leaf(c,x,y,angle,len,wide){
    g.save();g.translate(x,y);g.rotate(angle);
    g.fillStyle=c;g.beginPath();g.moveTo(0,0);
    g.quadraticCurveTo(-wide,-len*.52,0,-len);
    g.quadraticCurveTo(wide,-len*.51,0,0);g.fill();
    g.restore();
  }
  function blossom(x,y,size){
    g.save();g.translate(x,y);g.scale(size,size);
    for(let i=0;i<8;i++){
      g.rotate(pi/4);
      leaf(ink,0,-4,0,24,13);leaf(blue,0,-6,0,18,8);leaf(ivory,0,-8,0,11,3);
    }
    dot(ink,0,0,8);dot(gold,0,0,6);dot(ivory,0,0,2);g.restore();
  }
  g.fillStyle="#f4e6c9";g.fillRect(0,0,w,h);
  g.save();g.scale(w/512,h/512);
  g.save();g.translate(256,192);
  // Eight-petal cartouches alternate with a trellis of paired leaves.
  for(let j=0;j<5;j++)for(let i=-3;i<3;i++){
    const x=64*i+32,y=64*j+32;
    blossom(x,y,.76+.18*rand());
    for(let m=0;m<4;m++){
      g.save();g.translate(x,y);g.rotate(m*pi/2);
      leaf(blue,29,-28,-pi*.75,23,11);dot(gold,23,-23,4);g.restore();
    }
  }
  for(const [r,c] of [[153,ink],[146,blue],[139,ivory],[132,gold],[126,ink],[107,ivory]])
    dot(c,0,0,r);
  for(let i=0;i<16;i++){
    g.rotate(pi/8);
    leaf(ink,0,0,0,103,39);leaf(blue,0,-18,0,77,31);
    leaf(ivory,0,-40,0,48,13);dot(gold,0,-64,4);
    dot(gold,0,-117,5);
  }
  dot(ink,0,0,38);dot(gold,0,0,33);blossom(0,0,1.1);
  for(const [r,c,s] of [[172,ink,40],[171,gold,4],[183,ivory,2],[156,ivory,2]]){
    stroke(c,0,0,r,pi,2*pi,s);
    for(const side of [-1,1]){
      g.fillStyle=c;g.fillRect(side*r-s*.5,0,s,320);
    }
  }
  function petal(){
    leaf(ivory,0,0,.95,20,11);leaf(ivory,0,0,-.95,20,11);dot(gold,0,0,4);
  }
  for(let j=0;j<26;j++){
    g.save();g.rotate(pi*j/25-pi*.5);g.translate(0,-171);petal();g.restore();
  }
  for(const x of [-171,171])for(let y=24;y<320;y+=22){
    g.save();g.translate(x,y);petal();g.restore();
  }
  // The spout is a real fitting. This ring frames its fixing plate.
  const cy=150.45;
  dot(ink,0,cy,47);dot(ivory,0,cy,43);dot(gold,0,cy,39);dot(ink,0,cy,36);
  g.restore();
  // Mineral runs below the spout and fired pinholes in the glaze.
  for(let i=0;i<160;i++){
    g.fillStyle="#8d54160c";
    g.fillRect(211+90*rand(),366+rand()*36,rand()*4,17+rand()**3*170);
  }
  g.restore();
  const image=g.getImageData(0,0,w,h),p=image.data;
  for(let i=0;i<p.length;i+=4){
    const n=(rand()+rand()-1)*22-(rand()<.013?39:0);
    p[i]+=n;p[i+1]+=n;p[i+2]+=n;
  }
  g.putImageData(image,0,0);
}
