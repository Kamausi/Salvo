// Bakers’ Row. Two chalk slates and their hand-painted ceramic borders
// share a single square sheet.
function vellaraFornoSheet(g,w,h){
  const rand=rng32(70295),tau=2*Math.PI;
  function line(x,y,a,b,c,d=2){
    g.strokeStyle=c;g.lineWidth=d;
    g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
  }
  function oval(x,y,a,b,t,c){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,t,0,tau);g.fill();
  }
  function text(s,x,y,size,c,font="bold",wide=660){
    g.fillStyle=c;g.font=font+" "+size+"px serif";g.textAlign="center";
    g.fillText(s,x,y,wide);
  }
  g.fillStyle="#d5b481";g.fillRect(0,0,w,h);
  for(const east of [false,true]){
    g.save();g.translate(east?768:0,0);
    const milk="#fff5db",yellow="#ffcc7b",ink=east?"#294d58":"#8e4437";
    // Wipe marks, pale ghosts of the previous list and two chalk rules.
    g.fillStyle=east?"#213f3a":"#31353e";g.fillRect(0,0,768,1152);
    for(let i=0;i<1700;i++){
      const x=rand()*740,y=rand()*1090;
      line(x,y,x+rand()*140,y-24*rand(),i%3?"#d5e1cd08":"#0008060a",rand()*12);
    }
    for(const m of [39,51]){
      g.strokeStyle=m===39?yellow:milk;g.lineWidth=m===39?5:1.6;
      g.strokeRect(m,m,768-2*m,1152-2*m);
    }
    for(const d of [-1,1]){
      g.save();g.translate(384+232*d,192);g.scale(d,1);g.rotate(.53);
      line(0,-97,0,86,yellow,3);
      for(let j=0;j<7;j++)for(const s of [-1,1]){
        const y=-78+18*j+3*s;
        oval(13*s,y,7,20,.7*s,yellow);
        line(17*s,y-6,35*s,y-43,yellow,1.6);
      }
      g.restore();
    }
    text(east?"IL PANE":"IL FORNO",384,186,76,milk,"bold",376);
    text(east?"di oggi":"del borgo",384,247,59,yellow,"italic");
    line(98,316,670,316,milk,2);
    text(east?"P R I M A   I N F O R N A T A":"S E C O N D A   I N F O R N A T A",384,369,28,milk);
    const loaves=east?["Rosette","Filoni","Pane di segale","Focaccia","Grissini"]:
      ["Ciabatte","Panini all’olio","Pane integrale","Treccine","Biscotti"];
    for(const [i,name] of loaves.entries()){
      const y=465+i*106;
      g.save();g.translate(103,y);g.rotate(.022*(rand()-.5));
      g.textAlign="left";g.font="italic 55px serif";g.fillStyle=milk;
      g.fillText(name,0,0,392);
      const end=Math.min(392,g.measureText(name).width);
      for(let j=end+15;j<384;j+=13)oval(j,rand()*3-5,1.9,2.6,0,milk);
      g.restore();
      const hour=(east?6:14)+Math.floor((i+1)/2);
      text(hour+(i%2?"·00":"·30"),592,y,55,yellow,"italic bold");
    }
    line(98,950,670,950,yellow,3);
    text(east?"Lievito madre":"Cotto a legna",384,1041,63,milk,"italic bold");
    // A rubbed quatrefoil with two leaf colours. The outer stripe lines up
    // with its neighbour even where the central brushwork changes direction.
    for(let k=0;k<2;k++){
      g.save();g.translate(192+384*k,1344);
      g.fillStyle="#f4dfaf";g.fillRect(-192,-192,384,384);
      for(const s of [-1,1]){
        line(-192,s*163,192,s*163,ink,22);
        line(-192,s*140,192,s*140,"#c48739",7);
        oval(169*s,0,32,14,0,ink);
        for(const a of [-1,1]){
          oval(111*s,75*a,18,59,s*a*.76,"#6e865c");
          oval(94*s,58*a,10,42,s*a*.81,"#a8ab75");
          oval(159*s,102*a,13,13,0,"#c47c3a");
        }
      }
      for(let j=0;j<8;j++){
        g.rotate(tau/8);
        oval(0,-67,j%2?11:27,j%2?34:58,0,ink);
        if(!(j%2))oval(0,-71,13,31,0,k?"#c79644":"#73a392");
      }
      oval(0,0,33,33,0,"#bb7633");oval(0,0,13,13,0,"#ffdc90");
      g.restore();
    }
    g.restore();
  }
  const im=g.getImageData(0,0,w,h),p=im.data;
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    const glaze=y>=1152;
    const edge=glaze?Math.min(x%384,383-x%384,y-1152,1535-y):100;
    const grain=(rand()-.5)*(glaze?39:54)+4*Math.sin(x*.064+y*.093);
    const dry=!glaze&&rand()<.08;
    for(let c=0;c<3;c++)p[k+c]=(p[k+c]+grain)*(dry?.61:1)*(1-.46*Math.exp(-edge*.18));
  }
  g.putImageData(im,0,0);
}

