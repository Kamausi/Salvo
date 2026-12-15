// Old Town grocers and wine merchants share one local printer. Each row
// occupies 200 px. The lower strip holds neck foil, lid rims and cork.
function vellaraStockPrint(g){
  const r=rng32(47132),gold="#ba8744",paper="#f4e2bc";
  const inks=["#743537","#3b5139","#39282b","#1f4964",
    "#a15c1b","#385342","#a14127","#40605b"];
  const names=["ROSSO","BIANCO","RISERVA","MINERALE","MIELE","OLIVE","ARANCE","LIMONI"];
  const oval=(c,x,y,w,h,angle=0)=>{
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fill();
  };
  // A single brush signature keeps the town name independent of installed fonts.
  const word=new Path2D("M-103 9 C-88 -9 -93 -23 -83 -19 Q-79 -16 -80 14 Q-75 -9 -53 -23 M-65 6 C-45 -4 -60 -14 -66 3 C-72 22 -49 14 -41 -6 C-29 -39 -50 -14 -47 10 C-45 23 -30 7 -24 -12 C-19 -30 -34 -11 -31 9 Q-29 20 -16 4 M-2 1 C-7 -14 -24 7 -17 13 Q-11 19 -1 -4 Q-10 25 10 5 L17 -5 L12 12 Q21 -7 30 -3 M49 0 C40 -10 27 7 34 13 Q40 18 50 -6 C43 16 48 20 70 3 M-4 20 Q37 14 86 20");
  const leaf=new Path2D("M0 0 Q4 -21 34 -17 Q27 2 0 0");
  g.textAlign="center";g.lineJoin=g.lineCap="round";
  for(let i=0;i<8;i++){
    const ink=inks[i],dark=i===2||i===5;
    const bg=dark?ink:paper,fg=dark?paper:ink;
    g.save();g.translate(128+256*(i%4),100+200*(i>>2));
    g.fillStyle=bg;g.fillRect(-128,-100,256,200);
    for(const [k,c,w] of [[12,fg,5],[18,gold,2]]){
      g.strokeStyle=c;g.lineWidth=w;
      g.strokeRect(-128+k,-100+k,256-2*k,200-2*k);
    }
    for(const x of [-1,1])for(const y of [-1,1]){
      oval(gold,105*x,77*y,8,8);oval(bg,105*x,77*y,4,4);
    }
    g.save();g.translate(7,-54);g.scale(.88,.83);
    g.lineWidth=4.6;g.strokeStyle=fg;g.stroke(word);g.restore();
    // Heraldic medallion flanked by two olive sprigs.
    for(const s of [-1,1]){
      g.save();g.scale(s,1);
      g.beginPath();g.moveTo(30,10);g.quadraticCurveTo(65,12,94,-12);
      g.lineWidth=2.5;g.strokeStyle=gold;g.stroke();
      for(const [x,y,a] of [[39,9,-.42],[54,6,.71],[68,0,-.24]]){
        g.save();g.translate(x,y);g.rotate(a);g.fillStyle=gold;g.fill(leaf);g.restore();
      }
      g.restore();
    }
    oval(gold,0,0,35,35);oval(bg,0,0,31,31);oval(fg,0,0,28,28);
    if(i<=2){
      oval(gold,5,-17,12,5,-.3);
      for(let row=0;row<4;row++)for(let k=0;k<4-row;k++)
        oval(bg,9*(k-.5*(3-row)),-8+9*row,4,4);
    }else if(i===3){
      g.fillStyle=paper;g.fill(new Path2D("M0 -22 C-6 -13 -22 14 0 17 C22 14 6 -13 0 -22"));
    }else if(i===4){
      for(const s of [-1,1])oval(bg,10*s,-6,6,11,s*.6);
      oval("#f3bd55",0,4,7,13);
      g.fillStyle=ink;for(const y of [0,6])g.fillRect(-7,y,14,3);
    }else{
      oval("#84914c",5,-14,12,5,-.4);
      oval(["#748c44","#ee8831","#ecca4c"][i-5],0,5,i===6?15:11,15,.65);
      oval(bg,-5,1,2,5,.42);
    }
    g.fillStyle=fg;g.font="bold 34px serif";g.fillText(names[i],0,67,189);
    g.fillStyle=gold;g.fillRect(-55,73,110,2);
    g.restore();
  }
  g.fillStyle="#ac7947";g.fillRect(0,400,256,112);
  for(let i=0;i<860;i++){
    g.fillStyle=i%2?"#efc88566":"#4a22159c";
    g.fillRect(r()*252,401+r()*108,1+7*r()**3,1+3*r());
  }
  for(let i=1;i<4;i++){
    const x=i*256;
    g.fillStyle=["","#883125","#344c3f","#b28b46"][i];g.fillRect(x,400,256,112);
    for(let j=0;j<256;j+=5){
      g.fillStyle="#250d083c";g.fillRect(x+j,400,2,112);
      g.fillStyle="#fff1be43";g.fillRect(x+j+2,400,1.5,112);
    }
    g.fillStyle="#e6bb6e";for(const y of [413,419,493])g.fillRect(x,y,256,3);
  }
  for(let i=0;i<19000;i++){
    g.fillStyle=i%2?"#502b1622":"#fff4c026";
    g.fillRect(r()*1024,r()*512,r()*2.4+.5,.85+r()*.8);
  }
}

