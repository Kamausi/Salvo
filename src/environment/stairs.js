// Structural surfaces use the simulation's exact stair and landing extents.
// Recessed details are shallow enough to keep the standing lane clear.
function crossesBay(f,u,radius,y) {
  return f.openings?.some(d=>(y===0 ? d.height||d.bottom<2.38 : d.top>y) &&
    Math.abs(d.u-u)<radius+d.width*.5+.12);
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

// Dress working apertures independently from the seeded blind bays. Keep
// the foliage below the sill and pin the iron brackets to the spandrel.
function vellaraSill(f,room,d,jamb,ink) {
  const {u,width:w,bottom,top}=d;
  const age=hash3(f.cx+u,bottom,f.cz,room.id);
  const [x,z]=fpoint(f,u,.31);
  if(!exposed(x,z))return;
  for(const sign of [-1,1]){
    const dx=u+sign*(w*.5+jamb+.243);
    if(Math.abs(dx)+.242>f.W*.5)continue;
    if(f.openings.some(o=>o!==d&&o.top&&Math.abs(o.u-dx)<o.width*.5+.28))continue;
    const [sx,sz]=fpoint(f,dx,.11);
    if(!exposed(sx,sz))continue;
    FerroOwners.withId(FerroOwners.at(sx,(bottom+top)*.5,sz),()=>{
      vellaraShutter(f,dx,(bottom+top)*.5,top-bottom-.018,sign*(.036+age*.17),ink,.105);
    });
  }
  if(bottom<3.74 || (age<.37&&!room.name.includes("shop")))return;
  const width=Math.min(w-.125,1.325),y=bottom-.218;
  FerroOwners.withId(FerroOwners.at(x,y,z),()=>{
    for(const sign of [-1,1]){
      const a=u+sign*width*.36;
      fbox("metal",f,a,y-.09,.079,.039,.271,.08,"#453c31");
      fbox("metal",f,a,y-.135,.205,.034,.028,.342,"#393431",{rx:-.482});
      fbox("metal",f,a,y-.073,.224,.044,.031,.348,"#524134");
    }
    fbox("valeLime",f,u,y,.253,width,.156,.251,"#b65f43",{tu:1.4});
    fbox("valeLime",f,u,y+.054,.253,width+.038,.042,.275,"#d78854",{tu:1.4});
    fbox("plain",f,u,y+.081,.253,width-.027,.012,.208,"#452b1d");
    const count=Math.ceil(width/.16);
    for(let i=0;i<count;i++){
      const k=hash3(i,x,z,room.id),dx=width*((i+.5)/count-.5);
      valeBlossom(f,4+Math.floor(k*3),u+dx,bottom+.022-.071*k,.394,.34+k*.115,.19+.18*k,
        (k-.46)*.52,.13*Math.sin(i));
    }
  });
}

// The sash belongs to the four surrounding masonry pieces. Only the sheet
// is owned by the glass sensor, so losing it leaves the timber and latch.
function vellaraSash(f,room,d,wood) {
  const {u,bottom,top,width:w}=d,h=top-bottom,y=(bottom+top)*.5;
  const center=-room.thickness*.5,bead=.046,lip=.011;
  const patina=hash3(f.cx+u,bottom,f.cz,room.id);
  const edge=mixHex(wood,"#bd9566",.19+patina*.24);
  const bronze=mixHex("#755436","#d0a766",patina);
  function onWall(a,b,fit) {
    const [x,z]=fpoint(f,a,center);
    FerroOwners.withId(FerroOwners.at(x,b,z),fit);
  }
  for(const sign of [-1,1]){
    const side=u+sign*w*.5;
    onWall(side+sign*.024,y,()=>{
      const stile=side-sign*bead*.5;
      fbox("valeTimber",f,stile,y,center,bead,h,.087,edge,{tu:.78,tv:1.9});
      fbox("wood",f,side-sign*.015,y,center+.049,.021,h,.016,wood,{tu:.78,tv:1.9});
      fbox("wood",f,side-sign*(bead+lip*.5),y,center,lip,h,.025,"#4c3929");
      for(const v of [y-.316*h,y+.316*h]){
        fbox("metal",f,stile,v,center-.046,.029,.082,.008,bronze);
        fput("metal",new THREE.CylinderGeometry(.009,.009,.094,8),
             f,side-sign*.007,v,center-.056,bronze);
      }
    });
    const sill=sign<0?bottom:top;
    onWall(u,sill+sign*.024,()=>{
      const rail=sill-sign*bead*.5;
      fbox("valeTimber",f,u,rail,center,w-bead*2,bead,.087,edge,{tu:1.04});
      fbox("wood",f,u,sill-sign*.015,center+.049,w-bead*2,.021,.016,wood);
      fbox("wood",f,u,sill-sign*(bead+lip*.5),center,w-2*(bead+lip),lip,.025,"#514333");
      if(sign>0)return;
      fbox("metal",f,u,rail,center-.048,.121,.032,.01,bronze);
      for(const dx of [-.044,.044])
        fput("metal",new THREE.CylinderGeometry(.006,.006,.006,8),f,u+dx,rail,center-.055,bronze,{rx:Math.PI/2});
      fbox("metal",f,u,rail,center-.064,.02,.023,.032,bronze);
      fbox("metal",f,u+.037,rail+.007,center-.084,.098,.014,.014,bronze,{rz:.14});
    });
  }
}

function roomFront(f,room,S) {
  const openings=f.openings,doors=openings.filter(d=>d.height).sort((a,b)=>a.u-b.u);
  const band=(y,h,d,paint,holes)=>{
    let left=-f.W/2-.032;
    function trim(right) {
      if(right-left>.008)vellaraWallStrip(room,f,y,left,right,(l,r)=>{
        // The box projects local UVs. Keep its origin for exposed stone
        // above this exact strip, including returns at breakable corners.
        if(y===.302&&room.map===0)(f.footings??=[]).push({l,r,mid:(l+r)/2});
        fbox("valeStone",f,(l+r)/2,y,d*.5-.009,r-l,h,d,paint,{tu:2.48});
      });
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
    const upstairs=door&&MAPID===0&&room.name.includes("shop")&&f.W>4.3&&
      openings.find(o=>o.top&&o.bottom>3.72&&Math.abs(o.u-u)<.1);
    const wood=mixHex(S.shutter,"#4e4337",.32);
    for(const sign of [-1,1]){
      const x=u+sign*(w+jamb)*.5;
      const n=door?7:4;
      for(let k=0;k<n;k++){
        const tone=mixHex(S.trim,S.stone,hash3(u,k,sign,room.id));
        fbox("valeLime",f,x,bottom+(k+.5)*h/n,.052,jamb,h/n-.005,.126,tone,{tu:1.37});
      }
      fbox("valeTimber",f,x-sign*(jamb*.5-.024),bottom+h/2,.062,.054,h,.137,wood,{stretch:true});
      if(door){
        fbox("valeStone",f,x,.096,.079,jamb+.025,.192,.173,S.stone,{tu:1});
        for(const y of [.36,top-.37])
          fbox("metal",f,x,y,.132,.026,.15,.038,"#524333");
      }
    }
    fbox("valeLime",f,u,top+.073,.052,w+2*jamb,.146,.136,S.trim,{tu:1.9});
    fbox("valeStone",f,u,top+.164,.086,w+2*jamb+.052,.047,.195,S.stone,{tu:1.4});
    if(!door){
      if(MAPID===0){
        vellaraSash(f,room,d,wood);
        if(!S.tower)vellaraSill(f,room,d,jamb,wood);
      }
      // The same single sheet of glass is visible from both sides. Its
      // sensor is independent of the masonry and clear of the stair route.
      if(Number.isInteger(d.i))FerroOwners.withId(d.i+1,()=>{
        const tint=MAPID===0 ? mixHex("#bed4ce","#e6e6da",hash3(f.cx,u,f.cz,room.id)) : "#dae4d7";
        ferroCasement(f,u,bottom+h/2,w-.008,h-.008,-room.thickness*.5,tint);
      });
      fbox("valeStone",f,u,bottom-.058,.054,w+2*jamb+.095,.115,.254,S.stone,{tu:1.41});
      fbox("valeTimber",f,u,bottom-.009,.039,w,.032,.169,wood,{tu:2.08});
    } else if(S.tower){
      // Preserve the coat of arms on the solid pier, clear of the entrance.
      vellaraBellDoor(f,u-w*.5-.614+1.143,true);
      wallLamp(f,u,top+.56);
    } else if(upstairs){
      // The lowest flower-box brace reaches .445 m below the sill. Fit the
      // entire hood between that brace and the top brass rail of the sign.
      const roller=Math.min(top+.975,upstairs.bottom-.494);
      const trade=vellaraShopId(room);
      const [x,z]=fpoint(f,u,.157);
      rivieraFacadeAtlas();
      FerroOwners.withId(FerroOwners.at(x,top+.3,z),()=>{
        rivieraSign(f,u,top+.46,1.8,trade);
        rivieraShade(f,u,roller,Math.min(f.W-2*Math.abs(u)-.64,w+1.28),trade);
      });
    } else if(MAPID===0&&(room.id===8||room.id===9)&&f.id.endsWith("z")){
      // Keep the painted trade name at the main entrance. The service
      // lamp clears the stone hood above the delivery door.
      const [x,z]=fpoint(f,u,0);
      FerroOwners.withId(FerroOwners.at(x,top+.3,z),()=>wallLamp(f,u,top+.64));
    } else if(w>=2 && f.W>4 && MAPID===0){
      // The Wine Street annexes share an inside door with the houses.
      // An exterior enamel sign would stick out through the upper skirting.
      if(!exposed(...fpoint(f,u,.21)))continue;
      rivieraFacadeAtlas();
      rivieraSign(f,u,top+.474,Math.min(2.27,w+.19),vellaraShopId(room));
    } else if(f.W>3.5){
      wallLamp(f,u,top+.38,room.id);
    }
  }
}

function buildRoom(room,S) {
  const {box:b,thickness:t,ceiling,levels}=room;
  const household=MAPID===0?vellaraHousehold(room):null;
  vellaraTileMaterial();
  vellaraBoards();
  const stone=S.tower, timber="#ad865f";
  vellaraSoffit(room,b.w,b.h-ceiling,b.d,b.cx,(ceiling+b.h)*.5,b.cz,S.band);
  // Finish just above the street surface, without a physical threshold.
  vellaraSlab(room,"entryTiles",b.w-t,.018,b.d-t,b.cx,b.y0+.008,b.cz,stone?"#b3aba0":"#f2e9dc",2.24,household?.items);
  for(const part of room.parts)FerroOwners.withId(part.i+1,()=>{
    const {x0,x1,z0,z1,h,y0,role}=part;
    if(role==="wall")return;
    const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
    if(role==="bed"){vellaraBedroom(room,part);return;}
    if(role==="cabinet"){
      if(household?.tables.has(part)){
        const f=facesOf(b).find(f=>f.id===part.face);
        const depth=f.nx?w:d;
        const inner=face(f.id,x+depth*.5*f.nx,z+depth*.5*f.nz,-f.nx,-f.nz,f.nx?d:w);
        vellaraSupper(inner,0,y0+(y0===b.y0?.017:0),inner.W,depth,h-y0-(y0===b.y0?.017:0),room.id*1847);
      }else vellaraCabinet(room,part,S);
      return;
    }
    if(role==="rail"){
      if(household&&room.parts.some(p=>p.role==="bed")){
        vellaraLandingRail(part,S.wall);
        return;
      }
      box("valeLime",w,h-y0-.061,d,x,(h+y0-.061)*.5,z,S.wall,{tu:1.6});
      box("wood",w+.024,.061,d+.024,x,h-.0305,z,"#674434",{tu:1.81});
      box("metal",w+.012,.014,d+.012,x,h-.074,z,"#ad8957");
      return;
    }
    if(role==="divider"){
      if(stone&&MAPID===0)vellaraSpine(part,ceiling,S.stone);
      else box("valeStone",w,ceiling-y0,d,x,(ceiling+y0)*.5,z,S.stone,{tu:1.7});
      return;
    }
    if(role!=="step"){
      const finish=role==="landing"||stone?"valeStone":"vellaraBoards";
      vellaraSoffit(room,w,h-y0-.021,d,x,(h+y0-.021)*.5,z,S.band);
      vellaraSlab(room,finish,w,.021,d,x,h-.0105,z,finish==="valeStone"?S.stone:"#ffffff",2.4,household?.items);
      return;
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
  });
  if(household){
    vellaraReceivers.furnish(room,household.items);
    const layout=vellaraRoomFinish(room,S);
    vellaraFurnishings(room,S,layout,household.tables,household.items,vellaraCrockery,vellaraMerchant(room,layout));
    if(layout[1])vellaraLandingFixtures(room,layout[1],household.items);
    if(layout[1]&&[4,5,8,9].includes(room.id))vellaraNeedlework(room,layout[1]);
    if(layout[1]&&(room.id===12||room.id===13))vellaraHerbariumWall(room,layout[1]);
    if(layout[1]&&(room.id===14||room.id===15))vellaraVedute(room,layout[1]);
    if(layout[1]&&(room.id===16||room.id===17))vellaraDrafting(room,layout[1]);
    if(layout[1]&&(room.id===20||room.id===21))vellaraBarometer(room,layout[1]);
    if(room.id===15)vellaraReturns(room,layout,household.items);
    if(room.id===10||room.id===11)vellaraFornoWall(room,layout[0]);
    if(room.id===12||room.id===13)vellaraWashstand(room,layout[0]);
    if([8,9,12,13].includes(room.id))vellaraProvisions(room,layout[0]);
    if(room.id===8||room.id===9)vellaraPackingWall(room,layout[0]);
    vellaraDeliveries(room,layout,household.items);
    if(room.id===12||room.id===13)vellaraBench.guide(room,layout,household.items);
    vellaraDressFloors(room,household.items);
  }
}

// Bell tower return. Fit dressed stone between the two narrow flights,
// including the exposed ends seen from the half landing. The whole run
// keeps the divider's destruction ID and stays inside its collision box.
function vellaraSpine(p,ceiling,tint){
  const w=p.x1-p.x0,d=p.z1-p.z0,h=ceiling-p.y0,x=(p.x0+p.x1)/2,z=(p.z0+p.z1)/2;
  const alongZ=d>w,length=Math.max(w,d);
  const r=rng32(p.i*2077+63),rows=Math.round(h/.267);
  box("valeLime",w-.019,h,d-.019,x,p.y0+h*.5,z,"#746554",{tu:2.1});
  let bottom=p.y0;
  for(let row=0;row<rows;row++){
    const top=p.y0+(row+1)*h/rows+(row+1===rows?0:(r()-.5)*.044);
    // Break the vertical joints, including where each course turns.
    const count=row%2?4:3;
    let start=-length/2;
    for(let j=0;j<count;j++){
      const end=j+1===count?length/2:length*((j+1)/count-.5)+(r()-.5)*.087;
      const gap=.005+.003*r(),run=end-start-gap;
      const width=alongZ?w:run,depth=alongZ?run:d,height=top-bottom-gap;
      const geo=new THREE.BoxGeometry(width,height,depth,3,3,3);
      const {position:v,normal:n,uv}=geo.attributes;
      const radius=.006+.008*r(),grain=r(),bank=r(),gain=[];
      const a=new THREE.Vector3(),size=new THREE.Vector3(width,height,depth).multiplyScalar(.5);
      // Each pair of inner cuts marks the start of the bevel. Displace
      // shared corners identically across the six UV charts.
      for(let i=0;i<v.count;i++){
        a.fromBufferAttribute(v,i).divide(size);
        const dx=Math.round(a.x),dy=Math.round(a.y),dz=Math.round(a.z);
        const cut=radius/Math.hypot(dx,dy,dz);
        const sx=Math.sign(a.x),sy=Math.sign(a.y),sz=Math.sign(a.z);
        const wear=hash3(sx,sy,sz,901+row*5+j);
        const chip=wear>.91?.55:.96;
        const X=sx*(size.x-radius)+dx*cut*chip,Y=sy*(size.y-radius)+dy*cut*chip;
        const Z=sz*(size.z-radius)+dz*cut*chip;
        v.setXYZ(i,X,Y,Z);
        const u=n.getX(i)?-Z*n.getX(i):n.getZ(i)?X*n.getZ(i):X;
        uv.setXY(i,grain+u*.63,bank+(n.getY(i)?Z:Y)*.63);
        gain.push((Math.abs(dx)+Math.abs(dy)+Math.abs(dz)>1?.71:1)*(.93+.12*wear));
      }
      geo.computeVertexNormals();
      geo.userData.hearthLight=gain;
      const offset=(start+end)/2;
      put("valeLime",geo,x+(alongZ?0:offset),(bottom+top)*.5,z+(alongZ?offset:0),
        mixHex(tint,"#aa896b",.11+r()*.55));
      start=end;
    }
    bottom=top;
  }
}

// District sideboards share joinery and the actual native cabinet bounds.
// Their small contents sit against the wall so the traversable aisle stays open.
function vellaraCabinet(room,p,S) {
  const b=room.box, f=facesOf(b).find(f=>f.id===p.face);
  const {h,y0}=p,up=y0>0;
  const inner=face(f.id,(p.x1+p.x0)*.5+.2*f.nx,(p.z0+p.z1)*.5+.2*f.nz,-f.nx,-f.nz,1.82);
  const oak=mixHex("#daa076",S.door,.14);
  const paint=up?mixHex(oak,"#96725b",.37):mixHex(S.shutter,"#c5c8b0",.46);
  const piece=(mat,x,y,z,w,a,d,tint)=>fbox(mat,inner,x,y,z,w,a,d,tint,{tu:1.24});
  piece("wood",0,y0+.44,.195,1.786,.855,.35,"#734834");
  // The reverse becomes street-facing when the shop wall goes. Keep the
  // panel, battens and clinch nails inside the existing 40 cm case depth.
  if(MAPID===0) {
    for(let i=0;i<9;i++){
      const tint=mixHex("#cda275","#926240",hash3(i,p.x0,y0,p.i));
      piece("valeTimber",(i-4)*.197,y0+.475,.015,.194,.659,.014,tint);
    }
    for(const y of [.181,.771]){
      piece("valeTimber",0,y0+y,.006,1.789,.063,.01,"#a97850");
      for(const x of [-.796,-.38,0,.38,.796])
        piece("metal",x,y0+y,.001,.013,.013,.002,"#493d32");
    }
  }
  if(MAPID===0&&room.id===15&&!up)vellaraAccounts.desk(inner,h,oak);
  else piece("valeTimber",0,h-.046,.2,1.82,.092,.4,oak);
  piece("wood",0,y0+.101,.191,1.8,.097,.379,paint);
  for(let j=-1;j<=1;j++){
    const cx=.582*j;
    if(!up&&MAPID===0){
      vellaraBench.door(room,inner,cx,y0);
      continue;
    }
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
}

// Worn oak, 15 cm courses. The knots deflect growth rings and the finer
// fibres together. Each board crosses the tile edge before it meets its
// staggered butt joint. Never darken a whole texture edge to imply depth.
function vellaraBoards(){
  if(!MAT.vellaraBoards){
    // Sixteen 150 mm courses across the 2.4 m floor repeat. Keep the
    // knots, crowns and saw cuts in the original 64-unit design space.
    const map=canvasTex(1280,1280,(g,w,h)=>{
      const rnd=rng32(438611),grain=rng32(820443),im=g.createImageData(w,h),d=im.data;
      const row=h/16,scale=row/64;
      for(let y=0;y<h;y+=row){
        const start=Math.round(scale*Math.floor(1024*rnd()));
        const split=rnd()<.33?390+Math.floor(228*rnd()):1024;
        for(const at of split===1024?[0]:[0,split]){
          const n=at?1024-at:split,phase=rnd()*9,base=(rnd()-.5)*25;
          const crown=64*(rnd()*1.75-.38),honey=rnd()*11-6;
          const knotX=n*(.18+.64*rnd()),knotY=13+38*rnd(),size=rnd()<.56?4+6*rnd():0;
          const fibre=Float32Array.from({length:256},()=>rnd()*15-7.5);
          const left=Math.round(at*scale),width=Math.round((at+n)*scale)-left;
          for(let u=0;u<width;u++){
            const i=u/scale,x=(u+start+left)%w,q=i-knotX;
            const drift=phase+3*Math.sin(.012*i+phase)+.91*Math.sin(.028*i+phase);
            const wind=1.6*Math.sin(i*.008-phase);
            const pull=size*Math.exp(-q*q/1120);
            const wear=4.5*Math.cos(phase+.016*i)+2.3*Math.cos(.047*i);
            for(let t=0;t<row;t++){
              const j=t/scale,v=j-knotY;
              const s=j+drift+wind*(t/row-.5)-pull*v/(8+Math.abs(v));
              const arc=(s-crown)*.054;
              const ring=Math.sin(Math.sqrt(arc*arc+1.2)*17+phase);
              const pores=fibre[(s*2+i*.0015|0)&255];
              const r2=ring*ring,r4=r2*r2;
              // Preserve the old seed sequence (one sample per design
              // unit), with a separate stream for sub-unit fibres.
              const noise=u<n&&t<64?rnd():grain();
              let tone=base+wear+pores+4*ring-11*r4*r4*r2+16*(noise-.5);
              if(size && Math.abs(v)<2*size && Math.abs(q)<4*size){
                const r=Math.sqrt(.24*q*q+v*v)/size;
                if(r<1.9)tone+=(8*Math.cos(22*r)-25*(1.9-r))*(1.9-r);
              }
              // Worn arrises catch a narrow highlight beside a 2–3 mm joint.
              if(!u||!t)tone-=61;
              else if(u===1||t===1)tone+=17;
              else if(t===row-1||u===width-1)tone-=12;
              const k=4*((y+t)*w+x);
              d[k]=171+tone+honey;d[k+1]=132+tone;d[k+2]=96+.93*tone-honey;d[k+3]=255;
            }
          }
        }
      }
      g.putImageData(im,0,0);
      for(let j=0;j<9200;j++){
        g.fillStyle=j%3?"#582a1522":"#ffe8b742";
        g.fillRect(w*rnd(),h*rnd(),scale*(1+21*rnd()**3),.35+.8*rnd());
      }
    });
    const r=reliefMaps(map,.29,.60,.94);
    MAT.vellaraBoards=std({map,normalMap:r.n,roughnessMap:r.r,roughness:.87});
    for(const tex of [map,r.n,r.r])SHARED_TEX.add(tex);
    SHARED_MATS.add(MAT.vellaraBoards);
  }
  if(!BK.vellaraBoards)BK.vellaraBoards=new Batch();
}
