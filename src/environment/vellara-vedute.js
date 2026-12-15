// The print dealer's pair of hand-tinted views. Work at the size of the
// copperplate and clip the strokes to the impression, leaving a deckle.
function vellaraVeduteSheet(g,w,h){
  const rand=rng32(7814),{PI,sin,cos,pow}=Math;
  const cream="#f3dfb7",ink="#342a21",olive="#43482c";
  function fill(x,y,a,b,c){
    g.fillStyle=c;g.fillRect(x,y,a,b);
  }
  function line(x,y,u,v,d=1,c=ink){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=d;g.strokeStyle=c;g.stroke();
  }
  function ellipse(x,y,a,b,t,c){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,t,0,PI*2);g.fill();
  }
  function border(x,y,a,b,d,c){
    g.lineWidth=d;g.strokeStyle=c;g.strokeRect(x,y,a,b);
  }
  function type(text,x,y,size,font,c){
    g.textAlign="center";g.font=font+" "+size+"px serif";g.fillStyle=c;g.fillText(text,x,y);
  }
  function pine(x,y,b){
    const a=b*(.048+.03*rand()),lean=rand()*.07-.045;
    g.save();g.translate(x,y);g.rotate(lean);
    fill(-b*.012,-b*.68,b*.024,b*.7,ink);
    ellipse(0,-b*.53,a,b*.46,0,olive);
    for(let i=0;i<210;i++){
      const v=rand(),u=rand()*2-1;
      const t=a*pow(sin(v*PI),.37)*(1.27-v*.58)*u;
      ellipse(t,-b*(.11+.87*v),a*(.046+.18*rand()),b*(.008+.034*rand()),u*.68,
        u>0||rand()<.25?rand()<.53?"#282a20":"#353726":rand()<.23?"#989052":"#615e30");
    }
    g.restore();
  }
  function town(x,base,n,scale){
    for(let j=0;j<n;j++){
      const a=scale*(17+rand()*47),b=scale*(24+rand()*56),y=base-b;
      const wall=rand()<.5?"#b88657":"#e3ba7f";
      fill(x,y,a,b,wall);fill(x+a*.74,y,a*.26,b,"#45352ba8");
      line(x-1,y,x+a+2,y,scale*6,"#763923");
      line(x-1,y+scale*3,x+a+2,y+scale*3,scale*2,ink);
      for(let row=y+8*scale;row<base-9*scale;row+=17*scale)
        for(let i=x+4*scale;i<x+a-3*scale;i+=11*scale)
          fill(i,row,4*scale,8*scale,"#312e21");
      x+=a;
    }
  }
  function bridge(){
    fill(60,501,1490,140,"#837849");
    // The bank is hatched first, so light shows through the spans.
    for(let j=0;j<7600;j++){
      const x=60+1480*rand(),y=489+132*rand();
      line(x,y,x+11*rand(),y-8*rand(),rand()*2,rand()<.48?"#45392899":"#e6c47e91");
    }
    for(let j=0;j<6;j++){
      const x=228+221*j,y=415;
      g.fillStyle="#c3935d";g.beginPath();
      g.moveTo(x-111,y+2);g.lineTo(x-111,315);g.lineTo(x+111,315);
      g.lineTo(x+111,y+2);g.arc(x,y,89,0,PI,true);g.fill();
      fill(x-111,y,22,205,"#93683e");fill(x+89,y,22,205,"#644834");
      for(let r=0;r<3;r++){
        g.beginPath();g.arc(x,y,[94,101,88][r],PI,2*PI);
        g.strokeStyle=["#ecc087","#573c2b",ink][r];g.lineWidth=r?3:10;g.stroke();
      }
      for(let i=0;i<=26;i++){
        const a=i*PI/26;
        line(x+cos(a)*89,y-sin(a)*89,x+cos(a)*101,y-sin(a)*101,1.8);
      }
      for(let i=-9;i<=9;i++)if(Math.abs(i)>7){
        line(x+11.7*i,417,x+11.7*i,614,1.2);
        for(let t=0;t<20;t++)line(x+11.7*i,421+t*10,x+11.7*i+8,417+t*10,1.5,"#453628");
      }
      line(x-91,416,x-91,615,4);line(x+89,416,x+89,615,4);
    }
    for(const [y,d,c] of [[290,12,ink],[299,7,"#cf9658"],[311,19,"#9e6743"],[304,3,ink]])
      fill(60,y,1490,d,c);
    for(let x=66;x<1550;x+=13)line(x,302,x,328,2,"#312617a8");
    town(81,294,7,.96);town(1240,293,7,1.35);
    for(const [x,y,s] of [[228,295,142],[1360,297,168],[1393,296,144],[1426,296,188],
      [95,648,530],[172,636,490],[1421,641,299],[1388,653,243],[1511,642,337],
      [623,643,146],[650,643,133]])pine(x,y,s);
  }
  function harbour(){
    fill(39,416,1530,227,"#547675");
    for(let j=0;j<2080;j++){
      const x=40+1520*rand(),y=417+215*rand();
      line(x,y,x+5+rand()*(y-371)*.3,y,1+rand()*2,
        x>889&&x<1174&&rand()<.56?"#ede4b2aa":rand()<.5?"#303c32b8":"#f8db9782");
    }
    town(102,421,34,.51);town(130,464,9,1.74);town(1233,432,9,1.1);
    fill(80,466,731,46,"#967653");fill(75,465,740,9,ink);fill(76,506,736,6,ink);
    for(let x=102;x<814;x+=7)line(x,472,x-8,506,1.3);
    // Bell tower with paired lancets, quoins, a clock and a tile cap.
    fill(391,155,134,310,"#ecc07d");fill(525,155,42,308,"#7d5439");
    for(let y=160;y<=457;y+=15){
      for(const x of [392,509])border(x,y,14,15,1.1,"#5a3f29");
      line(525,y,567,y-15,1.4);
    }
    for(const x of [429,487]){
      ellipse(x,205,17,25,0,ink);fill(x-17,204,34,46,ink);
      line(x,200,x,224,3,cream);ellipse(x,230,10,8,0,"#9b7541");
    }
    for(const y of [150,256,355,450]){
      fill(381,y,194,12,ink);fill(381,y,194,6,"#d99b68");
    }
    for(const [r,c] of [[37,ink],[32,cream],[25,"#c59b60"],[23,cream]])
      ellipse(458,313,r,r,0,c);
    for(let t=0;t<12;t++){
      const a=t*PI/6;line(458+25*sin(a),313+25*cos(a),458+30*sin(a),313+30*cos(a),3);
    }
    line(458,313,449,306,4);line(458,313,470,298,3);
    for(let x=388;x<571;x+=5)line(x,150,481,92,4,x%2?"#89402a":"#b76b3e");
    for(const [x,y,b] of [[120,520,322],[154,499,243],[606,460,207],[641,451,139],
      [1292,418,145],[1349,425,82],[1492,435,141]])pine(x,y,b);
    for(const [x,y,s] of [[855,555,1],[1160,496,.53],[1238,534,.38]]){
      g.save();g.translate(x,y);g.scale(s,s);
      line(-78,0,70,0,12);line(5,0,5,-192,5);
      for(let a=-88;a<68;a+=2)line(a,-12,5,a<0?-196:-131,2.9,a<0?"#edce91":"#a25130");
      line(-88,-12,5,-196,2);line(5,-131,68,-12,2);g.restore();
    }
  }
  for(const east of [false,true]){
    g.save();g.scale(w/1600,h/1600);g.translate(0,east?800:0);
    fill(0,0,1600,800,east?"#f4e2b7":"#f3daad");
    g.save();g.beginPath();g.rect(78,66,1444,568);g.clip();
    const sky=g.createLinearGradient(0,56,0,390);
    sky.addColorStop(0,east?"#668998":"#9baba2");sky.addColorStop(1,cream);
    fill(66,50,1500,522,sky);
    for(let i=0;i<480;i++){
      const x=1600*rand(),y=62+150*rand()+25*sin(.025*x);
      line(x,y,x+rand()*151,y-.84,2.8*rand(),"#ffe4b05c");
    }
    for(let j=0;j<3;j++){
      const color=["#828675","#656c57","#545333"][j];
      let v=0;
      for(let x=60;x<1542;x+=2){
        v=.94*v+6*rand()-3;
        const y=251+79*j+43*sin(.009*x+j)+18*sin(.031*x-j)+8*cos(.081*x)+v;
        fill(x,y,3,525-y,color);
        line(x,y,x-19,y+rand()*68,1.3,x%4?"#ffdf8f5a":"#190e0654");
      }
    }
    if(east)harbour();else bridge();
    for(let i=0;i<165;i++)line(69,66+3.6*i,1536,66+3.6*i,1,"#26180832");
    g.restore();
    for(const [d,n,c] of [[0,6,ink],[6,2,ink],[15,1.8,"#744528"],[26,2.6,"#dfc197"]])
      border(78-d,66-d,1444+2*d,568+2*d,n,c);
    type(east?"IL PORTO DI VELLARA":"IL VIADOTTO DELLA VALLE",800,706,46,"bold",ink);
    type("Raccolta di vedute della costa",800,745,24,"italic",ink);
    type("P. Neri inc.",1400,704,23,"italic",ink);
    type(east?"Tav. VII":"Tav. IV",173,704,25,"",ink);
    for(let i=0;i<7800;i++){
      const x=1600*rand(),y=800*rand();
      fill(x,y,1+rand()*3,.6+rand(),i%2?"#22190b55":"#fff1c664");
    }
    for(let i=0;i<320;i++){
      const x=1600*rand(),y=800*rand();
      ellipse(x,y,rand()*5,rand()*4,rand()*PI,"#89431a2e");
    }
    g.restore();
  }
}

