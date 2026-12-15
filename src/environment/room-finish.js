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
      function runs(low,high,margin=0,avoidStairs=false,finishReturn=false){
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
        // The ground approach has a flat apron before the first riser.
        // Let the low trim turn the corner onto that end wall, keeping
        // the reserved stair volume for art, lighting and upper landings.
        const foot=finishReturn&&level===0&&room.routes?.[0]?.[0];
        const clear=foot&&f.id[1]!==room.edge?.[1]&&
          (foot.x-f.cx)*f.nx+(foot.z-f.cz)*f.nz<2&&
          !room.parts.some(p=>p.role==="step"&&
            Math.abs((.5*(p.x0+p.x1)-f.cx)*f.nx+(.5*(p.z0+p.z1)-f.cz)*f.nz)<
              .05+.5*(f.nx?p.x1-p.x0:p.z1-p.z0));
        if(stairEdge&&!clear&&stairEdge.depth<(avoidStairs ? .45 : .001)){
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
    const bedroom=level===1&&room.parts?.some(p=>p.role==="bed");
    const first=runs[0];
    if(first){
      const y=Math.min(floor+2.39,top-.33);
      const opposite=runs.find(r=>r.w>1 && r.f.nx*first.f.nx+r.f.nz*first.f.nz<0);
      for(const r of [first,opposite]){
        if(!r || (r===opposite && Math.min(b.x1-b.x0,b.z1-b.z0)<4.1))continue;
        const [x,z]=fpoint(r.f,r.u,.051);
        const rosette=level===0&&(room.id===12||room.id===13)&&r.f.id.endsWith("z")&&
          room.doors.some(d=>d.face===r.f.id);
        const lamp={x,y,z,level,run:r,rosette};
        if(bedroom)lamp.glass=1+(room.id%2);
        lamps.push(lamp);
      }
    }
    // The delivery exit faces a stack of cases. Pick out the side label
    // over the walkable apron, clear of the low joist above the opening.
    if(level===0&&(room.id===8||room.id===9)){
      for(const {f,bays} of sides)if(f.id.endsWith("z")){
        const exit=bays.find(d=>d.door&&d.labelU!==undefined);
        if(!exit)continue;
        const u=exit.labelU,[x,z]=fpoint(f,u,.051);
        lamps.push({x,y:top-.33,z,level,run:{f,u},rosette:true});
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
  // The panels and the curled slips share a 1024-unit drawing grid. Draw
  // at the atlas resolution so the serif letters and rules survive close views.
  g.save();
  g.scale(w/1024,h/1024);
  g.textAlign="center";
  fill(ink,0,0,1024,1024);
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
      // Recessed pins sit inside the enamel return, clear of the painted arrows.
      for(const x of [13,243])for(const y of [13,51]){
        const angle=(i*13+x*.35+y)*.84;
        oval("#3a2018",x,y+.7,2.9,2.9);
        oval("#c5985a",x,y,2.35,2.35);
        oval("#f3d79a",x-.45,y-1.2,1.5,.49,-.28);
        oval("#503625",x,y,2,.38,angle);
      }
      words("SCALA",paper,right?115:141,41,25,105);
      words(["T","1","2","3"][(i-16)>>1],gold,right?39:217,44,34,30);
      g.translate(right?207:49,32);g.scale(right?1:-1,1);
      fill(paper,-22,-2,43,4);shape(paper,[[22,0],[7,-10],[7,10]]);
    }else if(i===14||i===15){
      // Two spare atlas strips hold eight torn delivery slips. The ink
      // and faded stamps use the very same stock as the street lithographs.
      for(let j=0;j<4;j++){
        const left=j*64,dye=(i+j)%2?"#365460":"#97372d";
        fill(j===1?"#c7d3b0":i===14?paper:"#ddba90",left,0,64,64);
        fill(dye,left+5,6,54,1);
        words(["VELLARA","AGRUMI","MERCATO","CONSEGNA"][j],dye,left+32,15,8,47);
        fill(dye,left+5,18,54,1);
        for(let row=0;row<5;row++){
          fill("#86674999",left+6,25+row*6,50,.55);
          const len=5+seed()*24;
          for(let k=0;k<len;k++)fill("#403127bf",left+8+k,21+row*6+seed()*2,.81,1.1+seed());
          fill(dye,left+48,22+row*6,seed()*8,1);
        }
        g.strokeStyle=dye;g.lineWidth=1.2;
        g.beginPath();g.arc(left+39,47,9,0,tau);g.stroke();
        words("V",dye,left+39,51,9,11);
      }
    }else if(VELLARA_EXITS[i]){
      words(VELLARA_EXITS[i][1],paper,128,41,25,212);
      for(const x of [16,240])oval(gold,x,32,3,3);
    }
    g.restore();
  }
  // Keep broad scuffs at their physical scale. Varnish specks are finer
  // and drawn in native texels, with their own seed independent of layout.
  for(let i=0;i<31000;i++)fill(i%2?"#654b3036":"#e8d49f40",1024*seed(),1024*seed(),.2+seed()*2.3,seed()*2.6);
  g.restore();
  const grain=rng32(3802);
  for(let i=0;i<w*h/48;i++)
    fill(i%2?"#38261638":"#f6e4c333",Math.floor(w*grain()),Math.floor(h*grain()),1,1);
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

// The bronze petals are through-holes. At an angle, the reveal hides
// more of the opal behind them. All pieces fall with the same wall.
function vellaraRosette({run:{f,u},x,y,z}){
  FerroOwners.withId(FerroOwners.at(x,y,z),()=>{
    const metal="metal",gold="#ca9154",bronze="#664a35";
    function disc(r,d,out,color,n=36){
      fput(metal,new THREE.CylinderGeometry(r,r,d,n),f,u,y,out,color,{rx:Math.PI/2});
    }
    disc(.135,.019,.009,bronze);
    disc(.127,.014,.025,"#916341");
    const glass=new THREE.CircleGeometry(.108,36,0,Math.PI*2);
    const p=glass.attributes.position;
    glass.userData.hearthLight=Float32Array.from({length:p.count},(_,i)=>i?.68:1.57);
    fput("lamp",glass,f,u,y,.033,"#ffd893");
    const key="vellaraBronzeCover";
    if(!propSources.has(key)){
      const g=readPropGeometry("@@SALVO_ASSET:assets/props/vellara/rosette.bin@@");
      // Packed meshes use floor pivots. Re-centre on the lamp spindle.
      g.translate(0,-.116,0);
      const n=g.attributes.normal;
      g.userData.hearthLight=Float32Array.from({length:n.count},(_,i)=>.65+.54*n.getZ(i));
      propSources.set(key,g);
    }
    fput(metal,propSources.get(key),f,u,y,.038,"#946434");
    fput(metal,new THREE.TorusGeometry(.118,.007,8,40),f,u,y,.036,gold);
    disc(.015,.011,.046,gold,8);
    for(let i=0;i<3;i++){
      const phi=Math.PI*2*i/3;
      fput(metal,new THREE.SphereGeometry(.0045,8,5),
        f,u+.106*Math.sin(phi),y+.106*Math.cos(phi),.042,bronze);
    }
  });
}

// Bedroom sconces use the same wall feed, luminous centre and passage
// clearance as the landing light. The old conduit enters at y - .166.
function vellaraBedroomSconce(lamp){
  const {run:{f,u},y,glass}=lamp,pi=Math.PI,fluted=glass===1;
  const bronze=fluted?"#a37843":"#55483f",lip=fluted?"#dfb86b":"#ad8955";
  const add=(mesh,x,h,d,c)=>fput("metal",mesh,f,u+x,y+h,d,c);
  const boss=new THREE.SphereGeometry(1,10,6);
  const bead=(x,h,d,r,c)=>add(boss.clone().scale(r,r,r),x,h,d,c);
  // Half-lathe, cut parallel to the wall. Compress the depth to stay
  // clear of the curtains and the stair rail at each landing.
  function shell(steps,depth,tint,lit=false){
    const g=new THREE.LatheGeometry(steps.map(([r,h])=>new THREE.Vector2(r,h)),32,-pi/2,pi);
    const p=g.attributes.position;
    if(lit){
      const light=g.userData.hearthLight=new Float32Array(p.count);
      for(let i=0;i<p.count;i++){
        const a=Math.atan2(p.getX(i),p.getZ(i)),h=p.getY(i);
        const rib=fluted?Math.cos(20*a):Math.cos(188*h);
        const scale=1+rib*(fluted?.027:.009);
        p.setXYZ(i,p.getX(i)*scale,h,p.getZ(i)*scale);
        light[i]=(.23+.88*Math.cos(a)**2)*(.77+.48*Math.exp(-105*h*h))*(1+.15*rib);
      }
      g.computeVertexNormals();
    }
    g.scale(1,1,depth);
    fput(lit?"lamp":"metal",g,f,u,y,.012,tint);
  }
  // Stepped plate with a finishing screw on each tongue.
  for(const s of [-1,1]){
    fbox("metal",f,u,y+s*.134,.008,.045,.076,.016,bronze);
    fbox("metal",f,u,y+s*.132,.016,.055,.024,.009,lip);
    bead(0,s*.153,.017,.005,lip);
  }
  const backing=new THREE.CylinderGeometry(1,1,.012,40).rotateX(pi/2);
  add(backing.scale(.072,.145,1),0,0,.006,bronze);
  if(fluted){
    shell([[.024,-.109],[.034,-.093],[.041,-.089],[.041,-.077],
      [.049,-.073],[.058,.064],[.059,.072],[.056,.078],[.049,.081],[.048,.103]],
      .72,"#ffe2ab",true);
    for(const [h,r] of [[-.117,.031],[-.09,.044],[.083,.055],[.112,.05]])
      shell([[.001,h-.008],[r-.005,h-.008],[r,h-.003],[r,h+.003],[r-.004,h+.008],[.001,h+.008]],.78,lip);
  }else{
    const glass=Array.from({length:43},(_,i)=>{
      const a=(i/42-.5)*pi;
      return [.021+.042*Math.cos(a),.113*Math.sin(a)];
    });
    shell(glass,.68,"#fff0cc",true);
    // A pair of slim guards follows the curve of the pressed oval.
    for(const s of [-1,1]){
      const points=glass.map(([r,h])=>new THREE.Vector3(s*r*.61,h,r*.565));
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,.0027,6),0,0,.013,lip);
      shell([[.013,s*.128],[.026,s*.117],[.028,s*.11]].sort((a,b)=>a[1]-b[1]),1,bronze);
    }
  }
}

