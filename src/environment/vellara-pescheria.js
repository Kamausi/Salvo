// Old fishmonger's canopy opposite the bakery. The upper sign belongs
// to the blind arcade return, not to the two active shop entrances.
const vellaraPescheria=(()=>{
  const wood="valeTimber",iron="metal",pine="#473626",verdigris="#38655f",brass="#b78950";
  const {PI,abs,sin,cos}=Math;
  const key="vellaraPescheria";
  // Nine drawn capitals and a silver fish in an ochre cartouche. Keep
  // the lettering independent of the browser's installed fonts.
  function paint(g,w,h){
    const random=rng32(530783);
    g.save();
    g.scale(w/2048,h/512);
    const shade=g.createLinearGradient(0,0,0,348);
    for(const [at,c] of [[0,"#122827"],[.14,"#21534e"],[.71,"#154949"],[1,"#112c2b"]])
      shade.addColorStop(at,c);
    g.fillStyle=shade;g.fillRect(0,0,2048,512);
    const gold="#dfb169",ivory="#ffedbd",shadow="#102827";
    function stroke(d,c,line){
      g.strokeStyle=c;g.lineWidth=line;g.stroke(new Path2D(d));
    }
    function fill(d,c){
      g.fillStyle=c;g.fill(new Path2D(d),"evenodd");
    }
    function dot(x,y,r,c){
      g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,PI*2);g.fill();
    }
    g.lineJoin="round";
    for(const [m,b,c] of [[22,7,gold],[34,2,ivory],[40,1.8,gold]]){
      g.strokeStyle=c;g.lineWidth=b;g.strokeRect(m,m,2048-2*m,348-2*m);
    }
    for(const x of [52,1996])for(const y of [52,296]){
      dot(x,y,21,shadow);dot(x,y,16,gold);dot(x,y,10,verdigris);
    }

    // The baseline is pricked off at the start of each letter. Vary
    // the pressure and registration of the shade and the final keyline.
    const caps=[
      [135,'M0 0H72C111 0 133 19 133 55S109 115 69 115H47V177L62 182V192H0V182L11 177V15L0 10Z M47 15V99H65Q95 99 95 56T66 15Z'],
      [118,'M0 0H116V48H104L91 16H46V85H76L84 66H95V122H84L76 102H46V176H94L108 143H119V192H0V182L10 177V15L0 10Z'],
      [124,'M111 0H121V50H107Q94 12 65 13Q34 14 34 38C34 79 125 79 125 139C125 185 91 197 61 195Q37 195 14 185L8 192H0V135H13Q27 181 61 179Q91 177 91 151C91 111 1 109 1 49Q1 -4 61 -4Q83 -4 104 6Z'],
      [127,'M111 0H122V54H110Q95 10 73 12C46 12 41 53 41 100S47 178 76 178Q105 178 114 134H128Q121 196 70 196C23 196 2 155 2 98C2 39 24 -4 70 -4Q92 -4 104 6Z'],
      [148,'M0 0H62V10L47 15V85H101V15L86 10V0H148V10L137 15V177L148 182V192H86V182L101 177V103H47V177L62 182V192H0V182L11 177V15L0 10Z'],
      null,
      [143,'M0 0H76C115 0 132 15 132 48Q132 85 97 94C142 102 115 175 141 179V192Q95 199 95 164L91 127Q89 103 67 103H47V177L60 182V192H0V182L11 177V15L0 10Z M47 15V87H67Q94 87 94 51Q94 15 67 15Z'],
      [69,'M0 0H69V10L53 15V177L69 182V192H0V182L16 177V15L0 10Z'],
      [143,'M0 182L12 176L62 0H87L136 177L147 182V192H79V182L96 177L86 138H39L29 177L46 182V192H0Z M43 121H82L63 45Z']
    ];
    caps[5]=caps[1];
    let x=92;
    for(const [width,d] of caps){
      g.save();g.translate(x,77+3*random());g.rotate(.009*(random()-.5));
      g.scale(1.07,1);
      g.save();g.translate(9,9);fill(d,"#0a2222");stroke(d,"#081d1d",4);
      g.translate(-4,-5);fill(d,"#c07f43");g.restore();
      fill(d,ivory);
      stroke(d,"#ffffd5",1+random());
      for(let i=0;i<5;i++){
        g.save();g.translate(random()*4-2,random()*3-1.5);
        stroke(d,"#fff1d63d",1.3);g.restore();
      }
      g.restore();
      x+=1.07*width+29;
    }

    g.save();g.translate(1751,175);g.scale(.664,.84);
    for(const s of [-1,1]){
      g.save();g.scale(1,s);
      stroke('M-289 0Q-223 104 0 108Q207 102 289 0',gold,6);
      stroke('M-273 35Q-189 116 0 119Q185 117 273 35',ivory,2.4);
      g.restore();
    }
    for(const x of [-310,310]){dot(x,0,12,gold);dot(x,0,6,ivory);}
    fill('M-202 -1Q-108 -120 107 -22Q144 -33 202 -72L173 -4L203 65L108 13Q-58 107 -202 13L-182 8Z',ivory);
    fill('M-181 -11Q-103 -99 106 -17Q-75 -49 -181 -11Z',"#6d9c8a");
    stroke('M-107 -36Q-76 -6 -106 41 M-83 4Q16 -18 122 -3 M-88 0L-31 19L-71 22Z',shadow,6);
    for(let i=-65;i<101;i+=16){
      const end=32-.23*(i+65);
      stroke('M'+i+' 5 q13 '+end+' -1 '+(end+5),"#409285",3.5);
    }
    for(let i=0;i<5;i++)stroke('M120 0L179 '+(-38+18*i),"#b87c48",3);
    dot(-148,-9,13,shadow);dot(-151,-12,4,ivory);
    g.restore();
    // Use the lower strip for the two shaded returns on the sign.
    // Each return carries small waves clipped by the brass end cap.
    for(let i=0;i<24;i++){
      g.save();g.translate(i*90,435);
      stroke('M-5 14Q12 -27 36 3T91 8 M-5 27Q12 -14 36 16T91 21',gold,4.3);
      g.restore();
    }
    // Cracked varnish, salt blooms and chips along the seam of the boards.
    for(let i=0;i<9500;i++){
      g.fillStyle=i%2?"#e4e4ab22":"#07151930";
      g.fillRect(2048*random(),512*random(),1+random()**4*44,.45+random()*1.35);
    }
    for(let i=0;i<185;i++){
      const x=2048*random(),y=i%4?random()*350:330+random()*12;
      for(let j=0;j<22;j++){
        const u=x+random()**3*34,v=y+random()**3*12;
        g.fillStyle=j%4?"#9d6748a6":"#ffe8a884";
        g.fillRect(u,v,.6+random()*5,.6+random()*3);
      }
    }
    for(const y of [109,231]){
      g.fillStyle="#180f0b73";g.fillRect(0,y,2048,2);
      g.fillStyle="#fff5d242";g.fillRect(0,y+2,2048,1);
    }
    g.restore();
  }

  // A bent seam roof sits over three iron knees. The fascia hangs from
  // the ends of the joists, above the shuttered bay. The drainpipe at
  // u=1.5 is climbable. Leave its full height and approaches clear.
  function canopy(face){
    const f={...face,cz:face.cz+.89};
    oasisWaterSkin(key,2048,512,paint,.79,.07);
    const random=rng32(23109);
    const box=(material,x,y,z,w,h,d,c,o)=>fbox(material,f,x,y,z,w,h,d,c,o);
    const put=(material,g,x,y,z,c,o)=>fput(material,g,f,x,y,z,c,o);
    const cyan="#2d605c",edge="#63503a",oxide="#685441";
    for(const u of [-1.56,0,1.56]){
      box(iron,u,2.725,.03,.108,.65,.06,edge);
      for(const y of [2.443,2.992]){
        put(iron,new THREE.CylinderGeometry(.026,.026,.021,6),u,y,.067,brass,{rx:PI/2});
      }
      box(iron,u,3.005,.535,.075,.082,1.021,"#473f33");
      vellaraBend(f,[[u,2.535,.051],[u,2.63,.38],[u,2.81,.66],[u,3.01,.74]],.031,edge,18);
      put(iron,new THREE.TorusGeometry(.102,.013,6,22),u,2.865,.321,oxide,{ry:PI/2});
      for(const z of [.195,.887]){
        box(iron,u,3.152,z,.069,.269,.066,edge);
        box(iron,u,3.289,z,.112,.035,.11,brass);
      }
      box(wood,u,3.282,.542,.108,.089,1.072,pine,{tu:1.49,rx:.045});
    }
    // Narrow boards run in the direction of fall. The lip of each
    // standing seam catches the sun above the darker rear flashing.
    // The highest fold fits below the upper sills at 3.433 m.
    for(let j=-6;j<=6;j++){
      const x=j*.266;
      box(wood,x,3.345,.552,.265,.041,1.081,j%3?"#7b573c":"#66432d",{tu:1.23,rx:.045});
      box(iron,x,3.372,.552,.266,.013,1.081,j%2?"#4a675b":"#477169",{rx:.045});
      box(iron,x-.131,3.388,.552,.012,.031,1.081,oxide,{rx:.045});
    }
    box(iron,0,3.397,.032,3.46,.06,.064,oxide);
    box(wood,0,3.045,1.049,3.414,.656,.093,pine,{tu:1.44});
    for(const s of [-1,1]){
      box(iron,0,3.045+s*.314,1.103,3.434,.028,.041,brass);
      box(wood,0,3.045+s*.342,1.06,3.524,.045,.163,s===1?cyan:pine,{tu:1.02});
      box(iron,0,3.045+s*.369,1.098,3.534,.012,.112,oxide);
      box(iron,s*1.69,3.045,1.099,.029,.608,.042,brass);
      for(const dy of [-.27,.27]){
        put(iron,new THREE.CylinderGeometry(.015,.017,.016,7),s*1.637,3.045+dy,1.105,brass,{rx:PI/2});
      }
    }
    const panel=new THREE.PlaneGeometry(3.352,.602,72,12);
    const {position:p,uv}=panel.attributes;
    const shade=panel.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      uv.setXY(i,(8+2032*uv.getX(i))/2048,1-(336-324*uv.getY(i))/512);
      const y=p.getY(i),x=p.getX(i);
      shade.push((.98+random()*.058)*(1-.31*(Math.max(0,y)/.301)**8-.15*(abs(x)/1.676)**20));
    }
    put(key,panel,0,3.045,1.097,"#fff8ea");
    for(const s of [-1,1]){
      box(wood,s*1.698,3.236,.584,.068,.209,.914,pine,{tu:1.04});
      const panel=new THREE.PlaneGeometry(.895,.172),v=panel.attributes.uv;
      for(let i=0;i<v.count;i++)v.setXY(i,.5+.248*v.getX(i),(13+123*v.getY(i))/512);
      put(key,panel,s*1.734,3.236,.584,"#ddcda4",{ry:s*PI/2});
    }

    // Three spun shades. Paint the inside with a warm gradient from
    // the opal globe, keeping the darker outside in the metal batch.
    for(const x of [-1.11,0,1.11]){
      const y=2.558,z=.872;
      box(iron,x,3.022,z,.051,.6,.046,"#322f26");
      const turn=(mat,steps,rgb)=>{
        const g=new THREE.LatheGeometry(steps.map(([r,h])=>new THREE.Vector2(r,h)),20);
        g.userData.hearthLight=Array.from({length:g.attributes.position.count},(_,i)=>steps[i%steps.length][2]);
        put(mat,g,x,y,z,rgb);
      };
      turn(iron,[[.018,.103,1],[.058,.114,.64],[.058,.191,.91],[.022,.191,.78]],brass);
      turn(iron,[[.205,-.027,.55],[.211,-.009,1.45],[.195,.012,1.14],[.114,.053,1],
        [.066,.112,.94],[.034,.135,1]],verdigris);
      turn("lamp",[[.036,.107,1.44],[.07,.074,1.27],[.109,.035,.97],[.179,.009,.72],
        [.201,-.026,.35]],"#e59841");
      put(iron,new THREE.TorusGeometry(.206,.008,6,24),x,y-.021,z,brass,{rx:PI/2});
      const glass=new THREE.SphereGeometry(.084,14,10);
      const glow=glass.userData.roomRadiance=[];
      for(let i=0;i<glass.attributes.position.count;i++){
        const heat=1-.67*(glass.attributes.position.getY(i)/.084)**2;
        glow.push(5*heat+1,2.3*heat+.6,.82*heat+.24);
      }
      put("lamp",glass,x,y-.035,z,"#ffdc9a",{sy:1.14});
    }
  }

  // The register and drip loop take the lower half of this pier. A pair
  // of wrought brackets straddle the conduit and hold the clay trough.
  function basket(f){
    const u=-2.17,random=rng32(41723);
    const put=(material,g,x,y,z,c,o)=>fput(material,g,f,u+x,y,z,c,o);
    const box=(m,x,y,z,w,h,d,c,o)=>fbox(m,f,u+x,y,z,w,h,d,c,o);
    const patina="#554236",clay="#bb6139";
    for(const side of [-1,1]){
      const x=.522*side;
      box(iron,x,3.017,.021,.081,.551,.044,patina);
      for(const y of [2.793,3.243])
        put(iron,new THREE.CylinderGeometry(.019,.021,.023,8),x,y,.049,brass,{rx:PI/2});
      box(iron,x,3.019,.274,.047,.038,.545,patina);
      vellaraBend(f,[[u+x,2.867,.042],[u+x,2.857,.183],[u+x,2.956,.349],
        [u+x,3,.487]],.016,patina,16);
      put(iron,new THREE.TorusGeometry(.063,.009,5,19),x,2.934,.177,patina,{ry:PI/2});
      box(iron,x,3.138,.526,.043,.244,.038,patina);
      put(iron,new THREE.SphereGeometry(.027,9,7),x,3.252,.526,brass);
    }
    box("valeLime",0,3.145,.291,1.23,.215,.372,clay,{tu:.98});
    box("valeLime",0,3.247,.293,1.286,.056,.411,"#dd875a",{tu:1.2});
    box("plain",0,3.281,.29,1.205,.015,.326,"#412f23");
    box(iron,0,3.14,.525,1.154,.044,.026,patina);
    for(let j=-2;j<=2;j++){
      put(iron,new THREE.TorusGeometry(.047,.009,5,16),j*.198,3.14,.537,brass);
    }

    // Each sprig follows a separate bent twig. Two creased halves
    // meet along a raised midrib, with light ochre tips and cooler backs.
    const V=THREE.Vector3;
    function blade(root,tip,up,width,tint,petal=false){
      const d=tip.clone().sub(root),b=d.clone().cross(up).normalize();
      const a=b.clone().cross(d).normalize(),p=[],rgb=[],idx=[];
      for(const [t,w,lift,light] of [[0,0,0,.42],[.37,1,.24,.82],[.73,.71,.15,1],[1,0,-.26,1.24]]){
        const count=t===0||t===1?0:1;
        for(let j=-count;j<=count;j++){
          const v=root.clone().addScaledVector(d,t).addScaledVector(b,j*w*width)
            .addScaledVector(a,width*(lift+(petal?.41:-.31)*abs(j)));
          p.push(v.x,v.y,v.z);
          rgb.push(light*(j===1?.75:j===0?1.14:1));
        }
      }
      idx.push(0,1,2,0,2,3,1,4,2,2,4,5,2,5,3,3,5,6,4,7,5,5,7,6);
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
      g.setIndex(idx);g.computeVertexNormals();
      // Back faces have their own normals. The same leaf is visible
      // looking down out of the window and up from the street.
      const n=g.attributes.normal.array;
      const normal=Array.from(n);
      for(let i=0;i<n.length;i++)normal.push(-n[i]);
      for(let i=0;i<24;i+=3)idx.push(8+idx[i],8+idx[i+2],8+idx[i+1]);
      g.setAttribute("position",new THREE.Float32BufferAttribute(p.concat(p),3));
      g.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));
      g.setIndex(idx);
      g.userData.hearthLight=rgb.concat(rgb.map(v=>v*.77));
      put("plain",g,0,0,0,tint);
    }
    const leaves=["#42582a","#78923a","#4b773b","#566d26","#758a42"];
    const bracts=["#d42c51","#ee5944","#a9253c","#ff7268","#eb426a"];
    const stamen=new THREE.OctahedronGeometry(.006);
    function bloom(root,angle,size){
      const out=new V(.63*sin(angle),-.37,.74).normalize();
      const axis=new V(0,1,0).cross(out).normalize();
      const c=bracts[Math.floor(random()*5)];
      for(let j=0;j<3;j++){
        const side=axis.clone().applyAxisAngle(out,angle+2*PI*j/3);
        const tip=root.clone().addScaledVector(side,.048*size).addScaledVector(out,.038*size);
        blade(root,tip,out,.024*size,j===1?"#f77574":c,true);
        const p=root.clone().addScaledVector(side,.008).addScaledVector(out,.026*size);
        put("plain",stamen,p.x,p.y,p.z,"#ffdf8a",{sy:1.34});
      }
    }
    for(let i=0;i<19;i++){
      const x=(i-9)*.059,az=2.4*i;
      const long=i%3===1,drop=long?.41+.41*random():.04+.24*random();
      const sweep=x+.18*sin(az),reach=.53+.12*random();
      const path=new THREE.CatmullRomCurve3([new V(x,3.282,.318),
        new V(x+.086*sin(az),3.46+.13*random(),.413),
        new V(sweep,3.316,reach),new V(sweep+.068*cos(az),3.31-drop,reach+.065*sin(az))]);
      put("plain",new THREE.TubeGeometry(path,15,.005,5),0,0,0,"#75612e");
      for(let k=0;k<14;k++){
        const t=(k+.5)/14,a=az+k*2.4,p=path.getPoint(t);
        const tip=p.clone().addScaledVector(new V(sin(a),.66-t-.36*random(),cos(a)),.112);
        const up=new V(.46*cos(a),.45-t,1);
        blade(p,tip,up,.032+.023*random(),leaves[Math.floor(5*random())]);
        if(k>2&&random()<(long?.21:.38))bloom(p,a,.72+.46*random());
      }
      bloom(path.getPoint(1),az,.95);
    }
  }

  return function vellaraPescheria(rooms){
    if(MAPID!==0)return;
    function hang(id,side,left,right,bottom,top,draw){
      const room=rooms.get(id);
      if(!room)return;
      const f=facesOf(room.box).find(v=>v.id===side);
      const wall=room.parts.find(p=>{
        if(p.role!=="wall"||p.face!==side||p.y0>bottom||p.h<top)return false;
        const x=((p.x0+p.x1)*.5-f.cx)*f.tx+((p.z0+p.z1)*.5-f.cz)*f.tz;
        const w=(f.nx?p.z1-p.z0:p.x1-p.x0)*.5;
        return x-w<=left&&x+w>=right;
      });
      if(wall)ferroAssembly(room,()=>FerroOwners.withId(wall.i+1,()=>draw(f)));
    }
    hang(19,"+x",-2.67,.89,2.38,3.43,canopy);
    hang(11,"-z",-3.09,-1.25,2.37,3.85,basket);
  };
})();
