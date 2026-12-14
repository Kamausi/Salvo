// Varn Crossing. Only geometry above a native parapet or skiff footprint
// carries a destructible ID. The launch, waterwheel and bank fittings sit in
// the restricted channel. All ornament uses local seeds.
function varnMaterials(){
  packingMaterials();
  freightSurfaces();
  stockSurface('varnCobble',RIVIERA_DATA.cobblestone_square_diff,
    RIVIERA_DATA.cobblestone_square_nor_gl,[1.38,1.37,1.39],.78,.87);
}

// Native wall ID stays active for all trim and plaques. The inset face is
// flush with the collision plane so the wayfinding signs keep their clearance.
function spanRail(b) {
  const z=Math.abs(b.cz);
  return b.cx===0 && b.d===.5 && ((b.w===18 && z===4.25) ||
    (b.w===16 && (z===35.75 || z===44.25)));
}
function varnTimberRail(b){
  const center=Math.round(b.cz/40)*40,side=Math.sign(b.cz-center);
  const face=b.cz-side*.25,north=center>0;
  const iron="#424040",brass="#aa8154",paint=north?"#9a3e2d":"#285555";
  const key=north?"varnMillSign":"varnBoathouseSign";
  const random=rng32(16546+b.i);
  const plank=(y,h,d,c)=>box("planks",15.954,h,d,0,y,b.cz,c,{tu:3.55,tv:3.12});
  plank(.53,.72,.397,"#4f4135");
  plank(.098,.195,.49,"#8c725a");
  for(let i=0;i<3;i++)plank(.307+.218*i,.206,.432,
    ["#dfcfb3","#c7b599","#d0b897"][Math.floor(random()*3)]);
  plank(.922,.146,.5,"#e9d4b2");
  // The narrow copper binding reaches the top of the existing wall box.
  const stud=new THREE.CylinderGeometry(.031,.031,.012,6);
  for(const x of [-7.86,-5,-2.5,2.5,5,7.86]){
    box("planks",.247,.859,.502,x,.43,b.cz,"#976e4f",{tu:1.8});
    box("metal",.154,.947,.525,x,.503,b.cz,iron);
    box("metal",.183,.037,.531,x,b.h-.0185,b.cz,brass);
    for(const y of [.168,.511,.891])put("metal",stud,x,y,face-side*.018,brass,{rx:Math.PI/2});
  }
  // Both rail faces point to the same named site on the tactical map.
  oasisWaterSkin(key,512,128,(g,w,h)=>{
    g.fillStyle=paint;g.fillRect(0,0,w,h);
    g.strokeStyle=g.fillStyle="#f7e7ba";g.lineWidth=4;
    g.strokeRect(8,8,w-16,h-16);g.font="bold 56px sans-serif";g.textAlign="center";
    g.fillText(north?"MILL LANDING":"BOATHOUSE",w/2,86);
    for(let i=0;i<800;i++){
      g.fillStyle=i%2?"#35292224":"#d9ccae20";
      g.fillRect(random()*w,random()*h,random()*6,2);
    }
  },.66,.08);
  box("metal",1.821,.47,.065,0,.542,face+side*.013,iron);
  put(key,new THREE.PlaneGeometry(1.77,.445),0,.542,face-side*.021,"#ffffff",
    {ry:side>0?Math.PI:0});
  const dir=north?1:-1;
  for(const y of [-1,1]){
    box("metal",.293,.063,.078,dir*1.16,.55+y*.094,face,"#dec38d",{rz:-dir*y*.776});
  }
  for(const s of [-1,1]){
    box("metal",.034,.995,.506,s*7.981,.4975,b.cz,iron);
    for(const y of [.24,.716])box("plain",.037,.13,.452,s*7.981,y,b.cz,"#c8a260");
  }
}
function spanParapet(b) {
  if(b.w===16 && b.cz!==44.25)return varnTimberRail(b);
  const side=Math.sign(b.cz);
  if(b.cz===44.25)varnMillSpan();
  const rand=rng32(1943+b.i), cap=b.h-.10, base=.144, band=cap-.053;
  const rock=["#c2b294","#c1b69c","#d1c2a3","#d7cbb5","#b7af9d"];
  const stone=(w,h,d,x,y,c)=>box("rivieraPlaster",w,h,d,x,y,b.cz,c,{tu:1.91,ao:true});
  stone(b.w-.005,cap,b.d-.036,0,cap/2,"#564e43");
  stone(b.w,base,b.d,0,base/2,"#776e5c");
  stone(b.w,.042,b.d+.008,0,band+.021,"#94866d");
  stone(b.w,.086,b.d+.035,0,cap+.043,"#605745");
  const rowH=(band-base)/3;
  for(let row=0;row<3;row++){
    let x=-b.w/2;
    while(x<b.w/2-.01){
      const len=b.w/2-x, w=len<1.25?len:(row===1&&x===-b.w/2 ? .36:.57+rand()*.41);
      stone(w-.012,rowH-.012,b.d-.006*rand(),x+w*.5,base+(row+.5)*rowH,rock[Math.floor(rand()*5)]);
      x+=w;
    }
  }
  // Twin bevels on the coping stones cast a thin light-line across the road.
  for(let x=-b.w*.5;x<b.w*.5;x++){
    stone(.991,.073,b.d+.1,x+.5,cap+.0365,rock[Math.floor(rand()*5)]);
    stone(.976,.027,b.d+.067,x+.5,b.h-.0135,"#ece0c2");
  }
  {
    const z=b.cz-side*(b.d/2-.006);
    box("metal",.99,.447,.033,0,.555,z,"#816741");
    box("metal",.952,.406,.015,0,.555,z-side*.022,"#324443");
    // Cast relief of the three river arches, with riveted brass corners.
    for(const x of [-.264,0,.264]){
      const ring=new THREE.TorusGeometry(.128,.018,5,10,Math.PI);
      put("metal",ring,x,.521,z-side*.035,"#dfb566");
    }
    for(const y of [.485,.436,.696]) box("metal",.805,.014,.018,0,y,z-side*.036,"#bd9c5d");
    for(const x of [-.423,.423])for(const y of [.415,.695])
      put("metal",new THREE.CylinderGeometry(.022,.022,.023,6),x,y,z-side*.04,"#d1a861",{rx:Math.PI/2});
  }
}
function spanStoneDeck(bed) {
  // Shallow segmental arches. Actual air between abutments and piers, with
  // separate sandstone voussoirs following the rise of each arch.
  box("varnCobble",18,.099,8.15,0,-.0445,0,"#d9cbb2",{tu:3.5});
  const ash=(w,h,d,x,y,z,c)=>box("rivieraPlaster",w,h,d,x,y,z,c,{tu:1.1});
  for(const s of [-1,1]){
    ash(18,.127,.54,0,-.0635,s*4.25,"#90836c");
    ash(1.4,-bed-.094,8.1,s*3.2,(bed-.094)/2,0,"#7d745e");
    ash(2,-bed-.094,8.1,s*8,(bed-.094)/2,0,"#93836c");
    for(const x of [-3.2,3.2]){
      ash(1.59,.14,.55,x,-.405,s*4.43,"#786f5d");
      ash(1.34,.31,.42,x,-.249,s*4.43,"#b2a185");
    }
    // Drain runs and individually cut curbs at the walk plane.
    for(let i=-9;i<9;i++){
      ash(.988,.067,.492,i+.5,-.026,s*3.744,i%3?"#bba98d":"#cdc1a5");
      ash(.987,.063,.21,i+.5,-.024,s*3.381,"#6b614f");
    }
    for(const x of [-6,0,6]){
      box("metal",.744,.018,.244,x,.001,s*3.381,"#2c2a26");
      for(let i=-5;i<=5;i++)box("metal",.025,.008,.22,x+i*.064,.013,s*3.381,"#786752");
    }
  }
  for(const [cx,r] of [[-5.45,1.55],[0,2.5],[5.45,1.55]]){
    for(let i=-8;i<=8;i++){
      const t=i/8.5,x=cx+t*r,w=r/8.5,rise=.25+.4*t*t;
      ash(w+.0005,rise-.094,8.931,x,-(rise+.094)/2,0,"#635444");
      for(const s of [-1,1]) {
        const slope=-.8*t/r, len=w*Math.hypot(1,slope);
        box("rivieraPlaster",len-.006,i===0 ? .219:.143,.089,x,.057-rise,s*4.46,
          i===0?"#e2caa3":i%2?"#b5a78e":"#afa189",{tu:1.2,rz:Math.atan(slope)});
      }
    }
  }
}
function spanTimberDeck(z,bed){
  const random=rng32(7643+z), iron="#50483c", count=52, pitch=15.78/count;
  // Plate joints align with the continuous structural runners. The grain
  // runs across the direction of travel. Thirteen planks per source tile.
  box("plain",16,.144,8,0,-.118,z,"#302821");
  // Top-down studs can use a single hexagonal cap. Only exposed brackets
  // have cylindrical bolt heads with visible sides.
  const peg=new THREE.CircleGeometry(.025,6).rotateX(-Math.PI/2);
  const bolt=new THREE.CylinderGeometry(.024,.027,.009,7);
  for(let i=0;i<count;i++){
    const x=-7.89+(i+.5)*pitch, u=random(), v=Math.floor(random()*13)/13;
    const g=new THREE.BoxGeometry(pitch-.009,.112,8.012,1,1,12);
    const {uv,position:P}=g.attributes;
    const shading=g.userData.hearthLight=new Float32Array(P.count);
    for(let j=0;j<P.count;j++){
      const grainShift=P.getZ(j)/4, across=P.getX(j)/pitch;
      uv.setXY(j,u+grainShift,v+across*.069+(P.getY(j)-.056)*.072);
      const az=Math.abs(P.getZ(j));
      const track=Math.exp(-Math.pow((az-1.34)*2.1,2));
      shading[j]=1-.41*Math.max(0,az-3.1)-track*(.19+.105*u);
    }
    put("planks",g,x,-.001,z,["#fffef9","#e6e2dc","#e0d3c5","#dad1bd","#e2e4db"][Math.floor(random()*5)]);
    for(const row of [-3.62,-1.67,1.67,3.62])
      put("metal",peg,x+random()*.032-.016,.057,z+row+random()*.05-.025,iron);
  }
  for(const s of [-1,1]){
    box("planks",16,.255,.64,0,-.1275,z+s*4.21,"#bea789",{tu:3.9,tv:3.1});
    box("planks",16,.15,.31,0,-.238,z+s*3.53,"#726357",{tu:3.9,tv:3.1});
    const pile=new THREE.CylinderGeometry(.175,.19,-bed-.22,10);
    const hoop=new THREE.CylinderGeometry(.196,.196,.072,10);
    for(let i=-2;i<=2;i++) {
      const x=i*2.5;
      put("wood",pile,x,bed*.5-.11,z+s*3.4,"#80654e");
      put("metal",hoop,x,-.408,z+s*3.4,iron);
      box("planks",.298,.224,1.42,x,-.32,z+s*3.97,"#b5a18b",{ry:Math.PI/2,tu:3.9,tv:3.1});
      box("metal",.185,.327,.072,x,-.229,z+s*4.526,iron);
      for(const y of [-.118,-.327])
        put("metal",bolt,x,y,z+s*(y<-.2?4.68:4.567),"#978571",{rx:Math.PI/2,sy:2});
    }
    // Recessed cast iron bridge-end strips. Top surfaces match plank height.
    box("metal",.108,.016,8,s*7.946,.047,z,iron);
    for(let j=-7;j<=7;j++)put("metal",peg,s*7.946,.057,z+j*.5,"#a68a63");
  }
}
function spanCrossings(decks,bed){
  for(const [z0,z1,masonry] of decks) {
    if(masonry)spanStoneDeck(bed);
    else spanTimberDeck((z0+z1)*.5,bed);
  }
}

