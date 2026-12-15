// One print run for six bolts, wound thread, dressmaker's tape and the
// maker's plate. Its UV islands are unrelated to the two-runner rug atlas.
function vellaraTailorPrint(g,w,h){
  const rand=rng32(59903),tau=2*Math.PI;
  // Preserve the pattern pieces in the original 1024-unit drafting grid.
  // Rasterise their paths at print resolution before weaving the yarn.
  g.save();
  g.scale(w/1024,h/1024);
  function patch(c,x,y,a,b){g.fillStyle=c;g.fillRect(x,y,a,b);}
  function petal(c,x,y,a,b,t){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,t,0,tau);g.fill();
  }
  const dyes=[
    ["#28555b","#e0bc72","#a04c34"],["#8b392c","#e2ae68","#362535"],
    ["#ebddbf","#ae9064","#887456"],["#3b495d","#bcb38e","#874d3c"],
    ["#b46b38","#e7ce9e","#6a2925"],["#eff0df","#4e7771","#ad5730"]
  ];
  for(const [n,[base,edge,accent]] of dyes.entries()){
    g.save();g.translate(256*(n%4),512*(n>>2));
    patch(base,0,0,256,512);
    if(n%2){
      // Madras checks, paired pinstripes and stitched selvages.
      for(let x=18;x<256;x+=55){
        patch(accent+"94",x,0,18,512);patch(edge,x+20,0,2,512);
        patch(edge+"af",x-4,0,1,512);
      }
      for(let y=14;y<512;y+=57){
        patch(accent+"98",0,y,256,15);patch(edge,0,y+17,256,2);
        patch(edge+"a0",0,y+21,256,1);
      }
    }else{
      for(let j=0;j<9;j++)for(let i=0;i<3;i++){
        const x=62+i*65,y=31+j*55;
        g.save();g.translate(x,y);
        if((i+j)%2){
          for(const sign of [-1,1]){
            petal(accent,sign*6,0,4,12,sign*.49);
            petal(edge,sign*6,-2,1.3,8,sign*.49);
          }
        }else{
          for(let k=0;k<8;k++){g.rotate(tau/8);petal(edge,0,-13,3.6,8,0);}
          petal(accent,0,0,7,7,0);petal(edge,0,0,2,2,0);
        }
        g.restore();
      }
    }
    for(const side of [0,1]){
      g.save();if(side){g.translate(256,0);g.scale(-1,1);}
      patch(accent,5,0,16,512);patch(edge,8,0,2,512);patch(edge,18,0,2,512);
      for(let y=0;y<512;y+=6)patch("#f3debc",12,y,2,3);
      g.restore();
    }
    for(const y of [6,493]){patch(edge,5,y,246,10);patch(accent,5,y+4,246,3);}
    g.restore();
  }
  // Wound cotton. Fine diagonal returns break up horizontal courses.
  patch("#eee7d7",512,512,256,512);
  for(let j=0;j<370;j++){
    const y=520+492*rand();
    g.strokeStyle=j%3?"#43342b48":"#ffffffc7";g.lineWidth=.5+rand()*2;
    g.beginPath();g.moveTo(512,y);g.lineTo(768,y+(j%5?2:15)*(rand()-.5));g.stroke();
  }
  patch("#eac16e",768,512,60,512);
  for(let j=0;j<100;j++){
    const y=518+5*j;
    patch("#403328",772,y,j%10?j%5?7:14:25,1.7);
    if(!(j%10)){g.fillStyle="#332110";g.font="bold 16px serif";g.fillText(String(10+j/2),799,y+5);}
  }
  // The last strip wraps all the way around the bent arm. Keep the
  // transfer under its glossy finish, separate from the polished hardware.
  patch("#121619",828,512,196,512);
  g.save();g.translate(926,768);g.scale(1.375,1);g.rotate(-tau/4);
  g.textAlign="center";g.font="bold 19px serif";
  g.fillStyle="#f4d493";g.fillText("VELLARA",0,6,98);
  for(const s of [-1,1]){
    patch("#d2a462",-49,s*10,98,1.1);
    for(let k=0;k<4;k++){
      const x=s*(54+k*6);
      for(const a of [-1,1])petal("#ba853e",x,a*(6-k),1.4,5-k*.65,-s*a*.77);
    }
    for(const x of [-153,136,206]){
      patch("#ab7434",x,-17,1,34);
      patch("#ddb466",x+s*2.2,-17,.9,34);
    }
  }
  for(const x of [-129,-87,86,169]){
    g.save();g.translate(x,0);
    g.strokeStyle="#c08d48";g.lineWidth=1.2;
    g.beginPath();g.arc(0,0,12,0,tau);g.stroke();
    for(let i=0;i<10;i++){
      g.rotate(tau/10);
      petal("#e6b965",0,-7,1.5,4,.34);
      petal("#b47e37",0,-14,1.2,1.2,0);
    }
    g.restore();
  }
  g.restore();
  g.restore();
  // Alternating yarns rise over and dip under their neighbours. Slubs
  // extend along one thread only. Exclude metalwork from the weave.
  const image=g.getImageData(0,0,w,h),d=image.data;
  const slub=Float32Array.from({length:w+h},()=>6*(rand()-.5));
  const finish=w*830/1024;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    const noise=rand()-.5;
    if(x>=finish&&y>=h/2){
      const wear=noise*6;
      d[i]+=wear;d[i+1]+=wear;d[i+2]+=wear;
      continue;
    }
    const warp=((x>>2)^(y>>2))&1;
    const thread=warp?x:y,light=thread&3;
    const rise=(light===0?-14:light===1?10:light===2?7:-4)+slub[warp?x:w+y];
    const crossed=((warp?y:x)&3)===0?-.025:.012;
    const gain=1+rise*.0042+crossed;
    for(let k=0;k<3;k++)d[i+k]=d[i+k]*gain+rise*.4+noise*12;
  }
  g.putImageData(image,0,0);
}

