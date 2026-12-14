// Use measured timber and concrete at a common scale, even when a native
// collision box is long and shallow. Decode the four image pairs on demand.
function stockSurface(key, diffuse, normal, gain, relief, roughness) {
  if (MAT[key]) return;
  const material = std({
    map: loadSurfaceTexture(diffuse),
    normalMap: loadSurfaceTexture(normal, true),
    normalScale: new THREE.Vector2(relief, relief),
    roughness
  });
  material.color.setRGB(...gain);
  SHARED_MATS.add(material);
  MAT[key] = material;
  BK[key] = new Batch();
}

function freightSurfaces() {
  stockSurface("workingApron", "@@SALVO_ASSET:assets/environment/common/concrete_floor_worn_02_diff.webp@@",
    "@@SALVO_ASSET:assets/environment/common/concrete_floor_worn_02_nor_gl.webp@@", [.704,.889,1.212], .544,.82);
  stockSurface("precast", "@@SALVO_ASSET:assets/environment/common/concrete_slab_wall_diff.webp@@",
    "@@SALVO_ASSET:assets/environment/common/concrete_slab_wall_nor_gl.webp@@", [1.35,1.47,1.59], .54,.87);
}

function packingMaterials() {
  stockSurface("planks", "@@SALVO_ASSET:assets/environment/common/weathered_brown_planks_diff.webp@@",
    "@@SALVO_ASSET:assets/environment/common/weathered_brown_planks_nor_gl.webp@@", [1.34,1.61,1.91], .73,.84);
  stockSurface("ply", "@@SALVO_ASSET:assets/environment/common/plywood_diff.webp@@",
    "@@SALVO_ASSET:assets/environment/common/plywood_nor_gl.webp@@", [1.04,1.24,1.59], .64,.84);
  if (MAT.docket) return;
  const mark = canvasTex(256,128,(g,w,h)=>{
    const r = rng32(3521);
    g.fillStyle="#c9bba0"; g.fillRect(0,0,w,h);
    g.fillStyle="#272e2f"; g.fillRect(5,5,246,33);
    g.fillStyle="#e2d7ba"; g.font="bold 22px sans-serif";g.fillText("VEL • TRANSIT",12,30);
    g.fillStyle="#353631";g.font="bold 12px monospace";g.fillText("CASSA   084 / 17",12,56);
    for(let x=13;x<162;x+=2+Math.floor(4*r()))g.fillRect(x,65,1+Math.floor(3*r()),44);
    for (const x of [192,224]) {
      g.beginPath();g.moveTo(x,52);g.lineTo(x+13,72);g.lineTo(x-13,72);g.fill();
      g.fillRect(x-4,66,8,35);
    }
    g.fillRect(179,104,59,5);
    for(let i=0;i<1200;i++){
      g.fillStyle=r()<.5?"#41372235":"#fff2d432";g.fillRect(r()*w,r()*h,1+3*r(),1+r());
    }
  });
  MAT.docket=std({map:mark,roughness:.82});
  SHARED_MATS.add(MAT.docket); SHARED_TEX.add(mark);
  BK.docket=new Batch();
}

// The freight office and the quay number the same twelve consignments.
// One cutout sheet carries the paper labels and the ink worn into the wood.
function ferroCaseSheet(g,w,h){
  const r=rng32(5269),ink="#142c31",bone="#ede2bf",red="#93351e";
  const rect=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
  function text(s,x,y,size,c,limit){
    g.fillStyle=c;g.font="bold "+size+"px monospace";g.fillText(s,x,y,limit);
  }
  for(let i=0;i<12;i++){
    g.save();g.translate(i%3*256,(i/3|0)*128);
    const hold=i===2;
    rect(2,2,252,124,"#9c8863");rect(3,3,250,121,i%3?bone:"#ddcda8");
    rect(11,9,234,29,hold?red:ink);
    text("VEL / PORT TRANSIT",18,31,23,bone,216);
    text("VL-"+(1762+i),13,66,26,ink,121);
    text("BAY 0"+(i%6+1),157,65,22,red,87);
    for(let x=14;x<139;x+=2+r()*4)rect(x,76,1+r()*2,36,ink);
    g.translate(194,94);g.rotate(-.088);
    g.lineWidth=2;g.strokeStyle=red;g.strokeRect(-45,-15,91,31);
    text(hold?"HOLD":"CHECKED",-41,8,22,red,82);
    g.restore();
  }
  // Forklift handling marks, sling points and rail-edge destination codes.
  for(const x of [830,954]){
    g.beginPath();g.moveTo(x,10);g.lineTo(x+38,58);g.lineTo(x-38,58);
    g.fillStyle=bone;g.fill();rect(x-12,54,24,47,bone);
  }
  rect(784,106,224,12,bone);
  text("PIER 07",775,191,62,bone,242);
  text("V E L L A R A",780,240,31,bone,232);
  text("FY   /   07",778,301,42,bone,236);
  text("KEEP DRY",778,367,46,bone,236);
  text("FERRO",779,460,83,bone,236);
  rect(781,475,234,17,bone);
  // Paint gaps, torn paper edges and abrasions. Keep the spaces between
  // letters transparent so the actual plywood grain shows through.
  for(let i=0;i<4600;i++)g.clearRect(768+r()*256,r()*h,.6+r()**4*11,.5+r()**3*2);
  for(let x=805;x<w;x+=44)g.clearRect(x,134,2.5,364);
  g.globalCompositeOperation="source-atop";
  for(let i=0;i<12800;i++)
    rect(w*r(),h*r(),.5+9*r()**5,.35+2*r(),i%4?"#4a2a173a":"#fff7d355");
  g.globalCompositeOperation="source-over";
  for(let i=0;i<1200;i++)g.clearRect(768*r(),Math.floor(5*r())*128-5+r()*9,r()*9,r()*6);
}

