// Dispatch and customs use the same numbered cargo manifests. A single atlas
// carries the glass phosphors, printed records, keyboards and drawer cards.
function dispatchPaper(g,w,h){
  const rnd=rng32(41674),ink="#233237",ivory="#e6d9b5",red="#9c3927";
  function rect(x,y,a,b,col){g.fillStyle=col;g.fillRect(x,y,a,b);}
  function label(x,y,text,size,col){
    g.font="bold "+size+"px monospace";g.fillStyle=col;g.fillText(text,x,y);
  }
  rect(0,0,w,h,ink);
  for(let n=0;n<2;n++){
    const x=n*512,c=n?"#f2bc6b":"#82d8ae";
    const glow=g.createRadialGradient(x+246,143,4,x+246,143,307);
    glow.addColorStop(0,n?"#513d25":"#123832");glow.addColorStop(1,"#060e12");
    rect(x,0,512,352,glow);
    g.shadowColor=c;g.shadowBlur=4;
    label(x+27,41,n?"VEL  /  CUSTOMS      18:42:08":"VEL  /  FERRO        18:42:08",24,c);
    rect(x+26,54,460,2,c);
    label(x+27,83,"BAY    BILL       TONS     STATUS",20,c);
    for(let row=0;row<6;row++){
      const id=n*6+row;
      const status=["WAITING","RECEIVED","LOADING","RELEASED"][id%4];
      label(x+27,115+row*31,"0"+(row+1)+"     VL-"+(1762+id)+"    "+(18-id)+".5     "+status,19,c);
    }
    label(x+27,319,n?"CLEARANCE NO.  _":"NEXT LOAD  _",20,c);
    g.shadowBlur=0;
    for(let y=0;y<352;y+=3)rect(x,y,512,1,"#080d1091");
  }
  // Moulded keys, offset rows, grouped function keys and ten-key pad.
  rect(0,352,512,180,"#4e4c41");
  const keys=["1 2 3 4 5 6 7 8 9 0 - +","Q W E R T Y U I O P [ ]",
              "A S D F G H J K L ; '","Z X C V B N M , . /"].map(s=>s.split(" "));
  function key(x,y,a,str,heavy){
    rect(x,y,a,24,heavy?"#918d78":"#b9b197");
    rect(x+2,y+1,a-4,19,heavy?"#a8a389":"#e5dcc6");
    label(x+4,y+14,str,11,ink);
  }
  for(let k=0;k<16;k++)key(7+k*22+Math.floor(k/4)*9,361,19,"",k%3);
  keys.forEach((row,j)=>{
    const x=36+j*8,y=390+28*j;
    key(7,y,x-10,">",true);
    row.forEach((ch,i)=>key(x+i*24,y,21,ch));
    const z=x+row.length*24;
    key(z,y,385-z,j===2?"RET":"",true);
  });
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)
    key(401+i*26,390+j*28,23,String("789-456+123=00. "[j*4+i]),i===3);
  key(7,502,82,"ALT",true);key(94,502,209,"",false);key(308,502,77,"CTRL",true);
  // Circular dial and extension ticket share the unused band below the keys.
  g.save();g.translate(90,622);
  const dial=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
  dial(0,0,92,"#645e50");dial(0,0,84,"#c5b993");dial(0,0,43,ink);dial(0,0,39,ivory);
  label(-28,-3,"FERRO",17,ink);label(-20,20,"174",20,red);
  for(let i=0;i<10;i++){
    const a=-.39-i*.518,x=63*Math.cos(a),y=63*Math.sin(a);
    dial(x,y,15,"#e6dec5");dial(x,y,13,"#373c3d");label(x-6,y+7,(i+1)%10,18,ivory);
  }
  g.restore();
  rect(184,532,328,180,"#e2c181");rect(196,546,304,35,red);
  label(212,573,"CUSTOMS HOLD",30,ivory);label(201,613,"VL-1764  /  BAY 03",24,ink);
  for(let i=0;i<3;i++)rect(200,631+18*i,278,1,"#897658");
  label(206,665,"Inspect seal",19,ink);
  for(let i=0;i<12;i++){
    const x=512+i%2*256,y=352+Math.floor(i/2)*60;
    rect(x,y,256,60,ivory);
    rect(x+6,y+6,14,48,i%3?ink:red);
    label(x+28,y+38,["BAY ","C20 ","DOC ","LOT "][i%4]+(1762+i),31,ink);
  }
  for(let j=0;j<4;j++){
    g.save();
    g.translate(j*256,712);
    rect(0,0,256,312,j===1?"#bea177":ivory);
    rect(11,11,234,34,ink);
    label(17,35,"VEL  /  TRANSIT",22,ivory);
    label(14,68,"BILL OF LADING   VL-"+(1762+j),14,ink);
    for(let k=0;k<10;k++){
      rect(14,79+k*17,228,1,"#777261");
      for(let x=18;x<200;x+=74)
        rect(x,85+k*17,16+42*rnd(),3+rnd()*2,ink);
    }
    for(let x=14;x<115;x+=3+3*rnd())rect(x,260,1+rnd()*2,33,ink);
    g.translate(179,251);g.rotate(-.23);
    g.strokeStyle=red;g.lineWidth=3;g.strokeRect(-54,-16,108,35);
    label(-46,8,j===1?"HOLD":"CLEARED",21,red);
    g.restore();
  }
  for(let i=0;i<14020;i++)rect(w*rnd(),h*rnd(),rnd()**4*8+.45,rnd()+.3,i%3?"#29190725":"#fefdd838");
}

