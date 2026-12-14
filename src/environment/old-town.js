// Old Town fabric hangs from masonry sockets. Both visible cloth and its
// shadow use the same world-space gust. UV.y = 1 along the pinned seam.
let vellaraLinenDepth;
function vellaraLinen(){
  if(MAT.vellaraLinen)return;
  const weave=canvasTex(128,256,(g,w,h)=>{
    const r=rng32(6347);
    g.fillStyle='#f4eee7';g.fillRect(0,0,w,h);
    for(let x=0;x<w;x++){
      g.fillStyle=rgba(130,112,87,.05+r()*.13);g.fillRect(x,0,1,h);
    }
    for(let y=0;y<h;y+=2){
      g.fillStyle=rgba(91,77,69,r()*.17);g.fillRect(0,y,w,1);
    }
    for(const y of [0,h-7]){
      g.fillStyle='#31261948';g.fillRect(0,y,w,7);
      for(let x=0;x<w;x+=5){
        g.fillStyle='#fff7dfac';g.fillRect(x,y+3,3,1);
      }
    }
    g.fillStyle='#725b4e65';
    for(const y of [20,25,220,231])g.fillRect(0,y,w,y===220?8:2);
  });
  weave.wrapS=weave.wrapT=THREE.ClampToEdgeWrapping;
  const cloth=std({map:weave,roughness:.96,side:THREE.DoubleSide});
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
  for(const m of [cloth,depth]){
    const compile=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'|harbour-wash';
    m.onBeforeCompile=(sh,r)=>{
      compile.call(m,sh,r);
      sh.uniforms.harbourTime=GRASS_T;
      sh.vertexShader='uniform float harbourTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float hem=1.-uv.y;
        float phase=dot(position.xz,vec2(1.35,-.48))-harbourTime*2.7;
        float gust=hem*hem*(.047*sin(phase)+.019*sin(3.2*phase+4.*hem));
        transformed.xz+=vec2(.7,-.76)*gust;
        transformed.y+=abs(gust)*.42;
      `);
    };
    SHARED_MATS.add(m);
  }
  SHARED_TEX.add(weave);
  MAT.vellaraLinen=cloth;BK.vellaraLinen=new Batch();
  vellaraLinenDepth=depth;
}

// Catenary approximated by a low-sag parabola. The two carrier ends and the
// tops of the sewn panels sample the same cable, including unequal heights.
function vellaraLine(a,b,flags){
  const length=Math.hypot(b.x-a.x,b.z-a.z),drop=flags?.55:.35;
  const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
  const yaw=Math.atan2(-dz,dx);
  const sample=t=>{
    const p=a.clone().lerp(b,t);
    p.y-=4*drop*t*(1-t);
    return p;
  };
  const steps=Math.ceil(length*2.7);
  let prev=a;
  for(let i=1;i<=steps;i++){
    const p=sample(i/steps);
    seg("metal",prev,p,.014,"#3e3930");prev=p;
  }
  for(const [p,s] of [[a,1],[b,-1]]){
    const angles={ry:yaw};
    box("metal",.17,.16,.115,p.x,p.y,p.z,"#483e33",angles);
    box("metal",.204,.041,.044,p.x+.152*s*dx,p.y,p.z+.152*s*dz,"#382e28",angles);
    put("metal",new THREE.TorusGeometry(.048,.011,4,8),p.x+.219*s*dx,p.y,p.z+.219*s*dz,"#775031",angles);
  }
  const random=rng32(Math.round(6139*a.x+82*a.z));
  function panel(t,w,h,color){
    const phase=random()*6.28, drift=(.08+random()*.103)*(dz-dx);
    const cols=flags?4:8, rows=flags?4:6;
    const g=new THREE.PlaneGeometry(w,h,cols,rows);
    const {position:p,uv}=g.attributes;
    const occlusion=[];
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=1-uv.getY(i);
      const width=flags?1-v*.986:1-.033*v;
      const pt=sample(t+width*(u-.5)*w/length);
      const fold=.028*Math.sin(phase+u*16+v*1.1)+.013*Math.cos(phase+u*25-v);
      const billow=v*(drift*(1.38-.52*v)+fold*(flags?.62:1));
      pt.x-=dz*billow;pt.z+=dx*billow;
      pt.y-=h*v-v*(.009*Math.sin(u*8+phase)+billow*billow*.52);
      p.setXYZ(i,pt.x,pt.y,pt.z);
      occlusion.push(.88+.12*Math.cos(phase+u*16+v*1.1));
    }
    g.userData.hearthLight=occlusion;
    g.computeVertexNormals();
    BK.vellaraLinen.add(g,IDENT,color,false);
    if(!flags)for(const side of [-1,1]){
      const peg=sample(t+side*.418*w/length);
      box("wood",.024,.089,.03,peg.x,peg.y-.012,peg.z,"#c09a6a",{ry:yaw,rz:.24*side});
    }
  }
  if(flags){
    let n=0;
    const palette=['#96342c','#ece1c6','#2e625f','#cf8c47','#465975','#e7ddd1'];
    for(let t=.44/length;t<1-.37/length;t+=.665/length)
      panel(t,.32,.366+.055*random(),palette[n++%palette.length]);
  }else{
    // Preserve the historical random stream for the skyline. Limit the last
    // sheet to the available span instead of letting it enter the building.
    let t=.1+RND()*.1;
    while(t<.88){
      const w=.35+RND()*.4,h=.4+RND()*.5,colour=pick(LAUNDRY);
      const left=Math.max(.26,t*length-.18);
      const width=Math.min(w,length-left-.27);
      if(width>.19)panel((left+width*.5)/length,width,h,colour);
      t+=(w+.1)/a.distanceTo(b)+RND()*.08;
    }
  }
}

function vellaraWashing(){
  vellaraLinen();
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const across=(a,b,flags=false)=>{
    vellaraLine(a,b,flags);
    vellaraLine(V(-a.x,a.y,-a.z),V(-b.x,b.y,-b.z),flags);
  };
  across(V(-18,4.4,11),V(-13,4.4,11.6));
  across(V(-17,4.8,-11.5),V(-13,4.8,-12));
  across(V(-11.5,4.6,16),V(-11,4.6,22));
  // Move both pulleys together. Keep the cable length (and laundry
  // seed order) while anchoring it in the pier beside the open window.
  const wine=floorplan.rooms.has(4)?-1.68:0;
  across(V(-20+wine,4.2,16),V(-20.5+wine,4.2,20));
  across(V(-9,4.5,-15),V(-8.5,4.5,-25));
  const crossStreet=floorplan.rooms.has(16)?13.97:12.5;
  across(V(-7,5.31,crossStreet),V(6,5.48,crossStreet),true);
  across(V(-6,5.4,23),V(-2,6.4,21),true);
  // The two low loggia houses run from z=-3 to z=3 and end at y=5.2.
  vellaraLine(V(-6,4.73,1.84),V(6,4.81,-1.08),true);
}

// The curved nose is visible in silhouette from below. The second ring
// bevels the cut lip. A recessed, shaded end closes the dark underside.
// Winding matters here since all tiles join the one-sided masonry batch.
let vellaraTile;
function vellaraPan(){
  if(vellaraTile)return vellaraTile;
  const vertices=[],triangles=[],tint=[];
  const slices=6;
  for(let k=0;k<=slices;k++){
    const a=Math.PI*k/slices;
    for(const [radius,z,light] of [[.071,-.242,.74],[.073,-.006,1],[.066,0,1],[.056,-.005,.69]]){
      vertices.push(Math.cos(a)*radius,Math.sin(a)*radius*.8,z);
      tint.push(light);
    }
    if(k)for(let j=0;j<3;j++){
      const i=4*(k-1)+j;
      triangles.push(i,i+4,i+1, i+1,i+4,i+5);
    }
  }
  const middle=tint.length;
  vertices.push(0,-.007,-.037);tint.push(.06);
  for(let i=3;i<middle-4;i+=4)triangles.push(i,i+4,middle);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.userData.hearthLight=tint;
  g.setIndex(triangles);g.computeVertexNormals();
  return vellaraTile=g;
}

// Pan tiles above the occupied lanes. Profile the exposed leading course
// only. The pitch, ridge orientation and overhang come from roofFor.
function vellaraEaves(b,style,onlyFace,ridgeX){
  const w=b.x1-b.x0,d=b.z1-b.z0;
  if(style.tower||qLevel===1)return;
  const gable=style.roof==='gable',along=ridgeX??(w>=d);
  const rise=Math.min(w,d)*.27;
  const grade=gable?rise*2/(along?d:w):.32;
  const pitch=Math.atan(grade);
  const front=gable?.45:.351;
  const edgeY=gable?b.h-grade*front:b.h+.152;
  const pan=vellaraPan();
  const fired=['#be7953','#cf8555','#ad6441','#b1764c','#c9865b','#ae6247'];
  for(const f of facesOf(b)){
    if(onlyFace&&f.id!==onlyFace)continue;
    const [x,z]=fpoint(f,0,front+.06);
    if(!exposed(x,z))continue;
    const detailed=Number.isInteger(b.i)&&qLevel>1;
    if(gable&&along===!!f.nx){
      // Verge boards follow the two pitched edges. A dark louvred vent
      // interrupts the blank triangle above the inhabited floor.
      for(const side of [-1,1]){
        const a=fpoint(f,0,.224),e=fpoint(f,side*(f.W*.5+front),.224);
        const top=new THREE.Vector3(a[0],b.h+rise,a[1]);
        const toe=new THREE.Vector3(e[0],edgeY,e[1]);
        seg('wood',top,toe,.117,'#653b26');
        if(detailed)seg('plain',top.setY(top.y+.073),toe.setY(edgeY+.073),.069,'#b96842');
      }
      if(rise>1.13&&detailed){
        const y=b.h+rise*.379;
        fput('vellaraStone',new THREE.TorusGeometry(.293,.067,6,28),f,0,y,.049,'#d5bc9c');
        fput('plain',new THREE.CircleGeometry(.277,20),f,0,y,.021,'#292326');
        for(let i=-2;i<=2;i++)
          fbox('valeTimber',f,0,y+i*.082,.062,2*Math.sqrt(.066-.006724*i*i),.043,.068,'#645047',{rx:.35});
      }
      continue;
    }
    const span=f.W+(onlyFace?0:gable?.54:front*2);
    const r=rng32(59403+Math.floor(f.cx*6023+f.cz*8177));
    if(!gable){
      // Mitred saddle along flat parapets, pitched toward the rain pipe.
      const overlap=onlyFace?0:.55;
      const ridge=span*.5-overlap,top=edgeY+.55*grade;
      const cap=new THREE.BufferGeometry();
      cap.setAttribute('position',new THREE.Float32BufferAttribute([
        -span*.5,edgeY,front, span*.5,edgeY,front,
        ridge,top,front-.55, -ridge,top,front-.55
      ],3));
      cap.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, span*.49,0, (span-overlap)*.49,.283, overlap*.49,.283],2));
      cap.setIndex([0,1,2,0,2,3]);cap.computeVertexNormals();
      fput('roof',cap,f,0,0,0,'#dbb89e');
      fbox('valeLime',f,0,edgeY+.064,front-.5,2*ridge,.166,.102,style.cornice,{tu:2.2});
    }
    fbox('valeTimber',f,0,edgeY-.063,front-.084,span,.125,.137,'#855034',{tu:1.45});
    if(!detailed)continue;
    const count=Math.floor(span/.208);
    for(let i=0;i<count;i++){
      const u=span*((i+.5)/count-.5);
      const clay=fired[Math.floor(r()*fired.length)];
      fput('plain',pan,f,u,edgeY+.009,front+.034+r()*.021,clay,{rx:pitch});
      if(i%3!==1||Math.abs(u)>.5*f.W-.078)continue;
      fbox('valeTimber',f,u,edgeY+grade*front*.5-.151,front*.5,.098,.117,front+.076,'#7f5741',{rx:pitch,tu:.7});
    }
  }
}

// Continue the harbour's cultivated limestone coast inland. The two belts
// have different watersheds, so a saddle in the near ridge exposes another
// valley behind it. Orchard roots and farm foundations sample this field too.
function vellaraHeight(x,z){
  const apron=Math.max(Math.abs(x),Math.abs(z));
  if(apron<=94)return 0;
  const d=Math.hypot(x,z),a=Math.atan2(x,z);
  const broad=rivieraNoise(x/64,z/53,191)-.5;
  const bluff=rivieraNoise(x/26,z/34,137)-.5;
  const u=x+.28*z+12*bluff,v=z-.19*x+17*broad;
  const fold=rivieraNoise(u/18,v/32,993)-.5;
  const gully=rivieraNoise(u/8,v/15,177)-.5;
  const bell=t=>Math.exp(-t*t);
  // The town rests on a flat shelf. Low, stepped olives rise beyond the
  // last row of roofs. The step heights soften into the steeper upper belt.
  const rise=rivieraEase((apron-94)/55);
  const shelf=rise*(20+8*broad+7*bluff+3*fold);
  const headland=bell((d-159-17*bluff-9*Math.sin(3*a))/45);
  const field=shelf+rise*headland*(12+5*Math.sin(5*a+.2)+7*fold);
  const terrace=field-.43*Math.sin(1.95*field)*headland;
  const divide=rivieraEase((d-174)/55);
  if(!divide)return terrace;
  const mass=bell((d-241+19*bluff-11*Math.cos(5*a))/38);
  const pass=1-.43*bell(Math.sin(a-.19)*4.5);
  const near=mass*(42+13*Math.sin(4*a-.51)+19*broad)*pass;
  const far=bell((d-331-13*Math.sin(3*a)-14*fold)/44)*
    (65+17*Math.cos(7*a+.82)+17*bluff);
  const flutes=11*(.3-Math.abs(fold+.67*broad))+6*(.3-Math.abs(gully+.57*fold));
  return terrace+divide*(Math.max(near,far)+.32*Math.min(near,far)+flutes);
}
