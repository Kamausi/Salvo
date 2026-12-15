// Wine Street. Work in metres, with +Z out of the joinery and +Y up.
// These routines also build the geometry for the offline contact bake.
function vellaraWillow(put,x,y,z,{height,radius,base,wide=false,handle=0,seed}){
  const {sin,cos,PI}=Math,tau=2*PI,rand=rng32(seed),phase=rand()*tau;
  const pp=[],tc=[],light=[],index=[];
  const spokes=wide?18:26,layers=Math.round(height/(wide?.018:.0095));
  const cut=height/layers;
  // A thrown oval. Interleave the pairs on alternate laps of the basket.
  // Both the upright and the weft use this profile, including at the seam.
  const skin=(a,t)=>base+(radius-base)*t+.003*sin(t*PI)
    +.0018*cos(a*2-phase)+.0008*sin(5*a+t);
  function strand(length,sides,fn){
    const start=light.length,dye=.83+rand()*.25;
    const row=(rand()*16|0)+.5,offset=rand();
    for(let i=0;i<=length;i++){
      for(let k=0;k<sides;k++){
        const w=tau*(k+.5)/sides;
        const [a,h,r,b,grain]=fn(i/length,cos(w),sin(w));
        pp.push(cos(a)*r,h,sin(a)*r);
        tc.push(offset+i/length*grain,1-(row+.07*sin(w))/16);
        light.push(dye*b*(.94+.06*cos(w)+.046*sin(i*2.12+k)));
        if(i===length)continue;
        const j=start+i*sides+k,l=start+i*sides+(k+1)%sides;
        index.push(j,j+sides,l,l,j+sides,l+sides);
      }
    }
  }
  for(let n=0;n<spokes;n++){
    const az=tau*n/spokes;
    strand(layers*2,4,(t,c,s)=>{
      const a=az+s*(wide?.116:.06)+.017*sin(PI*t*2+az);
      const offset=-.0012*sin(PI*(t*layers+n));
      return [a,.003+t*height,skin(a,t)+offset+.002*c,.76,.123];
    });
  }
  for(let j=0;j<layers;j++){
    strand(spokes*3,6,(t,c,s)=>{
      const a=t*tau,b=(j+.5)/layers;
      const weave=cos(PI*(spokes*t+j)),runout=.0007*sin(a*3+phase+b*9);
      return [a,.003+cut*(j+.5-.50*s)+runout,
        skin(a,b)+.0037*weave+.0026*c,.89+.13*weave,.39];
    });
  }
  // Paired binding rods follow one another over the lip. Stronger
  // bottom wale carries the weight of the glass on the flagstones.
  for(const top of [0,1]){
    for(let j=0;j<2;j++)strand(148,6,(t,c,s)=>{
      const a=t*tau,braid=a*17+PI*j;
      return [a,.006+height*top+.003*sin(braid)-s*.0034,
        skin(a,top)+.003*cos(braid)+c*.0037,1,.36];
    });
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pp,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(tc,2));
  g.setIndex(index);
  g.computeVertexNormals();
  // Join lighting across the two copies of each longitudinal seam.
  const normal=g.attributes.normal;
  let first=spokes*(layers*2+1)*4;
  for(let j=0;j<layers+4;j++){
    const last=first+6*(j<layers?spokes*3:148);
    for(let k=0;k<6;k++){
      const v=new THREE.Vector3().fromBufferAttribute(normal,first+k)
        .add(new THREE.Vector3().fromBufferAttribute(normal,last+k)).normalize();
      normal.setXYZ(first+k,v.x,v.y,v.z);
      normal.setXYZ(last+k,v.x,v.y,v.z);
    }
    first=last+6;
  }
  g.userData.hearthLight=light;
  put("vellaraBoards",g,x,y,z,wide?"#ffe5b5":"#ffe9c6");
  const bottom=new THREE.CylinderGeometry(base,base-.003,.009,32);
  const uv=bottom.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.42+.1*uv.getX(i),.25+.1*uv.getY(i));
  put("vellaraBoards",bottom,x,y+.0045,z,"#d9b68f");
  for(let j=0;j<handle;j++){
    const az=j*PI+.19,path=[];
    for(let k=0;k<=12;k++){
      const b=PI*(k/12-.5),a=az+.355*sin(b);
      const u=radius+.019*cos(b);
      path.push(new THREE.Vector3(u*cos(a),height-.018+.092*cos(b),u*sin(a)));
    }
    const curve=new THREE.CatmullRomCurve3(path);
    for(let k=0;k<2;k++){
      const arc=new THREE.TubeGeometry(curve,42,.0055,6,false);
      const {position:p,uv}=arc.attributes;
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i),twist=u*tau*9+PI*k;
        // Twist once around the path's moving Frenet frame per binding.
        const q=(i/7)|0;
        const a=arc.normals[q].clone().multiplyScalar(.0045*cos(twist))
          .addScaledVector(arc.binormals[q],.0045*sin(twist));
        p.setXYZ(i,p.getX(i)+a.x,p.getY(i)+a.y,p.getZ(i)+a.z);
        uv.setXY(i,u*.138,.398+.012*uv.getY(i));
      }
      arc.computeVertexNormals();
      put("vellaraBoards",arc,x,y,z,j?"#ffdea1":"#f8d695");
    }
  }
}