function varnWorkboat() {
  const X=-4.55,Z=-51, PI=Math.PI, V=(...p)=>new THREE.Vector3(...p);
  const cream="#f5edd1",rail="#ccc6ad",ink="#222d32",teal="#176064",trim="#0d414b",
    red="#ba4529",rope="#b19a70",amber="#dc993e",brass="#a97845";
  const body=(geo,x,y,z,c,o={},key="plain")=>put(key,geo,X+x,y,Z+z,c,o);
  const block=(x,y,z,w,h,d,c,key="plain")=>box(key,w,h,d,X+x,y,Z+z,c,{stretch:true});
  const pipe=(x,y,z,r,h,c,rx=0)=>body(new THREE.CylinderGeometry(r,r,h,10),x,y,z,c,{rx});
  const bar=(a,b,r,c)=>seg("plain",V(...a).add(V(X,0,Z)),V(...b).add(V(X,0,Z)),r,c);
  const cord=(path,r,c)=>body(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(p=>V(...p))),8,r,5,false),0,0,0,c);
  // Two tiny textures. The pilot-house glass and enamel boards share an atlas.
  ferroSurface("launchEnamel",256,.36,(g,w,h)=>{
    const R=rng32(571);
    g.fillStyle="#fffef5";g.fillRect(0,0,w,h);
    for(let i=0;i<1350;i++){
      g.fillStyle=i%4?"#311d1226":"#82310d42";
      const x=R()*w,y=R()*h;
      g.fillRect(x,y,1+9*R()**3,1.3);
      if(i%10===0)g.fillRect(x,y,1+5*R()**2,48*R()**3);
    }
    for(let i=0;i<=w;i+=32){
      g.fillStyle="#32261c33";g.fillRect(i,0,1,h);
      for(let j=3;j<h;j+=16){g.fillStyle="#2b180a65";g.fillRect(i+2,j,1.4,2);}
    }
  });
  oasisWaterSkin("launchDetails",256,256,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,128);
    for(const [t,c] of [[0,"#1f2933"],[.12,"#749097"],[.48,"#3a5960"],[.51,"#263c43"],[1,"#0d1b23"]])sky.addColorStop(t,c);
    g.fillStyle=sky;g.fillRect(0,0,w,128);
    g.fillStyle="#d7f4f423";
    for(const x of [2,126,161]){g.beginPath();g.moveTo(x,0);g.lineTo(x+24,0);g.lineTo(x+86,126);g.lineTo(x+62,126);g.fill();}
    g.fillStyle="#103e42";g.fillRect(0,128,w,128);
    g.strokeStyle="#d3aa67";g.lineWidth=3;g.strokeRect(9,137,238,110);
    g.textAlign="center";g.fillStyle=cream;g.font="bold 68px Georgia,serif";g.fillText("ALVA",128,204);
    g.fillStyle="#f3c26e";g.font="bold 23px sans-serif";g.fillText("V A R N    •    0 7",128,235);
  },.27,.21);
  function placard(x,y,z,w,h,yaw,sign=false){
    const panel=new THREE.PlaneGeometry(w,h),u=panel.attributes.uv;
    for(let i=0;i<u.count;i++)u.setY(i,.01+(sign?0:.5)+.48*u.getY(i));
    body(panel,x,y,z,"#ffffff",{ry:yaw},"launchDetails");
  }
  varnTender();
  // The lower strake sits across the original -0.55 m river surface. Topsides
  // flare above the chine, with raised sheer toward the bow and a low aft deck.
  const frames=[[-3.72,.81,.13],[-3.46,.94,.11],[-3.12,1.03,.1],[-1.7,1.12,.08],
    [.15,1.11,.1],[1.65,.96,.19],[2.43,.785,.28],[2.94,.57,.38],[3.4,.31,.47],[3.74,.045,.54]];
  const at=([z,w,y],side,[offset,scale])=>[side*w*scale,offset<-.3?offset:y+offset,z];
  const bands=[[-1.1,.51],[-.52,.84,"#76332a"],[-.435,.87,"#a1412d"],[-.15,.982,teal],
    [-.115,.988,cream],[-.047,1,teal],[-.04,1.018,ink],[.026,1.018,ink],[.036,1,brass],[.078,1,cream],[.078,.929,cream],[-.016,.929,trim]];
  const quad=(a,b,c,d,color,mat="launchEnamel",flip=false)=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute([...a,...b,...c,...d],3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute([0,0,0,1,1,1,1,0],2));
    g.setIndex(flip?[2,1,0,3,2,0]:[0,1,2,0,2,3]);g.computeVertexNormals();
    body(g,0,0,0,color,{},mat);
  };
  const floor=bands[bands.length-1];
  for(let i=1;i<bands.length;i++){
    const a=bands[i-1],b=bands[i];
    for(const side of [-1,1]){
      for(let j=1;j<frames.length;j++){
        const f=frames[j-1],t=frames[j];
        quad(at(f,side,a),at(f,side,b),at(t,side,b),at(t,side,a),b[2],undefined,side<0);
      }
      // The horizontal turnover above the gunwale has no transom area.
      if(a[0]!==b[0]){
        const end=frames[side<0?0:frames.length-1];
        quad(at(end,-1,a),at(end,-1,b),at(end,1,b),at(end,1,a),b[2],undefined,side>0);
      }
    }
  }
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i];
    quad(at(a,-1,floor),at(b,-1,floor),at(b,1,floor),at(a,1,floor),"#b99870","planks");
  }
  // Pilot-house with sealed panes, drainage lip and raised sun visor.
  block(0,.385,.72,1.54,.61,1.64,cream,"launchEnamel");
  block(0,.67,.72,1.62,.063,1.7,trim);
  block(0,1.03,.72,1.55,.70,1.63,cream);
  for(const s of [-1,1]){
    for(const j of [-1,1]){
      block(s*.78,1.026,.72+j*.388,.037,.605,.695,ink);
      placard(s*.8,1.026,.72+j*.388,.638,.546,s*PI/2);
    }
    block(s*.777,.435,.72,.033,.37,.856,brass);
    placard(s*.797,.435,.72,.834,.35,s*PI/2,true);
    for(const j of [-1,0,1]){
      block(j*.48,1.029,.72+s*.82,.428,.605,.025,ink);
      placard(j*.48,1.029,.72+s*.834,.379,.55,s>0?0:PI);
    }
    bar([s*.48,.76,1.57],[s*.28,1.096,1.57],.018,ink);
    bar([s*.42,1.096,1.57],[s*.162,1.096,1.57],.026,ink);
    block(s*.86,1.5,.735,.116,.10,.185,s<0?red:"#2c9873");
    bar([s*.834,1.349,-.09],[s*.834,1.349,1.59],.034,rail);
  }
  block(0,1.396,.773,1.85,.107,1.99,trim);
  block(0,1.445,.773,1.788,.042,1.956,cream,"launchEnamel");
  pipe(-.52,1.69,.105,.103,.55,ink);
  pipe(-.52,1.952,.105,.123,.075,rail);
  pipe(-.52,1.824,.105,.11,.108,red);
  pipe(.06,1.753,.54,.029,.59,rail);
  bar([-.28,1.89,.54],[.40,1.89,.54],.03,rail);
  pipe(.06,2.035,.54,.07,.103,amber);
  pipe(0,1.576,1.38,.121,.195,ink,PI/2);
  pipe(0,1.576,1.482,.097,.018,"#ffeab2",PI/2);
  // Four safety bands on the aft buoy, with a hook and grab line.
  const ring=(r,t,arc=2*PI)=>new THREE.TorusGeometry(r,t,5,Math.ceil(22*arc/(2*PI)),arc);
  body(ring(.226,.067),0,.481,-.186,"#e95521");
  for(let i=0;i<4;i++)body(ring(.226,.069,.389),0,.481,-.186,cream,{rz:i*PI/2-.194});
  body(ring(.313,.012),0,.481,-.18,rope);
  block(0,.77,-.14,.051,.168,.117,brass);
  // Slatted engine hatch, stern seat and a coiled line.
  block(0,.201,-1.54,1.38,.275,1.34,trim,"launchEnamel");
  for(let j=-4;j<=4;j++)block(j*.158,.35,-1.54,.15,.05,1.36,"#b38c5d","planks");
  for(const s of [-1,1]){
    block(s*.596,.388,-1.52,.08,.025,.264,brass);
    block(s*.596,.414,-1.52,.034,.033,.176,ink);
    for(const z of [-1.168,-1.918])block(s*.695,.289,z,.018,.079,.118,brass);
  }
  for(const z of [-2.93,-3.09])block(0,.313,z,1.815,.072,.151,"#a37948","planks");
  for(const s of [-1,1])block(s*.72,.182,-3.01,.126,.248,.28,trim);
  for(let j=0;j<4;j++)body(ring(.108+j*.041,.022),.213,.399,-1.73,rope,{rx:PI/2,sy:.84});
  cord([[.425,.4,-1.772],[.481,.393,-1.575],[.31,.394,-1.196],[.5,.395,-1.12]],.018,rope);
  // Short safety rails, four cushioned fenders and two lines to the existing
  // quay fittings. The knots terminate at the water-facing rings.
  for(const s of [-1,1]){
    let prev;
    for(const [z,w,h] of frames.slice(5)){
      const p=[s*w*.965,h+.417,z];
      bar([p[0],h+.07,z],p,.03,rail);if(prev)bar(prev,p,.032,rail);prev=p;
    }
    for(const [z,w] of [[-2.13,1.11],[.84,1.07]]){
      const x=s*(w+.087);
      body(ring(.196,.064),x,-.119,z,ink,{ry:PI/2});
      cord([[s*(w-.04),.123,z-.114],[s*w,.193,z],[x,.135,z],[x,.055,z]],.017,rope);
    }
  }
  for(const [z,w,y,bank] of [[-2.47,.99,.188,-3],[2.4,.747,.358,3]]){
    pipe(-w,y+.04,z,.043,.123,ink);
    block(-w,y+.102,z,.071,.04,.215,rail);
    cord([[-w,y+.069,z],[-1.27,y*.34,z*.89+bank*.11],[-1.935,-.19,bank*.90+z*.1],[-2.273,-.196,bank]],.024,rope);
  }
}

