// Structural surfaces use the simulation's exact stair and landing extents.
// Recessed details are shallow enough to keep the standing lane clear.
function crossesBay(f,u,radius,y) {
  return f.openings?.some(d=>(y===0?d.height:d.top) && Math.abs(d.u-u)<radius+d.width*.5+.12);
}
function dressBay(f,u,r,y,draw) {
  if(!crossesBay(f,u,r,y))return draw();
  // Keep the original random sequence for every other building and tree.
  const prev=Batch.omit, lamps=LAMPS.length, locations=f.lampLocations;
  Batch.omit=true;
  f.lampLocations=[];
  try{draw();}
  finally{Batch.omit=prev;LAMPS.length=lamps;f.lampLocations=locations;}
}

function roomFront(f,room,S) {
  const openings=f.openings,doors=openings.filter(d=>d.height).sort((a,b)=>a.u-b.u);
  const band=(y,h,d,paint,holes)=>{
    let left=-f.W/2-.032;
    function trim(right) {
      if(right-left>.008)
        fbox("valeStone",f,(left+right)/2,y,d*.5-.009,right-left,h,d,paint,{tu:2.48});
    }
    for(const door of holes){trim(door.u-door.width/2);left=door.u+door.width/2;}
    trim(f.W/2+.032);
  };
  band(.302,.598,.055,S.plinth,doors);
  if(room.box.h>=6.7&&!S.tower)band(3.10,.14,.061,S.band,[]);
  for(const d of openings){
    const {u,width:w}=d,door=!!d.height;
    const bottom=d.bottom||0,top=d.top||d.height,h=top-bottom;
    const jamb=Math.min(.145,(f.W-w)*.5-Math.abs(u)-.04);
    if(jamb<.025)continue;
    const wood=mixHex(S.shutter,"#4e4337",.32);
    for(const sign of [-1,1]){
      const x=u+sign*(w+jamb)*.5;
      const n=door?7:4;
      for(let k=0;k<n;k++){
        const tone=mixHex(S.trim,S.stone,hash3(u,k,sign,room.id));
        fbox("valeLime",f,x,bottom+(k+.5)*h/n,.052,jamb,h/n-.005,.126,tone,{tu:1.37});
      }
      fbox("valeTimber",f,x-sign*(jamb*.5-.027),bottom+h/2,.062,.054,h,.137,wood,{stretch:true});
      if(door){
        fbox("valeStone",f,x,.096,.079,jamb+.025,.192,.173,S.stone,{tu:1});
        for(const y of [.36,top-.37])
          fbox("metal",f,x,y,.132,.026,.15,.038,"#524333");
      }
    }
    fbox("valeLime",f,u,top+.073,.052,w+2*jamb,.146,.136,S.trim,{tu:1.9});
    fbox("valeStone",f,u,top+.164,.086,w+2*jamb+.052,.047,.195,S.stone,{tu:1.4});
    if(!door){
      fbox("valeStone",f,u,bottom-.058,.054,w+2*jamb+.095,.115,.254,S.stone,{tu:1.41});
      fbox("valeTimber",f,u,bottom-.016,.039,w,.032,.169,wood,{tu:2.08});
    } else if(S.tower){
      // Preserve the coat of arms on the solid pier, clear of the entrance.
      vellaraBellDoor(f,u-w*.5-.614+1.143,true);
      wallLamp(f,u,top+.56);
    } else if(w>=2 && f.W>4 && MAPID===0){
      rivieraFacadeAtlas();
      const district=room.name,trade=district.includes("Wine")?1:district.includes("Arcade")?3:
        district.includes("Market")?2:0;
      rivieraSign(f,u,top+.474,Math.min(2.27,w+.19),trade);
    } else if(f.W>3.5){
      wallLamp(f,u,top+.38);
    }
  }
}

