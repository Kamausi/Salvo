// Vellara interior joinery. Local +Z faces into the room, so the positive
// tangent reads left to right when looking at a wall. This reverses door u.
// All distances are metres from the finished wall. Keep the passage and the
// view through each opening completely free, even in the wine store annex.
function vellaraRoomLayout(room) {
  const {box:b, thickness:t, levels, ceiling, stairZone:stair}=room;
  const faces=facesOf(b).map(f=>face(f.id,f.cx-f.nx*t,f.cz-f.nz*t,-f.nx,-f.nz,f.W-2*t));
  const openings=room.doors.map(d=>({...d,bottom:levels[0],top:levels[0]+d.height,door:true}))
    .concat(room.windows||[]);
  const walls=faces.map(f=>{
    const holes=openings.filter(d=>d.face===f.id).map(d=>({...d,u:-d.u}))
      .sort((a,b)=>a.u-b.u);
    let stairEdge=null;
    if(stair){
      const dx=(stair.x0+stair.x1)*.5-f.cx,dz=(stair.z0+stair.z1)*.5-f.cz;
      const w=(stair.x1-stair.x0)*.5,d=(stair.z1-stair.z0)*.5;
      const half=f.nx?d:w;
      stairEdge={u:dx*f.tx+dz*f.tz,half,depth:dx*f.nx+dz*f.nz-(f.nx?w:d)};
    }
    return {f,holes,stairEdge};
  });
  return levels.map((floor,level)=>{
    const deck=room.parts?.find(p=>p.role==="floor"&&p.h===levels[level+1]);
    const top=level+1<levels.length?(deck?.y0??levels[level+1]-.16):ceiling;
    const sides=walls.map(({f,holes,stairEdge})=>{
      const bays=holes.filter(d=>d.top>floor && d.bottom<top).map(d=>{
        if(!d.door||top-d.top>=.13)return d;
        // Under the low arcade and the market's shallow joists, the sign
        // moves onto the wider reveal. Reserve its bay for the light pass.
        for(const s of d.u>0?[-1,1]:[1,-1]){
          const labelU=d.u+s*(d.width*.5+.58);
          if(Math.abs(labelU)+.38>=f.W*.5)continue;
          if(stairEdge&&stairEdge.depth<.45 &&
              Math.abs(stairEdge.u-labelU)<stairEdge.half+.46)continue;
          return {...d,labelU};
        }
        return d;
      });
      // A wall can span several storeys. Split a strip only where its own
      // vertical range meets an opening. Keep continuous trim under sills.
      function runs(low,high,margin=0,avoidStairs=false){
        const cuts=[];
        for(const d of bays){
          if(d.top+(d.door ? .235 : .11)<=low||d.bottom-.1>=high)continue;
          const radius=d.width*.5+margin;
          let a=d.u-radius,z=d.u+radius;
          if(avoidStairs&&d.labelU!==undefined){
            a=Math.min(a,d.labelU-.43); z=Math.max(z,d.labelU+.43);
          }
          cuts.push([a,z]);
        }
        if(stairEdge&&stairEdge.depth<(avoidStairs ? .45 : .001)){
          const {u,half}=stairEdge;
          const clearance=half+(avoidStairs ? .16 : 0);
          cuts.push([u-clearance,u+clearance]);
          cuts.sort((a,b)=>a[0]-b[0]);
        }
        const spans=[],end=f.W*.5;
        let from=-end;
        for(const [a,z] of cuts){
          if(a-from>.03)spans.push([from,a]);
          from=Math.max(from,z);
        }
        if(end-from>.03)spans.push([from,end]);
        return spans;
      }
      return {f,bays,stairEdge,runs};
    });
    // Keep lamps, art and wayfinding off stair risers and window curtains.
    // Favour long runs across from one another over pairs in one corner.
    const runs=[];
    for(const {f,runs:split,stairEdge} of sides){
      for(const [a,z] of split(floor,top,.46,true)){
        if(z-a>.64)runs.push({f,a,z,w:z-a,u:(z+a)*.5,stairEdge});
      }
    }
    runs.sort((a,b)=>b.w-a.w);
    const lamps=[];
    const first=runs[0];
    if(first){
      const y=Math.min(floor+2.39,top-.33);
      const opposite=runs.find(r=>r.w>1 && r.f.nx*first.f.nx+r.f.nz*first.f.nz<0);
      for(const r of [first,opposite]){
        if(!r || (r===opposite && Math.min(b.x1-b.x0,b.z1-b.z0)<4.1))continue;
        const [x,z]=fpoint(r.f,r.u,.051);
        lamps.push({x,y,z,level,run:r});
      }
    }
    // The chair rail turns each corner at a common level, just below the
    // lowest sill. Avoid making a room's four walls read as separate sets.
    let rail=.884;
    for(const {bays} of sides)for(const d of bays){
      if(!d.door&&d.bottom-floor>.58)rail=Math.min(rail,d.bottom-floor-.15);
    }
    // Use the foot of the flight as the destination. At the top storey
    // this becomes the upper landing of the return route.
    const landing=room.routes?.[level]?.[0]??room.routes?.[level-1]?.at(-1);
    return {floor,top,level,sides,runs,lamps,rail,landing};
  });
}

