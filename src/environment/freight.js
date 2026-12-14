// Ferro Yard. Visuals consume the existing simulation boxes unchanged. Only
// this map uses a gantry and freight containers. Keep their material cache
// between visits, but always append geometry to this build's Batch instances.
function freightMaterial(key, w, h, paint, relief, metalness, roughness, lighting) {
  if (!MAT[key]) {
    const map = canvasTex(w, h, paint);
    if (relief) RELIEF_OF.set(map, relief);
    const material = std({ map, metalness, roughness }, lighting);
    MAT[key] = material;
    SHARED_MATS.add(material);
    SHARED_TEX.add(map);
  }
  if (!BK[key]) BK[key] = new Batch();
}

// The playable gantry follows the four native rail legs and their beam boxes.
// Braces, walkways and the trolley stay above the original spreader clearance.
const GANTRY_PAINT = "#b98739", GANTRY_EDGE = "#daab5c", GANTRY_STEEL = "#3a4041";
function gantryMaterials() {
  if (BK.gantryFinish && BK.gantryPlate) return;
  const rand=rng32(81021);
  freightMaterial("gantryFinish", 256, 512, (g, w, h) => {
    g.fillStyle="#fbf9f6";g.fillRect(0,0,w,h);
    for(let i=0;i<120;i++){
      const y=rand()*h,len=16+rand()**2*132;
      const stain=g.createLinearGradient(0,y,0,y+len);
      stain.addColorStop(0,"#762a1730");stain.addColorStop(1,"#70381100");
      g.fillStyle=stain;g.fillRect(rand()*w,y,1+rand()**4*13,len);
    }
    for(let i=0;i<720;i++){
      g.fillStyle=i%4?"#5941352c":"#62443365";
      g.fillRect(rand()*w,rand()*h,.6+rand()**5*9,1+rand());
    }
  }, .23, .12, .73);
  freightMaterial("gantryPlate", 512, 64, (g, w, h) => {
    g.fillStyle="#24373b";g.fillRect(0,0,w,h);
    g.fillStyle="#e8c582";g.fillRect(208,4,300,56);
    g.font="900 51px sans-serif";g.fillStyle="#fff2ce";g.fillText("FERRO",15,51,178);
    g.fillStyle="#192427";g.fillText("SWL  40 t",233,51,252);
    for(let i=0;i<420;i++){
      g.fillStyle=i%2?"#2a191524":"#f9eacf1f";g.fillRect(rand()*w,rand()*h,1+rand()*6,1.6);
    }
  }, 0, .09, .71);
}
function craneLeg(b) {
  gantryMaterials();
  const x = b.cx, z = b.cz, h = b.h;
  box("gantryFinish", .55, h-.32, .60, x, (h+.32)/2, z, GANTRY_PAINT, {ao:true,tu:1.2,tv:3});
  for (const s of [-1,1]) {
    box("gantryFinish", .60, h-1.45, .055, x, (h+1.45)/2, z+s*.275, GANTRY_EDGE,{tu:1.2,tv:3});
    put("metal", new THREE.CylinderGeometry(.145,.145,.50,12),
        x,.19,z+s*.157,GANTRY_STEEL,{rz:Math.PI/2});
  }
  box("metal", .595,.31,.612,x,.455,z,"#444748");
  for (const side of [-1, 1]) {
    box("metal", .012, .185, .515, x+side*.298, .43, z, "#626365");
    for (const end of [-1, 1]) {
      put("metal", new THREE.CylinderGeometry(.042,.042,.023,6),
          x+side*.305,.43,z+end*.19,"#998a77",{rz:Math.PI/2});
    }
  }
  box("hazard", .604,.84,.607,x,1.05,z,"#e3c480",{tu:.58});
  for (const y of [1.5,5.15,h-.12]) box("metal", .618,.10,.62,x,y,z,"#695844");
  // A knee brace on each axis transfers the girder into the rail column.
  const knee = new THREE.Vector3(x,h-2.05,z);
  seg("plain",knee,new THREE.Vector3(x,h,z-Math.sign(z)*2.25),.24,GANTRY_PAINT);
  seg("plain",knee,new THREE.Vector3(x-Math.sign(x)*2.05,h+.88,z),.23,GANTRY_PAINT);
}
function craneBeam(b) {
  gantryMaterials();
  const x=b.cx, z=b.cz, h=b.h-b.y0, alongZ=b.d>b.w;
  box("gantryFinish",b.w,h,b.d,x,b.y0+h/2,z,GANTRY_PAINT,{tu:1.5,tv:1.5});
  if(!alongZ){
    const s=Math.sign(z),face=z+s*(b.d/2+.07);
    box("metal",3.69,.50,.07,x,b.y0+h/2,face,GANTRY_STEEL);
    put("gantryPlate",new THREE.PlaneGeometry(3.62,.45),x,b.y0+h/2,face+s*.04,"#ffffff",{ry:s<0?Math.PI:0});
  }
  box("metal",b.w+.065,.095,b.d+.065,x,b.y0+.0475,z,"#755437");
  box("plain",b.w+.075,.085,b.d+.075,x,b.h-.0425,z,GANTRY_EDGE);
  const bays = alongZ ? 10 : 5;
  for(let i=1;i<bays;i++) {
    const t=i/bays-.5;
    box("plain",alongZ?b.w+.064:.065,h-.14,alongZ?.065:b.d+.064,
        x+(alongZ?0:b.w*t),b.y0+h/2,z+(alongZ?b.d*t:0),"#966733");
  }
  if (alongZ) {
    box("metal",.11,.08,b.d,x,b.h+.04,z,GANTRY_STEEL);
    // Maintenance walkway sits outside the trolley's travel envelope.
    const rail=x+Math.sign(x)*.93;
    box("metal",.58,.09,b.d,x+Math.sign(x)*.65,b.h-.14,z,"#464744");
    for (const y of [.39,.89]) box("metal",.048,.048,b.d,rail,b.h+y,z,GANTRY_EDGE);
    for (let i=0;i<=8;i++) box("metal",.048,1.05,.048,rail,b.h+.38,z+b.d*(i/8-.5),GANTRY_EDGE);
  }
}
function craneHoist() {
  const z=1.5;
  for(const side of [-1,1]) {
    box("plain",9.2,.52,.26,0,10.16,z+side*.58,GANTRY_PAINT);
    box("metal",.8,.34,1.54,side*4,10.05,z,GANTRY_STEEL);
    put("metal",new THREE.CylinderGeometry(.27,.27,1.2,12),0,10.34,z+side*.22,"#525859",{rz:Math.PI/2});
    box("plain",5.8,.27,.22,0,6.78,z+side*.94,GANTRY_PAINT);
    box("hazard",5.83,.14,.24,0,6.61,z+side*.94,"#e2cb8d",{tu:.6});
    box("metal",.25,.27,2.1,side*2.72,6.78,z,"#625342");
    for (const end of [-1,1]) {
      seg("metal",new THREE.Vector3(end*.92,9.15,z+side*.58),
          new THREE.Vector3(end*2.38,6.89,z+side*.94),.048,"#2c3030");
    }
  }
  box("metal",2.3,.83,1.6,0,9.5,z,GANTRY_STEEL);
  for(const s of [-1,1]){
    box("metal",1.23,.50,.075,0,9.5,z+s*.81,"#232728");
    for(let i=-1;i<=1;i++)
      box("metal",1.1,.052,.095,0,9.5+.139*i,z+s*.865,"#999e92");
    for(const k of [-1,1])
      put("metal",new THREE.CylinderGeometry(.245,.245,.20,12),k*.87,9.46,z+s*.80,"#b1915d",{rx:Math.PI/2});
  }
  box("plain",1.38,.2,2,0,6.78,z,"#986e32");
  // Suspended operator cab with four dark glazed faces, sill and sun visor.
  box("plain",1.3,.44,1.43,-2.74,8.54,z,"#ceb98c");
  box("glass",1.28,1.08,1.41,-2.74,9.3,z,"#89a5ab",{stretch:true});
  for(const side of [-1,1]) for(const end of [-1,1])
    box("metal",.07,1.08,.07,-2.74+side*.615,9.3,z+end*.68,GANTRY_STEEL);
  box("plain",1.53,.115,1.68,-2.74,9.87,z,"#e4cc9a");
}

