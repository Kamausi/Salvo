// Faenza studies and the Old Town workrooms target. Two freehand wheel
// patterns on one page. The Blender wheel has V=0 at the lip and 1 at
// the foot. Draw up from the foot using the canvas texture's normal flip.
function vellaraFontePaint(g,w,h){
  const rand=rng32(514722),wrap=vellaraWheel.size,tau=Math.PI*2;
  const ivory="#f4e5c6",blue="#17416b",ink="#142f49",gold="#dc922c";
  for(let tile=0;tile<2;tile++){
    const dark=tile?blue:"#19534f",light=tile?"#80aec1":"#73934e";
    g.save();g.translate(0,tile*h*.5);g.scale(1,h/512);
    const clay=g.createLinearGradient(0,0,0,256);
    for(const [t,col] of [[0,"#a3603a"],[.08,"#e6cfaa"],[.36,ivory],[.67,"#ffefcd"],[1,"#c7b899"]])
      clay.addColorStop(t,col);
    g.fillStyle=clay;g.fillRect(0,0,w,256);
    g.fillStyle=dark;g.fillRect(.806*w,0,w*.194,256);
    vellaraLiner(g,w,256);

    // A dark double border and a line of hand-cut checks. Keep the
    // decoration continuous through the seam at the back of the bowl.
    g.beginPath();g.rect(0,0,wrap,256);g.clip();
    for(const [at,size,color] of [[14,6,dark],[23,2,gold],[27,2,ink],[37,2,dark],
      [155,4,dark],[163,2,gold],[190,3,dark],[197,1.4,ink],[204,6,dark],[235,4,gold],[242,14,dark]]){
      g.fillStyle=color;
      for(let x=0;x<wrap;x++){
        const t=tau*x/wrap,dy=.81*Math.sin(4*t+size)+.38*Math.sin(17*t+at);
        g.fillRect(x,at+dy,1,size+.81*rand());
      }
    }
    for(let x=0;x<48;x++){
      const d=wrap/48;
      g.fillStyle=x%2?dark:gold;
      g.fillRect(d*x,31+x%2*2,d+.21,3.6);
      g.fillStyle=dark;
      g.fillRect(d*x,167+x%2*9,d+.14,9.2);
    }

    // Alternating leafy pear reserves and looser blue cinquefoils.
    const repeat=tile?6:5;
    for(let i=0;i<repeat;i++){
      g.save();
      g.translate(wrap*(i+.5)/repeat,94+rand()*4);
      g.scale(1.08,.93);g.rotate(.09*(rand()-.5));
      g.lineJoin=g.lineCap="round";
      const drop=(height,width,colour,edge)=>{
        g.fillStyle=colour;g.lineWidth=1.7;g.strokeStyle=edge;
        g.beginPath();g.moveTo(0,0);
        g.bezierCurveTo(-width,height*.22,-width*.4,height*.85,0,height);
        g.bezierCurveTo(width*.66,height*.74,width,height*.21,0,0);
        g.fill();g.stroke();
        g.strokeStyle=ivory;g.lineWidth=1.4;g.beginPath();g.moveTo(0,4);
        g.quadraticCurveTo(-width*.28,height*.25,0,height*.8);g.stroke();
      };
      for(const sign of [-1,1]){
        g.save();g.scale(sign,1);
        g.strokeStyle=ink;g.lineWidth=2.3;g.beginPath();g.moveTo(0,-59);
        g.bezierCurveTo(92,-41,15,45,60,55);g.stroke();
        g.translate(26,-44);g.rotate(-.71);
        drop(36,12,light,dark);
        g.restore();
      }
      if(tile){
        for(let j=0;j<5;j++){
          g.rotate(tau/5);drop(33+5*rand(),20,dark,ink);
        }
        g.fillStyle=gold;g.beginPath();g.arc(0,0,7,0,tau);g.fill();
        g.strokeStyle=ink;g.stroke();
      }else{
        g.save();g.translate(-3,-37);drop(66,38,gold,"#9e4521");
        g.translate(2,59);g.rotate(-.97);drop(35,16,dark,ink);g.restore();
      }
      g.restore();
    }
    g.restore();
  }
  // Pinpricks and wheel marks continue into the blue handle.
  const im=g.getImageData(0,0,w,h);
  for(let y=0,i=0;y<h;y++){
    const groove=2*Math.sin(.61*y)+1.23*Math.cos(y*.28);
    for(let x=0;x<w;x++,i+=4){
      const patina=groove+10*(rand()-rand())-(rand()<.0028?34:0);
      for(let c=0;c<3;c++)im.data[i+c]+=patina;
    }
  }
  vellaraGlazeWrap(im);
  g.putImageData(im,0,0);
}

