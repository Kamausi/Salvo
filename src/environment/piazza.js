// Enamel and glazed tile surfaces are shared within a scene. A private seed
// keeps weathering independent of the settlement's buildings and palms.
function oasisWaterSkin(key,w,h,draw,roughness,metalness) {
  if(!MAT[key]){
    const map=canvasTex(w,h,draw);
    MAT[key]=std({map,roughness,metalness});
    SHARED_TEX.add(map);SHARED_MATS.add(MAT[key]);
  }
  if(!BK[key]) BK[key]=new Batch();
}
// Vellara. The centrepiece fits the old 3.8 m basin and column, with the
// carved lip outside the stem kept clear of the original circulation lanes.
function fountain(){
  const ivory="#ecdfbf",cream="#d7bd93",brass="#b38d4a",patina="#497060",TAU=2*Math.PI,R=rng32(897);
  // A ceramic frieze with ochre borders, separate tesserae, mineral runoff
  // and damp joints. Scatter uses an isolated stream, independent of spray.
  oasisWaterSkin("vellaraFrieze",1024,128,(g,w,h)=>{
    const rand=rng32(72314),ring=(r,c,d)=>{
      g.strokeStyle=c;g.lineWidth=d;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();
    };
    g.fillStyle="#306466";g.fillRect(0,0,w,h);
    for(const y of [7,117]){
      g.fillStyle="#b88c49";g.fillRect(0,y,w,5);
      g.fillStyle="#dfc48d";g.fillRect(0,y+2,w,1);
    }
    for(let j=0;j<10;j++){
      g.save();g.translate(j*102.4+51.2,64);
      ring(48,"#dfb876",4);ring(43,"#254b4b",3);
      for(let k=0;k<8;k++){
        g.rotate(Math.PI/4);g.fillStyle=k%2?"#7c9c8a":"#d3b27b";
        g.beginPath();g.moveTo(0,41);g.bezierCurveTo(-12,20,-11,18,0,8);g.bezierCurveTo(11,18,12,20,0,41);g.fill();
        g.fillStyle="#d9cda4";g.fillRect(48,44,6,6);
      }
      ring(10,"#e1b058",4);ring(5,"#a46841",7);g.restore();
    }
    for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){
      g.fillStyle=rand()<.55?"#efdeb419":"#1a272533";g.fillRect(x,y,8,8);
      g.fillStyle="#2a242564";g.fillRect(x,y,8,.75);g.fillRect(x,y,.75,8);
    }
    const falloff=g.createLinearGradient(0,0,0,h);
    falloff.addColorStop(0,"#21190ec0");falloff.addColorStop(.16,"#21190e00");falloff.addColorStop(1,"#16261a75");
    g.fillStyle=falloff;g.fillRect(0,0,w,h);
    for(let i=0;i<72;i++){
      const x=w*rand(),l=h*rand()**2;
      g.fillStyle="#edd6b31e";g.fillRect(x,0,rand()*9,l);
      g.fillStyle="#43352141";g.fillRect(x,h-l*.56,rand()*14,l);
    }
  },.42,.02);
  const reach=1.333;
  oasisWaterSkin("vellaraPool",512,512,(g,w,h)=>{
    g.fillStyle="#0f555a";g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=16)for(let y=0;y<h;y+=16){
      g.fillStyle=["#258184","#3d9994","#3a9699","#368d92"][Math.floor(R()*4)];
      g.fillRect(x+.5,y+.5,15,15);
    }
    // Distort the sunlit caustic strands with two crossing wave fronts.
    for(let j=0;j<1220;j++){
      let x=R()*w,y=R()*h;
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+7,y-8*R(),x+17,y+7*R(),x+26*R(),y+2);
      g.strokeStyle=j%3?"#ccfff564":"#093d554c";g.lineWidth=.5+R()*1.5;g.stroke();
    }
    const shade=g.createRadialGradient(256,256,0,256,256,320);
    shade.addColorStop(0,"#103335b8");shade.addColorStop(.6,"#1a273012");shade.addColorStop(1,"#142730b2");
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,x=256+reach*Math.cos(a)*w/3.14,y=256+reach*Math.sin(a)*w/3.14;
      for(let j=0;j<23;j++){
        g.strokeStyle=j%2?"#fff9dd9c":"#9ce9dfc9";g.lineWidth=1+2*R();g.beginPath();
        const t=R()*TAU;g.arc(x,y,6+R()*37,t,t+R()*2.9);g.stroke();
      }
    }
  },.27,.03);
  box("vellaraPool",3.14,.03,3.14,0,.556,0,"#ffffff",{stretch:true});
  for(const fa of facesOf({x0:-1.9,x1:1.9,z0:-1.9,z1:1.9})){
    for(const [y,h,d,out,c] of [[.088,.176,.418,-.146,"#897a58"],[.21,.072,.365,-.149,"#b7ab8a"],[.427,.398,.293,-.151,cream],[.632,.059,.358,-.139,ivory],[.675,.041,.391,-.142,cream],[.742,.093,.427,-.156,ivory]])
      fbox("vellaraStone",fa,0,y,out,3.44,h,d,c,{tu:1.15,ao:y<.25});
    for(const side of [-1,1]){
      fbox("vellaraFrieze",fa,side*.896,.424,.002,1.411,.335,.021,"#ffffff",{stretch:true});
      fbox("vellaraStone",fa,side*.896,.213,.029,1.44,.053,.058,"#867653",{tu:.77});
    }
    for(const [y,h,w,d,col] of [[.125,.25,.5,.2,"#847254"],[.398,.38,.332,.17,ivory],
       [.62,.087,.445,.196,cream],[.744,.157,.491,.243,ivory]]){
      fbox("vellaraStone",fa,0,y,-.002,w,h,d,col,{tu:.958});
    }
    fput("metal",new THREE.TorusGeometry(.048,.012,6,16),fa,0,.47,.084,patina);
    fput("metal",new THREE.CylinderGeometry(.033,.036,.122,9),fa,0,.469,.123,"#593f29",{rx:Math.PI/2});
    for(const s of [-1,1])fbox("metal",fa,0,.424+s*.165,.008,3.19,.016,.014,brass);
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=sx*1.72,z=sz*1.72;
    put("vellaraStone",new THREE.CylinderGeometry(.219,.233,.776,12),x,.388,z,ivory);
    put("metal",new THREE.CylinderGeometry(.226,.23,.057,12),x,.619,z,brass);
    put("vellaraStone",new THREE.CylinderGeometry(.221,.245,.106,12),x,.748,z,ivory);
    put("metal",new THREE.CylinderGeometry(.114,.123,.019,16),x,.806,z,patina);
  }
  const turn=(profile,c,mat="vellaraStone")=>put(mat,new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),40),0,0,0,c);
  turn([[.445,.545],[.445,.661],[.375,.708],[.367,.79],[.284,.86],[.227,1.28],[.256,1.36],[.35,1.408],[.35,1.47],[.26,1.5]],ivory);
  turn([[.29,1.467],[.397,1.49],[.524,1.573],[.727,1.633],[.854,1.74],[.866,1.803],[.922,1.833],[.923,1.896],[.832,1.896],[.817,1.84]],ivory);
  turn([[.227,1.86],[.225,1.941],[.156,1.98],[.115,2.171],[.216,2.211],[.266,2.276],[.264,2.305],[.046,2.307]],cream);
  for(const [h,r,th] of [[.715,.375,.022],[1.37,.258,.024],[1.553,.492,.018],[1.811,.872,.013],[1.948,.213,.018],[2.296,.258,.017]])
    put("metal",new THREE.TorusGeometry(r,th,6,40),0,h,0,brass,{rx:Math.PI/2});
  put("vellaraPool",new THREE.CircleGeometry(.831,40),0,1.873,0,"#ffffff",{rx:-Math.PI/2});
  put("metal",new THREE.SphereGeometry(.112,16,12),0,2.451,0,patina,{sy:1.46});
  for(let i=0;i<16;i++){
    const a=i*TAU/16,X=Math.cos(a),Z=Math.sin(a);
    put("vellaraStone",new THREE.SphereGeometry(1,7,5),X*.253,1.098,Z*.253,ivory,{sx:.041,sy:.256,sz:.041,ry:-a,rz:.111});
    put("vellaraStone",new THREE.SphereGeometry(1,8,6),X*.662,1.634,Z*.662,cream,{sx:.232,sz:.096,sy:.048,ry:-a,rz:.398});
    put("metal",new THREE.SphereGeometry(1,6,5),X*.098,2.452,Z*.098,i%2?brass:patina,{sx:.024,sz:.022,sy:.132,ry:-a});
  }
  // Constant gravitational acceleration gives a curved throw from each
  // brass spout. One flowing UV sheet covers all eight streams and spray.
  const streams=new Batch(),identity=new THREE.Matrix4();
  const flow=canvasTex(128,32,(g,w,h)=>{
    g.fillStyle="#a4bcaf";g.fillRect(0,0,w,h);
    for(let i=0;i<175;i++){
      g.fillStyle=i%4?"#ecffff98":"#377a8599";g.fillRect(R()*w,R()*h,2+R()*21,1+R()*2);
    }
  });
  flow.userData={scoped:true};
  for(let i=0;i<8;i++){
    const a=i*TAU/8,x=Math.cos(a),z=Math.sin(a),pos=(r,y)=>new THREE.Vector3(x*r,y,z*r);
    put("metal",new THREE.SphereGeometry(.098,12,8),x*.853,1.775,z*.853,patina);
    seg("metal",pos(.875,1.775),pos(.999,1.768),.084,brass);
    const curve=new THREE.QuadraticBezierCurve3(pos(.988,1.768),pos((.988+reach)/2,2.048),pos(reach,.569));
    const tube=new THREE.TubeGeometry(curve,20,.016,6,false);
    streams.add(tube,identity,"#ffffff",false);
    const hit=pos(reach,.572);
    for(let j=0;j<18;j++){
      const angle=R()*TAU,d=R()*.126;
      streams.add(new THREE.IcosahedronGeometry(.012+R()*.019,0),
        new THREE.Matrix4().makeTranslation(hit.x+Math.cos(angle)*d,.579+R()**2*.097,hit.z+Math.sin(angle)*d),"#ffffff",false);
    }
  }
  const spray=streams.mesh(new THREE.MeshStandardMaterial({map:flow,roughness:.18,transparent:true,opacity:.65,depthWrite:false}),false);
  const prior=spray.onBeforeRender;
  spray.onBeforeRender=function(){prior.apply(this,arguments);flow.offset.x=-(GRASS_T.value*1.42%1);};
  WORLD_EXTRA.push(spray);
}

