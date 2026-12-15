// One print run for six bolts, wound thread, dressmaker's tape and the
// maker's plate. Its UV islands are unrelated to the two-runner rug atlas.
function vellaraTailorPrint(g,w,h){
  const rand=rng32(59903),tau=2*Math.PI;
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
  patch("#212728",828,512,196,512);
  g.textAlign="center";g.font="bold 30px serif";
  g.fillStyle="#ebc98e";g.fillText("VELLARA",926,552,168);
  for(const y of [521,564])patch("#cb9a4d",839,y,175,2);
  // Gold transfer under the topcoat on the enameled cast-iron column.
  g.save();g.translate(926,785);
  g.strokeStyle="#dfad56";g.lineWidth=2;
  g.beginPath();g.arc(0,0,48,0,tau);g.stroke();
  for(let i=0;i<12;i++){
    g.rotate(tau/12);
    petal("#d09d50",0,-31,4,12,.33);
    petal("#e6c47a",0,-12,2,7,0);
    petal("#e6c47a",0,-54,2,2,0);
  }
  g.restore();
  // Yarn highlights and tiny gaps follow the actual warp and weft.
  const image=g.getImageData(0,0,w,h),d=image.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    const q=11*(rand()-.5)+((x^y)&1?6:-5)+(x%3?2:-6)+(y%5?1:-5);
    d[i]+=q;d[i+1]+=q;d[i+2]+=q;
  }
  g.putImageData(image,0,0);
}

function vellaraTailorMaterials(){
  if(BK.vellaraTailorPrint)return;
  vellaraCounterMaterials();
  freightMaterial("vellaraTailorPrint",1024,1024,vellaraTailorPrint,.16,0,.91);
  MAT.vellaraTailorPrint.side=THREE.DoubleSide;
}

function tailorPrint(g,index){
  const uv=g.attributes.uv;
  const [x,y,w,h]=index===7?[771,516,52,500]:index===8?[831,516,190,52]:index===9?[867,726,118,118]:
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
  if(!tailorReel){
    const lathe=points=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),12);
    const thread=lathe([[.034,.012],[.041,.016],[.039,.029],[.04,.083],[.042,.111],[.036,.122]]);
    thread.userData.hearthLight=Array.from({length:thread.attributes.position.count},
      (_,i)=>[.43,.8,1.06,1.12,.89,.48][i%6]);
    const lip=lathe([[.011,0],[.044,0],[.047,.003],[.047,.011],[.044,.014],[.011,.014]]);
    tailorReel={thread:tailorPrint(thread,6),lip,shaft:new THREE.CylinderGeometry(.012,.012,.148,9)};
  }
  fput("vellaraTailorPrint",tailorReel.thread,f,u,y,z,col);
  for(const dy of [0,.121])fput("wood",tailorReel.lip,f,u,y+dy,z,"#efc287");
  fput("metal",tailorReel.shaft,f,u,y+.074,z,"#866338");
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