// The lighting bake and the fittings derive their anchors from the same site
// plan. No dependence on the order in which the walls and ceilings are built.
function vellaraRoomLights(room) {
  if(MAPID!==0)return [];
  return vellaraRoomLayout(room).flatMap(s=>s.lamps.map(({x,y,z,level})=>({x,y,z,level})));
}

// One print run for the town. The eight trade prints occupy the top 640
// pixels, with 16 glazed street labels and eight landing signs below them.
const VELLARA_EXITS=[
  ["Old Town","CENTRO STORICO"],["Fountain Square","PIAZZA DELLA FONTE"],
  ["West Gate","PORTA OVEST"],["East Gate","PORTA EST"],
  ["The Arcade","IL PORTICO"],["Bell Tower","CAMPANILE"],
  ["Laundry Alley","VICO DEI LAVATOI"],["Courtyard","CORTILE"],
  ["Little Square","PIAZZETTA"],["Wine Street","VIA DEL VINO"],
  ["Market Street","VIA DEL MERCATO"],["Bakers' Row","VIA DEI FORNAI"],
  ["Tanners' Lane","VIA DEI CONCIATORI"],["Well Street","VIA DEL POZZO"]
];
const VELLARA_PRINTS=[
  // Trade, title, legend, two printing inks, wainscot paint.
  ["Wine","CANTINA","V I G N E   D I   V E L L A R A","#643940","#dca361","#986b58"],
  ["Bakers","IL FORNO","P A N E   D E L   B O R G O","#854b37","#e6ad52","#bb8d58"],
  ["Market","MERCATO","A G R U M I   D E L   G O L F O","#235148","#e2aa38","#708470"],
  ["Well","LA FONTE","A C Q U A   M I N E R A L E","#294960","#72a69d","#779698"],
  ["Little","VELLARA","R E G A T A   D ’ E S T A T E","#204150","#c36544","#7a9699"],
  ["Arcade","PESCHERIA","I L   P O R T I C O","#204356","#76a9a9","#627e87"],
  ["Tanners","BOTTEGA","C U O I O   E   P E L L I","#533429","#b86c3b","#b67a59"],
  ["Tower","CAMPANE","F E S T A   D I   V E L L A R A","#474531","#c98a4d","#9a9569"]
];
function vellaraRoomPrints(g,w,h){
  const seed=rng32(41984),paper="#efdfbc",ink="#233b3d",gold="#d6b176",tau=Math.PI*2;
  const fill=(color,x,y,width,height)=>{g.fillStyle=color;g.fillRect(x,y,width,height)};
  function oval(color,x,y,rx,ry,angle=0){
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,tau);g.fill();
  }
  function shape(color,points){
    g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    g.closePath();g.fillStyle=color;g.fill();
  }
  function words(str,color,x,y,size,width){
    g.fillStyle=color;g.font="bold "+size+"px serif";g.fillText(str,x,y,width);
  }
  g.textAlign="center";
  fill(ink,0,0,w,h);
  VELLARA_PRINTS.forEach(([,title,legend,dark,light],i)=>{
    g.save();g.translate((i%4)*256,(i>>2)*320);
    fill(paper,0,0,256,320);fill(dark,9,9,238,302);fill(paper,12,12,232,296);
    words(title,dark,128,59,39,208);words(legend,dark,128,292,15,206);
    fill(dark,19,73,218,194);
    g.beginPath();g.rect(19,73,218,194);g.clip();
    oval(light,129,171,84,84);
    if(i===0){
      // Negative space cuts the shoulder of the bottle out of the label.
      shape(dark,[[88,87],[114,87],[114,128],[137,154],[137,249],[65,249],[65,154],[88,128]]);
      fill(paper,74,165,54,54);fill(paper,88,95,26,8);oval(dark,101,191,14,17);
      oval(paper,170,172,26,33);fill(paper,167,196,6,42);oval(paper,170,238,27,4);
      oval(dark,170,181,20,17);fill(light,144,131,54,24);
      for(let a=0;a<3;a++)for(let c=0;c<3-a;c++)oval(paper,110+16*c+8*a,225+13*a,7,7);
    }else if(i===1){
      for(const s of [-1,0,1]){
        g.save();g.translate(126,219);g.rotate(s*.49);
        fill(dark,-2,-95,4,113);
        for(let k=0;k<5;k++)for(const d of [-1,1])oval(dark,d*8,-72-k*10,5,13,-d*.68);
        oval(paper,0,-124,4,13);g.restore();
      }
      oval(paper,132,219,84,32,-.09);
      for(let c=0;c<4;c++)oval(light,87+c*29,215-c*2,6,21,.48);
    }else if(i===2){
      for(const [x,y,a] of [[112,130,-.5],[155,193,-1],[85,201,.7]]){
        oval(dark,x,y,40,30,a);oval(paper,x-1,y-2,36,26,a);
        oval(light,x+4,y+1,28,21,a);oval(dark,x+17,y-34,27,9,-.55);
        for(let k=0;k<10;k++)oval(paper,x+seed()*14-7,y+seed()*6-12,1.6,1.2);
      }
    }else if(i===3){
      oval(paper,166,153,39,42);oval(light,166,153,29,32);
      shape(paper,[[63,115],[154,115],[151,148],[176,193],[146,239],[94,239],[76,193],[99,148]]);
      oval(dark,110,115,44,5);oval(dark,126,191,45,25);
      oval(light,126,191,28,15);oval(dark,126,191,19,10);fill(dark,89,229,67,5);
    }else if(i===5){
      for(let r=0;r<3;r++){
        g.save();g.translate(132,124+r*45);g.scale(r===1?-1:1,1);g.rotate(-.13);
        shape(dark,[[-52,0],[-80,-21],[-80,21]]);
        oval(paper,0,0,62,21);oval(dark,44,-3,5,5);
        for(let j=-3;j<3;j++)oval(light,10*j,0,2,13,.29);
        g.restore();
      }
    }else if(i===6){
      oval(dark,129,149,43,39);oval(light,129,149,33,29);
      fill(dark,59,139,140,91);fill(paper,66,145,126,39);fill(light,66,189,126,35);
      for(const x of [86,156]){
        fill(dark,x,145,14,75);fill(paper,x-3,188,20,13);
        fill(dark,x+1,191,12,7);fill(light,x+6,191,2,7);
      }
    }else{
      if(i===4){
        fill(paper,122,94,4,128);
        shape(paper,[[119,108],[119,207],[63,207]]);
        shape(dark,[[130,127],[130,207],[205,207]]);
        shape(paper,[[55,216],[201,216],[170,236],[82,236]]);
      }else{
        for(let k=0;k<9;k++)fill(dark,30+k*24,165+34*seed(),25,89);
        for(const [x,y] of [[73,119],[148,140]]){
          shape(dark,[[x-5,y],[x+17,y-29],[x+39,y]]);
          fill(paper,x,y,34,235-y);oval(dark,x+17,y+18,10,10);fill(dark,x+7,y+18,20,21);
          fill(dark,x-2,y+46,38,6);
          for(let a=0;a<2;a++)for(let k=y+63;k<229;k+=19)
            fill(dark,x+7+a*14,k,6,10);
        }
      }
      for(let k=0;k<20;k++)fill(k%3?paper:light,28+seed()*162,238+seed()*21,7+seed()*37,1.9);
    }
    g.restore();
  });
  for(let i=0;i<24;i++){
    const stair=i>=16,right=!!(i%2);
    g.save();g.translate((i%4)*256,640+(i>>2)*64);
    fill(stair?"#703e2f":ink,2,2,252,60);g.strokeStyle=gold;g.lineWidth=2;
    g.strokeRect(7,7,242,50);
    if(stair){
      words("SCALA",paper,right?115:141,41,25,105);
      words(["T","1","2","3"][(i-16)>>1],gold,right?39:217,44,34,30);
      g.translate(right?207:49,32);g.scale(right?1:-1,1);
      fill(paper,-22,-2,43,4);shape(paper,[[22,0],[7,-10],[7,10]]);
    }else if(VELLARA_EXITS[i]){
      words(VELLARA_EXITS[i][1],paper,128,41,25,212);
      for(const x of [16,240])oval(gold,x,32,3,3);
    }
    g.restore();
  }
  // Abraded paper and ageing varnish. Private noise never advances the map.
  for(let i=0;i<31000;i++)fill(i%2?"#654b3036":"#e8d49f40",w*seed(),h*seed(),.2+seed()*2.3,seed()*2.6);
}

