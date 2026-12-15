// Wine Street. The cooper's sample over the packing table carries the
// same stencil as the street casks. Inside the south and north entrances
// the shop's own bottle art appears as a full-size printer's proof.
// Unlike the dark bottle stock, the two tasting sets sit in front of
// printed paper, only centimetres away. Blend their thin walls over the
// real print. The room probe supplies the specular reflection alone.
function vellaraStemware(stock,east){
  if(globalThis.SALVO_HIDE_DELIVERIES)return stock.glass;
  const key=east?"vellaraGobletEast":"vellaraGobletWest";
  if(!MAT[key]){
    const m=MAT[key]=std({roughness:.088,transparent:true,depthWrite:false,
      envMap:MAT[stock.glass].envMap,envMapIntensity:1.64});
    const inject=m.onBeforeCompile,cache=m.customProgramCacheKey;
    m.customProgramCacheKey=()=>cache.call(m)+"|vellara-stemware";
    m.onBeforeCompile=function(sh,renderer){
      inject.call(this,sh,renderer);
      sh.fragmentShader=sh.fragmentShader.replace("#include <opaque_fragment>",`
        float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
        // A face-on thin section transmits the background. Grazing
        // reflections strengthen and the cast rim takes a little tint.
        diffuseColor.a=.063+.47*pow(grazing,2.5);
        outgoingLight=totalDiffuse*.135+totalSpecular/max(.11,diffuseColor.a);
        #include <opaque_fragment>`);
    };
    SHARED_MATS.add(m);
  }
  if(!BK[key])BK[key]=new Batch();
  return key;
}