// Hardware sits on the water-facing stonework, below the walkable cap.
// The launch has two mooring lines at z = -51 ± 2.40 * 1.25.
function varnLockFittings(river){
  const metal="#584d3e";
  for(const side of [-1,1]) {
    for(const z of [-72,-60,-54,-48,-31,-19,-8,8,19,31,54,60,72]){
      const x=side*(river-.063);
      box("wood",.155,1.08,.252,x,-.508,z,"#665344",{tu:1.32});
      for(const y of [-.13,-.54])
        box("metal",.17,.067,.277,x,y,z,metal);
      box("metal",.19,.046,.293,x,.022,z,"#79705c");
      if(Math.abs(z)>45||Math.abs(z)<12) {
        put("metal",new THREE.TorusGeometry(.108,.025,5,14),x-side*.114,-.196,z,metal,{ry:Math.PI/2});
        box("metal",.143,.074,.074,x-side*.106,-.088,z,"#423b32");
      }
    }
  }
}

function varnQuayStones(group,river,surface){
  // A chipped seam and two stone courses, with darker lower blocks.
  const map=canvasTex(512,128,(g,w,h)=>{
    const random=rng32(6354);
    g.fillStyle="#554b39";g.fillRect(0,0,w,h);
    for(let row=0;row<3;row++)for(let i=-1;i<6;i++){
      const x=(i+.5*(row%2))*w/6,y=row*43,t=19*random();
      g.fillStyle=rgba(148+t,137+t,114+t);
      g.fillRect(x+1,y+1,w/6-2,41);
      g.fillStyle="#f3d9b885";g.fillRect(x+3,y+1,77,2);
      g.fillStyle="#30281661";g.fillRect(x+3,y+39,78,3);
      for(let j=0;j<80;j++){
        g.fillStyle=j%2?"#6857394a":"#ffedbe32";
        g.fillRect(x+83*random(),y+random()*39,1+random()*6,.6+random()*2);
      }
    }
    for(let i=0;i<390;i++){
      g.fillStyle="#322f2526";g.fillRect(random()*w,0,.6+random()*3,6+random()**3*75);
    }
    const tide=g.createLinearGradient(0,0,0,h);
    tide.addColorStop(0,"#1317156e");tide.addColorStop(.13,"#292b2100");
    tide.addColorStop(.47,"#44391517");tide.addColorStop(.77,"#222b23d4");
    tide.addColorStop(1,"#1a211fcc");g.fillStyle=tide;g.fillRect(0,0,w,h);
    for(let x=0;x<w;x++){
      const v=2*Math.PI*x/w;
      const edge=75+6*Math.sin(4*v)+5*Math.sin(15*v)+14*random();
      g.fillStyle="#b8b6956e";g.fillRect(x,edge-2,1,2);
      g.fillStyle=rgba(49+random()*30,66+random()*23,33+random()*18,.77);
      g.fillRect(x,edge,1,8+random()*17);
    }
  });
  map.userData={scoped:true};map.wrapT=THREE.ClampToEdgeWrapping;
  const p=[],uv=[],ix=[];
  for(const sign of [-1,1]){
    const x=sign*(river-.009),z=sign*132,k=p.length/3;
    p.push(x,surface-.14,-z,x,surface-.14,z,x,-.036,z,x,-.036,-z);
    uv.push(0,0,96,0,96,1,0,1);ix.push(k,k+1,k+2,k,k+2,k+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);geo.computeVertexNormals();
  const edge=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map,roughness:.89}));
  edge.receiveShadow=true;edge.name="varn-waterline";group.add(edge);
}

