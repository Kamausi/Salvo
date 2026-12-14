// Western landmarks. The Classic simulation supplies the tower, mill and
// channel dimensions. These pieces dress the existing solid footprints.
// The two square campanili and the rectangular crossroads church share a dial.
// The two hands retain the original clock's time, fixed for replay consistency.
function rivieraDial(fa,y,r) {
  if(!MAT.rivieraDial){
    const tex=canvasTex(512,512,g=>{
      const random=rng32(70129),iron="#18383c",gold="#be8a44";
      g.translate(256,256);
      function ring(radius,color,width) {
        g.beginPath();g.arc(0,0,radius,0,Math.PI*2);
        if(width){g.lineWidth=width;g.strokeStyle=color;g.stroke();}
        else {g.fillStyle=color;g.fill();}
      }
      ring(362,iron);ring(246,gold,5);ring(227,"#f1e4b9");ring(154,iron,5);ring(148,gold,3);
      for(let k=0;k<60;k++){
        const hour=k%5===0;g.fillStyle=hour?gold:"#baab88";g.fillRect(hour?-4:-1,-242,hour?8:2,hour?13:8);
        g.rotate(Math.PI/30);
      }
      g.font="bold 46px serif";g.textAlign="center";g.fillStyle=iron;
      for(const glyph of ["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"]){
        g.fillText(glyph,0,-176,80);
        g.beginPath();g.moveTo(0,-136);g.lineTo(9,-54);g.lineTo(0,-26);g.lineTo(-9,-54);g.closePath();
        g.fillStyle="#caa573";g.fill();g.fillStyle=iron;
        g.rotate(Math.PI/6);
      }
      ring(47,gold,3);ring(37,iron,2);
      for(let i=0;i<3800;i++){
        g.fillStyle=i%3?"#bf754125":"#fffbd441";g.fillRect(random()*512-256,random()*512-256,random()*3.4,1.5);
      }
    });
    MAT.rivieraDial=std({map:tex,roughness:.52,metalness:.08});
    BK.rivieraDial=new Batch();SHARED_MATS.add(MAT.rivieraDial);SHARED_TEX.add(tex);
  }
  fput("stone",new THREE.CylinderGeometry(r,r*1.02,.12,40),fa,0,y,.066,"#dfcca7",{rx:Math.PI/2});
  fput("rivieraDial",new THREE.CircleGeometry(.93*r,56),fa,0,y,.133,"#ffffff");
  fput("metal",new THREE.TorusGeometry(.94*r,.026,6,48),fa,0,y,.147,"#91633a");
  for(const [angle,len,weight] of [[.2,.736,.054],[2.1,.49,.084]]){
    const reach=len*r*.4;
    fbox("metal",fa,Math.sin(angle)*reach,y+Math.cos(angle)*reach,.162,weight,len*r*1.2,.038,"#242928",{rz:-angle});
  }
  fput("plain",new THREE.CircleGeometry(.066,12),fa,0,y,.19,"#b3823b");
}

// The painted face of each blade tilts down towards the street. Its tucked
// return closes the gap to the next one. Grain runs along the blade.
function vellaraLouvres(width,height,count,depth) {
  const g=new THREE.PlaneGeometry(width,height,1,2*count);
  const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=new Float32Array(p.count);
  const pitch=height/count;
  for(let i=0;i<p.count;i++){
    const row=i>>1,lip=row%2;
    const y=pitch*((row>>1)+lip*.86);
    p.setY(i,height*.5-y);
    p.setZ(i,lip*depth);
    uv.setXY(i,y/.52,(i%2)*width/.98+.09);
    shade[i]=lip?1.24:.36;
  }
  g.computeVertexNormals();
  return g;
}

// Fixed louvres are separate from the open bell chamber above and the
// glazed lookout between them. Attach each complete cassette to its pier.
function vellaraLancet(f,u,sill,width,rise) {
  const r=width*.5,y=sill+rise*.5,spring=sill+rise;
  const [x,z]=fpoint(f,u,-.03),wear=hash3(x,y,z,701);
  const enamel=mixHex("#46615a","#938472",.17+.33*wear);
  const rim=mixHex(enamel,"#d5b889",.29);
  FerroOwners.withId(FerroOwners.at(x,y,z),()=>{
    fput("valeTimber",vellaraLouvres(width-.065,rise-.105,10,.042),f,u,y,.052,enamel);
    for(const s of [-1,1]){
      fbox("valeTimber",f,u+s*(r-.017),y,.077,.034,rise,.079,rim,{stretch:true});
      fbox("valeTimber",f,u,y+s*(rise*.5-.027),.076,width-.067,.054,.077,rim);
      const v=y+s*rise*.383;
      fbox("metal",f,u,v,.116,width-.008,.02,.014,"#433c30");
      for(const end of [-1,1])
        fput("metal",new THREE.SphereGeometry(.008,6,4),f,u+end*(r-.018),v,.123,"#bb9463");
    }
    // Fan cap, held by an arched hoop and a brass hub.
    const cap=new THREE.CylinderGeometry(r,r,.074,18,1,false,-Math.PI/2,Math.PI);
    fput("valeTimber",cap,f,u,spring,.035,enamel,{rx:-Math.PI/2});
    fput("metal",new THREE.RingGeometry(r-.024,r,18,1,0,Math.PI),f,u,spring,.074,"#796344");
    for(let j=1;j<6;j++){
      const a=j*Math.PI/6;
      fbox("valeTimber",f,u+.5*r*Math.cos(a),spring+.5*r*Math.sin(a),.081,
        r-.028,.016,.022,rim,{rz:a});
    }
    const hub=new THREE.CylinderGeometry(.048,.045,.029,12,1,false,-Math.PI/2,Math.PI);
    fput("metal",hub,f,u,spring,.085,"#c29251",{rx:-Math.PI/2});
  });
}