function vellaraCooper(put,kind,east){
  const {PI,sin,cos,abs,min,max,exp}=Math,tau=2*PI;
  const rand=rng32((east?2171:3469)+kind.charCodeAt(0));
  const wood="vellaraBoards",enamel=vellaraBottleKey(kind,east);
  const ink="vellaraEtichette",linen="vellaraDuck";
  const feet=[],mirror=east?-1:1;
  const foot=(x,z,w,d)=>feet.push({x,z,w,d});

  // Cross-cut lengths of stock against one continuous course of the oak
  // atlas. Keep the end-grain projection square and wear the arrises.
  function oak(x,y,z,w,h,d,tint,{r=.003,lean=0,splay=0,top=false}={}){
    const size=[w,h,d],axis=size.indexOf(max(...size));
    const row=rand()*16|0,start=rand(),phase=rand()*tau;
    const seg=size.map(s=>Math.ceil(s/(top?.013:.053))+2);
    const g=new THREE.BoxGeometry(...size,...seg);
    const {position:p,normal:n,uv}=g.attributes;
    const gain=g.userData.hearthLight=[],v=new THREE.Vector3(),q=v.clone();
    const src=[],dst=[];
    for(let i=0;i<p.count;i++){
      const a=[p.getX(i),p.getY(i),p.getZ(i)];
      const face=n.getX(i)?0:n.getY(i)?1:2;
      const along=face===axis?(face+1)%3:axis,across=3-along-face;
      uv.setXY(i,start+a[along]/2.4,1-(row+.5+min(.43/size[across],1/.15)*a[across])/16);
      for(let j=0;j<3;j++){
        const t=size[j]/2,b=Math.sign(a[j]),delta=t-abs(a[j]);
        src[j]=t>3*r&&delta>1e-6?b*(t-r)*(1-(delta-t*2/seg[j])/(t-t*2/seg[j])):a[j];
        dst[j]=b*min(abs(src[j]),t-r);
      }
      v.fromArray(src).sub(q.fromArray(dst));
      const edge=v.lengthSq()>r*r*1.18;
      const wear=edge?.83+.15*sin(107*src[axis]+phase):1;
      if(v.lengthSq()>1e-12){
        v.normalize();
        n.setXYZ(i,v.x,v.y,v.z);
        q.addScaledVector(v,wear*r);
      }
      p.setXYZ(i,q.x+lean*q.y/h,q.y,q.z+splay*q.y/h);
      const grain=.96+.038*sin((x+q.x)*15+(z+q.z)*18+phase);
      gain.push(grain*(edge?1.09:1));
    }
    put(wood,g,x,y,z,tint);
  }
  function nail(x,y,z,up=false){
    const g=new THREE.CylinderGeometry(.004,.0046,.0023,8);
    put("metal",g,x,y,z,rand()>.35?"#514334":"#825437",up?{}:{rx:PI/2});
  }
  // Lathed lips have a return into the dark bore. Suppress the even
  // specular belt of a perfect lathe with a little blown-glass waviness.
  function glass(x,y,z,profile,tint,large){
    const g=new THREE.LatheGeometry(profile.map(a=>new THREE.Vector2(...a)),large?52:24);
    const {position:p,uv}=g.attributes;
    const gain=g.userData.hearthLight=[],phase=rand()*tau;
    const rows=profile.length;
    for(let i=0;i<p.count;i++){
      const h=p.getY(i),a=uv.getX(i)*tau;
      const scale=1+.0052*cos(3*a+phase+h*9)+.002*sin(7*a+h*20);
      p.setXYZ(i,scale*p.getX(i),h,scale*p.getZ(i));
      const inner=i%rows>=rows-3;
      const heel=max(0,1-h/.082);
      gain.push((inner?.2:1)*(.81+.14*sin(5*a+phase)+.064*sin(a*7-h*23))*(1-.64*heel));
    }
    g.computeVertexNormals();
    const n=g.attributes.normal;
    for(let i=0;i<rows;i++){
      const j=i+n.count-rows;
      const v=new THREE.Vector3().fromBufferAttribute(n,i)
        .add(new THREE.Vector3().fromBufferAttribute(n,j)).normalize();
      n.setXYZ(i,v.x,v.y,v.z);n.setXYZ(j,v.x,v.y,v.z);
    }
    put(enamel,g,x,y,z,tint);
    return g;
  }
  function stopper(x,y,z,r,h,flat=false){
    const g=new THREE.CylinderGeometry(r*.96,r,h,13,3);
    const {uv}=g.attributes,gain=g.userData.hearthLight=[];
    for(let i=0;i<uv.count;i++){
      gain.push(rand()>.9?.62:.83+.25*rand());
      uv.setXY(i,.22+uv.getX(i)*.027,.26+uv.getY(i)*.028);
    }
    put(wood,g,x,y,z,"#f8d596",flat?{rx:PI/2,ry:.8,rz:0}:{});
  }
  function bottle(x,y,z,num){
    const h=.284+rand()*.035;
    const body=glass(x,y,z,[[.001,.01],[.028,0],[.032,.001],[.034,.006],[.0345,.021],
      [.034,.171],[.033,.19],[.03,.202],[.022,.218],[.013,.232],
      [.012,h-.023],[.015,h-.02],[.015,h-.012],[.013,h-.01],[.014,h-.004],
      [.013,h],[.009,h],[.008,h-.004],[.008,h-.026],[.0001,h-.027]],
    ["#3f4d23","#6a411f","#252e17","#364825"][num%4],false);
    if(num%4!==2){
      const seal=new THREE.CylinderGeometry(.0153,.0145,.023,18,3,true);
      put(num%3?"metal":"plain",seal,x,y+h-.011,z,num%3?"#93703f":"#762711");
      stopper(x,y+h-.001,z,.0095,.012);
    }
    if(num%3===0||(num===2&&y>.6)){
      // The label follows the two rings of wavy glass between the heel
      // and shoulder. Match the angular facets even across the lathe seam.
      const sectors=24,cols=16,rows=4,src=body.attributes.position;
      const stride=src.count/(sectors+1),shift=num===2?1:Math.round((.67*rand()-.35)*sectors/tau);
      const slip=new THREE.PlaneGeometry(1,1,cols,rows);
      const {position:p,uv}=slip.attributes;
      const red=num===3||num===0,grain=red?.0017:-.0012;
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i),v=uv.getY(i);
        const j=(i%(cols+1)+sectors-cols/2+shift)%sectors*stride+4;
        const h=.116+.0715*(v-.5)+grain*(u-.5);
        const t=(h-src.getY(j))/(src.getY(j+1)-src.getY(j));
        const a=(1-t)*src.getX(j)+t*src.getX(j+1);
        const b=(1-t)*src.getZ(j)+t*src.getZ(j+1);
        const edge=1+(.00026+.00155*Math.pow(u*(1-v),9))/Math.hypot(a,b);
        p.setXYZ(i,a*edge,h,b*edge);
        uv.setXY(i,.004+.992*u,(red?.504:.004)+.492*v);
      }
      slip.computeVertexNormals();
      put(ink,slip,x,y,z,"#fff6e9");
    }
  }
  function carrier(x,z,sparse){
    const tint=sparse?"#f5d1a5":"#dcbf9a";
    // Two bottom stretchers. Leave an open slot between them.
    for(const s of [-1,1]){
      oak(x,.009,z+s*.066,.414,.018,.13,tint);
      foot(x,z+s*.066,.414,.13);
      oak(x+s*.198,.125,z,.018,.214,.257,tint);
      for(let j=0;j<3;j++){
        oak(x,.049+.074*j,z+s*.127,.418,.055,.012,j===1?"#ffedca":tint,{r:.0017});
        if(s===1)for(const end of [-1,1])nail(x+end*.197,.05+.074*j,z+.133);
      }
    }
    for(let i=0;i<12;i++){
      if((i+(east?1:0))%(sparse?2:5)===0)continue;
      bottle(x+(i%4-1.5)*.084+(rand()-.5)*.006,.018,z+((i/4|0)-1)*.077,i);
    }
  }
  function damigiana(x,y,z,wide,covered){
    vellaraWillow(put,x,y,z,{height:.208,base:.095,radius:.122,wide,handle:2,seed:rand()*1e8});
    glass(x,y+.009,z,[[.001,.02],[.082,0],[.087,.004],[.09,.012],[.092,.034],
      [.098,.079],[.102,.108],[.104,.148],[.103,.174],[.1,.194],[.096,.211],
      [.086,.233],[.067,.258],[.05,.273],[.032,.288],[.026,.3],[.024,.321],
      [.024,.354],[.027,.357],[.028,.364],[.028,.371],[.026,.374],[.019,.374],
      [.018,.373],[.018,.332],[.001,.329]],wide?"#484922":"#3c4115",true);
    if(covered){
      stopper(x,y+.377,z,.0198,.038);
      const band=new THREE.CylinderGeometry(.025,.026,.024,32);
      put("plain",band,x,y+.35,z,"#772f22");
    }
  }

  function rag(x,y,z){
    // A towel tucked between the shoulder of the flask and the willow.
    // Roll the slack over the braid, then let one corner reach the oak.
    const cols=64,rows=54,stride=cols+1,bell=t=>exp(-t*t);
    const face=new THREE.PlaneGeometry(1,1,cols,rows);
    const {position:p,uv}=face.attributes;
    const yarn=face.userData.roomRadiance=new Float32Array(p.count*3);
    for(let j=0;j<=rows;j++){
      const tuck=min(j/6,1),roll=max(0,min((j-6)/12,1)),drop=max(0,(j-18)/(rows-18));
      const distance=.032*tuck+.045*roll+.203*drop;
      for(let i=0;i<=cols;i++){
        const u=i/cols,s=east?1-u:u,k=i+j*stride;
        const edge=min(i,cols-i),end=rows-j;
        const hem=bell((min(edge,end)-1)/.93);
        const a=PI/2+(u-.5)*(east?1.17:1.26)+mirror*(-.17+drop*(.25+.085*s));
        // Two pinches begin at different points along the lip. The first
        // relaxes into a broad fluting, the second trails across the weave.
        const ridge=(east?.62:.72)+.116*drop-.043*sin(PI*roll);
        const peak=bell((s-ridge)/.136)+.44*bell((s-.19)/.072);
        const seam=s-.34-.21*drop;
        const fold=.72*peak-.44*bell((s-ridge+.15)/.065)
          +.61*bell(seam/.082)-.36*bell((seam+.098)/.049)
          +.082*sin(31*s+4*drop)+.046*sin(53*s-9*drop);
        // The 107 mm tuck clears the glass. Both free faces stand outside
        // the willow from the upper binding down to the narrow foot.
        const contact=bell((s-.86)/.107);
        const r=.121-.014*cos(PI*roll)+drop*(.011*fold-.010*drop)
          +.0012*hem*drop+.004*bell((drop-.932)/.048)*bell((s-.77)/.22)
          +.009*contact*drop**12;
        const slack=.00022+.056*(s-.86)**2+.009*bell((s-.426)/.104)+.004*bell((s-.967)/.047);
        const settle=drop+.65*(1-drop)*drop**5*contact;
        const h=.187+.0319*tuck+sin(PI*roll)*(.0028+.017*peak)
          +settle*(slack-.2189)+.0045*sin(PI*drop)*fold;
        p.setXYZ(k,r*cos(a),h,r*sin(a));
        uv.setXY(k,.032+.234*u,.973-2.58*distance);
        // Cross the faded red warp with a heavier woven band above the
        // turned hem. Keep the print in cloth space as the corner drops.
        const warp=.86*bell((edge-7)/1.48)+.72*bell((edge-11)/.86);
        const weft=.88*bell((end-5)/.89)+.64*bell((end-8)/.63);
        const red=1-(1-warp)*(1-weft);
        const light=(.97+.089*fold+.062*hem-.12*bell((end-2)/.75))*(.76+.24*tuck);
        yarn.set([light*(1-.48*red),light*(.92-.82*red),light*(.82-.75*red)],3*k);
      }
    }
    // PlaneGeometry winds towards the basket in these coordinates. Turn
    // the outer face outwards. Both faces meet at the selvedge.
    const back=face.clone(),ix=face.index.array;
    for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];
    face.computeVertexNormals();
    const inside=back.attributes.position,normal=face.attributes.normal;
    for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){
      const k=i+j*stride;
      for(let c=0;c<3;c++)inside.array[3*k+c]-=.00068*normal.array[3*k+c];
    }
    back.computeVertexNormals();
    back.userData={roomRadiance:yarn.slice()};
    put(linen,face,x,y,z,"#fff0d0");
    put(linen,back,x,y,z,"#ead6b4");
  }
  // Cut the two neighbouring features out of the same issue used as
  // wrapping in the market. The physical cut is 181 x 118 mm on both desks.
  function clipping(x,y,z){
    const g=new THREE.PlaneGeometry(.181,.118,18,12);
    const {position:p,uv}=g.attributes;
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      const curl=.008*(u*v)**5+.003*((1-u)*v)**7;
      const tear=.001*rand()*(u===0||u===1);
      p.setXYZ(i,p.getX(i)+tear,p.getY(i),.00032+.00022*sin(u*22+v)+curl);
      uv.setXY(i,((east?517:41)+u*460)/1024,1-(207+(1-v)*390)/1024);
    }
    g.computeVertexNormals();
    put("vellaraGazette",g,x,y,z,"#fff2d5",{rx:-PI/2,ry:east?.23:-.11});
    stopper(x-mirror*.134,y+.011,z+.012,.011,.041,true);
    stopper(x-mirror*.164,y+.011,z-.041,.011,.036,true);
  }
  function bench(){
    const h=.674,oakTint=east?"#f6dcb8":"#ffedd4";
    for(const s of [-1,1]){
      for(const row of [-1,1]){
        oak(s*.468,.319,row*.094,.057,.638,.05,oakTint,{lean:-s*.076,splay:-row*.04});
        foot(s*.506,row*.114,.057,.05);
      }
      oak(s*.43,.597,0,.075,.082,.256,oakTint);
      nail(s*.43,.601,.128);
      oak(s*.493,.147,0,.041,.05,.226,"#dec9ad");
    }
    oak(0,.414,-.091,.932,.071,.032,"#f8e0b3");
    oak(0,.605,.073,.919,.062,.023,"#ebd8ba");
    oak(0,.605,-.073,.919,.062,.023,"#ebd8ba");
    for(const row of [-1,1]){
      oak(0,h-.018,row*.071,1.199,.036,.14,oakTint,{r:.0034,top:true});
      for(const s of [-1,1])nail(s*.43,h,row*.071,true);
    }
    // Set the crate between the legs, below the back rail.
    carrier(.149*mirror,0,false);
    const dx=-.175*mirror;
    damigiana(dx,h,0,east,false);
    rag(dx,h,0);
    clipping(.232*mirror,h,.039);
    for(let i=0;i<(east?1:2);i++)bottle((- .495+.093*i)*mirror,h,i?.03:-.038,i+2);
  }
  function basket(x,z,s){
    vellaraWillow(put,x,0,z,{height:.211*s,radius:.116*s,base:.092*s,wide:!east,
      handle:2,seed:rand()*1e8});
    foot(x,z,.171*s,.171*s);
  }
  function pairs(x,z,n){
    for(let i=0;i<n;i++){
      const dx=x+.085*i,dz=z+.017*sin(2*i);
      bottle(dx,0,dz,i+1);
      foot(dx,dz,.059,.059);
    }
  }
  if(kind==="bench")bench();
  else if(kind==="empties"||kind==="well"){
    carrier(-mirror*.318,0,kind==="well");
    const dx=.112*mirror;
    if(kind==="well"){
      damigiana(dx,0,0,!east,true);
      foot(dx,0,.184,.184);
    }else basket(dx,0,1);
    pairs(.428*mirror-.084,-.041,3);
  }else if(kind==="fruit"||kind==="rush"){
    const narrow=kind==="rush",offset=mirror*(narrow?.115:.202);
    for(const a of vellaraPears((key,g,x,y,z,c,o)=>put(key,g,x-offset,y,z,c,o),east))
      feet.push({...a,x:a.x-offset});
    basket(mirror*(narrow?.318:.269),.003,narrow?.86:1);
    if(!narrow)pairs(.491*mirror,-.041,1);
  }else throw Error("Unknown delivery "+kind);
  return feet;
}