// The same river clock drives downstream ripples and the fixed disturbance
// fields. Only nearby shallow water receives foam. No particle allocation.
const VARN_SURFACE_FLOW=`
  vec2 p=vWp.xz;
  float drift=p.y+uT*.71;
  float swash=sin(p.x*7.3+sin(drift*3.9)+1.1*drift);
  float warp=sin(4.3*p.x+2.7*drift-2.3*swash);
  float detail=sin(drift*17.1+p.x*5.0+swash*2.6+warp)*cos(p.x*7.4-drift*11.2+2.5*warp);
  float banks=smoothstep(6.22,7.14,abs(p.x)+.1*swash);
  float crest=smoothstep(.27,.87,detail+.32*swash);
  float wake=0.0;
  float froth=0.0;
  if(abs(p.y)<61.) {
    // Slender wakes behind the five piles of each timber bridge.
    float lateral=abs(mod(p.x+1.25,2.5)-1.25);
    float longitudinal=abs(abs(p.y)-40.)-3.4;
    float pier=length(vec2(lateral,.44*longitudinal));
    wake=(1.-smoothstep(.15,.63,pier))*(1.-smoothstep(5.15,5.8,abs(p.x)));
    // Wider swirls where the stone bridge cuts into the flow.
    float wall=abs(abs(p.x)-3.2)-.61;
    float nose=length(vec2(max(0.,wall),.32*(abs(p.y)-4.)));
    wake=max(wake,1.-smoothstep(.07,.78,nose));
    // Two contact patches where the mill buckets dip into the river.
    vec2 wheel=vec2(p.x-5.39,abs(p.y-48.65)-1.34);
    float churn=length(vec2(wheel.x*.76,wheel.y*1.25));
    wake=max(wake,1.-smoothstep(.33,1.18,churn));
    float bow=p.y+51.;
    float hull=abs(p.x+4.55)-(.91-.84*pow(max(0.,bow*.265),2.25));
    float moored=(1.-smoothstep(.0,.38,abs(hull)))*(1.-smoothstep(3.54,3.86,abs(bow)));
    diffuseColor.rgb*=1.-.30*moored;
    froth=.22*moored+.53*wake+.37*(1.-smoothstep(.21,.88,churn));
  }
  float stir=.011+.035*banks+.083*wake;
  a+=stir*swash;
  b+=stir*detail;
  diffuseColor.rgb*=1.-.46*banks;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.79,.73),
    clamp((.16+.84*crest)*froth+.19*banks*crest,0.,.84));
  diffuseColor.rgb+=vec3(.006,.011,.01)*crest*smoothstep(.0,.75,warp);
`;

