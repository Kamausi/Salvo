// The ceiling fixtures and the offline transport pass use the same rectangles.
// Work in slab coordinates so no fixture or beam bridges a stair opening.
function ferroCeilings(room){
  const {levels,parts,box:b,thickness:t,ceiling,id}=room;
  const office=id===8||id===9;
  const roof={x0:b.x0+t,x1:b.x1-t,z0:b.z0+t,z1:b.z1-t,y0:ceiling};
  const bays=[];
  for(const [k,floor] of levels.entries()){
    const slabs=k===levels.length-1?(room.roofs??[roof]):parts.filter(p=>p.role==="floor"&&p.h===levels[k+1]);
    for(const tile of slabs){
      const {y0}=tile;
      const x0=Math.max(roof.x0,tile.x0),x1=Math.min(roof.x1,tile.x1);
      const z0=Math.max(roof.z0,tile.z0),z1=Math.min(roof.z1,tile.z1);
      // Keep the unsplit lighting grid, even on a destructible deck.
      // Each panel owns fixtures by their anchor, with half-open seams.
      const span=tile.span??tile;
      const ox=Math.max(roof.x0,span.x0),oz=Math.max(roof.z0,span.z0);
      const width=Math.min(roof.x1,span.x1)-ox,depth=Math.min(roof.z1,span.z1)-oz;
      const W=x1-x0,D=z1-z0;
      if(width<2||depth<1.95)continue;
      const cols=Math.max(1,Math.round(width/(office?2.78:4.1)));
      const rows=Math.max(1,Math.round(depth/(office?3.1:4.3)));
      const w=office?1.23:1.42,d=office?.238:.274;
      const y=y0-(office?.105:.364);
      const lights=[],field=[];
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const x=ox+width*(i+.5)/cols,z=oz+depth*(j+.5)/rows;
        const light={x,y,z,w,d,owner:tile.i};
        field.push(light);
        if(x>=x0&&x<x1&&z>=z0&&z<z1)lights.push(light);
      }
      bays.push({x0,z0,x1,z1,W,D,ox,oz,width,depth,field,rows,lights,top:y0,office,owner:tile.i});
    }
  }
  return bays;
}
function ferroRoomLights(room){
  return ferroCeilings(room).flatMap(b=>b.lights);
}

function ferroCeilingFinish(bay){
  const {x0,z0,x1,z1,W,D,ox,oz,width,depth,rows,lights,top,office}=bay;
  const p=TERMINAL,center=x0+W*.5;
  if(office)ferroOfficeCeiling(bay);
  for(let j=0;j<rows;j++){
    const z=oz+depth*(j+.5)/rows;
    if(z<z0||z>=z1)continue;
    // Each shop light hangs from a saddle on the lower flange of the rolled
    // steel joist. Dispatch has a shallower surface raceway and flush fittings.
    if(office){
      box("metal",W,.027,.058,center,top-.013,z,p.zinc);
    }else{
      box("metal",W,.223,.039,center,top-.116,z,p.lacquer);
      for(const dy of [.014,.227])
        box("metal",W,.027,.151,center,top-dy,z,p.edge);
      for(let x=.41;x<width-.1;x+=1.48)
        if(ox+x>=x0&&ox+x<x1)box("metal",.018,.19,.137,ox+x,top-.118,z,p.zinc);
    }
  }
  // Separate service and water runs. The saddles penetrate the underside
  // of the deck and sit clear of the lamp trays.
  if(!office){
    for(const [dx,r,ink] of [[.19,.046,"#854231"],[.31,.033,p.zinc]]){
      const x=ox+dx,y=top-.343;
      if(x<x0||x>=x1)continue;
      const pipe=new THREE.CylinderGeometry(r,r,D,10).rotateX(Math.PI*.5);
      put("metal",pipe,x,y,z0+D*.5,ink);
      for(let z=oz+.45;z<oz+depth-.1;z+=1.96){
        if(z<z0||z>=z1)continue;
        box("metal",.022,.344,.026,x,top-.17,z,p.edge);
        const collar=new THREE.CylinderGeometry(r+.007,r+.007,.046,10).rotateX(Math.PI*.5);
        put("metal",collar,x,y,z,p.zinc);
      }
    }
  }
  for(const {x,y,z,w,d} of lights){
    const base=office?top-.025:top-.239;
    box("metal",w+.095,base-y-.032,d+.042,x,(base+y+.032)*.5,z,office?p.trim:p.zinc);
    box("metal",w+.09,.025,d+.065,x,y+.037,z,p.edge);
    box("lamp",w,.022,d,x,y+.015,z,office?"#fff0cf":"#ffdfa7");
    for(const s of [-1,1]){
      box("metal",.027,.049,d+.042,x+s*(w+.03)/2,y+.025,z,p.zinc);
      box("metal",w,.022,.017,x,y+.017,z+s*(d*.5+.009),p.trim);
    }
    // Recessed louvres on the office units, guard bars in the transfer sheds.
    const n=office?9:4;
    for(let k=1;k<n;k++)box("metal",.01,.011,d,x+w*(k/n-.5),y+.005,z,office?p.trim:p.edge);
  }
}