function vellaraOpalLamp(lamp){
  if(lamp.glass)return vellaraBedroomSconce(lamp);
  if(lamp.rosette)return vellaraRosette(lamp);
  const {run:{f,u},y}=lamp;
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

// The shelf planner already excludes 167 mm either side of each lamp.
// Stay within that strip and require a single panel behind the full drop.
function vellaraSwitch(room,storey,lamp){
  const {run:{f,u,a,z},y}=lamp,{floor,dressing}=storey;
  if(lamp.rosette||!room.edge||room.levels.length>2||u-a<.17||z-u<.17)return;
  if(dressing.some(p=>p.f===f&&Math.abs(p.u-u)<p.w/2+.105))return;
  const center=floor+1.29,base=center+.044,cap=y-.166;
  if(cap-base<.28)return;
  const side=storey.sides.find(s=>s.f===f);
  if(vellaraWearSites(room,side,storey).some(p=>Math.abs(p.u-u)<p.w/2+.06&&
      p.y+p.h/2>center-.06&&p.y-p.h/2<cap))return;
  const [x,v]=fpoint(f,u,-.02);
  const wall=room.parts.find(p=>p.role==="wall"&&p.face===f.id&&
    x>=p.x0+.09*Math.abs(f.tx)&&x<=p.x1-.09*Math.abs(f.tx)&&
    v>=p.z0+.09*Math.abs(f.tz)&&v<=p.z1-.09*Math.abs(f.tz)&&
    p.y0<=center-.06&&p.h>=y+.172);
  if(!wall||room.parts.some(p=>p.role==="cabinet"&&p.y0<cap&&p.h>floor&&
    x>=p.x0-.29&&x<=p.x1+.29&&v>=p.z0-.29&&v<=p.z1+.29))return;
  FerroOwners.withId(wall.i+1,()=>{
    const brass="#ad834a",patina="#725335",ivory="#ebd8b3",bakelite="#412e25";
    const disc=(du,h,out,r,d,col,n=12,mat="metal")=>
      fput(mat,new THREE.CylinderGeometry(r,r,d,n),f,u+du,h,out,col,{rx:Math.PI/2});
    const pipe=(h,length,r,c)=>fput("metal",new THREE.CylinderGeometry(r,r,length,10),
      f,u,h,.014,c);
    pipe((cap+base)/2,cap-base,.0085,brass);
    for(const end of [cap-.012,base+.012])pipe(end,.024,.012,patina);
    for(const t of [.21,.79]){
      const h=base+t*(cap-base);
      fbox("metal",f,u,h,.003,.055,.014,.006,patina);
      pipe(h,.015,.011,brass);
      for(const s of [-1,1])disc(s*.021,h,.007,.003,.003,"#69482c",6);
    }
    // Glazed round backplate, stepped phenolic insert and tilted lever.
    disc(0,center,.004,.052,.008,patina,24);
    disc(0,center,.015,.049,.017,ivory,24,"plain");
    fput("plain",new THREE.TorusGeometry(.043,.004,6,24),f,u,center,.023,"#dac499");
    disc(0,center,.027,.029,.012,bakelite,18,"plain");
    disc(0,center,.034,.018,.004,brass);
    for(const s of [-1,1])disc(.036*s,center,.024,.003,.003,patina,6);
    fput("metal",new THREE.CylinderGeometry(.004,.005,.02,8),f,u,center+.004,.044,
      brass,{rx:1.13});
    fput("plain",new THREE.SphereGeometry(.007,10,6),f,u,center+.008,.052,bakelite);
  });
  return wall;
}

function vellaraRoomWindow(f,d,trim,floor){
  const {u,width,bottom,top}=d,h=top-bottom;
  const space=f.W*.5-Math.abs(u)-width*.5;
  const jamb=Math.min(.075,space-.006);
  if(jamb<.015)return;
  for(const s of [-1,1]){
    fbox("valeTimber",f,u+s*(width+jamb)*.5,bottom+h*.5,.018,jamb,h,.036,trim,{tu:.74,tv:1.95});
  }
  fbox("wood",f,u,top+.037,.019,width+2*jamb,.074,.038,"#dec9b0",{tu:1.35});
  fbox("vellaraStone",f,u,bottom-.037,.029,width+2*jamb,.074,.058,trim,{tu:1.33});
  vellaraCurtains(f,d,floor);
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

// Worn stencilled distemper on lime. The pigment follows the surface, so
// the same pattern crosses the panel joints and continues up stair returns.
function vellaraDistemper(){
  const key="vellaraDistemper";
  if(!MAT[key]){
    const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/distemper.webp@@");
    map.wrapS=map.wrapT=THREE.MirroredRepeatWrapping;
    const m=MAT[key]=std({map,roughness:.88},{roomLight:true});
    const compile=m.onBeforeCompile,cache=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>cache.call(m)+"|stencil";
    m.onBeforeCompile=function(sh,renderer){
      compile.call(this,sh,renderer);
      // Fade dry pigment to a lighter, chalkier finish at chipped edges.
      sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>",`
        vec3 chalk=texture2D(map,vMapUv).rgb;
        float wear=clamp((chalk.g-.683)*1.82,-.44,.43);
        diffuseColor.rgb*=vec3(1.04,1.02,.99)*(1.+wear);
      `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.34*wear,.53,1.);
      `);
    };
    SHARED_MATS.add(m);
  }
  if(!BK[key])BK[key]=new Batch();
  return key;
}

// An ogee below the dado, a fine bead over the stone and a rubbed upper
// edge catch the grazing light. Clip the whole profile to its owning wall.
function vellaraMoulding(f,a,z,y,profile,tint){
  const width=z-a,mid=(a+z)/2;
  const g=new THREE.PlaneGeometry(width,1,1,profile.length-1);
  const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=[];
  for(let i=0;i<p.count;i++){
    const [h,d,k]=profile[i>>1];
    p.setXYZ(i,p.getX(i),h,d);
    uv.setXY(i,(p.getX(i)+mid)/1.38,(h+.067)/.36);
    shade[i]=k;
  }
  g.computeVertexNormals();
  fput("valeTimber",g,f,mid,y,0,tint);
}

// Lower limewash, scuffed stone plinth and timber chair rail. A continuous
// UV phase across breaks makes this read as one painted wall. Soft occlusion
// below the ledge and along the skirting is local to this floor.
function vellaraWainscot(room,{f,runs},{floor,top,rail},color,trim){
  const plinth=.143;
  function lower(a,z){
    const x=(a+z)*.5,w=z-a;
    const paint=new THREE.PlaneGeometry(w,rail-plinth,Math.max(1,Math.ceil(w/.224)),7);
    const {uv}=paint.attributes,light=paint.userData.hearthLight=[];
    for(let i=0;i<uv.count;i++){
      const u=a+w*uv.getX(i),v=uv.getY(i);
      const corner=Math.max(0,f.W/2-Math.abs(u));
      const cove=1-.42*Math.exp(-6*corner);
      const patina=.965+.052*Math.cos(u*4.1+f.cx)+.045*Math.sin(u*14.7-f.cz);
      light[i]=cove*(1-.44*Math.exp(-8*v)-.46*Math.exp(-15*(1-v)))*patina;
      uv.setXY(i,(u+f.cx*.23)/.91,(floor+plinth+(rail-plinth)*v)/.91);
    }
    fput(vellaraDistemper(),paint,f,x,floor+.5*(plinth+rail),.005,color);
    fbox("vellaraStone",f,x,floor+plinth*.5,.012,w,plinth,.024,"#937c62",{tu:1.55});
    fbox("wood",f,x,floor+rail,.012,w,.066,.024,trim,{tu:1.77});
    vellaraMoulding(f,a,z,floor+rail,[[.012,.024,.8],[.009,.032,1.19],
      [.004,.035,1.22],[-.003,.034,.93],[-.01,.026,.61],[-.028,.025,.94],
      [-.031,.027,.82],[-.036,.024,.67],[-.046,.012,.46],[-.05,.005,.38]],trim);
    vellaraMoulding(f,a,z,floor+plinth,[[.012,.005,.62],[.01,.018,1],
      [.006,.026,1.17],[-.001,.028,.84],[-.01,.026,.62],[-.013,.023,.46]],"#a68560");
    fbox("metal",f,x,floor+rail+.022,.025,w,.013,.012,"#b58b55");
  }
  function upper(a,z){
    const x=(a+z)*.5;
    fbox("plaster",f,x,top-.055,.015,z-a,.109,.03,trim,{tu:1.6});
    fbox("wood",f,x,top-.114,.021,z-a,.024,.041,"#dbc8af",{tu:1.33});
  }
  for(const [a,z] of runs(floor,floor+rail+.034,.119,false,true))
    vellaraWallStrip(room,f,floor+rail*.5,a,z,lower);
  for(const [a,z] of runs(top-.126,top,.16))
    vellaraWallStrip(room,f,top-.063,a,z,upper);
}

function vellaraRoomGallery(storey,trade,room){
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
    storey.dressing.push({f,u,w:.91,kind:"stair-guide"});
    vellaraRoomPanel(f,u,floor+1.51,.031,.884,.221,16+Math.min(3,level)*2+Number(right));
  }
  const middle=floor+1.526;
  const frameHeight=r=>{
    const lamp=lamps.find(l=>l.run===r);
    const head=lamp?lamp.y-.252:storey.top-.16;
    return Math.min(level||r.w<1.37 ? .913 : 1.026,2*(head-middle));
  };
  const bed=level&&room?.parts.find(p=>p.role==="bed"&&p.y0===floor);
  if(bed){
    // Prefer a family portrait over the headboard. Fit the frame on one
    // piece of plaster, with room for its light and the stair sign.
    const x=(bed.x0+bed.x1)*.5,z=(bed.z0+bed.z1)*.5;
    const candidates=[];
    for(const run of runs){
      const {f}=run;
      if(run===guide?.run||run.w<.86||frameHeight(run)<.56)continue;
      const center=(x-f.cx)*f.tx+(z-f.cz)*f.tz;
      const pad=Math.min(.56,run.w*.5);
      const aim=f.id===bed.face?center:run.u;
      for(const offset of [0,.26,-.26,.55,-.55]){
        const u=Math.max(run.a+pad,Math.min(run.z-pad,aim+offset));
        if(lamps.some(l=>l.run.f===f&&Math.abs(l.run.u-u)<pad+.12&&l.y<middle+.61))continue;
        const distance=Math.abs(u-aim)+(f.id===bed.face?0:1.2);
        candidates.push({run:{...run,u,w:2*pad},height:frameHeight(run),distance});
      }
    }
    for(const c of candidates.sort((a,b)=>a.distance-b.distance))
      if(vellaraAlbum(room,storey,c.run,middle,c.height))break;
    return;
  }
  const wall=runs.find(r=>r!==guide?.run && r.w>1.15 && frameHeight(r)>.63);
  if(!wall)return;
  const {f,u}=wall;
  // Tower galleries have a narrow strip of finished floor at the end
  // of the runner. Keep the fittings on one panel and out of the well.
  if(level&&room?.levels.length===3&&trade===7&&vellaraTowerBay(room,storey,wall))return;
  const height=frameHeight(wall);
  if(level&&room&&vellaraAlbum(room,storey,wall,middle,height))return;
  const width=height*.8;
  // A gilt slip separates the paper from its dark hardwood frame.
  fbox("wood",f,u,middle,.017,width+.122,height+.122,.034,"#865c3f",{tu:1.17});
  fbox("metal",f,u,middle,.035,width+.079,height+.079,.008,"#be9046");
  fbox("plain",f,u,middle,.039,width+.053,height+.053,.006,"#e9d7b1");
  storey.dressing.push({f,u,w:width+.122});
  vellaraRoomPanel(f,u,middle,.045,width,height,level?(trade+level*3)%8:trade,true);
}

