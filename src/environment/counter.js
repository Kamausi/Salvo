// Shared shop materials. World batches keep the breakable cabinet ID.
function vellaraCounterMaterials(){
  if(BK.ewerBrass&&BK.ewerMarble&&BK.ewerDial)return;
  const rand=rng32(0x875456);
  // Fine, circumferential machining highlights, aged spotting and scratches.
  freightMaterial("ewerBrass",384,128,(g,w,h)=>{
    g.fillStyle="#dab477";g.fillRect(0,0,w,h);
    for(let y=0;y<h;y++){
      g.fillStyle="rgba(72,43,12,"+(.09*rand())+")";
      g.fillRect(0,y,w,1);
    }
    for(let i=0;i<2800;i++){
      g.fillStyle=i%4?"#654f372a":"#fff6c432";
      g.fillRect(w*rand(),h*rand(),.7+31*rand()**9,.35+rand());
    }
    for(let i=0;i<37;i++){
      const x=w*rand(),y=h*rand(),r=7+rand()*24;
      const patina=g.createRadialGradient(x,y,.1,x,y,r);
      patina.addColorStop(0,i%3?"#70523452":"#32665a41");
      patina.addColorStop(1,"#654d3200");
      g.fillStyle=patina;g.fillRect(x-r,y-r,r*2,r*2);
    }
  },.073,.68,.415,{roomLight:true});
  shopFinish(MAT.ewerBrass,1.23);
  freightMaterial("ewerDial",256,256,(g,w,h)=>{
    g.fillStyle="#f1e4c8";g.fillRect(0,0,w,h);
    g.translate(w/2,h/2);g.fillStyle="#312721";
    for(let k=-20;k<=20;k++){
      g.save();g.rotate(k*.062);
      g.fillRect(k?-1:-2,-114,k?2:4,k%5?11:26);
      g.restore();
    }
    g.fillStyle="#793424";g.fillRect(-3,-114,6,28);
    g.font="bold 28px serif";g.textAlign="center";g.fillText("10 kg",0,-42);
    g.font="bold 20px serif";g.fillStyle="#483929";g.fillText("VELLARA",0,62);
    for(let i=0;i<540;i++){
      g.fillStyle="#55382621";g.fillRect(w*rand()-128,h*rand()-128,2,2);
    }
  },0,.09,.56);
  freightMaterial("ewerMarble",1024,256,(g,w,h)=>{
    const image=g.createImageData(w,h),p=image.data;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const t=i/w*11,v=j/h*2.53;
      const warp=t+.36*v+.23*Math.sin(v*2.8+t*3.3)+.06*Math.cos(v*9-t*5.1)+.028*Math.sin(21*t+v*12);
      const a=Math.abs(Math.sin(3*warp+.023*rand())),b=Math.abs(Math.sin(7.83*warp+v*2.2));
      const vein=54*Math.exp(-48*a)+21*Math.exp(-9*a)+23*Math.exp(-37*b);
      const y=15*Math.sin(t*3.4+v*2)+7*Math.cos(19*warp+v*3)+15*(rand()-.5)-vein;
      const k=4*(j*w+i);
      p[k]=216+y;p[k+1]=192+y;p[k+2]=162+y;p[k+3]=255;
    }
    g.putImageData(image,0,0);
  },.13,.05,.48,{roomLight:true});
}

