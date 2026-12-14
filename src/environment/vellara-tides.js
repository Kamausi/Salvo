// Engraved charts and station records share one atlas on both landings.
// Canvas origin is at the upper left. The ledger labels occupy the last
// two narrow columns under the dial.
function vellaraTidePrint(g,w,h){
  const rand=rng32(191705),{sin,cos,PI}=Math;
  const ink="#403526",water="#425963",red="#843c2d",gold="#d4ac66";
  function rule(x,y,x1,y1,c=ink,l=1){
    g.strokeStyle=c;g.lineWidth=l;g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.stroke();
  }
  function ring(x,y,r,c,l=1){
    g.strokeStyle=c;g.lineWidth=l;g.beginPath();g.arc(x,y,r,0,2*PI);g.stroke();
  }
  function type(text,x,y,size,span,c=ink,face=""){
    g.fillStyle=c;g.font=face+" "+size+"px Georgia, serif";g.textAlign="center";
    g.fillText(text,x,y,span);
  }
  function frame(x,y,width,height,c,l=1){
    g.strokeStyle=c;g.lineWidth=l;g.strokeRect(x,y,width,height);
  }
  function note(text,x,y,size,span){
    g.save();g.translate(x,y);g.rotate(-.04);g.transform(1,0,-.14,1,0,0);
    type(text,0,0,size,span,"#344652","italic");
    g.restore();
  }
  function sheet(x,y,width,height,fill){
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,width,height);g.clip();
    g.fillStyle=fill;g.fillRect(0,0,width,height);
    frame(14,14,width-28,height-28,"#75533142",20);
    frame(23,23,width-46,height-46,"#62452738",9);
  }
  function rose(x,y,r){
    g.save();g.translate(x,y);
    for(let i=0;i<32;i++){
      g.rotate(PI/16);rule(0,-r,0,-r*(i%4?.93:.85),ink,1.7);
      if(i%2)continue;
      const l=-r*(i%8?i%4?.46:.71:.94);
      g.fillStyle=i%4?water:ink;g.beginPath();g.moveTo(0,0);g.lineTo(-.11*r,.41*l);
      g.lineTo(0,l);g.fill();g.lineTo(.11*r,.41*l);g.closePath();g.stroke();
    }
    for(const s of [.1,.81,.87,1])ring(0,0,r*s,ink,1.2);
    type("N",0,-r-7,.37*r,r,ink,"bold");g.restore();
  }

  // A portolan of the fictional gulf. Hachures, soundings and rhumb lines
  // are drawn in paper coordinates, so they bend with the curled sheet.
  sheet(0,0,768,1024,"#e5d7b3");
  const coast=y=>527+77*cos(y*.012)+85*sin(.018*y+1)+30*cos(.044*y)+6*sin(.178*y);
  g.fillStyle="#aaafa337";g.fillRect(37,37,694,950);
  for(let i=0;i<22;i++){
    rule(37,37+i*45,730,37+i*45,"#5964536e");
    if(i<16)rule(37+i*46,37,37+i*46,985,"#5964536e");
  }
  for(const [x,y] of [[196,364],[368,823],[501,126]]){
    for(let i=0;i<16;i++){
      const a=i*PI/16,dx=1300*cos(a),dy=1300*sin(a);
      rule(x-dx,y-dy,x+dx,y+dy,i%4?"#3d4c4c76":"#8d4d3d90",i%4?.8:1.6);
    }
  }
  for(const d of [43,22,0]){
    g.beginPath();g.moveTo(768,0);
    for(let y=0;y<=1024;y+=3)g.lineTo(coast(y)-d+5*rand(),y);
    g.lineTo(768,1024);
    g.fillStyle=d?"#95b4b032":"#cebe94";g.fill();
    g.strokeStyle=d?"#526866a0":ink;g.lineWidth=d?1:2.4;g.stroke();
  }
  for(let i=0;i<780;i++){
    const y=42+940*rand(),x=coast(y)+7+100*rand();
    rule(x,y,x+6+12*rand(),y+8*sin(.019*y),"#60523079");
  }
  g.fillStyle="#785c4c93";
  for(let i=0;i<41;i++){
    const y=519+rand()*77;
    g.fillRect(coast(y)+5+77*rand(),y,3+11*rand(),4);
  }
  const soundings=[[196,364],[368,823]];
  for(let i=0;i<220;i++){
    const y=208+674*rand(),x=63+rand()*(coast(y)-104);
    if(Math.abs(y-652)<22||
      soundings.some(([a,b],j)=>Math.hypot(x-a,(y-b)*1.2)<(j<2?93:35)))continue;
    type(3+Math.floor((coast(y)-x)*.23*rand()),x,y,14,24,water,"italic");
    soundings.push([x,y]);
  }
  rose(196,364,75);rose(368,823,50);
  for(const [x,y,name] of [[604,134,"P.ta Croce"],[547,372,"S. Pietro"],[594,627,"VELLARA"],
      [599,744,"Capo delle Torri"],[553,892,"Faro di S. Lucia"]])
    type(name,x,y,21,148,ink,"italic bold");
  g.fillStyle="#ecdfc1";g.fillRect(129,72,363,117);
  frame(133,76,355,109,ink,2);frame(137,80,347,101,ink);
  type("GOLFO DI VELLARA",310,121,31,315,ink,"bold");
  type("Rilievi del 1907   •   Scala 1 : 25 000",310,152,17,305,ink,"italic");
  type("MARE    ADRIATICO",235,658,22,335,water,"italic");
  for(let i=0;i<6;i++){
    g.fillStyle=i%2?ink:"#d9cbab";g.fillRect(89+i*51,937,51,10);
    frame(89+i*51,937,51,10,ink);type(i,89+i*51,931,14,23);
  }
  frame(30,30,708,964,ink,3);frame(36,36,696,952,ink);
  g.restore();

  sheet(768,0,576,1024,"#eadbbb");
  frame(32,32,512,960,ink,2);
  type("TAVOLE",288,86,47,414,ink,"bold");
  type("DELLE MAREE",288,136,50,491,ink,"bold");
  rule(50,156,526,156,ink,2);rule(50,161,526,161,ink);
  type("PORTO DI VELLARA   •   MAGGIO 1917",288,190,21,450,ink,"bold");
  for(const [i,title] of ["Giorno","Alta","Bassa","Alta","Bassa","Metri"].entries())
    type(title,88+80*i,227,18,75,ink,"italic bold");
  for(let i=0;i<=6;i++)rule(48+80*i,203,48+80*i,923,ink);
  for(let i=0;i<=31;i++){
    const y=239+22*i;rule(48,y,528,y,ink,i%5?.75:1.6);
    if(i===31)break;
    const tint=i%7===5?red:ink;
    type(i+1,88,y+17,17,69,tint,"bold");
    for(let j=0;j<4;j++){
      const m=(98+50*i+373*(j%2))%745+745*Math.floor(j/2);
      const t=m>=1440?"—":Math.floor(m/60)+"."+String(m%60).padStart(2,"0");
      type(t,168+j*80,y+16,17,65,tint);
    }
    type((.76+.31*cos(.425*i)).toFixed(2).replace(".",","),488,y+16,16,63,tint);
  }
  note("Controllato il 3 maggio",216,965,24,290);
  ring(465,931,43,"#76342691",3);ring(465,931,37,"#76342691",1.5);
  type("PORTO",465,935,17,66,"#763426b3","bold");g.restore();

  // The pointer and its adjustable brass reference hand are separate meshes.
  sheet(1344,0,704,704,"#ede1c1");
  g.translate(352,352);
  const shadow=g.createRadialGradient(-58,-80,36,0,0,341);
  shadow.addColorStop(0,"#fff4d5");shadow.addColorStop(.84,"#e8d6af");
  shadow.addColorStop(1,"#84623e");g.fillStyle=shadow;g.fillRect(-352,-352,704,704);
  for(const r of [43,48,264,302,309,320])ring(0,0,r,ink,r===302?3:1);
  for(let i=-40;i<=40;i++){
    g.save();g.rotate(i*PI/56);
    rule(0,-297,0,i%5?-281:-264,ink,i%5?1.8:3.5);
    if(i%5===0)type(760+i,0,-239,21,55,ink,"bold");
    g.restore();
  }
  for(const [i,label] of ["Tempesta","Pioggia","Variabile","Bello","Secco"].entries()){
    g.save();g.rotate((i-2)*.96);
    type(label,0,-174,29,154,ink,"italic bold");g.restore();
  }
  type("BAROMETRO",0,119,37,321,ink,"bold");
  type("A N E R O I D E",0,151,20,260);
  type("F.lli   V E N T U R I",0,196,18,228,red,"italic");
  type("VELLARA",0,222,20,200);
  g.restore();

  // Meteorological log and the keeper's folded letter.
  for(const i of [0,1]){
    sheet(1344+i*240,704,240,320,i?"#dfc8a0":"#eddeb9");
    if(!i){
      type("OSSERVATORIO",120,41,19,186,ink,"bold");
      type("Vellara   •   18 maggio 1917",120,61,12,188,red,"italic");
      for(let j=0;j<19;j++)rule(24+j*10.7,77,24+j*10.7,186,"#526d7666");
      for(let j=0;j<12;j++)rule(24,77+j*10,217,77+j*10,"#526d7666");
      for(const j of [0,1]){
        g.beginPath();
        for(let k=0;k<=25;k++)g.lineTo(24+7.72*k,126+21*cos(k*.35+1.8*j)+17*sin(k*.13+j)+6*rand());
        g.strokeStyle=j?red:water;g.lineWidth=2;g.stroke();
      }
      note("Barometro in calo",117,221,18,178);
      note("Vento di levante",107,248,18,158);
      note("ore 6 e 30",150,280,18,119);
    }else{
      for(let j=0;j<10;j++)rule(22,51+j*24,216,51+j*24,"#45607052");
      for(const [j,text] of ["Vellara, 16 maggio","Carissimo Pietro,","il mare si alza.","Ho lasciato il registro",
        "alla torre, accanto","alle carte del porto.","A domani.","Tuo fratello","Giacomo"].entries())
        note(text,j>6?139:110,47+24*j,17,j>6?120:177);
      rule(104,247,198,234,water);
    }
    g.restore();
  }
  for(let i=0;i<10;i++){
    const x=1824+i%2*112,y=704+Math.floor(i/2)*64;
    g.fillStyle=i%3?"#57362a":"#383c30";g.fillRect(x,y,112,64);
    frame(x+6,y+6,100,52,gold,1.6);
    type(i%2?"VENTI":"MAREE",x+56,y+29,19,85,gold,"bold");
    type(1908+i,x+56,y+48,17,80,gold);
  }
  // Finger marks, tide stains, broken fibres and discoloured fold lines.
  for(let i=0;i<295;i++){
    const x=rand()*w,y=rand()*h,r=3+44*rand()**2;
    const mark=g.createRadialGradient(x,y,0,x,y,r);
    mark.addColorStop(0,"#77421a16");mark.addColorStop(.76,"#8e4f1924");mark.addColorStop(1,"#ae682000");
    g.fillStyle=mark;g.fillRect(x-r,y-r,r*2,r*2);
  }
  for(let i=0;i<9000;i++){
    g.fillStyle=i%4?"#55351c38":"#fff0c144";
    g.fillRect(w*rand(),h*rand(),.8+5*rand()**4,.7+2*rand()**6);
  }
  for(const x of [385,1052]){
    rule(x,21,x+2,1004,"#56361930",4);rule(x+3,21,x+5,1004,"#fff6d648",3);
  }
}

