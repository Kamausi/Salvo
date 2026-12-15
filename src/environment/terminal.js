// Ferro transport buildings. Art is assembled in face coordinates: u runs
// across a wall, out measures the distance from its native collision face.
// Open plans share panes and portals with collision. Legacy hosts retain the sealed elevations.
const TERMINAL = {
  lacquer: "#24474c", edge: "#213038", zinc: "#889697", brass: "#ce9c50",
  concrete: "#cbc4af", seal: "#131d22", trim: "#ddd6bf"
};

// Shared finishes, painted once on first visiting the yard. The two
// atlases use insets at the edges of each cell to isolate neighbouring signs.
function terminalMaterials() {
  if (BK.ferroPane && BK.ferroEnamel && BK.ferroSkin) return;
  freightMaterial("ferroSkin", 512, 512, ferroSheetMetal, .6, .13, .76);
  freightMaterial("ferroPane", 1024, 512, terminalGlass, 0, .15, .39);
  freightMaterial("ferroEnamel", 1024, 1024, terminalSignage, 0, .07, .65);
  for (const [key, intensity] of [["ferroPane", .27], ["ferroEnamel", .18]]) {
    const mat = MAT[key];
    mat.map.wrapS = mat.map.wrapT = THREE.ClampToEdgeWrapping;
    mat.emissiveMap = mat.map;
    mat.emissive.setRGB(intensity, intensity, intensity);
  }
}

function ferroSheetMetal(g, w, h) {
  const rand = rng32(193074);
  // Eight raised ribs per two-metre galvanized sheet. Rain collects at
  // the screw heads and narrow crimp seams, interrupted at each lap.
  for (let x=0; x<w; x+=64) {
    const fold = g.createLinearGradient(x,0,x+64,0);
    for (const [u,v] of [[0,138],[.035,137],[.10,177],[.13,239],[.14,252],[.21,248],[.24,225],[.33,203],[.36,229],[.93,223],[1,191]])
      fold.addColorStop(u,rgba(v,v,v));
    g.fillStyle=fold; g.fillRect(x,0,64,h);
    g.fillStyle=rgba(50,46,36,rand()*.09); g.fillRect(x,0,64,h);
    for (let k=0; k<48; k++) {
      const p=rand()*h, len=rand()*204, u=x+rand()*64;
      g.fillStyle=rgba(65,54,43,rand()*.137);
      const breadth=1+rand()**2*4;
      g.fillRect(u,p,breadth,len);g.fillRect(u,p-h,breadth,len);
    }
    for (const y of [46,302]) {
      const streak=g.createLinearGradient(0,y,0,y+137);
      streak.addColorStop(0,rgba(132,69,25,.12+rand()*.42));
      streak.addColorStop(1,rgba(123,58,8,0));
      g.fillStyle=streak; g.fillRect(x+28,y,3+rand()*4,137);
      g.fillStyle="#726a5d"; g.beginPath(); g.arc(x+31,y,3.35,0,Math.PI*2); g.fill();
      g.fillStyle="#ddd8ca"; g.fillRect(x+29,y-2,4,2);
    }
  }
}

// The upper lights catch the sky. In the lower casements vary the height
// of the blinds, fluorescent spill, and condensation at the metal rebate.
function terminalGlass(g) {
  const rand=rng32(52714);
  for (let i=0; i<8; i++) {
    g.save(); g.translate((i%4)*256, (i>>2)*256);
    const lit=i===1||i===4||i===7;
    const grad=g.createLinearGradient(0,0,25,256);
    const tint=lit ? ["#63534a","#bc9567","#6e533c","#3e3630"] :
                    ["#506070","#647483","#354451","#202931"];
    for (const [k,v] of [[0,0],[.25,1],[.62,2],[1,3]]) grad.addColorStop(k,tint[v]);
    g.fillStyle=grad; g.fillRect(0,0,256,256);
    g.fillStyle=lit ? "#36272733" : "#101b2977";
    g.fillRect(0,176+rand()*40,256,85);
    for (let k=0; k<7; k++) g.fillRect(rand()*243,160+rand()*78,8+rand()*36,95);
    if (lit) {
      g.fillStyle="#ffe3aa"; g.fillRect(26,44,148,6);
      g.fillStyle="#fff8d7"; g.fillRect(31,45,138,3);
      g.fillStyle="#57312166"; g.fillRect(7,85,240,5);
    }
    g.fillStyle="#d9edf208";
    g.beginPath(); g.moveTo(0,207); g.lineTo(95,0); g.lineTo(169,0); g.lineTo(42,256); g.lineTo(0,256); g.fill();
    const blinds=[12,0,0,9,5,3,0,0][i];
    for (let k=0; k<blinds; k++) {
      const y=4+k*10;
      g.fillStyle=lit ? "#4b332b94" : "#27343cb1"; g.fillRect(0,y,256,8);
      g.fillStyle=lit ? "#ffdda38d" : "#97b0b877"; g.fillRect(0,y,256,2);
    }
    if (blinds) {
      g.fillStyle="#302d2b94"; g.fillRect(0,blinds*10+5,256,5);
      for (const x of [29,225]) g.fillRect(x,0,2,blinds*10+5);
    }
    for (let k=0; k<220; k++) {
      g.fillStyle=rgba(220,214,192,rand()*.12);
      g.fillRect(rand()*254,rand()*240,rand()*3,3+rand()**3*140);
    }
    for (const [x0,y0,x1,y1] of [[0,0,24,0],[256,0,246,0],[0,0,0,32],[0,256,0,246]]) {
      const edge=g.createLinearGradient(x0,y0,x1,y1);
      edge.addColorStop(0,"#100e0cd0"); edge.addColorStop(1,"#100e0c00");
      g.fillStyle=edge; g.fillRect(0,0,256,256);
    }
    g.restore();
  }
}

function terminalSignage(g,w,h) {
  const rand=rng32(178913);
  const rect=(x,y,width,height,c)=>{g.fillStyle=c;g.fillRect(x,y,width,height);};
  const type=(text,x,y,size,color,maxWidth,font="sans-serif")=>{
    g.font="900 "+size+"px "+font;g.fillStyle=color;g.fillText(text,x,y,maxWidth);
  };
  const circle=(radius,c)=>{g.beginPath();g.arc(0,0,radius,0,Math.PI*2);g.fillStyle=c;g.fill();};
  const navy="#15343c", gold="#e6aa49", bone="#f5ead0";
  rect(0,0,w,h,navy);
  // Enamel nameboards. The same slanted triple-stripe operator mark
  // appears on the clock, service counter and arrival board.
  function mark(x,y,scale) {
    g.save();g.translate(x,y);g.scale(scale,scale);g.fillStyle=gold;
    for(let k=0;k<3;k++){
      const u=k*17;
      g.beginPath();g.moveTo(u,35);g.lineTo(u+18,0);g.lineTo(u+30,0);g.lineTo(u+12,35);g.fill();
    }
    g.restore();
  }
  const names=["FERRO   DISPATCH","FERRO   CUSTOMS","MARINE  STORES","RAIL  TRANSFER",
               "PORT  LOGISTICS","QUAYSIDE  FREIGHT","COLD  STORAGE","LINE  SERVICES"];
  for(const [i,name] of names.entries()) {
    g.save();g.translate((i%2)*512,(i>>1)*96);
    rect(0,0,512,96,[navy,"#863a26",navy,"#773628","#354d48",navy,"#3d525e","#764332"][i]);
    rect(7,7,498,3,gold);rect(7,86,498,3,gold);mark(19,30,1);
    type(name,100,66,50,bone,389);
    for(const x of [9,498])for(const y of [16,75])rect(x,y,4,4,"#a79b85");
    g.restore();
  }
  // Dial sampled by a circular mesh. The raised hands remain separate.
  g.save();g.translate(192,576);
  circle(192,"#2d2825");circle(184,"#8d7358");circle(180,navy);circle(174,"#d0c8b7");
  for(let i=0;i<60;i++){
    const major=i%5===0;
    g.rotate(Math.PI/30);
    rect(major?-3:-1,-168,major?6:2,major?15:7,navy);
  }
  g.textAlign="center";
  for(let i=1;i<=12;i++){
    const a=i*Math.PI/6;
    type(i,125*Math.sin(a),14-125*Math.cos(a),42,navy,63);
  }
  type("F E R R O",0,-40,22,navy,112);mark(-13,39,.45);
  g.restore();
  // Printed waybill board with a route trace and posted arrivals.
  g.save();g.translate(384,384);
  rect(0,0,256,384,"#162b31"); rect(7,7,242,370,bone);rect(8,8,240,56,navy);
  mark(14,26,.56);type("YARD  TIMETABLE",58,44,22,bone,178);
  for(const [i,label] of ["NORTH QUAY","WAREHOUSE","PIER 07","MAIN YARD"].entries()){
    const y=92+i*32;
    rect(27,y,5,32,navy);rect(23,y-4,13,13,i===2?"#a43727":gold);
    type(label,50,y+8,16,navy,168);
  }
  rect(15,217,226,146,navy);
  for(let i=0;i<6;i++){
    const y=239+i*22;
    type(["17.15","18.20","18.45","19.10","19.35","20.30"][i],25,y,16,bone,60,"monospace");
    type(["FR 427","AF 331","MAREA","GE 21","RN 746","ST 443"][i],101,y,16,gold,75,"monospace");
    type(i===2?"07":"0"+(i+1),201,y,16,bone,30,"monospace");
  }
  g.restore();
  // Louvered equipment vents, local call station, and closed access notices.
  rect(640,384,384,192,"#384345");
  for(let y=392;y<570;y+=15) {
    rect(648,y,368,7,"#202829");rect(648,y+5,368,4,"#8c9891");rect(648,y+5,368,1,"#d1cabe");
  }
  for(const x of [750,904])rect(x,390,4,178,"#505b59");
  rect(640,576,384,192,bone);rect(650,586,364,73,"#9f3022");
  g.save();g.textAlign="center";type("CLOSED",832,640,57,bone,313);
  type("STAFF  ACCESS",832,726,40,navy,325);g.restore();
  for(let i=0;i<16;i++){
    g.save();g.translate((i%8)*128,768+(i>>3)*128);
    rect(0,0,128,128,navy);rect(7,7,114,114,gold);rect(11,11,106,106,i<8?navy:"#873f28");
    g.textAlign="center";type("B A Y",64,35,21,gold,99);
    type(String(i+1).padStart(2,"0"),64,105,82,bone,95);
    g.restore();
  }
  for(let i=0;i<11500;i++){
    rect(rand()*w,rand()*h,.5+rand()**4*8,rand()*2,i%3?"#281d1338":"#ffeed63d");
  }
}