// Continuous top UVs and contact shading at the actual footprints. No
// coplanar shadow cards, so the shading follows detached counters as well.
function vellaraCounter(f,u,h,work){
  vellaraCounterMaterials();
  const w=1.788,d=.372;
  const top=new THREE.PlaneGeometry(w,d,90,22);
  top.rotateX(-Math.PI/2);
  const p=top.attributes.position,shade=new Float32Array(p.count);
  const board=work==="bakery";
  const marks=[[-.605,.23,.128,.123]];
  if(!board)marks.push([-.368,.29,.034,.034],[.368,.29,.034,.034]);
  if(work==="water")marks.push([.583,.233,.069,.069],[.79,.195,.044,.044]);
  else if(work==="market"||board)marks.push([.611,.23,.128,.123]);
  else for(let i=0;i<4;i++)marks.push([.445+i*.109,.187,.051,.051]);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)+.213;
    let k=.51+.42*Math.min(1,z/.255);
    const dx=Math.max(0,Math.abs(x)-(board?.405:.243));
    const dz=Math.max(0,Math.abs(z-(board?.214:.213))-(board?.17:.104));
    k*=1-.84*Math.exp(-1160*(dx*dx+dz*dz));
    for(const [a,b,r,s] of marks)k*=1-.89*Math.exp(-.91*(((x-a)/r)**2+((z-b)/s)**2));
    shade[i]=k;
  }
  top.userData.hearthLight=shade;
  fput("ewerMarble",top,f,u,h,.213,"#fff9f1");
  fbox("ewerMarble",f,u,h-.0095,.213,w,.017,d,"#d3c4b0",{stretch:true});
  fbox("ewerBrass",f,u,h-.02,.399,w,.006,.005,"#f8e2bc",{stretch:true});
}

function vellaraBalance(f,u,h){
  const gold="ewerBrass",ink="#293638";
  const add=(m,g,x,y,z,c,o)=>fput(m,g,f,u+x,h+y,z,c,o);
  const bar=(x,y,z,w,a,d,c,m="metal",rz=0)=>fbox(m,f,u+x,h+y,z,w,a,d,c,{rz,stretch:true});
  const turn=(x,y,z,curve,c="#fffbee",m=gold,rx=0)=>
    add(m,new THREE.LatheGeometry(curve.map(p=>new THREE.Vector2(...p)),32),x,y,z,c,{rx});
  const spindle=(x,y,z,r,a,c="#fffbee",rx=0)=>
    add(gold,new THREE.CylinderGeometry(r,r,a,20),x,y,z,c,{rx});
  // Chamfered plinth and rolled brass bead.
  const outline=new THREE.Shape();
  const pts=[[-.235,-.114],[.235,-.114],[.253,-.096],[.253,.096],[.235,.114],
    [-.235,.114],[-.253,.096],[-.253,-.096]];
  for(const [i,[x,z]] of pts.entries())if(i)outline.lineTo(x,z);else outline.moveTo(x,z);
  const base=new THREE.ExtrudeGeometry(outline,{depth:.031,bevelSize:.007,bevelThickness:.007,bevelSegments:3});
  add("metal",base,0,.007,.213,ink,{rx:-Math.PI/2});
  bar(0,.017,.328,.46,.004,.004,"#eedabc",gold);
  bar(0,.035,.328,.46,.003,.004,"#dfc29b",gold);
  turn(0,.045,.213,[[.065,0],[.067,.005],[.064,.01],[.052,.013],[.047,.02],[.04,.041],
    [.03,.123],[.039,.148],[.041,.16],[.036,.197],[.024,.211],[.003,.213]],ink,"metal");
  for(const [y,r] of [[.063,.052],[.069,.049],[.186,.042]])spindle(0,y,.213,r,.005);
  for(const s of [-1,1]){
    bar(0,.234,.21+s*.031,.402,.018,.014,ink);
    bar(0,.237,.21+s*.039,.402,.003,.002,"#ffead1",gold);
    const x=.195*s;
    bar(x*.5,.173,.21,.226,.013,.02,ink,"metal",s*.551);
    spindle(x,.235,.21,.014,.09,"#dabc90",Math.PI/2);
    spindle(x,.274,.21,.012,.099,ink);
    turn(x,.296,.21,[[.011,0],[.016,.004],[.018,.02],[.03,.029],[.048,.031],[.049,.034]]);
    balanceProp("pan",f,u+x,h+.33,.21);
    balanceProp("weight",f,u+.368*s,h,.29);
  }
  turn(0,.223,.222,[[.001,0],[.067,0],[.071,.004],[.071,.049],[.068,.055],[.063,.057],
    [.061,.053],[.061,.047]],"#ffecc2",gold,Math.PI/2);
  add("ewerDial",new THREE.CircleGeometry(.062,36),0,.223,.27,"#ffffff");
  bar(.003,.246,.273,.0025,.059,.002,"#5c1913","plain",-.14);
  spindle(0,.223,.274,.006,.006,"#ffdda8",Math.PI/2);
}
