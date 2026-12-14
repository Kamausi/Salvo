// On the way down. The frame has lost its picture and one corner of the
// gilding. Its foot and the clay pot share a single upper-floor panel.
function vellaraLostFrame(f,u,floor,seed,side){
  const rand=rng32(seed+791);
  vellaraFern(f,u+.303*side,floor,seed);
  const x=u-.273*side,lean=.199,height=.668,width=.493;
  const sin=Math.sin(lean),cos=Math.cos(lean);
  function mount(g,a,b,d,key,tint,rz=0){
    g.rotateZ(rz).rotateX(-lean);
    fput(key,g,f,x+a,floor+.005+b*cos+d*sin,.184+d*cos-b*sin,tint);
  }
  // The rebate and slip are separate from the outer wood. A chipped
  // section of the slip is missing. The bottom bar rests on the boards.
  function rail(a,b,d,w,h,thick,key,color){
    mount(new THREE.BoxGeometry(w,h,thick),a,b,d,key,color);
  }
  for(const s of [-1,1]){
    const a=s*(width/2-.018),b=s>0?height-.018:.018;
    rail(a,height/2,0,.036,height,.044,"valeTimber","#714426");
    rail(0,b,0,width-.072,.036,.044,"valeTimber","#815132");
    for(const [offset,depth,w,key,tint] of [[.012,.026,.008,"metal","#b68841"],
      [0,.024,.016,"wood","#61412e"],[-.017,.029,.01,"metal","#d3ab6f"]]){
      const broken=s===side&&offset<0;
      const h=height+(2*offset-.036)-(broken?.17:0);
      rail(a+s*offset,.018-offset+h*.5,depth,w,h,.009,key,tint);
      rail(0,b+s*offset,depth,width+2*offset-.036-w,w,.009,key,tint);
      if(broken)mount(new THREE.BoxGeometry(w,.128,.009),a+s*offset-.023*side,
        height-.117,.033,key,tint,-side*.38);
    }
    for(let i=0;i<6;i++){
      mount(new THREE.BoxGeometry(.007,.007+.02*rand(),.003),a+.008*rand(),
        .05+.56*rand(),.029,"plain","#ae7948",rand()-.5);
    }
  }
  const loop=new THREE.CatmullRomCurve3([[-.21,0],[-.093,-.086],[.032,-.106],[.21,0]]
    .map(([a,b])=>new THREE.Vector3(a,b,0)));
  mount(new THREE.TubeGeometry(loop,15,.0018,4),0,.455,-.012,"metal","#5b4734");
  for(let i=0;i<4;i++){
    const shard=new THREE.BoxGeometry(.05+.09*rand(),.008,.013);
    fput(i===0?"metal":"wood",shard,f,x+(rand()-.5)*.32,floor+.004,
      .233+i*.038,i?"#9c734b":"#dbb678",{ry:.37*(rand()-.5)});
  }
}

// Small studies in walnut, hung close together on two nails with twisted
// wire. Preserve the original aspect of the prints inside each mount.
function vellaraStairPrints(f,u,y,seed,omit){
  const rand=rng32(seed),order=[0,1,2,3].filter(i=>i!==omit);
  const rows=seed%2?[[0,.031,.37],[-.362,-.104,.255],[.339,.101,.208]]:
    [[-.21,.045,.451],[.216,.122,.313],[.199,-.135,.246]];
  const angle=.016*(rand()-.5);
  for(const [k,[x,h,w]] of rows.entries()){
    const tile=order[(k+seed)%3],width=w-.059,height=width/1.5;
    const cx=u+x,cy=y+h,dy=height*.5+.0295;
    const rz=angle+(rand()-.5)*.072;
    const brass="#b18a56",wood=k?"#573426":"#754c32";
    const put=(key,g,d,c)=>fput(key,g,f,cx,cy,d,c,{rz});
    const body=(key,a,b,d,W,H,D,c)=>put(key,new THREE.BoxGeometry(W,H,D).translate(a,b,0),d,c);
    body("wood",0,0,.014,w,dy*2,.022,wood);
    body("plain",0,0,.026,width+.037,height+.037,.004,"#d6c59c");
    for(const s of [-1,1]){
      body("metal",s*(w-.013)/2,0,.028,.004,2*dy,.004,brass);
      body("metal",0,s*(dy-.0065),.028,w-.017,.004,.004,brass);
    }
    const photo=new THREE.PlaneGeometry(width,height),v=photo.attributes.uv;
    for(let i=0;i<v.count;i++)
      v.setXY(i,(tile%2)*.5+.006+v.getX(i)*.488,(tile<2?.5:0)+.007+v.getY(i)*.486);
    put(vellaraPrintBatch(true),photo,.029,k?"#dbcaae":"#f2e4c7");
    const hook=dy+.037;
    for(const s of [-1,1]){
      const a=new THREE.Vector3(s*w*.32,dy-.003,0),b=new THREE.Vector3(0,hook,0);
      put("metal",new THREE.TubeGeometry(new THREE.LineCurve3(a,b),1,.0014,4),.007,"#372820");
    }
    put("metal",new THREE.SphereGeometry(.005,7,5).translate(0,hook,0),.008,brass);
  }
}