function terminalPanel(mat,fa,u,y,out,w,h,[x,v,tw,th],tint="#ffffff",round=false) {
  const geo=round?new THREE.CircleGeometry(w*.5,48):new THREE.PlaneGeometry(w,h);
  const uv=geo.attributes.uv, image=MAT[mat].map.image;
  for (let j=0; j<uv.count; j++) {
    const a=(x+2+uv.getX(j)*(tw-4))/image.width;
    const b=1-(v+2+(1-uv.getY(j))*(th-4))/image.height;
    uv.setXY(j,a,b);
  }
  fput(mat,geo,fa,u,y,out,tint);
}

function terminalBoard(fa,u,y,out,w,h,i) {
  fbox("metal",fa,u,y,out-.045,w+.058,h+.05,.08,TERMINAL.seal);
  terminalPanel("ferroEnamel",fa,u,y,out,w,h,[(i%2)*512,(i>>1)*96,512,96]);
}

function terminalPane(fa,u,y,out,w,h,variant,tint) {
  terminalPanel("ferroPane",fa,u,y,out,w,h,[variant%4*256,(variant>>2)*256,256,256],tint);
}

// Repeatable steel casements. The pane sits 76 mm behind the outer nose
// of the reveal, with a separate head, drip edge and opening light.
function terminalWindow(fa,u,y,w,h,seed) {
  const p=TERMINAL, count=Math.max(2,Math.round(w/.84));
  const pitch=w/count, glass=.036, trim=p.edge;
  fbox("plain",fa,u,y,glass-.024,w+.06,h+.06,.04,p.seal);
  for(let j=0;j<count;j++){
    const a=u-w/2+pitch*(j+.5);
    const pick=hash3(seed,j,y,141);
    const i=pick<.11?7:pick<.42?2:pick<.65?5:6;
    terminalPane(fa,a,y,glass,pitch-.038,h-.034,i,
        ["#a9bdc1","#c8d2cf","#fff7e6"][(j+seed)%3]);
  }
  for(let j=0;j<=count;j++){
    const edge=j===0||j===count;
    fbox("metal",fa,u-w/2+j*pitch,y,glass+.027,
         edge?.083:.048,h+.016,edge?.098:.066,edge?trim:"#45565b");
  }
  fbox("metal",fa,u,y+h*.21,glass+.023,w,.037,.052,"#566364");
  fbox("metal",fa,u,y+h*.5,glass+.025,w+.12,.08,.116,trim);
  fbox("metal",fa,u,y-h*.5,glass+.034,w+.13,.089,.167,trim);
  fbox("metal",fa,u,y-h*.5-.061,glass+.06,w+.17,.042,.204,"#9a9c90");
}

// Local power and dispatch hardware. Keep fittings close to the wall so
// they never turn an unobstructed corner into apparent cover.
function terminalCallBox(fa,u,top) {
  const p=TERMINAL;
  fbox("metal",fa,u,1.39,.052,.275,.433,.106,p.edge);
  fbox("metal",fa,u,1.39,.115,.239,.391,.032,p.brass);
  fbox("metal",fa,u,1.625,.09,.293,.035,.185,p.edge,{rx:.09});
  fbox("plain",fa,u,1.46,.134,.18,.083,.014,p.seal);
  fbox("lamp",fa,u-.045,1.46,.143,.048,.018,.008,"#ffbe77");
  for(const s of [-1,1]) {
    fput("metal",new THREE.CylinderGeometry(.029,.033,.04,8),
         fa,u+s*.049,1.308,.14,s<0?"#913b30":"#39423e",{rx:Math.PI/2});
  }
  fbox("metal",fa,u,(1.62+top)*.5,.03,.029,top-1.62,.035,p.zinc);
  for(const y of [1.74,top-.09])fbox("metal",fa,u,y,.052,.073,.022,.027,p.edge);
}

function terminalDoor(fa,u,pair) {
  const p=TERMINAL, w=pair?2.12:1.02, count=pair?2:1, k=w/count;
  fbox("metal",fa,u,1.19,.039,w+.124,2.38,.109,p.seal);
  for(let j=0;j<count;j++){
    const t=u-w*.5+(j+.5)*k;
    fbox("metal",fa,t,1.15,.109,k-.03,2.26,.042,p.lacquer);
    fbox("metal",fa,t,.604,.134,k-.208,.736,.025,p.edge);
    fbox("conc",fa,t,.604,.15,k-.264,.69,.012,"#537174",{tu:1.26});
    for(const x of [-1,1])for(const y of [.282,.922]){
      fbox("metal",fa,t+x*(k*.5-.186),y,.16,.026,.026,.024,p.zinc);
    }
    if(pair)terminalPanel("ferroEnamel",fa,t,.463,.164,.45,.191,[640,384,384,192]);
    fbox("metal",fa,t,.138,.143,k-.052,.181,.022,"#77746b");
    fbox("metal",fa,t,1.671,.143,k-.201,1.102,.035,p.seal);
    terminalPane(fa,t,1.671,.164,k-.255,1.048,pair?1+3*j:5,pair?"#cbb095":"#becac7");
    fbox("metal",fa,t,1.972,.168,k-.209,.047,.025,p.lacquer);
    const side=j?-1:1, handle=t+side*(k*.5-.123);
    for(const y of [1.03,1.29])fbox("metal",fa,handle,y,.168,.048,.044,.081,p.zinc);
    fbox("metal",fa,handle,1.16,.208,.036,.323,.04,p.trim);
    for(const y of [.31,1.91])fbox("metal",fa,t-side*k*.5,y,.128,.052,.161,.041,p.zinc);
    if(!j)terminalPanel("ferroEnamel",fa,t,1.57,.174,.465,.234,[640,576,384,192]);
  }
  fbox("metal",fa,u,2.34,.119,w+.15,.112,.102,p.zinc);
  fbox("metal",fa,u,.038,.08,w+.19,.074,.279,"#64645e");
}

function terminalBeacon(b,customs) {
  // Each building carries a single roundel above its entrance.
  const p=TERMINAL, y=7.711, sign=-Math.sign(b.cz);
  const fa=face("station",b.cx-2.005*sign,b.cz+sign*b.d/2,0,sign,1.64);
  const disc=(r,out,d,tint)=>fput("metal",new THREE.CylinderGeometry(r,r,d,48),
                                   fa,0,y,out,tint,{rx:Math.PI/2});
  disc(.815,.091,.169,p.edge);disc(.798,.153,.07,"#675547");disc(.786,.198,.058,p.lacquer);
  if(customs) {
    // Embossed customs seal in the same scale as the dispatch clock.
    disc(.725,.236,.035,p.brass);
    fput("plain",new THREE.CircleGeometry(.68,48),fa,0,y,.256,"#8f3426");
    const mark="#f0dfbc";
    fput("plain",new THREE.TorusGeometry(.113,.031,6,24),fa,0,y+.383,.289,mark);
    fbox("plain",fa,0,y-.107,.291,.084,.746,.053,mark);
    fbox("plain",fa,0,y+.169,.290,.531,.077,.052,mark);
    fput("plain",new THREE.TorusGeometry(.463,.047,6,24,Math.PI*.852),
         fa,0,y-.012,.291,mark,{rz:Math.PI*1.074});
    for(const side of [-1,1]){
      fput("plain",new THREE.ConeGeometry(.119,.185,3),fa,side*.448,y-.108,.296,mark,
           {ry:Math.PI/2,rz:side*.125});
    }
    return;
  }
  terminalPanel("ferroEnamel",fa,0,y,.233,1.531,1.531,[0,384,384,384],"#ffffff",true);
  function hand(turn,length,width,out,col){
    const a=2*Math.PI*turn;
    fbox("metal",fa,Math.sin(a)*length/2,y+Math.cos(a)*length/2,out,
        width,length,.019,col,{rz:-a});
  }
  hand(5.75/12,.349,.074,.254,p.edge);
  hand(.75,.579,.048,.278,p.edge);
  hand(.129,.567,.019,.305,"#a43823");
  disc(.057,.325,.048,p.brass);
}

