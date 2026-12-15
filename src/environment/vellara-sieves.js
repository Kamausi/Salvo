// Bakers’ Row. The same seeded sheet supplies colour, relief and roughness
// for the woven metal, the bent beech strips and both flour-marked peels.
function vellaraMillSheet(g,w,h){
  const r=rng32(0x5f10a),img=g.createImageData(w,h),p=img.data;
  const field=Float32Array.from({length:128*128},()=>r()-.5);
  function noise(x,y){
    const a=Math.floor(x),b=Math.floor(y),i=a&127,j=(a+1)&127;
    const lo=(b&127)*128,hi=((b+1)&127)*128;
    const s=x-a,t=y-b,u=s*s*(3-2*s),v=t*t*(3-2*t);
    return (1-v)*(field[lo+i]*(1-u)+field[lo+j]*u)+v*(field[hi+i]*(1-u)+field[hi+j]*u);
  }
  const clamp=v=>Math.min(1,Math.max(0,v));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,grain=(r()-.5)*24;
    const grit=noise(x*.13,y*.13),mottle=noise(x*.029,y*.029);
    if(x<512){
      // Alternating overpasses and a soft penumbra on the lower wire.
      // A slightly skew weave stays grey at a distance as mip levels merge.
      const a=(x+.041*y+1.3*noise(x*.009,y*.013))*.29;
      const b=(y-.027*x+1.4*noise(y*.01,x*.011))*.29;
      const u=Math.abs(a%1-.5),v=Math.abs(b%1-.5);
      const warp=((a|0)^(b|0))&1;
      const top=warp?u:v,under=warp?v:u;
      const wire=Math.max(clamp(1.4-top*5.6),clamp(1.18-under*5.1)*.79);
      const rust=clamp(3.8*(grit*.45+mottle+noise(x*.008,y*.008)*.34-.51));
      const t=104+125*wire+grain+33*mottle+25*grit;
      p[i]=t-46*rust;p[i+1]=t-2-85*rust;p[i+2]=t-5-109*rust;
    }else{
      // Cut the veneer along the grain. On the two wider boards, fibres
      // run towards the worn tips and bow around the heartwood.
      const strip=y<96,along=strip?x:y,across=strip?y:x-512;
      const a=along*.008,b=across+6*noise(across*.019,along*.005)+2*noise(a,across*.05);
      const ray=noise(b*.8,a*2.3),growth=noise(b*.104,a*.44);
      const vein=clamp((noise(b*.42,a*.54)+.13*ray-.27)*5.6);
      const t=grain+18*grit+32*mottle+42*growth+50*ray-32*vein;
      let burn=0,dust=0;
      if(!strip){
        const edge=Math.abs((x-512)%256-128)/116;
        const hot=clamp((151-y+52*mottle+27*grit)*.025);
        burn=hot*.66+clamp(edge*edge*.64+.57*mottle+.67*grit-.28);
        dust=clamp(.31+mottle+.5*grit+noise(x*.018+y*.004,y*.006))
          *clamp((y-138)*.015)*clamp((446-y)*.009);
      }
      p[i]=193+t-119*burn+45*dust;
      p[i+1]=147+t-102*burn+69*dust;
      p[i+2]=102+.9*t-78*burn+88*dust;
    }
    p[i+3]=255;
  }
  g.putImageData(img,0,0);
  // Flour caught in cuts on the faces, rubbed scuffs across the hoop.
  for(let i=0;i<2;i++){
    const x=512+256*i;
    for(let j=0;j<195;j++){
      const a=x+40+r()*174,b=134+r()*274;
      g.strokeStyle=j%4?"#48271735":"#fffde985";
      g.lineWidth=.45+.72*r();g.beginPath();g.moveTo(a,b);
      g.lineTo(a+(r()-.5)*59,b+52*r());g.stroke();
    }
  }
  for(let i=0;i<850;i++){
    g.fillStyle=i%3?"#3620105e":"#ffecc4a0";
    g.fillRect(516+r()*500,3+r()*80,.4+1.5*r(),.8+10*r()**4);
  }
}