// A fruit breakfast still needs glazed china even when no bottle or
// preserve jar has created the shared glass batch on this visit.
function vellaraBottleMaterial(enamel=false){
  // The white enamel on upstairs cups and ewers shows the room's
  // indirect light. Keep the sharper sky lobe for bottle necks.
  if(enamel){
    if(!MAT.vellaraPorcelain){
      const m=MAT.vellaraPorcelain=std({roughness:.239,metalness:.014,
        envMap:MAT.metal.envMap,envMapIntensity:.26});
      const inject=m.onBeforeCompile,key=m.customProgramCacheKey;
      m.customProgramCacheKey=()=>key.call(m)+"|vellara-enamel";
      m.onBeforeCompile=(sh,r)=>{inject.call(m,sh,r);atmosphereSurface(sh);};
      SHARED_MATS.add(m);
    }
    if(!BK.vellaraPorcelain)BK.vellaraPorcelain=new Batch();
    return "vellaraPorcelain";
  }
  if(!MAT.vellaraBottle){
    const glass=std({roughness:.145,metalness:.035,
      envMap:MAT.metal.envMap,envMapIntensity:.83});
    MAT.vellaraBottle=glass;SHARED_MATS.add(glass);
  }
  if(!BK.vellaraBottle)BK.vellaraBottle=new Batch();
  return "vellaraBottle";
}