function dispatchKit(p){
  freightMaterial("dispatchPaper",1024,1024,dispatchPaper,0,.013,.86);
  if(!MAT.dispatchCRT){
    MAT.dispatchCRT=new THREE.MeshBasicMaterial({vertexColors:true,map:MAT.dispatchPaper.map});
    SHARED_MATS.add(MAT.dispatchCRT);
  }
  if(!BK.dispatchCRT)BK.dispatchCRT=new Batch();
  const nx=p.face==="+x"?1:p.face==="-x"?-1:0,nz=p.face==="+z"?1:p.face==="-z"?-1:0;
  const w=nx?p.z1-p.z0:p.x1-p.x0,d=nx?p.x1-p.x0:p.z1-p.z0;
  const f=face(p.face,(p.x0+p.x1)*.5,(p.z0+p.z1)*.5,nx,nz,w);
  const part=(mat,x,y,z,W,H,D,c,o={})=>fbox(mat,f,x,p.y0+y,z,W,H,D,c,o);
  const mesh=(mat,g,x,y,z,c,o={})=>fput(mat,g,f,x,p.y0+y,z,c,o);
  // Bake the task light in fixture space, including the pages on top of
  // the writing pad. Fade the warm spot into the room's existing light.
  let poolX;
  function lit(g,x=0,z=0,angle=0){
    const v=g.attributes.position,tint=g.userData.roomRadiance=new Float32Array(3*v.count);
    const a=Math.cos(angle),b=Math.sin(angle);
    for(let i=0;i<v.count;i++){
      const X=x+a*v.getX(i)+b*v.getZ(i),Z=z+a*v.getZ(i)-b*v.getX(i);
      const spot=9/(1+((X-poolX)**2/.062+(Z+.104)**2/.038)**2);
      tint.set([1.31+spot,1.19+.57*spot,1.04+.2*spot],3*i);
    }
    return g;
  }
  function top(x,y,z,W,D,c,material,source){
    poolX=source;
    const g=new THREE.PlaneGeometry(W,D,Math.ceil(13*W),Math.ceil(14*D)).rotateX(-Math.PI/2);
    mesh(material,lit(g,x,z),x,y,z,c);
  }
  function page(x,y,z,W,H,crop,ry=0,top=false,screen=false){
    const [a,b,m,n]=crop,g=new THREE.PlaneGeometry(W,H,screen?10:top?3:1,screen?8:top?4:1);
    const {position:v,uv}=g.attributes;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),t=uv.getY(i);
      if(screen)v.setZ(i,.011*(1-(2*u-1)**2)*(1-(2*t-1)**2));
      uv.setXY(i,(a+2+u*(m-4))/1024,1-(b+2+(1-t)*(n-4))/1024);
    }
    if(top)lit(g.rotateX(-Math.PI/2),x,z,ry);
    mesh(screen?"dispatchCRT":"dispatchPaper",g,x,y,z,"#ffffff",{ry});
  }
  function pull(x,y,z,i){
    part("metal",x,y,z,.124,.041,.008,"#b08852");
    page(x,y,z+.0048,.11,.028,[512+i%2*256,352+Math.floor(i/2)*60,256,60]);
    for(const s of [-1,1])part("metal",x+s*.067,y-.055,z+.013,.013,.022,.026,"#916e40");
    part("metal",x,y-.055,z+.026,.151,.013,.013,"#cc9f5b");
  }
  return {part,page,mesh,pull,top,w,d,h:p.h-p.y0,r:rng32(p.i+2161)};
}

