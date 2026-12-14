// Bakers’ Row. Keep the mesh, bentwood rings and the dusted faces of the
// peels on one sheet. The finer wires alternate over and under at crossings.
function vellaraMillSheet(g,w,h){
  const r=rng32(0x5f10a),img=g.createImageData(w,h),p=img.data;
  const fibre=Float32Array.from({length:512},()=>r()-.5);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,grain=(r()-.5)*22;
    if(x<512){
      const a=x+.62*Math.sin(y*.023)+.24*Math.cos(y*.07+x*.02);
      const b=y+.71*Math.cos(x*.034)+.25*Math.sin(x*.08+y*.02);
      const u=Math.abs(a%6-3),v=Math.abs(b%6-3);
      const warp=((a/6|0)^(b/6|0))&1;
      const thread=Math.min(warp&&u<1.35?u:v,!warp&&v<1.35?v:u);
      const wire=Math.max(0,1-(thread/1.54)**2);
      const flour=Math.max(0,.72*Math.sin(a*.034+b*.017)+.62*Math.cos(b*.016)-.74);
      const t=41+156*wire+grain+flour*(22+31*r());
      p[i]=t+12;p[i+1]=t+3;p[i+2]=.91*t;
    }else{
      const along=y<96?x:y,across=y<96?y:x-512;
      const q=across+.9*Math.sin(along*.034)+.64*Math.sin(across*.23+along*.02);
      const t=15*Math.sin(.21*q)+9*Math.cos(.91*q)+27*fibre[Math.floor(q+512)%512]+grain;
      const patch=.47+.17*Math.sin(x*.047+y*.056)+.24*Math.cos(x*.018-y*.013);
      const flour=y<96?0:Math.max(0,patch-.32+r()*.28)*Math.exp(-(((y-245)/106)**2));
      p[i]=175+t+flour*75;p[i+1]=106+t+flour*131;p[i+2]=54+.81*t+flour*151;
    }
    p[i+3]=255;
  }
  g.putImageData(img,0,0);
  // Thin cuts lie in the flour, with dark end grain on the baked edge.
  for(let i=0;i<2;i++){
    const x=512+256*i;
    for(let j=0;j<230;j++){
      const a=x+40+r()*174,b=134+r()*274;
      g.strokeStyle=j%4?"#48271738":"#ffffec5c";
      g.lineWidth=.45+r();g.beginPath();g.moveTo(a,b);
      g.lineTo(a+(r()-.5)*59,b+52*r());g.stroke();
    }
    for(let j=0;j<700;j++){
      g.fillStyle="#391a0b37";
      g.fillRect(x+r()*253,99+r()*18,1+r()*2,4+17*r());
    }
  }
}

