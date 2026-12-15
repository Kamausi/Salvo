// The pensione keeps four rooms to a floor. Several guests still have
// their keys. All the ironwork belongs to the caller's single wall panel.
function vellaraKeyPress(f,u,y,seed){
  const rand=rng32(seed),pi=Math.PI,wood="valeTimber",metal="metal";
  const walnut="#996340",edge="#c48c59",recess="#613923",bronze="#976436",pale="#f0c476";
  // Coordinates relative to the case. Reserve the left half for the open door.
  const cx=u+.199,cy=y-.04;
  const add=(m,g,x,h,z,c,o)=>fput(m,g,f,cx+x,cy+h,z,c,o);
  const block=(x,h,z,w,b,d,c,m=wood,o)=>fbox(m,f,cx+x,cy+h,z,w,b,d,c,{tu:.57,...o});
  const empty=[0,1,2].map(()=>Math.floor(4*rand()));
  block(0,0,.0105,.448,.5,.017,recess);
  // Light dies away under each little shelf. Darken the recess only where
  // a fob is hanging, leaving a lighter witness mark at an empty hook.
  const back=new THREE.PlaneGeometry(.412,.48,32,24);
  const p=back.attributes.position,shade=back.userData.hearthLight=[];
  for(let i=0;i<p.count;i++){
    const col=i%33,row=Math.floor(i/33),a=col%8-4,b=row%8-4;
    const vacant=empty[row>>3]===(col>>3);
    const dark=.45*Math.exp(-((b+4)*.85))+.34*Math.abs(a/4)**4+.16*Math.max(0,b/4)**6;
    const tag=Math.exp(-.42*a*a-.18*(b-.5)**2);
    shade.push(1-dark+(vacant?.24:-.51)*tag);
    back.attributes.uv.setXY(i,p.getX(i)/.6,p.getY(i)/.6);
  }
  add(wood,back,0,0,.0195,"#875539");
  for(const s of [-1,1]){
    block(s*.215,0,.057,.018,.49,.086,walnut);
    block(s*.217,0,.101,.014,.484,.005,edge);
    block(0,s*.247,.056,.455,.022,.104,walnut);
    block(0,s*.262,.057,.479,.01,.11,edge);
    block(0,s*.275,.061,.498,.017,.118,walnut);
    block(0,s*.08,.055,.412,.009,.07,"#9d6a44");
  }
  for(const x of [-.103,0,.103])block(x,0,.054,.008,.472,.068,"#845434");
  // Raised scroll pediment and a worn half-round bead following the cut.
  const top=new THREE.Shape(),ridge=[];
  top.moveTo(-.221,0);
  for(let i=0;i<=32;i++){
    const x=.219*(i/16-1),a=pi*i/32;
    const h=.012+.082*Math.sin(a)**7+.016*Math.cos(3*a)**12;
    top.lineTo(x,h);
    ridge.push(new THREE.Vector3(x,h-.005,.035));
  }
  top.lineTo(.221,0);top.closePath();
  add(wood,new THREE.ExtrudeGeometry(top,{depth:.034,bevelEnabled:false}),0,.283,.036,walnut);
  add(wood,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ridge),32,.005,5),0,.283,.036,edge);
  for(const [r,z,c] of [[.027,.071,recess],[.022,.075,edge],[.018,.079,walnut]])
    add(wood,new THREE.CylinderGeometry(r,r,.005,24),0,.317,z,c,{rx:pi/2});

  // A low outer corner and a slightly sprung hinge on the panelled door.
  const angle=.053+rand()*.026,sag=.006+.009*rand(),cs=Math.cos(angle),sn=Math.sin(angle);
  function onDoor(x,h,z){
    const a=x*Math.cos(sag)-h*Math.sin(sag);
    return [-.231+cs*a+sn*z,h*Math.cos(sag)+x*Math.sin(sag),.094-sn*a+cs*z];
  }
  function leaf(x,h,z,w,b,d,c){
    block(...onDoor(x,h,z),w,b,d,c,wood,{ry:angle,rz:sag});
  }
  leaf(-.208,0,0,.408,.462,.017,"#815034");
  leaf(-.208,0,.009,.312,.374,.006,recess);
  leaf(-.208,0,.012,.3,.36,.005,walnut);
  for(const s of [-1,1]){
    leaf(-.208+s*.184,0,.011,.039,.461,.012,walnut);
    leaf(-.208,s*.209,.011,.329,.044,.012,walnut);
    leaf(-.208+s*.16,0,.013,.007,.386,.009,edge);
    leaf(-.208,s*.19,.013,.318,.006,.009,edge);
    block(-.231,s*.165,.105,.046,.027,.007,bronze,metal);
    add(metal,new THREE.CylinderGeometry(.006,.006,.048,9),-.231,s*.165,.107,pale);
  }
  // The plate bears directly on the 39 mm left stile. Its edges catch
  // more light than the recessed field and the inside of each piercing.
  const key="vellaraEscutcheon";
  if(!propSources.has(key)){
    const g=readPropGeometry("@@SALVO_ASSET:assets/props/vellara/escutcheon.bin@@");
    g.translate(0,-.032,0);
    const {position:p,normal:n}=g.attributes;
    g.userData.hearthLight=Float32Array.from({length:p.count},(_,i)=>{
      const front=n.getZ(i);
      if(front<.1)return .32;
      if(front<.99)return 1.44;
      return p.getZ(i)>.0014 ? 1 : .56;
    });
    propSources.set(key,g);
  }
  const mount=(m,g,h,z,c,turn=0)=>add(m,g,...onDoor(-.392,h,z),c,{ry:angle,rz:sag+turn});
  mount(metal,propSources.get(key),0,.0186,"#d49c55");
  mount("plain",new THREE.PlaneGeometry(.01,.021),-.001,.01712,"#241b18");
  // Flush slotted heads seated in the two opposed countersinks.
  const screw=new THREE.CylinderGeometry(.00265,.0015,.00115,14).rotateX(pi/2);
  for(const s of [-1,1]){
    mount(metal,screw,s*.022,.0196,pale);
    mount("plain",new THREE.PlaneGeometry(.0042,.00059),s*.022,.02024,"#4f361e",s*.64+.29);
  }

  freightMaterial("vellaraKeyTags",512,512,g=>{
    g.scale(2,2);
    g.fillStyle="#efcb89";g.fillRect(0,0,256,256);
    const age=rng32(149);
    for(let i=0;i<4300;i++){
      g.fillStyle=i%4?"#84492c30":"#fff2b450";
      g.fillRect(age()*256,age()*256,.35+age(),.6);
    }
    g.lineWidth=2;g.strokeStyle="#946138";g.fillStyle="#3f2414";
    g.textAlign="center";g.font="bold 42px serif";
    for(let i=0;i<12;i++){
      const x=64*(i%4),v=84*Math.floor(i/4);
      g.strokeRect(x+6,v+6,52,72);
      g.fillStyle="#835127";g.fillRect(x+30,v+10,4,3);
      g.fillStyle="#3f2414";
      g.fillText(String(i+1),x+32,v+57,48);
    }
  },0,.18,.56);
  const ring=new THREE.TorusGeometry(.01,.0018,5,12);
  const link=new THREE.TorusGeometry(.0045,.0014,4,8).rotateY(pi/2);
  for(let i=0;i<12;i++){
    const row=Math.floor(i/4),x=(i%4-1.5)*.103,h=(1-row)*.16+.047;
    const front=(r,z,d,c)=>add(metal,new THREE.CylinderGeometry(r,r,d,8),x,h,z,c,{rx:pi/2});
    front(.009,.022,.005,bronze);
    front(.0028,.038,.032,pale);
    front(.005,.055,.005,bronze);
    if(i%4===empty[row])continue;
    add(metal,ring,x,h-.006,.05,pale);
    add(metal,link,x,h-.015,.054,bronze);
    // Pendants share a suspension point. The key swings clear of the
    // enamel number plate and the two angles vary independently.
    const dir=rand()<.5?-1:1;
    const tilt=dir*(.14+.16*rand()),lean=-dir*(.26+.12*rand());
    function hang(g,t,z,a,c,m=metal){
      add(m,g,x+t*Math.sin(a),h-.015-t*Math.cos(a),z,c,{rz:a});
    }
    hang(new THREE.BoxGeometry(.005,.021,.003),.009,.05,tilt,bronze);
    hang(new THREE.BoxGeometry(.04,.054,.004),.043,.05,tilt,pale);
    const tag=new THREE.PlaneGeometry(.037,.05),uv=tag.attributes.uv;
    for(let j=0;j<uv.count;j++)
      uv.setXY(j,(64*(i%4)+3+58*uv.getX(j))/256,1-(84*row+3+78*(1-uv.getY(j)))/256);
    hang(tag,.043,.0525,tilt,"#fff9e6","vellaraKeyTags");
    const z=.058;
    hang(new THREE.TorusGeometry(.008,.0023,4,10),.008,z,lean,pale);
    hang(new THREE.CylinderGeometry(.003,.0036,.055,7),.043,z,lean,pale);
    for(const t of [.02,.056])hang(new THREE.CylinderGeometry(.005,.005,.004,8),t,z,lean,bronze);
    for(const [t,w] of [[.061,.014],[.067,.009]]){
      add(metal,new THREE.BoxGeometry(w,.004,.005),
        x+t*Math.sin(lean)-dir*w*.44*Math.cos(lean),
        h-.015-t*Math.cos(lean)-dir*w*.44*Math.sin(lean),z,pale,{rz:lean});
    }
  }
}