// Called inside the blind wall's ownership scope. Coordinates run from
// the foot of the stair towards the corner. Keep the handrail unobstructed.
function vellaraSieves(room,f,foot,dir,base){
  if(room.map!==0||(room.id!==10&&room.id!==11)||base!==room.levels[0]||
     room.edge!==f.id||f.W*.5-Math.abs(foot)<2.44)return false;
  const skin="vellaraSieve",brass="#b18c5f",copper="#90624b",iron="#493f37";
  freightMaterial(skin,1024,512,vellaraMillSheet,.22,.025,.78);
  const tau=Math.PI*2,high=2.185;
  const place=(m,g,x,y,z,c,o)=>fput(m,g,f,foot-dir*x,base+y,z,c,o);
  const bar=(m,x,y,z,w,h,d,c)=>fbox(m,f,foot-dir*x,base+y,z,w,h,d,c,{tu:.78,tv:.92});
  const pin=new THREE.CylinderGeometry(1,1,1,12).rotateX(Math.PI/2);
  const stud=new THREE.SphereGeometry(1,9,5);
  const caps=(x,y,z,r,d,c)=>place("metal",pin,x,y,z,c,{sx:r,sy:r,sz:d});
  const dome=(x,y,z,r,c)=>place("metal",stud,x,y,z,c,{sx:r,sy:r,sz:.48*r});
  const rail=new THREE.BoxGeometry(2.285,.104,.028);
  const {position:rp,uv:ru}=rail.attributes;
  const gain=rail.userData.hearthLight=new Float32Array(rp.count);
  for(let i=0;i<rp.count;i++){
    ru.setXY(i,(768+213*rp.getX(i)+235*rp.getZ(i))/1024,1-(48-704*rp.getY(i)+293*rp.getZ(i))/512);
    gain[i]=rp.getY(i)>0?1:.64;
  }
  place(skin,rail,1.232,high,.014,"#b29c85");
  bar("wood",1.232,high+.052,.019,2.306,.018,.038,"#bea181");
  bar("metal",1.232,high-.045,.03,2.258,.009,.006,copper);
  for(const x of [.146,1.572,2.316]){
    bar("metal",x,high,.032,.047,.133,.009,iron);
    for(const dy of [-.046,.045])dome(x,high+dy,.037,.008,brass);
  }
  function hook(x){
    caps(x,high,.032,.027,.01,copper);
    caps(x,high,.057,.01,.042,iron);
    caps(x,high,.081,.015,.008,iron);
    dome(x,high,.085,.012,brass);
    // The loop rests on the peg and the folded strap grips the top edge.
    const ring=new THREE.TorusGeometry(.029,.0038,6,20);
    place("metal",ring,x,high-.0152,.061,iron);
    bar("metal",x,high-.068,.06,.019,.056,.006,copper);
    dome(x,high-.063,.064,.005,brass);
  }

  function sieve(x,r,roll,tint){
    hook(x);
    const y=high-.091-r;
    // Leonessa nos. 57, 58 and 177. Scale the depth to fit this 105 mm
    // wall recess. A second, shorter hoop holds the screen at the back.
    // Wrap three facets past a full turn, lifting the last strip by its
    // own thickness. Stagger the joints so they never stack radially.
    function hoop(back){
      const seam=back?-1.2+roll:1.41+roll;
      const near=back?.009:.019,far=back?.051:.099;
      const radius=back?r:r-.005,thickness=back?.0038:.005;
      const direction=back?1:-1,bevel=.0007;
      const edge=[[bevel,near,.4],[thickness-bevel,near,.5],[thickness,near+bevel,.75],
        [thickness,far-bevel,1.08],[thickness-bevel,far,1.58],[bevel,far,1.72],
        [0,far-bevel,1.12],[0,near+bevel,.46],[bevel,near,.4]];
      const segments=64,lap=3,step=tau/segments;
      const wrap=j=>radius+direction*thickness*Math.max(0,Math.min(1,(j-segments+lap)/lap));
      const geo=new THREE.LatheGeometry(edge.map(([s,d])=>new THREE.Vector2(radius+s,d)),segments+lap);
      const {position:p,uv}=geo.attributes,light=geo.userData.hearthLight=new Float32Array(p.count);
      for(let i=0;i<p.count;i++){
        const j=Math.floor(i/edge.length),[s,d,k]=edge[i%edge.length];
        const theta=seam+step*j,dist=wrap(j)+s;
        p.setXYZ(i,dist*Math.sin(theta),d,dist*Math.cos(theta));
        uv.setXY(i,(522+492*j/(segments+lap))/1024,1-(6+808*d)/512);
        light[i]=k*(j===lap||j===segments?.67:1);
      }
      geo.computeVertexNormals();
      place(skin,geo,x,y,0,back?"#e3caba":tint,{rx:tau/4});
      // End grain closes both ends of the rolled strip.
      for(const j of [0,segments+lap]){
        const end=new THREE.ShapeGeometry(new THREE.Shape(edge.map(([s,d])=>new THREE.Vector2(s,d))));
        const {position:p,uv}=end.attributes,theta=seam+step*j;
        end.userData.hearthLight=new Float32Array(p.count).fill(.72);
        for(let i=0;i<p.count;i++){
          const dist=p.getX(i)+wrap(j),d=p.getY(i);
          uv.setXY(i,(523+400*p.getX(i))/1024,1-(6+808*d)/512);
          p.setXYZ(i,dist*Math.sin(theta),-dist*Math.cos(theta),d);
        }
        if(j)end.index.array.reverse();
        end.computeVertexNormals();place(skin,end,x,y,0,tint);
      }
      // Clinched nail heads follow the radius rather than the lip.
      for(const row of [.36,2.64])for(const t of back?[.27,.72]:[.2,.5,.83]){
        const theta=seam+step*row,dist=radius+(back?2:-1)*thickness;
        place("metal",stud,x+dist*Math.sin(theta),y-dist*Math.cos(theta),
          near+t*(far-near),iron,{rz:theta,sx:.0036,sy:.0017,sz:.0035});
      }
    }
    hoop(false);hoop(true);
    // The folded mesh emerges as a fine tin line just over the rear band.
    const hem=new THREE.CylinderGeometry(r+.0002,r+.0002,.0045,64,1,true);
    place("metal",hem,x,y,.053,"#9b9b91",{rx:tau/4});
    const net=new THREE.RingGeometry(.0001,r+.0007,64,10);
    const P=net.attributes.position,shade=net.userData.hearthLight=new Float32Array(P.count);
    for(let i=0;i<P.count;i++){
      const u=P.getX(i)/r,v=P.getY(i)/r,radius=Math.hypot(u,v);
      const down=-u*Math.sin(roll)-v*Math.cos(roll);
      const lip=radius**6;
      shade[i]=Math.max(.18,1.2-lip*(1.04-.24*down)+.22*Math.max(0,down-.51));
      P.setZ(i,-.002*(1-radius*radius));
      net.attributes.uv.setXY(i,(256+245*u)/1024,(256+245*v)/512);
    }
    net.computeVertexNormals();
    place(skin,net,x,y,.018,"#f6faff",{rz:roll});
  }
  sieve(.337,.211,-.42,"#eedac6");
  sieve(.857,.266,.13,"#ffe5c8");
  sieve(1.353,.185,.29,"#e9cdab");

  function peel(x,index){
    hook(x);
    // Broad worn shoulder flowing into a flat, narrow tip. The larger
    // peel follows the surviving length of Leonessa no. 61.
    const w=index?.109:.125,h=index?.45:.49;
    const top=high-.083,bottom=top-h;
    const shape=new THREE.Shape();
    shape.moveTo(-.023,0);
    shape.bezierCurveTo(-.025,.055,-w,.048,-w,.151);
    shape.lineTo(-w+.005,h-.071);
    shape.quadraticCurveTo(-w+.004,h,-w+.073,h);
    shape.lineTo(w-.073,h);shape.quadraticCurveTo(w-.008,h,w-.009,h-.071);
    shape.lineTo(w,.153);shape.bezierCurveTo(w,.052,.025,.06,.023,0);
    shape.closePath();
    const g=new THREE.ExtrudeGeometry(shape,{depth:.014,curveSegments:8,
      bevelEnabled:true,bevelSegments:2,bevelSize:.004,bevelThickness:.004});
    const {position:p,uv}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
    const grain=640+256*index;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)/w,v=p.getY(i)/h;
      uv.setXY(i,(grain+115*u)/1024,(17+379*v)/512);
      p.setZ(i,p.getZ(i)*(1-.53*Math.max(0,(v-.82)/.18)));
      light[i]=1.11+.24*Math.min(1,v*5)-.38*Math.abs(u)**6;
    }
    g.computeVertexNormals();
    const tint=index?"#ead8c0":"#fff3df";
    place(skin,g,x,bottom,.052,tint);
    // The strap turns over the chamfer rather than floating above it.
    bar("metal",x,top-.012,.061,.019,.027,.004,copper);
    dome(x,top-.021,.062,.005,brass);

    // An oval beech handle with a flush shoulder. The backs are planed
    // thinner at the handrail to leave 5 mm to the panel, 4 to the grip.
    const low=index?.465:.261;
    const turns=[[0,low],[.007,low],[.01,low+.006],[.01,.94],[.014,1.17],
      [.018,bottom],[.017,bottom+.026],[.012,bottom+.053],[.001,bottom+.066]];
    const shaft=new THREE.LatheGeometry(turns.map(v=>new THREE.Vector2(...v)),16);
    const {position:P,uv:T}=shaft.attributes,l=shaft.userData.hearthLight=new Float32Array(P.count);
    for(let i=0;i<P.count;i++){
      const y=P.getY(i),t=Math.min(1,Math.max(0,(y-.94)/(bottom-.94)));
      P.setX(i,P.getX(i)*1.25);
      P.setZ(i,P.getZ(i)+.02+.037*t);
      T.setXY(i,(grain+115*P.getX(i)/w)/1024,(17+285*Math.max(0,bottom-y))/512);
      l[i]=.8+.36*t;
    }
    shaft.computeVertexNormals();
    place(skin,shaft,x,0,0,tint);
  }
  peel(1.832,0);
  peel(2.195,1);
  return true;
}