// Centimetre-scale ridges at the heel, shoulders and mouth catch real
// environment reflections. All profiles below are in millimetres.
const vellaraStock=(()=>{
  const cache=new Map();
  const hues=["#62291b","#555c2e","#411d1b","#193f40","#a25b1e","#5d602e","#b75120","#b8801e"];
  const stock=["#482310","#525625","#391b11","#25413c"];
  const mineral=["#35433a","#3f5333","#294644","#395252"];
  function turn(shape,arc=16,print=-1){
    const g=new THREE.LatheGeometry(shape.map(([r,h])=>new THREE.Vector2(r*.001,h*.001)),
      arc,-Math.PI*arc/16,Math.PI*arc/8);
    const {uv,normal}=g.attributes;
    const gain=g.userData.hearthLight=new Float32Array(uv.count);
    for(let i=0;i<uv.count;i++){
      const k=i%shape.length,u=uv.getX(i),v=uv.getY(i),phi=(u-.5)*Math.PI*arc/8;
      // Average profile tangents without skew from unequal triangle areas.
      const [r,h,light=1]=shape[k];
      let radial=0,vertical=0;
      for(const sign of [-1,1]){
        const next=shape[k+sign];
        if(!next)continue;
        const dr=(next[0]-r)*sign,dy=(next[1]-h)*sign,d=Math.hypot(dr,dy);
        radial+=dy/d;vertical-=dr/d;
      }
      const len=Math.hypot(radial,vertical);
      normal.setXYZ(i,Math.sin(phi)*radial/len,vertical/len,Math.cos(phi)*radial/len);
      gain[i]=light;
      if(print>=0){
        const strip=print>=8;
        const left=(print%4)*256,top=strip?400:200*(print>>2);
        uv.setXY(i,(left+5+u*246)/1024,1-(top+5+(1-v)*(strip?102:190))/512);
      }
    }
    return g;
  }
  function profile(label,seal,vintage){
    const jar=label>=4,cork=!jar&&seal===0;
    const glass=turn(jar ? [
      [0,4,.5],[39,0,.22],[46,0,.33],[50,4,.68],[51,11,1.3],
      [51,121,.93],[49,130,1.2],[43,136,1.08],[42,141,.6],[45,143,.6],[45,148,.35]
    ]:[
      [0,9,.3],[30,0,.24],[37,0,.41],[40,3,.77],[41,10,1.21],[41,153,.88],
      ...(label%2?[[38,176,1],[30,195,1.17],[18,218,1.23]] :
        [[41,183,1.1],[35,197,1.24],[19,210,1.18]]),
      [14,229,.81],[13,271,.71],[15,275,1.1],[15,289,.65],[11,291,1]
    ]);
    // Match the facets of the underlying bottle exactly. The paper stands
    // .65 mm proud, including when a vessel is turned away from the aisle.
    const paper=vintage?turn([[41.38,59],[41.38,140]],10):
      turn(jar?[[51.65,36],[51.65,109]]:[[41.65,51],[41.65,143]],6,label);
    if(vintage){
      const {uv}=paper.attributes;
      for(let i=0;i<uv.count;i++)
        uv.setXY(i,.004+.992*uv.getX(i),(label===1?.004:.504)+.492*uv.getY(i));
    }
    const wrap=turn(jar?[[47,148],[47,166]]:
      cork?[[11.75,290],[11.75,302]]:[[15.6,262],[15.6,295]],16,seal+8);
    const cap=turn(jar?[[44,146],[47.5,146],[47.5,149],[46.8,149],
      [46.8,165],[47.6,166],[47,169],[42,169],[41,168],[0,168]]:
      cork?[[11.6,301],[11.6,302],[10,303],[0,303]]:
      [[12,260],[15.8,260],[15.8,263],[15.3,263],[15.3,294],[16,294],[16,296],[14,298],[0,298]]);
    return {glass,paper,wrap,cap};
  }
  return function draw(add,x,y,z,type,col,rand,merchant){
    const glass=vellaraBottleMaterial();
    oasisWaterSkin("vellaraPaper",1024,512,vellaraStockPrint,.59,.025);
    // Preserve the three original layout draws per item.
    const pose={sy:.86+.14*rand(),ry:(rand()-.5)*.53},variation=rand();
    const jar=type==="jar";
    // Leave clearance for the raised seams on the backboard (z=42.5 mm).
    if(jar)pose.sx=pose.sz=.94;
    let label=jar?col==="#233731"?5:col==="#9b5925"?6:col==="#676b3b"?7:4:
      col==="#233731"?3:col==="#676b3b"||col==="#46411f"?1:col==="#693224"?2:0;
    const local=merchant&&!jar;
    if(local){
      // Vary the lots without consuming the next layout draw. Preserve
      // the grocer's mixed stock. The well sells water and the cellar wine.
      if(merchant.trade==="well")label=3;
      if(merchant.trade==="wine"&&label===3)label=variation<.5?0:variation<.76?1:2;
      // The counter-facing edge of an occasional return bottle is blank.
      const yaw=pose.ry;
      pose.ry=1.54*yaw+(pose.sy<.873?Math.PI*.72:0);
    }
    const vintage=local&&label<2;
    const seal=jar?3:variation<.32?0:label%2?2:1;
    const key=4*label+seal+(vintage?32:0);
    if(!cache.has(key))cache.set(key,profile(label,seal,vintage));
    const g=cache.get(key);
    const tint=local?(label===3?mineral[Math.floor(variation*4)%4]:stock[label]):hues[label];
    add(local?merchant.glass:(merchant?.glaze||glass),g.glass,x,y,z,tint,pose);
    add(vintage?"vellaraEtichette":"vellaraPaper",g.paper,x,y,z,"#ffffff",
      vintage?{...pose,lightRoom:merchant.room}:pose);
    add("vellaraPaper",g.wrap,x,y,z,"#ffffff",pose);
    add(seal?(merchant?.copper||"metal"):"plain",g.cap,x,y,z,seal?"#bd9958":"#be9157",pose);
    return pose.sy*(jar?.169:seal?.298:.303);
  };
})();