function ferroRecordsCabinet(room,p){
  const {part,pull,page,w,d,h,r}=dispatchKit(p);
  if(room.id===8||room.id===9)FerroOwners.withId(0,()=>ferroShiftWall(room,p,false));
  const edge=TERMINAL.edge, enamel=["#495956","#496365","#58604e"][p.level];
  // Three separate folded-steel carcases. A few centimetres of inset
  // host the drawer handles and the pockets for the upper bound records.
  part("metal",0,.055,0,w-.076,.11,d-.06,edge);
  part("metal",0,h-.024,0,w,.048,d,enamel);
  const pitch=w/3;
  for(let j=0;j<3;j++){
    const x=(j-1)*pitch,back=d*.5-.048;
    // Leave a true recess for the books and drawers. The posts run to the front lip.
    const frame=j===1?TERMINAL.lacquer:enamel;
    part("metal",x,(h+.061)/2,-.106,pitch-.004,h-.157,d-.212,frame);
    part("plain",x,(h+.061)/2,back-.161,pitch-.047,h-.217,.008,"#232522");
    for(const s of [-1,1])part("metal",x+s*(pitch/2-.015),(h+.061)/2,back-.076,.026,h-.157,.176,frame);
    part("metal",x,1.447,back-.077,pitch-.055,.014,.182,frame);
    for(let k=0;k<4;k++){
      const y=.297+k*.33;
      part("metal",x,y,back-.081,pitch-.062,.319,.148,enamel);
      if(k===2 && j===p.level){
        part("plain",x+.113,y-.063,back-.003,.16,.093,.006,"#be9959",{rz:.063});
        page(x+.113,y-.063,back+.001,.154,.085,[184,532,328,180]);
      }
      part("metal",x,y+.148,back-.006,pitch-.076,.011,.007,TERMINAL.zinc);
      pull(x,y+.05,back,(j*4+k+3*p.level)%12);
    }
    const width=(pitch-.056)/8;
    for(let k=0;k<8;k++){
      const u=x+(k-3.5)*width,a=.288+r()*.069,z=back-.013-r()*.024;
      part("plain",u,1.454+a*.5,z-.045,width-.004,a,.112,
        ["#9f7746","#80504a","#305352","#374956","#7b745b"][(j+p.level+Math.floor(k/3))%5]);
      part("plain",u,1.606,z+.012,width-.012,.129,.005,"#d8c89c");
      part("metal",u,1.501,z+.012,.019,.019,.005,edge);
      for(const y of [1.58,1.598,1.638])
        part("plain",u,y,z+.015,width-.024,.004,.004,edge);
    }
    part("metal",x,h-.082,d/2-.046,pitch-.012,.072,.072,enamel);
    page(x,h-.082,d/2-.009,.129,.029,[512,352+60*p.level,256,60]);
  }
}

