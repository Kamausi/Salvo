// Upstairs in Old Town. The whole arrangement belongs to the existing
// 1.82 × .40 m sideboard. Leave the rear 46 mm free for the wall finish.
function vellaraDresser(f,u,top,seed){
  const pi=Math.PI,rand=rng32(15487*seed+31),mirror=seed%4<2?1:-1;
  const wash=seed%3!==1,shift=rand()*.034-.017,deck=.013;
  vellaraCounterMaterials();
  freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
  const brass="ewerBrass",cloth="vellaraDuck",glaze=vellaraBottleMaterial();
  const china="#ffeed4",gold="#ffe6af",navy="#213853";
  const faience="vellaraMajolica",paint=wash?navy:"#225851";
  if(wash){
    freightMaterial(faience,512,512,vellaraWashPaint,.045,0,.305,{roomLight:true});
    MAT[faience].envMap=MAT[brass].envMap;
    MAT[faience].envMapIntensity=.63;
  }
  const ink=["#384e5c","#624032","#505437","#733e33"][seed%4];
  const lamp=mirror*(-.611+shift),cup=mirror*(-.144-shift),book=mirror*(-.376+shift);
  const tilt=mirror*(.18+rand()*.28),mugZ=.162+rand()*.085;
  const bowl=mirror*(wash?.383:.272),jug=mirror*.083,towel=mirror*(wash?.715:.665);
  const add=(m,g,x,y,z,c,o)=>fput(m,g,f,u+x,top+deck+y,z,c,o);
  function tube(m,points,r,c,n=14){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add(m,new THREE.TubeGeometry(path,n,r,r<.003?4:7),0,0,0,c);
  }
  function turned(m,x,z,profile,c,n=20){
    const g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),n);
    const shade=g.userData.hearthLight=new Float32Array(g.attributes.position.count);
    for(let i=0;i<shade.length;i++)shade[i]=profile[i%profile.length][2]??1;
    if(m===faience){
      // Project the spring house rosette onto the interior. Keep its outer
      // radius inside the surrounding spout and arch on the shared tile.
      const {position:p,uv}=g.attributes;
      for(let i=0;i<shade.length;i++)
        uv.setXY(i,(256+648*p.getX(i))/512,1-(192+648*p.getZ(i))/512);
    }
    add(m,g,x,0,z,c);
  }
  const bead=(m,x,y,z,r,a,c,n=20)=>
    add(m,new THREE.TorusGeometry(r,a,4,n),x,y,z,c,{rx:pi/2});
  function textile(g){
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,.012+.976*uv.getX(i),.236+.745*uv.getY(i));
    return g;
  }

  // Inlaid top with local occlusion at the feet of the actual objects.
  // A marble washstand and a worn chest share the carpenter's outline.
  const surface=wash?"ewerMarble":"valeTimber",topColor=wash?"#f7ebd8":"#b5855d";
  fbox(surface,f,u,top+.006,.221,1.786,.012,.344,topColor,{tu:1.9,tv:.49});
  const cuts=68,slab=new THREE.PlaneGeometry(1.786,.344,cuts,13).rotateX(-pi/2);
  const p=slab.attributes.position,shade=slab.userData.hearthLight=new Float32Array(p.count);
  const marks=[[lamp,.18,.103],[cup,mugZ,.055],[bowl,.22,.127]];
  if(wash)marks.push([jug,.205,.083]);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)+.221;
    let k=.55+.48*Math.min(1,(z-.049)/.117);
    for(const [a,b,r] of marks)k*=1-.9*Math.exp(-((x-a)**2+(z-b)**2)/(r*r));
    const dark=(x,z,w,d)=>1-.87*Math.exp(-1450*
      (Math.max(0,Math.abs(x)-w)**2+Math.max(0,Math.abs(z)-d)**2));
    const dx=x-book,dz=z-.238,cs=Math.cos(tilt),sn=Math.sin(tilt);
    k*=dark(dx*cs-dz*sn,dx*sn+dz*cs,.061,.09)*dark(x-towel,z-.221,.108,.096);
    const bevel=Math.abs(x)>.892||Math.abs(z-.221)>.171;
    if(bevel)p.setY(i,-.00108);
    shade[i]=k*(bevel?1.12:1);
  }
  slab.computeVertexNormals();
  add(surface,slab,0,0,.221,topColor);

  // An unlit brass reading lamp. The bent neck returns over a ceramic
  // socket. Each pleat tapers into a gathered ring under the cap.
  const sx=lamp-mirror*.132,sz=.209;
  turned(brass,lamp,.18,[[.001,0,.36],[.081,0,.4],[.087,.005,.75],[.087,.013],
    [.08,.017,.51],[.08,.023],[.073,.029],[.063,.031],[.059,.036,.67],
    [.06,.041],[.048,.047],[.034,.061],[.024,.064],[.021,.072,.64],
    [.025,.076],[.018,.083],[.013,.111],[.019,.115],[.019,.122],[.009,.125],
    [.009,.289],[.016,.292],[.017,.306],[.006,.31]],gold);
  for(const [y,r] of [[.015,.084],[.033,.062],[.073,.024],[.114,.019]])
    bead(brass,lamp,y,.18,r,.0023,"#bc9764");
  tube(brass,[[lamp,.302,.18],[lamp,.367,.18],[lamp-mirror*.018,.395,.184],
    [sx+mirror*.049,.409,.203],[sx+mirror*.012,.396,sz],[sx,.37,sz]],.0085,gold,21);
  turned(brass,sx,sz,[[.024,.33],[.038,.345],[.037,.354],[.026,.358],
    [.021,.368],[.017,.371],[.015,.382],[.009,.385]],gold);
  turned(glaze,sx,sz,[[.017,.33],[.024,.33],[.025,.338],[.017,.341]],china,16);
  add(glaze,new THREE.SphereGeometry(.029,12,8),sx,.303,sz,china,{sy:1.37});
  const skirt=new THREE.CylinderGeometry(1,1,1,80,4,true);
  const {position:s,uv}=skirt.attributes,light=skirt.userData.hearthLight=new Float32Array(s.count);
  for(let i=0;i<s.count;i++){
    const t=1-uv.getY(i),a=2*pi*uv.getX(i),flute=(i%81)%2;
    const r=.037+.071*t+(.0018+t*.0052)*flute;
    const wave=Math.cos(10*a)*t**5;
    s.setXYZ(i,r*Math.sin(a),.35-.148*t+.003*wave,r*Math.cos(a));
    light[i]=(.79+.27*Math.sin(pi*t))*(flute?1.16:.57)+.064*wave;
  }
  skirt.computeVertexNormals();
  add(cloth,textile(skirt),sx,0,sz,"#ffe8bc");
  bead(brass,sx,.35,sz,.038,.0038,gold);
  bead(brass,sx,.207,sz,.108,.0042,"#dbb279",40);
  // Loop braid below the shade. Skip the concealed section by the stem.
  for(let i=0;i<20;i++){
    const a=pi*i/10;
    if(mirror*Math.sin(a)>.9)continue;
    const pts=[-.16,-.09,0,.09,.16].map(b=>
      [sx+.109*Math.sin(a+b),.191+.015*(b/.16)**2,sz+.109*Math.cos(a+b)]);
    tube("plain",pts,.0018,"#e6c08d",6);
  }

  // A cloth-bound volume. Its faded corners and gold rules follow the
  // curved boards, with the ragged page block set back inside both covers.
  function bind(g,y,c,m=cloth,x=0,z=0){
    add(m,g,book+x*Math.cos(tilt)+z*Math.sin(tilt),y,
      .238+z*Math.cos(tilt)-x*Math.sin(tilt),c,{ry:tilt});
  }
  for(const y of [.002,.032]){
    const board=textile(new THREE.BoxGeometry(.145,.004,.204,8,1,10));
    const pos=board.attributes.position;
    const wear=board.userData.roomRadiance=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getZ(i),x=Math.abs(a),z=Math.abs(b);
      const corner=x>.071&&z>.101;
      if(corner)pos.setXYZ(i,a*.963,pos.getY(i),b*.982);
      const edge=x>.07||z>.1,scuff=corner?1:edge?.87*rand()**2:.06*rand();
      wear.set([1+5*scuff,1+2*scuff,1+.53*scuff],i*3);
    }
    bind(board,y,ink);
  }
  const leaves=new THREE.BoxGeometry(.136,.026,.195,1,16,1);
  const grain=leaves.userData.hearthLight=new Float32Array(leaves.attributes.position.count);
  for(let i=0;i<grain.length;i++){
    const t=leaves.attributes.uv.getY(i);
    grain[i]=(.68+.32*Math.sin(t*pi))*(.72+.36*rand());
  }
  bind(leaves,.017,"#dbba82","plain");
  bind(textile(new THREE.CylinderGeometry(.017,.017,.203,12,1,false,pi,pi)
    .rotateX(pi/2)),.017,ink,cloth,-.066);
  for(const sign of [-1,1]){
    bind(new THREE.BoxGeometry(.117,.001,.0015),.034, gold,brass,0,.09*sign);
    bind(new THREE.BoxGeometry(.0015,.001,.18),.034,gold,brass,.058*sign);
    for(let k=0;k<2;k++){
      const boss=new THREE.TorusGeometry(.017,.0011,4,8,pi).rotateZ(pi/2);
      bind(boss,.017,gold,brass,-.066,sign*(.067+k*.008));
    }
  }
  bind(new THREE.BoxGeometry(.013,.001,.038),.013,"#8c3930","plain",.016,.111);

  // Rolled cobalt lip, a deep glazed interior, and a pale loop handle.
  turned(glaze,cup,mugZ,[[.001,0,.34],[.041,0,.55],[.047,.004,.76],[.049,.012],
    [.051,.094],[.053,.097],[.049,.098],[.047,.092,.84],[.045,.016,.48],
    [.04,.007,.31],[.001,.007,.28]],china);
  bead(glaze,cup,.097,mugZ,.051,.0034,navy);
  tube(glaze,[[cup+mirror*.048,.081,mugZ],[cup+mirror*.076,.082,mugZ],
    [cup+mirror*.086,.061,mugZ],[cup+mirror*.076,.031,mugZ],
    [cup+mirror*.047,.024,mugZ]],.0067,china);

  // Basin and optional matching pitcher. Two lines of hand-painted oxide
  // straddle the rounded lip. The mouth pulls into a real pouring spout.
  turned(wash?faience:glaze,bowl,.22,[[.001,0,.43],[.071,0,.5],[.074,.008,.62],
    [.095,.015,.78],[.125,.044],[.145,.084],[.155,.09],[.155,.096],
    [.15,.099],[.14,.094],[.129,.07,.92],[.112,.041,.86],[.093,.027,.8],
    [.069,.018,.72],[.001,.018,.66]],wash?"#fffdfa":china,32);
  for(const [r,y] of [[.154,.096],[.141,.094],[.104,.035]])
    bead(glaze,bowl,y,.22,r,.002,paint,32);
  if(wash){
    const section=[[.001,0],[.056,0],[.063,.007],[.055,.017],[.08,.051],
      [.087,.079],[.084,.112],[.067,.146],[.048,.176],[.043,.199],
      [.045,.211],[.052,.216],[.049,.221],[.044,.221],[.04,.207],
      [.037,.19],[.044,.169],[.076,.108],[.074,.061],[.001,.021]];
    const jugBody=new THREE.LatheGeometry(section.map(p=>new THREE.Vector2(...p)),32);
    const pos=jugBody.attributes.position,uv=jugBody.attributes.uv;
    const dye=jugBody.userData.roomRadiance=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const j=i%section.length,t=uv.getX(i)*2*pi;
      const lip=Math.max(0,mirror*Math.sin(t))**9*Math.min(1,Math.max(0,(pos.getY(i)-.174)*24));
      pos.setXYZ(i,pos.getX(i)+mirror*.039*lip,pos.getY(i)+.024*lip,pos.getZ(i));
      const k=j>13?.46:j<3?.62:1;
      // The same painted disc projects on both bellies of the jug.
      const x=870*pos.getX(i),y=665*(pos.getY(i)-.102);
      const limit=Math.max(1,Math.hypot(x,y)/99);
      uv.setXY(i,(256+x/limit)/512,1-(192-y/limit)/512);
      const blue=j===12||j===13||j===9||j===2;
      dye.set(blue?[.028,.115,.235]:[k,k,k],i*3);
    }
    jugBody.computeVertexNormals();
    add(faience,jugBody,jug,0,.205,"#fffdfa");
    tube(glaze,[[jug-mirror*.042,.202,.205],[jug-mirror*.099,.209,.205],
      [jug-mirror*.122,.182,.205],[jug-mirror*.113,.127,.205],
      [jug-mirror*.078,.098,.205]],.012,china,19);
    for(const [y,r] of [[.166,.0544],[.174,.0492]])bead(glaze,jug,y,.205,r,.0016,paint,32);
  }

  // Two folded towels with rounded ends and woven borders.
  for(let j=0;j<2;j++){
    const g=textile(new THREE.BoxGeometry(1,1,1,14,5,8));
    const pos=g.attributes.position,dye=g.userData.roomRadiance=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
      const curl=Math.abs(c)**6*64,fold=.002*Math.cos(15*a+4*c);
      pos.setXYZ(i,.248*a*(1-.032*b*b),.042*b*(1-.42*curl)+fold,
        c*.209*(1-.217*b*b)+.004*Math.cos(15*a)*curl);
      const k=(.86+.25*b+.06*Math.cos(15*a))*(Math.abs(b)<.09?.68:1);
      dye.set(Math.abs(Math.abs(a)-.357)<.005?[.35*k,.41*k,.45*k]:[k,k,k],i*3);
    }
    g.computeVertexNormals();
    add(cloth,g,towel+(j?shift:0),.023+.046*j,.221,j?"#f7e8cd":"#b8b399",{ry:j?-.082:.022});
  }
}
