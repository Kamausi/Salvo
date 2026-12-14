// Turned brass is used on the balance, counter trim and bedside hardware.
// Keep one continuous tool pass per row, then add small nicks and tarnish.
function vellaraCounterBrass(g,w,h) {
  const rand=rng32(0x875456),image=g.createImageData(w,h),p=image.data;
  for(let y=0,i=0;y<h;y++) {
    const turn=rand()*12, score=rand()<.039 ? 11 : 0;
    for(let x=0;x<w;x++,i+=4) {
      const grain=(rand()-.5)*10-turn-score-(rand()<.003 ? 34 : 0);
      p[i]=218+grain;p[i+1]=180+grain;p[i+2]=119+grain;p[i+3]=255;
    }
  }
  g.putImageData(image,0,0);
  for(let i=0;i<7200;i++) {
    const x=w*rand(),y=h*rand(),len=1+117*rand()**9;
    g.fillStyle=i%4?"#654f372a":"#fff6c432";
    g.fillRect(x,y,len,.45+rand());
    if(x+len>w)g.fillRect(x-w,y,len,1);
  }
  // Diffuse halos with small, sharp, clustered pits in the oxidised areas.
  for(let i=0;i<37;i++) {
    const x=w*rand(),y=h*rand(),r=28+rand()*96;
    const patina=g.createRadialGradient(x,y,.1,x,y,r);
    patina.addColorStop(0,i%3?"#70523452":"#32665a41");
    patina.addColorStop(1,"#654d3200");
    g.fillStyle=patina;g.fillRect(x-r,y-r,r*2,r*2);
    g.fillStyle=i%3?"#5d402245":"#305b5044";
    for(let j=0;j<38;j++){
      const a=rand()*2*Math.PI,d=r*rand()**2;
      g.fillRect(x+Math.cos(a)*d,y+Math.sin(a)*d,.7+rand()*3,.5+rand()*2);
    }
  }
}

// Paper discolours against the bezel. The two instruments use separate
// local seeds so their paint never affects the time or prop placement.
function vellaraDialPaper(g,w,h,paper,seed) {
  const rand=rng32(seed),r=w/2;
  g.translate(r,h/2);
  g.fillStyle=paper;g.fillRect(-r,-r,w,h);
  const shade=g.createRadialGradient(0,0,r*.76,0,0,r);
  shade.addColorStop(0,"#673a1200");
  shade.addColorStop(.83,"#7548241b");
  shade.addColorStop(1,"#52260975");
  g.fillStyle=shade;g.fillRect(-r,-r,w,h);
  for(let i=0;i<1700;i++){
    g.fillStyle=i%4?"#55382625":"#fff6cd54";
    g.fillRect(w*rand()-r,h*rand()-r,1+rand()*3,.6+rand()*1.5);
  }
  for(const radius of [r-9,r-14]){
    g.beginPath();g.arc(0,0,radius,0,Math.PI*2);
    g.strokeStyle="#856440";g.lineWidth=radius===r-9?2:1;g.stroke();
  }
}

function vellaraBalanceDial(g,w,h) {
  vellaraDialPaper(g,w,h,"#f1e4c8",0xc13a);
  // Forty divisions remain in their original positions. Engrave shorter
  // half ticks along the same arc and a second rule under the major ticks.
  for(let k=-40;k<=40;k++){
    g.save();g.rotate(k*.031);
    const width=k%2?1.5:k%10?3:4;
    g.fillStyle=k?"#312721":"#793424";
    g.fillRect(-width/2,-228,width,k%2?11:k%10?22:52);
    if(!(k%10))g.fillRect(-width,-173,width*2,2);
    g.restore();
  }
  g.fillStyle="#793424";g.fillRect(-6,-228,12,56);
  g.fillStyle="#312721";g.font="bold 56px serif";g.textAlign="center";g.fillText("10 kg",0,-84);
  g.font="bold 40px serif";g.fillStyle="#483929";g.fillText("VELLARA",0,124);
  for(const x of [-1,1])g.fillRect(x*109-33,45,66,2);
}

function vellaraCounterMarble(g,w,h) {
  const rand=rng32(0x875457),image=g.createImageData(w,h),p=image.data;
  const mineral=Float32Array.from({length:256*256},()=>rand()-.5);
  function bed(x,y) {
    const a=x|0,b=y|0,c=(a+1)&255,r=(b&255)*256,s=((b+1)&255)*256;
    const i=x-a,j=y-b,u=i*i*(3-2*i),v=j*j*(3-2*j);
    return (1-v)*(mineral[r+(a&255)]*(1-u)+mineral[r+c]*u)+v*(mineral[s+(a&255)]*(1-u)+mineral[s+c]*u);
  }
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const t=i/w*11,v=j/h*2.53;
    // Coarse bedding and a second seam of calcite, with intermittent
    // hairline branches. Both use the same deformed stone coordinates.
    const cloud=bed(i/203,j/159),layer=bed(i/46,j/41),grain=bed(i/7,j/6);
    const warp=t+.36*v+.23*Math.sin(v*2.8+t*3.3)+.30*cloud+.095*layer+.009*grain;
    const a=Math.abs(warp-Math.round(warp)),branch=warp*2.51+v*.70+.28*layer;
    const b=Math.abs(branch-Math.round(branch));
    const vein=54/(1+23000*a*a)+21/(1+850*a*a)+23/(1+12600*b*b);
    const y=15*Math.sin(t*3.4+v*2)+7*Math.cos(19*warp+v*3)+12*cloud+7*grain+15*(rand()-.5)-vein;
    p[k]=216+y;p[k+1]=192+y;p[k+2]=162+y;p[k+3]=255;
  }
  g.putImageData(image,0,0);
}

// Shared shop materials. World batches keep the breakable cabinet ID.
function vellaraCounterMaterials(){
  if(BK.ewerBrass&&BK.ewerMarble&&BK.ewerDial)return;
  freightMaterial("ewerBrass",1536,512,vellaraCounterBrass,.073,.68,.415,{roomLight:true});
  shopFinish(MAT.ewerBrass,1.23);
  freightMaterial("ewerDial",512,512,vellaraBalanceDial,0,.09,.56);
  freightMaterial("ewerMarble",2048,512,vellaraCounterMarble,.13,.05,.48,{roomLight:true});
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
