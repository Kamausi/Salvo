// A small, free-standing commode. Its drawer, hand-wound alarm, field
// flowers and letters fall with its deck, independently of the bed.
function vellaraBedside(f,u,floor,seed){
  vellaraCounterMaterials();
  const rand=rng32(51807*seed),pi=Math.PI,bronze="ewerBrass",timber="valeTimber";
  const pale="#f5dfa6",oak=["#9c6442","#8c5330","#ab7851"][seed%3],edge="#c89562";
  const patina="#b38856",ink="#362e29",enamel=["#254340","#6b3424","#3f4650"][seed%3];
  const top=.704,mid=.23;
  const add=(mat,g,x,y,z,c,o)=>fput(mat,g,f,u+x,floor+y,z,c,o);
  const bar=(x,y,z,w,h,d,c,mat=timber,o={})=>fbox(mat,f,u+x,floor+y,z,w,h,d,c,{tu:1.3,...o});
  const turn=profile=>new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),14);
  const leg=turn([[.014,0],[.022,.009],[.014,.031],[.013,.064],[.018,.101],
    [.022,.127],[.016,.141],[.012,.167],[.017,.34],[.024,.418],[.018,.425],
    [.024,.441],[.019,.451],[.019,.491]]);
  for(const x of [-.188,.188])for(const z of [.103,.357]){
    add(timber,leg,x,0,z,oak);
    bar(x,.557,z,.042,.153,.045,oak);
    for(const h of [.086,.42,.467])
      add(bronze,new THREE.CylinderGeometry(.02,.021,.006,10),x,h,z,patina);
  }
  bar(0,.129,mid,.417,.019,.298,oak);
  bar(0,.482,mid,.44,.024,.316,oak);
  bar(0,.495,mid,.429,.006,.31,edge);
  bar(0,.566,mid,.395,.133,.252,"#563422");
  bar(0,.566,.367,.331,.126,.022,oak);
  bar(0,.566,.38,.308,.098,.005,edge);
  bar(0,.566,.383,.299,.09,.006,oak);
  add(bronze,new THREE.CylinderGeometry(.018,.018,.006,12),0,.566,.389,patina,{rx:pi/2});
  add(bronze,new THREE.SphereGeometry(.011,12,7),0,.566,.399,pale);
  bar(0,.64,mid,.431,.016,.316,edge);
  bar(0,.66,mid,.445,.027,.33,oak);
  bar(0,.687,mid,.462,.032,.35,seed&1?"#dbc9af":edge,seed&1?"ewerMarble":timber);
  const surface=new THREE.PlaneGeometry(.462,.35,24,16).rotateX(-pi*.5);
  const a=surface.attributes.position,shade=surface.userData.hearthLight=new Float32Array(a.count);
  const sign=seed%4<2?-1:1,cx=.123*sign,vx=-.116*sign;
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i);
    shade[i]=(.91+.25*z)*(1-.64*Math.exp(-240*((x-vx)**2+(z+.055)**2)))*
      (1-.57*Math.exp(-196*((x-cx)**2+z*z)));
  }
  add(seed&1?"ewerMarble":timber,surface,0,top,mid,"#ffedd0");
  // Twine-tied correspondence on the lower stretcher.
  for(let i=0;i<4;i++)
    bar(-.023,.146+i*.012,.232,.209,.012,.129,i%2?"#d1b488":"#cbbca5","plain",{ry:.12-i*.047});
  bar(-.018,.194,.23,.009,.003,.131,"#80503c","plain");
  // Clock face is painted once. Each pair of hands keeps a different time.
  freightMaterial("vellaraAlarm",256,256,(g,w,h)=>{
    g.fillStyle="#f0e2bc";g.fillRect(0,0,w,h);g.translate(w/2,h/2);
    g.fillStyle="#312925";g.font="bold 35px serif";g.textAlign="center";
    for(let i=0;i<60;i++){
      const r=i*pi/30;
      g.save();g.rotate(r);g.fillRect(-1,-117,2,i%5?6:11);g.restore();
      if(i%5===0)g.fillText(i/5||12,86*Math.sin(r),11-86*Math.cos(r));
    }
    g.font="14px serif";g.fillText("VELLARA",0,41);
  },0,0,.55);
  const cy=top+.103;
  add("metal",new THREE.CylinderGeometry(.077,.077,.057,28),cx,cy,mid,enamel,{rx:pi/2});
  add("vellaraAlarm",new THREE.CircleGeometry(.07,28),cx,cy,mid+.029,"#ffefd7");
  add(bronze,new THREE.TorusGeometry(.072,.005,6,28),cx,cy,mid+.031,pale);
  for(const s of [-1,1]){
    bar(cx+s*.043,top+.024,mid,.008,.048,.011,pale,bronze,{rz:s*.45});
    const bell=turn([[.03,0],[.03,.005],[.027,.011],[.018,.019],[0,.022]]);
    add(bronze,bell,cx+s*.052,cy+.065,mid,pale,{rz:-s*.62});
  }
  for(const l of [.034,.053]){
    const angle=rand()*pi*2;
    bar(cx-l*.5*Math.sin(angle),cy+l*.5*Math.cos(angle),mid+.031,.004,l,.002,ink,"plain",{rz:angle});
  }
  add(bronze,new THREE.SphereGeometry(.005,8,4),cx,cy,mid+.035,pale);
  // Hand-thrown bud vase, a handful of field flowers from the market.
  const glaze=vellaraBottleMaterial(),vz=.176;
  const vase=turn([[.033,0],[.032,.009],[.043,.022],[.048,.056],[.044,.09],
    [.023,.122],[.02,.139],[.025,.148],[.016,.149],[.016,.127]]);
  add(glaze,vase,vx,top,vz,seed%3?"#d4d8be":"#56877f");
  for(const y of [.039,.044,.146])
    add(glaze,new THREE.TorusGeometry(y>.1?.023:.047,.0017,4,16),vx,top+y,vz,enamel,{rx:pi/2});
  const leaf=new THREE.SphereGeometry(1,6,4);
  for(let i=0;i<5;i++){
    const angle=i*2.4,r=.044+.029*rand(),dx=i?r*Math.sin(angle):0,dz=i?r*Math.cos(angle):0;
    const x=vx+dx,z=vz+dz,h=top+(i?.231+.071*rand():.314);
    const stem=new THREE.LineCurve3(new THREE.Vector3(vx,top+.131,vz),new THREE.Vector3(x,h,z));
    add("plain",new THREE.TubeGeometry(stem,1,.0017,4),0,0,0,"#49512d");
    add("plain",leaf,vx+.62*dx,top+.131+.62*(h-top-.131),vz+.62*dz,"#72804a",{sx:.01,sy:.031,sz:.004,rz:i*.97});
    for(let j=0;j<8;j++){
      const theta=j*pi*.25;
      add("plain",leaf,x+.012*Math.sin(theta),h+.009*Math.cos(theta),z-.007*Math.cos(theta),
        seed%3===1?"#ebb68b":"#f6ebcf",{sx:.0045,sy:.013,sz:.003,rz:-theta,rx:-.64});
    }
    add("plain",leaf,x,h,z,"#e8ad36",{sx:.007,sy:.007,sz:.007});
  }
}