// Crop each piece of printed matter just inside its painted border. The
// paper print and enamel labels occupy one additional static batch in town.
function vellaraRoomPanel(f,u,y,out,w,h,tile,poster=false){
  const plane=new THREE.PlaneGeometry(w,h),uv=plane.attributes.uv;
  const rows=poster?320:64;
  const x=(tile%4)*256,top=(poster?0:640)+(tile>>2)*rows;
  for(let i=0;i<uv.count;i++)uv.setXY(i,
    (x+3+uv.getX(i)*250)/1024,1-(top+3+(1-uv.getY(i))*(rows-6))/1024);
  fput("vellaraRoomPrint",plane,f,u,y,out,"#ffffff");
}

function vellaraOpalLamp({run:{f,u},y}){
  // Shallow half-round frosted tube with spun brass end caps. The finials
  // and reflector all fit within the 60 mm allowance, even at a landing.
  const axis=[12,1,false,-Math.PI/2,Math.PI];
  fbox("metal",f,u,y,.007,.145,.34,.014,"#544435");
  const opal=new THREE.CylinderGeometry(.043,.043,.244,...axis);
  const v=opal.attributes.position;
  opal.userData.hearthLight=Float32Array.from({length:v.count},(_,i)=>.58+v.getZ(i)*17);
  fput("lamp",opal,f,u,y,.013,"#ffdfae");
  for(const s of [-1,1]){
    fput("metal",new THREE.CylinderGeometry(.048,.048,.026,...axis),
      f,u,y+s*.135,.011,"#bd8d47");
    fbox("metal",f,u,y+s*.16,.022,.072,.024,.031,"#8b663e");
  }
}

