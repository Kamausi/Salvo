// Tanners' Lane. The two paper pieces hang from the wall, independent
// of the workbench. Coordinates are metres along the finished room face.
function vellaraPatternWall(room,storey,desk,bays,shelves){
  const {floor,level,top,lamps,dressing,sides}=storey;
  if(level||top-floor<2.25||![22,23].includes(room.id))return;
  const f=sides.find(s=>s.f.id===desk.face)?.f;
  if(!f)return;
  const left=bays.find(b=>b.f===f&&b.u<0&&b.w>=1.015);
  if(!left||shelves.some(b=>b.f===f&&Math.abs(b.u-left.u)<.51+b.w/2))return;
  const x=left.u, east=room.id===23;
  if(!MAT.vellaraModelli){
    const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/modelli.webp@@");
    MAT.vellaraModelli=std({map,roughness:.94,side:THREE.DoubleSide},{roomLight:true});
    SHARED_MATS.add(MAT.vellaraModelli);
  }
  if(!BK.vellaraModelli)BK.vellaraModelli=new Batch();

  function nail(u,y,z){
    // Pierces the template and the oak or plaster behind it.
    const add=(r,d,h,c)=>fput("metal",new THREE.CylinderGeometry(r,r,d,10),f,u,y,h,c,{rx:Math.PI/2});
    add(.0019,z+.006,z*.5-.003,"#66432d");
    add(.006,.004,z+.001,"#d9a45c");
  }
  function mount(u,w,y,build){
    vellaraWallStrip(room,f,y,u-w/2,u+w/2,(a,b)=>{
      if(b-a>=w-.00001)build();
    });
  }
  const railY=floor+2.026;
  mount(x,1.004,railY,()=>{
    fbox("wood",f,x,railY,.012,.992,.06,.024,"#a56b45");
    fbox("wood",f,x,railY+.029,.013,.996,.005,.026,"#edb680");
    for(const s of [-1,1])nail(x+s*.471,railY,.025);
    // Alternate the order and the angle of the suspended blanks. Rotating
    // about the pin keeps the top edge on the rail through every variation.
    for(const kind of [0,1]){
      const side=kind!==Number(east)?1:-1;
      const u=x+(side<0?-.275:.11), y=railY-.006;
      const geo=vellaraTissue(kind,east);
      fput("vellaraModelli",geo,f,u,y,.0247,kind?"#faefdf":"#fff7ee",{rz:side*(east?.031:.018)});
      nail(u,y,.026);
    }
    // A beech rule suspended from its eye, with a brass shoe on each end.
    const rule=x+.39;
    fbox("wood",f,rule,railY-.324,.031,.044,.707,.012,"#ecb472");
    for(const offset of [.019,-.667])fbox("metal",f,rule,railY+offset,.038,.045,.016,.002,"#b68042");
    for(let i=0;i<=60;i++){
      const width=i%10?i%5?.006:.013:.023;
      fbox("wood",f,rule-.021+width/2,railY-.031-.01*i,.0377,width,.0014,.001,"#573b27");
    }
    nail(rule,railY,.038);
  });

  // The stair plaque already owns the space below the sketch. Only use
  // the gap above it, outside the lamp and the thread shelves.
  const sign=dressing.find(p=>p.f===f&&p.kind==="stair-guide");
  if(!sign||lamps.some(l=>l.run.f===f&&Math.abs(l.run.u-sign.u)<.35))return;
  const u=sign.u,y=floor+2.076;
  mount(u+.045,.348,y,()=>{
    const g=new THREE.PlaneGeometry(1,1,20,28);
    const {position:p,uv}=g.attributes;
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i),t=1-uv.getY(i),r=a-.5;
      const curl=t*t*(.005+.004*Math.cos(7*a))+.011*Math.pow(t*a,8);
      p.setXYZ(i,.204*r,.272*(.05-t)+.001*t*Math.cos(5*a),curl+.001*t*Math.sin(14*r));
      uv.setXY(i,((east?768:0)+6+756*a)/1536,1-(8+t*1008)/1536);
    }
    g.computeVertexNormals();
    fput("vellaraModelli",g,f,u,y,.008,east?"#f5e8d0":"#fff3e0",{rz:east?.048:-.052});
    nail(u,y,.009);
    // A loose swatch with a pinked lower edge, cut from a bolt in this shop.
    const scrap=new THREE.PlaneGeometry(1,1,22,10);
    const {position:v,uv:s}=scrap.attributes;
    for(let i=0;i<v.count;i++){
      const a=s.getX(i),t=1-s.getY(i);
      v.setXYZ(i,.074*(a-.5),.122*(.09-t)-(t===1&&(i%23)%2?.003:0),
        t*(.007+.004*Math.sin(a*14))+.009*t*t);
    }
    scrap.computeVertexNormals();
    vellaraTailorMaterials();
    fput("vellaraTailorPrint",tailorPrint(scrap,east?1:0),f,u+.169,y-.123,.009,"#fdf6e0",{rz:.081});
    nail(u+.169,y-.123,.010);
  });
}

// Cross-sections of a bodice front and eased sleeve. The waist, armhole
// and sleeve cap change the silhouette. No alpha testing on the paper.
function vellaraTissue(sleeve,east){
  const rows=80,pin=.024,length=sleeve?.60:.568;
  const g=new THREE.PlaneGeometry(1,1,18,rows);
  const {position:p,uv}=g.attributes;
  const tint=g.userData.hearthLight=new Float32Array(p.count);
  const fold=(d,span)=>Math.exp(-Math.abs(d-span*Math.round(d/span))/.0043);
  for(let j=0;j<=rows;j++){
    const t=j/rows,y=length*t;
    let l,r;
    if(sleeve){
      const cap=y<.154?.024+.155*Math.sqrt(1-(1-y/.154)**2):.179-.161*(y-.154);
      const sweep=.009*Math.sin(5.5*t);
      l=sweep-cap;r=sweep+cap;
      if(j===21||j===24)l+=.006;
      if(j===20)r-=.006;
    }else{
      l=y<.107?-.157+.115*Math.sqrt(1-(y/.107)**2):-.157;
      r=y<.035?-.023+3.64*y:y<.235?.104-.045*Math.sin((y-.035)*Math.PI*5)+.053*((y-.035)*5)**2:
        y<.43?.157-.046*(y-.235)/.195:.111+.253*(y-.43);
      if(j===36||j===58)r-=.005;
    }
    for(let k=0;k<=18;k++){
      const a=k/18,x=l+(r-l)*a,i=j*19+k;
      const crease=fold(y,.15)+.75*fold(x,.09),wave=Math.sin(35*x+t*3+(east?2:0));
      const free=Math.max(0,(y-.06)/length);
      const curl=free*(.014+.012*wave+.003*Math.sin(91*y))+.028*(t*(sleeve?a:1-a))**7;
      p.setXYZ(i,x,pin-y+.0028*t*wave,curl+.003*free*crease);
      // Rigid chart coordinates preserve the grain and seam markings
      // through changing widths. These match tools/studio/modelli.cjs.
      uv.setXY(i,(768*sleeve+18+y*1200)/1536,1-(1280+x*1200)/1536);
      tint[i]=(.92+.058*wave-.087*crease)*(.86+.14*Math.min(1,t*6))*
        (k===0||k===18||j===rows?.75:1);
    }
  }
  g.computeVertexNormals();
  return g;
}