// A turned cup hangs from the INSIDE of its loop. Turning the loop around
// its pin also turns the little brass hook, keeping the two in contact.
function vellaraFonteCup(add,glaze,x,angle,ink){
  const pi=Math.PI,ivory="#fff1d9",metal="ewerBrass";
  const pos=(g,c)=>{
    const {uv}=g.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,.906+.073*uv.getY(i),.08+.19*uv.getX(i));
    add(glaze,g,x,-.156,.119,c,{ry:angle});
  };
  const profile=[[.0001,0,.46],[.028,0,.53],[.034,-.001,.74],[.037,.003,.81],
    [.037,.008,.78],[.043,.021,.91],[.048,.083,1],[.049,.087,1.04],
    [.045,.088,.94],[.043,.084,.86],[.04,.023,.62],[.034,.012,.46],[.0001,.012,.42]];
  const bowl=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),24);
  const shade=bowl.userData.hearthLight=[];
  for(let i=0;i<bowl.attributes.position.count;i++)shade.push(profile[i%profile.length][2]);
  const hang=g=>g.translate(0,-.047,0).rotateZ(pi/2);
  pos(hang(bowl),ivory);
  for(const [y,r,a] of [[.087,.0473,.0026],[.079,.0479,.00105],[.012,.0392,.0016]])
    pos(hang(new THREE.TorusGeometry(r,a,6,24).rotateX(pi/2).translate(0,y,0)),ink);
  const tube=(p,r)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(a=>new THREE.Vector3(...a))),18,r,8);
  pos(hang(tube([[.044,.068,0],[.064,.071,0],[.078,.065,0],
    [.083,.047,0],[.073,.025,0],[.041,.019,0]],.0064)),ivory);
  // The fixing and crook are centred about the pin, 72 mm above the cup.
  const peg=g=>add(metal,g,x,-.084,.119,"#e3bd7c",{ry:angle});
  peg(new THREE.CylinderGeometry(.013,.011,.006,14).translate(0,.043,-.023));
  peg(tube([[0,.042,-.023],[0,.014,-.023],[0,.001,-.017],
    [0,0,0],[0,.001,.015],[0,.012,.02]],.0045));
  peg(new THREE.SphereGeometry(.0061,8,5).translate(0,.012,.02));
}

// A striped drying cloth doubles over the rail. Pin the two top rows to
// the same rod and let the existing wind solver move the unequal hems.
function vellaraFonteTowel(f,u,y,owner,seed){
  freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
  const [cx,cz]=fpoint(f,u,.145);
  const cols=36,rows=33;
  for(const front of [false,true]){
    const drop=front?.325:.238;
    const g=new THREE.PlaneGeometry(.165,drop,cols,rows);
    const {uv,position:p}=g.attributes,dye=g.userData.roomRadiance=[];
    for(let i=0;i<p.count;i++){
      const s=uv.getX(i),t=1-uv.getY(i),a=front?s:1-s;
      const fold=(a*7+.6*t)*Math.PI+.26*Math.sin(t*6+a*9);
      const depth=.011*(front?1:-1)+.009*Math.sin(fold)*t+.0061*Math.sin(t*9+a*4);
      const dx=(a-.5)*(.166-.024*t)+.011*t*Math.cos(.28*seed);
      const hem=.011*Math.sin(5.2*a+.3)*t+.004*t*Math.cos(fold);
      p.setXYZ(i,dx,-drop*t+hem,depth);
      uv.setXY(i,.02+.31*a,.986-.749*t);
      const edge=Math.min(a,1-a);
      const stripe=edge<.038||Math.abs(edge-.119)<.013||Math.abs(t-.912)<.043||Math.abs(t-.819)<.014;
      const occlusion=(front?1:.67)*(.81+.14*Math.cos(fold-.61)*t)*(.72+.27*t);
      const thread=stripe?[.068,.199,.32]:[1.22,1.158,1];
      dye.push(...thread.map(c=>c*occlusion));
    }
    g.rotateY(f.yaw).translate(cx,y-.081,cz);
    g.computeVertexNormals();
    SalvoCloth.pattern(g,{material:MAT.vellaraDuck,partIds:[owner],seed,wind:.19,
      color:"#fff8ed",floor:y-.435});
  }
}