function vellaraRoomWindow(f,d,trim){
  const {u,width,bottom,top}=d,h=top-bottom;
  const space=f.W*.5-Math.abs(u)-width*.5;
  const jamb=Math.min(.075,space-.006);
  if(jamb<.015)return;
  for(const s of [-1,1]){
    fbox("valeTimber",f,u+s*(width+jamb)*.5,bottom+h*.5,.018,jamb,h,.036,trim,{tu:.74,tv:1.95});
  }
  fbox("wood",f,u,top+.037,.019,width+2*jamb,.074,.038,"#dec9b0",{tu:1.35});
  fbox("vellaraStone",f,u,bottom-.037,.029,width+2*jamb,.074,.058,trim,{tu:1.33});
  // Drawn-back linen catches the reveal light. At the tie the pleats
  // compress against the wall, with no fabric crossing the clear opening.
  for(const s of [-1,1]){
    const edge=width*.5+.081;
    const w=Math.min(.26,f.W*.5-s*u-edge-.04);
    if(w<.15||h<.68)continue;
    const linen=new THREE.PlaneGeometry(w,h,16,8);
    const {position:p,uv}=linen.attributes;
    const gain=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i),b=uv.getY(i);
      const fold=Math.cos(8*Math.PI*a+.4*b);
      const tie=(1-Math.min(1,Math.abs(.25-b)*2.4))**2;
      p.setXYZ(i,p.getX(i)*(1-.76*tie),p.getY(i)+.009*fold+.026*b,.012*fold*(1-.71*tie));
      gain[i]=.875+.17*fold-.15*tie;
    }
    const center=u+s*(edge+w*.5),[x,z]=fpoint(f,center,.032);
    linen.rotateY(f.yaw).translate(x,bottom+.5*h,z);
    linen.computeVertexNormals();linen.userData.hearthLight=gain;
    const bid=FerroOwners.at(x,top+.022,z);
    vellaraLinen();
    // Row 6 of 8 is the brass tie. Both it and the header stay fixed.
    SalvoCloth.pattern(linen,{material:MAT.vellaraLinen,color:"#f3dfba",
      wind:.48,seed:17*x+9*z+top,tieRow:6,partIds:bid?[bid-1]:[]});
    FerroOwners.withId(bid,()=>{
      fbox("metal",f,center,bottom+.25*h,.041,w*.32,.035,.012,"#986b3a");
      fbox("metal",f,center,top+.022,.023,w+.027,.028,.042,"#665440");
    });
  }
}