// The distant quayside cranes face across the yard, so the portal bracing,
// cables and gantry heads must read end-on as well as from the rail approach.
function portCrane(cx, cz, col) {
  const coat=mixHex(col,"#645d55",.32), steel="#40484b", ivory="#bdbdb0";
  const point=(x,y,z)=>new THREE.Vector3(cx+x,y,cz+z);
  const brace=(a,b,width,color=coat)=>seg("plain",point(...a),point(...b),width,color);
  const girder=(x,y,z,w,h,d,color=coat)=>box("plain",w,h,d,cx+x,y,cz+z,color);
  for(const s of [-1,1]) {
    for(const t of [-1,1]) {
      girder(s*7,1.25,t*9,2.2,2.5,5.2,steel);
      brace([s*7,2,t*9],[s*6,33,t*6],1.3);
      brace([s*6.55,19,t*7.4],[s*6,32,0],.64);
      brace([s*6.5,21,t*7],[0,32,t*6],.58);
      brace([s*6,33,t*6],[s*6,39,t*1.5],.98);
    }
    girder(0,32.7,s*6,14,1.55,1.45);
    girder(s*6,32.7,0,1.6,1.55,13);
    girder(s*6,38.65,0,1.6,.85,5.25,steel);
    // Paired towers, backstays and two distinct lengths of boom stay.
    brace([-7,41,s*1.45],[-4,54,s*1.45],.78);
    brace([4,41,s*1.45],[-4,54,s*1.45],.66);
    for(const x of [-15,20,47]) brace([-4,53.5,s*1.45],[x,41,s*1.45],.155,steel);
    girder(17.5,39.5,s*1.48,65,.92,.7);
    girder(17.5,41,s*1.48,65,.44,.56);
    for(let i=0;i<13;i++)
      brace([-15+i*5,i%2?41:39.5,s*1.48],[-10+i*5,i%2?39.5:41,s*1.48],.31);
  }
  girder(-4,54,0,1.15,1.2,4.3);
  girder(-10,43,0,7.2,4.3,5.3,ivory);
  girder(-10,45.27,0,7.6,.35,5.65,steel);
  girder(-13.65,43.35,0,.20,1.2,4.5,steel);
  girder(49.7,40.2,0,.72,2.0,3.7);
  // Different parked trolley locations break the repeating skyline.
  const travel = 23 + 11*Math.sin(cz*.14), lift = 23 + 6*Math.cos(cz*.14);
  girder(travel,38.6,0,4.4,1.4,4.6,steel);
  girder(travel-1,37,-1.6,2.4,2.1,1.8,ivory);
  for(const s of [-1,1])
    brace([travel,38,s*1.5],[travel,lift,s*3.4],.12,steel);
  girder(travel,lift,0,2.4,1,8.5,"#ba8739");
  LAMPS.push([cx+50,40,cz,6]);
}

