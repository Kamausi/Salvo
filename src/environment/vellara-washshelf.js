// The upper wash shelf in East Well Street. Its local origin sits on the
// top of the board, against the wall. +Z points into the bedroom.
function vellaraLinenShelf(put){
  const {sin,cos,PI,abs,min,max,exp}=Math;
  const wood="valeTimber",brass="metal",linen="vellaraDuck",glass="vellaraBottle";
  const trim="#b58846",oak="#90603d",yRail=-.143,zRail=.127;
  const bell=v=>exp(-v*v);
  function plank(x,y,z,w,h,d,tint){
    const g=new THREE.BoxGeometry(w,h,d,30,1,4);
    const {position:p,uv}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const X=p.getX(i)+x,Z=p.getZ(i)+z;
      // Turn the end grain away from the broad face.
      uv.setXY(i,.3+.68*p.getX(i)+.32*p.getZ(i),.6+.93*(p.getY(i)+p.getZ(i)));
      const foot=bell(max(0,abs(X+.234)-.15)/.034)*bell((Z-.106)/.084);
      const jar=bell((X-.118)/.05)*bell((Z-.106)/.051);
      const dish=bell((X-.31)/.08)*bell((Z-.102)/.062);
      light[i]=(.74+.35*min(1,Z/.143)+.035*sin(X*117))*(1-.46*foot-.72*jar-.59*dish);
    }
    put(wood,g,x,y,z,tint);
  }
  plank(0,-.015,.099,.984,.03,.198,oak);
  plank(0,-.034,.099,.957,.009,.185,"#6f4023");
  plank(0,-.008,.198,.974,.008,.005,"#ad794d");
  const rod=new THREE.CylinderGeometry(.011,.011,.908,14).rotateZ(PI/2);
  put(brass,rod,0,yRail,zRail,trim);
  for(const sign of [-1,1]){
    const x=sign*.422,outline=new THREE.Shape();
    outline.moveTo(0,-.29);outline.lineTo(.032,-.29);
    outline.bezierCurveTo(.061,-.28,.029,-.235,.092,-.198);
    outline.bezierCurveTo(.108,-.185,.149,-.204,.156,-.157);
    outline.bezierCurveTo(.173,-.126,.137,-.104,.183,-.072);
    outline.lineTo(.183,-.041);outline.lineTo(0,-.041);outline.closePath();
    const support=new THREE.ExtrudeGeometry(outline,{depth:.032,bevelThickness:.003,
      bevelSize:.003,bevelSegments:2,curveSegments:6}).translate(0,0,-.016).rotateY(-PI/2);
    put(wood,support,x,0,.003,"#805734");
    for(const dx of [-.022,.022]){
      const disk=new THREE.CylinderGeometry(.022,.022,.006,16).rotateZ(PI/2);
      put(brass,disk,x+dx,yRail,zRail,trim);
    }
    put(brass,new THREE.SphereGeometry(.018,12,8),x+sign*.032,yRail,zRail,"#bc9459");
  }

  // Follow the cloth from its short back hem, around the actual brass rail,
  // down the front to the selvedge. Reserve extra rows for woven bands.
  function towel(x,w,length,green){
    const rows=[],cols=36,phase=green?2.69:.13,back=length*.81,r=.013;
    for(let j=15;j>0;j--)rows.push([PI,j/15,0]);
    for(let j=0;j<=10;j++)rows.push([PI*(1-j/10),0,0]);
    for(let j=1;j<=26;j++)rows.push([0,j/26*.78,0]);
    for(const [t,ink] of [[.805,0],[.84,0],[.859,0],[.863,1],[.875,1],[.879,0],[.89,0],
      [.9,0],[.904,1],[.927,1],[.931,0],[.944,0],[.958,0],[.977,0],[.991,0],[1,0]])rows.push([0,t,ink]);
    const g=new THREE.PlaneGeometry(1,1,cols,rows.length-1);
    const {position:p,uv}=g.attributes,rgb=g.userData.roomRadiance=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const u=(i%(cols+1))/cols,[a,t,dye]=rows[Math.floor(i/(cols+1))];
      const edge=min(u,1-u),out=a===0,drop=out?length:back;
      const wave=sin(17*u+phase+1.6*t)+.43*cos(38*u-t*2)+.19*sin(64*u+phase+3*t);
      const pinch=bell((u-.31-.093*t)/.071),pleat=t*(.011*wave+.009*pinch);
      const hem=bell((t-.98)/.017)+bell(edge/.029);
      const X=x+w*(u-.5)*(1+.078*t)+t*.007*sin(3*u+phase+6*t);
      const y=yRail+r*sin(a)-t*(drop+.013*(u-.5)+.005*wave);
      const z=zRail+(r+.011*t+.001*hem*t)*cos(a)+pleat;
      p.setXYZ(i,X,y,z);
      const arc=back*(out?1:1-t)+r*(PI-a)+(out?length*t:0);
      uv.setXY(i,.14+.89*u*w,.96-.71*arc/(back+PI*r+length));
      const c=(.74+.27*t+.081*wave*t+.18*pinch*t-.18*hem)*(out?1:.82);
      if(green)rgb.set([c*(.32+.61*dye),c*(.52+.28*dye),c*(.51+.076*dye)],i*3);
      else rgb.set([c*(1-.48*dye),c*(.965-.875*dye),c*(.83-.784*dye)],i*3);
    }
    g.computeVertexNormals();
    put(linen,g,0,0,0,"#fff3da");
  }
  towel(-.111,.339,.512,false);
  towel(.228,.18,.381,true);


  // Round every outside corner before adding the small creases. The fold
  // flattens against the next layer so no edge of the stack floats.
  function rounded(m,x,y,z,w,h,d,r,tint,yaw,seed){
    const seg=seed?[18,4,9]:[6,5,6],size=[w,h,d];
    const g=new THREE.BoxGeometry(...size,...seg),{position:p,normal:n,uv}=g.attributes;
    const light=g.userData.hearthLight=new Float32Array(p.count);
    const q=new THREE.Vector3(),v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      q.fromBufferAttribute(p,i);
      const axis=n.getX(i)?0:n.getY(i)?1:2;
      for(let j=0;j<3;j++){
        const k=Math.round((q.getComponent(j)/size[j]+.5)*seg[j]);
        const t=k===0?-1:k===seg[j]?1:0;
        q.setComponent(j,(t?.5*t:(k-1)/(seg[j]-2)-.5)*(size[j]-2*r));
        v.setComponent(j,t);
      }
      v.normalize();
      q.addScaledVector(v,r);
      const a=q.x/w,b=q.z/d,fluff=seed?.0016*sin(27*a+seed)*sin(16*b+seed):0;
      q.y+=fluff*(1-abs(2*q.y/h));
      q.z+=fluff;
      p.setXYZ(i,q.x,q.y,q.z);
      n.setXYZ(i,v.x,v.y,v.z);
      uv.setXY(i,.5+.87*(axis===0?q.z:q.x),.61+.9*(axis===1?q.z:q.y));
      light[i]=.81+.26*q.y/h+.12*b+fluff*61;
    }
    put(m,g.rotateY(yaw),x,y+h/2,z,tint);
  }
  for(let i=0;i<3;i++){
    const x=-.239+.005*sin(i*4),yaw=.054*sin(i*3.7+.8),z=.101-.004*i;
    for(let j=0;j<2;j++)
      rounded(linen,x+.002*j,.041*i+.0205*j,z,.316-.008*j,.0205,.159,.009,
        i===1?"#dec7a5":"#ffeacc",yaw,1+i*7+j);
  }

  // Tempered amber glass, a dark stopper and a two-piece enamel soap dish.
  function turned(x,z,tint,profile){
    const g=new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a,b)),24);
    const shade=g.userData.hearthLight=new Float32Array(g.attributes.position.count);
    for(let i=0;i<shade.length;i++)shade[i]=profile[i%profile.length][2]??1;
    put(glass,g,x,0,z,tint);
  }
  turned(.118,.106,"#a06023",[[.001,0,.45],[.036,0,.43],[.041,.003,.78],[.044,.011],
    [.044,.13],[.043,.143],[.04,.15],[.035,.156],[.019,.163],[.017,.168],[.017,.189],
    [.022,.19],[.023,.193],[.023,.2],[.021,.202],[.014,.202,.42],[.014,.173,.2]]);
  turned(.118,.106,"#44240d",[[.013,.178],[.014,.204],[.02,.205],[.02,.209],[.018,.214],[.001,.214]]);
  rounded(glass,.31,0,.103,.153,.058,.108,.011,"#ffe4b8",-.104,0);
  rounded(brass,.31,.058,.103,.155,.004,.113,.0014,trim,-.104,0);
  rounded(glass,.31,.062,.103,.156,.024,.114,.01,"#ffeac5",-.104,0);
  turned(.31,.103,"#ffeac5",[[.009,.086],[.007,.09],[.013,.097],[.012,.102],[.005,.106],[.001,.106]]);
}