// A radial arch of cut stones frames either a bronze bell or a shuttered lancet.
function rivieraArch(fa,u,sill,width,rise,bell) {
  const r=width/2, spring=sill+rise, surround=bell?.146:.097, dark="#282825";
  fbox("plain",fa,u,sill+rise/2,.022,width,rise,.04,dark);
  if(MAPID===0&&!bell)vellaraLancet(fa,u,sill,width,rise);
  else fput("plain",new THREE.CircleGeometry(r,18,0,Math.PI),fa,u,spring,.043,dark);
  for(const s of [-1,1]){
    const x=u+s*(r+surround/2);
    fbox("stone",fa,x,sill+rise/2,.08,surround,rise,.17,"#e4d2ae",{tu:1.26});
    fbox("stone",fa,x,spring,.105,surround*1.44,.112,.205,"#d1bc98");
  }
  for(let i=0;i<9;i++){
    const a=i*Math.PI/9, v=new THREE.RingGeometry(r,r+surround+(i===4?.053:0),3,1,a+.007,Math.PI/9-.014);
    fput("stone",v,fa,u,spring,.148,i%2?"#d3bd98":"#ecd8b3");
  }
  fbox("stone",fa,u,sill-.062,.074,width+surround*3,.124,.218,"#e5d3b1");
  if(bell){
    // Compress the bell in relief against the original opaque masonry wall.
    const profile=[[.31,-.285],[.322,-.245],[.267,-.193],[.21,-.085],[.17,.177],[.14,.22],[.06,.25],[.04,.31]];
    const casting=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),16);
    casting.scale(1,1,.39);casting.computeVertexNormals();
    fbox("wood",fa,u,spring+.038,.102,width,.112,.13,"#d5a363");
    fput("metal",casting,fa,u,spring-.301,.157,"#b69a5e");
    fput("metal",new THREE.SphereGeometry(.069,9,6),fa,u,spring-.626,.165,"#705a3d");
    for(const s of [-1,1])fbox("metal",fa,u+s*.212,spring+.035,.168,.067,.136,.032,"#716952");
  }else if(MAPID!==0){
    for(let k=0;k<5;k++)fbox("wood",fa,u,sill+.16+k*.22,.076,width*.94,.094,.066,"#b99972",{rx:.2});
    fbox("metal",fa,u,spring-.32,.117,.036,rise+.12,.027,"#57544d");
  }
}

function towerFace(fa, b, S) {
  const h=b.h,wide=fa.W>7;
  if(MAPID===0){
    if(!fa.openings?.some(d=>d.top>h-3.3))rivieraDial(fa,h-1.92,Math.min(1.46,fa.W*.307));
    for(const side of [-1,1]){
      for(let k=0;k<17;k++){
        const width=k%2?.375:.26;
        fbox("vellaraStone",fa,side*(fa.W-width)/2,h-.43-k*.52,.044,width,.496,.124,k%2?S.band:S.stone,{tu:1.74});
      }
      rivieraArch(fa,side*fa.W*.263,3.69,.422,.968,false);
    }
    fbox("vellaraStone",fa,0,h-3.779,.054,fa.W+.219,.187,.201,S.band);
    return;
  }
  const count=wide?3:fa.W>5?2:1;
  for(let i=0;i<count;i++)rivieraArch(fa,(i-(count-1)/2)*1.66,h-2.62,1.02,1.35,true);
  for(const [dy,thick,out,c] of [[.17,.15,.132,S.stone],[2.86,.105,.095,"#9d835f"],[2.746,.129,.138,S.band]]){
    fbox("stone",fa,0,h-dy,out*.5,fa.W+.12,thick,out+.02,c,{tu:1.35});
  }
  // Reserve the solid parish walls for the stained-glass panels.
  if (MAPID === 4) valeParish(fa,b);
  for(const s of [-1,1]){
    if (MAPID !== 4) for(let k=0;k<11;k++){
      const len=k%2?.322:.215;
      fbox("stone",fa,s*(fa.W-len)*.5,h-.61-k*.522,.028,len,.491,.074,k%2?S.band:S.stone,{tu:1.6});
    }
    if(fa.W>5)rivieraArch(fa,s*(wide?2.99:1.99),4.38,.61,1.12,false);
  }
  if((fa.nx * -fa.cx + fa.nz * -fa.cz)>0 || MAPID===4 || wide){
    rivieraDial(fa,h-4.36,1.016);
  }else{
    rivieraArch(fa,0,4.26,.7,1.235,false);
  }
}

