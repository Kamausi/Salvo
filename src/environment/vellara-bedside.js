function vellaraAlarmDial(g,w,h) {
  vellaraDialPaper(g,w,h,"#f0e2bc",0x9157);
  g.fillStyle="#312925";g.font="bold 70px serif";g.textAlign="center";
  for(let i=0;i<60;i++){
    const r=i*Math.PI/30;
    g.save();g.rotate(r);
    const major=i%5===0;
    g.fillRect(major?-2:-1,-234,major?4:2,major?22:12);
    if(major)g.fillRect(-5,-209,10,2);
    g.restore();
    if(major)g.fillText(i/5||12,172*Math.sin(r),22-172*Math.cos(r));
  }
  g.strokeStyle="#856440";g.lineWidth=1.5;
  for(const radius of [22,27,214]){
    g.beginPath();g.arc(0,0,radius,0,2*Math.PI);g.stroke();
  }
  g.font="28px serif";g.fillText("VELLARA",0,82);
}

// Five variations of the pension’s night table. A room’s belongings
// share the floor owner, independently of the bed and walls.
function vellaraBedside(f,u,floor,seed){
  vellaraCounterMaterials();
  const rand=rng32(51807*seed),pi=Math.PI,bronze="ewerBrass",timber="valeTimber";
  const pale="#f5dfa6",oak=["#9c6442","#8c5330","#ab7851"][seed%3],edge="#c89562";
  const patina="#b38856",ink="#362e29",enamel=["#254340","#6b3424","#3f4650"][seed%3];
  const top=.704,mid=.23,shelf=.1385,glaze=vellaraBottleMaterial(true);
  const scene=seed%5,sign=seed%4<2?-1:1;
  const lamp=scene===0,stack=scene===2,tea=scene===3;
  const cx=.103*sign,vx=-.104*sign,cz=stack?.231:.17,vz=stack?.236:.168;
  const bx=.033*sign,bz=.319;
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
  // Contact falloff follows the actual tabletop arrangement. A horizontal
  // book and its folded wire spectacles leave a longer, softer imprint.
  const marks=[[vx,vz,lamp?.073:stack?.082:.046]];
  if(tea)marks.push([cx,.264,.084]);
  else marks.push([cx,cz,stack?.092:.059]);
  if(lamp||scene===1||scene===4)marks.push([bx,bz,.093]);
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i);
    let k=.9+.52*z;
    for(const [px,pz,r] of marks)k*=1-.77*Math.exp(-((x-px)**2+(z+mid-pz)**2)/(r*r));
    shade[i]=k;
  }
  add(seed&1?"ewerMarble":timber,surface,0,top,mid,"#ffedd0");
  // Clock face is painted once. Each pair of hands keeps a different time.
  freightMaterial("vellaraAlarm",512,512,vellaraAlarmDial,0,0,.55);
  const base=tea?shelf:stack?top+.105:top,cy=base+.103;
  const dialZ=tea?.238:cz;
  add("metal",new THREE.CylinderGeometry(.077,.077,.057,28),cx,cy,dialZ,enamel,{rx:pi/2});
  add("vellaraAlarm",new THREE.CircleGeometry(.07,28),cx,cy,dialZ+.029,"#ffefd7");
  add(bronze,new THREE.TorusGeometry(.072,.005,6,28),cx,cy,dialZ+.031,pale);
  for(const s of [-1,1]){
    bar(cx+s*.043,base+.024,dialZ,.008,.048,.011,pale,bronze,{rz:s*.45});
    const bell=turn([[.03,0],[.03,.005],[.027,.011],[.018,.019],[0,.022]]);
    add(bronze,bell,cx+s*.052,cy+.065,dialZ,pale,{rz:-s*.62});
  }
  for(const l of [.034,.053]){
    const angle=rand()*pi*2;
    bar(cx-l*.5*Math.sin(angle),cy+l*.5*Math.cos(angle),dialZ+.031,.004,l,.002,ink,"plain",{rz:angle});
  }
  add(bronze,new THREE.SphereGeometry(.005,8,4),cx,cy,dialZ+.035,pale);
  // Cloth-bound pocket volumes laid spine out. Slightly misaligned covers, raised
  // gold bands and a loose bookmark follow the rotation of the whole volume.
  function book(x,y,z,yaw,tint,ribbon=false){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const bind=(mat,g,u,h,d,col)=>add(mat,g,x+u*c+d*s,y+h,z+d*c-u*s,col,{ry:yaw});
    for(const h of [.002,.033]){
      const board=new THREE.BoxGeometry(.179,.004,.127,6,1,6);
      const p=board.attributes.position,wear=board.userData.roomRadiance=[];
      for(let i=0;i<p.count;i++){
        const u=p.getX(i),v=p.getZ(i),corner=Math.abs(u)>.089&&Math.abs(v)>.063;
        if(corner)p.setXYZ(i,u*.966,p.getY(i),v*.963);
        const k=corner?1:Math.abs(v)>.063||Math.abs(u)>.089?rand()**3:.06*rand();
        wear.push(1+4*k,1+2*k,1+.55*k);
      }
      bind("plain",board,0,h,0,tint);
    }
    const pages=new THREE.BoxGeometry(.172,.027,.112,1,12,1);
    const grain=pages.userData.hearthLight=[];
    for(let i=0;i<pages.attributes.position.count;i++)
      grain.push(.58+.33*rand()+.17*Math.sin(pi*pages.attributes.uv.getY(i)));
    bind("plain",pages,0,.0175,-.003,"#d6bb90");
    const spine=new THREE.CylinderGeometry(.0175,.0175,.177,12).rotateZ(pi/2);
    bind("plain",spine,0,.0175,.05,tint);
    for(const side of [-1,1]){
      for(const d of [.054,.062])
        bind(bronze,new THREE.TorusGeometry(.0176,.001,4,12).rotateY(pi/2),side*d,.0175,.05,patina);
      bind(bronze,new THREE.BoxGeometry(.0012,.001,.099),side*.073,.035,0,patina);
      bind(bronze,new THREE.BoxGeometry(.147,.001,.0012),0,.035,side*.049,patina);
    }
    if(ribbon){
      const tail=new THREE.PlaneGeometry(.043,.011,6,1).rotateX(-pi/2);
      const p=tail.attributes.position;
      for(let i=0;i<p.count;i++){
        const t=p.getX(i)+.0215;
        p.setY(i,-.014*(t/.043)**2);
      }
      tail.computeVertexNormals();
      bind("plain",tail,-.101,.018,-.006,"#a3392b");
    }
  }
  function wire(points,r,col,mat=bronze){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add(mat,new THREE.TubeGeometry(path,10,r,5),0,0,0,col);
  }
  function spectacles(x,y,z){
    const rim=new THREE.TorusGeometry(.023,.0017,5,24).rotateX(-pi/2);
    for(const side of [-1,1]){
      add(bronze,rim,x+.031*side,y+.008,z,pale,{sz:.86});
      const h=y+(side<0?.002:.0045);
      wire([[x+.055*side,y+.008,z],[x+.061*side,h,z-.018],
        [x+.031*side,h,z-.032],[x-.034*side,h,z-.04],[x-.058*side,h,z-.031]],.0014,patina);
    }
    wire([[x-.011,y+.009,z-.009],[x,y+.016,z-.015],[x+.011,y+.009,z-.009]],.0016,pale);
  }
  function letters(x,y,z,n){
    const thickness=n===1?.0026:.008;
    for(let i=0;i<n;i++)
      bar(x,y+(.5+i)*thickness,z,.176,thickness,.107,i%2?"#d1b488":"#e5d3ae","plain",{ry:.1-i*.051});
    const h=y+thickness*n;
    if(n>1){
      bar(x-.028,h+.001,z,.004,.002,.115,"#80503c","plain");
      bar(x,h+.001,z,.178,.002,.004,"#80503c","plain");
      for(const side of [-1,1])
        add("plain",new THREE.TorusGeometry(.011,.0014,4,10),x-.028+.011*side,h+.004,z,"#916742",{rx:pi/2,sy:.55});
    }else{
      // Two scored folds converge under the wax impression.
      for(const side of [-1,1])
        wire([[x+.082*side,h+.0007,z-.042-.008*side],[x,h+.0007,z+.016]],.00075,"#a7855c","plain");
      add("plain",new THREE.CylinderGeometry(.009,.011,.003,9),x,h+.002,z+.016,"#822d20");
      add("plain",new THREE.TorusGeometry(.006,.001,4,10),x,h+.003,z+.016,"#b44133",{rx:pi/2});
    }
  }
  const navy="#263e55",cream="#f6e8cb",wine="#6c3024",pine="#30483c";
  if(stack){
    [wine,pine,navy].forEach((tone,i)=>book(cx,top+.035*i,cz,[.07,-.11,.025][i],tone,i===1));
  }else if(lamp||scene===4){
    book(bx,top,bz,.105*sign,lamp?navy:pine,true);
    if(lamp)spectacles(bx,top+.036,bz+.011);
  }else if(scene===1)letters(bx,top,bz,1);
  if(tea)book(vx,shelf,.224,.09,navy,true);
  else if(lamp||scene===4)letters(-.028*sign,shelf,.238,scene===4?5:3);
  else{
    book(-.03,shelf,.239,.084,pine,true);
    book(-.019,shelf+.035,.235,-.139,wine);
    if(stack)letters(-.016,shelf+.07,.228,1);
  }
  if(tea||stack){
    const x=tea?cx:vx,z=tea?.264:vz,side=tea?sign:-sign;
    const saucer=turn([[0,0],[.035,0],[.046,.002],[.082,.016],[.083,.02],
      [.076,.02],[.048,.007],[.03,.006],[0,.006]]);
    add(glaze,saucer,x,top,z,cream);
    // Cool enamel, tea-darkened interior and chipped spots on the foot.
    const profile=[[.032,0],[.037,.003],[.038,.008],[.038,.014],[.039,.071],
      [.039,.076],[.041,.08],[.039,.082],[.036,.08],[.034,.02],[.032,.005],[0,.005]];
    const mug=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),28);
    const light=mug.userData.roomRadiance=[];
    for(let i=0;i<mug.attributes.position.count;i++){
      const j=i%profile.length,k=Math.floor(i/profile.length)%28;
      if(j<3&&(k===4||k===25||k===26))light.push(.19,.094,.051);
      else if(j>=8)light.push(.69,.59,.5);
      else light.push(.95,.96,1);
    }
    add(glaze,mug,x,top+.006,z,cream);
    for(const [r,y] of [[.076,.02],[.039,.087],[.037,.012]])
      add(glaze,new THREE.TorusGeometry(r,.0018,4,20),x,top+y,z,navy,{rx:pi/2});
    wire([[x+.038*side,top+.073,z],[x+.059*side,top+.07,z],
      [x+.067*side,top+.054,z],[x+.061*side,top+.037,z],[x+.036*side,top+.027,z]],
      .0042,cream,glaze);
    add(glaze,new THREE.CircleGeometry(.035,18),x,top+.044,z,"#452310",{rx:-pi/2});
  }
  if(lamp){
    // An unlit kerosene lamp. A milk-glass globe encloses the burner.
    const foot=turn([[.069,0],[.071,.008],[.061,.017],[.036,.024],[.022,.053],
      [.04,.067],[.053,.083],[.055,.104],[.045,.126],[.022,.137],[.025,.148]]);
    add(bronze,foot,vx,top,vz,patina);
    const globe=turn([[.042,.147],[.064,.157],[.076,.179],[.079,.21],[.071,.234],
      [.05,.251],[.032,.263],[.034,.272],[.029,.273]]);
    add("plain",globe,vx,top,vz,cream);
    const chimney=turn([[.025,.267],[.022,.284],[.019,.32],[.022,.336],[.019,.339],[.017,.313]]);
    add(glaze,chimney,vx,top,vz,"#c9bbaa");
    for(const [r,y] of [[.062,.014],[.054,.087],[.054,.102],[.042,.149],[.033,.272]])
      add(bronze,new THREE.TorusGeometry(r,.0036,5,18),vx,top+y,vz,pale,{rx:pi/2});
    add(bronze,new THREE.CylinderGeometry(.01,.01,.038,9),vx,top+.122,vz+.047,pale,{rx:pi/2});
  }else if(!stack){
    const slender=tea||scene===1;
    const vase=turn(slender?[[.03,0],[.033,.011],[.031,.103],[.019,.117],
      [.013,.161],[.017,.164],[.016,.17],[.011,.17],[.011,.152]]:
      [[.033,0],[.032,.009],[.043,.022],[.048,.056],[.044,.09],
       [.023,.122],[.02,.139],[.025,.148],[.016,.149],[.016,.127]]);
    add(glaze,vase,vx,top,vz,slender?"#43645c":"#d4d8be");
    for(const y of [.039,.044])
      add(glaze,new THREE.TorusGeometry(slender?.032:.047,.0017,4,16),vx,top+y,vz,enamel,{rx:pi/2});
    const leaf=new THREE.SphereGeometry(1,6,4),petals=tea?5:8;
    for(let i=0;i<(tea?3:5);i++){
      const angle=i*2.4,r=.044+.029*rand(),dx=i?r*Math.sin(angle):0,dz=i?r*Math.cos(angle):0;
      const x=vx+dx,z=vz+dz,h=top+(i?.231+.071*rand():.314),root=top+(slender?.16:.131);
      wire([[vx,root,vz],[vx+.45*dx,root+.64*(h-root),vz+.43*dz],[x,h,z]],.0017,"#49512d","plain");
      add("plain",leaf,vx+.45*dx,root+.64*(h-root),vz+.43*dz,"#72804a",{sx:.01,sy:.031,sz:.004,rz:i*.97});
      const lean=.23+rand()*.8;
      for(let j=0;j<petals;j++){
        const theta=j*2*pi/petals+i*.69,r=.01+.004*rand(),q=r*Math.cos(theta);
        add("plain",leaf,x+r*Math.sin(theta),h+q*Math.cos(lean),z-q*Math.sin(lean),
          tea?"#b43d2d":scene===1?"#ebb68b":"#f6ebcf",{sx:tea?.01:.0045,sy:r+.001,sz:.003,rz:-theta,rx:-lean});
      }
      add("plain",leaf,x,h,z,tea?ink:"#e8ad36",{sx:.007,sy:.007,sz:.007});
    }
  }
}
