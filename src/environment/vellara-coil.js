// Spare manila line. Five bights hang from a turned oak peg.
// Local dimensions in metres, Y above the gallery floor and Z off the wall.
function vellaraCoil(f,u,floor,east){
  const r=rng32(east?715251:715252),tau=Math.PI*2,m=east?-1:1;
  const put=(mat,g,x,h,z,c,o)=>fput(mat,g,f,u+x,floor+h,z,c,o);
  const oak="valeTimber",metal=vellaraAlloy(),h=2.147,turn={rx:tau/4};
  fbox(oak,f,u,floor+h,.014,.095,.27,.019,"#865534",{tu:.68});
  fbox("wood",f,u,floor+h,.023,.079,.252,.006,"#704725",{tu:.75});
  for(const side of [-1,1]){
    const y=h+.106*side;
    put(metal,new THREE.CylinderGeometry(.015,.016,.004,12),0,y,.027,"#49392e",turn);
    put(metal,new THREE.CylinderGeometry(.007,.01,.008,6),0,y,.031,"#946341",turn);
  }
  // The turned lip keeps the last wrap on the peg. A dark iron ferrule
  // and end grain interrupt the more polished sides of the neck.
  const profile=[[.04,.024],[.04,.027],[.034,.03],[.034,.114],[.045,.119],
    [.046,.129],[.042,.134],[.032,.135],[.032,.133],[.001,.133]];
  put(oak,new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),20),0,h,0,"#bd8250",turn);
  put(metal,new THREE.CylinderGeometry(.0464,.0464,.006,20,true),0,h,.124,"#6c5138",turn);
  put("wood",new THREE.CylinderGeometry(.0318,.032,.006,20),0,h,.131,"#946039",turn);

  // Three raised crowns and recessed, shaded seams per cross section.
  // Transport each section along the curve in whole turns so the last
  // ring stitches directly to the first without a normal split.
  function line(points,steps,turns,radius,color,closed=true){
    const curve=new THREE.CatmullRomCurve3(points,closed);
    const frame=curve.computeFrenetFrames(steps,closed),path=curve.getSpacedPoints(steps);
    const g=new THREE.BufferGeometry(),pos=[],uv=[],ix=[],shade=g.userData.hearthLight=[];
    const phase=r()*tau,rings=closed?steps:steps+1;
    for(let i=0;i<rings;i++){
      const t=i/steps,p=path[i],lay=phase+tau*t*turns;
      const age=(.78+.25*Math.min(1,p.z/.1))*(.98+.05*Math.sin(t*31));
      for(let j=0;j<9;j++){
        const a=lay+j*tau/9,crown=j%3!==0;
        const d=radius*(crown?1:.66)*(.96+.08*r());
        const v=p.clone().addScaledVector(frame.normals[i],d*Math.cos(a))
          .addScaledVector(frame.binormals[i],d*Math.sin(a));
        pos.push(v.x,v.y,v.z);
        // Fold the grain on itself along the lay to stay within the tile.
        uv.push(Math.sin(j*tau/9)*.39+.5,.08+.84*Math.abs(1-2*(t*4%1)));
        shade.push(age*(crown?(j%3===1?1.21:.99):.44)*(.88+.24*r()));
        if(i===steps)continue;
        const a0=i*9,b0=((i+1)%rings)*9,k=(j+1)%9;
        ix.push(a0+j,a0+k,b0+j,a0+k,b0+k,b0+j);
      }
    }
    g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(ix);g.computeVertexNormals();
    put(oak,g,0,0,0,color);
  }
  const v=(x,y,z)=>new THREE.Vector3(m*x,y,z);
  const tie=1.995,hemp=["#d2aa72","#edcc8f","#dab379","#ffe2aa","#edc883"];
  for(let i=0;i<5;i++){
    const z=.038+i*.0175,low=(east?1.525:1.47)-i*.065-(i===4?.123:0);
    const w=.096+i*.017+(east?.006:0),s=.027*(r()-.35);
    const bight=[v(0,h+.043,z)];
    for(const side of [1,-1]){
      const leg=[v(side*.031,h+.031,z),v(side*.043,h,z),v(side*.039,h-.05,z),
        v(side*.019,tie,z),v(side*(.041+i*.003),tie-.104,z),
        v(side*(.8*w+r()*.016)+s,tie-.24,z+r()*.006),
        v(side*w+s,low+.166,z+r()*.008),v(side*.78*w+s,low+.064,z),
        v(side*.4*w+s,low+.014,z)];
      if(side>0)bight.push(...leg,v(s,low,z));
      else bight.push(...leg.reverse());
    }
    line(bight,112,Math.round((tie-low+.25)*11),.0094,hemp[i]);
  }
  // A narrower seizing wraps behind the bundle and exits on its front.
  const binding=[];
  const wrap=x=>Math.sign(x)*Math.abs(x)**.56;
  for(let i=0;i<=48;i++){
    const a=i*tau/16;
    binding.push(v(.033*wrap(Math.sin(a)),tie+.015-i*.00064,.072+.049*wrap(Math.cos(a))));
  }
  binding.push(v(.023,tie-.028,.114),v(.044,tie-.077,.114),
    v(.051,tie-.164,.121),v(.059,tie-.232,.118));
  line(binding,68,7,.0055,"#fae0a5",false);
  const end=binding[binding.length-1];
  for(let i=0;i<9;i++){
    const split=end.clone().add(v((r()-.5)*.029,-.034-.03*r(),(r()-.5)*.022));
    const kink=end.clone().lerp(split,.52).add(v(.004,.003,(r()-.5)*.01));
    const fibre=new THREE.CatmullRomCurve3([end,kink,split]);
    put("plain",new THREE.TubeGeometry(fibre,5,.001+r()*.0008,4),0,0,0,
      ["#a67a47","#cba46b","#7e5e38"][i%3]);
  }
}