// A walk around the square should reveal the opposite arches and actual bells
// inside the crown. Keep the tower footprint, masonry walls and clock sightline.
function vellaraBelfry(b,S) {
  const {cx:x,cz:z,h,w,d}=b, bronze="#755037",iron="#364240";
  const top=h+3.14;
  for(const [y,thick,over,tint] of [
    [h-.12,.22,.18,S.stone],[h+.045,.13,.42,S.band],[h+.16,.13,.08,"#746650"],
    [top-.11,.17,.26,"#8d7961"],[top+.035,.14,.59,S.band],[top+.162,.13,.71,S.stone]
  ]) box("vellaraStone",w+over,thick,d+over,x,y,z,tint,{tu:1.24});
  for(const fa of facesOf(b)){
    const W=fa.W, r=Math.min(W*.136,.655), mid=W*.177, lo=h+.16, spring=h+1.99;
    // Use a single extruded cutout for the wall, preserving the reveals at grazing angles.
    const wall=new THREE.Shape();
    wall.moveTo(-W/2,0);wall.lineTo(W/2,0);wall.lineTo(W/2,top-lo);
    wall.lineTo(-W/2,top-lo);wall.closePath();
    for(const sign of [-1,1]){
      const u=sign*mid, cut=new THREE.Path();
      cut.moveTo(u-r,.13);cut.lineTo(u-r,spring-lo);
      cut.absarc(u,spring-lo,r,Math.PI,0,true);cut.lineTo(u+r,.13);cut.closePath();
      wall.holes.push(cut);
      for(const s of [-1,1]){
        fbox("vellaraStone",fa,u+s*(r+.091),(spring+lo+.13)/2,.04,.182,spring-lo-.13,.15,S.stone,{tu:1.15});
        fbox("vellaraStone",fa,u+s*(r+.091),spring,.066,.277,.14,.241,S.band);
      }
      for(let k=0;k<11;k++){
        const voussoir=new THREE.RingGeometry(r,r+(k===5?.26:.18),3,1,k*Math.PI/11+.006,Math.PI/11-.012);
        fput("vellaraStone",voussoir,fa,u,spring,.104,k%2?S.stone:S.band);
      }
      for(let k=0;k<6;k++)fbox("vellaraStone",fa,sign*(W/2-.17),lo+.258+k*.46,.055,k%2?.33:.45,.441,.142,k%2?S.band:S.stone);
    }
    const profile=new THREE.ExtrudeGeometry(wall,{depth:.307,bevelEnabled:false,curveSegments:9});
    fput("vellaraStone",profile,fa,0,lo,-.315,S.wall);
    const count=Math.floor(W/.42);
    for(let i=0;i<count;i++)fbox("vellaraStone",fa,((i+.5)/count-.5)*W,top-.207,.076,.162,.189,.27,S.stone);
  }
  // One through axle, two suspended bronze bells and their clappers.
  box("wood",w-.16,.199,.29,x,h+2.09,z,"#624732");
  for(const s of [-1,1]){
    const bell=new THREE.LatheGeometry([[.032,.042],[.486,.05],[.467,.126],[.351,.256],[.266,.668],[.177,.745],[.025,.806]]
      .map(v=>new THREE.Vector2(...v)),24);
    const bx=x+s*w*.177;
    put("metal",bell,bx,h+1.03,z,bronze);
    put("metal",new THREE.SphereGeometry(.113,10,8),bx,h+.928,z,iron);
    box("metal",.122,1.13,.139,bx,h+1.533,z,iron);
  }
  // Low, inset tile cap. Its ridge is below the previous steeple's tip.
  put("roof",new THREE.CylinderGeometry(.18,1,.638,4).rotateY(Math.PI*.25),x,top+.515,z,"#c79c86",
    {sx:w*.747,sz:d*.747});
  box("metal",.051,1.323,.051,x,top+1.21,z,iron);
  for(const ry of [0,Math.PI/2])box("metal",.625,.052,.049,x,top+1.51,z,iron,{ry});
}

function rivieraSteeple(b,S) {
  if(MAPID===0)return vellaraBelfry(b,S);
  const x=b.cx,z=b.cz,h=b.h,w=b.w,d=b.d;
  const stone=S.stone, bronze="#937444",metal="#4d5d56";
  box("stone",w+.43,.25,d+.43,x,h+.072,z,stone,{tu:1.7});
  box("metal",w+.61,.077,d+.61,x,h+.21,z,metal);
  // A hipped roof follows the church's rectangular plan instead of extending
  // the square campanile roof metres beyond its walls.
  const half=w/2+.366, length=d/2+.366, ridge=(d-w)/2, eave=h+.239, apex=eave+3.15;
  const point=(u,v)=>new THREE.Vector3(x+u,eave,z+v);
  const crown=s=>new THREE.Vector3(x,apex,z+s*ridge);
  const vertices=[],uv=[];
  function tile(a,b,c,side){
    for(const v of [a,b,c]){
      vertices.push(v.x,v.y,v.z);
      const across=side?v.z-z:v.x-x,run=side?half-Math.abs(v.x-x):length-Math.abs(v.z-z);
      uv.push(across/2,Math.hypot(run,v.y-eave)/2);
    }
  }
  for(const s of [-1,1]){
    const a=point(half*s,length*s),b=point(-half*s,length*s),peak=crown(s);
    tile(a,peak,b,false);
    tile(a,point(s*half,-s*length),peak,true);
    if(ridge>.01)tile(point(s*half,-s*length),crown(-s),peak,true);
    for(const end of [a,b])seg("metal",end,peak,.092,metal);
  }
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  mesh.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  mesh.computeVertexNormals();
  put("roof",mesh,0,0,0,"#a79986");
  if(ridge>.01)seg("metal",crown(-1),crown(1),.145,metal);
  if (MAPID === 4) return valeLantern(x,apex,z);
  put("metal",new THREE.CylinderGeometry(.072,.201,.42,10),x,apex+.188,z,metal);
  put("metal",new THREE.SphereGeometry(.138,10,7),x,apex+.429,z,bronze);
  box("metal",.06,1.15,.06,x,apex+1,z,metal);
  for(const yaw of [0,Math.PI/2])box("metal",.682,.058,.056,x,apex+1.193,z,bronze,{ry:yaw});
}
// Keep each rotating set in the native WINDMILLS loop. Its two moving meshes
// contain all four sails, rails, bolts and the iron spindle.
function rivieraSails(hub,tint){
  const timber=new Batch(),linen=new Batch();
  const transform=new THREE.Matrix4(),item=new THREE.Object3D();
  const dark="#483022",iron="#353f3b",gold="#b08c45";
  function part(geo,x,y,z,color,rz=0,rx=0){
    item.position.set(x,y,z);item.rotation.set(rx,0,rz);item.updateMatrix();
    timber.add(geo,new THREE.Matrix4().multiplyMatrices(transform,item.matrix),color,false);
    geo.dispose();
  }
  function bar(x,y,z,w,h,d,color,angle=0){
    part(new THREE.BoxGeometry(w,h,d),x,y,z,color,angle);
  }
  for(let i=0;i<4;i++){
    transform.makeRotationZ(i*Math.PI/2);
    bar(0,3.1,0,.147,6.2,.149,dark);
    bar(.815,3.725,.014,.048,4.72,.061,dark,-.072);
    bar(1.318,3.725,.019,.058,4.72,.078,dark,-.082);
    for(let j=0;j<=8;j++){
      const t=j/8,w=1.197+.384*t,y=1.37+4.67*t;
      bar((w-.13)/2,y,.016,w,.054,.084,dark);
    }
    for(const v of [.39,.8,1.36,5.97])bar(0,v,0,.168,.104,.17,iron);
    bar(0,6.06,0,.163,.235,.163,tint);
    // Tailored cloth bulges downwind, with open lattice near the root.
    const sail=new THREE.PlaneGeometry(1,1,6,16),pos=sail.attributes.position;
    for(let j=0;j<pos.count;j++){
      const u=sail.attributes.uv.getX(j), v=sail.attributes.uv.getY(j),t=.24+.76*v;
      const billow=Math.sin(u*Math.PI)*(.13+.025*Math.sin(12*v*Math.PI));
      pos.setXYZ(j,.096+u*(1.03+.384*t),1.37+4.67*t-.026*Math.sin(Math.PI*u),-.052-billow);
    }
    sail.computeVertexNormals();
    linen.add(sail,transform,"#ffffff",false);sail.dispose();
  }
  transform.identity();
  for(const [r,d,z,c] of [[.31,.32,0,iron],[.27,.061,.172,gold],[.209,.07,.221,iron],[.094,.084,.28,gold]])
    part(new THREE.CylinderGeometry(r,r,d,18),0,0,z,c,0,Math.PI/2);
  for(let k=0;k<8;k++)part(new THREE.CylinderGeometry(.024,.024,.034,6),
    Math.cos(k*Math.PI/4)*.235,Math.sin(k*Math.PI/4)*.235,.214,dark,0,Math.PI/2);
  const cloth=canvasTex(128,256,(g,w,h)=>{
    const rng=rng32(89753);
    g.fillStyle="#e3d3b0";g.fillRect(0,0,w,h);
    g.fillStyle=tint;g.fillRect(0,6,w,13);g.fillRect(0,25,w,4);g.fillRect(0,h-7,w,5);
    for(let x=2;x<w;x+=31){
      g.fillStyle="#371d1873";g.fillRect(x,0,1.4,h);
      g.fillStyle="#fff5ca97";g.fillRect(x+1.5,0,1.4,h);
    }
    for(let j=0;j<1700;j++){
      g.fillStyle=j%3?"#ffedd020":"#8c603517";
      g.fillRect(w*rng(),h*rng(),.8,2+12*rng());
    }
  });
  cloth.userData={scoped:true};cloth.wrapS=cloth.wrapT=THREE.ClampToEdgeWrapping;
  const woodM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76});
  const sailM=new THREE.MeshStandardMaterial({map:cloth,roughness:.94,side:THREE.DoubleSide});
  hub.add(timber.mesh(woodM),linen.mesh(sailM));
}