// Build in the plane of the wall. Shearing the profile instead of rotating
// whole stringers leaves vertical ends at every removable tread joint.
function vellaraRakingBoard(f,u,out,width,depth,lo,hi,height,mat,color,clip=-Infinity){
  const geo=new THREE.BoxGeometry(width,height,depth);
  const {position:p,uv}=geo.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),fall=lo+(hi-lo)*(x/width+.5);
    const y=Math.max(clip,fall+p.getY(i)-height*.5);
    uv.setXY(i,(u+x)/1.41,(y-fall+p.getZ(i))/.79);
    p.setY(i,y);
  }
  geo.computeVertexNormals();
  fput(mat,geo,f,u,0,out,color);
}

// A worn travertine tread over the existing steps. The roundover and the
// shallow hollow through the traffic lane are modelled in the same strip.
// Both end caps remain closed when the neighbouring step breaks away.
function vellaraTread(p,wall,dir,depth,width){
  const f=face("nose",(p.x0+p.x1)*.5,(p.z0+p.z1)*.5,
    -wall.tx*dir,-wall.tz*dir,width);
  const seed=hash3(f.cx,p.h,f.cz,93),a=depth*.5;
  const pos=[],uv=[],idx=[],gain=[];
  const profile=[
    [-a,.005,.45],[-a+.041,.006,.78],[a-.031,.007,1],
    [a+.009,.007,1.09],[a+.021,-.003,1.24],[a+.023,-.044,.9],
    [a+.015,-.055,.59],[a-.014,-.056,.38],[-a,-.056,.38]
  ];
  const n=profile.length,splits=4;
  for(let j=0;j<=splits;j++){
    const x=j/splits-.5,worn=.5+.5*Math.cos(x*Math.PI*2);
    const nick=.004*hash3(x,seed,p.h,318);
    for(let i=0;i<n;i++){
      const [d,h,bounce]=profile[i],at=pos.length/3;
      const chip=i>=3&&i<=6?nick:0;
      pos.push(x*width,h-.0017*worn-chip*.15,d-chip);
      uv.push(seed+x*width*.54,(d-h)*.56+p.h*.71);
      gain.push(bounce*(.66+.36*Math.min(1,(.5-Math.abs(x))*10))*(.94+.12*seed));
      if(j){
        const b=i+1===n?at+1-n:at+1;
        idx.push(at-n,b-n,at,at,b-n,b);
      }
    }
  }
  for(const side of [0,1]){
    const k=side*splits*n,mid=pos.length/3;
    pos.push((side-.5)*width,-.024,0);
    uv.push(seed+(side-.5)*width*.54,p.h*.71);gain.push(.67);
    for(let i=0;i<n;i++){
      const a=k+i,b=k+(i+1)%n;
      idx.push(mid,side?a:b,side?b:a);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();geo.userData.hearthLight=gain;
  fput("vellaraStone",geo,f,0,p.h,0,"#e5d5ba");
}

// Lime-mortar jamb under the closed flight. The diagonal cornice and the
// thin contact line at the plinth are split at the actual step boundaries.
function vellaraStepCheek(f,s,rise,dir,floor,guide=false){
  const {u,half,h}=s,w=2*half,lo=dir>0?h-rise:h,hi=dir>0?h:h-rise;
  const height=h-floor-.023;
  // The two Well Street lamps fall across several adjacent risers.
  // Sample the masonry on both sides of the seams at the same scale.
  const geo=new THREE.PlaneGeometry(w,height,guide?Math.ceil(w/.044):1,
    Math.max(2,Math.ceil(height/(guide?.038:.17))));
  const {position:p,uv}=geo.attributes,gain=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)+height/2;
    const under=lo+(hi-lo)*(x/w+.5)-floor-y;
    const shade=1-.38*Math.exp(-Math.max(0,under-.145)*11)-.55*Math.exp(-y*6.2);
    gain.push(shade*(.96+.08*hash3(u+x,y,f.cx,471)));
    uv.setXY(i,(u+x)/2.38+f.cz*.17,y/2.38+.21);
  }
  geo.userData.hearthLight=gain;
  fput("valeStone",geo,f,u,floor+height*.5,.003,"#d1b48e");
  vellaraRakingBoard(f,u,.011,w,.022,lo-.028,hi-.028,.139,"vellaraStone","#cca87d",floor+.019);
  vellaraRakingBoard(f,u,.019,w,.021,lo-.035,hi-.035,.027,"vellaraStone","#e4c8a0",floor+.019);
  fbox("vellaraStone",f,u,floor+.091,.017,w-.001,.146,.034,"#b49c7b",{tu:1.29});
  fbox("wood",f,u,floor+.168,.014,w,.017,.028,"#685039",{tu:1.24});
}