// Freight steel, stamped doors and serial plates share one atlas. Distress uses
// its own seed so entering the yard never changes the surrounding scenery.
function freightAtlas(g) {
  const rng = rng32(0xf3ee7), rect = (x,y,w,h,c) => { g.fillStyle=c; g.fillRect(x,y,w,h); };
  rect(0,0,1024,512,"#2a2b2b");
  for (let i=0; i<24; i++) {
    const x=i*32, c=230+rng()*24;
    rect(x,0,32,320,rgba(c,c,c-2));
    rect(x+12,0,4,320,"#aaa9a6"); rect(x+16,0,12,320,"#ced0d0");
    rect(x+16,0,2,320,"#bcbab7"); rect(x+28,0,4,320,"#fafafa");
  }
  // Pressed twin end doors, recessed panels, rubber seals and hinge leaves.
  for(let j=0;j<2;j++){
    const x=768+128*j;
    rect(x+2,3,124,314,"#e6e7e5");
    for(let i=0;i<5;i++){
      const y=14+i*60;
      rect(x+10,y,108,51,"#ffffff"); rect(x+10,y,108,46,"#777773");
      rect(x+13,y+5,102,41,"#c4c2bf");
      const hx=x+(j?104:0);
      rect(hx,y+17,24,12,"#776b5d"); rect(hx,y+17,24,9,"#e7e2db");
      rect(hx+8,y+19,4,4,"#595553"); rect(hx+16,y+19,4,4,"#595553");
    }
  }
  const shade=g.createLinearGradient(0,0,0,320);
  for(const [t,a] of [[0,.53],[.07,.06],[.43,0],[.88,.12],[1,.49]])shade.addColorStop(t,"rgba(33,23,18,"+a+")");
  rect(0,0,1024,320,shade);
  for(let i=0;i<420;i++){
    const x=rng()*1024, y=rng()<.6?rng()*12:300*rng(), w=rng()*5, h=3+90*rng()**3;
    const drip=g.createLinearGradient(0,y,0,y+h);
    drip.addColorStop(0,"#74381876");drip.addColorStop(1,"#92512700");
    rect(x,y,w,Math.min(h,320-y),drip);
  }
  for(let i=0;i<2200;i++){
    const x=rng()*1024,y=i%3?319-135*rng()**3:rng()*319;
    rect(x,y,1+13*rng()**4,1+rng(),i%4?"#53342872":"#ffffffa6");
  }
  // ISO 6346 identifiers, including check digit. Owner colour stripes provide
  // a second, non-textual cue at longer distances.
  for(let i=0;i<30;i++){
    const j=i%4,x=170*(i%6),y=322+38*Math.floor(i/6);
    const owner=["FRYU","WLAU","ETNU","NBRU"][j],num=String(135107+28129*i);
    let sum=0;
    for(const [k,c] of Array.from(owner+num).entries()){
      const n=c.charCodeAt(0)-55;
      sum+=(k<4?n+Math.floor((n-1)/10):Number(c))*(1<<k);
    }
    rect(x,y,170,38,"#192328"); rect(x+3,y+4,164,30,"#364345"); rect(x+4,y+5,162,28,"#132125");
    rect(x+6,y+7,8,24,["#fed75b","#8de0d3","#fd7d4f","#d4eaa1"][j]);
    g.font="bold 19px monospace"; g.fillStyle="#fffcdf";
    g.fillText(owner+" "+num,x+18,y+26,122);
    g.strokeStyle="#eeeccd";g.strokeRect(x+144.5,y+8.5,16,21);
    g.fillText(String(sum%11%10),x+147,y+26);
  }
}
function freightBatch() {
  if (!BK.freightSteel) freightMaterial("freightSteel", 1024, 512, freightAtlas, .21, .14, .74);
}
function freightPanel(f,u,y,out,w,h,col,x0,y0,tw,th,ribs=false) {
  const panel=new THREE.PlaneGeometry(w,h,ribs?96:1,1);
  const {position:p,uv}=panel.attributes;
  for(let k=0;k<p.count;k++){
    if(ribs){
      // Four breakpoints per fold. Deepest valleys stay inside the shell.
      const i=k%97, a=i%4, t=(Math.floor(i/4)+[0,.375,.5,.875][a])/24;
      p.setX(k,(t-.5)*w); p.setZ(k,a<2?0:-.033); uv.setX(k,t);
    }
    uv.setXY(k,(x0+tw*uv.getX(k))/1024,1-(y0+th*(1-uv.getY(k)))/512);
  }
  if(ribs)panel.computeVertexNormals();
  fput("freightSteel",panel,f,u,y,out,col);
}
// Distant stacks use the same folds painted flat and have no hardware.
function freightStack(x,y0,z,alongX,col){
  freightBatch();
  const w=alongX?6.1:2.44,d=alongX?2.44:6.1;
  box("metal",w-.04,2.6,d-.04,x,y0+1.3,z,mixHex(col,"#211e1a",.4));
  for(const f of facesOf({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2})){
    const side=f.W>4;
    freightPanel(f,0,y0+1.3,0,f.W-.16,2.39,col,side?2:770,2,side?764:252,316);
  }
}
function container(b) {
  // Preserve the original three random draws: colour, door end and label side.
  const col=pick(CONTAINER_COLS), end=RND()<.5?-1:1, side=RND()<.5?-1:1;
  const alongX=b.w>=b.d,h=b.h-b.y0,cy=b.y0+h/2;
  const dark=mixHex(col,"#201f20",.39);
  freightBatch();
  // Box IDs are stable across rebuilds and include non-cargo records.
  // Count only freight to avoid collisions between serial labels on this map.
  let id = 0;
  for (let i = 0; i < b.i; i++) if (WORLD_BOXES[i].kind === 12) id++;
  id %= 30;
  box("corr",b.w-.1,h-.06,b.d-.1,b.cx,cy,b.cz,col,{tu:2.05,tv:2.6});
  for(const f of facesOf(b)){
    const long=alongX?!!f.nz:!!f.nx, doors=!long && (f.nx+f.nz===end);
    for(const s of [-1,1])fbox("metal",f,0,cy+s*(h/2-.057),-.054,f.W,.114,.112,dark);
    const width=f.W-.24;
    freightPanel(f,0,cy,-.006,width,h-.21,col,doors?770:2,2,doors?252:long?764:316,316,long);
    if (!doors){
      const len=Math.min(1.48,width*.66);
      freightPanel(f,long?side*(width/2-len/2-.17):0,b.h-.49,.001,len,len*36/168,"#ffffff",170*(id%6)+1,323+38*Math.floor(id/6),168,36);
    }
    if(doors){
      for(const s of [-1,1])for(const m of [.105,.386]){
        const u=width*s*m;
        fbox("metal",f,u,cy,.011,.033,h-.27,.032,"#c3bcb0");
        for(const t of [.12,.72,.89])fbox("metal",f,u,b.y0+t*h,.014,.077,.067,.047,dark);
        fbox("metal",f,u+s*(m>.2?-1:1)*.092,b.y0+.36*h,.035,.22,.038,.024,"#958c80");
      }
    }
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=b.cx+sx*(b.w/2-.065),z=b.cz+sz*(b.d/2-.065);
    box("metal",.13,h-.27,.13,x,cy,z,dark);
    for(const y of [b.y0+.071,b.h-.071])
      box("metal",.156,.142,.156,x,y,z,"#47443f");
  }
}