function millMasonry(b, tint) {
  const radius=b.w/2, taper=.3*radius/b.h;
  const at=y=>radius-taper*y;
  function course(y,h,projection,material,color) {
    const r=at(y)+projection;
    const g=new THREE.CylinderGeometry(r-h*taper/2,r+h*taper/2,h,32,6);
    // Match the coursing scale of adjacent stone walls and close the
    // radial seam on a whole texture repeat around the circumference.
    const uv=g.attributes.uv, repeats=Math.round(2*Math.PI*r/1.65);
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*repeats,uv.getY(i)*h/1.65);
    put(material,g,b.cx,y,b.cz,color,{ao:true});
  }
  course(b.h/2,b.h,0,"stone","#d1c3a3");
  course(.28,.56,.043,"stone","#978773");
  course(.57,.096,.068,"stone","#ac9a84");
  course(b.h-.18,.31,.051,"wood","#a88b6e");
  for(const y of [2.63,5.32,8.42])course(y,.063,.026,"metal","#524538");

  // Conform each opening and its reveal to the slope of the tower.
  const rx=-Math.atan(taper);
  for(let side=0;side<4;side++){
    const nx=[0,1,0,-1][side],nz=[-1,0,1,0][side];
    const wall=face("mill",b.cx+radius*nx,b.cz+radius*nz,nx,nz,b.w);
    const panel=(mat,u,y,out,w,h,d,col,stretch=false)=>
      fbox(mat,wall,u,y,out-y*taper,w,h,d,col,{rx,stretch,tu:1.6});
    if(side===0){
      panel("door",0,1.04,.067,1.04,2.08,.048,"#754a31",true);
      for(const s of [-1,1])panel("wood",s*.57,1.05,.016,.101,2.1,.215,"#866445");
      panel("wood",0,2.18,.01,1.34,.17,.22,"#765039");
    }
    for(const y of [3.81,6.78]){
      panel("plain",0,y,.007,.784,1.135,.041,"#292627");
      panel("glass",0,y,.038,.54,.883,.03,"#b3c0b5",true);
      for(const s of [-1,1]){
        panel("wood",s*.318,y,.024,.087,1.041,.128,tint);
        panel("stone",0,y+s*.517,.02,.89,.105,.21,"#e0cdab");
      }
      panel("wood",0,y,.071,.042,.921,.046,"#c9b486");
      panel("wood",0,y+.116,.071,.598,.051,.048,"#c9b486");
    }
  }
}