function vellaraVedute(room,s){
  if(room.map!==0||s.level!==1||room.id!==14&&room.id!==15||
    !room.parts.some(p=>p.role==="bed"&&p.y0===s.floor))return;
  const east=room.id===15,side=s.sides.find(side=>side.f.id===(east?"+x":"+z"));
  if(!side)return;
  // Keep the east frame higher than standing reach over the stair return.
  const {f}=side,u=east?-.08:-1.62,y=s.floor+(east?2.56:1.78);
  const w=east?1.37:1.244,h=.054+w*.5;
  const wall=vellaraBacking(room,f,u,y,w+.06,h+.14);
  if(!wall||y+h*.5>s.top-.25||y-h*.5<(side.stairEdge?.depth<.45?s.floor+2.1:s.floor+s.rail+.12)||
    s.lamps.some(l=>l.run.f===f&&Math.abs(l.run.u-u)<w/2+.31)||
    side.bays.some(p=>Math.abs(p.u-u)<(w+p.width)/2+.28)||
    s.dressing?.some(p=>p.f===f&&Math.abs(p.u-u)<(p.w+w)/2+.125)||
    vellaraWearSites(room,side,s).some(p=>Math.abs(p.u-u)<(p.w+w)/2+.08))return;
  const print="vellaraVedute",oak="vellaraOak",metal="metal";
  const wood=east?"#bc835a":"#875130",gold=east?"#ffdf93":"#deab69";
  FerroOwners.withId(wall.i+1,()=>{
    vellaraOak();
    freightMaterial(print,1536,1536,vellaraVeduteSheet,0,0,.83,{roomLight:true});
    const put=(m,g,d,c)=>fput(m,g,f,u,y,d,c,{rz:east?-.006:.009});
    put(oak,new THREE.BoxGeometry(w,h,.017),.009,wood);
    // Sweep the moulding around four mitres. UVs follow the grain along
    // each rail. The two brass lips meet at the same points as the timber.
    function trim(mat,a,z,b,t,c){
      for(let k=0;k<4;k++){
        const g=new THREE.PlaneGeometry(1,1),{position:p,uv}=g.attributes;
        for(let j=0;j<4;j++){
          const gap=j<2?a:b,x=p.getX(j)*((k%2?h:w)-2*gap);
          p.setXYZ(j,x,gap-(k%2?w:h)/2,j<2?z:t);
          uv.setXY(j,.44*x,.15*k-.44*gap);
        }
        g.computeVertexNormals();g.rotateZ(k*Math.PI/2);put(mat,g,0,c);
      }
    }
    trim(oak,0,.017,.005,.038,wood);
    trim(oak,.005,.038,.011,.044,wood);
    trim(metal,.011,.044,.014,.045,gold);
    trim(oak,.014,.045,.029,.041,wood);
    trim(oak,.029,.041,.038,.033,wood);
    trim(metal,.038,.033,.045,.036,gold);
    trim(metal,.045,.036,.049,.024,"#ac7743");
    trim(oak,.049,.024,.055,.018,"#503119");
    const sheet=new THREE.PlaneGeometry(w-.108,h-.108,20,12);
    const {uv}=sheet.attributes,shade=sheet.userData.hearthLight=[];
    for(let i=0;i<uv.count;i++){
      const a=uv.getX(i),b=uv.getY(i);
      shade.push(1-.43*b**15-.28*Math.abs(2*a-1)**17-.16*(1-b)**12);
      uv.setXY(i,.007+.986*a,(east?0:.5)+.0035+.493*b);
    }
    put(print,sheet,.0182,"#fffefa");
  });
}