function vellaraTailorMaterials(){
  if(BK.vellaraTailorPrint)return;
  vellaraCounterMaterials();
  freightMaterial("vellaraTailorPrint",2048,2048,vellaraTailorPrint,.16,0,.91);
  MAT.vellaraTailorPrint.side=THREE.DoubleSide;
}

function tailorPrint(g,index){
  const uv=g.attributes.uv;
  const [x,y,w,h]=index===7?[771,516,52,500]:
    [(index%4)*256+5,(index>>2)*512+5,246,502];
  for(let i=0;i<uv.count;i++)
    uv.setXY(i,(x+uv.getX(i)*w)/1024,1-(y+(1-uv.getY(i))*h)/1024);
  return g;
}

// Maple bobbins have a projecting spindle and a shallow waist between
// the flanges. The underside is the shelf contact, even on upper rows.
let tailorReel;
function vellaraBobbin(f,u,y,z,col){
  vellaraTailorMaterials();
  vellaraSpool(u,y,z,col,(key,g,x,h,d,c)=>fput(key,g,f,x,h,d,c));
}
function vellaraSpool(x,y,z,col,add){
  if(!tailorReel){
    const lathe=points=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),12);
    const thread=lathe([[.034,.012],[.041,.016],[.039,.029],[.04,.083],[.042,.111],[.036,.122]]);
    thread.userData.hearthLight=Array.from({length:thread.attributes.position.count},
      (_,i)=>[.43,.8,1.06,1.12,.89,.48][i%6]);
    const lip=lathe([[.011,0],[.044,0],[.047,.003],[.047,.011],[.044,.014],[.011,.014]]);
    tailorReel={thread:tailorPrint(thread,6),lip,shaft:new THREE.CylinderGeometry(.012,.012,.148,9)};
  }
  add("vellaraTailorPrint",tailorReel.thread,x,y,z,col);
  for(const dy of [0,.121])add("wood",tailorReel.lip,x,y+dy,z,"#efc287");
  add("metal",tailorReel.shaft,x,y+.074,z,"#866338");
}

// The two outer pegs flank the shears. Hang folded sample booklets on
// actual wire loops, with shorter pieces over a contrasting backing.
function vellaraSwatches(f,u,y,width){
  vellaraTailorMaterials();
  for(const s of [-1,1]){
    const center=u+s*.34*width,w=Math.min(.204,width*.225);
    fput("ewerBrass",new THREE.TorusGeometry(.029,.003,5,16),f,center,y-.054,.084,"#fff7de");
    for(let j=0;j<3;j++){
      const len=(s>0?.294:.242)-j*.056;
      const g=new THREE.PlaneGeometry(1,1,16,6),{position:p,uv}=g.attributes;
      const tint=g.userData.hearthLight=new Float32Array(p.count);
      for(let i=0;i<p.count;i++){
        const a=uv.getX(i)-.5,t=1-uv.getY(i),q=Math.cos(a*19+t*.7);
        p.setXYZ(i,a*w*(.89+.11*t),-len*t+.006*q*t,.009*t*q+.012*t*t);
        tint[i]=.77+.21*q+.15*t;
      }
      g.computeVertexNormals();
      fput("vellaraTailorPrint",tailorPrint(g,j+(s>0?3:0)),f,center,y-.085,.074+j*.009,"#fffbed");
    }
    fbox("wood",f,center,y-.084,.083,w,.033,.032,"#bf8758");
    for(const k of [-1,1])fput("ewerBrass",new THREE.CylinderGeometry(.006,.006,.006,8),
      f,center+.39*w*k,y-.084,.101,"#efe9cc",{rx:Math.PI/2});
  }
}