function windmill(b) {
  const R0=b.w/2,H=b.h,x=b.cx,z=b.cz,face=x<0?1:-1;
  const dark="#62442d",iron="#38433f",tint=face>0?"#a84932":"#286262";
  // Match the solid drum and doorway of the Classic mill. A recessed
  // timber collar carries the wider copper roof and closes the eave.
  millMasonry(b, tint);
  const lip=R0*.83;
  const drum=(top,bottom,h,y,mat,col)=>put(mat,
    new THREE.CylinderGeometry(top,bottom,h,8,1),x,y,z,col,{ry:Math.PI/8});
  // Stepped cap with copper flashing, roof ribs and a spindle housing.
  drum(lip*.965,lip*.918,.344,H+.126,"wood","#846040");
  drum(lip,lip,.16,H+.361,"metal",iron);
  drum(lip*.865,lip*.988,.51,H+.692,"wood","#af8154");
  drum(lip*.88,lip*.88,.086,H+.959,"metal",tint);
  drum(lip*.54,lip*.87,.73,H+1.352,"wood","#99704d");
  drum(.27,lip*.55,.469,H+1.957,"metal","#496258");
  for(let k=0;k<8;k++){
    const a=(k+.5)*Math.PI/4;
    const radial=(r,y)=>new THREE.Vector3(x+r*Math.sin(a),H+y,z+r*Math.cos(a));
    seg("metal",radial(lip*.87,.98),radial(lip*.54,1.723),.048,iron);
  }
  drum(.16,.20,.22,H+2.266,"metal",iron);
  // The drum flares near the ground. Account for the billow of the
  // fabric on the lowest sweep, even as the windmill turns.
  const offset=R0+.21;
  box("wood",.51,.644,.67,x+face*(lip*.873),H+.59,z,dark);
  put("metal",new THREE.CylinderGeometry(.174,.174,.803,14),x+face*(offset-.406),H+.536,z,iron,{rz:Math.PI/2});
  const hub=new THREE.Group();
  hub.position.set(x+face*offset,H+.536,z);hub.rotation.y=face*Math.PI/2;
  rivieraSails(hub,tint);
  WORLD_EXTRA.push(hub);WINDMILLS.push(hub);
}

// A wheel of twelve lilies with four companion lancets. The glass is an
// opaque, backlit panel on the playable shell, with no opening in collision.
function hearthGlassKit(){
  if(MAT.hearthGlass)return;
  const atlas=canvasTex(1024,512,(g,w,h)=>{
    const rng=rng32(11455),lead='#201d2b',ink='#132835',sun='#ffeca3',wine='#b43333',
          coral='#ed6544',cream='#fff4c9',amber='#ffc462',aqua='#70cfbf',navy='#25417a';
    g.fillStyle=lead;g.fillRect(0,0,w,h);g.lineJoin='round';g.lineCap='round';g.strokeStyle=lead;
    function pane(c,width=3){g.closePath();g.fillStyle=c;g.fill();g.lineWidth=width;g.stroke();}
    function poly(c,...p){g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);pane(c);}
    function dot(x,y,r,c,width=3){g.beginPath();g.arc(x,y,r,0,Math.PI*2);pane(c,width);}
    function leaf(y,dy,r,c){
      g.beginPath();g.moveTo(0,y);g.bezierCurveTo(-r,y-dy*.33,-r,y-dy*.75,0,y-dy);
      g.bezierCurveTo(r,y-dy*.75,r,y-dy*.33,0,y);pane(c);
    }
    g.save();g.translate(256,256);
    for(const [r,c] of [[253,amber],[242,navy],[215,ink],[207,amber],[197,'#287485'],[183,navy]])dot(0,0,r,c);
    for(let i=0;i<24;i++){
      g.rotate(Math.PI/12);
      poly(i%2?coral:aqua,-27,-239,27,-239,23,-219,-23,-219);
      poly(i%2?amber:cream,0,-240,9,-230,0,-217,-9,-230);
      if(i%2===0){
        leaf(-45,156,43,sun);
        leaf(-65,129,35,i%4?wine:'#1e857e');
        leaf(-85,89,23,amber);
        dot(0,-148,10,cream);
      }else{
        leaf(-42,137,25,'#72b8cc');
        leaf(-61,106,14,navy);
        poly(sun,0,-188,13,-174,0,-160,-13,-174);
        dot(0,-174,5,coral,1.8);
      }
    }
    dot(0,0,81,amber,6);dot(0,0,72,wine);
    for(let k=0;k<8;k++){g.rotate(Math.PI/4);poly(cream,0,-69,-21,-29,0,0,21,-29);}
    dot(0,0,33,'#20817c',5);dot(0,0,19,sun);
    g.restore();
    // The ports, fields and windmill appear as coloured glass pieces held in lead.
    for(let i=0;i<4;i++){
      g.save();g.translate(512+128*i,0);
      g.beginPath();g.rect(0,0,128,512);g.clip();
      for(let y=0;y<512;y+=51){
        const c=[navy,'#38699a','#6dbbcb',cream,amber,coral][Math.min(5,y/51)];
        poly(c,-5,y-1,133,y-1,133,y+50,-5,y+50);
      }
      const cx=i%2?41:88;
      for(let j=-3;j<=3;j++)poly(j%2?amber:cream,cx,164,cx+j*62,0,cx+j*62+23,0);
      dot(cx,164,31,amber);dot(cx,164,24,cream);
      for(let j=0;j<3;j++){
        const y=195+j*46;
        poly(['#697fa0','#537782','#316061'][j],-6,y,34,y+23,86,y-14,134,y+17,133,371,-6,371);
      }
      for(let j=0;j<6;j++){
        const y=324+j*34;
        poly([['#287c92','#1e576e'],['#df8c42','#954027']][i<2?0:1][j%2],-4,y,65,y-21,133,y,133,y+57,-4,y+57);
        poly(j%2?sun:aqua,32,y+3,62,y-8,89,y,64,y-1);
      }
      if(i===0){
        dot(57,251,40,'#34858c');poly(cream,18,248,97,248,97,351,18,351);
        poly(amber,69,248,97,248,97,351,69,351);
        for(const x of [31,55,82])poly(ink,x-7,308,x-7,277,x,267,x+7,277,x+7,308);
        poly(wine,4,349,64,312,124,342,124,361,4,361);
        poly(sun,52,210,57,185,62,210);
      }else if(i===1){
        poly(cream,62,197,62,323,14,323);
        poly(wine,68,225,68,322,115,322);
        poly(coral,6,334,119,334,97,363,35,363);
        poly(amber,61,189,97,198,61,208);
      }else if(i===2){
        for(const [x,y] of [[34,268],[93,301],[68,362]]){
          poly('#473033',x-5,y+34,x,y-65,x+5,y+34);
          g.save();g.translate(x,y);leaf(0,129,20,'#187062');leaf(-9,92,8,'#489875');g.restore();
        }
      }else{
        poly(sun,25,354,47,243,81,243,106,354);
        poly(wine,35,245,63,217,94,245);
        poly(ink,55,354,55,331,64,321,73,331,73,354);
        g.save();g.translate(63,251);g.rotate(.68);
        for(let j=0;j<4;j++){g.rotate(Math.PI/2);poly(cream,0,-8,0,-62,17,-62,15,-19);}
        dot(0,0,8,amber);g.restore();
      }
      // Lapis and garnet border, with a small quatrefoil at the crown.
      for(const x of [8,120])for(let j=0;j<17;j++)poly(j%2?wine:amber,x-6,j*31,x+6,j*31,x+6,j*31+31,x-6,j*31+31);
      dot(64,63,28,wine);for(let j=0;j<4;j++)dot(64+Math.cos(j*Math.PI/2)*12,63+Math.sin(j*Math.PI/2)*12,9,sun);
      poly(navy,13,476,115,476,115,509,13,509);
      for(const x of [32,64,96])poly(amber,x-12,492,x,480,x+12,492,x,504);
      g.restore();
    }
    const paint=g.getImageData(0,0,w,h),a=paint.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const j=(y*w+x)*4,grain=(rng()+rng()-1)*28+6*Math.sin(y*.235+2*Math.sin(x*.092));
      a[j]+=grain;a[j+1]+=grain;a[j+2]+=grain;
    }
    g.putImageData(paint,0,0);
  });
  atlas.wrapS=atlas.wrapT=THREE.ClampToEdgeWrapping;
  MAT.hearthGlass=std({map:atlas,emissiveMap:atlas,emissive:0xffffff,emissiveIntensity:.18,roughness:.37,metalness:.04});
  SHARED_MATS.add(MAT.hearthGlass);SHARED_TEX.add(atlas);BK.hearthGlass=new Batch();
}