function vellaraTailor(f,u,base,rand){
  vellaraTailorMaterials();
  const gold="ewerBrass",brass="#ffebbf",iron="#232829",cloth="vellaraTailorPrint",tau=2*Math.PI;
  const h=base+.012;
  const add=(mat,g,x,y,z,c,o)=>fput(mat,g,f,u+x,h+y,z,c,o);
  const bar=(x,y,z,w,a,d,c,m="metal",rz=0)=>fbox(m,f,u+x,h+y,z,w,a,d,c,{rz,stretch:true});
  const pin=(x,y,z,r,a,c=brass,m=gold,rx=0,rz=0)=>
    add(m,new THREE.CylinderGeometry(r,r,a,12),x,y,z,c,{rx,rz});
  const ring=(x,y,z,r,t,c,m,ry=0)=>add(m,new THREE.TorusGeometry(r,t,6,24),x,y,z,c,{ry});
  const line=(points,r,c,m)=>add(m,new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),16,r,5,false),0,0,0,c);
  // Retain the seven layout draws used by the original sewing station.
  const yarn=["#d68f52","#ad4940","#31555b","#e6c28b","#763441","#568881"];
  const reels=Array.from({length:3},(_,i)=>[.448+.137*i,.149+rand()*.036,yarn[rand()*6|0]]);
  const dye=rand()*6|0;
  // Oak cutting board. Bake contact directly into the grain under each
  // fitting, leaving the work surface clear between the footprints.
  const board=new THREE.PlaneGeometry(1.79,.35,82,19).rotateX(-Math.PI/2);
  const top=board.attributes.position,shade=board.userData.hearthLight=new Float32Array(top.count);
  for(let i=0;i<top.count;i++){
    const x=top.getX(i),z=top.getZ(i)+.223;
    const shadow=(cx,cz,r,d)=>{
      const rx=Math.max(0,Math.abs(x-cx)-r),rz=Math.max(0,Math.abs(z-cz)-d);
      return 1-.78*Math.exp(-1250*(rx*rx+rz*rz));
    };
    let v=(.78+.36*z/.398)*shadow(-.625,.224,.166,.102)*shadow(0,.213,.266,.088)*shadow(.581,.307,.05,.043);
    for(const [a,b] of reels)v*=shadow(a,b,.027,.027);
    shade[i]=v;
  }
  add("wood",board,0,0,.223,"#f0bd8b");
  bar(0,-.0064,.223,1.79,.0112,.35,"#b88151","wood");
  // Bent iron casting, raised bed, pinstripe inlay and a stamped brass seal.
  bar(0,.014,.213,.604,.028,.236,"#77452e","wood");
  bar(0,.03,.213,.573,.007,.221,brass,gold);
  bar(0,.042,.213,.563,.018,.213,iron);
  const casting=new THREE.Shape();
  casting.moveTo(.078,.058);casting.lineTo(.209,.058);
  casting.bezierCurveTo(.193,.171,.242,.329,.122,.333);
  casting.lineTo(-.192,.309);casting.quadraticCurveTo(-.227,.308,-.221,.249);
  casting.lineTo(-.207,.18);casting.lineTo(-.16,.18);
  casting.quadraticCurveTo(-.151,.239,-.102,.237);
  casting.bezierCurveTo(.091,.241,.108,.205,.078,.058);
  add("metal",new THREE.ExtrudeGeometry(casting,{depth:.071,bevelSize:.011,
    bevelThickness:.011,bevelSegments:3,curveSegments:8}),0,0,.173,iron);
  add(cloth,tailorPrint(new THREE.PlaneGeometry(.212,.057),8),-.018,.279,.256,"#fff7df");
  for(const y of [.105,.239])
    add(cloth,tailorPrint(new THREE.PlaneGeometry(.055,.055),9),.145,y,.256,"#fff2d6");
  pin(.145,.167,.257,.037,.009,brass,gold,tau/4);
  ring(.145,.167,.263,.027,.003,"#a5754c","metal");
  pin(.145,.167,.267,.009,.006,iron,"metal",tau/4);
  pin(-.201,.242,.259,.025,.011,brass,gold,tau/4);
  pin(-.201,.242,.268,.014,.012,iron,"metal",tau/4);
  pin(-.188,.126,.211,.007,.118);
  pin(-.18,.103,.211,.0017,.095,"#cbcac1","metal");
  bar(-.183,.061,.219,.019,.006,.04,"#cecdc2");
  pin(.028,.369,.206,.004,.101);
  pin(.028,.375,.206,.022,.047,"#f4d8a2","fabric");
  for(const y of [.348,.402])pin(.028,y,.206,.026,.007);
  line([[.028,.392,.221],[-.116,.326,.253],[-.203,.27,.269],
    [-.217,.212,.256],[-.18,.061,.226]],.0014,"#e3c495","fabric");
  // The flywheel faces the end of the machine. Spokes intersect the hub.
  pin(.239,.235,.208,.019,.126,brass,gold,0,tau/4);
  ring(.27,.235,.208,.103,.012,iron,"metal",tau/4);
  ring(.277,.235,.208,.099,.004,brass,gold,tau/4);
  for(let i=0;i<3;i++)pin(.27,.235,.208,.006,.198,iron,"metal",i*tau/6);
  pin(.309,.172,.282,.009,.075,brass,gold,0,tau/4);

  // A double fold rounds the visible edge of each piece in the stack.
  for(let j=0;j<5;j++){
    const w=.393-j*.013,d=.246-.009*j;
    const g=new THREE.BoxGeometry(w,.047,d,12,5,6),{position:p,uv}=g.attributes;
    const tint=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)/w,y=p.getY(i)/.047,z=p.getZ(i)/d;
      const bulge=Math.sin(Math.PI*(y+.5));
      const crease=.0025*Math.sin(12*x+8*z+1.41*j)*(x*x+z*z);
      p.setXYZ(i,x*(w+.012*bulge),y*.047+crease,z*(d+.022*bulge));
      uv.setXY(i,x+.5,.691-.444*z+.138*y);
      tint[i]=.69+.25*bulge+.36*y;
    }
    g.computeVertexNormals();
    add(cloth,tailorPrint(g,(j+dye)%6),-.625+.008*Math.cos(j),.023+j*.046,.224,"#fff7e7",
      {ry:.062*Math.sin(j*7.2)});
  }

  // Cut on the bias. Feed the cloth beneath the foot and over the lip
  // before allowing the hanging portion to fan out across the drawers.
  function drape(print,path,w,curl,offset){
    const g=new THREE.PlaneGeometry(1,1,28,26),{position:p,uv}=g.attributes;
    const tint=g.userData.hearthLight=new Float32Array(p.count);
    const curve=new THREE.CatmullRomCurve3(path.map(point=>new THREE.Vector3(...point)));
    for(let j=0;j<=26;j++){
      const t=j/26,q=curve.getPointAt(t);
      const loose=Math.max(0,Math.min(1,(-q.y+.02)*4.4));
      for(let i=0;i<=28;i++){
        const a=i/28-.5,n=29*j+i;
        const fold=Math.sin(a*29+t*1.6)+.44*Math.cos(a*45-t*2.5);
        const ripple=curl*fold;
        p.setXYZ(n,q.x+a*w*(1+.28*loose),q.y+.002*fold+.011*loose*ripple,
          q.z+loose*(.022+.014*ripple));
        tint[n]=.93+.19*loose*ripple-.34*Math.exp(-85*(t-offset)**2);
      }
    }
    g.computeVertexNormals();
    add(cloth,tailorPrint(g,print),0,0,0,"#fff9ec");
  }
  drape(2,[[-.179,.055,.135],[-.18,.055,.219],[-.174,.055,.319],
    [-.172,.018,.357],[-.177,.011,.4],[-.179,-.04,.411],[-.192,-.218,.414],
    [-.243,-.477,.416]],.314,1,.112);
  drape(7,[[-.67,.239,.154],[-.652,.236,.322],[-.651,.217,.345],
    [-.644,.012,.37],[-.638,.006,.401],[-.654,-.238,.417]],.026,.25,.036);
  for(const [x,z,c] of reels)vellaraBobbin(f,u+x,h,z,c);
  // A tomato pincushion, with a dark brass base and glazed pin heads.
  pin(.581,.007,.307,.071,.014);
  add("fabric",new THREE.SphereGeometry(1,18,10),.581,.043,.307,"#ae4331",{sx:.076,sy:.044,sz:.067});
  for(let j=0;j<7;j++){
    const a=j*2.4,x=.581+.047*Math.cos(a),z=.307+.041*Math.sin(a),rise=.09+.013*Math.sin(j*4);
    pin(x,rise-.018,z,.0013,.036,"#c5cbca","metal");
    add("plain",new THREE.SphereGeometry(.005,6,4),x,rise,z,j%2?"#e9c66c":"#eee2ca");
  }
}