// Each fitting belongs to its wall. The regulator is over the void and the shelf
// projects less than the boots. Bakers’ Row has two mounts in each bedroom.
function vellaraLandingFixtures(room,storey,items){
  if(room.id===10||room.id===11)return vellaraBakersRooms(room,storey);
  const clock=room.id===4;
  if(!(clock||room.id===13)||!storey)return;
  const boots=items.find(p=>p.level===1&&p.type==="boots");
  const side=storey.sides.find(s=>s.f.id==="+z");
  if(!boots||!side||(!clock&&boots.f.id!==side.f.id))return;
  const {f}=side,u=clock?.118:boots.u-.19,y=storey.floor+(clock?1.87:1.526);
  const width=clock?.56:1.01,cy=clock?y:y-.238,height=clock?1.09:.932;
  const wall=vellaraBacking(room,f,u,cy,width,height);
  if(!wall||side.bays.some(p=>Math.abs(p.u-u)<(p.width+width)/2+.12))return;
  if(!clock){
    freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
    vellaraBottleMaterial();
  }
  const emit=(key,g,x,h,z,c)=>fput(key,g,f,u+x,y+h,z,c);
  FerroOwners.withId(wall.i+1,()=>clock?vellaraRegulator(emit):vellaraLinenShelf(emit));
}