// The four dry berths are destructible wooden cover in the simulation.
// An overturned clinker hull sits on timber trestles inside each original
// two-by-four-metre box. Keep the single draw that shippingCase consumes.
function varnSkiffBox(b){
  return b.w===2 && b.d===4 && b.h<1 && Math.abs(b.cx)===10;
}
function varnSkiff(b){
  const colors=[["#255957","#f0e8ce"],["#ad4d37","#f8efda"],["#2c4a61","#d59846"],["#a5845a","#31535a"]];
  const [paint,line]=colors[Math.floor(RND()*colors.length)];
  const bow=b.cz<0?-1:1, x=b.cx,z=b.cz;
  const shape=[[-1,.62],[-.89,.77],[-.61,.93],[-.26,1],[.06,.978],[.32,.878],[.58,.69],[.8,.437],[.96,.152],[1,.036]];
  // Align the crown of the keel exactly with the native height.
  const keel=b.h-.042, steps=10;
  function hull(i,j){
    const [t,w]=shape[i],f=j/steps;
    return new THREE.Vector3(x+f*w*.97,.136+(keel-.136)*(1-.83*t*t)*(1-f*f),z+t*bow*1.954);
  }
  // Long continuous UVs and overlapping raised strakes follow the hull.
  for(let j=-steps;j<steps;j++){
    const pos=[],uv=[],ix=[];
    for(let i=0;i<shape.length;i++){
      const p=hull(i,j),q=hull(i,j+1);
      pos.push(p.x,p.y,p.z,q.x,q.y,q.z);
      uv.push(shape[i][0]*.87,j/13,shape[i][0]*.87,(j+1)/13);
      if(i){
        const k=2*i;
        ix.push(k-2,k,k+1,k-2,k+1,k-1);
      }
    }
    if(bow<0)ix.reverse();
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(ix);geo.computeVertexNormals();
    const row=Math.abs(j+.5);
    put(row<8?"planks":"plain",geo,0,0,0,row>9?paint:row>8?line:row<2?"#ecddbf":"#cfa573");
  }
  const tube=(path,r,color)=>put("plain",new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),
    path.length+5,r,6,false),0,0,0,color);
  for(const i of [0,shape.length-1]){
    const end=new THREE.Shape();
    for(let j=-steps;j<=steps;j++){
      const p=hull(i,j);
      if(j===-steps)end.moveTo(p.x,p.y);else end.lineTo(p.x,p.y);
    }
    const at=hull(i,0).z;
    const panel=new THREE.ShapeGeometry(end);
    if(at<z){panel.index.array.reverse();panel.computeVertexNormals();}
    put("plain",panel,0,0,at,paint);
  }
  for(const j of [-10,-7,0,7,10]){
    tube(shape.map((_,i)=>hull(i,j)),j===0?.042:.019,j===0?"#68432e":paint);
  }
  box("metal",.07,.039,.55,x,b.h-.0195,z,"#665338");
  for(const i of [2,6]){
    const path=[];
    for(let j=-steps;j<=steps;j++)path.push(hull(i,j));
    tube(path,.021,"#372e26");
    const at=path[0].z;
    box("planks",1.988,.124,.25,x,.077,at,"#bd9778",{tu:2.1});
    for(const s of [-1,1])box("metal",.095,.123,.075,x+s*(.97*shape[i][1]),.098,at,"#645342");
  }
}