// Wicker, painted linen and hand-lettered timber placards for the fruit market.
function vellaraMarket(){
  ferroSurface("vellaraWillow",128,.38,(g,w,h)=>{
    const r=rng32(294);
    for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
      const x=(j%2)*8+i*16,y=j*8;
      g.fillStyle="#684628";g.fillRect(x,y,16,8);
      g.fillStyle=r()<.5?"#ce975d":"#b08049";g.fillRect(x+1,y+1,15,6);
      g.fillStyle="#efd095";g.fillRect(x+1,y+1,14,2);
    }
  });
  if(MAT.vellaraCanvas)return;
  const map=canvasTex(512,512,g=>{
    const r=rng32(779);
    for(let i=0;i<4;i++){
      const y=128*i,c=["#a64431","#326676","#bf8527","#467156"][i];
      g.fillStyle="#ecdcb9";g.fillRect(0,y,512,128);
      for(let x=0;x<512;x+=64){
        g.fillStyle=c;g.fillRect(x,y,32,128);
        const shade=g.createLinearGradient(x,0,x+64,0);
        shade.addColorStop(0,"#341f1a3b");shade.addColorStop(.32,"#fff2c02c");shade.addColorStop(.62,"#32221e57");shade.addColorStop(1,"#34242133");
        g.fillStyle=shade;g.fillRect(x,y,64,128);
      }
      for(const row of [4,120]){
        g.fillStyle="#efe5bd";g.fillRect(0,y+row,512,4);
        g.fillStyle="#715c3d";g.fillRect(0,y+row,512,1);
      }
    }
    for(let j=0;j<512;j+=2){g.fillStyle="#1f100a15";g.fillRect(0,j,512,1);}
    for(let i=0;i<1600;i++){g.fillStyle="#e6b77741";g.fillRect(r()*512,r()*512,r()*6,1);}
  });
  MAT.vellaraCanvas=std({map,roughness:.97,side:THREE.DoubleSide});
  BK.vellaraCanvas=new Batch();SHARED_TEX.add(map);SHARED_MATS.add(MAT.vellaraCanvas);
  oasisWaterSkin("vellaraPlacard",512,256,(g,w,h)=>{
    for(let i=0;i<4;i++){
      const x=i%2*256,y=(i>>1)*128;
      g.fillStyle="#805036";g.fillRect(x,y,256,128);
      g.fillStyle="#263a35";g.fillRect(x+7,y+7,242,114);
      g.strokeStyle="#bfa876";g.lineWidth=2;g.strokeRect(x+13,y+13,230,102);
      g.fillStyle="#fff0c5";g.textAlign="center";g.font="bold italic 44px serif";
      g.fillText(["Limoni","Uva","Arance","Fichi"][i],x+128,y+65,207);
      g.font="bold 16px serif";g.fillText("M E R C A T O",x+128,y+95);
    }
  },.79,0);
}
function vellaraBasket(p,radius,kind,seed){
  const rand=rng32(seed),h=radius*.61;
  put("vellaraWillow",new THREE.CylinderGeometry(radius,radius*.74,h,14),p.x,p.y+h*.5,p.z,"#ffffff");
  put("wood",new THREE.TorusGeometry(radius,.013,5,16),p.x,p.y+h,p.z,"#c69b63",{rx:Math.PI/2});
  const tint=["#f9cc39","#6c375f","#ed8924","#982f46"][kind];
  put("plain",new THREE.CylinderGeometry(radius*.97,radius*.96,.02,14),p.x,p.y+h,p.z,mixHex(tint,"#2c1a12",.52));
  const fruit=new THREE.SphereGeometry(1,7,5);
  const n=kind===1?31:14;
  for(let i=0;i<n;i++){
    const a=i*2.4,d=radius*(kind===1?.79:.73)*Math.sqrt(i/n);
    const s=radius*(kind===1?.151:.229)*(.87+.29*rand());
    put("plain",fruit,p.x+Math.cos(a)*d,p.y+h+s*(1.59-i/n)+rand()*.014,p.z+Math.sin(a)*d,
      mixHex(tint,i%3?"#fff1a1":"#632630",.24*rand()),{sx:s*(kind===0?1.22:1),sy:s,sz:s,ry:rand()*6,rz:rand()*.42});
  }
  for(let k=0;k<3;k++)put("leaf",fruit,p.x+radius*.37,p.y+h+radius*.41,p.z+radius*(k-1)*.23,
    k%2?"#54833c":"#395b2c",{sx:radius*.32,sy:.012,sz:radius*.117,ry:.5*(k-1),rz:.39});
}
function stall(b){
  vellaraMarket();
  const {L,D,pt,solid}=marketFrame(b),n=Math.floor((L-.1)/.5),yaw=b.w>=b.d?0:-Math.PI/2;
  const style=(b.cx>0?1:0)+(b.cz>0?2:0);
  const awning=pick(AWNINGS);
  solid("wood",L,.105,D,0,.898,0,"#b38858");
  for(const side of [-1,1]){
    const v=side*(D/2-.046);
    solid("wood",L,.088,.085,0,.807,v,"#744327");
    solid("wood",L,.047,.061,0,2.412,v,"#634328");
    for(const s of [-1,1]){
      const u=s*(L/2-.065);
      solid("wood",.09,.86,.089,u,.428,v,"#785333");
      solid("wood",.066,1.511,.066,u,1.68,v,"#886340");
      solid("metal",.078,.072,.079,u,2.362,v,"#876334");
      seg("wood",pt(u,2.166,v),pt(u-.242*s,2.407,v),.043,"#6e4f32");
    }
  }
  // Hip of the fabric is held on a timber ridge. The hem hangs in
  // shallow scallops with edge piping sharing the same physical folds.
  const panel=(w,d,z,y,skirt,offset)=>{
    const geo=new THREE.PlaneGeometry(1,1,64,skirt?2:8),P=geo.attributes.position,U=geo.attributes.uv;
    for(let i=0;i<P.count;i++){
      const u=U.getX(i),v=1-U.getY(i),fold=.014*Math.sin(16*Math.PI*u);
      const drop=skirt?v*(d+.045*Math.abs(Math.sin(u*8*Math.PI))):.154*Math.abs(v*2-1);
      P.setXYZ(i,(u-.5)*w,-drop+fold,skirt?fold*.34:(v-.5)*d);
      U.setXY(i,u,1-(offset*128+2+124*v)/512);
    }
    geo.computeVertexNormals();
    const p=pt(0,y,z);put("vellaraCanvas",geo,p.x,y,p.z,"#ffffff",{ry:yaw});
  };
  const span=L+.44,depth=D+.546;
  panel(span,depth,0,2.562,false,style);
  solid("wood",span,.048,.061,0,2.51,0,"#855734");
  for(const s of [-1,1]){
    panel(span,.107,s*depth/2,2.408,true,style);
    panel(L-.054,.586,s*(D/2-.02),.813,true,style);
    const sign=new THREE.PlaneGeometry(.724,.362),uv=sign.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,(style%2+uv.getX(i))*.5,1-((style>>1)+1-uv.getY(i))*.5);
    const p=pt(0,.576,s*(D/2+.021));
    solid("wood",.742,.381,.036,0,.576,s*D/2,"#6f4027");
    put("vellaraPlacard",sign,p.x,p.y,p.z,"#ffffff",{ry:yaw+(s<0?Math.PI:0)});
    for(const u of [-L/2+.06,L/2-.06])seg("wood",pt(u,2.52,0),pt(u,2.388,s*depth/2),.043,"#734727");
  }
  for(let j=0;j<n;j++){
    const variety=PRODUCE.indexOf(pick(PRODUCE))%4;
    for(const s of [-1,1])vellaraBasket(pt((j-(n-1)/2)*(L-.1)/n,.949,s*.27),.223,j%2?variety:style,144+j*17+s*11+AWNINGS.indexOf(awning));
  }
}
function cart(b){
  vellaraMarket();
  const {L,D,pt,solid}=marketFrame(b),yaw=b.w>=b.d?0:-Math.PI/2;
  solid("wood",L,.12,D,0,.718,0,"#94653e");
  for(const s of [-1,1]){
    for(const y of [.828,.947,1.067]){
      solid("wood",L,.111,.055,0,y,s*(D/2-.028),"#95603e");
      solid("wood",.059,.111,D-.11,s*(L/2-.03),y,0,"#845737");
    }
    for(const u of [-1.18,-.72,.72,1.18])solid("metal",.048,.461,.026,u,.904,s*D/2,"#564d41");
    const p=pt(0,.45,s*(D/2+.052));
    put("metal",new THREE.TorusGeometry(.42,.04,6,24),p.x,p.y,p.z,"#49443a",{ry:yaw});
    put("wood",new THREE.TorusGeometry(.382,.043,6,24),p.x,p.y,p.z,"#865b34",{ry:yaw});
    for(let i=0;i<6;i++){
      const u=.37*Math.cos(Math.PI*i/6),y=.37*Math.sin(Math.PI*i/6);
      seg("wood",pt(u,.45+y,s*(D/2+.052)),pt(-u,.45-y,s*(D/2+.052)),.038,"#825939");
    }
    put("metal",new THREE.CylinderGeometry(.088,.088,.173,10),p.x,p.y,p.z,"#9e8058",{ry:yaw,rx:Math.PI/2});
    seg("wood",pt(L/2,.78,s*(D/2-.125)),pt(L/2+1,.3,s*(D/2-.125)),.07,"#81603c");
  }
  solid("metal",.128,.11,D+.118,0,.45,0,"#463d34");
  for(let i=0;i<3;i++){
    const u=(i-1)*.779,seed=Math.floor(RND()*100000);
    solid("wood",.742,.159,D-.151,u,.853,0,"#976a43");
    for(const s of [-1,1])vellaraBasket(pt(u,.929,s*.307),.29,(i+(s>0?1:0))%4,seed+s);
  }
}