// Each return stair has shallow open risers. Pair the two wall seats with
// an oak carriage and an iron strap at the outer edge, keeping the open
// gap at the back of each riser and the full under-stair route.
function vellaraStepCarriage(host,s,rise,dir,base){
  const {u,half,h,width}=s;
  const lo=dir>0?h-rise:h,hi=dir>0?h:h-rise;
  for(const out of [.063,width-.063]){
    vellaraRakingBoard(host,u,out,2*half,.091,lo,hi,.16,"wood","#8d6038",base+.002);
    vellaraRakingBoard(host,u,out,2*half,.102,lo-.117,hi-.117,.03,"metal","#53463a",base+.002);
    fbox("valeTimber",host,u,h-.119,out,half,.078,.086,"#957456",{tu:.694});
  }
}

// Finish wall returns, the landing turn and the two straight handrail ends
// in the same wall coordinates. A returned end never projects into a door.
function vellaraRoomRail(f,u0,y0,u1,y1,color){
  const dx=u1-u0,dy=y1-y0,d=Math.hypot(dx,dy);
  const x=(u0+u1)/2,y=(y0+y1)/2,rake=Math.atan(dy/dx);
  const paint=new THREE.PlaneGeometry(Math.abs(dx),.87,1,4);
  const {position:p,uv}=paint.attributes;
  for(let i=0;i<p.count;i++){
    const v=p.getY(i)+p.getX(i)*dy/dx;
    p.setY(i,v);uv.setXY(i,(p.getX(i)+x+f.cx*.23)/.91,(v+y+.435)/.91);
  }
  paint.userData.hearthLight=[.63,.63,.97,.97,1,1,.91,.91,.46,.46];
  fput(vellaraDistemper(),paint,f,x,y+.435,.005,color);
  const lower=dx>0?y0:y1,upper=dx>0?y1:y0;
  vellaraRakingBoard(f,x,.016,Math.abs(dx),.032,lower+.21,upper+.21,.21,"vellaraStone","#bc9e7d");
  vellaraRakingBoard(f,x,.022,Math.abs(dx),.036,lower+.212,upper+.212,.027,"vellaraStone","#dfc7a5");
  const grip="#785137",cast="#493a2e",brass="#ad8656";
  const rail=new THREE.CylinderGeometry(.032,.032,d,10).rotateZ(rake-Math.PI*.5);
  fput("wood",rail,f,x,y+.883,.066,grip);
  const pin=(u,v,out,r,length,c)=>fput("metal",
    new THREE.CylinderGeometry(r,r,length,7,1,r<.04).rotateX(Math.PI/2),f,u,v,out,c);
  const supports=Math.ceil(d/1.12),tangent=Math.sign(dx);
  for(let i=0;i<=supports;i++){
    const t=(.114+(d-.228)*i/supports)/d;
    const u=u0+t*dx,v=y0+t*dy+.883;
    pin(u,v-.112,.018,.059,.033,cast);
    pin(u,v-.112,.048,.015,.069,brass);
    fbox("metal",f,u,v-.061,.067,.023,.114,.022,cast);
    const collar=new THREE.CylinderGeometry(.037,.037,.043,9,1,true).rotateZ(rake-Math.PI*.5);
    fput("metal",collar,f,u,v,.066,brass);
  }
  for(const [u,v,side] of [[u0,y0,tangent],[u1,y1,-tangent]]){
    const end=u+.025*side,h=v+.883+.025*side*dy/dx;
    pin(end,h,.039,.023,.075,cast);
    fput("metal",new THREE.SphereGeometry(.034,6,4),f,end,h,.066,brass);
  }
}