function vellaraTides(f,u,floor,east){
  const paper="vellaraTidePaper",rand=rng32(east?71113:71117);
  freightMaterial(paper,2048,1024,vellaraTidePrint,0,0,.8);
  const {PI,sin,cos}=Math,sign=east?1:-1,center=.154*sign;
  const wood="valeTimber",metal=vellaraAlloy(),oak="#805134",trim="#ae7b4f",dark="#452919";
  const brass="#d1a665",bronze="#926738",black="#272423",gold="#ebca84";
  const add=(m,g,x,y,z,c,o)=>fput(m,g,f,u+x,floor+y,z,c,o);
  const bar=(x,y,z,w,h,d,c,m=wood,o={})=>fbox(m,f,u+x,floor+y,z,w,h,d,c,{tu:.77,...o});
  function tube(points,r,c,m=metal,n=8){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add(m,new THREE.TubeGeometry(path,n,r,5),0,0,0,c);
  }
  function disc(x,y,z,r,d,c,m=metal){
    add(m,new THREE.CylinderGeometry(r,r,d,r>.06?44:10),x,y,z,c,{rx:PI/2});
  }
  function tile(g,x,y,w,h){
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,(x+w*uv.getX(i))/2048,1-(y+h*(1-uv.getY(i)))/1024);
    return g;
  }
  // Aneroid instrument beside the papers. Turn the brass bezel in depth,
  // with a dark reveal around the silvered scale and a brass hanging ring.
  const bx=-.35*sign,by=east?1.535:1.556;
  disc(bx,by,.016,.143,.024,dark,wood);
  const profile=[[.136,0],[.144,.004],[.145,.013],[.141,.019],[.135,.022],
    [.13,.028],[.129,.036],[.125,.039],[.119,.037],[.114,.026],[.114,.019]];
  const housing=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),44);
  const patina=housing.userData.roomRadiance=[];
  for(let i=0;i<housing.attributes.position.count;i++){
    const k=i%profile.length,v=.82+.14*sin(i*.087)+.05*cos(i*3);
    const stain=k===4||k===9?.48:k<2?.7:1;
    patina.push(v*stain,v*stain,v);
  }
  add(metal,housing,bx,by,.024,brass,{rx:PI/2});
  add(paper,tile(new THREE.CircleGeometry(.117,48),1352,8,688,688),bx,by,.047,"#fff8e4");
  for(const r of [.131,.141])add(metal,new THREE.TorusGeometry(r,.0019,5,44),bx,by,r>.14?.042:.051,gold);
  for(let i=0;i<6;i++){
    const a=PI*i/3,x=bx+.136*sin(a),y=by+.136*cos(a);
    disc(x,y,.047,.004,.004,bronze);
    bar(x,y,.049,.006,.001,.0008,black,"plain",{rz:a});
  }
  for(const ref of [false,true]){
    const a=ref?(east?.12:-.27):(east?.61:-.81),z=ref?.057:.052,col=ref?bronze:black;
    const len=ref?.087:.097;
    bar(bx-.5*len*sin(a),by+.5*len*cos(a),z,.003,len,.002,col,metal,{rz:a});
    add(metal,new THREE.ConeGeometry(.0045,.021,6),bx-len*sin(a),by+len*cos(a),z,col,{rz:a});
    if(!ref){
      bar(bx+.019*sin(a),by-.019*cos(a),z,.003,.038,.002,black,metal,{rz:a});
      disc(bx+.038*sin(a),by-.038*cos(a),z,.006,.002,black);
    }
  }
  disc(bx,by,.058,.009,.018,brass);
  disc(bx,by,.068,.004,.004,bronze);
  bar(bx,by+.149,.033,.013,.024,.013,bronze,metal);
  add(metal,new THREE.TorusGeometry(.023,.003,6,20),bx,by+.179,.033,brass);
  disc(bx,by+.199,.024,.005,.039,black);
  disc(bx,by+.199,.046,.008,.007,bronze);

  // Moulded stained oak rack, pegged side brackets and two brass rails.
  const low=1.09,high=1.325;
  for(let j=-3;j<=3;j++)bar(center+j*.091,1.51,.014,.09,.432,.02,j%2?dark:oak);
  for(const y of [low,high]){
    bar(center,y-.014,.089,.698,.027,.161,oak);
    bar(center,y-.005,.169,.706,.008,.009,trim);
    bar(center,y-.023,.169,.699,.007,.007,dark);
    bar(center,y-.036,.027,.638,.026,.039,dark);
    for(const s of [-1,1]){
      const x=center+.303*s;
      tube([[x,y-.023,.14],[x,y-.046,.079],[x,y-.083,.042],[x,y-.136,.022]],.012,oak,wood);
      bar(x,y-.084,.017,.034,.139,.022,dark);
      disc(x,y-.135,.029,.005,.004,brass);
    }
  }
  for(const side of [-1,1]){
    const x=center+side*.321;
    bar(x,1.413,.026,.029,.671,.042,oak);
    bar(x,1.517,.049,.01,.403,.008,trim);
    disc(x,1.731,.059,.007,.014,brass);
  }
  bar(center,1.722,.03,.673,.03,.045,oak);
  bar(center,1.734,.049,.684,.007,.015,trim);
  for(const [y,h,z] of [[high,high+.042,.132],[low,low+.029,.159]]){
    bar(center,h,z,.635,.004,.004,brass,metal);
    for(const side of [-1,1]){
      const x=center+.315*side;
      add(metal,new THREE.CylinderGeometry(.003,.005,h-y,8),x,(y+h)*.5,z,bronze);
      add(metal,new THREE.SphereGeometry(.007,8,4),x,h+.002,z,gold);
    }
  }

  // Hanging charts pinned at the top, crinkled at old folds. Roll the
  // lower corners towards the reader, just behind the brass guard.
  const crops=[[7,7,754,1010],[775,7,562,1010],[1350,710,228,308],[1590,710,228,308]];
  function page(id,offset,w,h,top,z,slant){
    const x=center+offset*sign,nx=w>.2?12:8,ny=h>.3?16:10;
    const g=new THREE.PlaneGeometry(w,h,nx,ny),{position:p,uv}=g.attributes;
    const light=g.userData.hearthLight=[],bend=2*PI*rand();
    for(let i=0;i<p.count;i++){
      const s=uv.getX(i)-.5,t=1-uv.getY(i);
      const fold=Math.exp(-1296*(s+.027*t)**2),edge=(s*2)**8;
      const curl=(.007+.012*edge)*t**7;
      const out=.004+.003*sin(bend+15*s+5*t)+.003*fold+t*.026+curl;
      p.setXYZ(i,s*w+slant*t+.001*rand(),-t*h+curl*.63+.003*t*sin(8*s+bend),out);
      light.push((1-.14*fold-.12*t**5-.17*edge)*(.68+.38*Math.min(1,6*t))*(.95+.07*rand()));
    }
    g.computeVertexNormals();
    add(paper,tile(g,...crops[id]),x,top,z,"#fff8e4");
    // Plain reverse is visible through the gap behind the paper when
    // passing close to the rack. Rewind the same silhouette.
    const back=g.clone(),index=back.index.array;
    for(let i=0;i<index.length;i+=3){
      const k=index[i];index[i]=index[i+1];index[i+1]=k;
    }
    back.computeVertexNormals();
    add("plain",back,x,top,z-.0005,"#b59b76");
    if(top>1.68){
      for(const s of [-1,1]){
        const clip=x+s*w*.31;
        bar(clip,1.721,(z+.049)*.5,.011,.012,z+.012-.037,bronze,metal);
        bar(clip,1.706,z+.012,.01,.039,.011,bronze,metal,{rx:-.18});
        disc(clip,1.691,z+.019,.007,.007,gold);
      }
    }else{
      disc(x,top-.012,(z+.029)*.5,.002,z-.015,bronze);
      disc(x,top-.012,z+.01,.005,.008,brass);
    }
  }
  page(0,-.168,.256,.358,1.712,.052,-.009*sign);
  page(1,.019,.202,.363,1.706,.068,.009*sign);
  page(east?3:2,.2,.185,.25,1.713,.052,.006*sign);
  page(east?2:3,.218,.143,.192,1.553,.081,-.018*sign);

  // One log per year. Worn boards, darkened page edges, rounded leather
  // spines with hand-stamped titles and a final loose volume leaning out.
  const colours=["#4a3526","#713b28","#323e39","#65422a","#423431"];
  let cursor=-.292;
  for(let i=0;i<7;i++){
    const h=.152+.035*rand(),r=.016+.003*rand();
    const z=.118+.008*rand(),tilt=i===6?.208*sign:0;
    const x=center+sign*(cursor+r+h*Math.abs(sin(tilt)));
    cursor+=2*r+.0009;
    const root=low+Math.abs(sin(tilt))*r,tint=colours[(i+(east?2:0))%5];
    const put=(m,g,dx,y,d,c)=>add(m,g,x+dx*cos(tilt)-y*sin(tilt),
      root+dx*sin(tilt)+y*cos(tilt),z+d,c,{rz:tilt});
    for(const side of [-1,1])
      put("plain",new THREE.BoxGeometry(.003,h,.092),side*(r-.0015),h/2,-.046,tint);
    put("plain",new THREE.BoxGeometry(2*r-.006,h-.008,.089),0,h/2,-.046,"#b99b71");
    const spine=new THREE.CylinderGeometry(r,r,h,10,4,true,-PI/2,PI);
    const wear=spine.userData.roomRadiance=[];
    for(let k=0;k<spine.attributes.position.count;k++){
      const t=spine.attributes.uv.getY(k),fade=t===0||t===1?rand()**2:.06*rand();
      wear.push(1+2*fade,1+1.3*fade,1+.72*fade);
    }
    put("plain",spine,0,h/2,0,tint);
    for(const t of [.089,.48,.716,.91])
      put("plain",new THREE.CylinderGeometry(r+.001,r+.001,.002,10,1,true,-PI/2,PI),
        0,t*h,0,t===.48||t===.716?trim:bronze);
    const id=i+(east?3:0),label=new THREE.CylinderGeometry(r+.0006,r+.0006,.018,8,1,true,-1.09,2.18);
    tile(label,1827+112*(id%2),707+64*Math.floor(id/2),106,58);
    put(paper,label,0,.602*h,0,"#fff4d6");
  }
  const x=center+.178*sign,z=.093;
  for(let i=0;i<9;i++){
    const h=low+.003+.006*i,yaw=.132*(rand()-.5),width=.197+.019*rand();
    const stack=new THREE.BoxGeometry(width,.006,.106+.006*rand(),7,3,1);
    const p=stack.attributes.position,wear=stack.userData.hearthLight=[];
    for(let k=0;k<p.count;k++){
      const dx=p.getX(k);
      p.setY(k,p.getY(k)+Math.min(1,i*.5)*(.003*cos(dx*49+i*.085)+.002*sin(73*dx)));
      wear.push(.54+.33*rand()+.16*sin(p.getY(k)*1800));
    }
    add("plain",stack,x+.006*rand(),h,z,i%2?"#c0a17a":"#d4bd96",{ry:yaw});
  }
  const folded=new THREE.PlaneGeometry(.113,.165,6,8).rotateX(-PI/2);
  const q=folded.attributes.position;
  for(let i=0;i<q.count;i++)q.setY(i,.001+.006*Math.abs(q.getZ(i)/.082)**8+.0017*rand());
  folded.computeVertexNormals();
  add(paper,tile(folded,...crops[east?3:2]),x,low+.054,z,"#f8ecd8",{ry:sign*1.46});
  for(const d of [-.046,.049]){
    tube([[x+d,low+.001,.151],[x+d,low+.036,.154],[x+d,low+.059,.149],
      [x+d,low+.062,.102],[x+d,low+.061,.037],[x+d,low+.035,.029]],.0024,"#a38357","plain",14);
    tube([[x+d,low+.063,.102],[x+d+.015,low+.071,.083],[x+d+.029,low+.068,.087],
      [x+d,low+.063,.098],[x+d-.026,low+.067,.114]],.0017,"#a38357","plain",10);
  }
}