// Called inside the blind wall's ownership scope. Coordinates run from
// the foot of the stair towards the corner. Keep the handrail unobstructed.
function vellaraSieves(room,f,foot,dir,base){
  if(room.map!==0||(room.id!==10&&room.id!==11)||base!==room.levels[0]||
     room.edge!==f.id||f.W*.5-Math.abs(foot)<2.44)return false;
  const skin="vellaraSieve",brass="#dda150",copper="#b3663b",iron="#483833";
  freightMaterial(skin,1024,512,vellaraMillSheet,.22,.025,.78);
  const tau=Math.PI*2,high=2.185;
  const place=(m,g,x,y,z,c,o)=>fput(m,g,f,foot-dir*x,base+y,z,c,o);
  const bar=(m,x,y,z,w,h,d,c)=>fbox(m,f,foot-dir*x,base+y,z,w,h,d,c,{tu:.78,tv:.92});
  const pin=new THREE.CylinderGeometry(1,1,1,12).rotateX(Math.PI/2);
  const stud=new THREE.SphereGeometry(1,9,5);
  const caps=(x,y,z,r,d,c)=>place("metal",pin,x,y,z,c,{sx:r,sy:r,sz:d});
  const dome=(x,y,z,r,c)=>place("metal",stud,x,y,z,c,{sx:r,sy:r,sz:.48*r});
  bar("valeTimber",1.232,high,.014,2.285,.104,.028,"#985630");
  bar("wood",1.232,high+.052,.019,2.306,.018,.038,"#da9457");
  bar("metal",1.232,high-.045,.03,2.258,.009,.006,copper);
  for(const x of [.146,1.572,2.316]){
    bar("metal",x,high,.032,.047,.133,.009,iron);
    for(const dy of [-.046,.045])dome(x,high+dy,.037,.009,brass);
  }
  function hook(x){
    caps(x,high,.032,.031,.01,copper);
    caps(x,high,.057,.01,.042,brass);
    caps(x,high,.081,.018,.008,iron);
    dome(x,high,.085,.016,brass);
    const ring=new THREE.TorusGeometry(.031,.005,6,20);
    place("metal",ring,x,high-.016,.061,brass);
    bar("metal",x,high-.068,.059,.024,.056,.008,copper);
    dome(x,high-.063,.064,.006,brass);
  }

  function sieve(x,r,roll,tint){
    hook(x);
    const y=high-.091-r;
    // A turned lip, a dark inner rebate and the second hoop which
    // captures the screen. Lathe runs in shared wall space after rotation.
    const edge=[[r-.013,.013],[r-.003,.013],[r,.016],[r,.089],[r-.003,.094],
      [r-.014,.094],[r-.017,.089],[r-.017,.031],[r-.022,.03],[r-.022,.019],
      [r-.013,.018],[r-.013,.013]];
    const rim=new THREE.LatheGeometry(edge.map(v=>new THREE.Vector2(...v)),48);
    const {uv}=rim.attributes,light=rim.userData.hearthLight=new Float32Array(uv.count);
    const fall=[.24,.3,.64,1.01,1.53,1.36,1.03,.42,.72,.51,.34,.24];
    for(let i=0;i<uv.count;i++){
      const k=i%edge.length;
      light[i]=fall[k];
      uv.setXY(i,(516+504*uv.getX(i))/1024,1-(edge[k][1]*870)/512);
    }
    place(skin,rim,x,y,0,tint,{rx:tau/4});
    const lip=new THREE.TorusGeometry(r-.005,.0035,6,48);
    place("metal",lip,x,y,.094,brass);
    const band=new THREE.CylinderGeometry(r+.001,r+.001,.014,48,1,true);
    place("metal",band,x,y,.032,copper,{rx:tau/4});
    // Recessed mesh. Radial vertices carry the occlusion of the rim and
    // a small amount of flour settled along the lower part of the screen.
    const net=new THREE.RingGeometry(.0001,r-.019,48,9);
    const P=net.attributes.position,shade=net.userData.hearthLight=new Float32Array(P.count);
    for(let i=0;i<P.count;i++){
      const u=P.getX(i)/(r-.019),v=P.getY(i)/(r-.019);
      const radius=Math.hypot(u,v);
      const dust=Math.max(0,-u*Math.sin(roll)-v*Math.cos(roll)-.5);
      shade[i]=(.99-.74*radius**5)*(1.04+.56*dust);
      net.attributes.uv.setXY(i,(256+248*u)/1024,(256+248*v)/512);
    }
    place(skin,net,x,y,.025,"#eee2c9",{rz:roll});
    for(let j=0;j<8;j++){
      const a=tau*j/8+roll;
      dome(x+(r-.009)*Math.sin(a),y+(r-.009)*Math.cos(a),.095,.0054,brass);
    }
  }
  sieve(.337,.211,-.42,"#f8e1c5");
  sieve(.857,.266,.13,"#ffd799");
  sieve(1.353,.185,.29,"#eab779");

  function peel(x,index){
    hook(x);
    const w=index?.145:.156,h=index?.47:.544;
    const top=high-.083,bottom=top-h;
    // Round shoulders widen from the shaft. The top edge tapers to a
    // blade. The underside stays closed if the wall falls away.
    const shape=new THREE.Shape();
    shape.moveTo(-.023,0);
    shape.bezierCurveTo(-.025,.083,-w,.06,-w,.175);
    shape.lineTo(-w,h-.071);
    shape.quadraticCurveTo(-w,h,-w+.073,h);
    shape.lineTo(w-.073,h);shape.quadraticCurveTo(w,h,w,h-.071);
    shape.lineTo(w,.175);shape.bezierCurveTo(w,.06,.025,.083,.023,0);
    shape.closePath();
    const g=new THREE.ExtrudeGeometry(shape,{depth:.014,curveSegments:8,
      bevelEnabled:true,bevelSegments:2,bevelSize:.004,bevelThickness:.004});
    const {position:p,uv}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)/w,v=p.getY(i)/h;
      uv.setXY(i,(640+256*index+115*u)/1024,(17+379*v)/512);
      p.setZ(i,p.getZ(i)*(1-.59*Math.max(0,(v-.82)/.18)));
      light[i]=.82+.45*Math.min(1,v*5)-.21*Math.abs(u)**6;
    }
    g.computeVertexNormals();
    place(skin,g,x,bottom,.052,index?"#ffdab7":"#fff5d6");
    caps(x,top-.025,.07,.012,.003,copper);dome(x,top-.025,.073,.007,brass);
    // The spindles pass behind the horizontal rail between its sockets,
    // leaving 5 mm to the panel and 4 mm to the back of the timber grip.
    const low=index?.465:.289;
    const turns=[[.006,low],[.01,low+.006],[.01,.94],[.014,1.17],[.018,bottom+.036],
      [.019,bottom+.079],[.011,bottom+.15],[.003,bottom+.154]];
    const shaft=new THREE.LatheGeometry(turns.map(v=>new THREE.Vector2(...v)),14);
    const P=shaft.attributes.position;
    for(let i=0;i<P.count;i++){
      const t=Math.min(1,Math.max(0,(P.getY(i)-.94)/(bottom-.94)));
      P.setZ(i,P.getZ(i)+.02+.043*t);
    }
    shaft.computeVertexNormals();
    place("valeTimber",shaft,x,0,0,"#e4ae6c");
    for(const d of [.037,.077])dome(x,bottom+d,.081,.006,copper);
  }
  peel(1.832,0);
  peel(2.195,1);
  return true;
}