function ferroDispatchDesk(room,p){
  const kit=dispatchKit(p),{w,d,h,part,pull,page,mesh,r}=kit;
  if(room.id===10||room.id===11)FerroOwners.withId(0,()=>ferroShiftWall(room,p,true));
  const brass=TERMINAL.brass,edge=TERMINAL.edge;
  const paint=["#546966","#58666d","#615f4f"][p.level],wide=w>2.1;
  const side=room.id%2?-1:1,t=w*.5-.28;
  // Both faces of the desk are seen, one through the street windows.
  const lx=-side*(wide?.836:.712),z=-.173,poolX=lx+side*.407;
  part("ply",0,h-.0185,0,w,.035,d,"#a47b55",{tu:1.65});
  kit.top(0,h,0,w,d,"#c2966b","ply",poolX);
  part("metal",0,h-.041,0,w,.01,d,brass);
  part("ply",0,h-.056,0,w,.02,d,"#674635",{tu:1.65});
  part("metal",0,h-.094,-.019,w-.079,.056,d-.077,edge);
  part("metal",0,.454,-d*.5+.068,w-.091,.518,.084,paint);
  for(const sign of [-1,1]){
    const x=sign*t;
    part("metal",x,.054,-.02,.412,.108,d-.17,edge);
    part("metal",x,h*.5-.016,-.024,.458,h-.211,d-.103,paint);
    for(let k=0;k<3;k++){
      const y=.204+k*.193;
      part("metal",x,y,d/2-.068,.425,.185,.03,edge);
      part("metal",x,y,d/2-.05,.41,.173,.021,paint);
      pull(x,y+.026,d/2-.035,k+3*p.level);
    }
    for(let k=0;k<6;k++)part("metal",x,.428+k*.029,-d/2+.024,.289,.014,.012,edge);
  }
  part("plain",0,h+.0025,.039,.82,.005,.675,"#42534a");
  kit.top(0,h+.006,.039,.82,.675,"#576350","plain",poolX);
  if(!wide){
    // A tapered tube housing, curved phosphor glass and low mechanical keys.
    const c="#bbb49b";
    mesh("plain",new THREE.CylinderGeometry(.137,.153,.045,20),0,h+.0285,-.121,edge);
    const shell=new THREE.BoxGeometry(.452,.371,.342);
    const pos=shell.attributes.position;
    for(let i=0;i<pos.count;i++)if(pos.getZ(i)<0){
      pos.setX(i,pos.getX(i)*.68);pos.setY(i,pos.getY(i)*.74);
    }
    shell.computeVertexNormals();
    mesh("plain",shell,0,h+.236,-.158,c);
    part("plain",0,h+.239,.029,.462,.38,.049,c);
    part("plain",0,h+.405,-.069,.335,.044,.164,c);
    part("plain",0,h+.252,.055,.407,.302,.01,"#595c50");
    page(0,h+.252,.061,.379,.276,[room.id===8?0:512,0,512,352],0,false,true);
    for(let k=0;k<9;k++)part("plain",0,h+.428,-.039-k*.01,.273,.003,.005,edge);
    part("plain",.156,h+.079,.055,.083,.028,.011,"#646357");
    part("lamp",.122,h+.079,.062,.007,.007,.003,"#afff5e");
    part("plain",0,h+.025,.241,.481,.038,.176,c);
    page(0,h+.045,.241,.46,.163,[0,352,512,180],0,true);
    part("plain",.302,h+.0265,.219,.064,.041,.11,c);
  }
  // Clipped waybills, iron paperweight, pencil and a checking stamp.
  const bill=wide?0:side*.558,n=wide?3:2;
  for(let k=0;k<n;k++){
    const x=bill+(wide?(k-1)*.254:side*.025*k),a=(r()-.5)*.151,y=h+(wide?.01:.004+k*.009),z=wide?.063:.128;
    part("plain",x,y,z,.222,.008,.316,k?"#d7c9a9":"#997552",{ry:a});
    page(x,y+.005,z,.214,.297,[256*((k+p.level)%4),712,256,312],a,true);
  }
  mesh("metal",new THREE.CylinderGeometry(.033,.047,.032,14),wide?.047:bill,h+(wide?.031:.034),.175,brass);
  mesh("plain",new THREE.CylinderGeometry(.004,.004,.161,7),wide?-.296:bill+side*.182,h+(wide?.019:.004),.184,"#d89839",{rx:Math.PI/2,ry:side*.081});
  const ax=side*(wide?.71:.811);
  part("wood",ax,h+.016,.145,.097,.032,.055,"#723322");
  mesh("wood",new THREE.CylinderGeometry(.013,.021,.07,9),ax,h+.067,.145,"#61332a");
  mesh("wood",new THREE.SphereGeometry(.025,9,7),ax,h+.107,.145,"#572925");
  // A two-link task lamp, pivot bosses, pressed shade and warm diffuser.
  dispatchTelephone(kit,-side*(wide?.891:.759),.172,side);
  dispatchLedgers(kit,side*(wide?.891:.575),-.207,side);
  if(p.level!==1)dispatchFoliage(kit,side*(wide?.551:.806),-.211);
  else dispatchCup(kit,side*(wide?.551:.806),-.211);
  mesh("metal",new THREE.CylinderGeometry(.112,.136,.038,18),lx,h+.019,z,paint);
  mesh("metal",new THREE.CylinderGeometry(.132,.136,.006,18),lx,h+.004,z,brass);
  mesh("metal",new THREE.CylinderGeometry(.029,.044,.024,12),lx,h+.039,z,brass);
  part("plain",lx+side*.06,h+.039,z+.04,.021,.014,.036,edge,{rx:.16});
  const joints=[[lx,h+.046],[lx-side*.094,h+.335],[lx+side*.229,h+.491]];
  joints.forEach(([x,y],i)=>{
    mesh("metal",new THREE.CylinderGeometry(.021,.021,.048,10),x,y,z,brass,{rx:Math.PI/2});
    mesh("metal",new THREE.CylinderGeometry(.009,.009,.053,8),x,y,z,edge,{rx:Math.PI/2});
    if(!i)return;
    const [a,b]=joints[i-1],length=Math.hypot(x-a,y-b),rz=Math.atan2(a-x,y-b);
    for(const s of [-1,1])part("metal",(x+a)/2,(y+b)/2,z+s*.014,.011,length,.011,paint,{rz});
  });
  const shadeX=joints[2][0]+side*.025,rz=side*.39;
  mesh("metal",new THREE.CylinderGeometry(.036,.098,.118,16),shadeX,h+.43,z,paint,{rz});
  const rimX=shadeX+.059*Math.sin(rz),rimY=h+.43-.059*Math.cos(rz);
  mesh("metal",new THREE.CylinderGeometry(.098,.102,.009,20),rimX,rimY,z,brass,{rz});
  mesh("lamp",new THREE.CylinderGeometry(.094,.094,.005,20),rimX+side*.002,rimY-.005,z,"#ffe7a3",{rz});
  mesh("lamp",new THREE.SphereGeometry(.026,10,6),rimX,rimY,z,"#fff1c4");
}