// A shuttered octagonal lantern straddles the existing roof ridge. Horizontal
// stations are shared by the copper skin, its raised seams and the gilded cap.
function valeLantern(x,y,z){
  const copper='#51756b',patina='#38615f',shadow='#24363a',oak='#593d2d',gold='#c6994d';
  const sides=8,half=Math.PI/sides;
  function course(lo,hi,r0,r1,tint){
    const g=new THREE.CylinderGeometry(r1,r0,hi-lo,sides,1,true,half);
    const shell=g.toNonIndexed();shell.computeVertexNormals();
    put('metal',shell,x,y+(lo+hi)/2,z,tint);
  }
  // An overlapping apron closes the gap even on the pitched faces.
  course(-.95,.16,.97,.91,patina);
  course(.16,.245,.97,.97,gold);
  course(.245,.33,.97,.84,copper);
  const rad=.83*Math.cos(half),span=2*.83*Math.sin(half);
  for(let i=0;i<sides;i++){
    const a=i*2*half,nx=Math.sin(a),nz=Math.cos(a);
    const f=face('cupola',x+nx*rad,z+nz*rad,nx,nz,span);
    fbox('plain',f,0,y+.82,-.04,span,1,.08,shadow);
    fbox('wood',f,span*.5,y+.82,.012,.101,1.036,.128,oak,{tu:1});
    for(let j=0;j<6;j++)
      fbox('metal',f,0,y+.408+j*.15,.028,span-.084,.094,.09,j===0?copper:patina,{rx:.39});
    fbox('metal',f,0,y+1.26,.05,span,.061,.104,gold);
    fbox('wood',f,span*.5,y+1.273,.079,.132,.119,.173,oak);
  }
  course(1.30,1.39,1.045,1.045,shadow);
  course(1.39,1.44,1.045,1.015,gold);
  const stations=[[1.44,1.015],[1.57,.82],[1.83,.63],[2.25,.43],[3.27,.116]];
  for(let i=1;i<stations.length;i++){
    const [a,r0]=stations[i-1],[b,r1]=stations[i];
    course(a,b,r0,r1,i%2?copper:patina);
    for(let k=0;k<sides;k++){
      const theta=(k*2+1)*half,dx=Math.sin(theta),dz=Math.cos(theta);
      seg('metal',new THREE.Vector3(x+r0*dx,y+a,z+r0*dz),
          new THREE.Vector3(x+r1*dx,y+b,z+r1*dz),.034,shadow);
    }
  }
  course(3.27,3.39,.135,.112,gold);
  put('metal',new THREE.SphereGeometry(.151,10,7),x,y+3.436,z,gold);
  box('metal',.071,1.11,.071,x,y+4.04,z,patina);
  for(const yaw of [0,Math.PI*.5])box('metal',.644,.064,.065,x,y+4.226,z,gold,{ry:yaw});
}