// One elevation definition drives the wall openings, the locations of the
// mullions in the rain mask and the interior recesses. The narrow wall
// carries the main entrance, with dispatch in the window bay to its right.
function terminalSpan(width,floor) {
  const left=width===6 ? [.151,-1.085,-1.085][floor] : .51-width/2;
  const right=width/2-.465;
  return {left,right,y:floor*3+1.708,n:Math.round((right-left)/.785)};
}

function terminalEntrance(fa,index,door) {
  const p=TERMINAL, u=door?.u??-1.397;
  if(!door)terminalDoor(fa,u,true);
  fbox("conc",fa,u,2.656,.673,2.957,.196,1.388,"#bebaae",{tu:1.62});
  fbox("metal",fa,u,2.757,.657,3,.04,1.43,p.edge);
  fbox("metal",fa,u,2.531,.758,1.335,.06,.192,p.edge);
  fbox("lamp",fa,u,2.49,.758,1.225,.022,.116,"#ffdeaa");
  for(const s of [-1,1]){
    fbox("conc",fa,u+s*1.223,1.285,.078,.132,2.57,.159,"#a69c85",{tu:1.04});
    // Flush grab rails and wall brackets stay inside the old threshold depth.
    const a=u+s*1.244;
    fput("metal",new THREE.CylinderGeometry(.026,.026,.94,8),fa,a,.626,.207,"#ecb744");
    for(const y of [.18,.66,1.088]){
      fbox("metal",fa,a,y,.166,.11,.083,.015,p.edge);
      fbox("metal",fa,a,y,.202,.043,.041,.079,"#d3a348");
    }
    fbox("metal",fa,u+s*1.151,2.432,.476,.054,.062,.907,p.edge,{rx:-.285});
    const [x,z]=fpoint(fa,u+s*.424,.764);
    LAMPS.push([x,2.399,z,.922]);
  }
  // The enamel sign is out on the canopy lip, fixed to the door lintel.
  const [x,z]=fpoint(fa,u,0);
  FerroOwners.withId(FerroOwners.at(x,2.65,z),()=>terminalBoard(fa,u,2.65,1.42,1.981,.248,index));
  terminalCallBox(fa,.034,2.54);
  fbox("metal",fa,-2.857,1.532,.04,.24,.375,.078,p.edge);
  terminalPanel("ferroEnamel",fa,-2.857,1.532,.087,.219,.33,[384,384,256,384]);
  // Galvanized conduit rises to a junction box beside the corner drain.
  fbox("metal",fa,-2.752,3.287,.061,.033,1.033,.038,"#787974");
  fbox("metal",fa,-2.115,3.8,.061,1.297,.033,.038,"#777874");
  fbox("metal",fa,-1.476,3.8,.073,.269,.275,.155,p.edge);
  fbox("metal",fa,-1.476,3.8,.156,.265,.261,.031,"#8b8e86");
  fbox("metal",fa,-1.476,3.949,.095,.297,.023,.212,p.zinc);
  terminalPanel("ferroEnamel",fa,-1.479,3.841,.173,.199,.071,[640,384,384,192]);
  for(const x of [-1.574,-1.372])
    fbox("metal",fa,x,3.717,.173,.015,.016,.007,p.edge);
  // A service loop turns down from the isolator to the canopy lamps.
  const bow=new THREE.CubicBezierCurve3(
    new THREE.Vector3(-1.525,3.688,.077),new THREE.Vector3(-1.498,3.087,.189),
    new THREE.Vector3(-1.797,3.725,.134),new THREE.Vector3(-1.835,2.782,.084));
  fput("plain",new THREE.TubeGeometry(bow,11,.014,5,false),fa,0,0,0,p.seal);
  fbox("metal",fa,-1.844,2.823,.087,.079,.091,.062,p.edge);
  for(const x of [-2.55,-1.751])fbox("metal",fa,x,3.797,.08,.026,.066,.048,p.edge);
}

// A common runoff atlas with streaks beginning at the exact locations of
// metal anchors. The two halves correspond to the two office widths.
function terminalElevation(g,w,h,light) {
  const rand=rng32(625174);
  g.fillStyle=light?"#000":"#bfc1b4";g.fillRect(0,0,w,h);
  for(const width of [6,7]){
    g.save();
    g.translate(width===6?0:w/2,0);
    g.beginPath();g.rect(0,0,w/2,h);g.clip();
    g.scale(w/(2*width),h/9);g.translate(width/2,9);
    const panel=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
    if(light){
      if(width===6){
        g.translate(-1.397,-2.52);g.scale(1.42,1.8);
        const pool=g.createRadialGradient(0,.054,.08,0,.04,1.32);
        pool.addColorStop(0,"#ffd899");pool.addColorStop(.44,"#864e27");pool.addColorStop(1,"black");
        panel(-1.4,-.055,2.8,1.52,pool);
      } else {
        g.translate(-2.3,-3.23);g.scale(.74,1.018);
        const pool=g.createRadialGradient(0,0,.04,0,0,1.34);
        pool.addColorStop(0,"#e1a560");pool.addColorStop(.39,"#653b20");pool.addColorStop(1,"black");
        panel(-1.4,-.04,2.8,1.41,pool);
      }
      g.restore();continue;
    }
    // Form ties, hairline casting joints and receding layers of old paint.
    for(let y=-9;y<0;y+=1.5){
      const n=width===6 ? 3:4;
      for(let j=0;j<n;j++){
        const x=-width/2+j*width/n;
        panel(x,y,width/n,1.5,rgba(61,51,32,rand()*.12));
        panel(x,y,.014,1.5,"#423a3269");
        panel(x+.018,y,.012,1.5,"#fff9e992");
        for(const t of [.121,1.384]){
          panel(x+.105,y+t,.028,.033,"#302b2591");
          panel(x+.105,y+t+.033,.028,.015,"#f4eac79c");
        }
      }
      panel(-width/2,y,width,.015,"#43342667");
    }
    const streak=(x,y,len,breadth,rust)=>{
      const color=rust?[112,51,13]:[44,38,26];
      for(let i=0;i<15;i++){
        const dx=(rand()+rand()-1)*breadth;
        const thick=.009+rand()**3*.037;
        const l=len*(.16+rand()*(.84-.61*Math.abs(dx)/breadth));
        const stain=g.createLinearGradient(0,y,0,y+l);
        stain.addColorStop(0,rgba(...color,.18+.22*rand()));
        stain.addColorStop(1,rgba(...color,0));
        panel(x+dx,y,thick,l,stain);
      }
    };
    // Glazing beads bleed oxidized steel into the slab beneath them.
    for(let k=0;k<3;k++){
      const {left,right,n,y}=terminalSpan(width,k);
      const edge=.706-y;
      for(let i=0;i<=n;i++){
        const x=left+(right-left)*i/n;
        streak(x,edge,.36+rand()*1.341,.021+rand()*.064,true);
        streak(x-.046,edge,.64+rand()*.67,.206,false);
        panel(x-.031,edge,.01+rand()*.032,.094+rand()*.61,"#663e2093");
      }
      const ledge=g.createLinearGradient(0,edge,0,edge+.42);
      ledge.addColorStop(0,"#271f19d0");ledge.addColorStop(.23,"#4b30224b");ledge.addColorStop(1,"#75544600");
      panel(left-.073,edge,right-left+.146,.42,ledge);
    }
    for(let j=0;j<68;j++)streak((rand()-.5)*width,-9,.19+rand()*1.18,.123,j%7===0);
    if(width===6){
      const shadow=g.createRadialGradient(-1.4,-2.68,.53,-1.4,-2.68,1.737);
      shadow.addColorStop(0,"#29251fa6");shadow.addColorStop(1,"#20191900");
      panel(-3,-2.69,3.3,1.447,shadow);
      streak(-2.25,-7.5,1.97,.129,true);streak(-1.69,-7.42,1.46,.097,true);
      streak(-2.73,-3.82,1.08,.08,false);
      streak(-1.432,-3.84,.811,.046,true);
      // Warm old oxide under chipped sill fasteners and the clock feet.
      for(const x of [.183,.926,1.712,2.512])streak(x,-7.038,.73,.085,true);
    }
    // Old moisture rises in irregular blotches above the splash zone.
    const edge=g.createLinearGradient(0,-.887,0,0);
    edge.addColorStop(0,"#20221a00");edge.addColorStop(1,"#211b1592");
    panel(-width/2,-.887,width,.887,edge);
    for(let j=0;j<51;j++){
      const x=(rand()-.5)*width,r=.048+rand()**2*.59;
      const damp=g.createRadialGradient(x,0,0,x,0,r);
      damp.addColorStop(0,j%3?"#3434228a":"#7e41158f");damp.addColorStop(1,"#291a0c00");
      panel(x-r,-r,2*r,r,damp);
    }
    g.restore();
  }
  if(light)return;
  // Octaves of mineral efflorescence, pitting and exposed aggregate.
  // Generate a new random lattice for each scale, never the world's RNG.
  const im=g.getImageData(0,0,w,h), data=im.data;
  const values=new Float32Array(w*h);
  for(const scale of [96,31,11,4,1]){
    const stride=Math.ceil(w/scale)+1;
    const grid=new Float32Array(stride*(Math.ceil(h/scale)+1));
    for(let j=0;j<grid.length;j++)grid[j]=(rand()-.5)*(scale===1?26:31);
    for(let y=0;y<h;y++){
      const v=y/scale,j=v|0,dy=v-j;
      for(let x=0;x<w;x++){
        const u=x/scale,i=u|0,dx=u-i,a=j*stride+i,b=a+stride;
        values[y*w+x]+=(grid[a]*(1-dx)+grid[a+1]*dx)*(1-dy)+(grid[b]*(1-dx)+grid[b+1]*dx)*dy;
      }
    }
  }
  for(let i=0;i<values.length;i++){
    const a=values[i],v=a<-24?a*1.47:a*.728;
    data[i*4]+=v;data[i*4+1]+=v;data[i*4+2]+=v;
  }
  g.putImageData(im,0,0);
}