// Short covered rail wagons. The original single livery choice stays in
// the map stream. Brake wheels face the crossing, ladders stay within the
// end frame, and the two inner buffer pairs meet across the 40 cm gap.
function boxcar(b) {
  terminalMaterials();
  const col=pick(["#6e3b2a","#4a5a6a","#7a4a2a","#5a5d44"]);
  const edge=mixHex(col,"#e0bd8d",.285), oxide=mixHex(col,"#301c12",.53);
  const steel="#414449",iron="#27292d",zinc="#938e80",yellow="#ddae55";
  const x=b.cx,z=b.cz,h=b.h,length=b.w,width=b.d;
  const body=h-1.204,mid=1.074+body*.5;
  gantryMaterials();
  freightBatch();
  box("ferroSkin",length-.24,body,width-.24,x,mid,z,col,{tu:2.32});
  box("gantryFinish",length,.149,width,x,h-.0745,z,"#7b7468",{tu:1.38});
  box("metal",length,.183,width,x,.992,z,steel);
  box("plain",length-.18,.456,1.73,x,.698,z,iron);
  // The wheels sit on the 26 cm rail heads, centered on the 1.44 m gauge.
  for(const s of [-1,1]){
    const axle=x+s*length*.296;
    put("metal",new THREE.CylinderGeometry(.085,.085,2.287,8),axle,.62,z,iron,{rx:Math.PI/2});
    for(const t of [-1,1]){
      const tire=z+t*.72;
      put("metal",new THREE.CylinderGeometry(.36,.36,.174,16),axle,.62,tire,steel,{rx:Math.PI/2});
      put("metal",new THREE.CylinderGeometry(.32,.32,.027,12),axle,.62,tire+t*.094,iron,{rx:Math.PI/2});
      box("metal",.247,.229,.268,axle,.619,z+t*1.09,"#615c53");
      box("metal",.721,.128,.136,axle,.813,z+t*1.09,steel);
    }
  }
  for(const f of facesOf(b)){
    const panel=(key,u,y,out,w,a,d,tint,angle=0)=>
      fbox(key,f,u,y,out,w,a,d,tint,{tu:1.24,tv:2.84,rz:angle});
    for(const sign of [-1,1])
      panel("gantryFinish",sign*(f.W*.5-.078),mid,-.076,.154,body,.151,edge);
    panel("metal",0,h-.158,-.024,f.W,.048,.058,oxide);
    panel("metal",0,1.127,-.031,f.W,.083,.081,oxide);
    if(f.nx){
      // Pressed ends, yellow grab irons and transverse buffer beam.
      for(let i=0;i<7;i++){
        const y=1.358+i*.356;
        panel("gantryFinish",0,y,-.079,f.W-.252,.134,.09,edge);
      }
      for(const sign of [-1,1]){
        panel("metal",sign*.845,.882,.072,.233,.249,.145,iron);
        panel("metal",sign*.845,.882,.169,.34,.283,.056,steel);
      }
      panel("metal",0,.784,.039,.315,.275,.419,iron);
      if(f.nx*x>0)continue;
      for(const u of [.693,1.043])panel("metal",u,2.247,-.024,.03,2.212,.037,yellow);
      for(let k=0;k<7;k++)panel("metal",.866,1.232+k*.338,-.013,.409,.036,.034,zinc);
      panel("metal",-.85,1.991,-.03,.044,1.633,.052,steel);
      fput("metal",new THREE.TorusGeometry(.19,.022,5,14),f,-.85,2.141,-.003,yellow);
      for(const angle of [0,Math.PI/3,-Math.PI/3])panel("metal",-.85,2.141,-.003,.375,.027,.031,yellow,angle);
      terminalPanel("ferroEnamel",f,0,3.311,-.008,.886,.165,[512,96,512,96]);
    }else{
      // Recessed twin braces, top runner and bottom shoe of the sliding door.
      for(const sign of [-1,1]){
        panel("gantryFinish",sign*2.183,mid,-.071,.096,body,.114,edge);
        panel("metal",0,mid+sign*1.19,-.044,3.13,.067,.102,steel);
      }
      panel("gantryFinish",0,mid,-.071,2.524,2.299,.103,mixHex(col,"#aa9b81",.176));
      for(const sign of [-1,1]){
        panel("metal",sign*1.204,mid,-.023,.061,2.301,.054,oxide);
        panel("metal",0,mid+sign*1.111,-.018,2.448,.065,.045,oxide);
        panel("gantryFinish",0,mid,-.006,3.08,.082,.021,edge,sign*.737);
      }
      panel("metal",1.219,2.06,-.005,.052,.478,.048,zinc);
      panel("metal",1.222,2.06,.016,.317,.046,.028,steel);
      const id=(b.i*7+(f.nz>0?1:0))%30;
      freightPanel(f,-1.901,2.991,-.008,1.085,.229,"#ffffff",170*(id%6)+1,323+38*Math.floor(id/6),168,36);
      for(let j=0;j<3;j++)panel("metal",-1.613,2.759-.07*j,-.093,.439-j*.082,.033,.022,"#bfbbaa");
    }
  }
}
