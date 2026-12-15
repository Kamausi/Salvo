// East Little Square. A print dealer's wall case and sorting slots. The
// display is shallow enough to sit within the player's clearance at the wall.
const vellaraBookseller=(()=>{
  function covers(){
    const key='vellaraCovers';
    if(!MAT[key]){
      const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/bookseller.webp@@");
      map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
      MAT[key]=std({map,roughness:.76},{roomLight:true});
      SHARED_MATS.add(MAT[key]);
    }
    if(!BK[key])BK[key]=new Batch();
    return key;
  }
  // One print run for the lettered order slips, parcel labels and the
  // bookseller's enamel sign. Coordinates are pixels down from the top.
  const orders=["A – C","D – F","G – I","L – N","O – Q","R – T","U – Z"];
  const orderRect=i=>[16+336*(i%3),398+102*Math.floor(i/3),312,84];
  const addressRect=i=>[20+502*i,714,480,230];
  const signRect=[12,12,1000,360],ink="vellaraLetterpress";
  function stationery(g,w,h){
    const random=rng32(85621),blue="#183345",red="#9f412b";
    const text=(s,x,y,face,width,color=blue)=>{
      g.font=face;g.fillStyle=color;g.fillText(s,x,y,width);
    };
    g.textAlign="center";
    g.fillStyle="#dcc69f";g.fillRect(0,0,w,h);
    g.fillStyle="#eee3ca";g.fillRect(0,0,w,381);
    // An anchor in the house colours. The head of the arrow faces the
    // square entrance. Draw the border inside the rolled metal edge.
    function outline(c,d){
      g.strokeStyle=c;g.lineWidth=d;
      g.beginPath();g.moveTo(46,52);g.quadraticCurveTo(46,42,58,42);
      g.lineTo(812,42);g.lineTo(968,192);g.lineTo(812,342);
      g.lineTo(58,342);g.quadraticCurveTo(46,342,46,332);g.closePath();g.stroke();
    }
    g.lineJoin="round";outline(blue,20);outline("#507081",3);
    g.lineWidth=15;g.strokeStyle=blue;g.lineCap="round";
    g.beginPath();g.arc(192,114,20,0,Math.PI*2);g.stroke();
    g.beginPath();g.moveTo(192,134);g.lineTo(192,285);
    g.moveTo(149,161);g.lineTo(235,161);
    g.moveTo(116,214);g.bezierCurveTo(128,299,256,299,268,214);g.stroke();
    for(const a of [-1,1]){
      g.beginPath();g.moveTo(192+80*a,195);g.lineTo(192+93*a,238);
      g.lineTo(192+50*a,223);g.closePath();g.fillStyle=blue;g.fill();
    }
    text("C I T T À   D I   V E L L A R A",554,125,"bold 32px serif",424,red);
    text("PIAZZETTA",554,235,"bold 98px serif",498);
    g.fillStyle=blue;g.fillRect(365,266,378,5);
    g.fillStyle=red;g.fillRect(482,279,144,4);
    for(let i=0;i<7;i++){
      const [x,y,a,b]=orderRect(i);
      g.fillStyle=i===2?"#d7a465":"#f5e2b7";g.fillRect(x,y,a,b);
      g.strokeStyle="#9d6e40";g.lineWidth=3;g.strokeRect(x+7,y+7,a-14,b-14);
      text(orders[i],x+a/2,y+63,"bold 57px serif",220);
    }
    for(let i=0;i<2;i++){
      const [x,y,a,b]=addressRect(i);
      g.fillStyle="#f1dfbe";g.fillRect(x,y,a,b);
      g.strokeStyle=red;g.lineWidth=4;g.strokeRect(x+9,y+10,a-18,b-20);
      text("LIBRERIA   VELLARA",x+a/2,y+57,"bold 39px serif",396);
      text(i?"Via dei Limoni, 3":"Pensione al Porto",x+a/2,y+133,"italic 52px serif",410);
      text(i?"N.° 137     •     CORRIERE":"N.° 135     •     FRAGILE",x+a/2,y+195,"bold 33px serif",404,red);
    }
    // Mottled paper fibres, rubbed enamel and oxide bleeding around the
    // screw seats. No map RNG is consumed by this print run.
    for(let i=0;i<157;i++){
      const x=35+random()*771,y=random()<.5?38+random()*21:331+random()*17;
      g.fillStyle=random()<.5?"#f5d6a08c":"#5b321d99";
      g.fillRect(x,y,random()*15+1,random()*5+1);
    }
    for(const [x,y] of [[79,78],[79,306],[888,192]]){
      for(let i=0;i<210;i++){
        const a=random()*Math.PI*2,r=random()**2*34;
        g.fillStyle=i%2?"#45261056":"#bd712936";
        g.fillRect(x+Math.cos(a)*r,y+Math.sin(a)*r+(i%7?0:2*r),4,random()*8);
      }
    }
    const img=g.getImageData(0,0,w,h);
    for(let i=0;i<img.data.length;i+=4){
      const x=(i/4)%w,y=Math.floor(i/(4*w));
      const wear=(random()-.52)*(y<384?27:48)+
        4*Math.sin(.077*x+.034*y)+3*Math.sin(.11*y+.059*x);
      for(let c=0;c<3;c++)img.data[i+c]+=wear;
    }
    g.putImageData(img,0,0);
  }
  function letterpress(g,rect){
    const [x,y,w,h]=rect,t=g.attributes.uv;
    for(let i=0;i<t.count;i++)
      t.setXY(i,(x+t.getX(i)*w)/1024,1-(y+(1-t.getY(i))*h)/1024);
    return g;
  }
  function waymark(room,storey){
    const side=storey.sides.find(s=>s.f.id==="+z"&&s.bays.some(b=>b.door));
    if(!side)return;
    const {f}=side,u=-2.19,y=1.92;
    const support=vellaraBacking(room,f,u,y,1.18,.444);
    if(!support)return;
    const w=1.14,h=.4104;
    const edge=new THREE.Shape();
    edge.moveTo(-.5*w,-.45*h);edge.quadraticCurveTo(-.5*w,-.5*h,-.48*w,-.5*h);
    edge.lineTo(.31*w,-.5*h);edge.lineTo(.5*w,0);edge.lineTo(.31*w,.5*h);
    edge.lineTo(-.48*w,.5*h);edge.quadraticCurveTo(-.5*w,.5*h,-.5*w,.45*h);
    edge.closePath();
    FerroOwners.withId(support.i+1,()=>{
      const rim=new THREE.ExtrudeGeometry(edge,{depth:.013,bevelThickness:.003,
        bevelSize:.005,bevelSegments:2,curveSegments:4});
      fput("metal",rim,f,u,y,.004,"#473b30");
      const plate=new THREE.ShapeGeometry(edge,5),{position:p,uv}=plate.attributes;
      for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);
      fput(ink,letterpress(plate,signRect),f,u,y,.0206,"#fff8e8");
      for(const [px,py] of [[79,78],[79,306],[888,192]]){
        const x=u+w*((px-12)/1000-.5),z=y+h*(.5-(py-12)/360);
        fput("metal",new THREE.SphereGeometry(.012,10,6),f,x,z,.02,"#886040",{sz:.51});
        fbox("metal",f,x,z,.026,.013,.002,.001,"#301f16",{rz:px*.321+py*.012});
      }
    });
  }
  function display(room,storey,bays,fittings){
    // Reserve a single unbroken wall, between the framed Regata print and
    // the first vertical strip of missing plaster. Never bridge two owners.
    const u=1.294,w=1.40,y=1.247,h=1.68;
    const slot=bays.find(b=>b.f.id==="-z"&&Math.abs(b.u-u)+w/2<=b.w/2);
    if(!slot)return;
    const wall=vellaraBacking(room,slot.f,u,y,w,h);
    if(!wall||storey.level!==0||room.id!==15)return;
    freightMaterial(ink,1024,1024,stationery,.065,.035,.6,{roomLight:true});
    waymark(room,storey);
    FerroOwners.withId(wall.i+1,()=>casework(slot.f,u,fittings));
  }
  function casework(f,u,fittings){
    const random=rng32(607151);
    const oak="#cc915e",ebony="#67483a",edge="#eaba7b",brass="#edb369",walnut="#ab7145";
    const metal=vellaraAlloySurface("vellaraLedgerBrass"),wood="valeTimber";
    const add=(key,g,x,y,z,c,o)=>fput(key,g,f,x+u,y,z,c,o);
    function strip(x,y,z,w,h,d,tint=oak,key=wood,rx=0){
      fbox(key,f,x+u,y,z,w,h,d,tint,{tu:.69,tv:.93,rx});
    }
    // Fluted pillars are turned on the same axes as the brass ball-stops.
    const turn=points=>new THREE.LatheGeometry(points.map(a=>new THREE.Vector2(...a)),12);
    const pilaster=turn([[.016,0],[.024,.014],[.024,.032],[.015,.044],[.009,.066],
      [.013,.078],[.016,.084],[.012,.092],[.012,.46],[.016,.47],[.01,.485],
      [.016,.50],[.023,.505],[.023,.524],[.019,.535]]);
    const finial=turn([[.02,0],[.02,.01],[.012,.015],[.018,.018],[.018,.027],
      [.01,.034],[.01,.044],[.022,.05],[.026,.063],[.02,.077],[0,.085]]);
    const peg=new THREE.SphereGeometry(.0065,8,6);
    // Plank backs are darker behind the shelving and under the cornice.
    for(let i=-4;i<=4;i++){
      const panel=new THREE.PlaneGeometry(.145,1.33,3,32);
      const {position:p,uv}=panel.attributes;
      const gain=panel.userData.hearthLight=[];
      for(let j=0;j<p.count;j++){
        const y=p.getY(j)+1.205;
        let k=.88-.38*(Math.abs(i)/4)**4;
        for(const rail of [.566,.892,1.322,1.870])
          k*=1-(y<rail?.74:.60)*Math.exp(-Math.abs(y-rail)*14);
        gain[j]=k*(y<.86?.67:1.04);
        uv.setXY(j,i*.152+.1*uv.getX(j),uv.getY(j)*1.78);
      }
      add(wood,panel,i*.145,1.205,.057,i%2?walnut:oak);
    }
    for(const side of [-1,1]){
      const x=side*.655;
      strip(x,1.205,.121,.044,1.384,.19,walnut);
      strip(x,1.19,.219,.025,1.375,.012,oak);
      add(wood,pilaster,x,1.322,.225,oak);
      for(const h of [.58,.862,1.26,1.862]){
        strip(x,h,.211,.059,.038,.044,walnut);
        add(metal,peg,x,h,.233,brass);
      }
      add(wood,finial,x,1.947,.117,walnut);
      add(wood,finial,x,.517,.128,walnut,{rz:Math.PI});
    }
    add(metal,finial,0,1.947,.117,brass);
    for(const y of [.552,.88,1.3,1.865]){
      strip(0,y,.135,1.285,.04,.166,oak);
      strip(0,y-.012,.219,1.31,.019,.017,ebony);
      strip(0,y+.011,.222,1.31,.018,.016,edge);
    }
    for(const [y,w,h] of [[1.894,1.365,.031],[1.917,1.382,.017],[1.937,1.398,.02]]){
      strip(0,y,.126,w,h,.23,y===1.917?edge:walnut);
    }

    const art=covers();
    const board=["#68402a","#5c4f26","#772b1a","#49291d"];
    for(let i=0;i<4;i++){
      // A low brass keeper protects the folios. Tip the boards into the
      // back and give each print a slightly convex exposed sheet.
      const x=(i-1.5)*.309,w=.273+random()*.019,h=.389+random()*.052;
      const rx=-.17-.053*random(),z=.068-Math.sin(rx)*h*.5;
      const y=1.32+Math.cos(rx)*h*.5-.010*Math.sin(rx);
      strip(x,y,z,w+.012,h,.02,board[i],wood,rx);
      const g=new THREE.PlaneGeometry(w,h-.01,12,12);
      const {position:p,uv}=g.attributes;
      const rgb=g.userData.roomRadiance=[];
      for(let j=0;j<p.count;j++){
        const a=uv.getX(j),b=uv.getY(j);
        const curl=.0023*Math.sin(Math.PI*a)+.0015*a**10*b**5;
        p.setZ(j,.0106+curl);
        const graze=1-.13*(a**12+(1-a)**12);
        const wash=graze*(.59+.52*Math.sin(.3+2.84*b)-.23*Math.exp(-13*b));
        rgb.push(wash*1.53,wash*1.41,wash*1.29);
        uv.setXY(j,((i&1)+.006+.988*a)*.5,((i<2?1:0)+.006+.988*b)*.5);
      }
      g.computeVertexNormals();
      add(art,g,x,y,z,"#fffaf1",{rx});
    }
    for(const x of [-.61,.61]){
      add(metal,finial,x,1.366,.201,brass);
      strip(x,1.347,.201,.014,.055,.014,brass,metal);
    }
    add(metal,new THREE.CylinderGeometry(.005,.005,1.218,10),0,1.398,.201,brass,{rz:Math.PI/2});

    // The bottom row is for print orders. Folded sheets curl over the
    // slots, with space left in two compartments for uncollected orders.
    for(let i=0;i<7;i++){
      const x=(i-3)*.177;
      if(i)strip(x-.0885,.716,.134,.013,.288,.163,walnut);
      strip(x,.88,.235,.081,.031,.008,brass,metal);
      add(ink,letterpress(new THREE.PlaneGeometry(.069,.020),orderRect(i)),x,.88,.2396,"#fff3d9");
      const count=[4,0,7,2,3,0,6][i];
      for(let j=0;j<count;j++){
        const g=new THREE.PlaneGeometry(.128,.14,10,4);
        const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=[];
        for(let k=0;k<p.count;k++){
          const a=uv.getX(k),b=uv.getY(k);
          p.setXYZ(k,p.getX(k),.012*Math.pow(Math.abs(a-.5)*2,5)+.004*b,-p.getY(k));
          shade[k]=(1-.67*b)*(j===count-1?1:.73);
          uv.setXY(k,.055+a*.306,.233+b*.53);
        }
        g.computeVertexNormals();
        add(vellaraAccounts.material(),g,x+.012*(random()-.5),.572+.005*j,
          .143+.025*random(),"#ead8ac",{ry:.17*(random()-.5)});
      }
    }
    // Four bound reference books, one waiting parcel and the illustrated
    // order catalogue behind a brass thumb latch.
    fittings(f,u,.9,random).books(.337,0,.131,4);
    for(let i=0;i<2;i++){
      const x=-.48+.019*i,y=.90+i*.082;
      strip(x,y+.041,.139,.227,.082,.149,i?"#ceb085":"#bf9665",wood);
      for(const a of [-.063,.063]){
        strip(x+a,y+.041,.214,.004,.082,.003,"#ead3a7","fabric");
        strip(x+a,y+.082,.139,.004,.002,.15,"#ead3a7","fabric");
      }
      strip(x,y+.047,.215,.228,.004,.002,"#f1dbad","fabric");
      add(ink,letterpress(new THREE.PlaneGeometry(.082,.039),addressRect(i)),
        x-.002,y+.045,.217,"#fff3d9",{rz:i?.034:-.023});
    }
    strip(0,.929,.132,.487,.058,.151,walnut);
    const tilt=-.95,cy=1.038,cz=.143;
    strip(0,cy,cz,.482,.232,.016,oak,wood,tilt);
    const catalogue=new THREE.PlaneGeometry(.434,.191,12,4);
    const {position:p,uv}=catalogue.attributes;
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i);
      p.setZ(i,.009+.004*Math.abs(Math.sin(2*Math.PI*a)));
    }
    catalogue.computeVertexNormals();
    add(vellaraAccounts.material(),catalogue,0,cy,cz,"#fff0cc",{rx:tilt});
    strip(0,.945,.233,.498,.033,.016,walnut);
    add(metal,peg,0,.945,.242,brass,{sx:1.65,sy:1.65});
  }
  return {display,covers};
})();