function vellaraWashstand(room,{floor,level,sides}){
  if(room.map!==0||level!==0||room.id!==12&&room.id!==13)return;
  for(const {f,bays,stairEdge} of sides)for(const d of bays){
    if(d.door||d.width<1.34||d.bottom-floor<.975)continue;
    if(stairEdge&&stairEdge.depth<.48&&Math.abs(stairEdge.u-d.u)<stairEdge.half+.89)continue;
    const sill=room.parts.find(p=>p.role==="wall"&&p.face===f.id&&
      p.y0<=floor+.16&&Math.abs(p.h-d.bottom)<.001&&
      p.x0<=d.x0&&p.x1>=d.x1&&p.z0<=d.z0&&p.z1>=d.z1);
    if(!sill)continue;
    FerroOwners.withId(sill.i+1,()=>place(f,d.u,d.bottom-.365,sill.i));
  }

  function place(f,u,y,owner){
    vellaraCounterMaterials();
    const add=(m,g,x,h,z,col,o)=>fput(m,g,f,u+x,y+h,z,col,o);
    const west=room.id===12;
    const jugs=[
      [-.39,.887,.139,-.70,west?2:1],
      [0,1,.137,-.29,0],
      [.39,.847,.127,.34,west?1:2]
    ];
    const board=new THREE.BoxGeometry(1.25,.038,.219,88,4,15);
    const {position:p,normal:n,uv}=board.attributes,lux=board.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),h=p.getY(i),z=p.getZ(i)+.1165;
      const face=Math.abs(n.getY(i))>.5;
      const end=Math.abs(n.getX(i))>.5;
      uv.setXY(i,.203+1.16*(face?z:h),.51+.73*(end?z:x));
      let k=h<0?.63:1;
      if(n.getY(i)>.5)for(const [a,s,b,angle] of jugs){
        // The recentered packed bounds include the handle. The wheel
        // axis is 22 mm left of that pivot, even when the vessel turns.
        const gap=Math.max(0,Math.hypot(x-a+.022*s*Math.cos(angle),z-b-.022*s*Math.sin(angle))-.058*s);
        k*=1-.87*Math.exp(-1830*gap*gap);
      }
      // Rolled front arris and a darker contact against the dado.
      if(z>.225&&Math.abs(h)>.018){p.setZ(i,.1065);k*=1.34;}
      lux.push(k*(1-.55*Math.exp(-z*26)));
    }
    board.computeVertexNormals();
    add("valeTimber",board,0,-.019,.1165,"#cc995f");
    fbox("wood",f,u,y-.027,.226,1.253,.016,.007,"#976033",{tu:1.04});
    fbox("ewerBrass",f,u,y-.016,.226,1.246,.003,.006,"#dfb66b",{tu:.24});
    const fillet=new THREE.Shape();
    fillet.moveTo(.016,0);fillet.lineTo(.193,0);fillet.lineTo(.193,-.026);
    fillet.bezierCurveTo(.119,-.033,.147,-.074,.096,-.099);
    fillet.bezierCurveTo(.067,-.118,.063,-.17,.056,-.218);
    fillet.lineTo(.016,-.218);fillet.closePath();
    const knee=new THREE.ExtrudeGeometry(fillet,{depth:.04,bevelSize:.003,bevelThickness:.003,
      bevelSegments:2,curveSegments:7}).translate(0,0,-.02).rotateY(-Math.PI/2);
    for(const s of [-1,1]){
      add("valeTimber",knee,s*.559,-.041,0,"#bd8654");
      fbox("wood",f,u+s*.559,y-.169,.015,.078,.262,.022,"#8c572f");
      add("ewerBrass",new THREE.CylinderGeometry(.01,.012,.007,12),s*.559,-.28,.028,
        "#d4af74",{rx:Math.PI/2});
      fbox("ewerBrass",f,u+s*.105,y-.06,.145,.007,.044,.008,"#bb9255");
    }
    add("ewerBrass",new THREE.CylinderGeometry(.008,.008,.228,14),0,-.081,.145,"#dcb76d",{rz:Math.PI/2});
    vellaraFonteTowel(f,u,y,owner,room.id);
    for(const [x,size,z,ry,pattern] of jugs)
      vellaraEwer(f,u+x,y,z,{size,ry,pattern});
    // Glazed creamware under the timber should pick up the wall colour.
    // Use the jug atlas and shop capture without the wheel's baked AO.
    const glaze="vellaraDrinkingCup";
    if(!MAT[glaze]){
      const {map,normalMap,roughnessMap}=MAT.vellaraFonte;
      MAT[glaze]=std({map,normalMap,roughnessMap,roughness:.52},{roomLight:true});
      shopFinish(MAT[glaze],.56);
      SHARED_MATS.add(MAT[glaze]);
    }
    if(!BK[glaze])BK[glaze]=new Batch();
    for(const [i,a] of (west?[.8,.4,-.54]:[.71,.38,-.59,-.86]).entries())
      vellaraFonteCup(add,glaze,[-.428,-.226,.219,.426][i],a,i%2?"#283e6d":"#145b64");
  }
}
