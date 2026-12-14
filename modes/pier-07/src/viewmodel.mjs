import * as T from '../vendor/three.module.min.js';

// Camera-local visual shell. The controller owns movement and charge.
// Keep the finish in local coordinates so that fine scratches move with the prop.
function enamel() {
  let seed=7113;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const side=256, data=new Uint8Array(side*side*4);
  function ink(x,y,value){
    const i=4*((x&255)+side*(y&255));
    data[i]=data[i+1]=data[i+2]=value; data[i+3]=255;
  }
  for(let y=0;y<side;y++)for(let x=0;x<side;x++)
    ink(x,y,193+49*rnd()+7*Math.sin(.24*x+.05*y));
  for(let k=0;k<184;k++){
    const x0=side*rnd(),y0=side*rnd(),slope=rnd()-.5;
    for(let j=0;j<3+29*rnd();j++){
      if(rnd()<.2)continue;
      ink(x0+slope*j,y0+j,155); ink(1+x0+slope*j,y0+j,254);
    }
  }
  const tex=new T.DataTexture(data,side,side);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

// Merge immutable parts by finish. All dimensions below in millimetres.
function shell(root){
  const bins=Array.from({length:3},()=>({position:[],normal:[],color:[],uv:[]}));
  let top=false;
  const add=(g,c,x,y,z,finish,rx=0,ry=0,rz=0)=>{
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    if(top)g.translate(0,0,-148).rotateX(-Math.PI/2).translate(0,29.65,100);
    const flat=g.index?g.toNonIndexed():g,b=bins[finish],paint=new T.Color(c);
    const {position:p,normal:n}=flat.attributes;
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
      const nx=n.getX(k),ny=n.getY(k),nz=n.getZ(k);
      b.position.push(x*.001,y*.001,z*.001);b.normal.push(nx,ny,nz);
      const edge=Math.max(0,1-Math.max(Math.abs(nx),Math.abs(ny),Math.abs(nz)));
      const glint=finish===0?edge*.082:0;
      b.color.push(paint.r+glint,paint.g+glint,paint.b+glint);
      b.uv.push((x+.67*y)/106,(z-.78*y)/106);
    }
    flat.dispose(); if(flat!==g)g.dispose();
  };
  function panel(c,x,y,z,w,h,d,r=1,f=0) {
    const a=w/2,b=h/2,shape=new T.Shape();
    shape.moveTo(-a+r,b);shape.lineTo(a-r,b);shape.lineTo(a,b-r);shape.lineTo(a,-b+r);
    shape.lineTo(a-r,-b);shape.lineTo(-a+r,-b);shape.lineTo(-a,-b+r);shape.lineTo(-a,b-r);
    shape.closePath();
    const bevel=Math.min(.61,d*.19,r*.48);
    add(new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSegments:2,
      bevelSize:bevel,bevelThickness:bevel}),c,x,y,z-d/2,f);
  }
  const bar=(c,x,y,z,w,h,d,f=0,angle=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,f,0,0,angle);
  const disk=(c,x,y,z,r,d,f=0,s=32,ax=0)=>add(new T.CylinderGeometry(r,r,d,s),
      c,x,y,z,f,ax===0?Math.PI/2:0,0,ax===1?Math.PI/2:0);
  const rim=(c,x,y,z,r,k,f=0)=>add(new T.TorusGeometry(r,k,7,42),c,x,y,z,f);
  function finish(){
    const grain=enamel();
    for(const [i,b] of bins.entries()){
      const shape=new T.BufferGeometry();
      for(const [name,arr] of Object.entries(b))
        shape.setAttribute(name,new T.Float32BufferAttribute(arr,name==='uv'?2:3));
      const material=i===2?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
        new T.MeshStandardMaterial({vertexColors:true,map:grain,
          roughness:i?.8:.44,metalness:i?.06:.32});
      root.add(new T.Mesh(shape,material));
    }
  }
  function shroud(){
    for(const [r,c,face] of [[24,0x444e4e,false],[19,0x131917,true]]){
      const g=new T.CylinderGeometry(r,r,39,42,1,true);
      g.rotateX(Math.PI/2);
      if(face){
        const idx=g.index.array;
        for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];
        g.computeVertexNormals();
      }
      add(g,c,0,64,17,0);
    }
  }
  return {bar,panel,disk,rim,finish,shroud,top(){top=true;}};

}