// Only the clear strip above the horizontal handrail, on the blind stair
// wall, is reserved for working fittings. Keep secondary storage away from
// the cabinet, shop lights and the signs on the approach to the flight.
function vellaraStairWorkshop(room,f,foot,dir,base){
  const clear=f.W*.5-Math.abs(foot);
  if(clear<.958||base!==room.levels[0])return;
  const bakery=room.name.includes("Bakers"),wine=room.name.includes("Wine");
  const market=room.name.includes("Market"),well=room.name.includes("Well");
  if(!bakery&&!wine&&!market&&!well)return;
  const bins=market&&(room.id===8||room.id===9)&&clear>=2.2;
  const u=foot-dir*clear*.5,y=base+(bins?2.246:1.934);
  const oak="#90552f",dark="#523728",iron="#45413a",brass="#c1985e";
  const block=(m,x,h,z,w,a,d,c,rz=0)=>fbox(m,f,u+x,y+h,z,w,a,d,c,{rz,tu:.75,tv:1.2});
  const disk=(x,h,z,r,len,c,mat="metal")=>fput(mat,new THREE.CylinderGeometry(r,r,len,9)
      .rotateX(Math.PI/2),f,u+x,y+h,z,c);
  function peg(x){
    disk(x,0,.029,.033,.012,iron);
    disk(x,0,.053,.011,.046,brass);
    disk(x,0,.079,.018,.012,brass);
  }
  function keys(x,turned){
    fput("metal",new THREE.TorusGeometry(.04,.006,5,11),f,u+x,y-.038,.052,brass);
    const a=turned?.2:-.15;
    for(const side of [-1,1]){
      const h=side>0?.126:.092,z=side>0?.073:.058;
      const px=x+side*.024,c=side>0?iron:brass,tilt=a*side;
      fput("metal",new THREE.TorusGeometry(.022,.006,4,9),f,u+px,y-.089,z,c);
      block("metal",px+tilt*h*.5,-.106-h*.5,z,.012,h,.012,c,tilt);
      block("metal",px+tilt*h+.011,-.097-h,z,.03,.024,.013,c,tilt);
    }
  }
  if(market){
    if(bins)vellaraFruitRack(room,f,u,base);
    // A shallow tray, ruled receipts, pins and a carpenter's pencil.
    const w=Math.min(clear-.26,1.17);
    block("wood",0,-.332,.012,w,.728,.024,dark);
    block("plaster",0,-.332,.026,w-.079,.655,.01,"#ac835c");
    for(const sign of [-1,1]){
      block("valeTimber",sign*(w/2-.019),-.332,.022,.038,.728,.041,oak);
      block("wood",0,-.332+sign*.344,.022,w-.06,.04,.041,oak);
    }
    block("wood",0,-.676,.05,w+.018,.026,.082,oak);
    block("valeTimber",.104,-.65,.07,.28,.018,.016,"#b4472e",-.028);
    for(let i=0;i<6;i++){
      const rnd=hash3(i,u,room.id,19);
      const x=(i%3-1)*w*.304+.033*(rnd-.5),h=-.163-.278*Math.floor(i/3);
      const note=new THREE.PlaneGeometry(.148+.05*rnd,.243,3,4);
      const {position:p,uv}=note.attributes,gain=[];
      const tile=(i+room.id)%8;
      for(let j=0;j<p.count;j++){
        const a=uv.getX(j),b=uv.getY(j);
        const curl=(1-b)**2;
        p.setZ(j,curl*(.013+.021*a*a));
        p.setY(j,p.getY(j)+.009*curl*hash3(a,i,u,28));
        gain.push(.73+.18*b+.1*Math.sin(a*5+i));
        uv.setXY(j,(512+tile*64+2+60*a)/1024,1-(832+2+60*(1-b))/1024);
      }
      note.computeVertexNormals();note.userData.hearthLight=gain;
      fput("vellaraRoomPrint",note,f,u+x,y+h,.033+.002*i,"#fff5dd",{rz:(rnd-.5)*.25});
      disk(x,h+.099,.046,.014,.023,i%2?"#4a8392":"#b93f24");
    }
    return;
  }

  if(well)return vellaraWash(f,u,base);
  if(bakery&&vellaraSieves(room,f,foot,dir,base))return;
  const length=Math.min(clear-.24,1.31);
  block("valeTimber",0,0,.014,length,.124,.028,oak);
  block("wood",0,.067,.023,length+.02,.022,.046,dark);
  // Cloth slack accumulates at the hem. An open neck loop bends over
  // one wall peg. The rough plait is wider where it falls round the hips.
  const side=room.id%2===0?-1:1;
  const cx=side*length*.207;
  const strapMat=wine?"#b2765c":"#e3d1b2";
  peg(cx);
  for(const s of [-1,1]){
    block("valeTimber",cx+s*.043,-.097,.051,.021,.217,.01,strapMat,s*.4);
  }
  const cloth=new THREE.PlaneGeometry(.435,.748,18,15);
  const {position:p,uv}=cloth.attributes,light=[];
  for(let i=0;i<p.count;i++){
    const a=uv.getX(i),b=uv.getY(i),fold=Math.cos(a*20+.96*b+.26*Math.sin(b*5));
    const body=.56+.44*Math.min(1,Math.max(0,(.96-b)*3.2));
    const width=body*(.93+.12*Math.sin(b*9)-.025*fold);
    p.setXYZ(i,p.getX(i)*width+.018*Math.sin(6*b),p.getY(i)+.012*fold-.024*(1-b)*a,
      fold*(.013+.009*(1-b))+.008*Math.cos(5*b+32*a));
    const c=.85+.22*fold-.18*(1-b);
    const stripe=i%19===2||i%19===16||b<.08;
    light.push(c*(stripe?.31:1),c*(stripe?.4:1),c*(stripe?.5:1));
  }
  cloth.computeVertexNormals();cloth.userData.roomRadiance=light;
  fput("plaster",cloth,f,u+cx,y-.536,.049,wine?"#bb9373":"#e3ddc2");
  peg(-cx);keys(-cx,!wine);
  if(length>1){
    peg(0);
    // Flour paddle or wine measure, hanging by its short handle.
    block("valeTimber",0,-.181,.049,.042,.376,.028,oak);
    const paddle=new THREE.SphereGeometry(1,10,7);
    fput(bakery?"valeTimber":"metal",paddle,f,u,y-.434,.049,bakery?"#bd8b4c":"#ac6844",
      {sx:bakery?.114:.078,sy:.164,sz:.021});
  }
}