// The long wall opposite the flour delivery is one continuous pier in
// both layouts. Local +u runs from the worktop towards the stair return.
function vellaraFornoWall(room,storey){
  if(room.map!==0||!room.name.includes("Bakers")||![10,11].includes(room.id)||storey.level)return;
  const east=room.id===11,side=storey.sides.find(s=>s.f.id===(east?"+z":"-z"));
  if(!side||side.bays.length||side.f.W<6.6||storey.top-storey.floor<2.65)return;
  const {f}=side,base=storey.floor;
  const wall=room.parts.find(p=>p.role==="wall"&&p.face===f.id&&p.y0<=base&&p.h>base+2.6
    &&p.x0<=f.cx-3.26&&p.x1>=f.cx+3.26);
  if(!wall)return;
  const slate="vellaraLavagna",wood="valeTimber",iron="metal",brass=vellaraAlloy();
  const dark="#583423",oak="#b67442",lip="#d99859",gold="#f8c478";
  const paint=east?"#407a76":"#844336",light=east?"#72948a":"#bb7253";
  const rand=rng32(8700+room.id);
  freightMaterial(slate,1536,1536,vellaraFornoSheet,0,0,.91,{roomLight:true});
  const add=(m,g,x,y,z,c,o)=>fput(m,g,f,x,base+y,z,c,o);
  function bar(x,y,z,w,h,d,c,m=wood){
    fbox(m,f,x,base+y,z,w,h,d,c,{tu:.68,tv:.56});
  }
  function screw(x,y,z,r=.006){
    add(brass,new THREE.SphereGeometry(r,10,6),x,y,z,gold,{sz:.48});
    bar(x,y,z+r*.465,1.38*r,.001,.0004,dark,iron);
  }
  function print(x,y,z,w,h,s,t,a,b,n){
    const g=new THREE.PlaneGeometry(w,h,n,n),{uv,position:p}=g.attributes;
    const shade=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=uv.getY(i),edge=Math.min(u,1-u,v,1-v);
      uv.setXY(i,(s+a*u)/1536,1-(t+b*(1-v))/1536);
      shade[i]=(.83+.20*v)*(1-.36*Math.exp(-edge*24));
      if(n===4)p.setZ(i,.0021*Math.min(1,4*edge)+.0003*rand());
    }
    g.computeVertexNormals();
    add(slate,g,x,y,z,"#fffbed");
  }

  // Follow the rail behind the counter so the panelling remains continuous
  // if the cabinet breaks away. Sink each course into its own mortar bed above the dark plinth.
  function dado(){
    const start=-3.30,w=6.6,head=storey.rail-.053,row=head-.159;
    const bottom=.158,ph=row-bottom,mid=bottom+.5*ph;
    for(let i=0;i<11;i++){
      const span=w/11,x=start+(i+.5)*span;
      const tint=mixHex(paint,light,.09+rand()*.18);
      // Recessed field with an inset bead, shadows below the upper rail.
      const panel=new THREE.PlaneGeometry(span,ph,8,8);
      const {uv}=panel.attributes,k=panel.userData.hearthLight=[];
      for(let j=0;j<uv.count;j++){
        const u=uv.getX(j),v=uv.getY(j);
        k.push((.65+.38*v)*(1-.61*Math.exp(-10*Math.min(u,1-u,v,1-v))));
        uv.setXY(j,u*.89+x,v*.74);
      }
      add("vellaraJoinery",panel,x,mid,.008,tint);
      for(const sign of [-1,1]){
        bar(x,mid+sign*(ph/2-.023),.014,span-.003,.044,.014,tint,"vellaraJoinery");
        bar(x+sign*(span/2-.018),mid,.014,.034,ph-.088,.014,tint,"vellaraJoinery");
        bar(x,mid+sign*(ph/2-.052),.011,span-.082,.008,.006,light);
        bar(x+sign*(span/2-.041),mid,.011,.008,ph-.097,.006,light);
      }
      for(const d of [-1,1])bar(x+d*.15,row+.079,.01,.30,.159,.008,"#86735d");
      for(let j=0;j<4;j++){
        const dx=(j-1.5)*span/4,tile=(east?2:0)+((i+j)&1);
        print(x+dx,row+.079,.0142,span/4-.0025,.153,384*tile+1,1153,382,382,4);
      }
      bar(x,row,.015,span,.011,.016,lip);
    }
  }

  function board(x){
    const y=1.635,w=.794,h=1.19;
    print(x,y,.026,w,h,east?777:9,9,750,1134,24);
    for(const d of [-1,1]){
      bar(x+d*(w/2+.021),y,.024,.046,h+.093,.048,oak);
      bar(x,y+d*(h/2+.021),.024,w,.046,.048,oak);
      bar(x+d*w/2,y,.048,.009,h,.008,lip);
      bar(x,y+d*h/2,.048,w+.01,.009,.008,lip);
      bar(x+d*(w/2+.032),y,.049,.005,h+.091,.003,dark);
      for(const j of [-1,1])screw(x+d*(w/2+.017),y+j*(h/2+.018),.049,.007);
      const px=x+d*.302;
      bar(px,2.308,.006,.029,.131,.012,"#49372a",iron);
      screw(px,2.35,.013,.011);
    }
    // Shallow chalk tray, broken sticks and an oak-backed felt eraser.
    bar(x,1.01,.061,.881,.024,.122,oak);
    bar(x,1.019,.124,.885,.028,.009,lip);
    for(const [a,len,angle,tint] of [[-.28,.088,.08,"#fffae6"],[-.19,.035,-.23,gold],[.08,.061,-.13,"#fbe6cc"]]){
      const chalk=new THREE.CylinderGeometry(.006,.006,len,9).rotateZ(Math.PI/2);
      add("plain",chalk,x+a,1.028,.085,tint,{ry:angle});
    }
    bar(x+.253,1.032,.082,.131,.02,.058,"#554c44","plain");
    bar(x+.253,1.051,.082,.13,.019,.056,lip);
  }

  // Banded storage tins. Roll the lip and lid separately, with a small
  // turned brass finial and a darker line underneath the folded seam.
  function tin(x,foot,r,h,c){
    const profile=[[.92,0],[1,.005],[1,.013],[.95,.016],[.95,h-.025],[1,h-.022],
      [1,h-.014],[.94,h-.01],[.94,h],[.32,h+.004],[.24,h+.008],[.001,h+.008]];
    const g=new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a*r,b)),36);
    const k=g.userData.hearthLight=[];
    for(let i=0;i<g.attributes.position.count;i++){
      const j=i%profile.length,v=g.attributes.position.getZ(i)/r;
      k.push((.83+.26*v)*(j===0||j===3||j===4?.47:j===2||j===6?1.5:1));
    }
    add(brass,g,x,foot,.125,c);
    add(brass,new THREE.SphereGeometry(.016,12,8),x,foot+h+.019,.125,gold);
    for(const y of [.03,h-.041])add(brass,new THREE.TorusGeometry(.952*r,.002,5,36),x,foot+y,.125,gold,{rx:Math.PI/2});
  }

  function pantry(x){
    const y=1.295,w=.784;
    // Tongue and groove. Each vertical board is dark in the recess at
    // both ends, with a brighter heart and a thin shadow down one edge.
    for(let i=0;i<8;i++){
      const u=x+w*((i+.5)/8-.5);
      const g=new THREE.PlaneGeometry(w/8-.001,1.238,4,16),{uv}=g.attributes;
      const light=g.userData.hearthLight=[];
      for(let j=0;j<uv.count;j++){
        const v=uv.getY(j),a=uv.getX(j),dy=(v*1.238-.013)%.42;
        light.push((a===0?.54:.93)*(.32+.43*Math.sin(Math.PI*Math.max(0,dy)/.42)));
        uv.setXY(j,a*.18+u*1.69,v*1.9);
      }
      add(wood,g,u,1.62,.009,mixHex(oak,lip,.4*rand()));
    }
    for(const d of [-1,1]){
      const upright=new THREE.BoxGeometry(.036,1.248,.238,1,7,1);
      const gain=upright.userData.hearthLight=[];
      const {position:p,uv}=upright.attributes;
      for(let j=0;j<p.count;j++){
        const inward=p.getX(j)*d<0;
        gain.push(inward?.66+.21*p.getZ(j)/.119:.96);
        uv.setXY(j,(p.getZ(j)+p.getX(j))/.43,p.getY(j)/.69);
      }
      add(wood,upright,x+d*(w/2-.018),1.621,.119,oak);
      bar(x+d*(w/2-.018),1.621,.24,.027,1.224,.007,lip);
      for(const y of [1.05,2.20])screw(x+d*(w/2-.018),y,.245,.009);
    }
    for(let j=0;j<4;j++){
      const bottom=1.017+j*.4;
      // Three narrow boards with their long grain running across the span.
      for(let n=0;n<3;n++)bar(x,bottom,.04+.08*n,w-.072,.03,.08,oak);
      bar(x,bottom+.001,.242,w-.072,.023,.009,lip);
      bar(x,bottom-.013,.245,w-.072,.006,.004,dark);
      if(j===3)break;
      const foot=bottom+.015;
      if((j===1)===east){
        const mat=vellaraFornoMaterial();
        for(const n of [-1,0,1]){
          if(j===2&&n===1)continue;
          add(mat,vellaraFlourSack(),x+n*.219,foot,.121,n===1?"#e1bd90":"#fff1d6",
            {sx:.92,sy:.96+.07*rand(),sz:.95,ry:.19*(rand()-.5)});
        }
      }else{
        const c=east?"#ac572c":"#51726d";
        tin(x-.222,foot,.091,.265,c);
        tin(x-.021,foot,.082,.226,"#cf773c");
        if(j===0)tin(x+.205,foot,.103,.296,c);
      }
      // Rounded gallery rail between the front stiles.
      const rod=new THREE.CylinderGeometry(.005,.005,w-.048,10);
      add(brass,rod,x,foot+.068,.229,gold,{rz:Math.PI/2});
    }
    for(const [y,widen,h,d,tint] of [[2.252,.028,.029,.246,dark],[2.276,.053,.02,.256,lip],[2.295,.067,.019,.262,oak]]){
      const cap=new THREE.BoxGeometry(w+widen,h,d,6,1,1);
      const {position:p,uv}=cap.attributes;
      for(let j=0;j<p.count;j++)uv.setXY(j,p.getX(j)/.71,(p.getZ(j)+p.getY(j))/.43);
      add(wood,cap,x,y,d/2,tint);
    }
  }

  // A tongue-and-groove tool board behind the existing peg rail. The
  // return to the west carries the rolling pins used on the pastry bench.
  function tools(x){
    const top=2.168,bot=1.435;
    for(let i=-5;i<=5;i++){
      const u=i*.102,g=new THREE.PlaneGeometry(.101,top-bot,6,21);
      const {position:p,uv}=g.attributes,k=g.userData.hearthLight=[];
      for(let j=0;j<p.count;j++){
        const l=p.getX(j),y=p.getY(j)+(top+bot)/2;
        const bevel=Math.abs(l)>.05;
        p.setZ(j,bevel?0:.004);
        uv.setXY(j,(l+u)/.66,y/.79);
        const edge=Math.min(y-bot,top-y),rail=Math.abs(y-1.978);
        const shade=.96-.55*Math.exp(-edge*18)-.39*Math.exp(-rail*17);
        k.push(shade*(bevel?.52:1));
      }
      g.computeVertexNormals();
      add(wood,g,x+u,(bot+top)/2,.004,mixHex("#be874d","#fed499",rand()*.64));
    }
    for(const d of [-1,1]){
      bar(x+d*.582,1.618,.026,.042,1.19,.052,oak);
      bar(x+d*.582,1.618,.052,.009,1.178,.004,lip);
      screw(x+d*.582,2.171,.055,.008);
      screw(x+d*.582,1.065,.055,.008);
    }
    for(let i=-1;i<=1;i++)bar(x+i*.417,2.17,.081,.417,.036,.162,oak);
    bar(x,2.186,.156,1.27,.022,.021,lip);
    bar(x,2.141,.056,1.191,.022,.028,dark);
    bar(x,1.426,.084,1.16,.025,.038,lip);
    bar(x,1.014,.076,1.193,.02,.051,oak);
    vellaraBench.toolLight(f,x,base+2.112,base+1.437,wall);
    if(east)return;
    bar(x,1.978,.026,1.10,.067,.039,dark);
    bar(x,2.01,.045,1.098,.008,.008,lip);
    for(let i=-2;i<=2;i++){
      const u=x+i*.205;
      add(brass,new THREE.CylinderGeometry(.009,.009,.088,12),u,1.98,.086,gold,{rx:Math.PI/2});
      screw(u,1.98,.13,.014);
      if(i===1)continue;
      const length=[.414,.336,.391,0,.363][i+2];
      const r=i===0?.057:.041;
      const pin=new THREE.LatheGeometry([[0,0],[.014,0],[.018,.007],[.012,.016],[.01,.058],[.016,.067],
        [r-.004,.07],[r,.076],[r,length-.075],[r-.006,length-.069],[.015,length-.065],
        [.011,length-.026],[.018,length-.011],[.016,length],[0,length]].map(a=>new THREE.Vector2(...a)),26);
      const {uv,position:p}=pin.attributes;
      // Use the pale beech veneer from the sieve hoops. Follow the grain
      // along the barrel, shading the turned shoulders under the collars.
      const ao=pin.userData.hearthLight=[];
      for(let j=0;j<p.count;j++){
        const v=uv.getX(j),a=p.getY(j),row=j%15;
        uv.setXY(j,(521+484*a/length)/1024,1-(9+77*(.5-.5*Math.cos(2*Math.PI*v)))/512);
        ao.push((.88+.23*Math.cos(2*Math.PI*v))*([2,5,10,12].includes(row)?.63:1));
      }
      add("vellaraSieve",pin,u,1.932-length,.089,i%2?"#ffedc9":"#efbb8e");
      for(const h of [.087,length-.087])add(brass,new THREE.TorusGeometry(r,.0028,6,26),
        u,1.932-length+h,.089,gold,{rx:Math.PI/2});
      add(iron,new THREE.TorusGeometry(.028,.0035,6,22),u,1.957,.089,"#443324");
    }
  }

  FerroOwners.withId(wall.i+1,()=>{
    dado();
    tools(-1.8522);
    board(east?1.135:2.251);
    pantry(east?2.18:1.12);
  });
}
