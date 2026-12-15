// Market Street workrooms. A pair of dressmaking plates printed in two
// inks with a coloured study, cutter's construction lines and a slip of
// the real cloth from the opposite window. Coordinates on each leaf are
// 768 by 1088, with twelve units of bleed outside the deckle.
function vellaraCartamodelli(g,w,h){
  const {PI}=Math,r=rng32(413629);
  const blue="#243f53",red="#90372b",straw="#d6a052",cream="#f7ebc9";
  function path(points){
    g.beginPath();g.moveTo(...points[0]);
    for(const p of points.slice(1)){
      if(p.length===2)g.lineTo(...p);
      else if(p.length===4)g.quadraticCurveTo(...p);
      else g.bezierCurveTo(...p);
    }
  }
  function rule(points,c=blue,size=2){
    path(points);g.lineWidth=size;g.strokeStyle=c;g.stroke();
  }
  function shape(points,c,outline=blue,size=2){
    path(points);g.closePath();g.fillStyle=c;g.fill();
    if(outline){g.strokeStyle=outline;g.lineWidth=size;g.stroke();}
  }
  function dot(x,y,a,b,c){
    g.beginPath();g.ellipse(x,y,a,b,0,0,PI*2);g.fillStyle=c;g.fill();
  }
  function text(s,x,y,size,c=blue,font="italic",max=675){
    g.font=font+" "+size+"px serif";g.fillStyle=c;g.textAlign="center";g.fillText(s,x,y,max);
  }
  function box(x,y,w,h,c,size){
    g.strokeStyle=c;g.lineWidth=size;g.strokeRect(x,y,w,h);
  }
  function button(x,y,rim){
    dot(x+2,y+3,rim+1,rim+1,"#371c1b");
    dot(x,y,rim,rim,straw);dot(x-1,y-2,rim*.78,rim*.76,cream);
    for(const d of [-1,1])dot(x+d*rim*.31,y-1,rim*.15,rim*.17,blue);
  }
  function measure(x,y,to,label){
    rule([[x,y],[x,to]],red,1.8);
    for(const s of [-1,1]){
      const a=s<0?to:y;
      rule([[x-8,a],[x+8,a]],red,1.5);
      shape([[x,a],[x-4,a+14*s],[x+4,a+14*s]],red,null);
    }
    if(!label)return;
    g.save();g.translate(x-8,(y+to)/2);g.rotate(-PI/2);
    text(label,0,0,20,red);g.restore();
  }
  // Leave a visible thread of paper between the register lines.
  function border(east){
    const accent=east?red:blue;
    g.fillStyle=east?"#f3dfb9":"#f3e7cb";g.fillRect(0,0,768,1088);
    for(let i=0;i<130;i++)dot(768*r(),1088*r(),2+r()*27,1+r()*8,"#a0632111");
    box(42,42,684,1004,accent,3);box(49,49,670,990,accent,1.4);
    for(const y of [46,1042])for(const x of [46,722]){
      dot(x,y,8,8,accent);dot(x,y,4,4,straw);
    }
    text(east?"Tav. XI":"Tav. IV",111,83,24,accent);
    text("S A R T O R I A    •    V E L L A R A",384,83,20,accent,"bold");
    text(east?"1938":"1936",654,83,26,accent,"bold");
    rule([[55,96],[713,96]],accent,2);
    if(east){
      g.fillStyle=red;g.fillRect(54,102,660,84);
      text("Abito da giorno",384,166,74,cream,"bold italic");
      for(const x of [108,660]){
        shape([[x-13,144],[x,133],[x+13,144],[x,155]],straw,null);
        dot(x,144,4,4,red);
      }
    }else{
      text("IL PANCIOTTO",384,165,75,red,"bold");
      rule([[55,181],[713,181]],red,3);
    }
    rule([[55,191],[713,191]],accent,2);
  }
  function grid(x,y,w,h){
    for(let i=0;i<=w;i+=16)rule([[x+i,y],[x+i,y+h]],"#7b74575c",i%80?.8:1.6);
    for(let i=0;i<=h;i+=16)rule([[x,y+i],[x+w,y+i]],"#7b74575c",i%80?.8:1.6);
    // Centimetre graduation along the cutting edge.
    for(let i=0;i<=w;i+=8)rule([[x+i,y],[x+i,y-(i%40?4:10)]],blue,i%40?1.2:2);
    rule([[x,y],[x+w,y]],blue,1.5);
  }
  function pattern(points,c,label,x,y){
    shape(points,c,blue,4);
    g.setLineDash([6,5]);rule(points,red,1.6);g.setLineDash([]);
    for(const [a,b] of points.filter(p=>p.length===2)){
      dot(a,b,4,4,blue);dot(a,b,2,2,cream);
    }
    text(label,x,y,23,blue);
  }
  function waistcoat(){
    measure(134,227,620,"cm 58");
    text("Fig. 1",623,257,26);text("48",625,304,38,red,"bold");
    g.save();g.translate(372,216);
    shape([[-63,4],[-19,-4,23,-4,63,4],[78,182],[0,234],[-78,182]],"#c1a578");
    shape([[-53,12],[53,12],[43,171],[0,214],[-43,171]],"#ecdeb9",null);
    for(const d of [-1,1]){
      g.save();g.scale(d,1);
      const half=[[54,6],[143,29],[127,92,129,147,183,163],[169,268,184,371],
        [76,419],[-2,378],[-2,211],[37,134,56,60,54,6]];
      shape(half,d<0?"#345568":"#274456","#1f303b",6);
      g.save();path(half);g.clip();
      for(let k=3;k<190;k+=12){
        rule([[k,-4],[k-6,143,k+5,257,k-1,420]],"#f4d8a772",1.8);
        rule([[k+3,-4],[k-3,143,k+8,257,k+2,420]],"#192b3b81",1.1);
      }
      // The curved darts vanish below the two welt pockets.
      shape([[82,129],[96,270],[87,386],[77,284]],"#14263777",null);
      rule([[80,129],[78,238,77,284],[85,390]],"#efd3ab81");
      g.restore();
      shape([[54,5],[102,18],[78,79],[101,81],[0,225],[27,130,52,69,54,5]],"#597786",blue,4);
      rule([[65,14],[51,119,1,214]],cream,2.8);
      rule([[91,26],[68,86],[86,87],[7,211]],"#aec0bf",2);
      for(const y of d<0?[187,297]:[297]){
        shape([[49,y],[156,y-16],[156,y-1],[49,y+16]],"#102534");
        shape([[48,y-3],[157,y-19],[157,y-8],[48,y+8]],"#668392");
        rule([[50,y-4],[155,y-20]],cream,2.5);
      }
      g.setLineDash([5,4]);
      rule([[153,46],[144,93,142,146,174,165],[161,257,174,363],[76,406],[5,370]],straw,1.8);
      g.restore();
    }
    for(let i=0;i<5;i++){
      const h=228+34*i;rule([[-19,h],[7,h]],"#142737",5);button(1,h,7);
    }
    g.restore();
    text("Panno a righe",382,669,27,blue);
    rule([[64,683],[704,683]],red,2);
    grid(80,714,432,272);
    pattern([[108,759],[159,737],[178,764,205,758],[211,959],[105,972],
      [121,854,94,827],[116,814,118,787,108,759]],"#58829345","dietro",159,1018);
    rule([[159,824],[145,909],[153,966],[162,907],[159,824]],red,2);
    measure(183,794,935);
    pattern([[317,750],[363,734],[381,796,408,813,456,811],[438,897,457,952],
      [355,980],[301,954],[301,848],[335,802,317,750]],"#60929b4f","davanti",381,1018);
    rule([[369,823],[352,905],[364,969],[370,903],[369,823]],red);
    rule([[336,894],[424,879],[426,888],[338,903],[336,894]],blue,2.6);
    for(let k=0;k<5;k++)dot(312,858+19*k,3,3,blue);
    measure(480,811,952,"24");
    text("A",91,750,20,red);text("B",228,767,20,red);
    text("C",285,754,20,red);text("D",468,801,20,red);
    rule([[530,699],[530,1028]],blue,1.5);
    text("Campione",622,752,27,red);text("n. 12",620,992,25);
  }
  function dress(){
    g.save();g.translate(259,236);
    // The skirt is cut on the bias, with two inverted box pleats.
    const skirt=[[-85,205],[84,205],[100,349,167,548,191,615],[94,659,-78,659,-185,618],
      [-129,434,-102,361,-85,205]];
    shape(skirt,"#a54635","#592b24",5);
    g.save();path(skirt);g.clip();
    for(let i=-16;i<=16;i++){
      rule([[i*9,206],[i*16-32,648]],"#f5c49472",2);
      rule([[i*9+3,206],[i*16-29,648]],"#582522a3",1.5);
    }
    for(const s of [-1,1]){
      g.save();g.scale(s,1);
      shape([[40,212],[56,649],[95,645]],"#792f26",null);
      shape([[40,212],[96,645],[109,644]],"#d8855a",null);
      rule([[79,230],[99,407,148,637]],"#6e3028",3);
      shape([[55,267],[91,279],[100,335],[64,342]],"#9a3f31","#662925",3);
      shape([[53,267],[95,276],[94,288],[52,278]],cream,"#662925");
      g.restore();
    }
    rule([[-185,603],[-72,643,94,643,190,600]],cream,4);
    g.setLineDash([6,4]);rule([[-183,595],[-70,635,90,635,191,592]],straw);g.restore();
    shape([[-39,0],[39,0],[41,95],[0,111],[-46,96]],"#692d28");
    for(const s of [-1,1]){
      g.save();g.scale(s,1);
      shape([[0,80],[38,0],[100,23],[118,29,126,40,138,80],[158,150],
        [112,172],[95,116],[77,175,87,214],[0,214]],"#b6533b","#632721",4);
      shape([[105,155],[155,137],[162,160],[113,178]],cream,"#683529");
      rule([[109,162],[157,145]],red,2);
      rule([[94,33],[80,64,84,84,95,116]],"#7a2b23",4);
      rule([[56,114],[45,213],[63,209],[56,114]],"#7d3024",3);
      shape([[38,-5],[79,16],[56,51],[64,62],[0,96]],cream,"#622822",3);
      rule([[40,6],[64,21],[45,53],[52,60],[5,90]],straw,2);
      g.restore();
    }
    rule([[0,80],[0,209]],"#612c28",10);rule([[-6,87],[-6,205]],cream,2);
    for(let j=0;j<4;j++)button(0,106+25*j,6);
    shape([[-89,200],[89,200],[91,223],[-92,223]],"#683026","#5b2c24",3);
    box(-20,198,41,27,straw,6);rule([[-5,211],[20,211]],straw,3);
    for(let i=0;i<4;i++)dot(34+12*i,211,2.1,2.1,cream);
    g.restore();
    grid(470,231,224,720);
    pattern([[547,253],[595,271],[571,325,593,344,646,350],[624,413],[508,413],
      [508,305],[548,299,551,267,547,253]],"#ca674035","corpetto",581,444);
    rule([[574,333],[554,413],[571,413],[574,333]],red);
    measure(662,276,423,"38");text("A",522,269,22,red);
    pattern([[495,563],[512,460,602,427,654,551],[611,622],[522,622],[495,563]],
      "#cf663447","manica",579,650);
    rule([[494,562],[652,551]],red,1.7);measure(565,493,607);
    text("B",488,547,22,red);
    pattern([[506,681],[609,672],[627,783,657,900],[601,931,494,920],[506,681]],
      "#ce70422f","telo",581,975);
    measure(538,701,892,"74");
    rule([[569,676],[569,919]],blue,2);
    g.setLineDash([6,5]);rule([[591,677],[610,919]],red);g.setLineDash([]);
    text("C",490,686,22,red);
    text("Fig. 2",273,925,25,red);
    text("Tessuto estivo",337,987,31,blue);
    text("42",646,1018,29,red,"bold");
  }
  for(const east of [false,true]){
    g.save();g.translate(east?w/2:0,0);g.scale(w/1536,h/1088);
    g.lineCap=g.lineJoin="round";
    border(east);
    if(east)dress();else waistcoat();
    // A few old holes, pale abrasion on the folds and brown foxing at the
    // edges. Preserve the ink under the worn fibres of the laid paper.
    for(let i=0;i<400;i++){
      const x=i%3?12+744*(i%2?1-r()**5:r()**5):768*r(),y=1088*r();
      dot(x,y,1+7*r()**4,.6+5*r()**6,"#80411f34");
    }
    for(const x of [37,731])for(const y of [31,1051]){
      dot(x,y,6,6,"#98542666");dot(x+2,y+1,2,3,"#61331e");
    }
    for(const [x,y] of [[384,0],[0,544]]){
      g.save();g.translate(x,y);
      if(y)g.rotate(-PI/2);
      for(const [d,c,size] of [[0,"#7b46251f",13],[-3,"#92512e45",2],[2,"#fffcd9b2",3]]){
        rule([[d,0],[d+2,185],[d,488],[d-1,855],[d,1088]],c,size);
      }
      g.restore();
    }
    g.restore();
  }
  const image=g.getImageData(0,0,w,h),p=image.data;
  for(let y=0,i=0;y<h;y++){
    const rib=y%5===0?3:-1;
    for(let x=0;x<w;x++,i+=4){
      const edge=Math.min(x%(w/2),w/2-x%(w/2),y,h-y);
      const grain=21*(r()-r())+rib+(r()<.008?(r()-.52)*110:0);
      const age=Math.max(0,1-edge/65)**2;
      p[i]+=grain-age*21;p[i+1]+=grain-age*51;p[i+2]+=grain-age*71;
    }
  }
  g.putImageData(image,0,0);
}