// Fired wayfinding plaques, transfer and customs offices use the same
// three-stripe mark as the exterior clocks and departure board.
function ferroRoomEnamel(g,w,h){
  const rand=rng32(17972),ivory="#fff0ce",gold="#e7af49",blue="#15383d";
  const rect=(x,y,width,height,c)=>{g.fillStyle=c;g.fillRect(x,y,width,height);};
  const names=["MARINE STORES","TRANSFER HALL","DISPATCH","CUSTOMS","WORKSHOP"];
  const title=(txt,x,y,size,width,color)=>{
    g.font="bold "+size+"px sans-serif";g.fillStyle=color;g.fillText(txt,x,y,width);
  };
  for(let k=0;k<8;k++){
    g.save();g.translate((k%2)*512,(k>>1)*128);
    const bg=k===7?"#165b47":k===3||k===1?"#7e3a27":blue;
    rect(0,0,512,128,bg);
    g.lineWidth=3;g.strokeStyle=gold;g.strokeRect(9,9,494,110);
    if(k<5){
      for(let i=0;i<3;i++){
        const x=28+i*19;
        g.beginPath();g.moveTo(x,86);g.lineTo(x+18,41);g.lineTo(x+31,41);g.lineTo(x+13,86);
        g.fillStyle=gold;g.fill();
      }
      title(names[k],122,85,59,357,ivory);
    }else if(k===7){
      title("YARD   EXIT",50,88,65,327,ivory);
      g.fillStyle=ivory;g.beginPath();g.moveTo(402,66);g.lineTo(430,31);g.lineTo(459,66);g.fill();
      rect(420,56,21,37,ivory);
    }else{
      for(let i=0;i<4;i++)rect(47+i*18,89-i*16,21,8,gold);
      title(k===5?"STAIRS   UP":"STAIRS   DOWN",156,84,52,320,ivory);
    }
    for(const x of [19,489])for(const y of [18,105])rect(x,y,5,5,"#999181");
    g.restore();
  }
  for(let k=0;k<3;k++){
    const x=k*128;
    rect(x,512,128,128,gold);rect(x+5,517,118,118,blue);
    title("L"+k,x+17,604,83,95,ivory);
  }
  // Use the spare strip of the same enamel sheet for the switchgear.
  rect(0,640,512,192,"#f2bd4b");
  g.lineWidth=7;g.strokeStyle="#312717";g.strokeRect(9,649,494,174);
  g.fillStyle="#312717";g.beginPath();g.moveTo(98,664);g.lineTo(35,800);g.lineTo(163,800);g.fill();
  g.fillStyle=gold;g.beginPath();g.moveTo(105,701);g.lineTo(76,756);g.lineTo(97,750);
  g.lineTo(88,784);g.lineTo(123,731);g.lineTo(102,735);g.fill();
  title("DANGER",188,737,68,289,"#312717");
  title("HIGH VOLTAGE",189,789,37,288,"#312717");
  for(let i=0;i<4;i++){
    const y=640+i*96;
    rect(512,y,512,96,blue);rect(517,y+5,13,86,gold);
    title("FY  0"+(i+4)+"   /   AUX  POWER",547,y+64,44,453,ivory);
  }
  for(let k=0;k<7200;k++)rect(rand()*w,rand()*h,.3+rand()**4*5,rand()*1.9,k%3?"#170d0737":"#e3d3b538");
}

