// The two towers share a printed municipal form. Keep the red ink in the
// paper itself so the amended hours crease and take the same light as the type.
function vellaraBellPaper(g){
  const r=rng32(191703),ink="#382b20",red="#902719";
  for(const east of [0,1]){
    g.save();g.translate(512*east,0);
    const wash=g.createRadialGradient(267,278,42,240,352,421);
    wash.addColorStop(0,east?"#f0dcb2":"#f4e3be");
    wash.addColorStop(.83,east?"#dac092":"#e3c89a");wash.addColorStop(1,"#be905b");
    g.fillStyle=wash;g.fillRect(0,0,512,1024);
    function type(s,x,y,size,max=439,face="bold",col=ink,left=false){
      g.font=face+" "+size+"px serif";g.fillStyle=col;
      g.textAlign=left?"left":"center";g.fillText(s,x,y,max);
    }
    function line(x,y,w,h=1.5,col=ink){g.fillStyle=col;g.fillRect(x,y,w,h);}
    for(const [pad,weight] of [[26,3],[32,1]]){
      g.strokeStyle=ink;g.lineWidth=weight;g.strokeRect(pad,pad,512-2*pad,704-2*pad);
    }
    type("MUNICIPIO  DI  VELLARA",256,68,21);
    line(126,82,260);line(180,87,152,1);
    type("ORARIO DELLE CAMPANE",256,137,41);
    type(east?"Torre di Levante   •   1917":"Torre di Ponente   •   1917",256,171,25,415,"italic");
    const xs=[47,261,366,465];
    for(const x of xs)line(x,193,1.5,316);
    line(47,193,419,2.5);
    for(const [label,x] of [["SUONO",154],["ORE",314],["COLPI",415]])type(label,x,225,22,90);
    const times=east?[["Mattutino","5.15",3],["S. Messa","6.30",9],["Mezzodì","12.00",12],["Ave Maria","17.30",3]]:
      [["Angelus","5.30",3],["Prima Messa","6.00",6],["Mezzogiorno","12.00",12],["Vespro","18.00",3]];
    times.push(["Coprifuoco","21.00",24]);
    for(let i=0;i<5;i++){
      const y=240+i*54,[label,time,hits]=times[i];
      line(47,y,419,i?1:2.5);
      type(label,57,y+37,30,195,"normal",ink,true);
      type(time,314,y+37,30,96,"normal");type(hits,415,y+37,30,84,"normal");
    }
    line(47,509,419,2);
    g.save();g.translate(313,487);g.rotate(east?-.085:-.145);
    line(-43,-3,88,3.2,red);line(-38,3,81,1.7,red);g.restore();
    g.save();g.translate(264,east?569:560);g.rotate(east?.029:-.047);
    g.lineWidth=2;g.strokeStyle=red;g.strokeRect(-193,-27,386,47);
    type("COPRIFUOCO  ALLE  ORE  20",0,6,27,364,"bold",red);g.restore();
    type("Il Municipio",361,634,24,160,"italic");
    type("Ord. n. 47   •   6 XI 1917",151,635,18,200,"normal",red);
    // Damp margins, pin stains and a hairline fold in the paper stock.
    line(252,31,2,643,"#61382120");line(254,31,3,643,"#fffadc56");
    for(let i=0;i<7400;i++){
      const x=r()*512,y=r()*704,d=Math.min(x,512-x,y,704-y);
      g.fillStyle=i%3?"#63341d21":"#fffae649";
      g.fillRect(x,y,.65+r()**6*(d<47?13:5),.7+r()**7*(d<47?11:4));
    }
    for(const x of [24,488])for(const y of [25,679]){
      const stain=g.createRadialGradient(x,y,2,x,y,35);
      stain.addColorStop(0,"#562709ae");stain.addColorStop(1,"#70381000");
      g.fillStyle=stain;g.fillRect(x-35,y-35,70,70);
    }
    g.restore();
  }
}