// Period desk set. The receiver rests on two cradles behind the rotary dial.
function dispatchTelephone({h,part,mesh,page},x,z,s){
  const ivory="#e1cfa2",bakelite="#bdaa86";
  part("plain",x,h+.011,z,.206,.022,.217,"#373932");
  const body=new THREE.BoxGeometry(.219,.079,.229),v=body.attributes.position;
  for(let i=0;i<v.count;i++)if(v.getY(i)>0){
    v.setX(i,v.getX(i)*.82);v.setZ(i,v.getZ(i)*.85);
  }
  body.computeVertexNormals();
  mesh("plain",body,x,h+.061,z,ivory);
  mesh("metal",new THREE.CylinderGeometry(.065,.069,.013,18),x,h+.106,z+.027,bakelite);
  page(x,h+.114,z+.027,.098,.098,[0,532,180,180],0,true);
  for(const sign of [-1,1]){
    part("plain",x+sign*.061,h+.115,z-.064,.029,.033,.052,bakelite);
    mesh("plain",new THREE.CylinderGeometry(.032,.04,.048,14),x+sign*.092,h+.142,z-.064,ivory);
    mesh("plain",new THREE.CylinderGeometry(.04,.041,.011,14),x+sign*.092,h+.118,z-.064,bakelite);
  }
  const grip=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.094,.144,0),
    new THREE.Vector3(0,.181,0),new THREE.Vector3(.094,.144,0));
  mesh("plain",new THREE.TubeGeometry(grip,8,.019,7),x,h,z-.064,ivory);
  const cord=new THREE.CatmullRomCurve3([[-.12,.143,-.064],[-.158,.064,-.035],
    [-.163,.004,.016],[-.157,.004,.114],[-.11,.004,.129],[-.092,.024,.095]]
    .map(([u,y,k])=>new THREE.Vector3(s*u,y,k)));
  mesh("plain",new THREE.TubeGeometry(cord,16,.004,5),x,h,z,"#4b4030");
}