function ferroRoomPlaque(f,u,y,i,width){
  const height=width/4;
  fbox("metal",f,u,y,.014,width+.039,height+.033,.028,TERMINAL.seal);
  terminalPanel("ferroWay",f,u,y,.029,width,height,[i%2*512,(i>>1)*128,512,128]);
}

// The interior tangent points the other way from the exterior survey. Cut
// the kick strips at the physical jambs, including offset office doors.
function ferroRoomSill(room,f,floor,doors,office){
  const p=TERMINAL;
  const paint=office?p.lacquer:room.id%2?"#7f432d":"#3b5759";
  const height=office?.81:.724;
  function section(a,b){
    const w=b-a,u=(a+b)/2;
    if(w<.018)return;
    fbox("conc",f,u,floor+height*.5,.003,w,height,.009,paint,{tu:2.44});
    fbox("metal",f,u,floor+.068,.013,w,.136,.022,p.edge);
    fbox("metal",f,u,floor+height,.011,w,.046,.017,p.zinc);
    if(!office){
      fbox("plain",f,u,floor+height-.059,.01,w,.036,.01,p.brass);
      for(let k=a+.12;k<b-.05;k+=.71){
        fbox("metal",f,k,floor+.08,.025,.017,.017,.008,p.zinc);
      }
    }
  }
  let start=-f.W/2;
  for(const d of doors){
    section(start,d.u-d.width*.5);
    start=d.u+d.width*.5;
  }
  section(start,f.W/2);
}