// Reserve the entire group on one intact panel. Use the free space left
// by the shop sign, conduit, bookcase, pegs and missing portrait. Only
// the shallow gallery can project above the open stairwell.
function vellaraLandingArt(room,s,covered,used,ghost){
  const keys=[4,9,12,17].includes(room.id);
  const {floor,top,dressing,lamps,sides}=s;
  const landing=room.routes[0].at(-1);
  const bed=room.parts.find(p=>p.role==="bed");
  const bx=(bed.x0+bed.x1)/2,bz=(bed.z0+bed.z1)/2;
  const print=dressing.find(p=>p.album!==undefined);
  const seed=room.id*1709+413;
  const obstacles=dressing.concat(used,lamps.map(l=>({f:l.run.f,u:l.run.u,w:.32})));
  if(ghost)obstacles.push(ghost);
  const w=keys?.93:1.02,h=keys?.70:.626;
  const y=Math.min(top-h*.5-.21,floor+1.57+.081*Math.cos(seed));
  let best;
  for(const side of sides){
    const {f,bays,stairEdge}=side;
    if(f.id===covered)continue;
    const busy=obstacles.filter(p=>p.f===f).concat(vellaraWearSites(room,side,s));
    const pad=.5*w+.14;
    for(let u=-f.W*.5+pad;u<=f.W*.5-pad;u+=.108){
      if(busy.some(p=>Math.abs(p.u-u)<p.w*.5+pad))continue;
      if(bays.some(p=>Math.abs(p.u-u)<p.width*.5+pad+.51))continue;
      const above=stairEdge&&stairEdge.depth<.48&&Math.abs(stairEdge.u-u)<stairEdge.half+pad;
      if(above&&keys)continue;
      const panel=vellaraBacking(room,f,u,y,w+.02,h+.02);
      if(!panel)continue;
      const [x,z]=fpoint(f,u,0);
      const toTurn=Math.hypot(x-landing.x,z-landing.z);
      const fromBed=Math.hypot(x-bx,z-bz);
      const score=Math.abs(toTurn-2.1)-.62*fromBed+.22*Math.abs(u)-(above?.48:0);
      if(!best||best.score>score)best={f,u,y,w,h,panel,score,keys};
    }
  }
  if(!best)return;
  const {f,u,panel}=best;
  FerroOwners.withId(panel.i+1,()=>{
    if(keys)vellaraKeyPress(f,u,y,seed);
    else vellaraStairPrints(f,u,y,seed,print?.album??1);
  });
  return best;
}

// Half-height stair wall. Keep the full plaster core and the old cap's
// 12 mm overhang. The nosing, apron and both returns share the rail ID.
function vellaraLandingRail({x0,x1,z0,z1,y0,h},wall){
  const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
  const L=Math.max(w,d),r=Math.min(w,d)*.5;
  const f=face("rail",x,z,w>d?0:1,w>d?1:0,L);
  const top=h-y0,wood="#915d39",bead="#b78959";
  box("valeLime",w,top-.061,d,x,(h+y0-.061)*.5,z,wall,{tu:1.6});

  // Run the grain along the rounded hand contact. The edge is rubbed
  // paler than the centre and the hollow under the lip holds dust.
  const lip=r+.012,section=new THREE.Shape();
  section.moveTo(-lip,-.061);
  section.lineTo(-lip,-.021);
  section.quadraticCurveTo(-lip,0,-lip+.021,0);
  section.lineTo(lip-.021,0);
  section.quadraticCurveTo(lip,0,lip,-.021);
  section.lineTo(lip,-.061);section.closePath();
  const cap=new THREE.ExtrudeGeometry(section,{depth:L+.024,bevelEnabled:false,curveSegments:5});
  const {position:p,normal,uv}=cap.attributes,shade=cap.userData.hearthLight=[];
  for(let i=0;i<p.count;i++){
    const a=Math.abs(p.getX(i)),b=p.getY(i),s=p.getZ(i);
    const rub=Math.exp(-((a-lip+.008)**2+(b+.005)**2)*6500);
    shade.push(.85+rub*(1.27+.25*Math.sin(17*s))+.12*Math.cos(s*5)+b*6);
    if(Math.abs(normal.getZ(i))>.9)uv.setXY(i,p.getX(i)/.47,b/.47);
    else uv.setXY(i,s/1.2,(p.getX(i)+b*Math.sign(p.getX(i)))/.84);
  }
  fput("valeTimber",cap.rotateY(Math.PI/2),f,-L/2-.012,h,0,wood);
  for(const side of [-1,1]){
    fbox("wood",f,0,h-.079,side*(r+.003),L,.036,.006,"#5c3924",{tu:1.31});
    fbox("valeTimber",f,0,y0+.052,side*(r+.004),L,.104,.008,"#63442f",{tu:1.6});
    fbox("wood",f,0,y0+.11,side*(r+.005),L,.012,.01,bead);
    // Wrap both ends with a thin oak stile and a pair of inset studs.
    const end=side*(L/2-.039);
    fbox("valeTimber",f,end,h-(top+.061)*.5,0,.098,top-.061,2*r+.022,wood,{tu:.78});
    for(const faceSide of [-1,1]){
      fbox("wood",f,end-side*.036,h-(top+.061)*.5,faceSide*(r+.011),
           .007,top-.061,.002,bead,{tu:.71});
      for(const y of [y0+.146,h-.138]){
        const stud=new THREE.SphereGeometry(.008,8,5).scale(1,1,.25);
        fput("metal",stud,f,end,y,faceSide*(r+.01),"#ac8b5c");
      }
    }
  }
}
