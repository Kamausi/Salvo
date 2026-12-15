// Wine Street shop interiors. Distances are metres in the same inward-facing
// wall coordinates as vellaraRoomLayout. Every item inherits a structural ID.
function vellaraGingham(g,w,h){
  const yarn=vellaraLoom(w,h,94767),image=g.createImageData(w,h),pixels=image.data;
  // The gingham is woven from two coloured yarns. At the half-tone checks
  // the upper thread determines which colour catches the light.
  for(let y=0,k=0;y<h;y++){
    const redWeft=y%(h/4)<29*h/256;
    for(let x=0;x<w;x++,k+=4){
      const redWarp=x%(w/4)<29*w/256;
      const warpOnTop=((x>>2)^(y>>2))&1;
      const upperRed=warpOnTop?redWarp:redWeft;
      const dye=redWarp===redWeft?Number(redWarp):(upperRed ? .86 : .55);
      const fibre=yarn(x,y);
      pixels[k]=235-72*dye+fibre;
      pixels[k+1]=222-166*dye+fibre;
      pixels[k+2]=192-144*dye+fibre;
      pixels[k+3]=255;
    }
  }
  g.putImageData(image,0,0);
}

const vellaraCellar=(()=>{
  const tau=2*Math.PI;
  const oak="#d9aa73",nut="#9a6445",edge="#f2cca0",gold="#edc484";
  const metal="cellarCopper";
  function copper(){
    if(!MAT[metal]){
      MAT[metal]=std({roughness:.335,metalness:.64,
        envMap:MAT.metal.envMap||null,envMapIntensity:.88});
      SHARED_MATS.add(MAT[metal]);
    }
    if(!BK[metal])BK[metal]=new Batch();
  }

  // Timber on the cabinet faces runs along the long side of the piece.
  // Use a narrow strip between the joints of a real Vellara oak board.
  function bench(f,u,y,hardware=metal){
    const fit=(mat,g,x,h,d,col,o)=>fput(mat,g,f,u+x,y+h,d,col,o);
    function wood(x,h,d,w,a,t,col){
      const g=new THREE.BoxGeometry(w,a,t);
      const {uv,position:p}=g.attributes;
      const vertical=a>w,row=Math.floor(16*hash3(x,h,d,571));
      const offset=hash3(x,h,d,81);
      for(let i=0;i<p.count;i++){
        const v=vertical?p.getX(i):p.getY(i),s=vertical?p.getY(i):p.getX(i);
        uv.setXY(i,offset+(s+p.getZ(i))*.69,(row+.5+.87*v/Math.min(w,a))/16);
      }
      fit("vellaraBoards",g,x,h,d,col);
    }
    function pin(x,h,d,r,l,col,axis){
      const pin=new THREE.CylinderGeometry(r,r,l,12,l>.27?16:1);
      if(l>.27){
        const {position:p}=pin.attributes,light=pin.userData.hearthLight=[];
        for(let i=0;i<p.count;i++){
          const v=p.getY(i)/l;
          const wear=.76+.086*Math.cos(36*v+19*x)+.05*Math.sin(17*v+112*h);
          light.push(wear*(1-.64*Math.exp(-23*(.5-Math.abs(v)))));
        }
      }
      fit(hardware,pin,x,h,d,col,
        {rx:axis==="z"?tau/4:0,rz:axis==="x"?tau/4:0});
    }
    // Subtle contact shading lives on the wood. The normal, roughness and
    // shading break apart with the wall instead of staying in world space.
    function backing(x,h,d,w,a,col,recess){
      const g=new THREE.PlaneGeometry(w,a,10,8),{uv}=g.attributes;
      const shade=g.userData.hearthLight=new Float32Array(uv.count);
      for(let i=0;i<uv.count;i++){
        const s=uv.getX(i),v=uv.getY(i);
        const dist=Math.min(w*s,w*(1-s),a*v,a*(1-v));
        const shadow=Math.exp(-dist/recess);
        shade[i]=(1-.82*shadow)*(1-.32*v**4);
        uv.setXY(i,v*a*.59+h*.4,(x+w*s)*.39);
      }
      fit("vellaraBoards",g,x,h,d,col);
    }
    return {fit,wood,pin,backing};
  }

  // The trading houses have clearance for a lunette above the shelves.
  // Keep the crown below the oak ceiling beams even at the central key.
  function lunette(fit,width,base,merchant){
    const r=width*.5-.075,h=.416;
    // A faded red limewash in the recess. Darken its reveal and the
    // footprints of the large crocks without another transparent pass.
    const groups=[
      // Position, width, height, glazed finish, jug handles, cane boot.
      [-.69,.88,.71,"#524427",false],[-.36,1,.97,"#284326",false,true],
      [-.06,.83,.73,"#936842",true],[.22,1.03,.95,"#384629",false],
      [.58,1.06,.77,"#c58050",true]
    ];
    const wall=new THREE.PlaneGeometry(1,1,48,12);
    const {position:p,uv}=wall.attributes,shade=wall.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const t=uv.getX(i)*Math.PI,v=uv.getY(i);
      const x=-r*Math.cos(t),y=v*h*Math.sin(t);
      p.setXYZ(i,x,y,0);
      uv.setXY(i,x*.83,y*.83);
      let light=(1-.77*v**5)*(.43+.57*Math.sin(t))*(.44+.56*Math.min(1,y/.066));
      for(const [cx,w,a] of groups){
        const dx=(x-r*cx)/(.092*w),dy=(y-.11*a)/(.155*a);
        light*=1-.79*Math.exp(-dx*dx-dy*dy);
      }
      shade[i]=light;
    }
    fit("plaster",wall,0,base,.006,"#af6a48");
    const n=19;
    // Individually cut stones. The keystone projects a little farther.
    for(let j=0;j<n;j++){
      const key=j===(n-1)/2;
      const shape=new THREE.Shape();
      for(const k of [0,1])for(let i=0;i<=4;i++){
        const t=(j+(k?4-i:i)/4)*Math.PI/n;
        const a=Math.cos(t)*(r-.002+k*.068),b=Math.sin(t)*(h-.002+k*(key?.09:.063));
        if(!k&&!i)shape.moveTo(a,b);else shape.lineTo(a,b);
      }
      shape.closePath();
      const g=new THREE.ExtrudeGeometry(shape,{depth:key?.148:.137,bevelEnabled:true,
        bevelSize:.002,bevelThickness:.002,bevelSegments:1});
      fit("valeLime",g,0,base,.003,key?"#edce95":j%3?"#c09976":"#cba577");
    }

    function turned(points,jar){
      const geo=new THREE.LatheGeometry(points.map(([a,b])=>new THREE.Vector2(a,b)),24);
      const radiance=geo.userData.hearthLight=new Float32Array(geo.attributes.position.count);
      for(let i=0;i<radiance.length;i++){
        const v=i%points.length,y=points[v][1];
        const depth=geo.attributes.position.getZ(i);
        radiance[i]=(.38+.62*Math.min(1,12*y))*(.96+.36*depth)*
          (v>=points.length-2?.13:jar&&y>.81&&y<.89?.68:1);
      }
      return geo;
    }
    const bottle=turned([[0,.005],[.59,0],[.77,.018],[.96,.081],[1,.41],[.96,.55],
      [.88,.63],[.69,.71],[.34,.784],[.235,.813],[.203,.94],[.261,.951],[.264,.99],
      [.238,1],[.16,1],[.154,.94],[0,.91]],false);
    const jar=turned([[0,.004],[.59,0],[.68,.015],[.64,.042],[.85,.254],[.988,.472],
      [1,.54],[.972,.663],[.82,.775],[.572,.835],[.55,.92],[.656,.943],[.66,.979],
      [.61,1],[.52,.994],[.511,.909],[0,.879]],true);
    for(const [cx,w,a,tint,pottery,cane] of groups){
      const x=r*cx,scale={sx:.097*w,sy:.328*a,sz:.067*w};
      fit(pottery?"valeLime":merchant?.glass||"vellaraBottle",pottery?jar:bottle,x,base,.083,tint,scale);
      // A woven cane boot on the wide demijohn. Turn each course tightly
      // over the previous one, crossing alternate vertical ribs.
      if(cane){
        const boot=new THREE.PlaneGeometry(1,1,48,24);
        const {position:p,uv}=boot.attributes;
        const strand=boot.userData.hearthLight=new Float32Array(p.count);
        for(let i=0;i<p.count;i++){
          const t=tau*uv.getX(i),v=uv.getY(i);
          const ridge=Math.cos(v*24*Math.PI),rib=Math.sin(t*12);
          const radius=.935+.098*Math.min(1,5*v)+.013*ridge+.014*rib*Math.cos(12*Math.PI*v);
          p.setXYZ(i,radius*Math.sin(t),.313*v,radius*Math.cos(t));
          strand[i]=(.8+.24*ridge+.16*rib)*(.35+.65*Math.min(1,v*5));
        }
        boot.computeVertexNormals();
        fit("plain",boot,x,base,.083,"#b2814d",scale);
      }
      if(pottery)for(const sign of [-1,1]){
        const path=new THREE.CatmullRomCurve3([[.53,.923],[1.119,.921],[1.24,.72],[.978,.589]]
          .map(([dx,dy])=>new THREE.Vector3(dx*sign*scale.sx,dy*scale.sy,0)));
        fit("valeLime",new THREE.TubeGeometry(path,12,.009,6),x,base,.083,tint);
      }
    }
  }

  // Fit into the bottle rack already populated by fittings.shelves. Place
  // stiles strictly in the gaps of the existing bottle/stoneware pitch.
  function casework(f,u,base,width,mode,step,rows,finishedTop=false,merchant=null){
    copper();
    const {fit,wood,pin,backing}=bench(f,u,base,merchant?.copper);
    const n=Math.floor((width-.112)/(mode==="jar"?.124:.113));
    const pitch=(width-.102)/n,sections=Math.max(2,Math.round(n/5));
    const posts=[-width/2+.025];
    for(let j=1;j<sections;j++)posts.push((Math.round(n*j/sections)-n*.5)*pitch);
    posts.push(width/2-.025);
    const top=.024+rows*step;
    for(let j=0;j<rows;j++){
      const sill=.041+j*step;
      for(let i=1;i<posts.length;i++){
        const a=posts[i-1],b=posts[i];
        backing((a+b)/2,sill+(step-.034)/2,.043,b-a,step-.034,"#b48c66",.068);
        pin((a+b)/2,sill+.039,.147,b-a>.37?.005:.004,b-a,gold,"x");
      }
      for(const x of posts){
        const outside=Math.abs(x)>width/2-.04;
        if(!outside)wood(x,sill+step*.5-.017,.097,.016,step-.034,.107,oak);
        pin(x,sill+.039,.142,.011,.021,gold,"z");
      }
      wood(0,sill-.022,.152,width-.012,.021,.009,edge);
    }
    for(const x of posts){
      const end=Math.abs(x)>width/2-.04;
      wood(x,top*.5,.154,end?.048:.025,top+.045,.008,nut);
      wood(x,top*.5,.159,end?.028:.014,top-.047,.006,oak);
      for(const y of [.032,top-.024]){
        wood(x,y,.158,end?.05:.03,.043,.01,edge);
        pin(x,y,.165,.008,.005,gold,"z");
      }
    }
    // Stepped cornice with an inset brass line and dentils.
    wood(0,top+.03,.141,width,.029,.042,nut);
    wood(0,top+.065,.093,width,.035,.129,oak);
    if(!finishedTop)wood(0,top+.091,.09,width,.018,.15,edge);
    pin(0,top+.046,.158,.005,width,gold,"x");
    const count=Math.floor(width/.085);
    for(let i=0;i<count;i++)wood(((i+.5)/count-.5)*width,top+.066,.159,.036,.028,.009,edge);
    wood(0,-.014,.084,width,.04,.146,oak);
    wood(0,-.039,.078,width-.014,.013,.138,nut);
    if(rows===3&&width>1.68)lunette(fit,width,top+.1,merchant);
  }

  // Fielded walnut panelling up to the existing chair rail. The field sits
  // 9 mm off the plaster and the proudest lip stays behind the rail's edge.
  function panelling(f,a,z,rail,primary){
    const mid=(rail+.118)/2,h=rail-.222;
    const count=Math.max(1,Math.round((z-a)/.624)),span=(z-a)/count;
    if(span<.304||h<.27)return;
    const {fit,backing,wood,pin}=bench(f,a,mid);
    // Scuffed kickboard over the existing stone plinth. Darken deep
    // against the tiles and under the moulding rather than tinting the room.
    const foot=new THREE.PlaneGeometry(z-a,.124,3,6);
    const {uv}=foot.attributes,wear=foot.userData.hearthLight=new Float32Array(uv.count);
    for(let i=0;i<uv.count;i++){
      const x=a+(z-a)*uv.getX(i),t=uv.getY(i);
      wear[i]=.23+.74*(1-Math.exp(-4*t))-.43*t**7;
      uv.setXY(i,x*.59,.127+t*.059);
    }
    fit("vellaraBoards",foot,(z-a)*.5,.082-mid,.025,"#9b6a47");
    wood((z-a)*.5,.153-mid,.022,z-a,.025,.016,oak);
    for(let j=0;j<count;j++){
      const x=span*(j+.5);
      backing(x,0,.009,span,h,"#dfb584",.055);
      for(const s of [-1,1]){
        wood(x+s*(span/2-.016),0,.012,.031,h,.012,nut);
        wood(x+s*(span/2-.05),0,.017,.017,h-.068,.012,oak);
        wood(x,s*(h/2-.041),.018,span-.082,.022,.014,oak);
        wood(x,s*(h/2-.012),.014,span-.002,.031,.016,nut);
      }
      // Ring pulls belong only under the display. Carry the
      // woodwork on as plain wainscot all the way to the stair return.
      if(primary.f===f&&Math.abs(a+x-primary.u)<1.09){
        pin(x,h*.24,.017,.026,.011,"#5d4028","z");
        pin(x,h*.24,.024,.012,.012,"#ce975e","z");
        fit(metal,new THREE.TorusGeometry(.026,.004,6,16),x,h*.24-.023,.026,"#b8793d");
        for(const side of [-1,1])pin(x+side*.018,h*.24,.023,.0028,.004,gold,"z");
      }
    }
  }

  function linen(){
    if(!MAT.cellarLinen){
      const map=canvasTex(512,512,vellaraGingham);
      const relief=reliefMaps(map,.27,.77,.94);
      MAT.cellarLinen=std({map,normalMap:relief.n,roughnessMap:relief.r,side:THREE.DoubleSide});
      SHARED_MATS.add(MAT.cellarLinen);
      for(const t of [map,relief.n,relief.r])SHARED_TEX.add(t);
    }
    if(!BK.cellarLinen)BK.cellarLinen=new Batch();
  }
  function towel(fit,x){
    linen();
    // Half-round turn over the rail. Gravity opens the pleats as the
    // loose ends descend. Distinct front and rear hems share one fold.
    const g=new THREE.PlaneGeometry(1,1,48,40);
    const {position:p,uv}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const s=uv.getX(i),v=uv.getY(i),a=s-.5;
      const t=Math.min(1,Math.abs(v-.5)*10),drop=Math.max(0,Math.abs(v-.5)-.10)*2.5;
      const side=v>.5?1:-1,phi=side*t*tau/4;
      const wave=Math.sin(24*s+.47*drop)+.39*Math.cos(53*s-1.44*drop);
      const fold=.021+.004*wave+drop*(.011+.012*wave);
      const y=fold*Math.cos(phi)-drop*((side>0?.704:.789)+.038*a+.013*wave);
      p.setXYZ(i,a*(.349+.067*drop)-.033*drop,y,fold*Math.sin(phi));
      const path=side*(t*.034+drop*.76);
      uv.setXY(i,s*2.92,3.8+path*8);
      light[i]=(.91+.16*wave)*(side<0?.68:1)*(drop>.97?.72:1);
    }
    g.computeVertexNormals();
    fit("cellarLinen",g,x,0,.079,"#fff4dc");
  }

  // Drying sprigs. Bend each stem from its own tie, then pair small
  // tapered olive leaves around that centreline at alternating angles.
  function sprigs(fit,seed){
    const r=rng32(seed);
    for(let j=0;j<17;j++){
      const turn=tau*r(),width=.035+r()*.072,fall=.37+r()*.25;
      const path=t=>new THREE.Vector3(width*Math.cos(turn)*t**.75,-t*fall,.03*Math.sin(turn)*t);
      const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([path(0),path(.48),path(1)]),5,.0026,4);
      fit("plain",g,0,0,0,"#927336");
      for(let k=0;k<8;k++){
        const t=.12+.12*k,q=path(t),a=k*2.4+turn;
        const leaf=new THREE.PlaneGeometry(1,1,2,4);
        const {position:p,uv}=leaf.attributes;
        const light=leaf.userData.hearthLight=new Float32Array(p.count);
        const length=.047+r()*.059;
        for(let i=0;i<p.count;i++){
          const u=uv.getX(i)-.5,v=uv.getY(i),s=u*(.031*Math.sin(Math.PI*v)+.001);
          const arc=v*.039+.024*Math.sin(Math.PI*v);
          p.setXYZ(i,arc*Math.cos(a)-s*Math.sin(a),-length*v-.026*s,
            .59*arc*Math.sin(a)+s*Math.cos(a)+.004*(1-2*Math.abs(u)));
          light[i]=(u===0?1.34:.94)*(.72+.33*v);
        }
        leaf.computeVertexNormals();
        fit("cellarLeaves",leaf,q.x,q.y,q.z,
          ["#9caa5b","#909440","#777747","#c4ba65"][Math.floor(r()*4)]);
      }
    }
  }

  function garlicBulb(){
    const points=[[0,-.84],[.25,-.87],[.66,-.74],[.88,-.52],[.98,-.22],
      [.97,.099],[.84,.38],[.48,.67],[.196,.88],[.14,1.34],[.04,1.43]];
    const bulb=new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),24);
    const P=bulb.attributes.position,uv=bulb.attributes.uv;
    const shade=bulb.userData.hearthLight=new Float32Array(P.count);
    for(let i=0;i<P.count;i++){
      const y=P.getY(i),a=uv.getX(i)*tau;
      const groove=Math.cos(6*a-.42*y),s=1+groove*.058+.03*Math.sin(3*a+y);
      P.setXYZ(i,s*P.getX(i),y,s*P.getZ(i));
      shade[i]=(.89+.21*groove)*(1-.52*Math.max(0,y))*(y<-.82?.44:1);
    }
    bulb.computeVertexNormals();
    return bulb;
  }

  function garlic(fit,x,seed){
    const rnd=rng32(seed);
    // Three twisting strands tie the stems together. Aim the root of
    // each bulb outwards, leaving the pointed neck tucked in the braid.
    for(let j=0;j<3;j++){
      const knots=Array.from({length:30},(_,i)=>{
        const t=i/29,a=t*11*tau+j*tau/3;
        return new THREE.Vector3(.007*Math.sin(a),-.087-.603*t,.007*Math.cos(a));
      });
      const stem=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(knots),64,.0046,4);
      fit("plain",stem,x,0,.067,"#d4af71");
    }
    const bulb=garlicBulb();
    const root=new THREE.SphereGeometry(.0086,7,5),tip=new THREE.Vector3();
    for(let j=0;j<8;j++){
      for(const sign of [-1,1]){
        const radius=.03+.008*rnd(),dx=j===7?.027:.034;
        const cx=x+sign*(dx+.006*rnd()),cy=-.185-.066*j+.017*sign,cz=.094+.011*rnd();
        const pose={sx:radius,sy:radius,sz:radius,rx:-.77-.19*rnd(),rz:sign*(.44+.2*rnd())};
        fit("plain",bulb,cx,cy,cz,rnd()<.41?"#eed3ba":"#f8e9c8",pose);
        tip.set(0,-radius*.841,0).applyEuler(new THREE.Euler(pose.rx,0,pose.rz,"YXZ"));
        fit("plain",root,cx+tip.x,cy+tip.y,cz+tip.z,"#a76f43");
      }
    }
  }

  // The low grocer's ceiling leaves just 31 cm below the oak. Keep the
  // garlic at its natural size and shorten the plait to three turns.
  function plait(fit){
    const bulb=garlicBulb(),root=new THREE.SphereGeometry(1,7,4);
    for(let j=0;j<3;j++){
      const knots=Array.from({length:21},(_,k)=>{
        const a=(3*k/20+j/3)*tau;
        return new THREE.Vector3(.005*Math.sin(a),-.061-.19*k/20,.005*Math.cos(a));
      });
      const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(knots),36,.004,4);
      fit("plain",g,0,0,0,j===1?"#b28a4c":"#dabc7d");
    }
    const rootlet=new THREE.ConeGeometry(.0014,.012,4).rotateX(Math.PI).translate(0,-.006,0);
    for(let j=0;j<8;j++){
      const a=2.4*j+.4,t=j/7,last=j===7;
      const radius=.034-.006*t,tilt=last ? .53 : .94+.1*Math.sin(j);
      const pose={sx:radius,sy:radius,sz:radius,rx:-tilt,ry:a};
      const axis=new THREE.Vector3(0,-1,0).applyEuler(new THREE.Euler(-tilt,a,0,"YXZ"));
      const c=axis.clone().multiplyScalar(radius*1.4);
      c.y-=.089+.148*t;
      fit("plain",bulb,c.x,c.y,c.z,["#eed3ba","#ffefd7","#eacfbe"][j%3],pose);
      c.addScaledVector(axis,.84*radius);
      fit("plain",root,c.x,c.y,c.z,"#a6703f",{sx:.009,sy:.004,sz:.009,rx:-tilt,ry:a});
      for(let i=-2;i<=2;i++)fit("plain",rootlet,c.x,c.y,c.z,"#d2aa66",
        {rx:-tilt+.35*Math.sin(i+j),ry:a,rz:i*.31});
    }
  }

  // A folded cone of grocer's paper protects the brittle fennel umbels.
  // Let the two corners overlap, with a scalloped shadow under the seam.
  function fennel(fit){
    const paper=new THREE.PlaneGeometry(1,1,36,9);
    const {position:p,uv}=paper.attributes;
    const shade=paper.userData.hearthLight=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const s=uv.getX(i),t=uv.getY(i),a=tau*(.38+1.23*s);
      const crease=Math.sin(7*a+.7*t)+.57*Math.cos(13*a-t);
      const l=t*(.117+.034*Math.abs(Math.sin(s*Math.PI*2))+.005*crease);
      const r=.012+.46*l+.004*s+t*.003*crease;
      p.setXYZ(i,r*Math.sin(a),-.061-l,r*Math.cos(a));
      shade[i]=(.56+.51*t+.105*crease)*(s<.22 ? .68 : 1);
    }
    paper.computeVertexNormals();
    fit("cellarLeaves",paper,0,0,0,"#e0b475");
    // Five thin lobes on each dried floret, the seed cup in shade.
    const r=rng32(8138),head=new THREE.SphereGeometry(1,10,3);
    const {position:hp,uv:huv}=head.attributes;
    const light=head.userData.hearthLight=new Float32Array(hp.count);
    for(let i=0;i<hp.count;i++){
      const a=tau*huv.getX(i),k=Math.round(3*huv.getY(i));
      const tooth=Math.cos(a*5);
      const radius=[0,1+.24*tooth,.63,0][k];
      hp.setXYZ(i,-radius*Math.cos(a),[-.23,-.56-.34*tooth,.22,1][k],radius*Math.sin(a));
      light[i]=[.29,1.08+.22*tooth,.86,.44][k];
    }
    head.computeVertexNormals();
    for(let j=0;j<11;j++){
      const a=j*2.4,span=.056*Math.sqrt(j/10);
      const x=span*Math.sin(a),z=span*Math.cos(a),h=.218+r()*.037;
      const stem=new THREE.LineCurve3(new THREE.Vector3(0,-.067,0),new THREE.Vector3(x,-h,z));
      fit("plain",new THREE.TubeGeometry(stem,1,.0019,4),0,0,0,"#aea053");
      for(let k=0;k<7;k++){
        const b=k*tau/7+a,y=-.013-.015*r();
        const tip=new THREE.Vector3(.013*Math.cos(b),y,.013*Math.sin(b));
        const ray=new THREE.LineCurve3(new THREE.Vector3(),tip);
        fit("plain",new THREE.TubeGeometry(ray,1,.0009,3),x,-h,z,"#b69239");
        const d=.005+r()*.004;
        fit("plain",head,x+tip.x,-h+y,z+tip.z,["#ffc04a","#e29435","#f8de7b"][k%3],
          {sx:d,sy:d*.78,sz:d,rx:-.61,ry:b});
      }
    }
  }

  function marketBundles(plan,out){
    const {f,top,beamH,center,clear}=plan;
    const y=top-beamH-.018;
    copper();
    leafStock();
    const hook=new THREE.CatmullRomCurve3([[0,0],[0,-.024],[.013,-.038],
      [0,-.051],[-.013,-.043],[-.012,-.034]].map(([x,y])=>new THREE.Vector3(x,y,0)));
    const eye=new THREE.TubeGeometry(hook,18,.003,6);
    const strap=new THREE.TorusGeometry(.011,.002,5,16);
    const loop=new THREE.TorusGeometry(.01,.002,4,12);
    const stems=new THREE.CylinderGeometry(.002,.0026,.033,4);
    for(const [index,along] of [.64,.873,1.089].entries()){
      const u=center-clear/2+along,[x,z]=fpoint(f,u,out);
      FerroOwners.withId(FerroOwners.at(x,top+.009,z),()=>{
        const fit=(m,g,a,h,d,c,o)=>fput(m,g,f,u+a,y+h,out+d,c,o);
        fit(metal,new THREE.CylinderGeometry(.016,.011,.007,12),0,-.0035,0,gold);
        fit(metal,eye,0,0,0,gold);
        fit("plain",strap,0,-.057,0,"#d7b87a",{ry:tau/4});
        if(index===0)fennel(fit);
        if(index===1){
          // Fan the leaves in depth under the beam and shorten the stems.
          const scale={sx:.64,sy:.36,sz:1.15};
          sprigs((m,g,a,h,d,c)=>fit(m,g,a*scale.sx,h*scale.sy-.066,d*scale.sz,c,scale),8179);
        }
        if(index===2)plait(fit);
        // Stagger the cut ends behind the hook. Wrap the knot on the
        // thicker paper collar or snug to the bundle of bare stems.
        const girth=index===0?1.68:1;
        for(let i=0;i<9;i++){
          const a=i*tau/9;
          fit("plain",stems,.006*Math.sin(a),-.062+.004*Math.sin(i*3+index),.006*Math.cos(a),
            i%2?"#c5a162":"#a4874d",{ry:a,rx:.21});
        }
        for(let i=0;i<3;i++)fit("plain",loop,0,-.062-i*.004,0,
          i===1?"#a2723f":"#d0ac77",{rx:tau/4,rz:.09*i,sx:girth,sy:girth});
      });
    }
  }

  function leafStock(){
    if(!MAT.cellarLeaves){
      MAT.cellarLeaves=std({roughness:.81,side:THREE.DoubleSide});
      SHARED_MATS.add(MAT.cellarLeaves);
    }
    if(!BK.cellarLeaves)BK.cellarLeaves=new Batch();
  }

  function dryingRail(slot,seed,withTowel){
    leafStock();
    const {f,u,w}=slot;
    const [wx,wz]=fpoint(f,u,-.018);
    FerroOwners.withId(FerroOwners.at(wx,1.88,wz),()=>{
      const {fit,wood,pin}=bench(f,u,2.143);
      const width=Math.min(w-.15,withTowel?1.184:.737);
      wood(0,.002,.015,width,.105,.027,nut);
      wood(0,.059,.018,width,.015,.036,oak);
      pin(0,0,.079,.012,width,gold,"x");
      for(const s of [-1,1]){
        const x=s*(width*.5-.064);
        pin(x,0,.034,.028,.012,gold,"z");
        pin(x,0,.06,.01,.044,gold,"z");
        pin(x+.046*s,0,.079,.019,.024,gold,"x");
      }
      if(withTowel)towel(fit,-.239);
      // S-hook and loop from the brass rod to the tying cord.
      const points=[[0,.056], [.022,.077], [0,.099],[-.083,.074],[-.099,.061],[-.085,.052]];
      const hook=new THREE.CatmullRomCurve3(points.map(([a,b])=>new THREE.Vector3(0,a,b)));
      const wire=new THREE.TubeGeometry(hook,16,.004,6);
      if(withTowel){
        fit(metal,wire,.124,0,0,gold);
        garlic(fit,.124,seed+2);
      }
      const x=withTowel?.375:0;
      fit(metal,wire,x,0,0,gold);
      sprigs((m,g,a,h,d,c)=>fit(m,g,x+a,h-.096,.076+d,c),seed);
      for(let k=0;k<4;k++)
        fit("plain",new THREE.TorusGeometry(.022,.0037,5,15),x,-.091-k*.006,.076,"#d3ac74",{rx:tau/4});
    });
  }

  function dress(room,storey,bays,primary,secondary,cabinet){
    if(!room.edge||!primary)return; // Leave the narrow passage annexes clear.
    copper();
    const {sides,rail}=storey;
    for(const side of sides){
      const {f}=side;
      if(f.id===cabinet?.face)continue;
      for(const [a,b] of side.runs(0,rail,.173,true))
        vellaraWallStrip(room,f,rail/2,a+.036,b-.036,(l,h)=>panelling(f,l,h,rail,primary));
    }
    const spare=bays.filter(b=>b!==primary&&b!==secondary&&b.f===primary.f&&b.w>1.15);
    const left=spare.find(b=>b.u<primary.u),right=spare.find(b=>b.u>primary.u);
    if(left)dryingRail(left,99*room.id,true);
    if(right)dryingRail(right,137*room.id,false);
  }
  return {casework,dress,marketBundles};
})();
