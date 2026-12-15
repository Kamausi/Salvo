// The two greengrocers pack orders beside the side door. The paper runs
// off the back of a wooden spindle and down behind a sprung brass bar.
function vellaraPackingWall(room,storey){
  if(room.map!==0||storey.level!==0||room.id!==8&&room.id!==9)return;
  const east=room.id===9,side=storey.sides.find(s=>s.f.id===(east?"+x":"-x"));
  const u=-2.74,half=.805;
  if(!side||side.f.W/2<half-u+.17||storey.top<2.28||
    side.bays.some(b=>Math.abs(u-b.u)<half+b.width/2+.29))return;
  const {f}=side,wall=vellaraBacking(room,f,u,1.61,half*2,1);
  if(!wall)return;
  const {PI,cos,sin,min,max,abs,exp}=Math;
  const oak="vellaraOak",metal="ewerBrass",paper="vellaraWallPaperStock",string="vellaraDuck";
  const nut="#9b6336",honey="#d8a86b",pale="#ffe8a9",gold="#ffd892",aged="#b98456";
  const dark=east?"#773d2c":"#205046",kraft=east?"#ffe1a3":"#e6a357";
  const sign=east?-1:1;
  function put(key,g,x,y,z,c,o){fput(key,g,f,u+x,y,z,c,{...o,lightRoom:room});}
  function board(x,y,z,w,h,d,c,key=oak){
    const g=new THREE.BoxGeometry(w,h,d,max(1,Math.ceil(w/.15)),max(1,Math.ceil(h/.15)),2);
    const {position:p,normal:n,uv}=g.attributes,light=g.userData.hearthLight=[];
    for(let k=0;k<p.count;k++){
      const a=p.getX(k),b=p.getY(k),v=p.getZ(k);
      const along=abs(n.getX(k))>.5?v:a,cross=abs(n.getY(k))>.5?v:b;
      uv.setXY(k,.15+x+(w>h?along:cross)*.43,.72+y+(w>h?cross:along)*.52);
      light.push((.74+.36*(.5+v/d))*(1+.15*n.getY(k)));
    }
    put(key,g,x,y,z,c);
  }
  function spindle(x,y,z,r,len,dir,c=gold,key=metal){
    const g=new THREE.CylinderGeometry(r,r,len,18);
    put(key,g,x,y,z,c,{rx:dir==="z"?PI/2:0,rz:dir==="x"?PI/2:0});
  }
  function wire(points,r,c,key=metal){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const g=new THREE.TubeGeometry(curve,points.length*4,r,6);
    if(key===string){
      const uv=g.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setY(j,.35+.09*uv.getY(j));
    }
    put(key,g,0,0,0,c);
  }
  function screw(x,y,z){
    spindle(x,y,z,.012,.006,"z",aged);
    spindle(x,y,z+.004,.008,.005,"z",gold);
    fbox("metal",f,u+x,y,z+.007,.012,.0025,.001,"#623c26",{rz:.81*sin(x*17+y)});
  }

  function wrapping(x){
    const r=east?.069:.083,y=1.905,z=.126,width=.768,guide=1.563;
    board(x,1.778,.015,.968,.478,.03,honey);
    board(x,2.022,.023,.996,.028,.046,nut);
    board(x,2.028,.047,.978,.006,.006,pale);
    spindle(x,y,z,.018,1.012,"x",aged);
    const arm=new THREE.Shape(),bearing=z-.051;
    arm.moveTo(0,-.109);arm.lineTo(.035,-.109);
    arm.bezierCurveTo(.036,-.062,.046,-.037,bearing,-.037);
    arm.absarc(bearing,0,.037,-PI/2,PI/2,false);
    arm.lineTo(.03,.065);arm.lineTo(0,.065);arm.closePath();
    const ear=new THREE.ExtrudeGeometry(arm,{depth:.022,curveSegments:10,
      bevelSize:.002,bevelThickness:.002,bevelSegments:2}).translate(0,0,-.011).rotateY(-PI/2);
    for(const s of [-1,1]){
      const end=x+s*.448;
      board(end,1.775,.041,.056,.462,.023,dark,"metal");
      put("metal",ear,end,y,.051,dark);
      for(const h of [1.619,1.758,1.987])screw(end,h,.055);
      spindle(end+s*.016,y,z,.036,.009,"x",gold);
      spindle(end+s*.041,y,z,.026,.031,"x",aged);
      spindle(end+s*.055,y,z,.023,.012,"x",gold);
      // Cardboard tube and the visible nested edges of the roll.
      spindle(x+s*.411,y,z,.031,.056,"x",nut,oak);
      const endcap=new THREE.RingGeometry(.03,r,42,13);
      const {position:p,uv}=endcap.attributes,light=endcap.userData.hearthLight=[];
      for(let j=0;j<p.count;j++){
        uv.setXY(j,.922+p.getX(j)*.63,.72+p.getY(j));
        light.push(.83+.19*cos(812*Math.hypot(p.getX(j),p.getY(j))));
      }
      put(paper,endcap,x+s*width/2,y,z,kraft,{ry:s*PI/2});
      spindle(end,guide,.084,.014,.069,"z",aged);
      screw(end,guide,.126);
    }
    // Use the fibrous unprinted margin of the wallpaper stock. Both edges
    // stay well inside the margin even when seen across the counter.
    const reel=new THREE.CylinderGeometry(r,r,width,52,14,true);
    const {uv}=reel.attributes,shade=reel.userData.hearthLight=[];
    for(let i=0;i<uv.count;i++){
      const t=uv.getX(i),v=uv.getY(i);
      uv.setXY(i,.852+.14*t,.083+.812*v);
      shade.push((1+.17*sin(2*PI*t))*(1-.19*exp(-29*min(v,1-v))));
    }
    put(paper,reel,x,y,z,kraft,{rz:-PI/2});
    board(x,guide,.105,.935,.038,.014,dark,"metal");
    board(x,guide-.011,.113,.921,.006,.004,gold,metal);
    spindle(x,guide+.018,.105,.007,.936,"x",pale);
    for(let j=-2;j<=2;j++)screw(x+.205*j,guide+.003,.112);
    // The paper changes direction at the guide. Relieve the lower corners
    // independently and follow a tear with a row of short exposed fibres.
    const random=rng32(east?11239:9902),cols=72;
    const tears=Array.from({length:cols+1},(_,j)=>{
      const a=j/cols-.5;
      return .014*sin(17*a)+.011*(random()-.5)-.021*exp(-abs(a-.281*sign)*97)
        -.037*exp(-abs(a+.333*sign)*66)+a*(east?.044:-.063);
    });
    for(const below of [false,true]){
      const panels=below?24:14,g=new THREE.PlaneGeometry(1,1,cols,panels);
      const {position:p,uv}=g.attributes,light=g.userData.hearthLight=[];
      for(let i=0;i<p.count;i++){
        const j=i%(cols+1),a=j/cols-.5,t=1-uv.getY(i);
        const end=below&&t>.95,tail=below?(end&&t<1?.993:t):0;
        const roll=tail**3*(.72+.42*sin(7*a)+.19*cos(24*a));
        const curl=tail**4*exp(-19*(.5-a*sign));
        const crease=sin(39*a+t*1.6)+.27*sin(103*a-2*t)+.53*cos(13*a-.6*t);
        const fold=.009*crease*tail-.004*exp(-abs(a+.155)*97)*tail;
        const drop=(east?.285:.352)+tears[j];
        const h=below?guide-tail*drop+.017*roll+.036*curl:y+(guide-y)*t;
        const d=below?.087+.009*tail+.063*roll+.053*curl+fold:z-r+(.087-z+r)*t*t*(3-2*t);
        const dx=a*width+.003*sin(tail*2)*sin(5*a);
        p.setXYZ(i,dx,h,d);
        uv.setXY(i,.853+.138*t,.491+dx);
        const stop=exp(-abs(h-guide)*31),ridge=exp(-abs(a+.155)*58);
        const stain=1-.17*ridge-.061*exp(-abs(.41-a)*30)+.045*crease;
        const shadow=below?1-.48*stop:.92-.54*exp(-max(0,y-r-h)*18)-.45*stop;
        light.push(shadow*stain*(t===1&&below?1.37:1));
      }
      g.computeVertexNormals();
      put(paper,g,x,0,0,kraft);
    }
  }

  // Alternating courses of grocer's twine, wound across the wooden core.
  function reel(x,r,h,c){
    const y=1.738,z=.124;
    spindle(x,y+.006,z,r+.011,.012,"y",honey,oak);
    spindle(x,y+h-.006,z,r+.011,.012,"y",honey,oak);
    spindle(x,y+h+.008,z,.016,.016,"y",gold);
    const rows=46,g=new THREE.CylinderGeometry(1,1,1,24,rows,true);
    const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=[];
    for(let j=0;j<p.count;j++){
      const a=uv.getX(j),t=uv.getY(j),n=Math.round(t*rows);
      const weft=.34*sin(7*PI*t+2*PI*a)+.57*cos(12*PI*a-11*t);
      const k=r-.006*cos(2*PI*t)+.0025*(n%2)+.0025*weft;
      p.setXYZ(j,p.getX(j)*k,.012+t*(h-.024)+t*(1-t)*weft*.011,p.getZ(j)*k);
      uv.setXY(j,.12+a*.51,.33+t*.361);
      shade.push((.87+.31*(n%2)+.091*weft)*(1-.57*exp(-23*min(t,1-t))));
    }
    g.computeVertexNormals();
    put(string,g,x,y,z,c);
    // A few diagonal turns still cross over the last layer.
    for(let i=0;i<4;i++){
      const line=[];
      for(let j=0;j<=14;j++){
        const a=PI*(j/14-.5),t=.32+.12*i+.17*sin(2.8*a+i);
        const d=r-.006*cos(2*PI*t)+.002;
        line.push([x+d*sin(a),y+t*h,z+d*cos(a)]);
      }
      wire(line,.0022,c,string);
    }
  }

  function labels(x,type,angle){
    const y=1.561,z=.089;
    spindle(x,y,z*.5,.009,z,"z",aged);
    spindle(x,y,z+.003,.014,.008,"z",gold);
    put(metal,new THREE.TorusGeometry(.024,.003,5,20),x,y-.012,z-.017,gold);
    const width=.177,h=.175,center=y-.115;
    // Hang the tags on the same eye with successive corners offset.
    for(let i=0;i<=4;i++){
      const print=i===4;
      const slip=new THREE.PlaneGeometry(print?.159:width,print?.124:h,10,9);
      const {position:p,uv}=slip.attributes;
      const light=slip.userData.hearthLight=[];
      for(let j=0;j<p.count;j++){
        const b=p.getY(j)-(print?.014:0),t=.5+b/h;
        const a=p.getX(j)*(t>.99?.76:1);
        const angleAtPin=angle+min(0,i-3)*.046;
        p.setXYZ(j,a*cos(angleAtPin)-(b-h*.46)*sin(angleAtPin),
          (b-h*.46)*cos(angleAtPin)+a*sin(angleAtPin)+h*.46,.009*(1-t)**2+.003*sin(7*t+21*a));
        if(print)uv.setXY(j,(256*type+4+248*uv.getX(j))/1024,1-(397-194*uv.getY(j))/512);
        else uv.setXY(j,.901+a*.43,.68+b*.63);
        light.push((print?1.25:.97)-.44*t*t);
      }
      slip.computeVertexNormals();
      if(print)put("vellaraPaper",slip,x,center,.0717,"#fff1db");
      else put(paper,slip,x,center,.06+i*.0035,i===3?"#ffeaca":"#c09868");
    }
    spindle(x,y-.034,.075,.011,.012,"z",gold);
  }

  function parcels(x){
    board(x,1.651,.023,.536,.159,.046,nut);
    board(x,1.717,.108,.568,.042,.216,honey);
    board(x,1.719,.215,.558,.011,.009,nut);
    for(const s of [-1,1]){
      const a=x+.236*s;
      board(a,1.598,.037,.035,.21,.062,dark,"metal");
      wire([[a,1.507,.058],[a,1.618,.095],[a,1.67,.148],[a,1.696,.189]],.009,aged);
      screw(a,1.53,.071);
      spindle(a,1.776,.201,.009,.078,"y");
      spindle(a,1.82,.201,.014,.015,"y",gold);
    }
    spindle(x,1.8,.201,.006,.473,"x",gold);
    reel(x-.114,.066,east?.205:.248,east?"#598584":"#f9d9a7");
    reel(x+.109,.063,east?.246:.208,east?"#f6d3a4":"#b64d2e");
    put(metal,new THREE.TorusGeometry(.012,.003,6,14),x,1.679,.217,gold);
    board(x,1.699,.214,.012,.024,.011,aged,metal);
    wire([[x-.073,1.825,.178],[x-.031,1.811,.204],[x,1.773,.227],
      [x,1.707,.232],[x,1.681,.217],[x+.011,1.584,.165],
      [x-.01,1.445,.168],[x+.018,1.358,.141]],.0032,east?"#598584":"#f9d9a7",string);
    labels(x-.123,east?3:1,-.02);
    labels(x+.12,east?0:2,east?-.11:.12);
  }
  FerroOwners.withId(wall.i+1,()=>{
    vellaraOak();
    vellaraCounterMaterials();
    freightMaterial(paper,2048,1024,vellaraWallPaperStock,.095,0,.97);
    freightMaterial(string,1024,512,vellaraDuck,.31,0,.91);
    oasisWaterSkin("vellaraPaper",1024,512,vellaraStockPrint,.59,.025);
    wrapping(sign*.303);
    parcels(-sign*.51);
  });
}