// The western leaf fits the strip of plaster left of the old picture.
// Its neighbour hangs between the corresponding mark and the conduit.
function vellaraDrafting(room,storey){
  if(room.map!==0||storey.level!==1||room.id!==16&&room.id!==17)return;
  const east=room.id===17,{floor,top,rail,sides,dressing,lamps}=storey;
  if(!room.parts.some(p=>p.role==="bed"&&p.y0===floor))return;
  const side=sides.find(s=>s.f.id===(east?"-z":"+z"));
  if(!side)return;
  const {f}=side,u=east?-.49:-1.91,y=floor+(east?1.56:1.662);
  const w=east?.527:.49,k=w/744,h=1064*k,rz=east?.016:-.023;
  const wall=vellaraBacking(room,f,u,y,w+.036,h+.035);
  if(!wall||y-h/2<floor+rail+.19||y+h/2>top-.23||
    !side.runs(y-h/2-.02,y+h/2+.02,.24,true).some(([a,b])=>a<u-w/2-.02&&u+w/2+.02<b)||
    lamps.some(l=>l.run.f===f&&Math.abs(l.run.u-u)<w/2+.19)||
    dressing?.some(p=>p.f===f&&Math.abs(p.u-u)<(p.w+w)/2+.13)||
    vellaraWearSites(room,side,storey).some(p=>Math.abs(p.u-u)<(p.w+w)/2+.05))return;
  const {abs,exp,hypot,max,sin,cos,PI}=Math;
  const print="vellaraCartamodelli",put=(m,g,c)=>fput(m,g,f,u,y,0,c,{rz});
  // Use the same coordinates on the printed leaf, the brass tacks and
  // the cloth. Pinch the corners onto the plaster. The lower return lifts
  // enough to cast a soft contact shadow from the actual turned edge.
  const [cx,cy,sw,sh]=east?[136,958,101,114]:[621,867,126,159];
  function depth(x,y){
    const dx=abs(x-384),t=(y-12)/1064;
    const pin=hypot(dx-347,y-31);
    const relief=.0028*exp(-dx*.061)+.0019*exp(-abs(y-544)*.081);
    const curl=.014*t**10*(1+.31*sin(x*.027)+.27*cos(x*.032));
    const wave=.0009*sin(.022*x+.009*y)+.0006*cos(.038*x-.013*y);
    return .0014+(1-exp(-pin*.014))*(.0037+relief+curl+wave);
  }
  function tack(x,y,z,r){
    const a=(x-384)*k,b=(544-y)*k;
    put("metal",new THREE.CylinderGeometry(.00135,.00135,z,7).rotateX(PI/2)
      .translate(a,b,z/2),"#654225");
    put("metal",new THREE.CylinderGeometry(r,r*.85,.0017,12).rotateX(PI/2)
      .translate(a,b,z),"#a8692c");
    put("metal",new THREE.SphereGeometry(r,12,6,0,PI*2,0,PI/2)
      .scale(1,.46,1).rotateX(PI/2).translate(a,b,z+.00083),"#ffda82");
  }
  FerroOwners.withId(wall.i+1,()=>{
    freightMaterial(print,1536,1536,vellaraCartamodelli,0,0,.94,{roomLight:true});
    const damask=vellaraPatterns.material();
    const leaf=new THREE.PlaneGeometry(1,1,30,32);
    const {position:p,uv}=leaf.attributes,shade=leaf.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const a=i%31,b=Math.floor(i/31);
      const x=a===1?37:a===29?731:12+744*a/30;
      const y=b===1?31:12+1064*b/32;
      const tag=hypot(max(0,abs(x-cx)-sw/2),max(0,abs(y-cy-6)-sh/2));
      const pin=hypot(abs(x-384)-347,y-31);
      p.setXYZ(i,(x-384)*k,(544-y)*k,depth(x,y));
      uv.setXY(i,(x+(east?768:0))/1536,1-y/1088);
      shade.push((.995-.53*exp(-tag*.081))*(1-.56*exp(-pin*.09)));
    }
    leaf.computeVertexNormals();put(print,leaf,"#fffaf0");
    for(const x of [37,731])tack(x,31,depth(x,31)+.0005,.0077);

    // Pinking shears left teeth around the cotton sample. A small tack
    // fixes the top while the bias cloth crinkles away from the paper.
    const slip=new THREE.PlaneGeometry(1,1,16,18);
    const cloth=slip.attributes,light=slip.userData.hearthLight=[];
    for(let i=0;i<cloth.position.count;i++){
      const a=i%17,b=Math.floor(i/17);
      const dx=sw*(a/16-.5)*(b%2?.91:1),dy=sh*(b/18-.5)*(a%2?.923:1);
      const x=cx+dx,y=cy+dy,fall=b/18;
      const z=depth(x,y)+.0019+fall**2*(.007+.004*sin(dx*.13+fall)+.002*cos(.14*dy));
      cloth.position.setXYZ(i,(x-384)*k,(544-y)*k,z);
      // Indigo and ochre use the top two repeats of the window bolt atlas.
      cloth.uv.setXY(i,(east?.25:.75)+dx*k*.87,.75-dy*k*.87);
      light.push(.97-.38*exp(-hypot(dx,dy+sh*.39)*.075)+.14*sin(dx*.13+fall));
    }
    slip.computeVertexNormals();put(damask,slip,"#fff6e0");
    const pinY=cy-sh*7/18;
    tack(cx,pinY,depth(cx,pinY)+.00245,.0056);
  });
}
