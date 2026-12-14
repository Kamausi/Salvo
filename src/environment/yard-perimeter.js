// A common service chase follows the concrete under the chain-link. Clip it
// to the actual playable frontage, including the backs of the workshops.
function ferroBoundary(b,side){
  const f=facesOf(b).find(v=>v.id==={W:"+x",E:"-x",S:"+z",N:"-z"}[side]);
  const alongZ=f.nx!==0;
  const project=v=>[(alongZ?v.z0:v.x0),(alongZ?v.z1:v.x1)];
  const [from,to]=project(b);
  let spans=[[Math.max(-HALF+.3,from),Math.min(HALF-.3,to)]];
  for(const v of SOLIDS){
    if(v.kind!==2)continue;
    const near=f.nx>0?v.x0-f.cx:f.nx<0?f.cx-v.x1:f.nz>0?v.z0-f.cz:f.cz-v.z1;
    if(near>.7)continue;
    const [a,d]=project(v);
    spans=spans.flatMap(([start,end])=>[[start,Math.min(end,a-.28)],[Math.max(start,d+.28),end]])
      .filter(([start,end])=>end>start);
  }
  for(const [start,end] of spans){
    if(end-start<2.4)continue;
    const c=(start+end)/2;
    const wall=face(f.id,alongZ?f.cx:c,alongZ?c:f.cz,f.nx,f.nz,end-start);
    ferroServiceWall(wall,alongZ&&start<0&&end>0);
  }
}