// A continuous swept section keeps both the highlight and the gilt transfer
// intact from the nose of the machine, through the arch and down to the bed.
// Each station gives outer x/y, inner x/y and half-depth in millimetres.
function vellaraIronArm(){
  const sections=[
    [-210,157,-166,157,23],[-215,190,-165,190,26],
    [-222,235,-161,210,32],[-216,292,-156,221,37],
    [-154,292,-141,220,35],[-82,278,-83,219,30],
    [-7,279,-7,220,31],[74,297,62,210,38],
    [177,297,90,190,49],[184,203,99,165,43],
    [171,140,102,134,39],[174,91,97,92,43],[192,52,80,52,56]
  ];
  const path=k=>new THREE.CatmullRomCurve3(sections.map(s=>
    new THREE.Vector3(s[k]*.001,s[k+1]*.001,s[4]*.001)),false,"catmullrom",.42);
  const outside=path(0),inside=path(2),segments=32,rings=72;
  const geo=new THREE.PlaneGeometry(1,1,segments,rings);
  const {position,normal,uv}=geo.attributes;
  const shade=geo.userData.hearthLight=new Float32Array(position.count);
  for(let j=0;j<=rings;j++){
    const t=j/rings,A=outside.getPoint(t),B=inside.getPoint(t);
    for(let i=0;i<=segments;i++){
      const u=i/segments,a=(u-.5)*Math.PI*2,blend=.5+.5*Math.sin(a),n=j*(segments+1)+i;
      position.setXYZ(n,B.x+(A.x-B.x)*blend,B.y+(A.y-B.y)*blend,A.z*Math.cos(a));
      uv.setXY(n,(926+(.5-u)*176)/1024,(28+t*456)/1024);
      shade[n]=(.83+.17*blend)*(1-.68*Math.exp(-Math.max(0,position.getY(n)-.052)*52));
    }
  }
  geo.computeVertexNormals();
  // The UV cut runs down the back. Weld the normals across it.
  for(let j=0;j<=rings;j++){
    const a=j*(segments+1),b=a+segments;
    const v=new THREE.Vector3().fromBufferAttribute(normal,a)
      .add(new THREE.Vector3().fromBufferAttribute(normal,b)).normalize();
    for(const i of [a,b])normal.setXYZ(i,v.x,v.y,v.z);
  }
  return geo;
}

let vellaraWorkLight;
function vellaraTailor(f,u,base,rand,roomId){
  vellaraTailorMaterials();
  const side=roomId===22?"West":roomId===23?"East":"";
  const casting="vellaraEnamel"+(side||"Domestic"),enamel="vellaraPolish"+side;
  for(const key of [casting,enamel]){
    if(!MAT[key]){
      const m=MAT[key]=key===casting?
        std({map:MAT.vellaraTailorPrint.map,roughness:.243,metalness:side?.055:.28},{roomLight:true}):
        std({roughness:.254,metalness:.51});
      // Lacquer is a dielectric on top of the iron. Retain the darker
      // eastern room but recover half the measured difference in stops.
      if(side)shopFinish(m,1.04*(side==="East"?Math.sqrt(.1171/.08665):1),
        side==="West"?"tanners-west":"tanners-east");
      SHARED_MATS.add(m);
    }
    if(!BK[key])BK[key]=new Batch();
  }
  // One local linear RGB transfer per generated vertex. Only these two
  // benches have a bake. Other layouts keep their own vertex colours.
  if(side&&!vellaraWorkLight)
    vellaraWorkLight=new Uint8Array(assetBytes("@@SALVO_ASSET:assets/props/vellara/workroom.rgb@@"));
  const length=side?vellaraWorkLight.length/2:0;
  const start=side==="East"?length:0;
  let at=start;
  vellaraBenchParts(rand,casting,enamel,(mat,g,x,y,z,c,o)=>{
    const data=g.userData,source=data.hearthLight;
    if(side){
      const rgb=data.roomRadiance=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<rgb.length;i++){
        const k=source?.[Math.floor(i/3)]??1;
        rgb[i]=k*(.28+.72*vellaraWorkLight[at++]/255);
      }
    }
    fput(mat,g,f,u+x,base+.012+y,z,c,o);
    // Shelf spools reuse the same geometry without bench contact.
    if(side)delete data.roomRadiance;
  });
  if(at-start!==length)throw Error("Rebake Tanners’ Lane vertex lighting");
}