function valeParish(f,b){
  const stone='#dfc39b',light='#eedaba',rust='#ac7956',shadow='#604a42',
        brass='#b98545',basalt='#847567';
  const h=b.h;
  hearthGlassKit();
  // Generate an arched opening in the existing sheet. Rectangles and their
  // circular heads meet along a common UV row, with the original 3px gutter.
  function pane(geo,u,y,out,left,w,base,ht){
    const {position:p,uv}=geo.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)/w+.5,v=(p.getY(i)-base)/ht;
      uv.setXY(i,(left+3+(left?122:506)*x)/1024,(3+506*v)/512);
    }
    fput('hearthGlass',geo,f,u,y,out,'#c7c1b4');
  }
  // Cut wedge returns rather than flat rings, so the stones hold a shadow
  // when viewed from the street corner. Profile coordinates are radius/depth.
  function arch(u,y,inner,band,n,origin,sweep){
    const step=sweep/n;
    for(let i=0;i<n;i++){
      const key=n%2&&i===(n-1)/2;
      const r=inner+band+(key?.042:0),d=key?.151:.125;
      const profile=[[r,.006],[r,d-.018],[r-.014,d],[inner+.013,d],[inner,d-.016],[inner,.012]];
      const g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),3,0,step-.008);
      g.rotateX(Math.PI*.5);
      g.rotateZ(origin+i*step+Math.PI*.5+.004);
      fput('stone',g,f,u,y,0,key?rust:(i%3===1?light:stone));
    }
  }
  function course(u,y,w,ht,d,col){
    fbox('stone',f,u,y,d*.5-.001,w,ht,d,col,{tu:1.45});
  }
  function lancet(u,index){
    const r=.253,sill=1.044,spring=2.484;
    const glass=new THREE.PlaneGeometry(r*2,spring-sill);
    glass.translate(0,(spring+sill)/2,0);
    pane(glass,u,0,.021,512+index*128,r*2,sill,spring+r-sill);
    const head=new THREE.CircleGeometry(r,21,0,Math.PI);
    head.translate(0,spring,0);
    pane(head,u,0,.021,512+index*128,r*2,sill,spring+r-sill);
    arch(u,spring,r-.004,.103,7,0,Math.PI);
    for(const side of [-1,1]){
      const a=u+side*(r+.051);
      course(a,(spring+sill)*.5,.107,spring-sill,.123,stone);
      course(a,spring,.147,.088,.15,light);
      fbox('metal',f,u+side*r,1.75,.093,.027,1.43,.045,shadow);
    }
    course(u,sill-.066,.787,.129,.178,basalt);
    course(u,sill-.021,.81,.043,.185,light);
    for(const y of [1.48,2.22])fbox('metal',f,u,y,.04,.508,.017,.02,shadow);
  }
  // The nave spans ten metres along the north-south axis. Keep one
  // pair of panels on its short elevations and both pairs on the sides.
  const y=1.933,r=.807;
  pane(new THREE.CircleGeometry(r,48),0,y,.023,0,r*2,-r,r*2);
  arch(0,y,r-.009,.159,24,0,Math.PI*2);
  for(const radius of [.787,.932])
    fput('metal',new THREE.TorusGeometry(radius,.016,4,48),f,0,y,.132,brass);
  for(const s of [-1,1]){
    lancet(s*1.66,s<0?2:0);
    if(f.W>7)lancet(s*2.66,s<0?3:1);
  }
  // Engaged piers follow the original wall and roof dimensions.
  for(const s of [-1,1]){
    const u=s*(f.W*.5-.349);
    course(u,.343,.636,.686,.189,basalt);
    course(u,.688,.665,.142,.208,light);
    course(u,3.574,.427,5.717,.116,stone);
    course(u,3.594,.198,5.72,.128,light);
    course(u,6.419,.605,.226,.167,basalt);
    course(u,6.556,.644,.124,.193,stone);
    course(u,7.992,.395,2.27,.141,light);
    course(u,9.139,.534,.159,.198,stone);
  }
  const count=2*Math.round(f.W/.96);
  for(let i=0;i<count;i++){
    const u=f.W*((i+.5)/count-.5);
    fbox('stone',f,u,h-.287,.117,.205,.231,.241,i%3?stone:light,{rx:-.348,tu:1.24});
  }
}