// Drainage through the limestone box leaves a damp foot. Sugar-white mortar
// and tiny fluted gravel contrast with the glossy, waxy ground cover.
function planter(b) {
  const {cx:x,cz:z,w,d,h}=b,seed=rng32(1777+b.i);
  const stone="vellaraStone";
  box(stone,w,h-.054,d,x,(h-.054)/2,z,"#d4c2a8",{tu:1.83,ao:true,segH:4});
  box(stone,w+.034,.12,d+.034,x,.06,z,"#756c4a",{tu:1.19,ao:true});
  box(stone,w+.061,.055,d+.061,x,h-.098,z,"#b5a782",{tu:1.12});
  box(stone,w+.10,.104,d+.10,x,h-.019,z,"#eee6cd",{tu:1.15});
  box("plain",w-.166,.058,d-.166,x,h+.01,z,"#44392e");
  tree(x,h,z,1);
  const chip=new THREE.IcosahedronGeometry(1,0);
  for(let k=0;k<41;k++){
    const a=seed()*Math.PI*2,rad=.018+seed()*.046;
    const dx=(seed()-.5)*(w-.24),dz=(seed()-.5)*(d-.24);
    put(stone,chip,x+dx,h+.042,z+dz,k%3?"#8f784d":"#dbc893",{ry:a,sx:rad,sy:rad*.53,sz:rad*.84});
  }
  for(let i=0;i<26;i++){
    const t=i*2.4,depth=.63+.37*seed();
    const sx=x+Math.cos(t)*(w-.23)*.5*depth,sz=z+Math.sin(t)*(d-.23)*.5*depth;
    const span=.232+seed()*.23;
    for(let j=0;j<3;j++)
      groveSpray(0,sx,h+.088,sz,span,span*.77,j*2.094+t,.35+seed()*.67,seed()-.5,
        ["#486428","#819444","#415b30"][j]);
    if(i%3===1)for(let j=0;j<5;j++){
      const r=seed()*.019+.016;
      put("plain",chip,sx+.038*Math.sin(1.25*j),h+.125+.094*seed(),sz+.038*Math.cos(1.25*j),
        i%2?"#b24935":"#c67065",{sx:r,sy:r*.79,sz:r,ry:j});
    }
  }
}

