// Little Square. All distances are metres in the cabinet's front-facing
// frame. Share the optical centre with the articulated brass lamp in props.js.
const vellaraAccounts=(()=>{
  const lamp={x:-.311,z:.176,reach:.175,radius:.0725};
  const ink={x:.295,z:.214};
  // Diffuse transfer from three strips across the tilted opal diffuser.
  // Bake it once into the stock and paper vertices. Nothing survives the
  // cabinet, even if the wall behind the bookshop is breached first.
  function glow(x,y,z){
    const h=.306-y,d=z-lamp.z-.009;
    let sum=0;
    for(const u of [-.071,0,.071]){
      const r=x-lamp.x-lamp.reach-u;
      const den=r*r+d*d+h*h;
      const incidence=Math.max(0,.966*h+.259*d);
      sum+=incidence*incidence*h/(den*den*Math.sqrt(den));
    }
    return .036*sum;
  }
  function expose(rgb,i,x,y,z,ao,power){
    const l=glow(x,y,z)*power;
    rgb[3*i]=ao*(1+l);rgb[3*i+1]=ao*(1+.654*l);rgb[3*i+2]=ao*(1+.316*l);
  }
  function desk(f,y,oak){
    // Only the top needs a sampling grid. Retain the original cross section,
    // UV scale, wall clearance, height and native collision box.
    const top=new THREE.PlaneGeometry(1.82,.4,124,32).rotateX(-Math.PI/2);
    const {position:p,uv}=top.attributes;
    const rgb=top.userData.roomRadiance=new Float32Array(p.count*3);
    const shadow=d=>1-.81*Math.exp(-Math.max(0,d)*98);
    const rect=(x,z,a,b)=>shadow(Math.hypot(Math.max(0,x-a),Math.max(0,z-b)));
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)+.2;
      const ao=shadow(Math.hypot(x-lamp.x,z-lamp.z)-lamp.radius)*
        shadow(Math.hypot(x-ink.x,z-ink.z)-.043)*
        rect(Math.abs(x),Math.abs(z-.256),.201,.118)*
        rect(Math.abs(x-.593),Math.abs(z-.202),.173,.12)*
        rect(Math.abs(x+.616),Math.abs(z-.172),.19,.07)*
        (1-.5*Math.exp(-z*23));
      uv.setXY(i,x/1.24,(z-.2)/1.24);
      expose(rgb,i,x,0,z,ao,1.7);
    }
    const frame=new THREE.BoxGeometry(1.82,.092,.4);
    const {position:v,normal:n,uv:t}=frame.attributes,idx=frame.index.array;
    const keep=[];
    for(let i=0;i<idx.length;i+=3){
      if(n.getY(idx[i])<.5)keep.push(idx[i],idx[i+1],idx[i+2]);
    }
    frame.clearGroups();frame.setIndex(keep);
    for(let i=0;i<v.count;i++){
      const vertical=Math.abs(n.getY(i))<.5;
      t.setXY(i,(n.getX(i)?-n.getX(i)*v.getZ(i):(n.getZ(i)||1)*v.getX(i))/1.24,
        (vertical?v.getY(i):v.getZ(i))/1.24);
    }
    fput("valeTimber",frame,f,0,y-.046,.2,oak);
    fput("valeTimber",top,f,0,y,.2,oak);
  }
  function material(){
    const key="vellaraAccounts";
    if(!MAT[key]){
      const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/accounts.webp@@");
      map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
      MAT[key]=std({map,roughness:.88},{roomLight:true});
      SHARED_MATS.add(MAT[key]);
    }
    if(!BK[key])BK[key]=new Batch();
    return key;
  }
  const half=.194,depth=.23;
  // The page block sags toward the fore-edge. Near the sewing it arches,
  // then turns sharply into the gutter. Reuse this surface for all edges.
  function height(s,u,v){
    const lift=Math.sin(Math.PI*v);
    const wrinkle=.00055*Math.sin(15*u+6*v)+.00042*Math.sin(22*v-3*u);
    return .015+(.004*s+.013)*(1-Math.exp(-u*22))*(1-.44*u)+
      .01*Math.sin(Math.PI*Math.pow(u,.54))+.0016*lift+wrinkle+
      .005*(s===1?v:1-v)**10*u**7;
  }
  function paper(s){
    const g=new THREE.PlaneGeometry(1,1,28,12);
    const {position:p,uv}=g.attributes;
    const rgb=g.userData.roomRadiance=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i),u=s>0?a:1-a,v=1-uv.getY(i);
      const x=s*(.0006+u*half),y=height(s,u,v),z=(v-.5)*depth;
      p.setXYZ(i,x,y,z);
      // Keep both halves upright, with a narrow border at the atlas split.
      uv.setXY(i,((s>0?1:0)+.006+.988*a)*.5,.994-.988*v);
      const shade=(1-.74*Math.exp(-u*31))*(1-.15*Math.pow(u,9));
      expose(rgb,i,x,y,z+.256,shade,.95);
    }
    g.computeVertexNormals();
    return g;
  }
  function leaves(s,edge){
    // Three separate strips keep sharp corners. Sixteen uneven signatures
    // expose the cut paper stock beneath the lifted leaf.
    const g=new THREE.PlaneGeometry(1,1,edge?28:12,32);
    const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i),b=uv.getY(i);
      const u=edge?(edge*s>0?a:1-a):1,v=edge?(edge>0?1:0):(s>0?1-a:a);
      const lip=b*(.0011*(1-b)+.00039*(i%(edge?29:13)===0?0:Math.sin(87*b)));
      p.setXYZ(i,s*(.0006+u*(half-lip)),.0045+(height(s,u,v)-.0045)*b,
        (v-.5)*(depth-2*lip));
      const k=Math.round(b*32);
      shade[i]=(.54+.46*b)*(k%2?.76:.96)*(.88+.09*Math.sin(k*13.22))*(1-.68*Math.exp(-u*22));
    }
    g.computeVertexNormals();
    return g;
  }
  function set(f,u,y){
    const add=(mat,g,x,h,d,c,o)=>fput(mat,g,f,u+x,y+h,d,c,o);
    const accounts=material();
    for(const s of [-1,1]){
      const outline=new THREE.Shape();
      const w=.099,h=.117;
      outline.moveTo(-w,-h);outline.lineTo(w-.004,-h);
      outline.quadraticCurveTo(w,-h,w,-h+.004);outline.lineTo(w,h-.004);
      outline.quadraticCurveTo(w,h,w-.004,h);outline.lineTo(-w,h);outline.closePath();
      const cover=new THREE.ExtrudeGeometry(outline,{depth:.0025,bevelThickness:.001,
        bevelSize:.001,bevelSegments:2,curveSegments:3}).rotateX(-Math.PI/2);
      if(s<0)cover.rotateY(Math.PI);
      add("valeTimber",cover,s*.101,.001,.256,"#7d3824");
      add(accounts,paper(s),0,0,.256,"#fff9eb");
      for(const edge of [-1,0,1])add("plain",leaves(s,edge),0,0,.256,"#e8cda3");
    }
    fbox("valeTimber",f,u,y+.0075,.256,.003,.015,.234,"#54261a");
    // Narrow silk place ribbon emerging between the signatures.
    const silk=new THREE.PlaneGeometry(.006,.034,2,9);
    const p=silk.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=(.017-p.getY(i))/.034;
      p.setXYZ(i,p.getX(i)+.017*a*a,.012-.011*a+.002*Math.sin(a*6),a*.034);
    }
    silk.computeVertexNormals();
    add("fabric",silk,.014,0,.358,"#8a2024");
    // Faceted bottle, thick glass lip, brass ferrule and turned pen. Keep
    // the pen's pivot inside the neck so the tip cannot hover above the ink.
    const lathe=(pairs,n=16)=>new THREE.LatheGeometry(pairs.map(([r,h])=>new THREE.Vector2(r,h)),n);
    const well=lathe([[.001,0],[.039,0],[.045,.006],[.044,.042],[.042,.046],
      [.023,.051],[.018,.055],[.018,.061],[.013,.061],[.013,.05],[0,.05]],8);
    const jar="vellaraInk";
    if(!MAT[jar]){
      const m=MAT[jar]=std({roughness:.14,metalness:.16});
      shopFinish(m,1.46,"bookseller");
      SHARED_MATS.add(m);
    }
    if(!BK[jar])BK[jar]=new Batch();
    add(jar,well,ink.x,0,ink.z,"#17332f",{ry:.22});
    add("metal",lathe([[.018,.054],[.021,.055],[.021,.06],[.019,.062],[.013,.062],[.013,.059]]),
      ink.x,0,ink.z,"#cb984f");
    const pose={rz:-.315};
    add("metal",lathe([[.001,-.014],[.004,0],[.005,.002],[.005,.023],[0,.023]],12),
      ink.x,.057,ink.z,"#e1ad62",pose);
    add("valeTimber",lathe([[.004,.02],[.0057,.025],[.0058,.038],[.0046,.057],[.0025,.151],[0,.154]],12),
      ink.x,.057,ink.z,"#8a4423",pose);
  }
  return {set,desk,lamp,material};
})();
