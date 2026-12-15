// East Little Square. Returns left at the bottom of the stair, on the
// permanent tiled floor. The cabinet and broken risers can disappear independently.
function vellaraReturns(room,layout,items){
  if(room.id!==15||room.map!==0)return;
  const riser=room.parts.find(p=>p.role==="step"&&p.z0<=-26&&p.z1>=-26);
  if(!riser||!layout[0])return;
  if(items.some(p=>!p.level&&p.x1>riser.x0-.53&&p.x0<riser.x0&&p.z1>-26.6&&p.z0<-25.3))return;
  const base=layout[0].floor+.017;
  // Work left to right when facing the stair from the street door.
  const wall=face("returns",riser.x0-.045,-26,-1,0,1.3);
  const anchor=(along,out,angle)=>{
    const [x,z]=fpoint(wall,along,out);
    return face("books",x,z,-Math.cos(angle),Math.sin(angle),1);
  };
  const paper=vellaraAccounts.material(),print=vellaraBookseller.covers(),cloth="vellaraBindings";
  const contacts=[],groups=[];
  function contact(f,w,d){
    // Narrow strips follow the skewed boards. Use the same contact pass as
    // the floor, including weather changes and replay resets.
    for(let i=0;i<4;i++){
      const [x,z]=fpoint(f,(i-1.5)*w/4,0),dx=Math.abs(f.tx)*w/8+Math.abs(f.nx)*d/2;
      const dz=Math.abs(f.tz)*w/8+Math.abs(f.nz)*d/2;
      contacts.push({x0:x-dx,x1:x+dx,z0:z-dz,z1:z+dz,i:-1});
    }
  }
  function cord(f,points,color,r=.0021){
    const path=new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a)));
    const g=new THREE.TubeGeometry(path,points.length*2,r,5,false);
    const {uv,position:p}=g.attributes,k=g.userData.hearthLight=[];
    for(let i=0;i<p.count;i++)k[i]=.78+.19*Math.sin(i*1.17)+.15*uv.getY(i);
    fput("fabric",g,f,0,base,0,color);
  }
  function parcel(f,y,w,d,h,tint,number,bow){
    const a=w/2,b=d/2,top=y+h,knot=(number%2?-.08:.06)*w,twine="#e7c897";
    // Folded kraft. The last blank part of the ledger supplies stained
    // paper fibres. Round the corners and pinch the stock under the strings.
    const wrap=new THREE.BoxGeometry(w,h,d,16,7,10);
    const {position:p,normal:n,uv}=wrap.attributes,dye=wrap.userData.hearthLight=[];
    const v=new THREE.Vector3(),q=v.clone(),radius=.006;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),t=p.getY(i),e=t+h/2;
      const corner=Math.min(a-Math.abs(x),b-Math.abs(z));
      const crease=Math.sin(x*131+e*67+number)*Math.cos(z*107-e*74);
      const tuck=Math.min(Math.abs(x-knot),Math.abs(z));
      v.set(x,t,z);
      q.set(Math.sign(x)*Math.min(Math.abs(x),a-radius),
        Math.sign(t)*Math.min(Math.abs(t),h/2-radius),Math.sign(z)*Math.min(Math.abs(z),b-radius));
      v.sub(q).normalize();
      const wrinkle=.0017*crease*Math.exp(-corner*24)-.0015*Math.exp(-tuck*120);
      v.multiplyScalar(radius+(e<.001||e>h-.001?0:wrinkle)).add(q);
      p.setXYZ(i,v.x,v.y,v.z);
      const fill=number===2?uv.getX(i):1-uv.getX(i);
      uv.setXY(i,.57+.322*fill,.367+.235*uv.getY(i));
      dye[i]=(.56+.45*Math.min(1,e*42))*(.96+.11*crease)*
        (1-.38*Math.exp(-tuck*135))*(n.getY(i)>.5&&!bow?.7:1);
    }
    wrap.computeVertexNormals();
    fput(paper,wrap,f,0,base+y+h/2,0,tint);
    // Fold the end flaps over one another. Keep the crease visible around
    // both ends even when the front is in shadow.
    for(const s of [-1,1]){
      const flap=new THREE.BufferGeometry(),verts=[],tex=[];
      for(const [u,t] of [[0,0],[.5,0],[.5,.28],[0,.7],[-.5,.28],[-.5,0]]){
        verts.push(s*(a+.00045+.002*t),h-.004-(h-.008)*t,-s*(d-.011)*u);
        tex.push(.75+.31*u,.58-.55*t);
      }
      flap.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));
      flap.setAttribute("uv",new THREE.Float32BufferAttribute(tex,2));
      flap.setIndex([0,2,1,0,3,2,0,4,3,0,5,4]);
      flap.userData.hearthLight=[1,.95,.83,.66,.84,1];flap.computeVertexNormals();
      fput(paper,flap,f,0,base+y,0,tint);
    }
    // The last turn of paper overlaps the front. Curl the lower lip,
    // leaving a narrow, irregular dark seam behind the turned edge.
    const fold=new THREE.PlaneGeometry(1,1,18,4);
    const {position:flap,uv:grain}=fold.attributes,lip=fold.userData.hearthLight=[];
    for(let i=0;i<flap.count;i++){
      const u=grain.getX(i),t=grain.getY(i),x=(u-.5)*(w-.013);
      const wave=.002*Math.sin(u*16+number)+.003*(u-.5);
      const tucked=Math.exp(-Math.abs(x-knot)*70);
      flap.setXYZ(i,x,(h*.47+wave)*(1-t)+(h-.007)*t,
        b+.0009+.0021*(1-t)**5*(1-tucked));
      grain.setXY(i,.56+.36*u,.08+.22*t);
      lip[i]=(.68+.32*Math.min(1,t*5))*(1-.22*tucked);
    }
    fold.computeVertexNormals();
    fput(paper,fold,f,0,base+y,0,tint);
    if(number!==2){
      // A dog-eared receipt tucked under the string, cropped from the
      // shopkeeper's own handwritten ledger.
      const slip=new THREE.PlaneGeometry(.116,.052,12,7);
      const {position:r,uv:t}=slip.attributes,shade=slip.userData.hearthLight=[];
      for(let i=0;i<r.count;i++){
        const a=t.getX(i),v=t.getY(i),x=r.getX(i);
        const turn=.007*(a*(1-v))**5;
        r.setXYZ(i,x,r.getY(i)+.083*x,.00045+turn);
        t.setXY(i,.062+.366*a,number===1?.47+.154*v:.795+.16*v);
        shade[i]=.94-.25*Math.exp(-Math.abs(x+.018)*137);
      }
      slip.computeVertexNormals();
      fput(paper,slip,f,knot+.018,base+y+h*.5,b+.003,"#fff1d2");
    }
    // Two independent strands pass under the folds and over the crown.
    for(const side of [true,false]){
      const r=side?b:a,lift=side?.003:.0016,front=side&&number!==2?.005:.0025;
      const path=[[-r+.006,y+.0019],[-r-.001,y+.007],[-r-.001,y+h*.5],
        [-r-.001,top-.006],[-r+.005,top+lift],[-r+.025,top+lift],
        [0,top+lift],[r-.025,top+lift],[r-.005,top+lift],[r+.0015,top-.004],
        [r+front,top-h*.22],[r+front,y+h*.5],[r+front,y+h*.22],
        [r+.0015,y+.007],[r-.006,y+.0019]];
      cord(f,path.map(([p,v])=>side?[knot,v,p]:[p,v,0]),twine);
    }
    if(!bow)return;
    for(const s of [-1,1]){
      const loop=[[0,.005,0],[.023,.018,.002],[.049,.013,.015],[.042,.007,.026],
        [.019,.006,.016],[0,.009,0],[.016,.007,-.009],[.035,.005,-.03],[.069,.003,-.044]];
      cord(f,loop.map(([x,v,z])=>[knot+s*x,top+v,z*s]),twine,.0017);
    }
    const hitch=new THREE.TorusGeometry(.004,.0025,5,9);
    fput("fabric",hitch,f,knot,base+top+.007,0,"#c49d6a",{ry:.63});
  }
  function upright(f,x,w,d,h,tile,tint){
    // The gilt panels use the very same 64-pixel strips as the shop shelves.
    const spine=new THREE.PlaneGeometry(w,h,10,8);
    const {position:p,uv}=spine.attributes,k=spine.userData.hearthLight=[];
    const levels=[1,.87,.842,.815,.52,.176,.148,.12,0];
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=levels[Math.floor(i/11)],theta=(u-.5)*Math.PI;
      const rib=v===.842||v===.148;
      p.setXYZ(i,w*.5*Math.sin(theta),v*h,Math.cos(theta)*(rib?.016:.014));
      uv.setXY(i,(tile*64+5+54*u)/512,1-(8+240*(1-v))/512);
      k[i]=(.56+.52*Math.cos(theta))*(v===0?.36:v===1?.65:rib?1.2:1);
    }
    spine.computeVertexNormals();
    fput(cloth,spine,f,x,base,d/2,"#fffaf1");
    for(const sign of [-1,1]){
      const g=new THREE.BoxGeometry(.004,h,d);
      const {uv:t}=g.attributes;
      for(let i=0;i<t.count;i++)t.setXY(i,.02+.71*t.getX(i),.02+.46*t.getY(i));
      fput(cloth,g,f,x+sign*(w/2-.002),base+h/2,0,tint);
    }
    // A recessed fore-edge must stay behind the spine's curved shoulders.
    const block=new THREE.BoxGeometry(w-.008,h-.008,d-.001);
    const {uv:t}=block.attributes;
    for(let i=0;i<t.count;i++)t.setXY(i,.762+.22*t.getX(i),.02+.96*t.getY(i));
    fput(cloth,block,f,x,base+h/2,.003,"#dfc49a");
    const band=new THREE.CircleGeometry(1,10,Math.PI,Math.PI);
    const end=band.attributes.position;
    for(let i=0;i<end.count;i++)end.setXYZ(i,w*.5*end.getX(i),0,-.014*end.getY(i));
    band.computeVertexNormals();
    fput("fabric",band,f,x,base+h,d/2,tint);
  }
  function volume(f){
    const w=.203,d=.267;
    contact(f,w*2,d);
    // Sewn signatures rise away from the gutter. One fore-edge is turned
    // back. Position the colour plate on the same surface to avoid floating.
    function page(side,u,v){
      const fold=.012*Math.sin(Math.PI*u**.62)+.014*(1-Math.exp(-26*u));
      const turn=side>0?.021*v**7*u**9:.008*(1-v)**9*u**6;
      return [side*(.001+u*w),.015+fold+.0025*Math.sin(7*v+u)*u+turn,(v-.5)*d];
    }
    for(const side of [-1,1]){
      const board=new THREE.BoxGeometry(w+.007,.005,d+.012);
      const {uv:t}=board.attributes;
      for(let i=0;i<t.count;i++)t.setXY(i,.011+.72*t.getX(i),.015+.47*t.getY(i));
      fput(cloth,board,f,side*(w+.007)/2,base+.0025,0,"#652f23");
      const sheet=new THREE.PlaneGeometry(1,1,24,20);
      const {position:p,uv}=sheet.attributes,k=sheet.userData.hearthLight=[];
      for(let i=0;i<p.count;i++){
        const a=uv.getX(i),v=1-uv.getY(i),u=side>0?a:1-a;
        p.setXYZ(i,...page(side,u,v));
        uv.setXY(i,(side>0?.503:.003)+.494*a,.994-.988*v);
        k[i]=(1-.72*Math.exp(-u*21))*(1-.11*u**6);
      }
      sheet.computeVertexNormals();fput(paper,sheet,f,0,base,0,"#fff0da");
      for(const edge of [-1,0,1]){
        const g=new THREE.PlaneGeometry(1,1,edge?24:20,12);
        const {position:q,uv:b}=g.attributes,shade=g.userData.hearthLight=[];
        for(let i=0;i<q.count;i++){
          const s=b.getX(i),a=b.getY(i),v=edge?(edge>0?1:0):(side>0?1-s:s);
          const u=edge?(side*edge>0?s:1-s):1,[x,y,z]=page(side,u,v);
          const seam=Math.round(a*12)%2;
          q.setXYZ(i,x*(1-.002*seam),.005+(y-.005)*a,z*(1-.003*seam));
          b.setXY(i,.765+.21*a,.04+.92*s);
          shade[i]=(.56+.44*a)*(seam?.77:1)*(.45+.55*Math.min(1,u*8));
        }
        g.computeVertexNormals();
        fput(cloth,g,f,0,base,0,"#f2d2a5");
      }
    }
    fbox("fabric",f,0,base+.0075,0,.0021,.015,d,"#40231a");
    const plate=new THREE.PlaneGeometry(1,1,19,14);
    const {position:p,uv}=plate.attributes,light=plate.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i),b=uv.getY(i);
      const [x,y,z]=page(1,.107+.79*a,.824-.6*b);
      p.setXYZ(i,x,y+.0013+.002*(a*b)**8,z);
      uv.setXY(i,.005+.49*a,.005+.49*b);
      light[i]=.85+.1*a;
    }
    plate.computeVertexNormals();
    fput(print,plate,f,0,base,0,"#fff1dc");
  }
  // Dry plane leaves carried in from Little Square. The mesh starts at
  // the broken end of the petiole and widens into an asymmetric, cupped
  // blade. Keep the square's branching vein texture but no live wind sway.
  function fallenLeaf(length,r){
    const lobed=r()<.67,phase=r()*6.28,tilt=.92*r()-.46,curl=.045+.135*r();
    const rows=[-.20,-.11,-.05,0,.055,.11,.17,.255,.31,.40,.51,.59,.66,.73,.815,.89,.95,1];
    const lobes=[0,0,0,0,.22,.37,.34,.52,.29,.37,.48,.30,.18,.23,.12,.095,.04,0];
    const ribs=[-1,-.54,-.042,0,.042,.54,1];
    const g=new THREE.PlaneGeometry(1,1,ribs.length-1,rows.length-1);
    const {position:p,uv}=g.attributes,k=g.userData.hearthLight=[];
    for(let j=0;j<rows.length;j++){
      const t=rows[j],vein=.04*Math.sin(phase+5*t),blade=Math.max(0,t);
      const width=lobed?lobes[j]:.265*Math.sin(Math.PI*blade)**.82;
      const sides=[.76+.25*r(),.77+.24*r()];
      for(let a=0;a<ribs.length;a++){
        const i=j*ribs.length+a,s=ribs[a],tip=Math.abs(s);
        const wave=Math.sin(18*t+phase+s);
        const spread=s*(.009+width*sides[s<0?0:1]*(1+.09*wave));
        const fold=Math.abs(spread)*(.24+tilt*s*.35+.09*Math.sin(18*t+phase));
        const y=fold+.042*(t-.31)**2+curl*blade**6+(tip===0?.003:0);
        const sweep=Math.abs(spread)*(.11+tilt*s*.082);
        p.setXYZ(i,length*(spread+vein),length*y,length*(t-.44+sweep));
        uv.setXY(i,.5+spread*.82,.045+.915*blade);
        // Dark, brittle edges and an elevated paler midrib.
        k[i]=(t<=0?.45:.62+.57*r())*(1-.51*tip**3)*(tip===0?1.42:1);
      }
    }
    return g;
  }
  function tornSlip(length,r){
    const g=new THREE.PlaneGeometry(1,1,9,6);
    const {position:p,uv}=g.attributes,k=g.userData.hearthLight=[];
    const start=.05+.18*r(),line=.08+.69*r(),crease=.28+.42*r();
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=uv.getY(i),turn=(u*v)**5;
      const tear=(1-v)**8*(r()*.115+.28*(1-u)**6);
      const y=.15*turn+.023*Math.abs(u-crease)+.018*(1-u)**6*v;
      p.setXYZ(i,length*(u-.5-.07*turn),length*y,length*(.5-v-tear)*.53);
      uv.setXY(i,start+.188*u,line+.107*(v+tear));
      k[i]=(.62+.3*r())*(1-.3*Math.exp(-Math.abs(u-crease)*20));
    }
    return g;
  }
  function windfall(){
    if(!BK.piazzaVine)piazzaTreeSurfaces();
    const colors=["#ab682f","#cc9344","#95512b","#998347","#745238","#b36031"];
    // Keep separate eddies at each jamb, with a shorter trail alongside
    // the returns. Reserve the complete swept radius before choosing yaw.
    function drift(f,edge,side,count,seed,slip){
      const r=rng32(seed),placed=[];
      for(let attempt=0;attempt<90&&placed.length<count;attempt++){
        const j=placed.length,isPaper=slip&&j===2;
        const length=j===0?.145:.067+.057*r(),radius=length*.67;
        const along=.035+radius+.50*r()**1.8,out=.08+radius+.30*r()**2;
        const [x,z]=fpoint(f,edge+side*along,out);
        if(placed.some(a=>Math.hypot(x-a.x,z-a.z)<a.radius+radius))continue;
        if(items.some(a=>!a.level&&x+radius>a.x0&&x-radius<a.x1&&z+radius>a.z0&&z-radius<a.z1))continue;
        const g=isPaper?tornSlip(length,r):fallenLeaf(length,r);
        g.computeBoundingBox();
        g.translate(0,-g.boundingBox.min.y,0);
        g.computeVertexNormals();
        const tint=isPaper?"#d9bb88":colors[Math.floor(r()*colors.length)],ry=6.283*r();
        put(isPaper?paper:"piazzaVine",g,x,base,z,tint,{ry});
        placed.push({x,z,radius,g,ry});
      }
      if(!placed.length)return;
      groups.push(placed);
      // The floor grid has a 14 cm pitch. Fit a soft elliptical footprint
      // to each whole cluster so it survives relighting without dark dots.
      const limit=(axis,s)=>s*Math.max(...placed.map(a=>s*a[axis]+a.radius));
      contacts.push({i:-1,type:"chips",x0:limit("x",-1),x1:limit("x",1),z0:limit("z",-1),z1:limit("z",1)});
    }
    for(const {f,bays} of layout[0].sides)for(const door of bays)if(door.door){
      const west=f.id==="-x";
      drift(f,door.u-door.width/2,-1,west?4:5,west?471:756,!west);
      drift(f,door.u+door.width/2,1,west?7:8,west?220:541,west);
    }
    drift(wall,-.51,-1,5,813,true);
    drift(wall,.65,1,4,104,false);
  }
  FerroOwners.grounded(()=>{
    const first=anchor(-.367,.145,-.082),row=anchor(-.028,.131,.029);
    contact(first,.307,.203);contact(row,.293,.218);
    parcel(first,0,.307,.203,.142,"#bc8f62",1,false);
    parcel(anchor(-.361,.145,.041),.145,.272,.194,.094,"#d8b382",2,true);
    let x=-.146;
    for(const [w,d,h,tile,tint] of [[.053,.209,.306,0,"#762f25"],[.059,.214,.301,1,"#412b23"],
      [.052,.203,.287,3,"#1d3441"],[.066,.218,.306,2,"#704332"],[.062,.204,.299,4,"#414028"]]){
      upright(row,x+w/2,w-.001,d,h,tile,tint);
      x+=w;
    }
    parcel(anchor(-.028,.139,-.064),.306,.315,.207,.093,"#d1aa78",3,true);
    volume(anchor(.404,.224,.29));
    windfall();
  });
  // Match by the native riser rather than the latest draw. The deck pass
  // paints its first tileContact stream after all room batches are built.
  const run=BK.entryTiles?.vellaraRanges?.find(r=>r.feet.some(p=>p.i===riser.i));
  if(run){
    run.feet.push(...contacts);
    run.windfall=vellaraWindfall(groups);
  }
}