function varnBanks(river,bed){
  // Keep the cap flush across all three bridge approaches. Recess the bank
  // structure below the bridge deck so its concrete never crosses the wood.
  for(const side of [-1,1]){
    const x=side*(river+.3);
    box("precast",.6,-bed-.13,900,x,(bed-.13)/2,0,"#918976",{tu:1.4});
    for(const [a,b] of [[-450,-44.5],[-35.5,-4.5],[4.5,35.5],[44.5,450]]){
      box("precast",.6,.145,b-a,x,-.058,(a+b)/2,"#9b907f",{tu:1.5});
      box("precast",1.066,.114,b-a,side*(river+.45),.023,(a+b)/2,"#c2b399",{tu:1.35});
    }
  }
  varnLockFittings(river);
}

// One world-only planar capture, shared by receivers at a common elevation.
// Filter the static group instead of reflecting players, HUD or hidden items.
// The capture runs before the main scene pass so it never nests render calls.
let activeMapReflection=null;
function createMapReflection(group,height,eligible,nearSurface=()=>true){
  activeMapReflection?.dispose();
  const layer=27,mirror=new THREE.PerspectiveCamera();
  const texture={value:null},ready={value:0},viewProjection={value:new THREE.Matrix4()};
  const dir=new THREE.Vector3(),point=new THREE.Vector3(),size=new THREE.Vector2();
  const plane=new THREE.Plane(),clip=new THREE.Vector4(),q=new THREE.Vector4();
  const lastEye=new THREE.Vector3(),lastRotation=new THREE.Quaternion(),clearColor=new THREE.Color();
  let rt=null,sky=null,last=-Infinity,lastZoom=0;
  const casters=[];
  function include(o){o.layers.enable(layer);casters.push(o)}
  for(const light of [sun,hemi,bounce])include(light);
  group.traverse(o=>{
    if(o.isMesh&&o.geometry&&o.material&&!Array.isArray(o.material)&&eligible(o,o.material))include(o);
  });
  mirror.layers.set(layer);
  function release(){
    texture.value=null;ready.value=0;
    rt?.dispose();rt=null;
    last=-Infinity;
  }
  function dispose(){
    release();
    for(const o of casters)o.layers.disable(layer);
    casters.length=0;
    sky?.traverse(o=>o.layers.disable(layer));sky=null;
    if(activeMapReflection===api)activeMapReflection=null;
  }
  function project(){
    camera.updateWorldMatrix(true,false);
    const eye=mirror.position.setFromMatrixPosition(camera.matrixWorld);
    eye.y=2*height-eye.y;
    camera.getWorldDirection(dir);dir.y*=-1;
    mirror.up.setFromMatrixColumn(camera.matrixWorld,1).normalize();
    mirror.up.x*=-1;mirror.up.z*=-1;
    mirror.lookAt(point.copy(eye).add(dir));
    mirror.updateMatrixWorld();
    // Oblique near plane at the waterline. Keep the projecting transform
    // paired with its texture between captures as the main camera moves.
    const p=mirror.projectionMatrix.copy(camera.projectionMatrix),e=p.elements;
    plane.normal.set(0,1,0);plane.constant=-height-.008;
    plane.applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    const divisor=clip.dot(q);
    if(divisor<.001)return false;
    clip.multiplyScalar(2/divisor);
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    mirror.projectionMatrixInverse.copy(p).invert();
    viewProjection.value.multiplyMatrices(p,mirror.matrixWorldInverse);
    return true;
  }
  function capture(now){
    if(qLevel<2||!renderer.capabilities.isWebGL2){
      if(rt)release();
      return;
    }
    if(camera.position.y<height+.035||!nearSurface(camera)){ready.value=0;return}
    renderer.getDrawingBufferSize(size);
    const w=qLevel===3?512:320,h=Math.max(96,Math.min(w,Math.round(w*size.y/size.x)));
    const moved=lastEye.distanceToSquared(camera.position);
    const turn=Math.abs(lastRotation.dot(camera.quaternion));
    const zoom=camera.projectionMatrix.elements[5];
    const still=moved<.00001&&turn>.999999;
    if(ready.value&&rt&&rt.width===w&&rt.height===h&&skyGroup===sky&&lastZoom===zoom&&
       now>=last&&now-last<(still?135:qLevel===3?33:60)&&moved<.075&&turn>.998)return;
    if(!project()){ready.value=0;return}
    if(!rt||w!==rt.width||h!==rt.height){
      release();
      rt=new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
        depthBuffer:true,stencilBuffer:true,generateMipmaps:false});
      rt.texture.name="SALVO / planar scene";
    }
    if(sky!==skyGroup){
      sky=skyGroup;sky?.traverse(o=>o.layers.enable(layer));
    }
    const prev=renderer.getRenderTarget(),sh=renderer.shadowMap,auto=sh.autoUpdate,needs=sh.needsUpdate;
    const tm=renderer.toneMapping,alpha=renderer.getClearAlpha();
    renderer.getClearColor(clearColor);
    texture.value=null;ready.value=0;
    try{
      sh.autoUpdate=sh.needsUpdate=false;
      renderer.toneMapping=THREE.NoToneMapping;
      renderer.setRenderTarget(rt);
      renderer.setClearColor(scene.fog.color,1);renderer.clear();
      renderer.render(scene,mirror);
      last=now;lastEye.copy(camera.position);lastRotation.copy(camera.quaternion);lastZoom=zoom;
      texture.value=rt.texture;ready.value=1;
    }finally{
      renderer.setRenderTarget(prev);renderer.setClearColor(clearColor,alpha);
      renderer.toneMapping=tm;sh.autoUpdate=auto;sh.needsUpdate=needs;
    }
  }
  const api={texture,ready,viewProjection,capture,dispose};
  activeMapReflection=api;
  return api;
}