// Only the four solid shed stairs have a closed cheek. Their inner face
// runs uphill in local +u on both sides of the yard. Keep every fitting
// below the line through the backs of the tread plates and inside 45 mm.
function ferroStairServices(room){
  const steps=room.parts.filter(s=>s.role==="step");
  const foot=steps[0],head=steps.at(-1),p=TERMINAL;
  const nx=room.edge==="+x"?-1:1,x=nx<0?foot.x0:foot.x1;
  const z=room.reverse?foot.z1:foot.z0,L=Math.abs((room.reverse?head.z0:head.z1)-z);
  const f=face("stringer",x,z,nx,0,L),slope=head.h/L;
  const angle=Math.atan(slope),cos=Math.cos(angle);
  const paint=room.id<6?"#507075":"#706d56";
  const plate=(u,y,out,w,h,d,color,opts)=>fbox("metal",f,u,y,out,w,h,d,color,opts);
  const bolt=(u,y,out)=>fput("metal",new THREE.CylinderGeometry(.018,.018,.009,6),
    f,u,y,out,p.zinc,{rx:Math.PI/2});
  for(const step of steps){
    const u=Math.abs((step.z0+step.z1)*.5-z),h=step.h-.056;
    fbox("ferroSkin",f,u,h/2,.003,step.z1-step.z0-.003,h,.008,"#677679",{tu:2.27});
  }
  plate(L*.5,.085,.014,L-.016,.13,.022,p.edge);
  // Riveted channel, bright folded lip and a bolted shoe at the toe.
  const lo=.5,hi=L-.08,mid=(lo+hi)*.5,length=(hi-lo)/cos;
  const line=u=>slope*u-.168;
  plate(mid,line(mid),.018,length,.148,.022,p.edge,{rz:angle});
  for(const s of [-1,1])
    plate(mid,line(mid)+s*.071/cos,.033,length-.045,.014,.018,p.zinc,{rz:angle});
  const spans=Math.ceil((hi-lo)/.6);
  for(let i=0;i<=spans;i++){
    const u=lo+.17+i*(hi-lo-.21)/spans;
    bolt(u,line(u),.033);bolt(u,.084,.029);
  }
  plate(.478,.168,.018,.344,.144,.021,p.edge);
  fbox("hazard",f,.478,.168,.032,.31,.098,.009,p.trim,{tu:.26});
  plate(L-.058,(head.h-.277)/2,.014,.09,head.h-.277,.023,p.edge);

  // The first two bays step up with the flight. The last two form one
  // full-height enclosure, with a common header and paired inward latches.
  const header=L*.565*slope-.34;
  function door(a,b,top,hand,tall){
    const u=(a+b)/2,w=b-a,h=top-.158,y=top-h/2;
    plate(u,y,.012,w,h,.012,p.seal);
    plate(u,y,.02,w-.039,h-.04,.012,paint,{tu:1.58});
    const latch=u+hand*(w*.5-.097);
    plate(latch,y,.03,.082,.163,.009,p.edge);
    plate(latch,y,.038,.027,.121,.01,p.zinc);
    for(const s of [-1,1])
      plate(u-hand*(w*.5-.027),y+s*h*.334,.029,.043,.083,.017,p.zinc);
    const vent=tall?.431:.324;
    plate(u,vent,.028,w*.58,.181,.006,p.seal);
    for(let i=-2;i<=2;i++)
      plate(u,vent+i*.033,.036,w*.56,.016,.009,p.zinc,{rx:-.49});
  }
  door(.221*L,.379*L,.221*L*slope-.32,1,false);
  door(.384*L,.557*L,.384*L*slope-.32,1,false);
  door(.565*L,.763*L,header,1,true);
  door(.764*L,.962*L,header,-1,true);
  terminalPanel("ferroWay",f,.664*L,header-.37,.028,.409,.153,[0,640,512,192]);
  terminalPanel("ferroWay",f,.863*L,header-.218,.028,.527,.099,[512,640+(room.id-4)*96,512,96]);

  // Feed conduits terminate at the underside of a fused service box.
  const u=.864*L,base=line(u-.26)-.53;
  plate(u,base+.176,.014,.475,.352,.023,p.edge);
  plate(u,base+.176,.03,.432,.308,.013,"#954832");
  for(const side of [-1,1]){
    const a=u+side*.106;
    fput("metal",new THREE.CylinderGeometry(.016,.016,base-header,8),
      f,a,(base+header)/2,.022,p.zinc);
    for(const y of [header+.047,base-.047])plate(a,y,.025,.055,.038,.039,p.edge);
    plate(a,base+.176,.039,.071,.101,.01,p.seal);
    plate(a,base+.195,.043,.044,.025,.003,p.trim);
  }
}