function varnMillwheel() {
  const x=5.39,y=.81,z=48.65,step=Math.PI/8,rate=.414;
  const iron="#38403c",edge="#808479",bronze="#bd8644",oxide="#734b32";
  const timber=new Batch(),steel=new Batch(),part=new THREE.Object3D();
  const turn=new THREE.Matrix4(),matrix=new THREE.Matrix4();
  const headwheelPart=(batch,g,u,v,w,tint,rz=0,rx=0)=>{
    part.position.set(u,v,w);part.rotation.set(rx,0,rz);part.updateMatrix();
    batch.add(g,matrix.multiplyMatrices(turn,part.matrix),tint,false);g.dispose();
  };
  // Align the existing wood grain to each beam. One stave crosses each
  // bucket and each spoke, instead of repeating the whole board atlas.
  function headwheelBeam(u,v,w,l,h,d,tint,rz=0){
    const g=new THREE.BoxGeometry(l,h,d),uv=g.attributes.uv;
    const offset=hash3(u,v,w,17);
    for(let j=0;j<uv.count;j++)uv.setXY(j,
      offset+uv.getX(j)*Math.min(1,Math.max(l,d)),.125*Math.floor(8*offset)+.004+.117*uv.getY(j));
    headwheelPart(timber,g,u,v,w,tint,rz);
  }
  const headwheelStrap=(u,v,w,l,h,d,c,rz=0)=>
    headwheelPart(steel,new THREE.BoxGeometry(l,h,d),u,v,w,c,rz);
  const headwheelBoss=(u,v,w,r,d,c,n=12)=>
    headwheelPart(steel,new THREE.CylinderGeometry(r,r,d,n),u,v,w,c,0,Math.PI/2);
  // Local X points downstream (-Z), local Z along the axle toward the bank.
  // Each bucket has a deep heel, canted catch board and an iron wear shoe.
  headwheelBoss(0,0,0,.201,1.78,iron,20);
  for(let i=0;i<16;i++){
    turn.makeRotationZ(i*step);
    const old=i%3===0,pale=old?"#d1b59c":"#f4d7ac";
    headwheelBeam(1.709,0,0,.071,.654,1.084,"#987f67");
    headwheelBeam(1.863,.08,0,.39,.071,1.109,pale,.28);
    headwheelBeam(2.014,.191,0,.066,.194,1.1,"#b2a283",-.14);
    headwheelStrap(2.008,.289,0,.082,.027,1.14,edge,-.14);
    for(const s of [-1,1]){
      const w=.559*s;
      headwheelBeam(1.809,0,w,.232,.709,.115,pale);
      headwheelStrap(1.93,0,w,.033,.769,.129,iron);
      headwheelStrap(1.698,0,w,.029,.672,.124,oxide);
      headwheelStrap(1.813,0,.632*s,.202,.111,.039,old?oxide:iron);
      headwheelBoss(1.816,0,.662*s,.039,.033,bronze,6);
      headwheelBoss(1.817,.237,.626*s,.023,.031,edge,6);
      if(i%2)continue;
      headwheelBeam(1.008,0,.506*s,1.446,.153,.163,pale);
      for(const q of [-1,1]){
        headwheelBeam(1.48,.197*q,.506*s,.623,.08,.113,"#c6b9a5",q*.712);
      }
      headwheelStrap(.446,0,.505*s,.096,.182,.181,iron);
      headwheelStrap(1.233,0,.505*s,.094,.176,.192,iron);
      headwheelBoss(1.23,0,.617*s,.032,.04,bronze,6);
    }
  }
  turn.identity();
  for(const s of [-1,1]){
    headwheelBoss(0,0,s*.506,.379,.206,iron,24);
    headwheelBoss(0,0,s*.612,.326,.056,oxide,24);
    headwheelBoss(0,0,s*.65,.239,.089,bronze,20);
    headwheelBoss(0,0,s*.717,.212,.071,iron,16);
    for(let i=0;i<8;i++)headwheelBoss(.288*Math.cos(i*step*2),.288*Math.sin(i*step*2),s*.652,.03,.047,edge,6);
  }

  // Reuse the moving water's clock. Keep a local phase so the menu pause
  // cannot accrue turns or move the falling beads on resume.
  const rotor=new THREE.Group();
  rotor.add(timber.mesh(MAT.wood),steel.mesh(MAT.metal));
  const body=new THREE.Group();body.position.set(x,y,z);body.rotation.y=Math.PI/2;
  body.add(rotor);
  const drip=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({color:lin("#cff6ee"),transparent:true,opacity:.73,depthWrite:false}),52);
  drip.renderOrder=2;drip.frustumCulled=false;drip.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Classic disposes geometry when a map is unloaded. The instanced
  // buffer belongs to the mesh and needs its own dispose event in r128.
  drip.geometry.addEventListener("dispose",()=>drip.dispose());
  body.add(drip);
  const headwheelBeads=[],rnd=rng32(4865);
  for(let j=0;j<52;j++){
    const a=-.552+rnd()*.539,r=2.037;
    headwheelBeads.push({a,u:r*Math.cos(a),v:r*Math.sin(a),w:(rnd()-.5)*1.07,
      speed:.18+rnd()*.213,spread:.06+rnd()*.2,size:.007+rnd()*.011});
  }
  // Analytic droplet trajectory starts at each passing lip, with a small
  // outward impulse. The clock wraps at one bucket pitch, not one revolution.
  const bead=new THREE.Matrix4();
  function headwheelDrips(angle){
    let count=0;
    for(const b of headwheelBeads){
      const t=((angle+.143-b.a+step*2)%step)/rate;
      const v=b.v+b.speed*t-4.905*t*t;
      if(v< -1.36)continue;
      const u=b.u+(b.spread-b.v*rate)*t;
      const r=b.size*(1-.85*t),h=r*(1.02+7*t);
      bead.makeScale(r,h,r);bead.elements[4]=-r*.48;
      bead.setPosition(u,v,b.w);
      drip.setMatrixAt(count++,bead);
    }
    drip.count=count;drip.instanceMatrix.needsUpdate=true;
  }
  let last=GRASS_T.value;
  headwheelDrips(0);
  body.updateMatrix=function(){
    const now=GRASS_T.value,elapsed=now-last;last=now;
    if(STATE!=="paused"&&elapsed>0){
      rotor.rotation.z=(rotor.rotation.z+elapsed*rate)%(Math.PI*2);
      headwheelDrips(rotor.rotation.z);
    }
    THREE.Group.prototype.updateMatrix.call(this);
  };
  body.name="Varn mill wheel";
  WORLD_EXTRA.push(body);

  // Static dressed stone bearings, timber saddles and bolted keeper plates.
  for(const s of [-1,1]){
    const cx=x+s*1.078;
    for(let k=0;k<4;k++)box("stone",.592-.025*k,.349,.905-.045*k,cx,-.795+.352*k,z,
      ["#5c695b","#687260","#96886c","#aa997d"][k],{tu:1.15});
    box("stone",.594,.131,.896,cx,.5,z,"#b9aa89",{tu:1.18});
    box("wood",.493,.161,.81,cx,.641,z,"#c8af92");
    put("metal",new THREE.CylinderGeometry(.244,.244,.414,16),cx,y,z,iron,{rz:Math.PI/2});
    put("metal",new THREE.CylinderGeometry(.197,.197,.077,16),cx+s*.217,y,z,bronze,{rz:Math.PI/2});
    put("metal",new THREE.CylinderGeometry(.129,.129,.151,10),cx+s*.266,y,z,"#534939",{rz:Math.PI/2});
    for(const q of [-1,1]){
      box("metal",.393,.069,.162,cx,.757,z+q*.281,iron);
      put("metal",new THREE.CylinderGeometry(.038,.038,.117,6),cx,.793,z+q*.29,edge);
    }
  }
}
