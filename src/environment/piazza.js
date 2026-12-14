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

// The eight nozzles strike a common radius. Fold the water into eight
// sectors to locate the nearest disturbance in one sample. The wave train
// dies out before the sector boundary. The raised bowl gets small wavelets.
function vellaraRipples(material,reach) {
  if(material.userData.fountain)return;
  material.userData.fountain=true;
  material.customProgramCacheKey=()=>'vellara-water';
  material.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{
      clockWater:GRASS_T,flowField:{value:atmosphereTile},waterSky:WET_SKY,
      jetRadius:{value:reach}
    });
    sh.fragmentShader=`
      uniform float clockWater,jetRadius;
      uniform vec3 waterSky;
      uniform sampler2D flowField;
    `+sh.fragmentShader.replace('#include <map_fragment>',`
      vec3 poolWorld=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
      vec2 p=poolWorld.xz;
      vec2 a=texture2D(flowField,p*.91+clockWater*vec2(.036,.047)).gb;
      vec2 b=texture2D(flowField,p*1.64-clockWater*vec2(.082,.032)).rg;
      vec2 wave=a+b-1.;
      vec2 octant=abs(p);
      float azimuth=step(.41421356*max(octant.x,octant.y),min(octant.x,octant.y));
      vec2 cardinal=step(octant.yx,octant.xy);
      vec2 jet=sign(p)*mix(cardinal,vec2(.70710678),azimuth)*jetRadius;
      vec2 radial=p-jet;
      float radius=length(radial);
      float energy=(1.-smoothstep(.04,.48,radius))*(1.-step(1.,poolWorld.y));
      float phase=radius*67.-clockWater*15.+wave.x*1.7;
      float ring=cos(phase)*energy;
      vec2 slope=wave*.38+.087*ring*radial/max(.02,radius);
      vec4 tiles=texture2D(map,vUv+.038*slope);
      diffuseColor*=mapTexelToLinear(tiles);
      diffuseColor.rgb*=.72+.21*ring+.44*wave.y;
    `).replace('#include <normal_fragment_maps>',`
      normal=normalize(mat3(viewMatrix)*vec3(slope.x,1.,slope.y));
    `).replace('#include <tonemapping_fragment>',`
      vec3 viewDir=normalize(vViewPosition);
      vec3 reflectedRay=reflect(-viewDir,normal)*mat3(viewMatrix);
      float fresnel=.022+.978*pow(1.-clamp(dot(viewDir,normal),0.,1.),5.);
      float opening=smoothstep(.08,.62,reflectedRay.y+.25*abs(reflectedRay.z));
      vec3 arch=mix(vec3(.19,.139,.086),waterSky,opening);
      float foam=energy*smoothstep(.02,.39,ring+.7*wave.y);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,arch,.12+.75*fresnel);
      gl_FragColor.rgb+=.22*foam;
      #include <tonemapping_fragment>
    `);
  };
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
    g.fillStyle="#303e3a";g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=16)for(let y=0;y<h;y+=16){
      g.fillStyle=["#536d63","#768474","#678681","#608079"][Math.floor(R()*4)];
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
  vellaraRipples(MAT.vellaraPool,reach);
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
  // Keep the stipple below the size of a fruit even at the closest stall.
  // The lower arc is shaded by the woven rim and its neighbours.
  freightMaterial("vellaraPeel",128,64,(g,w,h)=>{
    const R=rng32(9862);
    const shade=g.createLinearGradient(0,0,0,h);
    for(const [t,c] of [[0,"#675739"],[.12,"#dacc96"],[.3,"#f3ecdd"],
        [.53,"#dfd4bf"],[.81,"#998979"],[1,"#48322c"]])shade.addColorStop(t,c);
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    for(let i=0;i<2100;i++){
      const x=w*R(),y=h*R();
      g.fillStyle=i%16===0?"#4f331179":i%2?"#39270226":"#fff1c438";
      g.fillRect(x,y,.4+R()*1.1,.35+.6*R());
    }
  },.18,0,.51);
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
  const tint=["#d2a322","#5c3254","#d06710","#962e36"][kind];
  put("plain",new THREE.CylinderGeometry(radius*.97,radius*.96,.02,14),p.x,p.y+h,p.z,mixHex(tint,"#2c1a12",.52));
  const fruit=new THREE.SphereGeometry(1,9,6);
  const P=fruit.attributes.position;
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
    const radius=1+.039*Math.cos(5*Math.atan2(x,z))*(1-.6*y*y);
    const pole=Math.abs(y)**18;
    const stretch=kind===0?1.07+.085*pole:1-.155*pole;
    P.setXYZ(i,x*radius,y*stretch,z*radius);
  }
  fruit.computeVertexNormals();
  const n=kind===1?31:14;
  for(let i=0;i<n;i++){
    const a=i*2.4,d=radius*(kind===1?.79:.73)*Math.sqrt(i/n);
    const s=radius*(kind===1?.151:.229)*(.87+.29*rand());
    const x=p.x+Math.cos(a)*d,y=p.y+h+s*(1.59-i/n)+rand()*.014,z=p.z+Math.sin(a)*d;
    const blush=mixHex(tint,i%3?"#f1aa42":"#541c24",.25*rand());
    put("vellaraPeel",fruit,x,y,z,blush,
      {sx:s,sy:s,sz:s,ry:rand()*6,rz:(rand()-.5)*(kind===0?2.64:1.12)});
    if(i%4===0&&kind!==0&&kind!==1){
      seg("wood",new THREE.Vector3(x,y+s*.73,z),new THREE.Vector3(x+.006,y+s*1.18,z),.005,"#49351c");
    }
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

// The old port's cobalt enamel street plaques are cousins of the numbered
// quay plates. A street is named by its alignment, never by the camera.
function vellaraStreet(f,b,S) {
  if(!Number.isInteger(b.i)||f.W<3.4||b.h<4)return;
  const rand=rng32(3461*b.i+247*f.nx+163*f.nz);
  const a=f.W*.5, iron="#413e34";
  // Stone quoins interrupt the flat plaster at exposed corners. Use a thin
  // reveal so the cap stones meet even round a ninety-degree turn.
  for(const side of [-1,1]) {
    const [cx,cz]=fpoint(f,side*(a-.09),.26);
    if(!exposed(cx,cz))continue;
    const n=Math.round((b.h-.96)/.36),step=(b.h-.96)/n;
    const base=mixHex(S.stone,"#917251",.29);
    const edge=side*(a-.13);
    for(let j=0;j<n;j++){
      const w=(j%2===+(f.nz===0)?.298:.181)+.039*rand();
      const y=.602+step*(j+.5);
      const shade=mixHex(base,j<2?"#594535":"#e8d2a8",rand()*.22);
      fbox("valeLime",f,side*(a-w*.5),y,.017,w+.012,step-.012,.052,shade,{tu:1.19});
    }
    if(side<0||rand()<.26)continue;
    // Shallow ceramic and ironwork remain inside the depth of the reveals.
    for(const y of [.98,2.67]){
      fbox("metal",f,edge,y,.06,.136,.061,.056,iron);
      fput("metal",new THREE.CylinderGeometry(.02,.02,.029,6),f,edge,y,.096,
        "#92754a",{rx:Math.PI/2});
    }
  }
  if(Math.abs(f.cx*f.nx+f.cz*f.nz)>22)return;
  const spot=rand(), u=-a+.59;
  if(spot<.45&&f.W>4.1&&b.h>=5){
    if(!MAT.vellaraStreets){
      oasisWaterSkin("vellaraStreets",512,512,(g,w,h)=>{
        const rng=rng32(174);
        const titles=["PIAZZA DELLA FONTE","VIA CAMPANA","VIA DEI LIMONI","VICO DEI MOLI"];
        g.textAlign="center";
        for(let i=0;i<4;i++){
          const y=i*128;
          g.fillStyle="#32271e";g.fillRect(0,y,w,128);
          g.fillStyle="#183846";g.fillRect(4,y+4,w-8,120);
          g.strokeStyle="#d0bc91";g.lineWidth=3;g.strokeRect(11,y+11,w-22,106);
          g.font="bold 20px serif";g.fillStyle="#ecbf76";g.fillText("C I T T À    D I    V E L L A R A",256,y+43);
          g.font="bold 40px serif";g.fillStyle="#f2e1c4";g.fillText(titles[i],256,y+92,448);
          for(const x of [24,w-24]){
            g.fillStyle="#ac8956";g.beginPath();g.arc(x,y+64,6,0,2*Math.PI);g.fill();
            g.fillStyle="#221206";g.fillRect(x-4,y+63,8,2);
          }
          for(let j=0;j<1600;j++){
            g.fillStyle=rng()<.5?"#c2b08060":"#29170a38";
            g.fillRect(rng()*w,y+3+rng()*121,rng()*3,rng()*1.9);
          }
        }
      },.45,.18);
    }
    const street=f.nx?(Math.abs(f.cx)<9?0:1):(Math.abs(f.cz)<12?2:3);
    const plate=new THREE.PlaneGeometry(.909,.229),uv=plate.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,(3-street+.016+.968*uv.getY(i))/4);
    fbox("metal",f,u,2.863,.057,.93,.241,.041,iron);
    fput("vellaraStreets",plate,f,u,2.863,.079,"#ffffff");
  }
  if(spot>.55 && b.h>=5){
    const x=a-.346;
    wallLamp(f,x,2.992);
    fbox("metal",f,x,2.07,.044,.017,1.66,.038,iron);
    fbox("metal",f,x,1.287,.063,.139,.201,.071,"#544c3e");
    fbox("metal",f,x,1.289,.109,.127,.18,.02,"#806d58");
    for(const v of [-1,1])fbox("metal",f,x,2.071+.49*v,.063,.069,.029,.027,"#977749");
  }
  if(f.vines || Math.abs(f.cx)<8){
    const dry=["#956730","#a28b42","#865630","#594a2d","#666633"];
    // Creased leaves and petals catch in recesses along walls and drains.
    const leaf=new THREE.BufferGeometry();
    leaf.setAttribute("position",new THREE.Float32BufferAttribute(
      [-1,0,0,-.16,.22,-.45,.98,0,0,-.19,.17,.47],3));
    leaf.setIndex([0,2,1,0,3,2]);leaf.computeVertexNormals();
    for(let j=0;j<3;j++){
      const centre=(rand()-.5)*(f.W-.2);
      for(let i=0;i<14;i++){
        const s=.014+.035*rand(),x=centre+.87*(rand()-.5),out=.13+rand()**2*1.45;
        const [X,Z]=fpoint(f,x,out);
        if(!exposed(X,Z))continue;
        const tint=f.vines&&rand()<.3?"#aa3653":dry[Math.floor(rand()*dry.length)];
        fput("plain",leaf,f,x,Math.abs(X)<6?.015:.004,out,tint,{ry:rand()*6.28,sx:s,sy:s,sz:s});
      }
    }
  }
}

function vellaraDrain(f,u,h) {
  // Copper scupper, pipe and wrought clamps are keyed to the existing
  // authored drain position. The stand-off clears the carved base course.
  const patina="#596453",iron="#453b31";
  fput("metal",new THREE.CylinderGeometry(.051,.055,h-.29,9),f,u,(h-.035)*.5,.115,patina);
  fput("metal",new THREE.CylinderGeometry(.115,.055,.176,9),f,u,h-.128,.115,"#735140");
  fput("metal",new THREE.CylinderGeometry(.059,.072,.188,9),f,u,.124,.153,patina,{rx:-.54});
  for(const y of [.255,1.23,2.996,h-.38]){
    if(y>h-.24)continue;
    fbox("metal",f,u,y,.033,.152,.052,.084,iron);
    fput("metal",new THREE.CylinderGeometry(.061,.062,.057,9),f,u,y,.115,iron);
  }
}