// Fired octagonal tile with small contrasting cabochons, lime grout,
// scuffing and a glaze line. One repeat spans four 28 cm tiles.
function entranceFloorTiles(g,w,h) {
  const random=rng32(73093),a=w/4;
  g.fillStyle="#756656";g.fillRect(0,0,w,h);
  function tile(cx,cy,r,cut,paint){
    g.beginPath();
    for(const [x,y] of [[r,cut],[cut,r],[-cut,r],[-r,cut],[-r,-cut],[-cut,-r],[cut,-r],[r,-cut]])
      g.lineTo(cx+x,cy+y);
    g.closePath();g.fillStyle=paint;g.fill();
    g.lineWidth=1.8;g.strokeStyle="#fff0cd61";g.stroke();
    g.lineWidth=.75;g.strokeStyle="#47311cc2";g.stroke();
  }
  for(let j=0;j<=4;j++)for(let i=0;i<=4;i++){
    if(i<4&&j<4)tile((i+.5)*a,(j+.5)*a,a*.484,a*.30,mixHex("#dbc7a2","#ae8f73",random()*.72));
    tile(i*a,j*a,a*.164,0,"#435653");
  }
  for(let i=0;i<3600;i++){
    const x=random()*w,y=random()*h;
    g.fillStyle=i%3?"#5a452320":"#fff7de52";
    g.fillRect(x,y,random()**6*9+.7,random()*2);
  }
  const im=g.getImageData(0,0,w,h);
  for(let i=0;i<im.data.length;i+=4){
    const tint=(random()+random()-1)*18;
    for(let c=i;c<i+3;c++)im.data[c]+=tint;
  }
  g.putImageData(im,0,0);
}

function buildRoom(room,S) {
  const {box:b,thickness:t,ceiling,levels}=room;
  oasisWaterSkin("entryTiles",512,512,entranceFloorTiles,.61,.045);
  vellaraBoards();
  const stone=S.tower, timber="#ad865f";
  box("plaster",b.w,b.h-ceiling,b.d,b.cx,(ceiling+b.h)*.5,b.cz,S.band,{tu:2.68});
  // Finish just above the street surface, without a physical threshold.
  box("entryTiles",b.w-t,.018,b.d-t,b.cx,b.y0+.008,b.cz,stone?"#b3aba0":"#f2e9dc",{tu:1.12});
  for(const part of room.parts){
    const {x0,x1,z0,z1,h,y0,role}=part;
    if(role==="wall")continue;
    const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
    if(role==="cabinet"){vellaraCabinet(room,part,S);continue;}
    if(role==="rail"){
      box("valeLime",w,h-y0-.061,d,x,(h+y0-.061)*.5,z,S.wall,{tu:1.6});
      box("wood",w+.024,.061,d+.024,x,h-.0305,z,"#674434",{tu:1.81});
      box("metal",w+.012,.014,d+.012,x,h-.074,z,"#ad8957");
      continue;
    }
    if(role==="divider"){
      box("valeStone",w,ceiling-y0,d,x,(ceiling+y0)*.5,z,S.stone,{tu:1.7});
      continue;
    }
    if(role!=="step"){
      const finish=role==="landing"||stone?"valeStone":"vellaraBoards";
      box("plaster",w,h-y0-.021,d,x,(h+y0-.021)*.5,z,S.band,{tu:2.15});
      box(finish,w,.021,d,x,h-.0105,z,finish==="valeStone"?S.stone:"#ffffff",{tu:2.4});
      continue;
    }
    const onX=room.edge.endsWith("x"),returning=room.routes[0].length>2;
    const level=levels.findIndex(y=>y>h);
    const down=(room.reverse?-1:1)*(returning && h>(levels[level-1]+levels[level])*.5?-1:1);
    const ox=onX?0:down,oz=onX?down:0;
    const lip=(onX?d:w)*.5-.012;
    const under=stone?"valeStone":"valeLime",cap=stone?"valeLime":"valeTimber";
    const paint=mixHex(S.stone,"#6d6054",.36+hash3(x,h,z,705)*.11);
    box(under,w,h-y0-.038,d,x,(h+y0-.038)/2,z,paint,{tu:1.39});
    box(cap,w+Math.abs(ox)*.012,.038,d+Math.abs(oz)*.012,x-ox*.006,h-.019,z-oz*.006,
        stone?S.stone:timber,{tu:1.19});
    box("metal",onX?w-.042:.022,.007,onX?.022:d-.042,x-ox*lip,h-.001,z-oz*lip,"#aa8552");
  }
  if(MAPID===0)vellaraRoomFinish(room,S);
}