export function viewmodel(){
  const root=new T.Group();
  root.name='SALVO / Vellara 07';
  const {bar,panel,disk,rim,finish,shroud,top}=shell(root);
  const soot=0x141819, graphite=0x31383a, steel=0x515c60, sage=0x636451,
    drab=0x474d43, pewter=0x8b9186, ink=0x090e10, rubber=0x222627,
    chalk=0xe2d8b6, ochre=0xd99845, copper=0xa56739;
  const pi=Math.PI;
  const bolt=(x,y,z,k)=>{
    disk(ink,x,y,z,k,.8,1);
    disk(steel,x,y,z+.5,k*.79,.9,0,10);
    disk(soot,x,y,z+1,k*.36,.35,1,6);
  };

  // Chamfered casting, ribs and staggered olive ceramic panels.
  panel(graphite,0,-4,-14,71,68,272,13);
  panel(rubber,0,-21,66,65,67,214,12,1);
  panel(soot,0,-18,180,62,44,24,11,1);
  panel(sage,0,1,10,73,55,147,9);
  panel(drab,0,-2,104,74,59,37,10);
  panel(rubber,0,-1,132,71,62,19,12,1);
  panel(steel,0,-2,143,67,56,4,10);
  panel(graphite,0,-2,146,65,54,4,10);
  for(const side of [-1,1]){
    panel(soot,side*35,4,4,7,27,129,3,1);
    panel(drab,side*37,4,4,5,23,120,2);
    for(let j=0;j<9;j++)bar(rubber,side*39,4,-43+j*12,2,17,6,1);
    bar(pewter,side*29,25,3,2,2,122);
    for(let i=0;i<3;i++)disk(soot,side*37,-14,-36+i*49,3.6,2,1,8,1);
    for(const y of [-17,12])bolt(side*27,y,149,2.65);
    panel(soot,side*31,5,-118,10,27,105,4,1);
    for(let i=0;i<6;i++)panel(drab,side*31,5,-163+16*i,12,29,7,5);
  }
  // Ceramic collar and insulated forward shroud.
  disk(soot,0,0,-211,27,151,1);
  for(let j=0;j<8;j++)disk(j===3?copper:graphite,0,0,-172-11*j,30,7);
  disk(drab,0,0,-264,28,21);
  disk(steel,0,0,-279,25,6);
  disk(graphite,0,0,-299,21,39);
  disk(soot,0,0,-317,22,6,1);
  for(let j=0;j<6;j++)bar(soot,0,24,-309+5*j,14,3,3,1);
  // Open rounded view port. The aperture stays clear on the optical axis.
  panel(soot,0,31,33,49,8,110,3,1);
  panel(steel,0,36,26,42,6,90,2);
  panel(graphite,0,41,22,37,9,72,3);
  shroud();
  for(const z of [-2,34,47])rim(rubber,0,64,z,22,3.35,1);
  for(let j=0;j<4;j++)rim(j===3?steel:graphite,0,64,37+2*j,22,3);
  rim(pewter,0,64,50,22,.52);
  rim(ink,0,64,48,19,1.28,1);
  for(let j=0;j<16;j++){
    const a=2*pi*j/16;
    bar(j%4===0?chalk:steel,22*Math.sin(a),64+22*Math.cos(a),50.6,
      .57,j%4===0?2.5:1.1,.34,0,-a);
  }
  for(const s of [-1,1]){
    panel(graphite,22*s,62,16,8,29,41,3);
    disk(soot,27*s,63,19,10,8,1,20,1);
    disk(steel,31*s,63,19,7.8,2,0,12,1);
    bolt(s*15,38,69,2);
  }
  // A stamped case code, witness marks and a recessed analog indicator.
  // Inlaid witness bars and scuffed ceramic edges, fixed to the local shell.
  for(let i=0;i<9;i++){
    panel(i===2?copper:rubber,0,29,-131+i*8,43,5,4,1,1);
    bar(i===2?ochre:steel,0,31.7,-129+i*8,39,.4,.33);
  }
  for(let j=0;j<12;j++){
    const z=-46+j*10;
    bar(j===0||j===11?ochre:pewter,-39.76,3,z,.42,j%4?4:10,.8);
  }
  let seed=245;
  const noise=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  for(let k=0;k<63;k++){
    const z=noise()*143-61,side=noise()>.5?-1:1;
    bar(noise()>.5?pewter:rubber,side*(27.4-noise()*1.3),29.15,z,.23+noise()*.78,.22,.6+noise()*7);
  }
  for(const s of [-1,1]){
    bar(ink,21*s,34,19,1.1,3,58);
    disk(steel,34*s,63,19,6.15,4,0,10,1);
    disk(ink,36.1*s,63,19,3.64,.5,1,8,1);
    bar(pewter,36.6*s,63,19,.9,1,5);
    for(let k=0;k<6;k++)bar(ink,26*s,53,3+k*5,.8,6,2);
  }
  top();
  panel(drab,0,-6,147,50,42,2,3,1);
  panel(ink,0,-24,149,52,6,1,1,1);
  disk(ink,0,-6,149,15,2,1);
  rim(steel,0,-6,150,14,1.25);
  rim(copper,0,-6,150,12.1,.5);
  for(let j=0;j<17;j++){
    const a=(j-8)*pi/12;
    bar(j<4?ochre:chalk,9*Math.sin(a),-6+9*Math.cos(a),150.65,
      .45,j%4===0?2.5:1.25,.4,0,-a);
  }
  disk(steel,0,-6,152,2.45,1.1);
  disk(ink,0,-6,152.8,1,.5,1,6);
  for(let j=0;j<5;j++)bar(pewter,-20,-12+2*j,149.1,6,.67,.55,0,-.2);
  for(const x of [17,20])bar(chalk,x,-5,149, .67,5,.48);
  for(const y of [-2.5,-7.5])bar(chalk,18.5,y,149,3.66,.67,.48);
  bar(ochre,24,-2.5,149,3.3,.67,.48);
  bar(ochre,24.4,-5,149,.7,5.4,.48,0,-.36);
  bar(ochre,0,9,149,4,1,.5,2);
  finish();

  const status=new T.Mesh(new T.BoxGeometry(.049,.0025,.001),
    new T.MeshBasicMaterial({color:0xeab462,toneMapped:false}));
  status.position.set(0,.03165,.124);status.rotation.x=-pi/2;root.add(status);
  const hand=new T.Mesh(new T.BoxGeometry(.00061,.010,.00036).translate(0,.003,0),
    new T.MeshBasicMaterial({color:0xe78242}));
  hand.position.set(0,.03305,.106);hand.rotation.x=-pi/2;root.add(hand);
  status.userData.indicate=fraction=>{hand.rotation.z=(.5-fraction)*4.18879};
  status.userData.indicate(1);
  root.traverse(o=>o.layers.set(1));
  return {root,status};
}