function vellaraColumn(x,z) {
  const stone="vellaraStone";
  box(stone,.525,.19,.525,x,.095,z,"#ac9974",{ao:true});
  // Shallow entasis and lipped collar, all within the original pier width.
  const profile=[[.26,.182],[.255,.222],[.245,.258],[.25,.27],[.25,.316],
    [.204,.351],[.206,.42],[.208,.999],[.189,2.08],[.18,2.41],[.205,2.49],
    [.226,2.574],[.22,2.637],[.251,2.68],[.259,2.79],[.265,2.911]];
  const drum=new THREE.LatheGeometry(profile.map(v=>new THREE.Vector2(...v)),24);
  const uv=drum.attributes.uv,pos=drum.attributes.position;
  for(let i=0;i<uv.count;i++)
    uv.setXY(i,uv.getX(i)+.21*z,pos.getY(i)/1.388+.13*x);
  put(stone,drum,x,0,z,"#f5e7cf",{ao:true});
  for(const y of [.371,2.398,2.608,2.724]){
    put(stone,new THREE.TorusGeometry(y<2.4?.205:.249,.018,5,24),x,y,z,"#f6e8cb",{rx:Math.PI/2});
  }
  box(stone,.546,.307,.546,x,3.049,z,"#ecdbb4");
}
