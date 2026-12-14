// Two local workshops, one mattress size convention. The caller owns the
// complete bed, including the feet, the slat deck and the headboard.
function vellaraBedstead(f,u,floor,width,length,seed){
  const iron=seed&1,rand=rng32(seed),span=width*.5-.047,end=length-.046;
  const timber=["#865438","#764833","#976440"][Math.floor(rand()*3)];
  const cast=["#393a38","#44544f","#51423b"][Math.floor(rand()*3)];
  const brass=rand()<.5?"#d1a357":"#bd9456",edge="#b07a4b",dark="#543425";
  const stock=iron?"metal":"valeTimber",finish=iron?cast:timber;
  const add=(m,g,x,y,z,c,o)=>fput(m,g,f,u+x,floor+y,z,c,o);
  const bar=(m,x,y,z,w,h,d,c)=>fbox(m,f,u+x,floor+y,z,w,h,d,c,{tu:.47,tv:.85});
  const turn=(profile,n=12)=>new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),n);
  const bend=(pts,n,r)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    pts.map(p=>new THREE.Vector3(...p))),n,r,7);
  const boss=new THREE.SphereGeometry(1,10,6);
  const stud=(x,y,z,rx,ry,rz,c,m="metal")=>add(m,boss,x,y,z,c,{sx:rx,sy:ry,sz:rz});
  const sides=[-1,1],zHead=-.04;

  // Recess the end rail so the blanket can hang beyond the foot. Slats
  // bear on both rails at .315 m and carry the mattress at .335 m.
  const foot=turn(iron?
    [[.023,0],[.023,.012],[.016,.019],[.013,.043],[.015,.175],[.021,.188],[.021,.224]]:
    [[.023,0],[.024,.012],[.031,.024],[.031,.036],[.021,.052],[.018,.072],
     [.029,.131],[.034,.149],[.033,.163],[.024,.173],[.031,.18],[.031,.219]]);
  for(const s of sides){
    const x=s*span;
    for(const z of [zHead,end])add(stock,foot,x,0,z,finish);
    bar(stock,x,.25,(end+zHead)*.5,.048,.13,end-zHead+.046,finish);
    bar(stock,x+s*.023,.205,(end+zHead)*.5,.009,.014,end-zHead,iron?"#2b302f":edge);
    for(const z of [zHead,end]){
      bar(stock,x,.25,z,.058,.131,.058,finish);
      stud(x,.251,z+.029,.009,.009,.004,brass);
    }
  }
  for(const z of [zHead,end])bar(stock,0,.254,z,2*span,.121,.044,finish);
  bar(stock,0,.222,end+.021,2*span-.056,.012,.008,iron?"#64605a":edge);
  for(let i=0;i<12;i++)bar("wood",0,.325,(i+.5)*length/12,
    width-.058,.02,.105,i%3?timber:dark);

  if(iron){
    // Blackened iron with swaged collars and hand-polished brass urns.
    const post=turn([[.022,.30],[.022,.344],[.015,.355],[.015,.514],[.021,.524],
      [.021,.553],[.015,.563],[.015,.878],[.021,.886],[.021,.933],[.017,.947],[.017,.985]]);
    const urn=turn([[.017,.964],[.027,.971],[.027,.981],[.014,.99],[.014,1.003],
      [.028,1.013],[.035,1.03],[.033,1.048],[.023,1.064],[.009,1.069],
      [.012,1.076],[.009,1.085],[0,1.09]],16);
    for(const s of sides){
      add("metal",post,s*span,0,zHead,cast);
      add("metal",urn,s*span,0,zHead,brass);
    }
    const roof=x=>.91+.133*(1-(x/span)**2);
    const arch=Array.from({length:9},(_,i)=>{
      const x=(i/4-1)*span;
      return [x,roof(x),zHead];
    });
    add("metal",bend(arch,24,.014),0,0,0,cast);
    add("metal",new THREE.CylinderGeometry(.012,.012,2*span,9),0,.538,zHead,cast,{rz:Math.PI/2});
    const collar=turn([[.006,-.028],[.012,-.015],[.012,-.008],[.009,0],
      [.012,.008],[.012,.015],[.006,.028]],9);
    const count=width>1.18?4:3;
    for(let i=-count;i<=count;i++){
      const x=span*i/(count+1),height=roof(x)-.538;
      add("metal",new THREE.CylinderGeometry(.007,.007,height,8),x,.538+height*.5,zHead,cast);
      add("metal",collar,x,roof(x)-.033,zHead,brass);
      add("metal",collar,x,.57,zHead,"#927347");
    }
    // Paired S scrolls span the pickets, crimped together under the crest.
    for(const s of sides){
      const points=[[.053,.898],[.116,.866],[.14,.919],[.104,.961],[.032,.938],
        [.021,.845],[.163,.776],[.275,.791],[.39,.855],[.466,.809],
        [.455,.736],[.365,.71],[.318,.747],[.36,.769]];
      const scroll=points.map(([x,y])=>[s*x*span/.51,y,-.027]);
      add("metal",bend(scroll,42,.0065),0,0,0,cast);
      for(const [x,y,z] of [scroll[0],scroll.at(-1)])stud(x,y,z,.01,.01,.01,brass);
    }
    stud(0,.828,-.026,.049,.064,.015,brass);
    stud(0,.828,-.016,.041,.055,.013,"#e0cba5","plain");
    return;
  }

  // Walnut. The tenons disappear inside the turned posts, below a pair
  // of ringed acorns. A narrow raised lip catches light around each field.
  const post=turn([[.032,.306],[.032,.374],[.026,.385],[.029,.398],[.027,.413],
    [.027,.837],[.033,.85],[.033,.899],[.024,.914],[.033,.923],[.033,.934],
    [.021,.942],[.018,.963],[.033,.983],[.036,1.009],[.03,1.024],
    [.012,1.042],[.017,1.048],[0,1.062]],16);
  for(const s of sides){
    add("valeTimber",post,s*span,0,zHead,timber);
    stud(s*span,.924,-.009,.007,.007,.005,brass);
  }
  const rise=.117+rand()*.038;
  const top=x=>.882+rise*(.5+.5*Math.cos(Math.PI*x/span))**1.6;
  function panel(a,b,base,inset,z,depth,bevel,c){
    const outline=new THREE.Shape();
    outline.moveTo(a,base);outline.lineTo(b,base);
    for(let i=0;i<=20;i++){
      const x=b+(a-b)*i/20;
      outline.lineTo(x,top(x)-inset);
    }
    outline.closePath();
    const g=new THREE.ExtrudeGeometry(outline,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
    const {position:p,uv}=g.attributes,shade=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i);
      uv.setXY(i,1.62*x+.47,y*1.4);
      shade[i]=(.77+.26*Math.min(1,(p.getZ(i)+bevel)/depth))*
        (1-.34*Math.exp(-35*Math.max(0,Math.min(x-a,b-x))));
    }
    add("valeTimber",g,0,0,z,c);
  }
  panel(-span+.018,span-.018,.363,0,-.065,.024,.004,timber);
  const fields=width>1.18?2:1;
  for(let i=0;i<fields;i++){
    const a=-span+2*span*i/fields+.048,b=-span+2*span*(i+1)/fields-.048;
    panel(a,b,.447,.06,-.039,.004,.004,dark);
    panel(a+.012,b-.012,.459,.072,-.032,.007,.005,edge);
    panel(a+.027,b-.027,.474,.087,-.021,.009,.008,timber);
  }
  const crest=Array.from({length:17},(_,i)=>{
    const x=(i/8-1)*span;
    return [x,top(x),-.042];
  });
  add("valeTimber",bend(crest,32,.014),0,0,0,edge);
  // Carved sunburst at the crown with a hammered brass centre pin.
  const cy=top(0)-.039;
  for(let i=-3;i<=3;i++){
    const a=i*.43;
    add("valeTimber",boss,Math.sin(a)*.04,cy+Math.cos(a)*.04,-.032,edge,
      {sx:.011,sy:.032,sz:.012,rz:-a});
  }
  stud(0,cy,-.032,.025,.025,.014,dark,"valeTimber");
  stud(0,cy,-.019,.013,.013,.008,brass);
}