function vellaraBellBoard(f,u,floor,east){
  const r=rng32(east?4177:7071),sign=east?-1:1,pi=Math.PI;
  const oak="valeTimber",metal=vellaraAlloy(),walnut=east?"#995e36":"#815238";
  const gold="#e5b86d",brass="#ad7944",iron="#504639",black="#39291f";
  const put=(m,g,x,h,z,c,o)=>fput(m,g,f,u+x,floor+h,z,c,o);
  const bar=(x,h,z,w,b,d,c,m=oak,o)=>fbox(m,f,u+x,floor+h,z,w,b,d,c,{tu:.71,...o});
  const pin=(x,h,z,r,d,c,n=10)=>put(metal,new THREE.CylinderGeometry(r,r,d,n),x,h,z,c,{rx:pi/2});
  function turn(x,h,z,profile,c,sides,m=metal,o){
    put(m,new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),sides),x,h,z,c,o);
  }
  // Tongue-and-groove boards with dark joints, raised stiles and corbels.
  bar(0,1.76,.016,.936,1.27,.024,black,"wood");
  for(let i=0;i<8;i++){
    const board=new THREE.BoxGeometry(.114,1.246,.012,3,12,1);
    const {position:p,uv}=board.attributes,ao=board.userData.hearthLight=[];
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),h=p.getY(j);
      uv.setXY(j,.5+x*2.5+i*.34,.5+h*.73);
      ao.push((.72+.53*r())*(Math.abs(x)>.055?.57:1)*(.98-.44*(h/.623)**8));
    }
    put(oak,board,(i-3.5)*.116,1.76,.033,i%3?walnut:"#a16b40");
  }
  for(const s of [-1,1]){
    bar(s*.443,1.76,.039,.052,1.25,.058,walnut);
    bar(s*.422,1.76,.067,.01,1.21,.007,"#ac754a");
    for(const h of [1.19,2.33])pin(s*.443,h,.069,.009,.006,brass,8);
    bar(s*.438,1.032,.032,.055,.172,.053,walnut);
    bar(s*.438,1.067,.054,.043,.077,.039,"#97613b",oak,{rx:.32});
    for(const [a,width,depth,c] of [[.617,.95,.063,walnut],[.648,.986,.068,"#b88250"],[.666,1.014,.071,walnut]])
      bar(0,1.76+s*a,.041,width,a===.617?.046:.017,depth,c,"wood");
  }
  bar(-.154*sign,1.76,.045,.012,1.19,.015,"#593820");
  // A brass cleat where the pull is belayed after service.
  const cleat=-.339*sign;
  bar(cleat,1.875,.043,.036,.166,.012,"#563720",metal);
  for(const s of [-1,1]){
    pin(cleat,1.875+s*.069,.051,.007,.006,gold,6);
    pin(cleat,1.875+s*.032,.065,.008,.036,brass,8);
    bar(cleat,1.875+s*.039,.087,.012,.078,.012,brass,metal,{rx:s*.14});
    put(metal,new THREE.SphereGeometry(.009,7,4),cleat,1.875+s*.078,.092,gold);
  }
  // Do not mirror the letters when the rope changes sides.
  freightMaterial("vellaraBellPaper",1024,1024,vellaraBellPaper,0,0,.8);
  const px=.135*sign,py=east?1.946:1.972;
  bar(px,py,.043,.558,.757,.012,black);
  bar(px,py,.05,.55,.75,.005,"#bc915b");
  const sheet=new THREE.PlaneGeometry(.536,.741,14,18);
  const {position:p,uv}=sheet.attributes,shade=sheet.userData.hearthLight=[];
  for(let i=0;i<p.count;i++){
    const a=uv.getX(i),b=uv.getY(i),edge=Math.min(a,1-a,b,1-b);
    const lift=Math.max(0,1-edge*15);
    uv.setXY(i,((east?512:0)+8+496*a)/1024,1-(8+688*(1-b))/1024);
    p.setZ(i,.0012*(1+Math.cos(a*31+b*7))+lift*r()*.007);
    shade.push(1-.12*lift-.08*Math.pow(Math.cos(a*pi*2),16));
  }
  sheet.computeVertexNormals();
  put("vellaraBellPaper",sheet,px,py,.053,"#fff9e9");
  for(const s of [-1,1])for(const t of [-1,1]){
    pin(px+s*.251,py+t*.352,.056,.009,.014,brass);
    pin(px+s*.251,py+t*.352,.064,.005,.003,gold,6);
  }

  // A split iron sheave feeds the line from a wall throat. The wheel, axis,
  // top strap and rope follow the same centre, including the eastern return.
  const x=-.306*sign,h=east?2.48:2.516,z=.118,ax=x+.102*sign;
  const throat=x-.139*sign;
  bar(throat,h+.102,.015,.099,.086,.022,iron,metal);
  pin(throat,h+.102,.028,.031,.012,brass,16);
  pin(throat,h+.102,.036,.021,.008,"#271f1a",16);
  bar(x,h+.124,.024,.074,.139,.04,iron,metal);
  bar(x,h+.172,.086,.042,.028,.14,iron,metal);
  bar(x,h+.08,.151,.04,.187,.015,iron,metal);
  pin(x,h,.091,.03,.14,iron,16);
  pin(x,h,.163,.019,.011,brass,8);
  pin(x,h,.17,.011,.006,black,6);
  turn(x,h,z,[[.081,-.022],[.108,-.022],[.112,-.015],[.112,-.009],[.09,-.009],
    [.09,.009],[.112,.009],[.112,.015],[.107,.022],[.081,.022],[.081,-.022]],iron,24,metal,{rx:pi/2});
  for(let i=0;i<(east?5:6);i++){
    const a=i*2*pi/(east?5:6);
    bar(x-.055*Math.sin(a),h+.055*Math.cos(a),z,.014,.064,.018,iron,metal,{rz:a});
  }
  // Follow the curved line with three separately wound manila strands.
  const knot=east?1.525:1.308;
  const vec=(dx,dy,d)=>new THREE.Vector3(x+sign*dx,h+dy,d);
  const cord=new THREE.CurvePath();
  cord.add(new THREE.CubicBezierCurve3(vec(-.139,.102,.021),vec(-.139,.102,z),
    vec(-.069,.102,z),vec(0,.102,z)));
  cord.add(new THREE.CubicBezierCurve3(vec(0,.102,z),vec(.0563,.102,z),vec(.102,.0563,z),vec(.102,0,z)));
  cord.add(new THREE.LineCurve3(vec(.102,0,z),vec(.102,knot-h,z)));
  const count=148,path=cord.getSpacedPoints(count),frame=cord.computeFrenetFrames(count,false);
  for(let j=0;j<3;j++){
    const points=path.map((v,i)=>{
      const a=2*pi*(i/count*cord.getLength()/.103+j/3);
      return v.clone().addScaledVector(frame.normals[i],.0064*Math.sin(a))
        .addScaledVector(frame.binormals[i],.0064*Math.cos(a));
    });
    const ply=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),count,.0062,5);
    const light=ply.userData.hearthLight=[],tex=ply.attributes.uv;
    for(let i=0;i<tex.count;i++){
      light.push(.84+.37*r());
      tex.setXY(i,tex.getY(i),.08+.84*tex.getX(i));
    }
    put(oak,ply,0,0,0,["#e8c889","#ffe3aa","#d5ad73"][j]);
  }
  const wool=east?"#98382e":"#91232a",cordon="#ba4844";
  for(const side of [-1,1])
    put("plain",new THREE.TorusKnotGeometry(.02,.009,52,5,2,3),ax,knot-.039+side*.033,z,wool,{ry:side*.86});
  turn(ax,knot-.109,z,[[.012,-.028],[.027,-.018],[.03,0],[.026,.011],[.014,.019]],
    cordon,14,"plain");
  const length=east?.173:.246;
  const skirt=new THREE.CylinderGeometry(.023,.039,length,30,5,true);
  const a=skirt.attributes.position,b=skirt.attributes.uv,tone=skirt.userData.hearthLight=[];
  for(let i=0;i<a.count;i++){
    const t=1-b.getY(i),v=i%31%30,pleat=v%2?.86:1;
    a.setXYZ(i,a.getX(i)*pleat+.008*t*t,a.getY(i)-.017*t**5*(.5+.5*Math.sin(v*2.3)),a.getZ(i)*pleat);
    tone.push((v%2?.56:1.26)*(.93+.23*r()));
  }
  skirt.computeVertexNormals();
  put("plain",skirt,ax,knot-.122-length/2,z,wool);

  // Three pegs, one left clear. The little handbell still has its clapper.
  const pegs=[-.055,.135,.325].map(v=>v*sign),peg=east?1.494:1.519;
  for(const x of pegs){
    pin(x,peg,.047,.017,.016,brass);
    pin(x,peg,.085,.005,.068,gold);
    bar(x,peg+.008,.119,.01,.025,.009,brass,metal,{rx:.28});
  }
  const bell=pegs[east?1:0],keys=pegs[east?0:2];
  put(metal,new THREE.TorusGeometry(.018,.003,5,12),bell,peg-.012,.106,gold);
  turn(bell,peg-.028,.106,[[.051,-.165],[.059,-.165],[.062,-.16],[.052,-.149],
    [.043,-.121],[.034,-.078],[.026,-.071],[.014,-.07],[.014,-.065],[.008,-.059],
    [.01,-.021],[.014,-.013],[.008,-.001]],brass,20);
  for(const [ht,rad] of [[.181,.055],[.113,.038],[.109,.038]])
    put(metal,new THREE.TorusGeometry(rad,.0024,4,18),bell,peg-ht,.106,gold,{rx:pi/2});
  put(metal,new THREE.CylinderGeometry(.015,.015,.008,10),bell,peg-.097,.106,brass);
  put(metal,new THREE.CylinderGeometry(.004,.004,.106,7),bell,peg-.146,.106,black);
  put(metal,new THREE.SphereGeometry(.011,10,6),bell,peg-.201,.106,iron);
  put(metal,new THREE.TorusGeometry(.038,.003,5,18),keys,peg-.033,.09,iron);
  for(const s of [-1,0,1]){
    const angle=.3*s,span=.085+.029*r(),z=.09+s*.009;
    const at=(d,depth=z)=>[keys+d*Math.sin(angle),peg-.061-d*Math.cos(angle),depth];
    put(metal,new THREE.TorusGeometry(.011,.003,4,10),...at(.012,.09+s*.0045),s?iron:brass,{rx:-.41*s});
    put(metal,new THREE.CylinderGeometry(.004,.004,span,7),...at(.021+span/2),s?iron:brass,{rz:angle});
    for(const d of [span,.011+span]){
      const [a,b]=at(d);
      bar(a+.006,b+.006*Math.sin(angle),z,.015,.006,.007,brass,metal,{rz:angle});
    }
  }
}