function vellaraCantina(room,storey,merchant){
  if(room.map!==0||storey.level||merchant?.trade!=="wine"||![4,5].includes(room.id))return;
  const {PI,sin,cos,sqrt,exp}=Math;
  const east=room.id===5,base=storey.floor,rand=rng32(4929+room.id);
  const brass=merchant.copper,wood="valeTimber",ink=east?"#39514a":"#692923";
  const trim=east?"#a58d62":"#cb8c46",gold="#ffcf79";
  function panel(face,u,half,draw){
    const side=storey.sides.find(s=>s.f.id===face);
    if(!side)return;
    const {f}=side;
    const ends=[fpoint(f,u-half,0),fpoint(f,u+half,0)];
    const wall=room.parts.find(p=>p.role==="wall"&&p.face===face&&p.y0<=base&&p.h>=base+2.35
      &&ends.every(([x,z])=>x>=p.x0-.001&&x<=p.x1+.001&&z>=p.z0-.001&&z<=p.z1+.001));
    if(!wall)return;
    const put=(m,g,x,y,z,c,o)=>fput(m,g,f,u+x,base+y,z,c,o);
    const bar=(x,y,z,w,h,d,c,m=wood)=>fbox(m,f,u+x,base+y,z,w,h,d,c,{tu:.92,tv:.87});
    const spin=(m,x,y,z,p,c,o)=>put(m,
      new THREE.LatheGeometry(p.map(([a,b])=>new THREE.Vector2(a,b)),24),x,y,z,c,o);
    FerroOwners.withId(wall.i+1,()=>draw({f,u,wall,put,bar,spin}));
  }

  panel(east?"+x":"-x",-3.94,.49,({f,u,wall,put,bar,spin})=>{
    const h=1.65,r=.385;
    vellaraOak();
    const front={rx:PI/2};
    // A recessed head with seven separate boards. Trim both ends of every
    // grain run against the same circle and darken the seams and the croze.
    put("plain",new THREE.CylinderGeometry(r+.005,r+.009,.046,80),0,h,.023,"#36231a",front);
    for(let j=0;j<7;j++){
      const g=new THREE.PlaneGeometry(1,1,12,16);
      const {position:p,uv}=g.attributes,light=g.userData.hearthLight=[];
      const phase=rand()*.45,course=(rand()*16)|0;
      for(let i=0;i<p.count;i++){
        const s=uv.getX(i),t=uv.getY(i);
        const x=r*((j+.009+.982*s)*2/7-1),y=(2*t-1)*sqrt(r*r-x*x);
        const d=Math.min(s,1-s)*.11,edge=r-Math.hypot(x,y);
        p.setXYZ(i,x,y,.0478-.0012*exp(-d*550)+.00034*sin(22*x+phase*8));
        uv.setXY(i,phase+y/2.4,1-(course+.09+s*.82)/16);
        light.push((1-.33*exp(-edge*37))*(1-.43*exp(-d*177)));
      }
      g.computeVertexNormals();
      put("vellaraOak",g,0,h,0,mixHex("#edc182","#ffe7bb",rand()));
    }
    // Bright outer hoop, dark iron inner return, hand-set rivets.
    const hoop=new THREE.LatheGeometry([[.404,0],[.404,.063],[.402,.07],[.398,.073],
      [.383,.073],[.374,.066],[.374,.045]].map(([a,b])=>new THREE.Vector2(a,b)),80);
    put("metal",hoop,0,h,0,"#503a2c",front);
    for(const a of [.38,.399])put(brass,new THREE.TorusGeometry(a,.003,6,84),0,h,.072,trim);
    for(let i=0;i<16;i++){
      const t=i*PI/8+.08;
      put(brass,new THREE.SphereGeometry(.007,8,6),.389*cos(t),h+.389*sin(t),.072,gold,{sz:.48});
    }
    put("vellaraTrade",vellaraCaskSeal(.54),0,h+.052,.049,"#4e2616");
    // Bung, tap collar, bored spout and the crosswise walnut handle.
    spin(brass,0,h-.177,.047,[[.051,0],[.051,.006],[.046,.009],[.035,.01],[.034,.017],
      [.024,.023],[.017,.025],[.017,.059],[.014,.07],[0,.074]],trim,front);
    spin(brass,0,h-.177,.107,[[.009,-.072],[.014,-.072],[.014,-.065],[.011,-.063],
      [.011,-.028],[.021,-.018],[.021,.013],[.018,.021],[.011,.022],[.011,.048],[0,.048]],gold);
    put("plain",new THREE.CircleGeometry(.0094,16),0,h-.248,.107,"#251612",front);
    spin(wood,0,h-.123,.107,[[0,-.064],[.011,-.061],[.016,-.05],[.012,-.023],[.012,.023],
      [.016,.05],[.011,.061],[0,.064]],"#93371c",{rz:PI/2});
    // The back plate touches the plaster. The front lip hides the wiring
    // above the light and the throw clears both the hoop and the stair rail.
    bar(0,2.192,.059,.953,.044,.118,ink);
    bar(0,2.207,.084,.968,.014,.168,"#985e32");
    vellaraBench.toolLight(f,u,base+2.16,base+1.175,wall);
  });

  panel(east?"+z":"-z",-2.18,.83,({put,bar,spin})=>{
    const h=1.754,w=1.37;
    bar(0,h,.018,1.492,.807,.036,"#452b21");
    const sheet=new THREE.PlaneGeometry(w,w/2,30,16);
    const {uv,position:p}=sheet.attributes,light=sheet.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const s=uv.getX(i),t=uv.getY(i);
      const edge=Math.min(s,1-s,.5*t,.5-.5*t);
      const pressure=1-exp(-50*edge);
      p.setZ(i,pressure*(.0018+.00093*sin(31*s+6*t)+.00046*cos(63*s)));
      uv.setXY(i,.004+.992*s,(east?.004:.504)+.492*t);
      light.push((.66+.34*pressure)*(.91+.14*t));
    }
    sheet.computeVertexNormals();
    put("vellaraEtichette",sheet,0,h,.0365,"#fffbf0");
    // A painted slip between the deep walnut rails and gilded bead.
    let a=w*.5-.001,b=w*.25-.001;
    for(const [v,d,col,m] of [[.004,.013,gold,brass],[.015,.016,ink,wood],
        [.008,.021,trim,brass],[.027,.027,"#734022",wood],[.008,.021,"#492512",wood]]){
      for(const s of [-1,1]){
        bar(0,h+s*(b+v*.5),.036+d*.5,2*(a+v),v,d,col,m);
        bar(s*(a+v*.5),h,.036+d*.5,v,2*b,d,col,m);
      }
      a+=v;b+=v;
    }
    bar(0,1.242,.074,1.569,.038,.148,"#895228");
    bar(0,1.239,.148,1.561,.009,.003,trim,brass);
    for(const side of [-1,1]){
      const x=side*.578;
      bar(x,1.129,.011,.048,.19,.022,ink);
      put(brass,new THREE.BoxGeometry(.015,.196,.014),x,1.149,.071,trim,{rx:.688});
      for(const y of [1.058,1.193])
        put(brass,new THREE.SphereGeometry(.006,10,6),x,y,.022,gold,{sz:.48});
    }
    const glass=vellaraStemware(merchant,east);
    for(let j=0;j<3;j++){
      const x=(east?1:-1)*([.237,.382,.55][j]+.011*rand());
      const z=.105+.002*rand();
      // The lower bowl is cut into twelve flutes, fading into a smooth
      // return below two narrow gilt rings. Keep the wall thickness at
      // the lip, where the inside slope is visible from the doorway.
      const pattern=[[.002,.001],[.034,0],[.035,.0024],[.032,.0044],[.009,.008],
        [.004,.015],[.0034,.065],[.007,.07],[.006,.075],[.009,.081],[.021,.086],
        [.029,.092],[.034,.098],[.039,.117],[.038,.128],[.037,.138],
        [.032,.161],[.031,.17],[.029,.17],[.030,.161],[.035,.137],
        [.037,.117],[.032,.099],[.019,.09],[0,.085]];
      const bowl=new THREE.LatheGeometry(pattern.map(p=>new THREE.Vector2(...p)),48);
      const {position:p,uv}=bowl.attributes;
      for(let i=0;i<p.count;i++){
        const h=p.getY(i),s=uv.getX(i);
        const cut=1-.046*(1-cos(s*24*PI))*
          Math.max(0,1-Math.abs(h-.103)/.029)*(i%pattern.length<15?1:.22);
        p.setXYZ(i,p.getX(i)*cut,h,p.getZ(i)*cut);
        uv.setY(i,h/.17);
      }
      bowl.computeVertexNormals();
      put(glass,bowl,x,1.261,z,east?"#bcdfd6":"#ebdaa7",{ry:rand()*.53});
      for(const [y,r,d] of [[.169,.0311,.0013],[.16,.0323,.0006],[.071,.0066,.001],
          [.0024,.0347,.0009]])
        put(brass,new THREE.TorusGeometry(r,d,6,32),x,1.261+y,z,gold,{rx:PI/2});
    }
  });
}