// District sideboards share joinery and the actual native cabinet bounds.
// Their small contents sit against the wall so the traversable aisle stays open.
function vellaraCabinet(room,p,S) {
  const b=room.box, f=facesOf(b).find(f=>f.id===p.face);
  const {h,y0}=p,up=y0>0,r=rng32(469*room.id+Math.round(81*y0));
  const inner=face(f.id,(p.x1+p.x0)*.5+.2*f.nx,(p.z0+p.z1)*.5+.2*f.nz,-f.nx,-f.nz,1.82);
  const oak=mixHex("#704631",S.door,.16);
  const paint=up?mixHex(oak,"#96725b",.37):mixHex(S.shutter,"#363c32",.35);
  const piece=(mat,x,y,z,w,a,d,tint)=>fbox(mat,inner,x,y,z,w,a,d,tint,{tu:1.24});
  piece("wood",0,y0+.44,.195,1.786,.855,.35,"#38261d");
  piece("valeTimber",0,h-.046,.2,1.82,.092,.4,oak);
  piece("wood",0,y0+.101,.191,1.8,.097,.379,paint);
  for(let j=-1;j<=1;j++){
    const cx=.582*j;
    piece("valeTimber",cx,y0+.483,.37,.56,.643,.024,paint);
    if(up){
      for(let k=0;k<3;k++) {
        const y=y0+.269+k*.213;
        piece("valeTimber",cx,y,.382,.496,.187,.02,oak);
        piece("metal",cx,y,.398,.128,.061,.01,"#bd9359");
        piece("plain",cx,y,.406,.096,.03,.006,"#ddcdaa");
      }
    } else {
      piece("valeTimber",cx,y0+.485,.382,.453,.526,.019,oak);
      piece("valeTimber",cx,y0+.485,.392,.412,.48,.011,paint);
      piece("metal",cx+.18,y0+.61,.404,.035,.104,.016,"#ac8443");
    }
  }
  const group=VELLARA_PRINTS.findIndex(([key])=>room.name.includes(key));
  const brass="#ad8957",ink=["#354039","#662e21","#784622","#233941","#976647"];
  if(up||group===6||group===4){
    // Ledgers, stacks of loose receipts and a brass bookend.
    const start=r()>.5?-.73:.018;
    let x=start;
    for(let j=0;j<10;j++){
      const w=.029+r()*.044,a=.171+r()*.131;
      x+=w*.5;
      piece("plain",x,h+a*.5,.173,w,a,.226,ink[r()*ink.length|0]);
      for(const y of [.04,a-.034])piece("metal",x,h+y,.289,w,.005,.005,brass);
      x+=w*.5+.004;
    }
    piece("metal",x,h+.076,.164,.017,.152,.168,brass);
    const center=start>0?-.47:.47;
    for(let j=0;j<5;j++){
      const ox=center+.033*(r()-.5),y=h+.013+j*.025;
      piece("plain",ox,y,.208,.284,.024,.224,j===4?oak:"#c0a67c");
      piece("plain",ox,y,.322,.245,.013,.004,"#dfcda2");
    }
  }else if(group===0||group===3){
    const profile=[[.001,0],[.044,0],[.044,.213],[.027,.239],[.014,.254],[.014,.316],[.017,.317],[.017,.33],[0,.33]]
      .map(([x,y])=>new THREE.Vector2(x,y));
    for(let j=0;j<9;j++){
      const x=(j<5?-.72:-.001)+j*.098,z=.161+.06*r();
      fput("metal",new THREE.LatheGeometry(profile,9),inner,x,h,z,j%5?"#2d4733":"#63291f");
      fput("plain",new THREE.CylinderGeometry(.045,.045,.1,9),inner,x,h+.118,z,"#d3bf93");
      fput("metal",new THREE.CylinderGeometry(.018,.018,.057,7),inner,x,h+.302,z,j%3?"#883927":brass);
    }
  }else{
    for(let i=0;i<2;i++){
      const x=i?.475:-.434;
      piece("wood",x,h+.026,.187,.66,.047,.31,oak);
      for(const side of [-1,1])piece("wood",x,h+.079,.187+.14*side,.66,.08,.012,"#9f7044");
      const bread=group===1;
      for(let j=0;j<(bread?4:12);j++){
        fput("plain",new THREE.SphereGeometry(.055,8,6),inner,
          x+(j%4-1.5)*.13,h+(bread?.096:.082+Math.floor(j/8)*.083),
          .183+(bread?0:((j>>2)%2-.5)*.109)+r()*.027,bread?"#d59852":j%3?"#e39221":"#cb4c20",
          {sz:bread?2.4:1,sy:.89,ry:r()*.3});
      }
    }
  }
}
// Worn oak, 15 cm courses. The knots deflect growth rings and the finer
// fibres together. Each board crosses the tile edge before it meets its
// staggered butt joint. Never darken a whole texture edge to imply depth.
function vellaraBoards(){
  if(!MAT.vellaraBoards){
    const map=canvasTex(1024,1024,(g,w,h)=>{
      const rnd=rng32(438611),im=g.createImageData(w,h),d=im.data;
      const row=64;
      for(let y=0;y<h;y+=row){
        const start=Math.floor(w*rnd()),split=rnd()<.33?390+Math.floor(228*rnd()):w;
        for(const at of split===w?[0]:[0,split]){
          const n=at?w-at:split,phase=rnd()*9,base=(rnd()-.5)*25;
          const crown=row*(rnd()*1.75-.38),honey=rnd()*11-6;
          const knotX=n*(.18+.64*rnd()),knotY=13+38*rnd(),size=rnd()<.56?4+6*rnd():0;
          const fibre=Float32Array.from({length:256},()=>rnd()*15-7.5);
          for(let i=0;i<n;i++){
            const x=(i+start+at)%w,q=i-knotX;
            const drift=phase+3*Math.sin(.012*i+phase)+.91*Math.sin(.028*i+phase);
            const wind=1.6*Math.sin(i*.008-phase);
            const pull=size*Math.exp(-q*q/1120);
            const wear=4.5*Math.cos(phase+.016*i)+2.3*Math.cos(.047*i);
            for(let j=0;j<row;j++){
              const v=j-knotY;
              const s=j+drift+wind*(j/row-.5)-pull*v/(8+Math.abs(v));
              const arc=(s-crown)*.054;
              const ring=Math.sin(Math.sqrt(arc*arc+1.2)*17+phase);
              const pores=fibre[(s*2+i*.0015|0)&255];
              const r2=ring*ring,r4=r2*r2;
              let tone=base+wear+pores+4*ring-11*r4*r4*r2+16*(rnd()-.5);
              if(size && Math.abs(v)<2*size && Math.abs(q)<4*size){
                const r=Math.sqrt(.24*q*q+v*v)/size;
                if(r<1.9)tone+=(8*Math.cos(22*r)-25*(1.9-r))*(1.9-r);
              }
              // Worn arrises catch a narrow highlight beside a 2–3 mm joint.
              if(!i||!j)tone-=61;
              else if(i===1||j===1)tone+=17;
              else if(j===row-1||i===n-1)tone-=12;
              const k=4*((y+j)*w+x);
              d[k]=171+tone+honey;d[k+1]=132+tone;d[k+2]=96+.93*tone-honey;d[k+3]=255;
            }
          }
        }
      }
      g.putImageData(im,0,0);
      for(let j=0;j<9200;j++){
        g.fillStyle=j%3?"#582a1522":"#ffe8b742";
        g.fillRect(w*rnd(),h*rnd(),1+21*rnd()**3,.35+.8*rnd());
      }
    });
    const r=reliefMaps(map,.29,.60,.94);
    MAT.vellaraBoards=std({map,normalMap:r.n,roughnessMap:r.r,roughness:.87});
    for(const tex of [map,r.n,r.r])SHARED_TEX.add(tex);
    SHARED_MATS.add(MAT.vellaraBoards);
  }
  if(!BK.vellaraBoards)BK.vellaraBoards=new Batch();
}