// Shared by the offline tracer and both shop batches. Local +Z faces
// the viewer, Y zero is the top of the cutting board.
function vellaraBenchParts(rand,casting,enamel,add){
  const gold="ewerBrass",brass="#ffe1a1",iron="#171a1d",cloth="vellaraTailorPrint",tau=2*Math.PI;
  const bar=(x,y,z,w,a,d,c,m="metal",rz=0)=>add(m,new THREE.BoxGeometry(w,a,d),x,y,z,c,{rz});
  const pin=(x,y,z,r,a,c=brass,m=gold,rx=0,rz=0)=>
    add(m,new THREE.CylinderGeometry(r,r,a,16),x,y,z,c,{rx,rz});
  const ring=(x,y,z,r,t,c,m,ry=0)=>add(m,new THREE.TorusGeometry(r,t,7,32),x,y,z,c,{ry});
  const line=(points,r,c,m)=>add(m,new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),20,r,6,false),0,0,0,c);

  // Retain the seven layout draws used by the original sewing station.
  const yarn=["#d68f52","#ad4940","#31555b","#e6c28b","#763441","#568881"];
  const reels=Array.from({length:3},(_,i)=>[.448+.137*i,.149+rand()*.036,yarn[rand()*6|0]]);
  const dye=rand()*6|0;
  // A fine grid receives the silhouettes of the small bench fittings.
  const board=new THREE.PlaneGeometry(1.79,.35,160,32).rotateX(-Math.PI/2);
  const top=board.attributes.position,shade=board.userData.hearthLight=new Float32Array(top.count);
  for(let i=0;i<top.count;i++){
    shade[i]=.86+.25*(top.getZ(i)+.223)/.398;
  }
  add("wood",board,0,0,.223,"#f0bd8b");
  bar(0,-.0064,.223,1.79,.0112,.35,"#b88151","wood");
  // Lipped walnut plinth. The inset bed and the two gold lines follow
  // rounded corners, including the return behind the wheel.
  bar(0,.009,.213,.549,.018,.219,"#865132","wood");
  bar(0,.019,.213,.558,.007,.23,"#b6764b","wood");
  bar(0,.028,.213,.54,.012,.218,"#9e5734","wood");
  const plate=(x,y,z,w,d,thick,r,c)=>{
    const shape=new THREE.Shape();
    const a=w/2,b=d/2;
    shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
    shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);
    shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);
    shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
    add(enamel,new THREE.ExtrudeGeometry(shape,{depth:thick,curveSegments:4,
      bevelSize:.0008,bevelThickness:.0005,bevelSegments:2}),x,y,z,c,{rx:-tau/4});
  };
  const nickel="#b6b3a7";
  plate(-.021,.034,.213,.441,.193,.012,.013,iron);
  plate(-.021,.046,.213,.424,.18,.001,.011,"#deb166");
  plate(-.021,.047,.213,.419,.175,.003,.009,iron);
  for(const x of [-.225,.185])for(const z of [.132,.294]){
    pin(x,.0501,z,.0042,.0013,nickel,enamel);
    bar(x,.0509,z,.006,.0006,.001,iron);
  }
  plate(-.181,.050,.213,.062,.17,.001,.003,nickel);
  pin(-.181,.051,.214,.042,.002,nickel,enamel);
  for(const x of [-.212,-.147])pin(x,.052,.214,.002,.001,iron,enamel);
  add(casting,vellaraIronArm(),0,0,.213,"#fffdf9");
  pin(.136,.057,.213,.058,.013,iron,enamel);
  pin(.136,.065,.213,.053,.003,brass);
  // An embossed seal fits the round boss below the handwheel shaft.
  pin(.137,.232,.256,.031,.015,"#805228",enamel,tau/4);
  pin(.137,.232,.264,.0285,.002,brass,gold,tau/4);
  ring(.137,.232,.266,.024,.0014,"#a5723e",enamel);
  ring(.137,.232,.266,.020,.0013,brass,gold);
  for(const s of [-1,1]){
    const x=.137+s*.0065;
    bar(x,.232,.266,.003,.031,.002,"#5e341c","metal",-s*.414);
  }
  // Polished cheek and tensioner. A second shaft reaches the foot. The
  // split toe bears on the cloth immediately in front of the needle.
  pin(-.188,.176,.213,.025,.039,iron,enamel);
  pin(-.188,.154,.213,.022,.005,nickel,enamel);
  pin(-.189,.297,.213,.018,.01,iron,enamel);
  pin(-.189,.311,.213,.005,.024,nickel,enamel);
  pin(-.189,.325,.213,.008,.007,nickel,enamel);
  add(enamel,new THREE.SphereGeometry(1,20,14),-.219,.24,.213,nickel,{sx:.011,sy:.054,sz:.031});
  for(const y of [.207,.274])pin(-.227,y,.213,.003,.006,iron,enamel,0,tau/4);
  pin(-.189,.206,.244,.016,.021,nickel,enamel,tau/4);
  pin(-.189,.206,.258,.013,.009,iron,enamel,tau/4);
  pin(-.189,.206,.265,.006,.009,nickel,enamel,tau/4);
  pin(-.193,.109,.202,.005,.089,nickel,enamel);
  pin(-.179,.128,.222,.004,.065,nickel,enamel);
  pin(-.179,.097,.222,.007,.01,iron,enamel);
  pin(-.179,.074,.222,.00093,.042,nickel,enamel);
  bar(-.183,.062,.202,.027,.012,.011,nickel);
  for(const [x,y] of [[-.186,.0559],[-.174,.05695]]){
    bar(x,y,.221,.006,.004,.044,nickel);
    bar(x,y+.002,.244,.006,.004,.012,nickel,"metal",.04);
  }
  pin(.052,.305,.213,.003,.069,nickel,enamel);
  for(const y of [.295,.331])pin(.052,y,.213,.019,.004,"#e4af6b","wood");
  add(cloth,tailorPrint(new THREE.CylinderGeometry(.015,.015,.034,18),6),
    .052,.313,.213,"#c79460");
  pin(-.131,.285,.228,.0018,.0065,nickel,enamel);
  ring(-.131,.294,.228,.006,.0014,nickel,enamel,tau/4);
  line([[.052,.322,.227],[-.131,.294,.228],[-.203,.212,.255],
    [-.196,.196,.256],[-.18,.205,.255],[-.178,.158,.234],[-.179,.057,.222]],
    .00056,"#e8c58a","fabric");

  // Rim, spokes, hub and projecting wooden grip. The wheel shares its
  // axis with the horizontal shaft and its grip has room to turn.
  const cxWheel=.221,cyWheel=.252;
  pin(.186,cyWheel,.213,.016,.12,nickel,enamel,0,tau/4);
  for(const x of [.201,.237])pin(x,cyWheel,.213,.029,.008,iron,enamel,0,tau/4);
  ring(cxWheel,cyWheel,.213,.085,.009,iron,enamel,tau/4);
  const rim=new THREE.LatheGeometry([[.089,-.012],[.096,-.012],[.097,-.009],
    [.097,.009],[.096,.012],[.089,.012],[.089,-.012]].map(p=>new THREE.Vector2(...p)),48);
  add(enamel,rim,cxWheel,cyWheel,.213,nickel,{rz:tau/4});
  for(let i=0;i<3;i++)pin(cxWheel,cyWheel,.213,.0047,.168,iron,enamel,i*tau/6);
  pin(.249,cyWheel,.213,.021,.013,nickel,enamel,0,tau/4);
  pin(.258,cyWheel,.213,.014,.006,brass,gold,0,tau/4);
  line([[.238,.252,.213],[.258,.222,.242],[.268,.174,.272],
    [.269,.138,.285],[.253,.106,.286],[.23,.067,.281]],.009,iron,enamel);
  pin(.23,.05,.281,.018,.034,iron,enamel);
  pin(.269,.138,.285,.024,.026,iron,enamel,0,tau/4);
  pin(.286,.138,.285,.014,.014,brass,gold,0,tau/4);
  line([[.289,.138,.285],[.294,.117,.27],[.294,.096,.248]],.006,nickel,enamel);
  pin(.319,.096,.248,.004,.064,nickel,enamel,0,tau/4);
  add("wood",new THREE.SphereGeometry(1,16,10),.326,.096,.248,"#b26634",
    {sx:.026,sy:.011,sz:.011});


  // Three compressed folds per bolt. Carry the print over the rounded
  // noses. The cut ends have their own grain instead of collapsed UVs.
  for(let j=0;j<5;j++){
    const t=.046/3,turn=.072*Math.sin(j*7.2);
    for(let k=0;k<3;k++){
      const phase=j*2.31+k*.79,w=.394-j*.013-.004*k,d=.236-.009*j+.007*Math.cos(phase);
      const g=new THREE.BoxGeometry(w,t,d,14,6,8),{position:p,normal,uv}=g.attributes;
      const tint=g.userData.hearthLight=new Float32Array(p.count);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)/w,y=p.getY(i)/t,z=p.getZ(i)/d;
        const bulge=Math.cos(Math.PI*y);
        const overhang=Math.abs(x)**4+Math.abs(z)**4;
        const pinch=.0015*Math.sin(12*x+8*z+j*1.41)*(x*x+z*z);
        const hem=.003*Math.sin(14*x+phase)+.0015*Math.cos(29*x-2*phase);
        p.setXYZ(i,x*(w+.008*bulge)+.003*Math.sin(6*z+phase),y*t+pinch,
          z*(d+.013*bulge+2*hem)-.023*z*overhang);
        if(Math.abs(normal.getX(i))>.5)uv.setXY(i,.45+.64*z,.6+.025*y);
        else uv.setXY(i,.5+x,.56+.064*k-.405*z+.026*y);
        const edge=Math.abs(normal.getY(i))<.5;
        tint[i]=edge?.46+.39*bulge+.13*y:
          y>0?.97-.23*Math.exp(-5*Math.abs(x+.095)):.54;
      }
      g.computeVertexNormals();
      add(cloth,tailorPrint(g,(j+dye)%6),-.625+.008*Math.cos(j),j*.046+t*(k+.5),.224,
        "#fff4de",{ry:turn});
    }
  }

  // Cut on the bias. Feed the cloth beneath the foot and over the lip
  // before allowing the hanging portion to fan out across the drawers.
  function drape(print,path,w,curl,offset){
    const across=print===7?6:48,down=64;
    const g=new THREE.PlaneGeometry(1,1,across,down),{position:p,uv}=g.attributes;
    const tint=g.userData.hearthLight=new Float32Array(p.count);
    const curve=new THREE.CatmullRomCurve3(path.map(point=>new THREE.Vector3(...point)));
    const step=(x,start,end)=>THREE.MathUtils.smoothstep(-x,start,end);
    for(let j=0;j<=down;j++){
      const t=j/down,q=curve.getPointAt(t);
      const loose=Math.max(0,Math.min(1,(-q.y+.02)*4.4));
      for(let i=0;i<=across;i++){
        const a=i/across-.5,n=(across+1)*j+i;
        const fold=Math.sin(a*29+t*1.6)+.44*Math.cos(a*45-t*2.5);
        const ripple=curl*fold;
        // Drop over the left lip of the bed, then the wooden plinth.
        // The narrow measuring tape follows a different support profile.
        const x=q.x+a*w*(1+.28*loose);
        const drop=print===7?0:Math.min(.016*step(x,.237,.263)+.033*step(x,.274,.328),
          Math.max(0,q.y-.006));
        const rise=print===7?.00028:.0009;
        p.setXYZ(n,x,q.y+rise*fold+.011*loose*ripple-drop,q.z+loose*(.022+.014*ripple));
        tint[n]=.93+.19*loose*ripple-.34*Math.exp(-85*(t-offset)**2)-drop*3;
      }
    }
    g.computeVertexNormals();
    add(cloth,tailorPrint(g,print),0,0,0,"#fff9ec");
  }
  drape(2,[[-.179,.053,.135],[-.18,.054,.219],[-.176,.053,.286],[-.174,.054,.311],
    [-.172,.041,.328],[-.173,.017,.338],[-.177,.0045,.358],[-.177,.0042,.388],
    [-.177,.0044,.402],[-.179,-.04,.411],[-.192,-.218,.414],
    [-.243,-.477,.416]],.314,1,.112);
  drape(7,[[-.67,.232,.154],[-.66,.2318,.254],[-.652,.232,.321],[-.651,.217,.341],
    [-.648,.128,.348],[-.646,.038,.356],[-.644,.006,.366],[-.64,.002,.38],
    [-.638,.002,.399],[-.64,-.034,.411],[-.654,-.238,.417]],.026,.25,.036);
  for(const [x,z,c] of reels)vellaraSpool(x,0,z,c,add);
  // A tomato pincushion. Compression under the six binding threads
  // pulls the sides inward and the crown down into a covered button.
  const cx=.581,cz=.307;
  pin(cx,.007,cz,.071,.014);
  const contour=[[.047,.014],[.054,.014],[.061,.019],[.066,.027],[.068,.037],
    [.065,.047],[.057,.056],[.046,.063],[.034,.067],[.023,.068],[.014,.067],[.005,.063]];
  const pad=new THREE.LatheGeometry(contour.map(([r,y])=>new THREE.Vector2(r,y)),36);
  const {position:p,normal,uv}=pad.attributes,rows=contour.length;
  const light=pad.userData.hearthLight=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const a=tau*uv.getX(i),[r,y]=contour[i%rows];
    const draw=((1+Math.cos(6*a))/2)**4,side=Math.min(1,(y-.014)*110);
    const puff=.018*Math.cos(3*a+.8)+.015*Math.sin(2*a);
    const radius=r*(1+side*(puff-.117*draw));
    const rise=Math.max(0,y-.043)*(puff-.16*draw);
    p.setXYZ(i,Math.sin(a)*radius,y+rise,Math.cos(a)*radius);
    uv.setY(i,.28+.24*uv.getY(i));
    light[i]=(.55+.54*side)*(1-.42*draw)*(r<.015?.72:1);
  }
  pad.computeVertexNormals();
  // Split UVs at the back of the binding, with a smooth shading join.
  for(let i=0;i<rows;i++){
    const j=p.count-rows+i;
    const n=new THREE.Vector3().fromBufferAttribute(normal,i)
      .add(new THREE.Vector3().fromBufferAttribute(normal,j)).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);normal.setXYZ(j,n.x,n.y,n.z);
  }
  add(cloth,tailorPrint(pad,6),cx,0,cz,"#ae4331");
  const seat=(k,j)=>new THREE.Vector3().fromBufferAttribute(p,k*rows+j);
  for(let k=0;k<36;k+=6){
    const path=new THREE.CatmullRomCurve3(contour.slice(1).map((_,j)=>seat(k,j+1)));
    add("fabric",new THREE.TubeGeometry(path,16,.00072,4),cx,0,cz,"#c28b53");
  }
  add("fabric",new THREE.TorusGeometry(.0557,.0012,5,36).rotateX(tau/4),cx,.0152,cz,"#8e5331");
  add("fabric",new THREE.SphereGeometry(.01,12,6),cx,.063,cz,"#832e28",{sy:.52});

  // Anchor each tilted shaft at a vertex of the compressed cloth, with
  // 3 mm inside the stuffing and the other end inside the glass bead.
  const pins=[[2,8,.024,.26,.13],[4,7,.018,.36,-.14],[9,8,.021,.23,-.22],
    [14,7,.025,.13,-.34],[20,9,.019,-.28,-.14],[28,8,.024,-.19,.15],[33,7,.021,-.32,.21]];
  for(const [j,[k,row,len,x,z]] of pins.entries()){
    const axis=new THREE.Vector3(x,1,z).normalize(),start=seat(k,row);
    const mid=start.clone().addScaledVector(axis,(len-.003)/2);
    const end=start.addScaledVector(axis,len);
    const stem=new THREE.CylinderGeometry(.00036,.00036,len+.003,5,1,true);
    stem.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis));
    add("metal",stem,cx+mid.x,mid.y,cz+mid.z,"#c5cbca");
    add("plain",new THREE.SphereGeometry(.00195,6,4),cx+end.x,end.y,cz+end.z,j%2?"#e9c66c":"#eee2ca");
  }
}