// Use the physical openings for the interior, exterior and two-sided glass.
// The street door interrupts the first course of dispatch windows.
function terminalOfficeCuts(fa,room){
  return room.doors.concat(room.windows).filter(d=>d.face===fa.id).map(d=>({
    left:d.u-d.width/2,right:d.u+d.width/2,
    bottom:d.bottom??room.box.y0,top:d.top??room.box.y0+d.height,
    door:!!d.height,source:d
  })).sort((a,b)=>a.left-b.left);
}

function terminalOfficeJamb(fa,door,depth){
  const {u,width:w,height:h}=door,p=TERMINAL;
  for(const s of [-1,1]){
    const edge=u+s*(w/2+.044);
    fbox("metal",fa,edge,h*.5,-depth/2,.088,h,depth+.072,p.edge);
    fbox("metal",fa,edge,h*.5,.043,.047,h,.021,p.lacquer);
    fbox("metal",fa,edge,.16,.054,.077,.32,.013,p.zinc);
    for(const y of [.43,1.93])
      fput("metal",new THREE.CylinderGeometry(.019,.019,.149,8),fa,edge,y,.058,p.brass);
    fbox("metal",fa,edge,1.139,-depth-.042,.059,.216,.019,p.zinc);
  }
  fbox("metal",fa,u,h+.049,-depth/2,w+.176,.098,depth+.076,p.edge);
  fbox("metal",fa,u,h+.096,.048,w+.208,.026,.098,p.zinc);
  fbox("metal",fa,u,.009,-depth/2,w,.018,depth+.15,"#787468");
  for(const z of [-depth+.012,-.037,.053])
    fbox("metal",fa,u,.019,z,w-.05,.005,.017,p.seal);
}

// Draw in the original 512 x 1024 coordinates so the mineral rings and
// streaks stay in place when rasterized for Old Town's 2.2 m shop windows.
function terminalCasementTexture(width){
  const map=canvasTex(width,1024,(g,w,h)=>{
    g.save();g.scale(w/512,1);
    g.save();g.scale(2,2);terminalGlaze(g,256,h/2);g.restore();
    const random=rng32(1860);
    for(let i=0;i<1700;i++){
      const x=512*random(),y=h*(1-random()**2),a=random()*6.28;
      g.beginPath();g.ellipse(x,y,.5+random()*2,1+random()*3,0,a,a+1+3*random());
      g.strokeStyle=i%2?'#dfddc656':'#38342d3c';g.lineWidth=.75;g.stroke();
    }
    g.restore();
  });
  map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
  SHARED_TEX.add(map);
  return map;
}