function varnRiver(group,river,surface){
  // A single skin across the whole channel. Skip reflection rendering beyond
  // the two towpaths, or when the river lies outside the view frustum.
  const vp=new THREE.Matrix4(),frustum=new THREE.Frustum();
  const bounds=new THREE.Box3(new THREE.Vector3(-river,surface-.06,-130),
    new THREE.Vector3(river,surface+.06,130));
  const mirror=createMapReflection(group,surface,(o,m)=>{
    if(m.isShaderMaterial||m===MAT.rivieraGrass||m===MAT.rivieraDirt||m.transparent&&!m.alphaTest)return false;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    const b=o.geometry.boundingBox;
    return b.max.y-b.min.y>.24;
  },cam=>{
    if(Math.abs(cam.position.x)>32)return false;
    cam.updateWorldMatrix(true,false);
    return frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
      .intersectsBox(bounds);
  });
  const wm=new THREE.MeshStandardMaterial({
    color:lin("#284e46"),roughness:.215,metalness:.025,envMap:ENV,envMapIntensity:.41
  });
  wm.addEventListener("dispose",mirror.dispose);
  wm.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uT:GRASS_T,uWet:WET,uVarnMirror:mirror.texture,
      uVarnVP:mirror.viewProjection,uVarnReady:mirror.ready,uFlow:{value:atmosphereTile}});
    sh.vertexShader="varying vec3 vWp;\n"+sh.vertexShader.replace("#include <worldpos_vertex>",
      "#include <worldpos_vertex>\n  vWp=(modelMatrix*vec4(transformed,1.)).xyz;");
    sh.fragmentShader=`
      uniform float uT,uWet,uVarnReady;
      uniform sampler2D uFlow,uVarnMirror;
      uniform mat4 uVarnVP;
      varying vec3 vWp;
    `+sh.fragmentShader.replace("#include <normal_fragment_begin>",`
      #include <normal_fragment_begin>
      float a=sin(vWp.z*.9+uT*1.6+sin(vWp.x*1.3)*1.5)*.028;
      float b=cos(vWp.x*1.1+vWp.z*.4+uT*1.1)*.022;
      ${VARN_SURFACE_FLOW}
      float nearFlow=1.-smoothstep(16.,70.,length(vViewPosition));
      vec2 chop=texture2D(uFlow,vec2(p.x*.117,drift*.31)).gb-.5;
      vec2 slope=vec2(a,b)+chop*(.103+.086*uWet);
      slope*=.24+.76*nearFlow;
      normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
      diffuseColor.rgb*=mix(vec3(.46,.63,.65),vec3(1.),smoothstep(0.,.8,abs(abs(p.y)-40.)-3.8));
      roughnessFactor+=.26*froth+.04*uWet;
    `).replace("#include <tonemapping_fragment>",`
      if(uVarnReady>.5){
        vec4 uvh=uVarnVP*vec4(vWp,1.);
        vec2 coord=.5+.5*uvh.xy/max(.001,uvh.w);
        vec2 edge=min(coord,1.-coord);
        float border=smoothstep(.0,.04,min(edge.x,edge.y));
        float cosV=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float fresnel=.022+.978*pow(1.-cosV,5.);
        vec2 warpUV=mat2(viewMatrix[0].xz,viewMatrix[2].xz)*slope;
        vec3 reflected=texture2D(uVarnMirror,coord+warpUV*vec2(.13,.44)).rgb;
        float weight=(.11+.88*fresnel)*border*(1.-.68*froth);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,reflected*vec3(.82,.88,.86),weight);
      }
      #include <tonemapping_fragment>
    `);
  };
  const water=new THREE.Mesh(new THREE.PlaneGeometry(2*river,900),wm);
  water.rotation.x=-Math.PI/2;water.position.y=surface;water.receiveShadow=true;
  water.name="Varn / millrace";group.add(water);
}

// The loading-side extension of the mill crossing rests on masonry rather
// than timber. The stone face belongs to the native north parapet.
function varnMillSpan(){
  const z=44.495,R=rng32(73);
  for(const x of [-6.54,0,6.54]){
    for(let j=0;j<5;j++)box("rivieraPlaster",1.11-.033*j,.262,.48,x,-.57+j*.265,z-.08,
      j<2?"#687152":"#928770",{tu:1.54});
    box("precast",1.12,.089,.524,x,.644,z-.08,"#898370",{tu:2});
  }
  for(const cx of [-3.27,3.27]){
    // Stone voussoirs alternate in width and patina around the springing.
    for(let i=-12;i<=12;i++){
      const t=i/12.5,x=cx+t*2.83,w=2.83/12.5,slope=-.77*t;
      const h=.314-1.09*t*t;
      box("rivieraPlaster",w,.79-h,.185,x,(.79+h)/2,z-.069,"#5c574a",{tu:1.5});
      box("rivieraPlaster",w*Math.hypot(1,slope)-.006,i===0?.316:.245,.242,x,h,z-.053,
        i===0?"#c9b693":i%2?"#ac9e87":"#bfb198",{rz:Math.atan(slope),tu:1.28});
    }
    for(const side of [-1,1]){
      for(let i=0;i<17;i++){
        const x=cx+side*(2.36+R()*.53), y=.686+R()*.2;
        for(let k=0;k<3+R()*9;k++)put("plain",new THREE.OctahedronGeometry(1),
          x+.063*Math.sin(i+k),y-.071*k,z+.107+R()*.04,
          k%3?"#495434":"#707038",{sx:.058,sy:.105,sz:.041,rz:R()-.5});
      }
    }
  }
}