// Tanners’ Lane. The courier's basket fits the luggage reservation.
// Local depth starts 90 mm in from the wall. Dimensions are in metres.
function vellaraClothHamper(f,u,base,seed){
  vellaraTailorMaterials();
  const random=rng32(seed),tau=2*Math.PI,cloth="vellaraTailorPrint";
  const place=(key,g,tint)=>fput(key,g,f,u,base,.19,tint);
  const floor=.016,stakes=40,rim=.276;
  // Shared surface grid for the willow ribbons and the cut ends. Preserve
  // the split UVs at a loop but smooth its two coincident rows together.
  function surface(cols,rows,sample,loop=false){
    const g=new THREE.PlaneGeometry(1,1,cols,rows);
    const {position:p,uv,normal}=g.attributes;
    const light=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const [x,y,z,s,t,k]=sample(uv.getX(i),uv.getY(i));
      p.setXYZ(i,x,y,z);uv.setXY(i,s,t);light[i]=k;
    }
    g.computeVertexNormals();
    if(loop){
      const join=(i,j)=>{
        const v=new THREE.Vector3().fromBufferAttribute(normal,i)
          .add(new THREE.Vector3().fromBufferAttribute(normal,j)).normalize();
        normal.setXYZ(i,v.x,v.y,v.z);normal.setXYZ(j,v.x,v.y,v.z);
      };
      for(let i=0;i<=cols;i++)join(i,rows*(cols+1)+i);
      for(let j=0;j<=rows;j++)join(j*(cols+1),j*(cols+1)+cols);
    }
    return g;
  }
  // Offset along the normal to the oval, rather than moving radially.
  // At both ends this leaves the same clearance around each upright.
  function edge(a,y,d){
    const s=Math.sin(a),c=Math.cos(a);
    const w=.268+.038*y/rim,h=.148+.019*y/rim;
    const k=d/Math.hypot(s*h,c*w);
    return [s*(w+h*k),c*(h+w*k)];
  }
  const bed=new THREE.CylinderGeometry(1,1,1,64).scale(.27,floor,.15).translate(0,floor/2,0);
  const {position:p,normal,uv}=bed.attributes;
  for(let i=0;i<p.count;i++){
    if(Math.abs(normal.getY(i))>.9)uv.setXY(i,p.getX(i)*4,p.getZ(i)*4);
    else uv.setXY(i,uv.getX(i)*6,p.getY(i)*4);
  }
  place("wood",bed,"#a77446");
  for(let j=0;j<stakes;j++){
    const upright=new THREE.CylinderGeometry(.0036,.0036,1,6,1,true);
    const {position:p,uv}=upright.attributes;
    for(let i=0;i<p.count;i++){
      const y=.005+(rim-.005)*uv.getY(i);
      const [x,z]=edge(tau*j/stakes,y,0);
      p.setXYZ(i,x+p.getX(i),y,z+p.getZ(i));
      uv.setXY(i,y*4,.017+.087*uv.getX(i));
    }
    upright.computeVertexNormals();
    place("wood",upright,j%3?"#ffebca":"#e8c794");
  }
  // Every successive course changes which side of the stake it passes.
  // The double binding twists over the tips of the uprights.
  const willow=["#ffe6c3","#ffddb1","#efbe89","#ffedc9"];
  for(let j=0;j<23;j++){
    const bound=j>=21,row=bound?rim:.022+.012*j;
    const shift=random(),sign=j%2?1:-1;
    const g=surface(stakes*(bound?4:2),6,(a,b)=>{
      const wave=sign*Math.cos(tau*a*stakes/2);
      const y=row+(bound?.0045*sign*Math.sin(tau*a*stakes/2):0)
        +(bound?.005:.0062)*Math.sin(tau*b);
      const d=(bound?.0045:.0057)*wave+(bound?.005:.0025)*Math.cos(tau*b);
      const [x,z]=edge(tau*a,y,d);
      const k=(.67+.74*Math.min(1,y/.13))*(1+.23*wave)*(.88+.48*Math.cos(tau*b));
      return [x,y,z,shift+8*a,.012+.10*b,k];
    },true);
    place("wood",g,willow[4*random()|0]);
  }

  // One wound cut length. The bottom edge is flat against the basket
  // floor. The top cut tilts with the axis. Its spiral advances one layer
  // in a turn, ending flush at the outer selvage on the patterned face.
  function roll(x,z,r,h,lean,depth,index){
    const turns=9,core=.011,pitch=(r-core)/(turns+1),cols=32;
    const start=(x<0?-1:1)*(.35+.59*random());
    function at(a,t,radius,dy=0){
      const angle=start+tau*a;
      const oval=radius*(1+.012*Math.cos(2*angle+start)+.007*t*Math.sin(3*angle-start));
      const dx=oval*Math.sin(angle),dz=oval*Math.cos(angle);
      return [x+t*lean+dx,floor+t*(h-(dx*lean+dz*depth)/h)+dy,z+t*depth+dz];
    }
    const layer=a=>r-(1-a)*pitch;
    const side=surface(cols,9,(a,t)=>{
      const [px,py,pz]=at(a,t,layer(a));
      const relief=.24+.92*Math.min(1,Math.max(0,(py-.16)/.21));
      const shade=relief*(a===0?.56:1)*(.91+.12*Math.sin(6*tau*a+t));
      return [px,py,pz,1-(1-a)*tau*r*577/246,1-(1-t)*h*577/502,shade];
    });
    place(cloth,tailorPrint(side,index),"#fffcef");
    const cut=surface(cols,turns*3,(a,t)=>{
      const row=Math.round((1-t)*turns*3),band=row%3;
      const k=core+pitch*(row/3+a),top=band?.0014:0;
      return [...at(a,1,k,top),a,.18+.13*t,[.47,1.26,1.07][band]];
    });
    const tint=["#679996","#c3765e","#f0d4a0","#798b9d","#db9c5c","#e7d8ae"][index];
    place(cloth,tailorPrint(cut,6),tint);
    const seam=surface(1,9,(a,t)=>[...at(0,t,layer(a)),.15+.03*a,.04+.92*t,.77]);
    place(cloth,tailorPrint(seam,6),tint);
    const bore=surface(cols,1,(a,t)=>[...at(a,1,core+a*pitch,-.086*(1-t)),a,.22+.31*t,.06+.42*t]);
    place(cloth,tailorPrint(bore,6),"#a66d44");
  }
  // A looser fan in the back row leaves room for the shorter cuts.
  const warm=random()<.5;
  roll(-.14,-.049,.058,.722,-.142,.012,warm?3:1);
  roll(0,-.05,.061,.859,-.021,-.024,warm?4:0);
  roll(.14,-.049,.059,.768,.142,.016,2);
  roll(-.068,.065,.059,.617,-.072,.016,warm?0:3);
  roll(.068,.065,.058,.564,.067,.015,warm?1:4);
}