function terminalCasementMaterials(){
  if(!MAT.ferroCasement){
    MAT.ferroCasement=std({transparent:true,opacity:.265,
      roughness:.19,metalness:.14,side:THREE.DoubleSide,depthWrite:false});
    const sheet=MAT.ferroCasement,compile=sheet.onBeforeCompile,cache=sheet.customProgramCacheKey;
    const maps=new Map();
    sheet.userData.prepareGlass=()=>{
      const width=MAPID===0?1152:512;
      if(!maps.has(width))maps.set(width,terminalCasementTexture(width));
      sheet.map=sheet.emissiveMap=maps.get(width);
    };
    sheet.emissive.setRGB(.24,.28,.31);
    // The physical sheet has only one surface. Keep its reflection legible
    // along the reveal, but don't let a head-on sun glint occlude the room.
    sheet.metalness=0;
    sheet.customProgramCacheKey=()=>cache.call(sheet)+'|casement';
    sheet.onBeforeCompile=(sh,r)=>{
      compile.call(sheet,sh,r);
      // The same glass batch survives a map change. Read the current map
      // at draw time so old wood glazing never carries over to the sheds.
      sh.uniforms.townGlass={get value(){return MAPID===0?1:0;}};
      sh.fragmentShader='uniform float townGlass;\n'+sh.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float glaze=.04+.96*edge*edge*edge*edge*edge;
        float glint=dot(reflectedLight.directSpecular,vec3(.2126,.7152,.0722));
        reflectedLight.directSpecular/=1.+glint/(.48+glaze*2.);
        diffuseColor.a*=.61+.56*glaze;
        if(townGlass>.5){
          // Accumulated mineral residue near the putty, clear in the centre.
          // Use the sheet's own streaks. No view of a room or street is baked in.
          vec2 border=min(vMapUv,1.-vMapUv);
          float d=min(border.x,border.y);
          float salt=1.-smoothstep(.034,.124,d);
          float streak=clamp(dot(diffuseColor.rgb,vec3(.34,.56,.1)),0.,1.);
          float film=salt*(.42+streak)+.12*streak;
          float sky=clamp(.28-transformDirectionByInverseViewMatrix(normalize(vViewPosition),viewMatrix).y,0.,1.);
          totalEmissiveRadiance+=vec3(.19,.215,.24)*(.14+film+.78*glaze+sky*.32);
          diffuseColor.a=min(.32,diffuseColor.a+.12*film+.025*edge);
        }
      `);
    };
    MAT.ferroMullion=std({metalness:.57,roughness:.36});
    for(const m of [MAT.ferroCasement,MAT.ferroMullion])SHARED_MATS.add(m);
  }
  MAT.ferroCasement.userData.prepareGlass();
  for(const k of ["ferroCasement","ferroMullion"])if(!BK[k])BK[k]=new Batch();
}

// One depth-read-only surface for both indoor and street views. Sheds use
// the same glass with their own rails, hardware and bay widths.
function ferroCasement(f,u,y,w,h,out=-.061,tint="#d8d9d4"){
  if(!BK.ferroCasement)terminalCasementMaterials();
  // On a return visit buildWorld has already seeded batches for cached materials.
  else MAT.ferroCasement.userData.prepareGlass?.();
  const image=MAT.ferroCasement.map.image;
  // terminalPanel insets two texels per edge. Keep the original 2/512 margin.
  const pad=2*(image.width/512-1);
  terminalPanel("ferroCasement",f,u,y,out,w,h,[pad,0,image.width-2*pad,image.height],tint);
}

function terminalOfficeLights(fa,cuts,depth,seed){
  const p=TERMINAL;
  for(const {left,right,bottom,top,door,source} of cuts){
    if(door)continue;
    const w=right-left,h=top-bottom,m=(left+right)/2,y=(bottom+top)/2;
    for(const s of [-1,1]){
      fbox("metal",fa,m,y+s*(h/2+.013),-depth/2,w,.051,depth+.036,p.seal);
      fbox("metal",fa,m,y+s*(h/2+.03),.025,w,.044,.042,p.edge);
      fbox("metal",fa,m+s*w/2,y,-depth/2,.064,h+.032,depth+.026,p.edge);
    }
    fbox("metal",fa,m,bottom-.056,.046,w,.031,.129,"#795945",{rx:.13});
    const count=Math.max(1,Math.round(w/.785)),pitch=w/count;
    for(let j=0;j<count;j++){
      const u=left+(j+.5)*pitch,r=hash3(seed,bottom,j,414);
      if(j){
        const x=left+j*pitch;
        fbox("ferroMullion",fa,x,y,-.061,.045,h+.032,.128,p.edge);
        fbox("ferroMullion",fa,x,y,.009,.026,h+.034,.014,"#67584c");
      }
      FerroOwners.withId(source.i+1,()=>ferroCasement(fa,u,y,pitch-.018,h-.014,-.061,
        r<.42?"#a6b3b8":"#d8c9c0"));
    }
  }
}

function terminalMasonry(fa,room,cuts) {
  freightMaterial("ferroMasonry",1024,1024,terminalElevation,.27,.01,.89);
  const mat=MAT.ferroMasonry;
  if(!mat.emissiveMap) {
    mat.emissiveMap=canvasTex(512,512,(g,w,h)=>terminalElevation(g,w,h,true));
    mat.emissive.setRGB(.398,.302,.249);
    SHARED_TEX.add(mat.emissiveMap);
  }
  // Cut apertures into the colour and lighting atlas, preserving the
  // continuity of every seam across both the lintel and its side piers.
  const side=fa.W/2;
  function slab(x0,x1,y0,y1) {
    if(x1-x0<.0001||y1-y0<.0001)return;
    if(room){
      // The outer elevation covers the corner seam. Stop the inner return
      // against the perpendicular wall, leaving no overlapping box faces.
      const t=room.thickness,margin=fa.nz?t:0;
      const a=Math.max(x0,-side+margin),b=Math.min(x1,side-margin);
      if(b>a)fbox("conc",fa,(a+b)/2,(y0+y1)/2,-(t+.004)/2,
        b-a,y1-y0,t-.004,"#c5bfae",{tu:2.08,segH:Math.ceil((y1-y0)/.7)});
    }
    const geo=new THREE.PlaneGeometry(x1-x0,y1-y0), uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=(x0+(x1-x0)*uv.getX(i)+side)/fa.W;
      const v=(y0+(y1-y0)*uv.getY(i))/9;
      uv.setXY(i,(fa.W===6?0:.5)+.002+u*.496,.002+.996*v);
    }
    fput("ferroMasonry",geo,fa,(x0+x1)/2,(y0+y1)/2,0,"#ffffff");
  }
  if(room?.roof){
    // Match the removable wall pieces exactly. At the two short edges
    // continue only the outer finish across the perpendicular corner seam.
    const a=fa.nx?"z":"x",sign=fa.nx?fa.tz:fa.tx,origin=fa.nx?fa.cz:fa.cx;
    const rim=side-(fa.nz?room.thickness:0);
    for(const p of room.parts){
      if(p.role!=="wall" || p.face!==fa.id)continue;
      const lo=(p[a+"0"]-origin)*sign,hi=(p[a+"1"]-origin)*sign;
      const left=Math.min(lo,hi),right=Math.max(lo,hi);
      FerroOwners.withId(p.i+1,()=>slab(left<=-rim+.0001?-side:left,
        right>=rim-.0001?side:right,p.y0,p.h));
    }
    for(const s of [-1,1]){
      const x=fa.cx+fa.tx*s*side/2,z=fa.cz+fa.tz*s*side/2;
      FerroOwners.withId(FerroOwners.at(x,room.box.h,z),()=>
        slab(s<0?-side:0,s<0?0:side,room.ceiling,room.box.h));
    }
    return;
  }
  if(room){
    const rows=[...new Set([0,room.box.h,...cuts.flatMap(c=>[c.bottom,c.top])])].sort((a,b)=>a-b);
    for(let i=1;i<rows.length;i++){
      const lo=rows[i-1],hi=rows[i],y=(lo+hi)/2;
      let x=-side;
      for(const c of cuts){
        if(c.bottom>=y||c.top<=y)continue;
        slab(x,c.left,lo,hi);
        x=c.right;
      }
      slab(x,side,lo,hi);
    }
    return;
  }
  let last=0;
  for(let k=0;k<3;k++){
    const {left,right,y}=terminalSpan(fa.W,k);
    slab(-side,side,last,y-.689);
    slab(-side,left,y-.689,y+.689);
    slab(right,side,y-.689,y+.689);
    last=y+.689;
  }
  slab(-side,side,last,9);
}

function terminalGlaze(g,w,h) {
  const rand=rng32(34361);
  const grad=g.createLinearGradient(0,0,0,h);
  for(const [k,v] of [[0,"#415064"],[.42,"#b8907a"],[.7,"#545666"],[1,"#242a31"]])grad.addColorStop(k,v);
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let j=0;j<1450;j++){
    const i=rand()*w,y=rand()*h;
    g.fillStyle=rgba(172,164,134,rand()*.16);
    g.fillRect(i,y,rand()*2+1,rand()**3*140+1);
  }
  for(const [x0,y0,x1,y1] of [[0,0,16,0],[w,0,w-16,0],[0,0,0,30],[0,h,0,h-25]]){
    const edge=g.createLinearGradient(x0,y0,x1,y1);
    edge.addColorStop(0,"#211913da");edge.addColorStop(1,"#100e0c00");
    g.fillStyle=edge;g.fillRect(0,0,w,h);
  }
}

// Back wall of a working office. Warm pools on the partition fall from
// individual ceiling fixtures. Solid shelves and files sit in front.
function terminalPartition(g,w,h) {
  const rand=rng32(8901);
  g.fillStyle="#71604e";g.fillRect(0,0,w,h);
  for(let i=0;i<2;i++){
    const x=(.25+.5*i)*w;
    const falloff=g.createRadialGradient(x,0,5,x,0,.82*h);
    falloff.addColorStop(0,"#f3d095");falloff.addColorStop(1,"#a5713900");
    g.fillStyle=falloff;g.fillRect(0,0,w,h);
    g.fillStyle="#383834";g.fillRect(i*w*.5,0,4,h);
  }
  g.fillStyle="#383333";g.fillRect(0,0,w,13);
  g.fillStyle="#504940";g.fillRect(0,178,w,78);
  g.fillStyle="#513e2c";g.fillRect(82,84,111,92);
  g.fillStyle="#916342";g.fillRect(87,89,101,80);
  for(let i=0;i<9;i++){
    const x=96+rand()*65,y=91+rand()*41;
    g.fillStyle=i%3?"#d8c5a4":"#bc9956";g.fillRect(x,y,18,32);
    g.fillStyle="#6d4e40";g.fillRect(x+3,y+6,12,3);
  }
  g.fillStyle="#3b322c";g.fillRect(263,105,111,6);
  for(let j=0;j<12;j++){
    const x=272+7*j;
    g.fillStyle=["#574540","#ad8a68","#424946"][j%3];g.fillRect(x,71,6,34);
    g.fillStyle="#d2c09c";g.fillRect(x+1,75,4,5);
  }
}

// Older replays and unmodified hosts retain their original backed recesses.
function terminalOfficeBay(fa,floor,seed) {
  freightMaterial("ferroGlaze",256,512,terminalGlaze,0,.16,.28);
  const mat=MAT.ferroGlaze;
  if(!mat.transparent){
    mat.transparent=true;mat.opacity=.455;mat.depthWrite=false;
    mat.emissiveMap=mat.map;mat.emissive.setRGB(.323,.384,.422);
  }
  freightMaterial("ferroInterior",512,256,terminalPartition,0,0,.86);
  const rear=MAT.ferroInterior;
  if(!rear.emissiveMap){
    rear.emissiveMap=rear.map;rear.emissive.setRGB(.288,.246,.214);
  }
  const {left,right,n,y}=terminalSpan(fa.W,floor);
  const w=right-left,m=(right+left)/2,pitch=w/n;
  const p=TERMINAL, lit=fa.W===6||floor===1||hash3(seed,floor,2,91)>.623;
  // Masonry reveals, sill pan and rolled steel beads.
  fbox("plain",fa,m,y,-1.12,w+.18,1.68,.11,lit?"#524639":"#18232d");
  if(lit){
    // Change the visible part of the partition with the storey. The
    // shallow office below has files and a long desk behind its glazing.
    const slice=[[0,0,282,256],[0,0,512,256],[202,0,310,256]][floor];
    terminalPanel("ferroInterior",fa,m,y,-1.052,w,1.351,slice);
    if(!floor)fbox("planks",fa,m,y-.367,-.62,w-.079,.046,.487,"#c5b295",{tu:1.82});
  }
  for(const s of [-1,1]){
    fbox("conc",fa,m,y+s*.735,-.54,w+.17,.117,1.137,lit?"#918778":"#586067",{tu:1.82});
    fbox("conc",fa,m+s*(w*.5+.045),y,-.54,.094,1.472,1.137,"#88867e",{tu:1.25});
    fbox("metal",fa,m,y+s*.683,-.074,w+.057,.087,.129,p.seal);
    fbox("metal",fa,m+s*w*.5,y,-.081,.076,1.416,.113,p.edge);
  }
  fbox("metal",fa,m,y-.712,.031,w+.132,.043,.134,"#644a39",{rx:.14});
  for(let j=0;j<n;j++){
    const u=left+(j+.5)*pitch;
    const r=hash3(seed,floor,j,42);
    terminalPanel("ferroGlaze",fa,u,y,-.096,pitch-.021,1.31,[0,0,256,512],
      r<.42?"#a6b3b8":"#d8c9c0");
    if(j)fbox("metal",fa,u-pitch*.5,y,-.068,.043,1.371,.108,"#453c35");
    if(lit&&j%3===1){
      const z=-.365-r*.319;
      fbox("metal",fa,u,y+.617,z,.834,.122,.332,p.zinc);
      fbox("lamp",fa,u,y+.541,z,.784,.014,.281,"#ffe6b8");
      fbox("metal",fa,u,y+.527,z,.782,.022,.016,p.zinc);
    }
    if(r>.42){
      const height=.235+r*.219;
      fbox("metal",fa,u,y-.66+height*.5,-.743,pitch*.846,height,.287,r>.79?"#393935":"#232d33");
      fbox("plain",fa,u,y-.737+height,-.592,.2,.047,.015,"#827663");
    }
    if(floor&&r<.205){
      // Tilted aluminium blind slats just inside the glass.
      const drop=Math.floor(4+36*r);
      for(let k=0;k<drop;k++)
        fbox("metal",fa,u,y+.589-k*.057,-.187,pitch-.057,.008,.067,"#ada892",{rx:.514});
      fbox("metal",fa,u,y+.61-drop*.057,-.19,pitch-.052,.033,.047,p.zinc);
    }
    if(!floor&&r<.42){
      fbox("metal",fa,u,y-.612,-.658,pitch*.94,.064,.393,"#937e63");
      for(let q=0;q<4;q++){
        fbox("plain",fa,u-.144+q*.067,y-.456,-.676,.062,.273,.146,
             ["#725641","#364542","#805748","#625744"][q]);
      }
    }
    if(j%4===1)fbox("plain",fa,u,y,-.841,.064,1.335,.475,"#685a51");
  }
}

function terminalPlant(fa) {
  const p=TERMINAL;
  const u=fa.W/2-.263;
  fput("metal",new THREE.CylinderGeometry(.047,.055,8.917,10),fa,u,4.521,.076,"#696661");
  for(const y of [.325,2.6,4.56,7,8.5]){
    fbox("metal",fa,u,y,.072,.156,.052,.14,"#454442");
    fput("metal",new THREE.CylinderGeometry(.065,.065,.122,10),fa,u,y+.072,.073,"#545559");
  }
  // One suspended plant unit with pipe chase on each return wall.
  if(fa.W!==7)return;
  fbox("metal",fa,1.66,3.145,.237,1.02,.66,.449,"#a6a393");
  fbox("metal",fa,1.66,3.476,.25,1.079,.028,.51,p.zinc);
  terminalPanel("ferroEnamel",fa,1.539,3.156,.468,.705,.506,[640,384,384,192]);
  for(const x of [1.26,2.045]){
    fbox("metal",fa,x,2.787,.266,.084,.062,.532,p.edge);
    fbox("metal",fa,x,2.872,.047,.088,.582,.068,p.edge);
  }
  for(const y of [3.031,3.111]){
    fbox("metal",fa,2.716,y,.042,1.114,.037,.043,"#6b6257");
    fbox("metal",fa,2.153,y,.138,.042,.043,.233,p.edge);
  }
  fbox("metal",fa,1.962,3.189,.468,.095,.053,.014,"#67352a");
}

// The shallow return pallet leans beneath the dispatch sill. Draw actual
// daylight through the slats and runners. Feet, top and nail heads all
// follow the same rake and stay inside the 23 cm door ironwork envelope.
function terminalSkid(fa,u) {
  const p=TERMINAL;
  const board=(mat,x,y,d,w,h,t,c,o={})=>
    fbox(mat,fa,u+x,y+.075*d,.141-.075*y+d,w,h,t,c,{rx:-.075,tu:1.56,...o});
  for(const x of [-.543,0,.543]){
    board("planks",x,.43,-.04,.121,.86,.027,"#ab9580");
    for(const y of [.063,.419,.798])
      board("ply",x,y,.002,.115,.112,.062,"#c1a387");
    board("ply",x,.428,.044,.117,.856,.027,"#bba38a");
  }
  const tones=["#a69173","#d2b390","#faf0cd","#bfa381","#fce6c2","#decca9"];
  for(let i=0;i<6;i++){
    const y=.067+i*.1446;
    board(i===1||i===4?"ply":"planks",0,y,.068,1.23-(i===3?.04:0),i%5?.098:.128,.023,tones[i],{tu:1.091+i*.227});
    for(const x of [-.552,.017,.537])board("metal",x,y,.08,.013,.013,.004,p.edge);
  }
  board("docket",-.289,.794,.081,.203,.105,.003,"#c3b598",{stretch:true,rz:.032});
  board("metal",.424,.424,.083,.024,.845,.004,"#485651");
  board("metal",.424,.611,.089,.033,.066,.01,p.zinc);
}

// Return-side isolator and strapped conduit on the wide
// concrete pier clear of the opening. The two cable runs meet the plant.
function terminalService(fa) {
  const u=-fa.W*.5+.255,p=TERMINAL;
  fbox("metal",fa,u,1.645,.091,.389,.681,.163,p.edge);
  fbox("metal",fa,u,1.646,.171,.371,.657,.041,"#a2a399");
  fbox("metal",fa,u,2.013,.123,.429,.034,.209,p.zinc,{rx:.058});
  for(const y of [1.42,1.863])fbox("metal",fa,u-.193,y,.169,.034,.089,.035,p.zinc);
  fbox("metal",fa,u+.14,1.617,.198,.031,.123,.023,p.edge);
  for(let i=0;i<4;i++)fbox("metal",fa,u-.028,1.385+i*.028,.197,.211,.011,.014,"#494848",{rx:-.2});
  fbox("metal",fa,u,1.831,.195,.137,.131,.009,"#d4a037",{rz:Math.PI*.25});
  fbox("metal",fa,u,1.834,.201,.021,.078,.006,p.seal);
  fbox("metal",fa,u,1.773,.201,.021,.019,.006,p.seal);
  for(const s of [-1,1]){
    const x=u+s*.071;
    for(const [y,h] of [[.674,1.296],[2.561,1.114]]){
      fput("metal",new THREE.CylinderGeometry(.021,.021,h,7),fa,x,y,.063,s>0?"#717b75":"#595b59");
    }
    for(const y of [1.286,2.056,3.067]){
      fput("metal",new THREE.CylinderGeometry(.031,.031,.056,7),fa,x,y,.063,p.edge);
    }
  }
  fbox("metal",fa,-1.06,3.097,.063,4.572,.033,.037,"#707671");
  for(const y of [.225,.813,2.572])fbox("metal",fa,u,y,.061,.219,.027,.103,p.zinc);
}

// Vary the height, bend and fall of individual drain-edge reeds without
// calling the map generator's random stream or adding a foliage material.
function terminalSedge(fa,u,length,height,out=.104) {
  const rand=rng32(Math.floor(hash3(fa.cx,fa.cz,u,271)*4294967295));
  const blades=[[],[],[]];
  for(let i=0;i<Math.ceil(length*35);i++){
    const t=rand()-.5,x=t*length,z=out+(rand()-.5)*.089;
    const h=height*(.17+.84*rand())*(1-t*t*2.36);
    const w=.005+rand()*.017,dx=(rand()-.5)*Math.min(h*1.181,.247),dz=(rand()-.25)*Math.min(.104,h*.65);
    // Rounded dock leaves grow along the sheltered base of the reeds.
    const dock=i%4===0, tip=dock?h*.76:h;
    const mx=x+dx*.287,mz=z+dz*.334,my=tip*.63,fan=Math.min(tip*.238,w*(dock?2.4:1));
    const P=blades[dock?2:Math.floor(rand()*3)], root=Math.min(w,fan*.72);
    P.push(x-root,0,z,x+root,0,z,mx+fan,my,mz,mx-fan,my,mz,x+dx,tip,z+dz);
  }
  for(let i=0;i<blades.length;i++){
    if(!blades[i].length)continue;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(blades[i],3));
    const index=[];
    for(let n=0;n<geo.attributes.position.count;n+=5)index.push(n,n+1,n+2,n,n+2,n+3,n+3,n+2,n+4);
    geo.setIndex(index);
    geo.computeVertexNormals();
    fput("leaf",geo,fa,u,.002,0,["#7c9a3a","#c8ae5d","#58803a"][i]);
  }
}

function office(b) {
  const room=floorplan.rooms.get(b.i);
  return ferroAssembly(room,()=>terminalOffice(b,room));
}

function terminalOffice(b,room) {
  terminalMaterials();
  packingMaterials();
  const p=TERMINAL,{w,d,cx,cz,h}=b,dispatch=cx<0?0:1;
  if(room){
    terminalCasementMaterials();
    buildFerroRoom(room);
  }else{
    // Hosts and older recordings still use the sealed office.
    box("conc",w-2.47,h,d-2.47,cx,h/2,cz,"#514e47",{tu:2.75,ao:true,segH:16});
    box("conc",w-.032,.222,d-.032,cx,h-.112,cz,p.concrete,{tu:1.677});
  }
  for(const fa of facesOf(b)){
    const seed = Math.floor(hash3(fa.cx,0,fa.cz,83)*64);
    const door=room?.doors.find(d=>d.face===fa.id);
    if(!door&&!exposed(...fpoint(fa,0,.7))){
      if(room)terminalMasonry(fa,room,[]);
      else fbox("conc",fa,0,h*.5,-.043,fa.W,h,.085,"#aaa99f",{tu:3.75,ao:true});
      continue;
    }
    const cuts=room?terminalOfficeCuts(fa,room):null;
    terminalMasonry(fa,room,cuts);
    if(door)terminalOfficeJamb(fa,door,room.thickness);
    if(fa.W===6){
      terminalEntrance(fa,dispatch,door);
      terminalSkid(fa,dispatch?1.068:1.506);
      terminalSedge(fa,2.516,.627,.366,.154);
      terminalSedge(fa,.379,.647,.165,.146);
    }else{
      terminalService(fa);
      terminalSedge(fa,3.073,.637,.464,.174);
      terminalSedge(fa,1.875,1.363,.226);
      terminalSedge(fa,-2.738,.746,.334);
    }
    if(room)terminalOfficeLights(fa,cuts,room.thickness,seed);
    else for(let k=0;k<3;k++)terminalOfficeBay(fa,k,seed);
    terminalPlant(fa);
    if(fa.W===7)yardLamp(fa,-2.3,3.315);
  }
  terminalOfficeRoof(b,room);
  const sign=-Math.sign(cz);
  const clock=FerroOwners.at(cx-2.005*sign,7.711,cz+sign*d/2);
  FerroOwners.withId(clock,()=>terminalBeacon(b,dispatch===1));
}

function terminalOfficeRoof(b,room){
  const p=TERMINAL,{w,d,cx,cz,h}=b;
  // Roof plant and aviation beacon use the same extents as the old mast.
  for(const tile of room?.roofs??[b]){
    const layer=(m,margin,H,Y,c,o)=>{
      const x0=tile.x0-(tile.x0===b.x0?margin:0),x1=tile.x1+(tile.x1===b.x1?margin:0);
      const z0=tile.z0-(tile.z0===b.z0?margin:0),z1=tile.z1+(tile.z1===b.z1?margin:0);
      box(m,x1-x0,H,z1-z0,(x0+x1)*.5,Y,(z0+z1)*.5,c,o);
    };
    FerroOwners.withId(tile.i+1,()=>{
      layer("metal",.032,.066,h-.012,p.lacquer);
      layer("conc",.023,.445,h+.229,p.concrete,{tu:2.5});
      layer("metal",.075,.073,h+.469,p.lacquer);
    });
  }
  // Tie-off brackets on the parapet retain the roof conductor.
  for(const s of [-1,1]){
    const z=cz+s*(d*.5-.036);
    const halves=room?.roofs?2:1,length=(w-.244)/halves;
    for(let j=0;j<halves;j++)
      box("metal",length,.023,.024,cx+length*(j-(halves-1)/2),h+.613,z,p.zinc);
    for(const i of [-1,0,1]){
      const x=cx+i*(w*.5-.146);
      box("metal",.072,.141,.079,x,h+.561,z,p.edge);
      box("metal",.11,.049,.112,x,h+.64,z,"#624937");
    }
  }
  for(let i=-1;i<=1;i++){
    const x=cx+i*1.68;
    box("metal",1.258,.808,.998,x,h+.405,cz-1.5,p.zinc);
    box("metal",1.296,.084,1.038,x,h+.85,cz-1.5,p.edge);
    for(const s of [-1,1]){
      const f=face("plant",x,cz-1.5+s*.503,0,s,1.19);
      terminalPanel("ferroEnamel",f,0,h+.535,.01,1.166,.453,[640,384,384,192]);
    }
  }
  put("metal",new THREE.CylinderGeometry(.04,.055,4,7),cx+1.5,h+2,cz+1.5,p.zinc);
  for(const y of [2.16,3.45])box("metal",.796,.06,.06,cx+1.5,h+y,cz+1.5,p.edge);
  LAMPS.push([cx+1.5,h+4.05,cz+1.5,.8]);
  box("lamp",.12,.12,.12,cx+1.5,h+4.05,cz+1.5,"#ff5040");
}

function terminalShutter(g,w,h) {
  const rand=rng32(417391);
  for(let y=0;y<h;y+=16) {
    const v=222+rand()*28;
    g.fillStyle=rgba(v,v,v);g.fillRect(0,y,w,16);
    g.fillStyle="#625743";g.fillRect(0,y,w,2);
    g.fillStyle="#a29d8e";g.fillRect(0,y+2,w,1);
    g.fillStyle="#ffffff";g.fillRect(0,y+14,w,2);
    for(const x of [17,w-19]){
      g.fillStyle="#55595b";g.fillRect(x,y+6,2,3);
    }
  }
  for(let i=0;i<1700;i++) {
    const x=rand()*w,y=h*(1-rand()**2);
    g.fillStyle=i%3?"#65422753":"#fff9da99";
    g.fillRect(x,y,1+rand()**3*17,.5+rand());
  }
  // Contact shade where slats enter the tracks and roll over the drum.
  for(const [x,y,a,b] of [[0,0,36,0],[w,0,w-36,0],[0,0,0,78],[0,h,0,h-39]]){
    const grad=g.createLinearGradient(x,y,a,b);
    grad.addColorStop(0,"#1c1c1bec");grad.addColorStop(1,"#18171400");
    g.fillStyle=grad;g.fillRect(0,0,w,h);
  }
}

function rollerDoor(fa,S,number,open=0) {
  const p=TERMINAL;
  freightMaterial("ferroRoll",512,512,terminalShutter,.32,.14,.66);
  // Falloff from the service lamp catches the upper bevel of each slat.
  // Store the bounce on the existing shutter atlas with no extra draw.
  const roll=MAT.ferroRoll;
  if(!roll.emissiveMap){
    roll.emissiveMap=canvasTex(256,256,(g,w,h)=>{
      const pool=g.createRadialGradient(w*.5,-24,8,w*.5,-24,169);
      pool.addColorStop(0,"#ffe6ba");pool.addColorStop(.4,"#c49058");
      pool.addColorStop(.86,"#452016");pool.addColorStop(1,"#000000");
      g.fillStyle=pool;g.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=8){
        g.fillStyle="#0d0b0a9c";g.fillRect(0,y,w,1);
        g.fillStyle="#0d0b0a33";g.fillRect(0,y+1,w,1);
      }
      const occlusion=g.createLinearGradient(0,0,0,h);
      occlusion.addColorStop(0,"#000000");
      occlusion.addColorStop(.17,"#00000000");
      g.fillStyle=occlusion;g.fillRect(0,0,w,h);
    });
    roll.emissive.setRGB(.185,.155,.108);
    SHARED_TEX.add(roll.emissiveMap);
  }
  fbox("ferroRoll",fa,0,(3.9+open)/2,.044,3.61,3.9-open,.057,S.door,{stretch:true});
  fbox("metal",fa,0,4.12,.201,3.946,.447,.401,p.edge);
  fbox("metal",fa,0,4.129,.382,3.814,.346,.079,S.trim);
  fbox("metal",fa,0,3.912,.372,3.993,.054,.169,p.zinc);
  fbox("metal",fa,0,open+.086,.087,3.603,.131,.069,p.edge);
  fbox("metal",fa,0,open+.147,.123,3.586,.036,.013,p.zinc);
  for(const s of [-1,1]){
    fbox("metal",fa,s*1.86,1.954,.079,.155,3.908,.162,p.edge);
    fbox("metal",fa,s*1.891,1.95,.165,.043,3.908,.022,p.zinc);
    fbox("metal",fa,s*1.939,4.137,.231,.121,.493,.438,p.zinc);
    fbox("metal",fa,s*1.251,open+.368,.089,.292,.086,.072,p.zinc);
    fbox("plain",fa,s*1.251,open+.377,.128,.165,.043,.011,p.seal);
    fbox("hazard",fa,s*2.25,.565,.157,.166,1.128,.178,"#e0bb6e",{tu:.6});
    fbox("metal",fa,s*2.25,1.123,.159,.173,.038,.189,p.edge);
  }
  if(number>=0) {
    terminalCallBox(fa,2.114,4.087);
    fbox("metal",fa,2.018,4.087,.095,.244,.041,.051,p.zinc);
    fbox("metal",fa,-2.535,3.523,.058,.947,.947,.107,p.edge);
    terminalPanel("ferroEnamel",fa,-2.535,3.523,.117,.882,.882,
                  [(number%8)*128,768+(number>>3)*128,128,128]);
    terminalPanel("ferroEnamel",fa,0,4.124,.424,.856,.291,[640,384,384,192]);
    for(const s of [-1,1]){
      fbox("metal",fa,s*1.641,4.128,.411,.118,.329,.034,p.zinc);
      fbox("plain",fa,s*1.641,4.135,.434,.056,.108,.017,p.seal);
      fbox("lamp",fa,s*1.641,4.147,.447,.036,.029,.013,s<0?"#f77941":"#ffcc67");
    }
  }
  yardLamp(fa,0,4.7);
}

function terminalGable(fa,h,S) {
  for(const s of [-1,1]){
    const u=s*(fa.W/2-.064);
    fbox("metal",fa,u,h*.5,.033,.126,h,.091,S.trim);
    fbox("metal",fa,s*(fa.W*.25+.175),h+fa.W*.05-.035,.206,
         Math.hypot(fa.W*.5+.35,fa.W*.1+.07),.111,.071,S.trim,
         {rz:-s*Math.atan(.2)});
  }
}

function shed(b,S,onlyFace) {
  const room=floorplan.rooms.get(b.i);
  return ferroAssembly(room,()=>terminalShed(b,S,onlyFace,room));
}

function terminalShed(b,S,onlyFace,room) {
  terminalMaterials();
  const w=b.x1-b.x0, d=b.z1-b.z0, cx=(b.x0+b.x1)/2, cz=(b.z0+b.z1)/2, h=b.h;
  const ridgeX=w>=d, rise=Math.min(w,d)*.1;
  if(room){
    buildFerroRoom(room,S);
    for(const fa of facesOf(b))ferroShedOpenings(room,fa,S);
  }else{
    box("ferroSkin",w,h,d,cx,h/2,cz,S.wall,{tu:2,ao:true,segH:Math.ceil(h/.6)});
    box("conc",w+.08,.9,d+.08,cx,.45,cz,"#a8a59e",{tu:3,ao:true,segH:2});
    box("metal",w+.099,.058,d+.097,cx,.906,cz,S.trim);
    box("plain",w+.14,.278,d+.14,cx,h-.139,cz,S.trim);
  }
  if(room?.roofs)ferroGableSheets(room,ridgeX,rise,S);
  else FerroOwners.withId(room?.roof?.i+1,()=>
    gableRoof(b.x0,b.x1,b.z0,b.z1,h,ridgeX,rise,.35,S.wall,"corr",S.roof,"ferroSkin"));
  // Number the four walls of each loading hall together. Small workshops
  // and the buildings outside the fence have no berth identifier.
  let firstBay=0;
  if(!onlyFace)for(let i=0;i<b.i;i++){
    const q=WORLD_BOXES[i];
    if(q.kind===2&&q.h<9&&Math.max(q.w,q.d)>=8)firstBay+=4;
  }
  for (const [side,fa] of facesOf(b).entries()) {
    if((onlyFace&&fa.id!==onlyFace)||fa.W<3)continue;
    const mid=exposed(...fpoint(fa,0,.7));
    const bay=mid&&fa.W>=8, seed=Math.floor(hash3(fa.cx,h,fa.cz,23)*31);
    const entry=room?.doors.find(d=>d.face===fa.id);
    if(bay)rollerDoor(fa,S,onlyFace?-1:(firstBay+side)%16,entry?entry.height+.086:0);
    const gable=ridgeX?!!fa.nx:!!fa.nz;
    if(bay){
      terminalSedge(fa,-2.549,.56,.217,.137);
      if(seed%3!==0)terminalSedge(fa,2.678,.863,.324,.137);
    }
    if(gable) terminalGable(fa,h,S);
    else {
      fbox("metal",fa,0,h-.136,.327,fa.W+.416,.164,.13,S.trim);
      for(const s of [-1,1])fbox("metal",fa,s*(fa.W/2-.064),h*.5,.033,.126,h,.091,S.trim);
    }
    // Keep exactly the old random choices for personnel entries, company
    // nameboards and downpipes. Glazing and mount details use position hashes.
    const n=Math.max(1,Math.floor(fa.W/3.2)), pitch=fa.W/n;
    for(let i=0;i<n;i++){
      const u=-fa.W/2+pitch*(i+.5);
      if(!exposed(...fpoint(fa,u,.7)))continue;
      if(!room&&h>5.5)terminalWindow(fa,u,h-1.804,pitch-.814,.904,seed+i*8);
      const serviceDoor=Math.abs(u)>2.6 && RND()<.3;
      if(room && entry && bay && Math.abs(u)>2.7){
        ferroDockGear(fa,u);
      }else if(serviceDoor){
        terminalDoor(fa,u,false);
        fbox("metal",fa,u,2.465,.396,1.439,.101,.787,S.trim);
        fbox("metal",fa,u,2.466,.802,1.442,.083,.041,TERMINAL.zinc);
        yardLamp(fa,u,2.8);
      }else if(!onlyFace&&Math.abs(u)>2.8){
        fbox("metal",fa,u,2.333,.063,1.342,.699,.12,TERMINAL.edge);
        terminalPanel("ferroEnamel",fa,u,2.333,.127,1.275,.634,[640,384,384,192]);
      }
    }
    if(bay&&RND()<.6){
      const style=Math.floor(RND()*4);
      terminalBoard(fa,0,h-.759,.147,4.268,.803,onlyFace?style+4:style+2);
    }
    if(RND()<.5){
      const u=(RND()<.5?-1:1)*(fa.W/2-.218);
      if(exposed(...fpoint(fa,u,.7))){
        fput("metal",new THREE.CylinderGeometry(.068,.068,h,8),fa,u,h/2,.105,"#596464");
        for(const y of [.69,2.45,h-.357])
          fbox("metal",fa,u,y,.09,.183,.071,.204,TERMINAL.zinc);
      }
    }
  }
  for(let k=0;k<Math.floor(Math.max(w,d)/5);k++){
    const x=ridgeX?b.x0+2+k*5:cx, z=ridgeX?cz:b.z0+2+k*5;
    put("metal",new THREE.CylinderGeometry(.28,.28,.731,10),x,h+rise+.289,z,"#8a8e90");
    put("metal",new THREE.ConeGeometry(.42,.236,10),x,h+rise+.75,z,"#7a7e80");
  }
}

// Four roof sections share one ridge and the same UV datum as gableRoof.
// The triangular return and ridge web are backface culled while neighbouring
// sections are in place. They close the open cut after one panel is lost.
function ferroGableSheets(room,ridgeX,rise,S){
  const b=room.box,h=b.h,half=(ridgeX?b.d:b.w)*.5;
  const A=ridgeX?b.cx:b.cz,B=ridgeX?b.cz:b.cx;
  const slope=rise/half,ov=.35,ey=h-slope*ov;
  const v=(a,y,c)=>ridgeX?new THREE.Vector3(a,y,c):new THREE.Vector3(c,y,a);
  const at=(a,y,d)=>v(a,y,B+d);
  function surface(m,points,normal,uv,tint){
    const g=new THREE.BufferGeometry().setFromPoints(points);
    const n=new THREE.Vector3().subVectors(points[1],points[0])
      .cross(new THREE.Vector3().subVectors(points[2],points[0]));
    const idx=points.length===4?[0,1,2,0,2,3]:[0,1,2];
    g.setIndex(n.dot(normal)<0?idx.reverse():idx);
    g.setAttribute("uv",new THREE.Float32BufferAttribute(points.flatMap(uv),2));
    g.computeVertexNormals();
    put(m,g,0,0,0,tint);
  }
  for(const tile of room.roofs)FerroOwners.withId(tile.i+1,()=>{
    const sign=(ridgeX?tile.z0:tile.x0)>=B?1:-1;
    const end=(ridgeX?tile.x0:tile.z0)>=A?1:-1;
    const edge=A+end*(ridgeX?b.w:b.d)/2,to=edge+end*ov*.6;
    const eave=sign*(half+ov);
    surface("corr",[at(A,ey,eave),at(to,ey,eave),at(to,h+rise,0),at(A,h+rise,0)],
      v(0,1,sign),p=>[(ridgeX?p.x:p.z)/2,Math.hypot((ridgeX?p.z:p.x)-B-eave,p.y-ey)/3],S.roof);
    for(const a of [A,edge])
      surface("ferroSkin",[at(a,h,sign*half),at(a,h,0),at(a,h+rise,0)],
        v(a===A?-end:end,0,0),p=>[(ridgeX?p.z:p.x)/3,p.y/3],a===A?S.trim:S.wall);
    surface("ferroSkin",[at(A,h,0),at(edge,h,0),at(edge,h+rise,0),at(A,h+rise,0)],
      v(0,0,-sign),p=>[(ridgeX?p.x:p.z)/3,p.y/3],S.trim);
  });
}