function vellaraRoomDoor(f,d,limit,trim){
  const {u,width,bottom,top}=d;
  const h=top-bottom;
  const jamb=Math.min(.118,(f.W-width)*.5-Math.abs(u)-.005);
  const lintel=Math.min(.235,limit-top-.016);
  if(jamb<.016)return;
  for(const s of [-1,1]){
    const center=u+s*(width+jamb)*.5;
    fbox("valeTimber",f,center,bottom+h*.5,.02,jamb,h,.04,trim,{tu:.76,tv:2.22});
    fbox("metal",f,center+s*.28*jamb,bottom+h*.5,.043,.012,h,.009,"#926d43");
    fbox("vellaraStone",f,center,bottom+.108,.029,jamb,.216,.058,"#ad9777",{tu:.91});
  }
  if(lintel>.018)fbox("wood",f,u,top+.5*lintel,.022,width+2*jamb,lintel,.044,"#e4c9a4",{tu:2});
  if(lintel<.114&&d.labelU===undefined)return;
  // Look through the actual exit into the same district used on the HUD.
  const district=zoneName(...fpoint(f,u,-1.28));
  const label=Math.max(0,VELLARA_EXITS.findIndex(([key])=>district===key));
  const side=d.labelU!==undefined, size=side ? .175 : lintel*.82;
  const x=side?d.labelU:u, y=side?bottom+1.61:top+.5*lintel, out=side ? .013 : .048;
  fbox("metal",f,x,y,out,4*size+.016,size+.014,side ? .026 : .012,"#a5814f");
  vellaraRoomPanel(f,x,y,side ? .029 : .057,4*size,size,label);
}

// A continuous moulding crosses piers, lintels and sometimes an entire
// doorway. Split at the actual structural joints. A single bounds lookup
// can otherwise attach several metres of trim to the wall at right angles.
// The face tangent flips between the inside and outside of the same wall.
function vellaraWallStrip(room,f,y,left,right,draw){
  if(!room?.roof||room.map!==0)return draw(left,right);
  const b=room.box,onX=!!f.nx,sign=onX?f.tz:f.tx;
  const mid=onX?b.cz:b.cx;
  const start=onX?b.z0:b.x0+room.thickness;
  const end=onX?b.z1:b.x1-room.thickness;
  for(const p of room.parts){
    if(p.role!=="wall"||p.face!==f.id||y<p.y0||y>=p.h)continue;
    const lo=onX?p.z0:p.x0,hi=onX?p.z1:p.x1;
    // Preserve the small returns around the corners of an outside face.
    const a=lo<=start+.00001?-Infinity:lo-mid;
    const z=hi>=end-.00001?Infinity:hi-mid;
    const l=Math.max(left,sign>0?a:-z),r=Math.min(right,sign>0?z:-a);
    if(r-l>.00001)FerroOwners.withId(p.i+1,()=>draw(l,r));
  }
}