function ferroRoomFinish(room){
  terminalMaterials();
  freightMaterial("ferroWay",1024,1024,ferroRoomEnamel,0,.13,.6);
  const mat=MAT.ferroWay;
  if(!mat.emissiveMap){
    mat.emissiveMap=mat.map;
    mat.emissive.setRGB(.27,.21,.155);
    mat.map.wrapS=mat.map.wrapT=THREE.ClampToEdgeWrapping;
  }
  const {id,box:b,levels,thickness:t,doors,windows,routes,edge}=room;
  const office=id===8||id===9, name=id<6?0:id<8?1:office?id-6:4;
  const faces=facesOf(b).map(f=>face(f.id,f.cx-t*f.nx,f.cz-t*f.nz,-f.nx,-f.nz,f.W-2*t));
  for(const bay of ferroCeilings(room))FerroOwners.withId(bay.owner+1,()=>ferroCeilingFinish(bay));
  if(routes.length===1&&routes[0].length===2)ferroStairServices(room);
  for(const [k,floor] of levels.entries()){
    const top=levels[k+1]===undefined?room.ceiling:room.parts.find(p=>p.role==="floor"&&p.h===levels[k+1]).y0;
    const lead=routes[k]?.[0]??routes[k-1]?.at(-1);
    for(const f of faces){
      const portals=k?[]:doors.filter(d=>d.face===f.id).map(d=>({...d,u:-d.u})).sort((a,b)=>a.u-b.u);
      ferroRoomSill(room,f,floor,portals,office);
      // Thin clipped angle sections lap the corners of the sheet-metal lining.
      if(!office){
        for(const s of [-1,1]){
          const u=s*(f.W*.5-.087);
          fbox("metal",f,u,(floor+top)*.5,.026,.086,top-floor,.056,TERMINAL.edge);
          fbox("metal",f,u-s*.043,(floor+top)*.5,.035,.017,top-floor,.063,TERMINAL.zinc);
          for(let y=floor+.36;y<top-.26;y+=.97)
            fbox("metal",f,u,y,.057,.022,.022,.01,"#b7ad94");
        }
      }
      for(const d of portals){
        if(!office)ferroPortalFrame(f,d,top);
        const w=office?.89:1.07;
        ferroRoomPlaque(f,d.u,floor+d.height+.195,7,w);
        if(office)for(const s of [-1,1]){
          const jamb=d.u+s*(d.width*.5+.056);
          fbox("metal",f,jamb,floor+.45,.029,.113,.9,.058,TERMINAL.edge);
          fbox("hazard",f,jamb,floor+.45,.061,.089,.824,.009,"#dfcc96",{tu:.44});
        }
      }
      // All office lettering fits in the opaque lintel above the continuous
      // glass. On the line buildings place it beside the staircase at eye height.
      if(f.id===edge && lead){
        const u=(lead.x-f.cx)*f.tx+(lead.z-f.cz)*f.tz;
        ferroRoomPlaque(f,u,floor+(office?2.61:k?2.696:1.66),routes[k]?5:6,office?1.12:1.29);
      }
      if(f.id===doors[0].face){
        const u=portals.length?f.W*.5-1.03:0;
        const y=floor+(office?2.61:2.73);
        const width=office?.945:1.225;
        if(portals.every(d=>Math.abs(u-d.u)>d.width*.5+width*.5+.08) &&
          windows.every(d=>d.face!==f.id||d.top<y-.19||d.bottom>y+.19||Math.abs(d.u+u)>d.width*.5+width*.5+.08)){
          ferroRoomPlaque(f,u,y,name,width);
        }
      }
    }
    if(lead){
      // Actual numbered level markers at the head of the stairs. Use a
      // distinct L prefix to separate the floor from berth numbers outside.
      const f=faces.find(s=>s.id===edge);
      const u=(lead.x-f.cx)*f.tx+(lead.z-f.cz)*f.tz;
      const x=u+(u>0?-1:1)*(office?.802:.923);
      const y=floor+(office?2.61:k?2.696:1.66);
      fbox("metal",f,x,y,.015,.34,.337,.03,TERMINAL.seal);
      terminalPanel("ferroWay",f,x,y,.031,.31,.31,[k*128,512,128,128]);
    }
  }
}

// Suspended mineral fibre lay-in tiles. Form the tee grid from the same
// pattern as the speckles and discoloured panels, with no geometry per tile.
function ferroAcousticTiles(g,w,h){
  const r=rng32(78821);
  g.fillStyle="#534d44";g.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=128)for(let y=0;y<h;y+=128){
    const n=184+19*r();
    g.fillStyle=rgba(n+6,n,n-17);g.fillRect(x+2,y+2,124,124);
    g.fillStyle="#f5e7cb";g.fillRect(x,y,2,128);g.fillRect(x,y,128,2);
    for(let i=0;i<1800;i++){
      const a=x+3+120*r(),b=y+3+120*r();
      g.fillStyle=i%4?"#604f3524":"#ffffe13a";g.fillRect(a,b,.6+r()**5*3,.6+r());
    }
  }
}