function dispatchLedgers({h,part,r},x,z,s){
  for(let i=0;i<3;i++){
    const y=h+i*.042,c=["#703c2f","#344348","#8b5330"][i];
    const a=.14*(r()-.5),u=x+s*.012*i;
    part("plain",u,y+.021,z,.202,.034,.245,"#d3ba8c",{ry:a});
    for(const k of [.002,.04])part("plain",u,y+k,z,.211,.004,.249,c,{ry:a});
    const X=u+.124*Math.sin(a),Z=z+.124*Math.cos(a);
    part("plain",X,y+.021,Z,.21,.041,.01,c,{ry:a});
    for(const t of [-.074,.074])part("metal",X+t*Math.cos(a),y+.021,Z-t*Math.sin(a),.007,.034,.013,TERMINAL.brass,{ry:a});
  }
}

function dispatchCup({h,mesh},x,z){
  const ceramic="#e1cfab";
  mesh("plain",new THREE.CylinderGeometry(.053,.05,.009,16),x,h+.0045,z,ceramic);
  mesh("plain",new THREE.CylinderGeometry(.043,.037,.094,16),x,h+.056,z,ceramic);
  mesh("plain",new THREE.CylinderGeometry(.038,.037,.002,16),x,h+.103,z,"#462a1c");
  mesh("plain",new THREE.TorusGeometry(.028,.006,5,12),x+.041,h+.058,z,ceramic);
}

function dispatchFoliage({h,mesh,r},x,z){
  mesh("plain",new THREE.CylinderGeometry(.067,.048,.117,12),x,h+.0585,z,"#aa5938");
  mesh("plain",new THREE.CylinderGeometry(.073,.072,.024,12),x,h+.107,z,"#c37043");
  mesh("plain",new THREE.CylinderGeometry(.065,.065,.003,12),x,h+.119,z,"#362b1d");
  // A small spider plant. Each arched ribbon has a light central ridge.
  for(let i=0;i<17;i++){
    const g=new THREE.PlaneGeometry(1,1,2,6),v=g.attributes.position;
    const len=.061+r()*.079,rise=.074+.105*r(),fall=.042+r()*.11;
    for(let j=0;j<v.count;j++){
      const t=Math.floor(j/3)/6,a=j%3-1;
      v.setXYZ(j,a*.017*Math.sin(Math.PI*t),rise*Math.sin(t*2.2)-fall*t*t+.005*(1-Math.abs(a)),len*t);
    }
    g.computeVertexNormals();
    mesh("plain",g,x,h+.115,z,["#587338","#829248","#577442","#97a04e"][i%4],{ry:i*2.399});
  }
}

// Shift log, tide calendar and a period port print. The first two refer to
// the same Pier 07 arrival and the held container on the clerk's paperwork.
function ferroShiftPrint(g,w,h){
  const r=rng32(7323),ink="#15343c",bone="#eee3c5",rust="#9c3927",gold="#ecb65b";
  function rect(x,y,a,b,c){g.fillStyle=c;g.fillRect(x,y,a,b);}
  function type(x,y,s,size,c,width,font="monospace"){
    g.font="bold "+size+"px "+font;g.fillStyle=c;g.fillText(s,x,y,width);
  }
  function line(x,y,u,v,c,n){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=n;g.strokeStyle=c;g.stroke();
  }
  rect(0,0,w,h,bone);
  rect(0,0,512,384,"#254542");rect(0,0,512,61,ink);
  type(16,44,"NIGHT SHIFT",38,bone,292,"sans-serif");type(342,42,"18:00-02:00",22,gold,151);
  for(const x of [112,192,370])rect(x,62,2,310,"#81937f");
  type(17,91,"ETA    BERTH  VESSEL        TEAM",23,gold,474);
  const ships=["18:45  07   MAREA        C","19:10  04   GE 21        B","19:35  05   RN 746       A","20:30  06   ST 443       C"];
  for(let i=0;i<6;i++){
    const y=102+44*i;
    rect(8,y,496,2,"#96a492");if(i<4)type(15,y+33,ships[i],29,bone,474);
  }
  type(21,355,"03   /   SEAL CHECK    VL-1764",25,gold,473);
  rect(512,0,256,96,rust);type(528,46,"SEPTEMBER",35,bone,219,"sans-serif");
  type(531,78,"VEL  /  TIDE TABLE",19,bone,219);
  type(527,124,"M  T  W  T  F  S  S",20,ink,222);
  for(let i=0;i<35;i++){
    const x=524+i%7*33,y=136+Math.floor(i/7)*36;
    rect(x,y,32,1,"#965a4a");rect(x,y,1,36,"#ae8c70");
    if(i<30)type(x+5,y+25,i+1,19,i%7>4?rust:ink,26);
    if(i===16){g.beginPath();g.ellipse(x+16,y+17,19,15,-.38,0,2*Math.PI);g.strokeStyle=rust;g.lineWidth=3;g.stroke();}
  }
  rect(521,323,238,48,ink);type(529,354,"HIGH WATER    19:28",19,bone,218);
  g.save();g.translate(768,0);rect(0,0,256,384,ink);
  rect(11,9,234,288,"#497379");rect(11,104,234,190,"#d28247");
  g.beginPath();g.arc(156,145,61,0,Math.PI*2);g.fillStyle=gold;g.fill();
  for(let i=0;i<3;i++){
    const x=41+i*66,y=165-39*i;
    line(x,248,x+8,y,ink,8);line(x+40,248,x+8,y,ink,6);
    line(x+8,y,x-23,y-52,ink,5);line(x-23,y-52,x+38,y,ink,2);
    line(x-23,y-52,x-23,209,ink,1);rect(x-5,y-8,23,17,ink);
  }
  rect(11,239,234,55,ink);rect(11,249,234,2,gold);
  for(let i=0;i<65;i++)rect(12+r()*204,253+r()*42,r()*28,1+r()*3,i%3?"#497379":gold);
  type(13,339,"VELLARA",43,bone,229,"sans-serif");type(17,365,"P I E R   /   0 7",20,gold,222);
  g.restore();
  for(let i=0;i<2;i++){
    const x=i*512;
    rect(x,384,512,128,i?rust:ink);rect(x+14,398,7,100,gold);
    type(x+40,425,"FERRO   /   PORT  AUTHORITY",22,gold,447);
    type(x+36,487,i?"CUSTOMS RECORDS":"CARGO RECORDS",54,bone,452,"sans-serif");
  }
  for(let i=0;i<9400;i++)rect(w*r(),h*r(),.5+5*r()**4,.35+r()*2,i%3?"#100e1428":"#fff3b735");
}