// Lower limewash, scuffed stone plinth and timber chair rail. A continuous
// UV phase across breaks makes this read as one painted wall. Soft occlusion
// below the ledge and along the skirting is local to this floor.
function vellaraWainscot(room,{f,runs},{floor,top,rail},color,trim){
  const plinth=.143;
  function lower(a,z){
    const x=(a+z)*.5,w=z-a;
    const paint=new THREE.PlaneGeometry(w,rail-plinth,1,4);
    const {uv}=paint.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(a+w*uv.getX(i))/2.1,(plinth+(rail-plinth)*uv.getY(i))/2.1);
    paint.userData.hearthLight=[.67,.67,1,1,1,1,.94,.94,.55,.55];
    fput("plaster",paint,f,x,floor+.5*(plinth+rail),.005,color);
    fbox("vellaraStone",f,x,floor+plinth*.5,.012,w,plinth,.024,"#937c62",{tu:1.55});
    fbox("wood",f,x,floor+rail,.012,w,.066,.024,trim,{tu:1.77});
    fbox("metal",f,x,floor+rail+.022,.025,w,.013,.012,"#b58b55");
  }
  function upper(a,z){
    const x=(a+z)*.5;
    fbox("plaster",f,x,top-.055,.015,z-a,.109,.03,trim,{tu:1.6});
    fbox("wood",f,x,top-.114,.021,z-a,.024,.041,"#dbc8af",{tu:1.33});
  }
  for(const [a,z] of runs(floor,floor+rail+.034,.119))
    vellaraWallStrip(room,f,floor+rail*.5,a,z,lower);
  for(const [a,z] of runs(top-.126,top,.16))
    vellaraWallStrip(room,f,top-.063,a,z,upper);
}

function vellaraRoomGallery(storey,trade){
  storey.dressing=[];
  const {floor,level,runs,lamps,landing}=storey;
  // An arrow only belongs on the approach, never halfway up a stair.
  // Project the landing onto the inner tangent, then choose the nearest
  // clear approach wall with a definite left/right direction.
  let guide=null;
  for(const run of runs){
    const {a,z,stairEdge:s,f}=run;
    if(!s||z-a<1.11)continue;
    const du=landing?(landing.x-f.cx)*f.tx+(landing.z-f.cz)*f.tz:s.u;
    const offset=landing?(landing.x-f.cx)*f.nx+(landing.z-f.cz)*f.nz:s.depth;
    for(const right of [false,true]){
      const target=du+(right?-1:1)*1.13;
      const u=Math.min(z-.54,Math.max(a+.54,target));
      const dx=du-u;
      if(Math.abs(dx)<.5||right!==(dx>0))continue;
      const distance=dx*dx+offset*offset;
      if(!guide||distance<guide.distance)guide={run,u,distance,right};
    }
  }
  if(guide){
    const {run:{f},u,right}=guide;
    fbox("metal",f,u,floor+1.51,.014,.91,.245,.028,"#ae824e");
    storey.dressing.push({f,u,w:.91});
    vellaraRoomPanel(f,u,floor+1.51,.031,.884,.221,16+Math.min(3,level)*2+Number(right));
  }
  const middle=floor+1.526;
  const frameHeight=r=>{
    const lamp=lamps.find(l=>l.run===r);
    const head=lamp?lamp.y-.252:storey.top-.16;
    return Math.min(level||r.w<1.37 ? .913 : 1.026,2*(head-middle));
  };
  const wall=runs.find(r=>r!==guide?.run && r.w>1.15 && frameHeight(r)>.63);
  if(!wall)return;
  const {f,u}=wall;
  const height=frameHeight(wall);
  const width=height*.8;
  // A gilt slip separates the paper from its dark hardwood frame.
  fbox("wood",f,u,middle,.017,width+.122,height+.122,.034,"#865c3f",{tu:1.17});
  fbox("metal",f,u,middle,.035,width+.079,height+.079,.008,"#be9046");
  fbox("plain",f,u,middle,.039,width+.053,height+.053,.006,"#e9d7b1");
  storey.dressing.push({f,u,w:width+.122});
  vellaraRoomPanel(f,u,middle,.045,width,height,level?(trade+level*3)%8:trade,true);
}

