// A narrow café table and two opposed chairs occupy one breakable case.
// Dimensions and the local random stream are independent of the shop stock.
function vellaraSupper(f,u,floor,width,depth,height,seed){
  const rand=rng32(seed),half=width/2,mid=depth/2,span=width-.56,reach=depth-.031;
  const add=(m,g,x,y,z,c,o)=>fput(m,g,f,u+x,floor+y,z,c,o);
  const bar=(x,y,z,w,h,d,c,m="valeTimber",o)=>fbox(m,f,u+x,floor+y,z,w,h,d,c,o);
  const turned=(profile,n=16)=>new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),n);
  const timber=["#a5724a","#846357","#b38455"][Math.floor(rand()*3)];
  const lacquer=["#82a398","#b36047","#ae774b","#648797"][Math.floor(rand()*4)];
  const linen=["#bfa77c","#b19a70","#bea788"][Math.floor(rand()*3)];
  const china="#c0b398",blue="#264773",bronze="#907046";
  const breakfast=rand()<.48,empty=rand()<.5?-1:1;
  const fruit=seed%3===0||seed%19===0;
  const jarZ=fruit?mid:mid-.083,jarX=fruit?0:(rand()-.5)*.089;
  const mugZ=mid+.102,plateX=span/2-.16,mugX=plateX-.18;
  vellaraCrust();
  const glaze=vellaraBottleMaterial();
  if(fruit){
    const [x,z]=fpoint(f,u,mid);
    MarketProduce.counter(x,floor+height+.003,z,seed,breakfast?"citrus":"apple");
  }else vellaraStock(add,jarX,height+.003,jarZ,"jar",breakfast?"#edba73":"#233731",rand);

  // A pegged trestle with a brass foot rail. The ends of the top project
  // over the seats, leaving the bentwood backs outside the aprons.
  const post=turned([[.043,0],[.043,.018],[.038,.026],[.027,.061],
    [.035,.123],[.022,.192],[.027,.24],[.024,height-.13],[.042,height-.076]],10);
  for(const s of [-1,1]){
    const x=s*span*.274;
    bar(x,.036,mid,.102,.066,reach-.038,timber);
    add("valeTimber",post,x,.065,mid,timber);
    bar(x,height-.09,mid,.082,.08,reach-.062,timber);
    for(const d of [-1,1])bar(x,.007,mid+d*(reach/2-.054),.094,.014,.059,"#49382b");
  }
  const rail=new THREE.CylinderGeometry(.014,.014,span*.548,10);
  add("metal",rail,0,.235,mid,bronze,{rz:Math.PI/2});
  bar(0,height-.091,mid,span*.79,.08,.07,"#67432c");
  bar(0,height-.034,mid,span-.014,.049,reach-.014,"#875532");
  bar(0,height-.009,mid,span,.014,reach,timber);

  // Contact darkening follows the actual plates, cups and the linen.
  const top=new THREE.PlaneGeometry(span,reach,56,18).rotateX(-Math.PI/2);
  const P=top.attributes.position,UV=top.attributes.uv;
  const shade=top.userData.hearthLight=new Float32Array(P.count);
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),z=P.getZ(i)+mid,a=Math.abs(x);
    const dish=Math.hypot(a-plateX,z-mid),cup=Math.hypot(a-mugX,z-mugZ);
    const rim=Math.min(span/2-a,reach/2-Math.abs(z-mid));
    const fabric=Math.max(0,a-.139);
    shade[i]=(.51+.53*Math.min(1,z/.14))*(rim<.001?1.26:1)*
      (1-.88*Math.exp(-138*dish*dish))*(1-.93*Math.exp(-590*cup*cup))*
      (1-.57*Math.exp(-2150*fabric*fabric));
    UV.setXY(i,z*1.65,x*.45+.48);
  }
  add("valeTimber",top,0,height,mid,"#dead75");

  // The striped runner rounds the lip before falling into loose flutes.
  // Keep the centre flat under the jar and curve the hem away from the wood.
  const runner=new THREE.PlaneGeometry(.286,1,32,16);
  const cloth=runner.attributes.position;
  const dye=runner.userData.roomRadiance=new Float32Array(cloth.count*3);
  for(let i=0;i<cloth.count;i++){
    const x=cloth.getX(i),row=Math.round((.5-cloth.getY(i))*16);
    const r=Math.max(0,(row-10)/6),angle=Math.min(1,Math.max(0,(row-8)/2))*Math.PI/2;
    const drape=.23+.013*Math.sin(x*22)+.008*Math.cos(x*65);
    const ripple=.005*Math.sin(x*86+r*1.1)+.003*Math.sin(x*47-r);
    const z=mid+(Math.min(row,8)/8-.5)*reach+.003+.005*Math.sin(angle)+r*(.001+ripple*.66);
    const y=.003-.005*(1-Math.cos(angle))-r*drape;
    const d=Math.hypot(x-jarX,z-jarZ);
    const k=(1-(fruit?.98:.88)*Math.exp(-(fruit?105:443)*d*d))*(.93+ripple*r*33)*(row===16?.74:1);
    const red=Math.abs(Math.abs(x)-.116)<.005||row===14;
    cloth.setXYZ(i,x,y,z);
    dye.set([k,k*(red?.12:1),k*(red?.08:1)],i*3);
  }
  runner.computeVertexNormals();
  // Woven linen uses the same cloth field as the luggage labels but excludes their print.
  freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
  const weave=runner.attributes.uv;
  for(let i=0;i<weave.count;i++)
    weave.setXY(i,weave.getX(i)*.85,.225+weave.getY(i)*.75);
  add("vellaraDuck",runner,0,height,0,linen);

  const seatY=height-.301;
  const seat=turned([[0,-.043],[.159,-.043],[.171,-.037],[.172,-.006],
    [.168,0],[.152,0],[.145,-.004],[.001,-.01]],20);
  // Project the seat grain across its diameter instead of pinching every
  // UV column of a lathe into the central dimple.
  const seatPos=seat.attributes.position;
  for(let i=0;i<seatPos.count;i++)
    seat.attributes.uv.setXY(i,.5+seatPos.getX(i),.5+1.5*seatPos.getZ(i));
  const legH=seatY-.04,leg=new THREE.CylinderGeometry(.018,.012,Math.hypot(legH,.045),8);
  const footring=new THREE.TorusGeometry(.15,.012,6,20);
  const bend=(nodes,n,r)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    nodes.map(v=>new THREE.Vector3(...v))),n,r,7,false);
  const back=bend([[.091,-.032,-.128],[.139,.168,-.127],[.16,.263,-.084],
    [.162,.282,0],[.16,.263,.084],[.139,.168,.127],[.091,-.032,.128]],18,.016);
  const bow=bend([[.132,-.015,-.06],[.153,.15,-.074],[.16,.202,0],
    [.153,.15,.074],[.132,-.015,.06]],14,.01);
  const dish=turned([[0,.004],[.047,0],[.054,0],[.061,.005],[.103,.019],
    [.109,.022],[.11,.024],[.107,.026],[.072,.012],[.054,.009],[0,.009]],24);
  const rim=new THREE.TorusGeometry(.103,.0019,5,24);
  const innerRing=new THREE.TorusGeometry(.079,.00083,4,24);
  const glazeTint=dish.userData.hearthLight=new Float32Array(dish.attributes.position.count);
  for(let i=0;i<glazeTint.length;i++){
    const p=dish.attributes.position;
    const r=Math.hypot(p.getX(i),p.getZ(i));
    glazeTint[i]=.52+.38*Math.min(1,r*10);
  }
  const cup=turned([[0,0],[.023,0],[.023,.005],[.03,.012],[.038,.047],
    [.04,.064],[.037,.064],[.031,.026],[.025,.01],[0,.009]],16);
  const handle=new THREE.TorusGeometry(.018,.004,6,14,Math.PI*1.1);
  const foam=new THREE.CylinderGeometry(.034,.034,.002,16);
  const berry=new THREE.SphereGeometry(1,8,6);

  // An uneven, flour-dusted roll cut lengthways. Toasted ridges and
  // pale dough share the bakery's crust and roughness maps.
  const bread=new THREE.SphereGeometry(1,20,10);
  const crust=bread.attributes.position;
  const toast=bread.userData.hearthLight=new Float32Array(crust.count);
  const score=new THREE.BufferAttribute(new Float32Array(crust.count*2),2);
  bread.setAttribute("uv2",score);
  for(let i=0;i<crust.count;i++){
    const x=crust.getX(i),z=crust.getZ(i),y=crust.getY(i);
    const groove=Math.cos(x*8+z*1.5)**8;
    const rise=breakfast?.038-.009*groove:.032;
    const h=breakfast?Math.max(0,y*rise+.007):Math.max(0,Math.min(.027,.017+y*rise));
    crust.setXYZ(i,.067*x,h,.036*z*(1+.046*Math.sin(13*x)));
    toast[i]=h<.003?.51:1;
    score.setXY(i,breakfast?groove*Math.max(0,y):Number(h>.026),.51*Math.max(0,y));
  }
  bread.computeVertexNormals();
  for(const s of [-1,1]){
    const x=s*(half-.191-rand()*.025),ry=(s<0?Math.PI:0)+(rand()-.5)*.14;
    add("valeTimber",seat,x,seatY,mid,lacquer);
    add("valeTimber",back,x,seatY,mid,lacquer,{ry});
    add("valeTimber",bow,x,seatY,mid,lacquer,{ry});
    add("valeTimber",footring,x,.223,mid,lacquer,{rx:Math.PI/2});
    for(let j=0;j<4;j++){
      const a=ry+(j+.5)*Math.PI/2;
      add("valeTimber",leg,x+.141*Math.cos(a),legH/2+.001,mid-.141*Math.sin(a),lacquer,
        {ry:a,rz:Math.atan2(.045,legH)});
    }

    const px=s*plateX,cx=s*mugX;
    add(glaze,dish,px,height,mid,china);
    add(glaze,rim,px,height+.025,mid,blue,{rx:Math.PI/2});
    add(glaze,innerRing,px,height+.0155,mid,blue,{rx:Math.PI/2});
    add(glaze,cup,cx,height,mugZ,s===empty?blue:china);
    add(glaze,handle,cx+s*.032,height+.036,mugZ,s===empty?blue:china,
      {rz:(s<0?.45:-.55)*Math.PI});
    const fill=s===empty?.031:.05;
    add(glaze,foam,cx,height+fill,mugZ,breakfast?"#3e190c":"#76331b");
    const crema=new THREE.TorusGeometry(s===empty?.030:.033,.0017,4,20,4.27);
    add("plain",crema,cx,height+fill+.001,mugZ,"#a57039",{rx:Math.PI/2,ry:s});
    const y=height+.009;
    const morsel=(dx,dz,dy,w,h,d,c,angle)=>add(glaze,berry,px+dx,y+dy,mid+dz,c,
      {sx:w,sy:h,sz:d,ry:angle});
    if(s!==empty){
      add("vellaraCrust",bread,px,y,mid,"#ffefcd");
      if(!breakfast)for(const j of [-1,0,1]){
        const dx=j*.034;
        morsel(dx,.009,.032,.02,.005,.021,"#bc2e14");
        morsel(dx,-.005,.04,.017,.005,.016,"#fae7c0");
        morsel(dx,.004,.046,.014,.003,.007,"#668432",rand()*3);
      }
    }
    // Fruit or olives left on the plate, scattered crumbs and a teaspoon.
    for(let k=0;k<(s===empty?2:4);k++){
      const a=.9+k*.44+rand()*.11;
      morsel(.062*Math.cos(a),.059*Math.sin(a),.012,.01,.009,.012,
        breakfast?"#9e2039":"#515121",rand()*3);
    }
    if(s===empty)for(let k=0;k<8;k++)
      morsel(.074*(rand()-.5),.05*(rand()-.5),.0015,.002+rand()*.003,.002,.003,"#bb792c");
    bar(px,height+.0025,mid+.138,.12,.004,.009,"#b4aa97","metal");
    add("metal",berry,px-s*.065,height+.005,mid+.138,"#dfd8c5",{sx:.023,sy:.005,sz:.013});
  }
}
