// Domestic aneroids from the maker of the harbour instrument. The glazed
// dial takes the same Venturi print as the tide stations in the towers.
function vellaraBarometer(room,storey){
  if(room.map!==0||storey.level!==1||room.id!==20&&room.id!==21)return;
  const east=room.id===21,sign=east?-1:1,face=east?"-x":"+x";
  const {floor,top,sides,lamps}=storey,side=sides.find(s=>s.f.id===face);
  const dresser=room.parts.find(p=>p.role==="cabinet"&&p.face===face&&p.y0===floor);
  if(!side||!dresser||!room.parts.some(p=>p.role==="bed"&&p.y0===floor))return;
  const {f}=side,u=east?-.172:-.242,y=floor+(east?1.686:1.731);
  const half=.294,rise=.224;
  if(y-rise<dresser.h+.51||y+rise>top-.23||
    !side.runs(y-rise,y+rise,.32,true).some(([a,b])=>a<u-half&&b>u+half)||
    lamps.some(l=>l.run.f===f&&Math.abs(l.run.u-u)<half+.2&&l.y<y+rise+.33)||
    storey.dressing?.some(p=>p.f===f&&Math.abs(p.u-u)<half+p.w/2+.13))return;
  const wall=vellaraBacking(room,f,u,y,2*half,2*rise);
  if(!wall)return;

  // Local coordinates in millimetres, looking at the wall. The two
  // cabinets carry the thermometer on opposite sides of the dial.
  const {PI,sin,cos,abs,hypot}=Math,dial=-63*sign,stem=181*sign;
  const oak="vellaraOak",paper="vellaraTidePaper",plain="plain";
  const gold="#ffd78a",brass=east?"#efcf90":"#edb969",bronze="#955730",ink="#231d1b";
  function put(m,g,x,h,z,c){
    fput(m,g.scale(.001,.001,.001),f,u+x*.001,y+h*.001,z*.001,c);
  }
  const box=(m,x,h,z,w,b,d,c)=>put(m,new THREE.BoxGeometry(w,b,d),x,h,z,c);
  function pin(m,x,h,z,r,d,c,n=10){
    put(m,new THREE.CylinderGeometry(r,r,d,n).rotateX(PI/2),x,h,z,c);
  }
  function screw(m,x,h,z,c){
    pin(m,x,h,z+1,4.8,3,c);
    put(plain,new THREE.BoxGeometry(7,1.27,1).rotateZ(sin(x+h)),x,h,z+2.65,ink);
  }
  // Extrusions inherit millimetre UVs. Keep one half-metre tooling pass
  // across the flat metal and the folded return.
  function cut(shape,options){
    const g=new THREE.ExtrudeGeometry(shape,options),uv=g.attributes.uv.array;
    for(let i=0;i<uv.length;i++)uv[i]*=.002;
    return g;
  }

  // A round shoulder on the earlier mount, clipped corners on its mate.
  // The narrow routed line and its lip follow the perimeter of each cut.
  function casework(){
    const outline=new THREE.Shape();
    if(east){
      outline.moveTo(-258,-98);
      for(const [x,h] of [[-164,-199],[55,-199],[82,-178],[206,-178],[250,-134],
        [250,134],[206,178],[82,178],[55,199],[-164,199],[-258,98]])outline.lineTo(x,h);
    }else{
      outline.moveTo(-63,-208);
      outline.bezierCurveTo(32,-208,38,-169,117,-169);
      outline.lineTo(205,-169);outline.quadraticCurveTo(251,-169,251,-123);
      outline.lineTo(251,123);outline.quadraticCurveTo(251,169,205,169);
      outline.bezierCurveTo(41,169,38,208,-63,208);
      outline.absarc(-63,0,208,PI/2,PI*1.5);
    }
    outline.closePath();
    const board=new THREE.ExtrudeGeometry(outline,{depth:21,curveSegments:10,
      bevelSize:10,bevelThickness:7,bevelSegments:3});
    if(east)board.rotateZ(PI);
    const {position:p,normal:n,uv}=board.attributes,shade=board.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),d=p.getZ(i);
      const end=abs(n.getX(i))>.7,edge=abs(n.getY(i))>.7;
      uv.setXY(i,.36+.00047*(end?d:a),.14+.00048*(edge?d:b));
      const light=d<1?.49:d<22?.81:d<26?1.32:d<28?.53:1;
      shade.push(light*(1-.45*Math.exp(-abs(hypot(a-dial,b)-182)*.078)));
    }
    put(oak,board,0,0,8,east?"#cf9661":"#f0bc76");
  }

  function bezel(m){
    // A bolted flange, two turned beads and a deep inner shadow. Keep
    // the tool marks circular and wind them through the grooves.
    const profile=[[179,35,.42],[184,39,.92],[184,45,1.32],[181,48,1.12],
      [170,48,.93],[167,46,.31],[165,48,.64],[165,52,1.39],[160,57,.97],
      [160,69,.81],[166,74,1.21],[165,80,1.44],[160,85,1.64],
      [153,85,1.24],[149,81,.79],[150,77,.43],[145,73,1.11],[145,63,.41]];
    const g=new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,z)),64);
    const {uv}=g.attributes,light=g.userData.hearthLight=[],distance=[0];
    for(let k=1;k<profile.length;k++){
      const [r,z]=profile[k],[a,b]=profile[k-1];
      distance.push(distance[k-1]+hypot(r-a,z-b));
    }
    for(let i=0;i<uv.count;i++){
      const k=i%profile.length,t=uv.getX(i);
      uv.setXY(i,t*2,.35+distance[k]*.002);
      light.push(profile[k][2]*(1+.11*cos(10*PI*t)+.08*sin(6*PI*t)));
    }
    put(m,g.rotateX(PI/2),dial,0,0,brass);
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4;
      screw(m,dial+176*cos(a),176*sin(a),48,i%3?gold:bronze);
    }

    const enamel=new THREE.CircleGeometry(147,64),v=enamel.attributes.uv;
    for(let i=0;i<v.count;i++)
      v.setXY(i,(1352+688*v.getX(i))/2048,1-(696-688*v.getY(i))/1024);
    put(paper,enamel,dial,0,66,east?"#fffce8":"#fff6e6");

    // The steel needle reads 766 mm. The adjustable brass marker records
    // the previous reading. Both float clear of the numbers and the rim.
    for(const marker of [false,true]){
      const angle=marker?(east?-.87:.68):-6*PI/56;
      const contour=marker?[[0,122],[7,96],[2,99],[3,0],[-3,0],[-2,99],[-7,96]]:
        [[0,127],[9,101],[3,105],[2,47],[5,0],[2,-21],[8,-28],[0,-36],
          [-8,-28],[-2,-21],[-5,0],[-2,47],[-3,105],[-9,101]];
      const hand=new THREE.Shape(contour.map(([a,b])=>new THREE.Vector2(a,b)));
      const pointer=cut(hand,{depth:2,bevelEnabled:false});
      put(marker?m:plain,pointer.rotateZ(angle),dial,0,marker?76:70,marker?"#b87036":ink);
    }
    pin(m,dial,0,74,8,17,bronze,18);
    pin(m,dial,0,84,11,6,gold,24);
    screw(m,dial,0,87,bronze);
  }

  // A countersunk thermometer plate and a ruby spirit column in a silver
  // channel. Incise the Celsius scale directly on the enamel, including
  // the short degree ticks and the sign of the lowest graduation.
  function thermometer(m){
    const outline=new THREE.Shape();
    outline.absarc(0,113,34,0,PI);outline.absarc(0,-113,34,PI,2*PI);outline.closePath();
    put(m,cut(outline,{depth:6,curveSegments:10,bevelSize:4,
      bevelThickness:3,bevelSegments:2}),stem,0,39,brass);
    box(plain,stem,0,48,60,252,2,"#f4e2bc");
    for(const s of [-1,1])screw(m,stem,136*s,48,gold);
    const points=[],indices=[];
    function stroke(x,b,a,h,width){
      const k=points.length/3,r=width*.5/hypot(a-x,h-b),dx=(b-h)*r,dy=(a-x)*r;
      points.push(x-dx,b-dy,0,a-dx,h-dy,0,x+dx,b+dy,0,a+dx,h+dy,0);
      indices.push(k,k+1,k+2,k+2,k+1,k+3);
    }
    const glyph={
      0:[[2,0],[5,0],[7,2],[7,9],[5,11],[2,11],[0,9],[0,2],[2,0]],
      1:[[0,3],[4,0],[4,11]],
      2:[[0,2],[2,0],[5,0],[7,2],[7,4],[0,11],[7,11]],
      3:[[0,0],[7,0],[3,5],[6,5],[7,7],[7,9],[5,11],[1,11],[0,9]],
      4:[[5,11],[5,0],[0,7],[8,7]],
      C:[[7,2],[5,0],[2,0],[0,2],[0,9],[2,11],[5,11],[7,9]],
      ring:[[2,0],[4,2],[2,4],[0,2],[2,0]]
    };
    function letter(char,x,h){
      const row=glyph[char];
      for(let j=1;j<row.length;j++){
        const [a,b]=row[j-1],[c,d]=row[j];
        stroke(x+a,h-b,x+c,h-d,1.34);
      }
    }
    const level=t=>(t-15)*3.72;
    for(let i=-10;i<=40;i++){
      const h=level(i);
      stroke(11,h,i%5?18:i%10?23:27,h,i%5?.89:1.68);
      if(i%10)continue;
      letter("0",-11,h+5);
      if(i)letter(abs(i)/10,-21,h+5);
      if(i<0)stroke(-28,h,-23,h,1.33);
    }
    letter("ring",-9,121);letter("C",0,121);
    const scale=new THREE.BufferGeometry();
    scale.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    scale.setIndex(indices);scale.computeVertexNormals();
    put(plain,scale,stem,0,49.6,ink);
    const x=stem+4,temp=level(east?19:22);
    put(m,new THREE.CylinderGeometry(4,4,216,10),x,-3,53,"#d6d0bb");
    box(plain,x,0,56.5,4.4,203,1.5,"#f4edd8");
    box(plain,x,(temp-111)/2,57.5,3.6,111+temp,1.5,"#95291d");
    put(plain,new THREE.SphereGeometry(7,12,7).scale(.93,1.46,.89),x,-113,55,"#881e18");
    box(plain,x-1.94,-6,58.3,.88,195,.55,"#ffdfb8");
    for(const h of [-99,99])box(m,x,h,54.5,18,4,12,gold);
  }

  FerroOwners.withId(wall.i+1,()=>{
    vellaraOak();
    const metal=vellaraAlloy();
    freightMaterial(paper,2048,1024,vellaraTidePrint,0,0,.8);
    casework();
    bezel(metal);
    thermometer(metal);
  });
}