function ferroOfficeCeiling({x0,z0,x1,z1,W,D,ox,oz,width,depth,field,top}){
  freightMaterial("ferroAcoustic",512,512,ferroAcousticTiles,.21,.01,.88);
  const nx=Math.round(width/.61),nz=Math.round(depth/.61);
  const g=new THREE.PlaneGeometry(W,D,Math.round(nx*2*W/width),Math.round(nz*2*D/depth)).rotateX(Math.PI*.5);
  const {position:p,uv}=g.attributes;
  const tint=g.userData.roomRadiance=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)+W*.5+x0-ox,v=p.getZ(i)+D*.5+z0-oz;
    uv.setXY(i,nx*u/(4*width),nz*v/(4*depth));
    let glow=0;
    for(const lamp of field){
      const dx=Math.max(0,Math.abs(lamp.x-ox-u)-lamp.w*.46);
      glow+=.39/(.31+dx*dx+(lamp.z-oz-v)**2);
    }
    const shade=.63+.31*Math.min(1,u,v,width-u,depth-v);
    tint[i*3]=shade+glow;tint[i*3+1]=shade+.74*glow;tint[i*3+2]=shade+.44*glow;
  }
  put("ferroAcoustic",g,x0+W*.5,top-.012,z0+D*.5,"#ffffff");
  const w=width/nx,d=depth/nz,x=ox+1.5*w,z=oz+.5*d;
  if(x>=x0 && x<x1 && z>=z0 && z<z1){
    box("metal",w-.036,.018,d-.036,x,top-.021,z,"#d1cbbb");
    for(let i=0;i<5;i++){
      const k=.78-.127*i;
      box("metal",w*k,.008,d*k,x,top-.033-i*.012,z,TERMINAL.edge);
      box("metal",w*(k-.047),.007,d*(k-.047),x,top-.039-i*.012,z,"#aaa48d");
    }
  }
  if(x1>=ox+width-.001 && z1>=oz+depth-.001){
    put("metal",new THREE.CylinderGeometry(.083,.093,.053,14),x1-.54,top-.036,z1-.6,"#efead8");
    put("lamp",new THREE.SphereGeometry(.008,6,4),x1-.54,top-.061,z1-.6,"#e98149");
  }
}

function ferroPortalFrame(f,door,top){
  const p=TERMINAL;
  for(const side of [-1,1]){
    const u=door.u+side*(door.width*.5+.183);
    fbox("metal",f,u,top*.5,.044,.161,top,.092,p.edge);
    fbox("metal",f,u,top*.5,.094,.208,top,.023,p.lacquer);
    fbox("metal",f,u,.154,.057,.24,.307,.115,p.zinc);
    fbox("hazard",f,u,.71,.11,.178,.78,.016,"#eedabc",{tu:.36});
    for(const y of [.124,1.322,top-.204]){
      fbox("metal",f,u,y,.117,.19,.143,.016,p.edge);
      for(const s of [-1,1])
        fput("metal",new THREE.CylinderGeometry(.018,.018,.024,6),f,u+s*.053,y,.131,p.zinc,{rx:Math.PI*.5});
    }
  }
  const u=door.u+door.width*.5+.664;
  const ink="#883f2a";
  fbox("metal",f,u,1.46,.035,.491,.74,.07,p.edge);
  terminalPanel("ferroEnamel",f,u,1.46,.072,.466,.707,[384,384,256,384]);
  for(let i=0;i<2;i++){
    const v=door.u-door.width*.5-.611+i*.082;
    fput("metal",new THREE.CylinderGeometry(.021,.021,top-1.67,8),f,v,(top+1.67)*.5,.041,p.zinc);
    for(let y=2.02;y<top-.16;y+=.84)fbox("metal",f,v,y,.037,.072,.051,.074,p.edge);
  }
  const v=door.u-door.width*.5-.57;
  fbox("metal",f,v,1.422,.042,.327,.529,.088,p.edge);
  fbox("metal",f,v,1.425,.092,.297,.49,.024,ink);
  for(let k=0;k<6;k++)fbox("metal",f,v,1.261+k*.021,.108,.197,.009,.013,p.seal);
  for(const s of [-1,1]){
    fput("metal",new THREE.CylinderGeometry(.051,.051,.031,12),f,v+s*.063,1.535,.119,p.seal,{rx:Math.PI*.5});
    fput(s===1?"lamp":"plain",new THREE.CylinderGeometry(.038,.038,.022,12),f,v+s*.063,1.535,.143,
      s===1?"#ffd581":"#4b6145",{rx:Math.PI*.5});
  }
}