// The wall datum comes from the room survey, independently of the furniture.
// Only solid rear faces get these fittings. Depth is capped at 4 cm so the
// cabinet and desk never collide with their hardware.
function ferroShiftWall(room,p,shop){
  const {box:b,thickness:t}=room,n=p.face==="+z"?1:-1;
  const z=n>0?b.z0+t:b.z1-t;
  const f=face("shift-wall",(p.x0+p.x1)/2,z,0,n,b.w-t*2);
  const {brass,seal,edge,trim,zinc}=TERMINAL,base=p.y0;
  terminalMaterials();
  freightMaterial("ferroShift",1024,512,ferroShiftPrint,0,.01,.81);
  const stock=MAT.ferroShift;
  if(!stock.emissiveMap){
    stock.emissiveMap=stock.map;stock.emissive.setRGB(.19,.14,.09);
  }
  const bar=(x,y,z,w,h,d,c,mat="metal",opt={})=>fbox(mat,f,x,base+y,z,w,h,d,c,opt);
  const item=(m,g,x,y,d,c,opt={})=>fput(m,g,f,x,base+y,d,c,opt);
  const card=(x,y,d,w,h,uv,mat="ferroShift")=>terminalPanel(mat,f,x,base+y,d,w,h,uv);
  const calendar=[512,0,256,384],poster=[768,0,256,384],log=[0,0,512,384];
  const ledger=[room.id%2*512,384,512,128];
  function frame(x,y,w,h,uv){
    bar(x,y,.012,w+.087,h+.087,.024,seal);
    bar(x,y,.026,w+.063,h+.063,.005,brass);
    bar(x,y,.029,w+.052,h+.052,.004,trim,"plain");
    card(x,y,.032,w,h,uv);
    for(const s of [-1,1])for(const k of [-1,1])
      bar(x+s*(w/2+.037),y+k*(h/2+.037),.025,.009,.009,.004,zinc);
  }
  function clock(x,y,d){
    item("metal",new THREE.CylinderGeometry(d/2,d*.496,.023,40),x,y,.0115,edge,{rx:Math.PI/2});
    terminalPanel("ferroEnamel",f,x,base+y,.024,d*.953,d*.953,[0,384,384,384],"#ffffff",true);
    // 18:42:08, matching the dispatch terminal.
    for(const [turn,len,width,depth,color] of [[6.7/12,.236,.027,.026,seal],[.7,.363,.018,.03,seal],[8/60,.396,.009,.034,"#aa301e"]]){
      const a=turn*Math.PI*2;
      bar(x+Math.sin(a)*len*d/2,y+Math.cos(a)*len*d/2,depth,width*d,len*d,.003,color,"plain",{rz:-a});
    }
    item("metal",new THREE.CylinderGeometry(.014,.014,.014,10),x,y,.032,brass,{rx:Math.PI/2});
  }
  function hooks(x,y){
    bar(x,y,.009,.544,.106,.018,"#815339","wood");
    for(let k=0;k<5;k++){
      const u=x+(k-2)*.099;
      bar(u,y,.026,.008,.009,.024,brass);
      bar(u,y+.009,.035,.008,.023,.008,brass);
      if((k+room.id+p.level)%3===0)continue;
      item("metal",new THREE.TorusGeometry(.021,.003,5,12),u,y-.018,.028,brass);
      bar(u,y-.081,.028,.044,.094,.006,k%2?"#a24327":trim,"plain");
      bar(u,y-.051,.032,.024,.008,.003,seal);
      bar(u+.018,y-.103,.024,.008,.135,.006,zinc);
      bar(u+.012,y-.161,.024,.014,.012,.006,zinc);
    }
  }
  if(!shop){
    const level=p.level;
    frame(-1.39,1.82,.517,.774,[calendar,poster,calendar][level]);
    if(level===1)frame(0,2.337,.716,.537,log);
    else if(level===2)frame(0,2.342,1.397,.349,ledger);
    else{
      clock(.481,2.333,.506);
      frame(-.341,2.317,.895,.224,ledger);
    }
    if(level!==1)hooks(-1.39,1.23);
    return;
  }

  // Pinboard, a folded task-light hood, numbered key tags and dock clock.
  const boardY=1.962;
  bar(0,boardY,.011,1.906,1.069,.022,"#735338","wood");
  const cork=new THREE.PlaneGeometry(1.84,.994,14,8);
  const v=cork.attributes.position,gain=cork.userData.roomRadiance=new Float32Array(3*v.count);
  for(let i=0;i<v.count;i++){
    const dx=Math.max(0,Math.abs(v.getX(i))-.581);
    const light=.16/(.03+3*dx*dx+(.646-v.getY(i))**2);
    gain.set([1+light,1+.65*light,1+.32*light],3*i);
  }
  item("ply",cork,0,boardY,.023,"#c39766");
  for(const s of [-1,1]){
    bar(0,boardY+s*.516,.027,1.906,.037,.011,brass);
    bar(s*.938,boardY,.027,.03,1.005,.011,brass);
  }
  const a=room.id===10?1:-1;
  card(-a*.412,2.029,.028,.919,.69,log);
  card(a*.282,2.044,.028,.369,.553,calendar);
  card(a*.677,2.051,.028,.337,.504,[384,384,256,384],"ferroEnamel");
  card(-a*.416,1.574,.028,.359,.173,[184,532,328,180],"dispatchPaper");
  for(const u of [-.732,-.108]){
    for(let i=0;i<2;i++)card(u*a,1.535+i*.084,.028,.231,.058,[512+256*i,352+60*(room.id%6),256,60],"dispatchPaper");
  }
  for(const [x,y] of [[-.411,2.355],[.281,2.298],[.674,2.284],[-.412,1.619]]){
    item("plain",new THREE.SphereGeometry(.009,7,5),a*x,y,.029,"#b43124");
  }
  for(let i=0;i<3;i++){
    const u=a*(.213+i*.251);
    card(u,1.61,.028,.202,.248,[(i+room.id)%4*256,712,256,312],"dispatchPaper");
    bar(u,1.729,.031,.058,.022,.006,zinc);
  }
  bar(0,2.616,.013,1.545,.092,.026,edge);
  bar(0,2.612,.03,1.434,.057,.012,"#ffe0a6","lamp");
  bar(0,2.665,.02,1.575,.017,.04,zinc);
  for(const s of [-1,1])bar(s*.748,2.617,.03,.042,.082,.018,trim);
  clock(-1.417,2.171,.608);
  hooks(-1.418,1.603);
  frame(1.329,1.917,.476,.714,poster);
}
