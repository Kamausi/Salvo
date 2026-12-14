// The packer left a shirt in the open valise. Local +Z points into the room.
// Use the baggage atlas and the same floor owner as the closed luggage.
function vellaraOpenCase(f,u,floor,seed){
  const leather=vellaraTravelMaterial(),cloth="vellaraDuck",rand=rng32(seed);
  const side=rand()<.5?-1:1,phase=rand()*Math.PI*2;
  const shell=rand()<.5?"#ffe8c5":"#d5b7a8",hide="#532c1c",welt="#9c5d32";
  const brass="#d6ab63",lining=rand()<.5?"#d3c3a5":"#c1ad91";
  const blue=rand()<.5?"#89a5b8":"#7594a7";
  const add=(m,g,x,y,z,c,o)=>fput(m,g,f,u+x,floor+y,z,c,o);
  const bar=(x,y,z,w,h,d,c,m="plain",o)=>fbox(m,f,u+x,floor+y,z,w,h,d,c,o);
  const pin=new THREE.SphereGeometry(1,7,4);
  const stud=(x,y,z,r,c=brass)=>add("metal",pin,x,y,z,c,{sx:r,sy:r,sz:r*.5});
  function piping(points,r,c){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add("plain",new THREE.TubeGeometry(path,points.length*2,r,5),0,0,0,c);
  }
  // Keep the pebbled hide, lining and shirt faces inside their atlas bands.
  // Positions and normals agree across the six seams of each rounded panel.
  const v=new THREE.Vector3(),core=new THREE.Vector3();
  function cushion(w,h,d,r,fabric=false,shirt=0){
    const cols=shirt?18:8,rows=shirt?10:6;
    const g=new THREE.BoxGeometry(2,2,2,cols,4,rows);
    const {position:p,uv,normal}=g.attributes,shade=g.userData.hearthLight=[];
    const max=new THREE.Vector3(w/2-r,h/2-r,d/2-r),min=max.clone().negate();
    const axis=(t,span,n)=>Math.abs(t)>.999?Math.sign(t)*span:t*n/(n-2)*(span-r);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      v.set(axis(x,w/2,cols),axis(y,h/2,4),axis(z,d/2,rows));
      core.copy(v).clamp(min,max);
      v.sub(core);
      if(v.lengthSq()<1e-12)v.fromBufferAttribute(normal,i);
      v.normalize();
      normal.setXYZ(i,v.x,v.y,v.z);
      v.multiplyScalar(r).add(core);
      let exposed=1;
      if(shirt){
        // The cotton wells up beside the placket and puckers under the
        // collar. Keep a flat bed beneath the buttons, clear of the folds.
        const s=shirt*phase,fold=Math.sin(11*x+2*z+s)+.44*Math.sin(22*x-4*z);
        const loose=Math.min(1,Math.abs(x)*2.9);
        v.x+=.007*Math.sin(3*z+s)*loose;
        v.y+=loose*(.006*fold-.003*z+.002*Math.cos(9*z));
        v.z+=.007*Math.cos(6*x+s)+.009*x;
        const neck=Math.hypot(v.x,(v.z+.053)*1.35);
        exposed=(.96+.08*fold)*(1-.48*Math.exp(-350*neck*neck));
        if(shirt===side&&Math.round(x*cols/2)%2)exposed*=1.23;
      }else if(fabric){
        v.y+=.0023*Math.sin(6*x+2*z+phase)+.0017*Math.cos(10*z-3*x);
        v.z+=.002*Math.sin(11*x+phase);
      }
      p.setXYZ(i,v.x,v.y,v.z);
      uv.setXY(i,.013+.974*uv.getX(i),fabric?.23+.74*uv.getY(i):.514+.473*uv.getY(i));
      shade.push((.71+.36*Math.min(1,y+1))*exposed);
    }
    if(fabric)g.computeVertexNormals();
    return g;
  }
  // Splayed lid, rolled lip and a gathered silk pocket. A pair of hotel
  // tickets are tucked behind the elastic, their lower edges out of view.
  const back=y=>.073-.092*(y-.145),rx=-Math.atan(.092);
  add(leather,cushion(.692,.148,.298,.017),0,.074,.190,shell);
  add(leather,cushion(.691,.304,.043,.019),0,.298,back(.298)-.022,shell,{rx});
  add(cloth,cushion(.641,.261,.019,.009,true),0,.296,back(.296)+.007,lining,{rx});
  function ticket(index,x,y,z,rz,w){
    const g=new THREE.PlaneGeometry(w,w*.34),a=g.attributes.uv;
    for(let i=0;i<a.count;i++)a.setXY(i,.011+.5*index+.477*a.getX(i),.017+.162*a.getY(i));
    add(cloth,g,x,y,z,"#fff5cf",{rx,rz});
  }
  ticket(seed&1,side*.155,.343,back(.343)+.020,side*.13,.168);
  ticket(1-(seed&1),-side*.134,.346,back(.346)+.020,-side*.065,.135);
  const pocket=new THREE.PlaneGeometry(1,1,48,6);
  const {position:p,uv}=pocket.attributes,light=pocket.userData.hearthLight=[];
  const lip=[];
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)*2,t=p.getY(i)+.5,fold=Math.sin(a*33+phase)+.46*Math.sin(58*a);
    const x=.307*a,y=.182+t*(.148-.015*(1-a*a)+.002*fold);
    const z=back(y)+.016+(1-a**8)*t*(.017+.005*fold);
    p.setXYZ(i,x,y,z);
    uv.setXY(i,.5+.48*a,.23+.73*t);
    light.push((.66+.39*t)*(1+.16*fold));
    if(i<=48)lip.push([x,y,z]);
  }
  pocket.computeVertexNormals();
  add(cloth,pocket,0,0,0,lining);
  piping(lip,.0034,"#ddb079");

  // Short leather stays hold the lid open. Brass tongues, saddle stitching
  // and rivets sit proud of the worn straps along the front edge.
  for(const s of [-1,1]){
    const x=s*.211;
    bar(s*.329,.245,.147,.009,.017,.269,hide,"plain",{rx:.838});
    stud(s*.328,.341,.059,.007);
    bar(x,.074,.34,.039,.146,.007,hide);
    for(const k of [-1,1]){
      bar(x+.015*k,.076,.344,.0016,.119,.001,"#ce9663");
      bar(x+.022*k,.108,.349,.005,.045,.006,brass,"metal");
      bar(x,.108+.021*k,.349,.044,.005,.006,brass,"metal");
    }
    bar(x,.111,.353,.004,.035,.004,brass,"metal");
    for(const h of [.038,.059,.08])stud(x,h,.344,.0032,"#27170f");
    bar(x,.448,.023,.051,.012,.038,brass,"metal");
    bar(x,.415,.068,.026,.068,.005,hide,"plain",{rx});
    stud(x,.395,.074,.0036);
    for(const k of [-1,1])bar(x+k*.013,.464,.028,.004,.024,.005,brass,"metal");
    bar(x,.475,.028,.029,.005,.005,brass,"metal");
    bar(s*.09,.093,.343,.041,.036,.009,brass,"metal");
    stud(s*.09,.093,.35,.006);
    for(const y of [.026,.124]){
      add("plain",cushion(.064,.05,.056,.012),s*.317,y,.313,hide);
      stud(s*.305,y,.342,.0047);
    }
  }
  bar(0,.144,.338,.656,.006,.006,welt);
  bar(0,.113,.342,.098,.054,.008,"#ab773c","metal");
  for(const s of [-1,1])stud(s*.039,.127,.347,.0036);
  stud(0,.118,.346,.008,"#291a12");
  bar(0,.108,.347,.009,.014,.002,"#281d15");
  piping([[-.09,.093,.348],[-.07,.058,.363],[-.038,.049,.367],
    [.044,.049,.367],[.073,.062,.363],[.09,.093,.348]],.009,hide);

  // Folded cotton, two layers deep. Raised button bands and open collars
  // read from above. The front points of each collar fall onto the chest.
  for(const s of [-1,1]){
    const x=.145*s,y=.178+(s===side?.014:0);
    const dye=s===side?blue:"#fff4d7";
    add(cloth,cushion(.287,.042,.224,.016,true),x,.155,.211,s===side?"#b2a793":"#856454");
    add(cloth,cushion(.281,.042,.215,.019,true,s),x,y,.213,dye);
    bar(x,y+.021,.245,.025,.006,.124,dye);
    for(const z of [.219,.26,.30])
      add("plain",pin,x,y+.025,z,"#d4b579",{sx:.005,sy:.002,sz:.005});
    const collar=new THREE.PlaneGeometry(1,1,24,2);
    const q=collar.attributes.position,a=collar.attributes.uv;
    for(let i=0;i<q.count;i++){
      const t=q.getX(i)*2,v=q.getY(i)+.5,b=t*2.96+Math.PI;
      const point=Math.max(0,1-6*Math.abs(Math.abs(t)-.83))*(1-v);
      q.setXYZ(i,(.057-.006*v)*Math.sin(b),.018+.031*v-.003*Math.cos(b),
        .043*Math.cos(b)+.035*point);
      a.setXY(i,.5+.47*t,.23+.74*v);
    }
    // The inner face is visible from the landing and needs inward normals.
    collar.computeVertexNormals();
    add(cloth,collar,x,y,.16,dye);
    const inside=collar.clone(),indices=inside.index.array;
    for(let i=0;i<indices.length;i+=3)[indices[i],indices[i+1]]=[indices[i+1],indices[i]];
    inside.computeVertexNormals();
    add(cloth,inside,x,y,.16,"#b9ad98");
  }
  // A blue linen sleeve lies across the folded shirt and spills over the
  // rim. The cuff gathers more tightly, pulling the pinstripes together.
  const sleeve=new THREE.PlaneGeometry(1,1,32,18);
  const {position:q,uv:a}=sleeve.attributes,colors=sleeve.userData.roomRadiance=[];
  for(let i=0;i<q.count;i++){
    const t=q.getX(i)*2,v=.5-q.getY(i),row=Math.floor(i/33);
    const flat=Math.min(1,row/5),hang=Math.max(0,(row-10)/8);
    const bend=Math.max(0,Math.min(1,(row-5)/5))*Math.PI/2;
    const fold=(Math.sin(8*t+phase+v*2)+.51*Math.cos(15*t-v))*(row>15?.34:1);
    const x=side*(.219+.047*v)+(.075-.013*hang)*t;
    const z=.172+.127*flat+.061*Math.sin(bend)+(.006*fold+.004*hang)*Math.sin(bend);
    const y=.21+.015*flat-.061*(1-Math.cos(bend))-.135*hang+.005*fold-.009*hang*t;
    q.setXYZ(i,x,y,z);
    a.setXY(i,.49+.39*t,.97-.72*v);
    const stripe=row>15?row===17:i%33%3===0;
    const k=(row===15?.62:1)+.1*fold;
    colors.push(k*(stripe?1.93:1),k*(stripe?1.62:1),k*(stripe?1.47:1));
  }
  sleeve.computeVertexNormals();
  add(cloth,sleeve,0,0,0,blue);
  const button=17*33+16-side*9;
  stud(q.getX(button),q.getY(button),q.getZ(button)+.001,.0045,"#f7e0a9");
}