function ferroServiceWall(f,crossing){
  const p=TERMINAL,L=f.W,half=L*.5;
  const rand=rng32(Math.floor(hash3(f.cx,f.cz,L,166)*4294967295));
  const pump=f.nx!==0&&!crossing;
  // Keep the rail terminus clear of service drops. On the outer stretches
  // cluster the reels towards the loading bays, away from the tracks.
  const sign=pump?Math.sign(f.cz*f.tz):rand()>.5?1:-1;
  const u=sign*(half-Math.min(half,1.77+rand()*.68));
  const red="#a64931",gunmetal="#3d4848";
  const metal=(a,y,z,w,h,d,col,o)=>fbox("metal",f,a,y,z,w,h,d,col,o);
  const tube=(a,y,z,r,h,col,rot={})=>
    fput("metal",new THREE.CylinderGeometry(r,r,h,10),f,a,y,z,col,rot);
  const socket=(a,y,z,r,d,col)=>tube(a,y,z,r,d,col,{rx:Math.PI/2});

  // Stagger the scan between concrete panels. Bake contact darkening at
  // the plinth and a warm falloff from the bracket lamp into the wall only.
  const count=Math.ceil(L/2.78),w=L/count;
  for(let k=0;k<count;k++){
    const x=w*(k+.5)-half;
    const g=new THREE.PlaneGeometry(w-.016,3.19,12,18);
    const {position:v,uv}=g.attributes,light=g.userData.roomRadiance=new Float32Array(v.count*3);
    const variation=.83+rand()*.15,shift=rand();
    for(let j=0;j<v.count;j++){
      const s=v.getX(j),y=v.getY(j)+1.595;
      uv.setXY(j,s/2.72+shift,y/2.72);
      const t=2.88-y,dist=.27+(x+s-u)**2+t*t;
      const spill=Math.max(0,t)*2.25/(dist*dist);
      const shade=variation*(1-.7*Math.exp(-y*3.2))*(1-.32*Math.exp((Math.abs(s)-w/2)*20));
      light[3*j]=shade+spill;light[3*j+1]=shade+.64*spill;light[3*j+2]=shade+.29*spill;
    }
    fput("precast",g,f,x,1.595,.008,"#bab6ae");
    if(k)metal(x-w/2,1.594,.005,.017,3.188,.004,gunmetal);
  }
  metal(0,3.16,0,L,.074,.098,p.zinc);
  const plinth=(a,b)=>{
    if(b-a>.02)metal((a+b)/2,.105,.018,b-a-.02,.19,.032,gunmetal);
  };
  if(crossing){
    const track=-f.cz*f.tz;
    plinth(-half,track-1.63);plinth(track+1.63,half);
  }else plinth(-half,half);
  // A galvanized cable pipe and a larger fire main share wall saddles.
  for(const [y,r,col] of [[2.61,.056,red],[2.765,.03,p.zinc]]){
    tube(0,y,.074,r,L,col,{rz:Math.PI/2});
    for(let k=0;k<count;k++){
      const x=(k+.5)*w-half;
      tube(x,y,.074,r+.011,.067,gunmetal,{rz:Math.PI/2});
      metal(x,y,.025,.081,r*1.94,.05,p.edge);
    }
    for(const s of [-1,1])
      tube(s*(half-.067),y,.074,r+.015,.126,p.zinc,{rz:Math.PI/2});
  }
  // The only projecting hardware is the light bracket, above 2.8 m.
  metal(u,2.93,.053,.28,.235,.103,p.edge);
  yardLamp(f,u,2.938);
  for(const dx of [-.157,.157])metal(u+dx,2.872,.45,.012,.014,.23,p.zinc);

  if(pump){
    // Fire reel with a central brass union, wound hose and parked nozzle.
    const a=u-.535;
    tube(a,1.959,.077,.043,1.302,red);
    for(const y of [1.385,2.212,2.527])tube(a,y,.077,.056,.062,gunmetal);
    tube(u-.264,1.31,.077,.039,.555,red,{rz:Math.PI/2});
    socket(a,1.31,.083,.079,.09,p.brass);
    metal(u,1.31,.041,.32,.61,.08,p.edge);
    socket(u,1.31,.072,.4,.043,red);
    for(let i=0;i<5;i++)
      fput("plain",new THREE.TorusGeometry(.149+i*.047,.024,6,24),f,u,1.31,.108,"#292827");
    fput("metal",new THREE.TorusGeometry(.374,.019,6,24),f,u,1.31,.124,"#bd4c31");
    for(let i=0;i<3;i++)
      metal(u,1.31,.137,.745,.034,.013,red,{rz:i*Math.PI/3});
    socket(u,1.31,.131,.106,.031,red);
    socket(u,1.31,.142,.061,.012,p.brass);
    metal(u+.475,1.28,.052,.079,.182,.1,p.edge);
    tube(u+.475,1.28,.103,.033,.389,gunmetal);
    for(const y of [1.11,1.403])tube(u+.475,y,.103,.043,.071,p.brass);
    // White hose pictogram on a recessed red enamel plate.
    metal(u,2.065,.031,.474,.423,.054,p.trim);
    metal(u,2.065,.064,.439,.389,.014,red);
    fput("plain",new THREE.TorusGeometry(.087,.016,5,16),f,u-.026,2.067,.087,p.trim);
    metal(u+.1,2.055,.086,.028,.174,.023,p.trim,{rz:.23});
    metal(u+.065,1.979,.086,.095,.029,.023,p.trim);
  }else{
    // Hinged disconnect enclosure and a weatherproof call station.
    for(const dx of [-.155,.155,.68]){
      tube(u+dx,2.245,.053,.021,1.048,p.zinc);
      tube(u+dx,.415,.053,.023,.823,gunmetal);
      for(const y of [.301,.705,2.286])metal(u+dx,y,.04,.076,.043,.083,p.edge);
    }
    metal(u,1.269,.057,.877,.993,.109,p.seal);
    metal(u,1.27,.115,.821,.946,.026,"#748989");
    metal(u,1.78,.075,.938,.046,.147,p.edge);
    terminalPanel("ferroEnamel",f,u,1.033,.131,.563,.268,[640,384,384,192]);
    if(MAT.ferroWay)terminalPanel("ferroWay",f,u,1.506,.131,.441,.166,[0,640,512,192]);
    for(const y of [.924,1.6])metal(u-.411,y,.122,.051,.116,.047,p.zinc);
    metal(u+.348,1.31,.136,.043,.147,.023,p.seal);
    metal(u+.68,1.264,.055,.283,.992,.101,p.edge);
    metal(u+.68,1.262,.113,.237,.932,.024,red);
    for(const s of [-1,1]){
      socket(u+.68,1.287+s*.143,.132,.081,.025,p.seal);
      socket(u+.68,1.287+s*.143,.143,.055,.012,s>0?"#e4ad41":"#62766a");
    }
  }
  if(L<5)return;
  const guard=-sign*(half-.62);
  metal(guard,.688,.058,.193,1.376,.114,gunmetal);
  fbox("hazard",f,guard,.752,.119,.16,1.092,.01,p.trim,{tu:.42});
  for(const y of [.111,1.321])socket(guard,y,.124,.024,.024,p.zinc);
  // Restrict roots to asphalt, including at the east/west rail crossings.
  if(!crossing){
    for(const x of [guard+sign*.57,u+.781])
      terminalSedge(f,x,.43+rand()*.31,.095+rand()*.014,.048);
  }
}
