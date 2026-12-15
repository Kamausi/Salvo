// The two upper rooms on Bakers’ Row share a floor plan. Each household
// has one hanging beside the lamp and one on the blind wall over the stairs.
// Local X runs right along the plaster, Y up and Z towards the viewer.
const vellaraBakersRooms=(()=>{
  const {PI,cos,sin,abs}=Math;
  const timber="valeTimber",metal="metal",plain="plain";
  const walnut="#905638",dark="#533020",honey="#ce9051",ebony="#37251e";
  const brass="#d5a756",bronze="#876035",ivory="#ffedc9",blue="#264760";

  function joinery(put){
    // Run the cut across the narrow edge, including each return.
    function plank(x,y,z,w,h,d,c=walnut,m=timber){
      const bevel=m===timber&&Math.max(w,h)>.41?Math.min(.0035,d*.16,h*.22):0;
      const size=[w,h,d],cuts=size.map(v=>bevel?2+Math.ceil(v/.19):1);
      const g=new THREE.BoxGeometry(w,h,d,...cuts),{position:p,normal:n,uv}=g.attributes;
      const light=g.userData.hearthLight=[],q=new THREE.Vector3(),rim=q.clone();
      for(let i=0;i<p.count;i++){
        q.fromBufferAttribute(p,i);
        const face=abs(n.getX(i))>.5?0:abs(n.getY(i))>.5?1:2;
        // Ease the outside corners. Shadow gathers under the lip and
        // inside the rebate, leaving a polished line at the front edge.
        if(bevel){
          for(let k=0;k<3;k++){
            const j=Math.round((q.getComponent(k)/size[k]+.5)*cuts[k]);
            const end=j===0?-1:j===cuts[k]?1:0;
            rim.setComponent(k,end);
            q.setComponent(k,(size[k]-2*bevel)*(end?end*.5:(j-1)/(cuts[k]-2)-.5));
          }
          rim.normalize();
          q.addScaledVector(rim,bevel);
          p.setXYZ(i,q.x,q.y,q.z);
          n.setXYZ(i,rim.x,rim.y,rim.z);
        }
        const a=(face===0?q.z:q.x)+x,b=(face===1?q.z:q.y)+y;
        uv.setXY(i,.24+(w>h?b:a)*1.14,.48+(w>h?a:b)*1.3);
        const rub=bevel&&rim.z>0&&rim.z<.9?1.27:1;
        const depth=d>.11?.57+.47*(q.z/d+.5):1;
        const shade=h>.43?.54+.46*cos(PI*q.y/h):1;
        light.push(rub*depth*shade);
      }
      put(m,g,x,y,z,c);
    }
    function disc(x,y,z,r,d,c,m=metal,n=12){
      put(m,new THREE.CylinderGeometry(r,r,d,n).rotateX(PI/2),x,y,z,c);
    }
    function line(m,c,r,points,segments=12){
      const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
      put(m,new THREE.TubeGeometry(path,segments,r,6),0,0,0,c);
    }
    // Lathe with a local shadow value at each profile step.
    function turn(profile,n){
      const g=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),n);
      const light=g.userData.hearthLight=[];
      for(let i=0;i<g.attributes.position.count;i++)light.push(profile[i%profile.length][2]??1);
      return g;
    }
    return {put,plank,disc,line,turn};
  }

  // A plate rail over the flight. Each foot bears against the planking.
  // The rim rests on the ledge behind its gallery of brass balusters.
  function china({put,plank,disc,turn}){
    vellaraCounterMaterials();
    const glaze=vellaraWashMaterial();
    const chalk="#fff8eb";
    for(let i=-7;i<=7;i++)
      plank(.137*i,.055,.011,.135,.473,.022,i%2?"#784832":"#693b29");
    for(const s of [-1,1]){
      const x=s*1.033;
      plank(x,.036,.056,.04,.514,.112);
      plank(x,.036,.115,.029,.523,.01,honey);
      // A shaped bracket and the pegs anchoring it to the wall.
      const profile=new THREE.Shape();
      profile.moveTo(0,-.221);profile.lineTo(.142,-.221);
      profile.bezierCurveTo(.145,-.29,.062,-.262,.062,-.34);
      profile.bezierCurveTo(.062,-.403,.028,-.334,.028,-.441);
      profile.lineTo(0,-.441);profile.closePath();
      const g=new THREE.ExtrudeGeometry(profile,{depth:.036,curveSegments:6,
        bevelSize:.002,bevelThickness:.002,bevelSegments:1}).translate(0,0,-.018).rotateY(-PI/2);
      put(timber,g,x*.89,0,.003,walnut);
      for(const y of [-.151,.236]){
        disc(x,y,.122,.014,.006,bronze);
        disc(x,y,.127,.007,.006,brass);
      }
    }
    for(const [h,w,d,y,c] of [[.044,2.164,.16,-.195,walnut],[.011,2.17,.164,-.189,honey],
      [.026,2.099,.128,-.23,dark],[.051,2.129,.126,.316,walnut],
      [.01,2.138,.136,.301,honey],[.014,2.176,.148,.346,dark],
      [.023,2.19,.155,.364,walnut]])plank(0,y,d/2,w,h,d,c);

    // Reuse the cobalt transfer from the local spring house. Crop to the
    // central flower on the small dishes and to the full sun on the platters.
    const sizes=[.122,.15,.191,.16,.136,.148],gaps=[.042,.021,.046,.032,.031];
    let edge=-.993;
    for(const [i,r] of sizes.entries()){
      const x=edge+r,h=-.173+r;
      edge+=r*2+(gaps[i]||0);
      const g=turn([[.001,.034,.58],[.46,0,.55],[.52,0,.46],[.54,.047,.69],
        [.76,.074],[.97,.165],[1,.193],[1,.211,1.15],[.983,.223,1.15],
        [.915,.216],[.706,.142,.87],[.57,.12,.78],[.001,.118,.92]],48);
      g.rotateX(PI/2);
      const {position:p,uv}=g.attributes,scale=[133,65,151,124,72,149][i];
      for(let j=0;j<p.count;j++)
        uv.setXY(j,(256+scale*p.getX(j))/512,1-(192-scale*p.getY(j))/512);
      put(glaze,g.scale(r,r,r),x,h,.022,i%3===1?"#fee2b3":chalk);
      for(const [scale,z,tone] of [[.948,.223,blue],[.881,.21,i%2?blue:honey]])
        put("vellaraBottle",new THREE.TorusGeometry(scale*r,.0023,5,48),x,h,.022+r*z,tone);
    }
    put(metal,new THREE.CylinderGeometry(.006,.006,2.04,12).rotateZ(PI/2),0,-.098,.114,brass);
    for(let i=-3;i<=3;i++){
      const x=i*.325;
      put(metal,turn([[.013,0],[.014,.009],[.008,.011],[.006,.065],
        [.011,.069],[.011,.081],[.006,.083]],10),x,-.173,.114,bronze);
      put(metal,new THREE.SphereGeometry(.011,10,7),x,-.087,.114,brass);
    }
  }

  // East house. The hub covers a screwed backplate. Turn each spoke
  // separately so that the grain continues through the rim to the grip.
  function helm({put,disc,turn}){
    const n=96;
    disc(0,0,.013,.185,.026,dark,timber,48);
    disc(0,0,.045,.108,.04,bronze,metal,48);
    const rim=turn([[.439,.031],[.45,.021,.72],[.512,.021],[.525,.029],
      [.53,.043],[.53,.101],[.524,.11,1.3],[.513,.115],[.45,.115],
      [.441,.108,.74],[.436,.096],[.436,.041,.57],[.439,.031]],n).rotateX(PI/2);
    const {position:p,uv}=rim.attributes;
    for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)+.32,p.getY(i)+p.getZ(i)*.61);
    put(timber,rim,0,0,0,"#c98348");
    for(const [r,b,c] of [[.51,.006,brass],[.46,.003,bronze],[.465,.002,honey]])
      put(metal,new THREE.TorusGeometry(r,b,5,n),0,0,.115,c);
    const spoke=turn([[.032,.092],[.033,.151],[.034,.165,1.2],[.023,.172,.7],
      [.02,.188],[.025,.205],[.022,.219],[.016,.229,.62],[.018,.246],
      [.03,.289],[.028,.31],[.018,.343],[.015,.375,.66],[.024,.393],
      [.028,.419],[.033,.424],[.032,.448]],12);
    const grip=turn([[.03,.52],[.031,.543,1.3],[.021,.556,.63],[.026,.572],
      [.03,.589],[.028,.641],[.024,.657],[.019,.664,.65],[.021,.67],
      [.021,.677],[.015,.681],[.002,.681]],16);
    for(let i=0;i<8;i++){
      const a=PI*(i*.25+.026),x=-sin(a),y=cos(a);
      put(timber,spoke.clone().rotateZ(a),0,0,.067,i%2?"#d7954d":"#be7645");
      put(timber,grip.clone().rotateZ(a),0,0,.067,i===0?"#efc983":honey);
      for(const r of [.151,.409,.539])
        put(metal,new THREE.CylinderGeometry(.034,.034,.011,16).rotateZ(a),x*r,y*r,.067,brass);
      disc(.486*x,.486*y,.119,.012,.009,bronze);
      disc(.486*x,.486*y,.125,.008,.005,brass);
      disc(.094*x,.094*y,.142,.012,.012,bronze,metal,6);
    }
    const hub=turn([[.127,0],[.134,.009],[.134,.089],[.139,.1,.71],[.136,.113],
      [.129,.119],[.121,.123],[.078,.123],[.067,.136],[.065,.155],
      [.06,.161],[.001,.161]],48);
    put(metal,hub.rotateX(PI/2),0,0,.014,brass);
    for(const r of [.073,.119])
      put(metal,new THREE.TorusGeometry(r,.0027,5,48),0,0,.138,bronze);
    disc(0,0,.18,.044,.023,bronze,metal,8);
    disc(0,0,.195,.027,.015,brass);
  }

  // A six-string guitar and a frame drum in the west room. The nut
  // and saddle are 650 mm apart. The twelfth fret falls at the body joint.
  function music({put,plank,disc,line}){
    const maple="#ffd28a",mahogany="#874424";
    plank(0,.386,.015,1.25,.162,.03,dark);
    plank(0,.386,.031,1.218,.135,.009,walnut);
    for(const y of [.304,.465]){
      plank(0,y,.028,1.287,.024,.056,mahogany);
      plank(0,y,.057,1.291,.009,.006,honey);
    }
    for(const x of [-.562,-.161,.562]){
      disc(x,.388,.038,.017,.006,bronze);
      disc(x,.388,.044,.01,.009,brass,metal,6);
    }
    // Two padded prongs bear on the flared shoulders of the peg head.
    const X=.256;
    for(const s of [-1,1]){
      const x=X+s*.035;
      disc(x,.342,.087,.008,.105,bronze);
      disc(x,.342,.125,.011,.046,ebony,plain);
      disc(x,.342,.151,.014,.009,brass);
    }
    const outline=new THREE.Shape();
    outline.moveTo(0,.027);
    for(const s of [1,-1]){
      const curves=[[0,.027,.114,.027,.149,-.03,.149,-.091],
        [.149,-.091,.149,-.143,.117,-.15,.117,-.196],
        [.117,-.196,.117,-.245,.188,-.263,.188,-.351],
        [.188,-.351,.188,-.459,.112,-.491,0,-.491]];
      if(s<0)curves.reverse();
      for(const a of curves){
        if(s>0)outline.bezierCurveTo(...a.slice(2));
        else outline.bezierCurveTo(-a[4],a[5],-a[2],a[3],-a[0],a[1]);
      }
    }
    outline.closePath();
    function soundbox(z,depth,tint,scale=1){
      const g=new THREE.ExtrudeGeometry(outline,{depth,bevelEnabled:false,curveSegments:14});
      const {position:p,normal:n,uv}=g.attributes;
      // Orient the fine grain along the two halves of the soundboard.
      for(let i=0;i<p.count;i++){
        const side=abs(n.getZ(i))<.5;
        uv.setXY(i,.56+(side?p.getZ(i):p.getX(i))*1.4,
          .8+p.getY(i)*1.26+(side?p.getX(i):0));
      }
      g.translate(0,.23,0).scale(scale,scale,1).translate(0,-.23,0);
      if(tint===maple){
        const light=g.userData.hearthLight=[];
        for(let i=0;i<p.count;i++){
          const r=Math.hypot(p.getX(i),p.getY(i)+.144);
          const edge=Math.min(1,Math.max(0,(r-.042)*31));
          light.push(1.28+.7*edge);
        }
      }
      put(timber,g,X,0,z,tint);
    }
    soundbox(.014,.005,dark);
    const hole=new THREE.Path();
    hole.absarc(0,-.144,.044,0,2*PI);
    outline.holes.push(hole);
    soundbox(.019,.092,mahogany);
    soundbox(.111,.003,ebony);
    soundbox(.114,.002,ivory,.985);
    soundbox(.116,.003,maple,.965);
    disc(X,-.144,.021,.051,.003,"#211410",plain,36);
    for(const [radius,w,c] of [[.043,.003,ebony],[.047,.001,ebony],[.049,.008,dark],
      [.051,.003,"#b66a3a"],[.059,.0014,mahogany],[.062,.001,ebony]])
      put(plain,new THREE.RingGeometry(radius,radius+w,60),X,-.144,radius===.051?.1198:.1194,c);
    for(let i=0;i<24;i++)
      put(plain,new THREE.RingGeometry(.05,.056,3,1,i*PI/12,.041),X,-.144,.1201,ivory);
    plank(X,.186,.101,.052,.335,.036,mahogany);
    plank(X,.134,.122,.055,.435,.007,ebony,plain);
    plank(X,.352,.126,.058,.005,.01,ivory,plain);
    for(let i=1;i<=18;i++){
      const y=.352-.65*(1-2**(-i/12));
      plank(X,y,.126,.054,.0015,.0017,"#e4c88a",metal);
    }
    plank(X,-.298,.123,.175,.029,.008,dark);
    plank(X,-.298,.13,.076,.005,.007,ivory,plain);

    for(const s of [-1,1]){
      plank(X+s*.033,.426,.106,.012,.138,.028,mahogany);
      for(let j=0;j<3;j++){
        const y=.387+j*.035;
        put(metal,new THREE.CylinderGeometry(.005,.005,.045,10).rotateZ(PI/2),
          X+s*.033,y,.109,brass);
        put(plain,new THREE.SphereGeometry(.011,10,6).scale(.76,1,.55).rotateX(.67*j),
          X+s*.055,y,.109,ivory);
        disc(X+s*.022,y,.12,.005,.01,bronze);
        const a=s*(.005+.009*j);
        line(metal,j===0?ivory:brass,.00068,
          [[X+s*(.005+.011*j),-.298,.134],[X+a,.352,.132]],1);
        line(metal,brass,.00062,[[X+a,.352,.132],[X+s*.022,y,.123]],1);
      }
    }
    plank(X,.426,.106,.019,.138,.028,mahogany);
    plank(X,.36,.106,.078,.021,.028,mahogany);
    plank(X,.486,.106,.078,.019,.028,mahogany);
    disc(X,.488,.106,.013,.029,honey,timber);

    // A hide frame drum hanging by its leather loop and paired jingles.
    const dx=-.351;
    disc(dx,.392,.068,.009,.073,bronze);
    disc(dx,.392,.107,.016,.008,brass);
    line(timber,mahogany,.005,[[dx-.069,.304,.062],[dx-.009,.393,.059],
      [dx+.009,.393,.059],[dx+.069,.304,.062]]);
    const hoop=new THREE.CylinderGeometry(.153,.153,.064,48,1,true).rotateX(PI/2);
    put(timber,hoop,dx,.167,.062,honey);
    for(const z of [.03,.094])put(timber,new THREE.TorusGeometry(.152,.007,6,48),dx,.167,z,dark);
    const skin=new THREE.CircleGeometry(.152,48);
    const {uv}=skin.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,.24+.44*uv.getX(i),.29+.69*uv.getY(i));
    put("vellaraDuck",skin,dx,.167,.094,ivory);
    for(let i=0;i<10;i++){
      const a=i*PI/5;
      for(const z of [.061,.069])
        disc(dx+.153*cos(a),.167+.153*sin(a),z,.022,.005,i%2?brass:bronze);
      disc(dx+.141*cos(a),.167+.141*sin(a),.096,.003,.004,bronze);
    }
  }

  // The gulf chart is the same survey held in the bell tower. Hung open
  // on weighted rollers, it keeps a memory of the two folds in the paper.
  function chart({put,disc,line}){
    freightMaterial("vellaraTidePaper",2048,1024,vellaraTidePrint,0,0,.8);
    const w=.971,h=1.3,a=-.14;
    const g=new THREE.PlaneGeometry(w,h,40,52);
    const {position:p,uv}=g.attributes,light=g.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const x=uv.getX(i),y=uv.getY(i),v=sin(PI*y);
      const crease=Math.exp(-1800*(x-.5)**2);
      const roll=.01*sin(13*x+5*y)+.0038*sin(47*x-3*y);
      p.setZ(i,.03+v*(roll+.011*crease+.007*sin(PI*x)*cos(4*PI*y)));
      uv.setXY(i,(5+758*x)/2048,(5+1014*y)/1024);
      light.push((1-.15*crease+.92*roll)*(1-.28*(2*y-1)**14));
    }
    g.computeVertexNormals();
    put("vellaraTidePaper",g,a,0,0,"#fffbec");
    const rear=g.clone();
    for(let i=0;i<rear.index.count;i+=3){
      const arr=rear.index.array;
      [arr[i],arr[i+1]]=[arr[i+1],arr[i]];
    }
    rear.computeVertexNormals();
    put(plain,rear,a,0,-.001,"#b19b73");
    for(const side of [-1,1]){
      const y=h*side/2;
      put(timber,new THREE.CylinderGeometry(.022,.022,w+.126,16).rotateZ(PI/2),a,y,.03,walnut);
      for(const s of [-1,1]){
        const x=a+(w*.5+.036)*s;
        put(metal,new THREE.CylinderGeometry(.024,.024,.029,16).rotateZ(PI/2),x,y,.03,brass);
        put(timber,new THREE.SphereGeometry(.027,14,9),x+s*.04,y,.03,dark);
      }
    }
    disc(a,h*.5+.189,.017,.008,.034,bronze);
    disc(a,h*.5+.189,.036,.014,.007,brass);
    line(timber,honey,.004,[[a-.519,.667,.03],[a-.012,.84,.019],
      [a+.012,.84,.019],[a+.519,.667,.03]],24);

    // Large brass dividers, with the legs opening either side of the pivot.
    const x=.574,y=.256;
    disc(x,y,.028,.013,.056,bronze);
    for(const s of [1,-1]){
      const angle=.354*s;
      put(metal,new THREE.BoxGeometry(.022,.285,.016).translate(0,-.1425,0).rotateZ(angle),
        x,y,.037+s*.009,brass);
      put(metal,new THREE.ConeGeometry(.012,.169,8).rotateZ(PI).translate(0,-.365,0).rotateZ(angle),
        x,y,.037+s*.009,"#c4c3b7");
    }
    disc(x,y,.039,.028,.042,brass);
    disc(x,y,.065,.011,.011,bronze,metal,6);
  }

  // Beside the bed the plaited hat hangs by its inner band. The folded
  // square on the neighbouring peg is cut from the Market Street stock.
  function summer({put,plank,turn,disc,line},west){
    const hand=west?1:-1;
    const band=west?"#6a2922":"#1c3b50",edge=west?"#b05732":"#396582";
    const straw=west?"#ffce80":"#ffde9a",cotton="vellaraDuck";
    const shade=west?walnut:"#6a4832";
    plank(0,0,.019,1.224,.092,.038,shade);
    for(const s of [-1,1]){
      plank(0,.041*s,.039,1.237,.011,.009,honey);
      plank(0,.03*s,.039,1.212,.004,.004,dark);
      disc(.58*s,0,.04,.009,.005,brass);
      plank(.58*s,0,.043,.011,.002,.001,bronze,metal);
    }
    for(const x of [-.456,-.155,.156,.456]){
      const at=x*hand;
      disc(at,0,.042,.025,.009,bronze);
      disc(at,0,.048,.018,.008,brass);
      line(metal,brass,.0065,[[at,0,.047],[at,-.027,.073],
        [at,-.022,.101],[at,.017,.115]],15);
      put(metal,new THREE.SphereGeometry(.011,12,8),at,.017,.115,brass);
    }
    // The oval has a soft rolled edge and an asymmetric downhill dip.
    // Lay the cotton coordinates around the crown. Small ridges pick up
    // the light across each successive turn of the straw.
    const x=.456*hand,y=-.103,phi=west?.155:-.21;
    const brim=west?.171:.198,top=west?.087:.094;
    function ring(profile,tint,textile,braid){
      const g=turn(profile,56).rotateX(PI/2),{position:p,uv}=g.attributes;
      const light=g.userData.hearthLight;
      let length=0;
      const dist=profile.map(([r,h],j)=>{
        if(j)length+=Math.hypot(r-profile[j-1][0],h-profile[j-1][1]);
        return length;
      });
      for(let i=0;i<p.count;i++){
        const t=uv.getX(i),j=i%profile.length,[r,h]=profile[j];
        const a=2*PI*t,crown=Math.min(1,Math.max(0,(r-.105)/.068));
        const gap=(.006*sin(2*a+phi)+.004*cos(3*a))*crown;
        const ripple=braid?.00058*cos(2*PI*dist[j]/.0055):0;
        const k=1+.01*cos(4*a+.19)+.013*sin(2*a);
        const dent=west?0:.012*Math.max(0,(h-.095)/.043)*sin(a)**2;
        p.setXYZ(i,p.getX(i)*k*.91,p.getY(i)*k*1.07,h+gap+ripple-dent);
        if(textile)uv.setXY(i,t*1.23,.41+dist[j]*1.72);
        if(braid)light[i]*=(.93+.11*cos(2*PI*dist[j]/.0055))*(.95+.048*sin(a*15+6*h));
      }
      g.computeVertexNormals();
      const n=g.attributes.normal,v=new THREE.Vector3(),q=v.clone();
      for(let j=0;j<profile.length;j++){
        const k=n.count-profile.length+j;
        v.fromBufferAttribute(n,j).add(q.fromBufferAttribute(n,k)).normalize();
        n.setXYZ(j,v.x,v.y,v.z);n.setXYZ(k,v.x,v.y,v.z);
      }
      put(textile?cotton:plain,g.rotateZ(phi),x,y,0,tint);
    }
    const crown=[[.099,.052,.47],[brim-.006,.053,.7],[brim,.056,.91],
      [brim,.059,1.13],[brim-.004,.061,1.12]];
    const run=(r1,z1,num)=>{
      const [r0,z0]=crown.at(-1);
      for(let j=1;j<=num;j++)crown.push([r0+(r1-r0)*j/num,z0+(z1-z0)*j/num,.97]);
    };
    run(.102,.065,31);
    crown.push([.10,.068,.67],[.099,.074,.69]);
    run(top,.148,33);
    crown.push([top-.002,.154,1.13],[top-.009,.157,1.24]);
    run(.002,.158,35);
    crown.push([0,.158]);
    ring(crown,straw,true,true);
    ring([[brim-.001,.054],[brim+.001,.056],[brim+.001,.06],[brim-.005,.062]],
      west?"#a97437":band,false,false);
    ring([[.101,.069],[.101,.072],[top+.009,.104],[top+.008,.107]],band,true,false);
    ring([[.1017,.072],[.1016,.075]],edge,false,false);
    // Both tails lie over the band where the knot joins it to the brim.
    const knot=x-.091*hand;
    for(const s of [-1,1]){
      const bow=new THREE.SphereGeometry(.017,12,7).scale(.73,1.77,1).rotateZ(.3*s);
      put(plain,bow,knot,y+s*.027,.086,edge);
    }
    put(plain,new THREE.SphereGeometry(.015,12,8),knot,y,.088,band);

    const scarf=vellaraPatterns.material();
    const anchor=-.456*hand;
    // The cloth doubles over the hook and gathers above the longer end.
    // Separate the tails in depth. Both have stitched hems on the bias.
    function fold(rear){
      const cols=32,rows=30;
      const g=new THREE.PlaneGeometry(1,1,cols,rows);
      const {position:p,uv}=g.attributes;
      const gain=g.userData.hearthLight=[];
      for(let i=0;i<p.count;i++){
        const s=uv.getX(i),t=1-uv.getY(i),q=s-.5;
        const drop=rear?.435:west?.614:.673;
        const f=t**.56,a=q*19+f*1.6+(rear?1.2:.26);
        const dx=q*(.047+.166*f)+hand*f*((rear?.114:.016)+.034*sin(5*t+.9));
        const dy=.039-t*drop+q*f*(rear?.118:-.175)+.009*f*cos(a);
        const dz=(rear?.072:.128)+.013*sin(a)*f+.008*cos(2*a+.6)*f+.009*sin(t*8);
        p.setXYZ(i,dx,dy,dz);
        uv.setXY(i,(west?.5:0)+.003+.494*s,.504+.492*(1-t));
        gain.push((rear?.68:1)*(.83+.21*cos(a))*(1-.44*Math.exp(-t*14)));
      }
      g.computeVertexNormals();
      put(scarf,g,anchor,0,0,"#ffefcc");
      const end=rows*(cols+1);
      for(let j=0;j<=cols;j++){
        const k=end+j,u=anchor+p.getX(k),b=p.getY(k),d=p.getZ(k);
        line(cotton,ivory,.00115,[[u,b,d],[u-.001,b-.008,d+.002],
          [u+.003*cos(j),b-.017-.004*sin(j*3),d-.003]],3);
      }
    }
    fold(true);fold(false);
    const loop=turn([[.021,-.028],[.034,-.018],[.038,.001],[.027,.023],[.012,.026],[0,.026]],20);
    const t=loop.attributes.uv;
    for(let i=0;i<t.count;i++)t.setXY(i,(west?.55:.05)+.18*t.getX(i),.75+.10*t.getY(i));
    put(scarf,loop.rotateX(PI/2),anchor,.031,.101,"#ffe7bd");
    // Brass ring with two house keys. The ring rests inside the bend.
    const keyX=-.155*hand;
    put(metal,new THREE.TorusGeometry(.034,.0024,6,30),keyX,-.053,.085,brass);
    for(const d of [-1,1]){
      const k=new THREE.TorusGeometry(.012,.0032,6,16);
      const u=keyX+d*.012,h=-.095;
      put(metal,k.rotateY(.62*d),u,h,.085,bronze);
      const len=d>0?.068:.083;
      plank(u,h-.012-len/2,.085,.006,len,.008,brass,metal);
      plank(u+d*.006,h-len,.085,.017,.013,.005,bronze,metal);
    }
  }

  function dress(room,s){
    if(!s||!room.parts.some(p=>p.role==="bed"))return;
    const west=room.id===10;
    const mounts=west?[
      ["-z",-1.075,1.616,1.32,1.07,music],
      ["+x",-.058,1.947,2.22,.94,china]
    ]:[
      ["+z",-.995,1.675,1.51,1.74,chart],
      ["-x",-.227,1.865,1.398,1.398,helm]
    ];
    mounts.push([west?"+z":"-z",2.409,1.77,1.31,1.23,kit=>summer(kit,west)]);
    freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
    if(west)vellaraBottleMaterial();
    for(const [face,u,h,w,height,make] of mounts){
      const side=s.sides.find(side=>side.f.id===face);
      if(!side||side.bays.some(b=>abs(b.u-u)<(b.width+w)*.5+.4))continue;
      const {f}=side,y=s.floor+h;
      const panel=vellaraBacking(room,f,u,y,w,height);
      if(!panel||s.lamps.some(l=>l.run.f===f&&abs(l.run.u-u)<w*.5+.2))continue;
      const emit=(key,g,x,v,z,c)=>fput(key,g,f,u+x,y+v,z,c);
      FerroOwners.withId(panel.i+1,()=>make(joinery(emit)));
    }
  }
  return dress;
})();