// Small rowing tender tied to the existing quay ring. Its hull, thwarts,
// tow line and marginal reeds stay water-side of the unwalkable boundary.
function varnTender(){
  const X=-5.89,Z=52.46,rand=rng32(8103),V=(x,y,z)=>new THREE.Vector3(X+x,y,Z+z);
  const frames=[[-2.23,.04,.17],[-1.91,.35,.099],[-1.52,.559,.02],[-.89,.664,-.04],
    [-.26,.713,-.08],[.58,.709,-.078],[1.28,.647,-.042],[2,.545,.043]];
  const colors=["#693c29","#2d6c6b","#418681","#b99162","#224743"];
  const path=(pts,r,c)=>put("plain",new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),
    16,r,6,false),0,0,0,c);
  const point=([z,w,h],s,i)=>V(s*w*(.55+.09*i),-.71+(h+.71)*i/5,z*(.91+.018*i));
  // Local strakes share a distressed painted finish with the larger launch.
  // Give each a different offset in the shipyard's paint atlas.
  for(const s of [-1,1]){
    for(let i=1;i<=5;i++){
      const p=[],uv=[],ix=[],u=rand();
      for(let k=0;k<frames.length;k++){
        const f=frames[k],j=k*2;
        for(const l of [i-1,i]){
          p.push(...point(f,s,l).toArray());
          uv.push(u+f[0]*.52,.183*l);
        }
        if(k)ix.push(j-2,j-1,j,j-1,j+1,j);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
      if(s<0)ix.reverse();
      g.setIndex(ix);g.computeVertexNormals();
      put("launchEnamel",g,0,0,0,colors[i-1]);
      g.setIndex(ix.slice().reverse());g.computeVertexNormals();
      put("planks",g,0,0,0,"#ab9172");
      path(frames.map(f=>point(f,s,i)),i===5?.033:.009,i===5?"#754d32":"#382a21");
    }
    for(const f of frames.slice(2,-1)){
      const v=point(f,s,5);v.x-=s*.033;
      seg("wood",V(s*.31,-.52,f[0]),v,.045,"#765038");
    }
  }
  for(const f of [frames[0],frames[7]]){
    const [z,w,h]=f;
    // Cut the transom to the ends of the planks, including the rake of
    // the bottom boards. A vertical rectangular plate leaves visible gaps.
    for(let i=1;i<=5;i++){
      const p=[],ix=[0,1,2,0,2,3];
      for(const [side,t] of [[-1,i-1],[1,i-1],[1,i],[-1,i]])p.push(...point(f,side,t).toArray());
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute([0,0,1,0,1,.28,0,.28],2));
      if(z<0)ix.reverse();
      g.setIndex(ix);g.computeVertexNormals();
      put("launchEnamel",g,0,0,0,colors[i-1]);
      g.setIndex(ix.slice().reverse());g.computeVertexNormals();
      put("planks",g,0,0,0,"#9f805d");
      seg("wood",point(f,-1,i),point(f,1,i),.014,"#533621");
    }
    box("planks",2*w+.045,.063,.116,X,h,Z+z,"#997654",{tu:2.12});
  }
  // Seal the narrow bow and transom above the river plane. Rectangular
  // floorboards alone expose the water between the thwarts and the stem.
  const liner=[],indices=[],uv=[];
  for(const f of frames){
    const j=liner.length/3;
    for(const s of [-1,1]){
      const v=point(f,s,5*.18/(f[2]+.71));
      liner.push(...v.toArray());
      uv.push(v.z,v.x);
    }
    if(j)indices.push(j-2,j,j-1,j-1,j,j+1);
  }
  const floor=new THREE.BufferGeometry();
  floor.setAttribute("position",new THREE.Float32BufferAttribute(liner,3));
  floor.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  floor.setIndex(indices);floor.computeVertexNormals();
  put("planks",floor,0,0,0,"#61472f");
  for(let j=-2;j<=2;j++)box("planks",.17,.074,3.48,X+j*.172,-.465,Z+.201,"#8d7256",{tu:2});
  for(const [z,w,h] of [frames[2],frames[4],frames[6]]){
    box("planks",w*1.84,.065,.269,X,h-.132,Z+z,"#b2987c",{tu:2});
  }
  for(let i=0;i<3;i++)put("plain",new THREE.TorusGeometry(.087+i*.023,.014,5,18),
    X+.28,-.175,Z+1.28,"#b69567",{rx:Math.PI/2});
  path([V(-.446,.086,1.95),V(-.59,-.102,1.86),V(-.814,-.241,1.666),V(-.932,-.19,1.54)],.022,"#ae9060");
  for(const z of [46.22,49.46,55.69,58.14]){
    for(let j=0;j<31;j++){
      const p=V(-.921+rand()*.21,-.56,z-Z+rand()*.81);
      const q=p.clone().add(new THREE.Vector3(rand()*.32-.16,.54+rand()*.57,rand()*.22-.11));
      const stem=new THREE.CylinderGeometry(j%5?.002:.007,.017,p.distanceTo(q),4);
      stem.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0,1,0),q.clone().sub(p).normalize())));
      put("plain",stem,(p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,j%2?"#656432":"#85793a");
      if(j%5===0)put("plain",new THREE.CylinderGeometry(.023,.033,.197,6),q.x,q.y,q.z,"#7c552f");
    }
  }
}