function vellaraRoomStairs(room,storey,color){
  const {floor,level,sides}=storey,top=room.levels[level+1];
  if(!room.stairZone || !room.parts || top===undefined)return;
  function project(p,f){
    const dx=(p.x0+p.x1)*.5-f.cx,dz=(p.z0+p.z1)*.5-f.cz;
    const w=p.x1-p.x0,d=p.z1-p.z0,width=f.nx?w:d;
    return {p,u:dx*f.tx+dz*f.tz,half:(f.nx?d:w)*.5,
      width,v:dx*f.nx+dz*f.nz-width*.5,h:p.h};
  }
  const wall=sides.find(s=>s.f.id===room.edge)?.f;
  if(!wall)return;
  const steps=room.parts.filter(p=>p.role==="step"&&p.h>floor&&p.h<top)
    .map(p=>project(p,wall)).sort((a,b)=>a.h-b.h);
  const divider=room.parts.find(p=>p.role==="divider");
  for(const inner of [false,true]){
    const flight=steps.filter(s=>(s.v>.001)===inner);
    if(flight.length<2)continue;
    const first=flight[0],last=flight.at(-1),dir=Math.sign(last.u-first.u);
    const rise=flight[1].h-first.h,base=first.h-rise;
    const [cx,cz]=fpoint(wall,0,first.v),[fx,fz]=fpoint(wall,0,first.v+first.width);
    const host=inner?{...wall,cx,cz}:wall,side={...wall,cx:fx,cz:fz};
    for(const s of flight)FerroOwners.withId(s.p.i+1,()=>{
      vellaraTread(s.p,wall,dir,s.half*2,s.width);
      if(divider)vellaraStepCarriage(host,s,rise,dir,base);
      else vellaraStepCheek(side,s,rise,dir,floor,room.map===0&&level===0&&
        (room.id===12||room.id===13)&&s.h<2.48);
    });
    const at=inner?divider:room.parts.find(p=>p.role==="wall"&&p.face===room.edge);
    const foot=first.u-dir*first.half;
    FerroOwners.withId(at.i+1,()=>{
      vellaraRoomRail(host,foot,base,last.u+dir*last.half,last.h+rise,color);
      // The whole approach is inside the stair well. Carry the finish
      // around the foot without moving any part of the walkable lane.
      if(!divider&&wall.W/2-Math.abs(foot)>.39){
        vellaraRoomRail(host,-dir*(wall.W*.5-.045),base,foot,base,color);
        vellaraStairWorkshop(room,wall,foot,dir,floor);
      }
    });
  }
  for(const p of room.parts){
    if(p.role!=="landing"||p.h<=floor||p.h>=top)continue;
    const seat=project(p,wall),edge=seat.u+seat.half*Math.sign(steps[0].u-seat.u);
    FerroOwners.withId(p.i+1,()=>{
      fbox("wood",wall,edge-.056*Math.sign(edge-seat.u),p.y0-.078,seat.width/2,.112,.156,seat.width,"#8e6646",{tu:1});
    });
    for(const {f} of sides){
      const {u,half,v}=project(p,f);
      if(Math.abs(v)>.001)continue;
      vellaraWallStrip(room,f,p.h+.878,u-half,u+half,(a,b)=>vellaraRoomRail(f,a,p.h,b,p.h,color));
    }
  }
}

function vellaraRoomFinish(room,S){
  if(MAPID!==0)return;
  oasisWaterSkin("vellaraRoomPrint",2048,2048,vellaraRoomPrints,.68,.045);
  const district=VELLARA_PRINTS.findIndex(([key])=>room.name.includes(key));
  const trade=district<0?4:district;
  const paint=VELLARA_PRINTS[trade][5];
  const trim=mixHex(S.trim,"#d8c19f",.45);
  const layout=vellaraRoomLayout(room);
  for(const storey of layout){
    const {top,sides,lamps,level}=storey;
    const color=mixHex(paint,S.wall,level ? .37 : .12);
    for(const side of sides){
      vellaraWallWear(room,side,storey);
      vellaraWainscot(room,side,storey,color,trim);
      for(const d of side.bays){
        if(d.door)vellaraRoomDoor(side.f,d,top,trim);
        else vellaraRoomWindow(side.f,d,trim,storey.floor);
      }
    }
    vellaraRoomStairs(room,storey,color);
    for(const lamp of lamps)vellaraOpalLamp(lamp);
    vellaraRoomGallery(storey,trade,room);
    for(const lamp of lamps)if(vellaraSwitch(room,storey,lamp))break;
  }
  return layout;
}