function ferroShippingFrame(b,edge,inset,frame,rand){
  if(!MAT.ferroCaseInk){
    const map=canvasTex(1024,512,ferroCaseSheet);
    const mat=std({map,alphaTest:.34,roughness:.89,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    MAT.ferroCaseInk=mat;SHARED_TEX.add(map);SHARED_MATS.add(mat);
  }
  if(!BK.ferroCaseInk)BK.ferroCaseInk=new Batch();
  const h=b.h-b.y0,mid=b.y0+h/2,lot=(b.i-50+12)%12;
  const strap=["#40575a","#656861","#8b543c","#374342"][lot%4];
  const width=.038;
  for(const s of [-1,1])for(const t of [-1,1]){
    box("ply",edge,h,edge,b.cx+s*(b.w-edge)/2,mid,b.cz+t*(b.d-edge)/2,frame,{tu:1.32,ao:true});
  }
  for(const f of facesOf(b)){
    // Cleats stop either side of the band. Strapping crosses at a
    // different depth on the lid, inside the native stacking envelope.
    const end=!!f.nx,pitch=f.W*(end?.27:.292),span=f.W/2-edge;
    const block=(mat,u,y,z,W,H,D,c)=>fbox(mat,f,u,y,z,W,H,D,c,{tu:1.4,ao:true});
    const gap=width*.5+.003;
    for(const sign of [-1,1]){
      const u=sign*pitch,y=mid+sign*(h-edge)/2;
      for(const [a,b] of [[-span,-pitch-gap],[-pitch+gap,pitch-gap],[pitch+gap,span]])
        block("ply",(a+b)/2,y,-inset/2,b-a,edge,inset,frame);
      block("ply",u,mid,-(inset+.011)/2,width+.025,h-.014,inset-.011,frame);
      block("metal",u,mid,-.009,width,h-.006,.004,strap);
      block("metal",u+sign*.016,mid,-.0066,.002,h-.013,.001,"#9c997a");
      if(f.nx+f.nz>0){
        const D=(end?b.w:b.d)-.014;
        for(const yy of [b.h-(end?.005:.002),b.y0+(end?.005:.002)])
          block("metal",u,yy,-(D+.014)/2,width,.0029,D,strap);
      }
      // Crimp seals and folded ends. All hardware stays behind the rim.
      const clip=mid+(.052+rand()*.157)*h*sign;
      block("metal",u,clip,-.005,.052,.078,.004,"#aba284");
      block("metal",u,clip-.052,-.0055,.031,.032,.003,strap);
      for(const t of [-1,1]){
        block("metal",u,clip+t*.026,-.002,.056,.011,.0035,"#695e4b");
        block("metal",u+t*.019,clip,-.002,.006,.047,.0025,"#ddd3af");
      }
    }
    function print(u,y,z,W,H,uv,tint,roll=0){
      const surface=new THREE.PlaneGeometry(W,H),coords=surface.attributes.uv;
      const [x,v,w,h]=uv;
      for(let i=0;i<4;i++)coords.setXY(i,(x+2+coords.getX(i)*(w-4))/1024,1-(v+2+(1-coords.getY(i))*(h-4))/512);
      fput("ferroCaseInk",surface,f,u,y,z,tint,{rz:roll});
    }
    const W=Math.min(.367,2*pitch-.115),z=-inset+.001;
    if(f.nx>0||f.nz<0){
      print((rand()-.5)*.035,mid+h*.082,z,W,W/2,[lot%3*256,(lot/3|0)*128,256,128],"#fff7ed",(rand()-.5)*.103);
    }else{
      print(0,mid+h*.055,z,W,W*.5,[768,end?128:384,256,128],"#e8dcc7");
    }
    const arrows=Math.min(.14,W*.42);
    print(0,mid-h*.185,z,arrows,arrows*.5,[768,0,256,128],"#e6d6b9");
    // The cleat, in contrast to the recessed panel, is at the box limit.
    print(0,b.y0+edge*.5,0,.208,.052,[768,end?256:320,256,64],"#ece4cf");
  }
}

function shippingCase(b) {
  packingMaterials();
  // Exactly one original scenery draw. Other choices depend on the box ID.
  const variant = Math.floor(RND()*4), rand = rng32(1207 + b.i*211 + MAPID*97);
  const tone = ["#efe9d8","#d0beaa","#ebe0cd","#decdb7"][variant];
  const frame = ["#aa9a82","#edece0","#ab9983","#af937a"][variant];
  const height=b.h-b.y0, mid=b.y0+height*.5, size=Math.min(b.w,b.d,height);
  const edge=Math.min(.083,size*.13), inset=edge*.41;
  const timber = variant===1 || MAPID===2 ? "planks" : "ply";
  box(timber,b.w-2*inset,height-.014,b.d-2*inset,b.cx,mid,b.cz,tone,{tu:1.84,ao:true});
  if(size<.25)return;
  if(MAPID===1 && size>=.6)return ferroShippingFrame(b,edge,inset,frame,rand);
  // Rebated panels and top/bottom cleats share the original outside faces.
  // Keep every rail, strap and label inside the box, including stacked cases.
  const band = MAPID===1 || MAPID===5 || rand()<.68;
  const color = band ? "#474a43" : "#bcad97";
  for(const side of [-1,1]){
    const y = mid+side*(height-edge)*.5;
    for(const s of [-1,1]){
      box("ply", b.w,edge,inset,b.cx,y,b.cz+s*(b.d-inset)*.5,frame,{tu:1.4,ao:true});
      box("ply", inset,edge,b.d-2*inset,b.cx+s*(b.w-inset)*.5,y,b.cz,frame,{tu:1.4,ao:true});
    }
    const x=b.cx+side*(b.w-edge)*.5;
    for(const s of [-1,1]){
      box("ply",edge,height-2*edge,edge,x,mid,b.cz+s*(b.d-edge)*.5,frame,{tu:1.38,ao:true});
    }
    // Recessed uprights break the wide uninterrupted end faces.
    for(const z of [-.27,.27]){
      box("ply",inset*.88,height-2*edge,edge,
        b.cx+side*(b.w*.5-inset*.51),mid,b.cz+b.d*z,frame,{tu:1.67,ao:true});
    }
    const px=b.cx+side*b.w*.292;
    const width=band ? .041 : edge;
    const material=band?"metal":"ply";
    box(material,width,.012,b.d-2*inset,px,b.h-.006,b.cz,color);
    for(const s of [-1,1]){
      const z=b.cz+s*(b.d*.5-inset*.76);
      box(material,width,height-2*edge,inset*.56,px,mid,z,color,{ao:true});
      if(band)box("metal",.038,.054,.009,px,mid+.15*height,z+s*.011,"#968e78");
    }
  }
  if(b.d>.71 && height>.43){
    const side=rand()>.5?1:-1;
    put("docket",new THREE.PlaneGeometry(.221,.11),
      b.cx+side*(b.w*.5-inset+.002),mid+height*.12,b.cz,"#d4ceb9",
      {ry:side*Math.PI*.5,rz:(rand()-.5)*.12});
  }
  if(b.w>.72 && height>.45 && rand()>.14){
    const s=rand()>.5?1:-1;
    put("docket",new THREE.PlaneGeometry(.24,.12),
      b.cx+(rand()-.5)*.12,mid+height*.17,b.cz+s*(b.d*.5-inset+.002),"#fcf7ed",
      {ry:s>0?0:Math.PI,rz:(rand()-.5)*.13});
  }
}

// Bent staves follow the oak grain. The coopered barrel keeps the original
// one metre collision height and the widest hoop sets the exterior radius.
function barrel(b) {
  packingMaterials();
  const phase=hash3(b.cx,b.i,b.cz,23)*Math.PI*2;
  const profile=[[.257,.004],[.273,.07],[.296,.25],[.308,.5],[.296,.75],[.273,.93],[.257,1]];
  const wood=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),24);
  const p=wood.attributes.position,u=wood.attributes.uv;
  for(let i=0;i<p.count;i++){
    const distance=u.getX(i);
    u.setXY(i,p.getY(i)*.76,distance*2+phase);
  }
  put('planks',wood,b.cx,0,b.cz,'#f0e4d1',{ry:phase,ao:true});
  const hoop='#54504a';
  for(const [radius,y] of [[.276,.063],[.301,.25],[.301,.75],[.276,.937]]){
    put('metal',new THREE.CylinderGeometry(radius,radius,.037,24,1,true),
      b.cx,y,b.cz,hoop,{ao:true});
    for(const offset of [-.017,.017]){
      put('metal',new THREE.TorusGeometry(radius,.0036,4,24),
        b.cx,y+offset,b.cz,'#68625a',{rx:Math.PI/2,ao:true});
    }
  }
  put('planks',new THREE.CylinderGeometry(.255,.255,.03,24),
    b.cx,.973,b.cz,'#dbcebc',{ry:phase});
  put('metal',new THREE.TorusGeometry(.256,.008,6,24),b.cx,.99,b.cz,hoop,{rx:Math.PI/2});
  put('ply',new THREE.CylinderGeometry(.032,.033,.011,10),
    b.cx+.134*Math.sin(phase),.994,b.cz+.134*Math.cos(phase),'#b3a18d');
}