// Rake the paint and rail along the actual flight. The two tower turns and
// the tanners' returns each have a second flight on the divider, at a smaller
// rise than the straight stairs. No duplicate stair dimensions live here.
function vellaraRoomRail(f,u0,y0,u1,y1,color){
  const dx=u1-u0,dy=y1-y0,d=Math.hypot(dx,dy);
  const x=(u0+u1)/2,y=(y0+y1)/2,rake=Math.atan(dy/dx);
  // Shear the wall finish instead of rotating it. The ends stay vertical
  // where the stair meets a level landing or the end of a divider.
  const paint=new THREE.PlaneGeometry(Math.abs(dx),.87,1,3);
  const {position:p,uv}=paint.attributes;
  for(let i=0;i<p.count;i++){
    const v=p.getY(i)+p.getX(i)*dy/dx;
    p.setY(i,v);uv.setXY(i,(p.getX(i)+x)/2.1,(v+y+.435)/2.1);
  }
  paint.userData.hearthLight=[.74,.74,1,1,.92,.92,.48,.48];
  fput("plaster",paint,f,x,y+.435,.005,color);
  const rail=new THREE.CylinderGeometry(.017,.017,d,9);
  rail.rotateZ(rake-Math.PI*.5);
  fput("metal",rail,f,x,y+.884,.042,"#ae814d");
  const supports=Math.ceil(d/1.12);
  for(let i=0;i<=supports;i++){
    const t=(.114+(d-.228)*i/supports)/d;
    const u=u0+t*dx,v=y0+t*dy+.884;
    fbox("metal",f,u,v-.072,.011,.051,.094,.022,"#66513b");
    fbox("metal",f,u,v-.069,.031,.023,.022,.039,"#a27947");
    fbox("metal",f,u,v-.038,.042,.022,.073,.021,"#a27947");
  }
}

function vellaraRoomStairs(room,storey,color){
  const {floor,level,sides}=storey,top=room.levels[level+1];
  if(!room.stairZone || !room.parts || top===undefined)return;
  function project(p,f){
    const dx=(p.x0+p.x1)*.5-f.cx,dz=(p.z0+p.z1)*.5-f.cz;
    const w=(p.x1-p.x0)*.5,d=(p.z1-p.z0)*.5;
    return {u:dx*f.tx+dz*f.tz,half:f.nx?d:w,v:dx*f.nx+dz*f.nz-(f.nx?w:d),h:p.h};
  }
  const wall=sides.find(s=>s.f.id===room.edge)?.f;
  if(!wall)return;
  const steps=room.parts.filter(p=>p.role==="step"&&p.h>floor&&p.h<top)
    .map(p=>project(p,wall)).sort((a,b)=>a.h-b.h);
  for(const inner of [false,true]){
    const flight=steps.filter(s=>(s.v>.001)===inner);
    if(flight.length<2)continue;
    const first=flight[0],last=flight.at(-1),dir=Math.sign(last.u-first.u);
    const rise=flight[1].h-first.h;
    const [cx,cz]=fpoint(wall,0,first.v);
    const host=inner?{...wall,cx,cz}:wall;
    vellaraRoomRail(host,first.u-dir*first.half,first.h-rise,
      last.u+dir*last.half,last.h+rise,color);
  }
  for(const p of room.parts){
    if(p.role!=="landing"||p.h<=floor||p.h>=top)continue;
    for(const {f} of sides){
      const {u,half,v}=project(p,f);
      if(Math.abs(v)<.001)vellaraRoomRail(f,u-half,p.h,u+half,p.h,color);
    }
  }
}

function vellaraRoomFinish(room,S){
  if(MAPID!==0)return;
  oasisWaterSkin("vellaraRoomPrint",1024,1024,vellaraRoomPrints,.68,.045);
  const district=VELLARA_PRINTS.findIndex(([key])=>room.name.includes(key));
  const trade=district<0?4:district;
  const paint=VELLARA_PRINTS[trade][5];
  const trim=mixHex(S.trim,"#d8c19f",.45);
  const layout=vellaraRoomLayout(room);
  for(const storey of layout){
    const {top,sides,lamps,level}=storey;
    const color=mixHex(paint,S.wall,level ? .37 : .12);
    for(const side of sides){
      vellaraWainscot(room,side,storey,color,trim);
      for(const d of side.bays){
        if(d.door)vellaraRoomDoor(side.f,d,top,trim);
        else vellaraRoomWindow(side.f,d,trim);
      }
    }
    vellaraRoomStairs(room,storey,color);
    for(const lamp of lamps)vellaraOpalLamp(lamp);
    vellaraRoomGallery(storey,trade);
  }
  return layout;
}
