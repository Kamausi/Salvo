// Low madia in the rear bakeries. All dimensions are in metres, facing +Z.
// Keep the baker's seed independent of the order of the room and light passes.
function vellaraTrough(put,east){
  const random=rng32(east?0xa31e:0x7e5d),hand=east?-1:1,feet=[];
  const {abs,sin,cos,min,max,exp,hypot,PI}=Math;
  const bell=x=>exp(-x*x),phase=random()*2*PI;
  const wood="vellaraBoards",cloth="vellaraDuck",oak=east?"#e3cdb7":"#f5e3d1";
  const bottom=.372,rise=.155,bed=.411;
  // Each loaf ends at this latitude. The closing ring sits flat against
  // the liner and catches less light than the outer, raised shoulder.
  const stop=2.34,foot=sin(stop);
  const rounds=[
    [-.142,-.008,.117,.113,.076,-.34+phase*.12,east],
    [.106,.009,.114,.102,.079,.62+phase*.05,!east],
    [.356,-.006,.121,.118,.078,.35-phase*.1,false]
  ];

  // One course of the floorboard atlas per timber. Round off the exposed
  // arrises, then splay or taper across Y. The feet still land on a flat cut.
  function timber(x,y,z,w,h,d,tint,{dx=0,dz=0,dw=0,dd=0,r=.003,rim=false}={}){
    const len=max(w,h,d),grain=len===w?0:len===h?1:2,row=Math.floor(16*random()),start=random();
    const size=[w,h,d],segments=size.map(s=>max(3,2+Math.ceil(s/.038)));
    const g=new THREE.BoxGeometry(w,h,d,...segments),{position:p,normal:n,uv}=g.attributes;
    const gain=g.userData.hearthLight=new Float32Array(p.count),fibre=2*PI*random();
    const a=[],b=[];
    for(let i=0;i<p.count;i++){
      const face=n.getX(i)?0:n.getY(i)?1:2;
      for(let j=0;j<3;j++){
        const m=segments[j],k=Math.round((p.array[3*i+j]/size[j]+.5)*m);
        const q=k===0?-1:k===m?1:0;
        a[j]=(q?q*.5:((k-1)/(m-2)-.5))*(size[j]-2*r);
        b[j]=q;
      }
      const arc=hypot(...b);
      for(let j=0;j<3;j++)a[j]+=b[j]*r/arc;
      const t=a[1]/h+.5,sw=1+t*dw/w,sd=1+t*dd/d;
      const leanX=dx+dw*a[0]/w,leanZ=dz+dd*a[2]/d;
      const along=a[grain],chip=rim?.0028*bell((along-.18)/.037)+.002*bell((along+.258)/.027):0;
      const wear=rim?t**5*(.0011*sin(along*27+fibre)+.0007*sin(along*129)-chip):0;
      p.setXYZ(i,a[0]+leanX*t,a[1]+wear,a[2]+leanZ*t);
      // Inverse-transpose of the flared plank. Keep bevel seams smooth.
      const nx=b[0]/sw,nz=b[2]/sd,ny=b[1]-(leanX*nx+leanZ*nz)/h,k=1/hypot(nx,ny,nz);
      n.setXYZ(i,k*nx,k*ny,k*nz);
      const u=face===grain?(grain+1)%3:grain,v=3-u-face;
      uv.setXY(i,start+a[u]*.69,(row+.5+.84*a[v]/size[v])/16);
      const scuff=sin(34*along+fibre)*sin(71*along-fibre);
      gain[i]=(.94+.085*scuff+(arc>1?.28+.19*scuff:0)+(rim?.24*t**4:0))
        *(1-.37*max(0,1-(y+p.getY(i))/.083));
    }
    put(wood,g,x,y,z,tint);
  }

  // The heads sit on the slope of the stave or leg, with the back of the
  // forged dome let into the wood.
  function pin(x,y,z,lean){
    const g=new THREE.SphereGeometry(.0066,8,5);
    g.scale(1,.54,1);
    put("metal",g,x,y,z,"#73543c",{rx:PI/2+lean});
  }
  for(const side of [-1,1]){
    const toe=.424*side,dx=-.032*side;
    for(const front of [-1,1]){
      const z=.115*front,dz=-.047*front;
      timber(toe,.166,z,.068,.332,.052,oak,{dx,dz,r:.005});
      feet.push({x:toe,z,w:.058,d:.042});
      pin(toe+dx*.27,.09,z+dz*.27+.025*front,Math.atan(dz/.332));
    }
    timber(.392*side,.352,0,.092,.04,.252,"#e6d0b7");
    timber(.415*side,.09,0,.066,.042,.16,"#d4baa4");
  }
  timber(0,.09,0,.769,.032,.039,"#dbc1aa");
  // The bottom nests between the four flared staves. The broad sides
  // overlap the narrower end grain by the thickness of a board.
  const flare=.064,spread=.037;
  timber(0,.391,0,.964,.038,.156,oak,{dw:2*flare*.038/rise,dd:2*spread*.038/rise});
  for(const side of [-1,1]){
    timber(.494*side,bottom+rise/2,0,.024,rise,.156,oak,{dx:side*flare,dd:2*spread,rim:true});
    timber(0,bottom+rise/2,.088*side,1.012,rise,.02,oak,{dz:side*spread,dw:2*flare,rim:true});
    for(const t of [.18,.83])for(const end of [-1,1]){
      pin(end*(.494+flare*t),bottom+rise*t,(.098+spread*t)*side,side*Math.atan(spread/rise));
    }
  }

  // The visible edge turns back into a thin lining. Keep both sides
  // together at the hem, especially where it hangs below the trough.
  function line(surface,tint){
    const back=surface.clone(),ix=back.index.array;
    for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];
    const {position:b,normal:n}=back.attributes;
    const stride=surface.parameters.widthSegments+1;
    for(let i=stride+1;i<b.count-stride;i++){
      if(i%stride===0||i%stride===stride-1)continue;
      for(let c=0;c<3;c++)b.array[3*i+c]-=.00061*n.array[3*i+c];
    }
    back.computeVertexNormals();
    back.userData={roomRadiance:surface.userData.roomRadiance.slice()};
    put(cloth,back,0,0,0,tint);
  }

  // Flat beneath the loaves. At the back a handful of linen is caught
  // high between two rounds. On the near side the hem sits much lower.
  const sheet=new THREE.PlaneGeometry(1,1,88,32);
  const {position:p,uv}=sheet.attributes;
  const shade=sheet.userData.roomRadiance=new Float32Array(p.count*3);
  const gather=t=>t*(1.44-.44*t*t);
  for(let i=0;i<p.count;i++){
    const u=gather(uv.getX(i)*2-1),v=gather(1-2*uv.getY(i));
    const a=max(0,(abs(u)-.973)/.027),b=max(0,(abs(v)-.88)/.12);
    const s=hand*u,edge=max(a,b),corner=bell((s+.76)/.22);
    const fold=sin(19*s+phase+4*v)+.56*cos(37*s-5*v)+.24*sin(78*s+phase);
    const height=v<0?.071+.042*bell((s-.431)/.2)+.017*bell((s+.09)/.19)
      :.044+.027*bell((s-.10)/.29)+.012*bell((s-.87)/.11);
    const lift=max(a*a*(.046+.011*cos(5*v)),b*b*(height+.006*fold-.019*corner));
    // Follow the slope of each inner wall. Compress small gathers towards
    // the hem and spend texture space on the part that turns upright.
    p.setXYZ(i,u*(.494+.38*lift),bed+lift,v*(.0857+(.217-.009*fold)*lift));
    uv.setXY(i,.5+.407*u+.09*a*Math.sign(u),.585+.166*v+.18*b*Math.sign(v));
    // The transfer map carries the soft room light. Trace a tighter
    // shadow from the flat heel to the shoulder of the nearest loaf.
    // Keep the raised portion of the folded cloth exposed.
    let distance=2;
    for(const [x,z,w,,d] of rounds)
      distance=min(distance,hypot((hand*p.getX(i)-x)/w,(p.getZ(i)-z)/d));
    const contact=bell(max(0,distance-foot)/.435)*bell(lift/.048);
    const light=(.9+edge*(.11+.043*fold)-.086*bell((edge-.77)/.121))*(1-.76*contact);
    shade.set([light,light*.944,light*.857],3*i);
  }
  sheet.computeVertexNormals();
  put(cloth,sheet,0,0,0,"#ffebcb");
  line(sheet,"#e5cba4");

  // Tuck the spare towel behind the first loaf. A diagonal pinch runs
  // from the mound of spare fabric into the lower, pulled-out corner.
  const cols=66,rows=44,towel=new THREE.PlaneGeometry(1,1,cols,rows);
  const {position:q,uv:weave}=towel.attributes;
  const yarn=towel.userData.roomRadiance=new Float32Array(q.count*3);
  for(let i=0;i<q.count;i++){
    const j=Math.floor(i/(cols+1)),u=(i%(cols+1))/cols,s=east?1-u:u;
    const f=min(1,j/22),roll=min(1,max(0,(j-22)/5)),fall=max(0,(j-27)/17);
    const edge=min(u,1-u),hem=bell((min(cols*edge,rows-j)-1)/.79);
    const seam=s-.31-.22*f+.26*fall;
    const pinch=bell(seam/.136)+.4*bell((seam-.322)/.12);
    const pleat=Math.tanh(1.32*pinch-.71*bell((seam+.19)/.063)
      -.53*bell((seam-.178)/.049)+.15*sin(26*s-4*f+3*fall+phase));
    const x=hand*(-.382+(2*s-1)*(.091+.004*f+.013*fall)
      +.004*f+.005*sin(PI*f)+.019*fall**1.45);
    const corner=.34+.083*s+.012*bell((s-.55)/.153)-.009*bell((s-.241)/.13);
    const top=.530+.008*pinch;
    const mound=.077*bell((f-.518)/.315)*bell(seam/.274)
      +.021*pleat-.042*bell(edge/.096);
    const y=top+(bed+.00012-top)*(1-f)**2.2+mound*sin(PI*f)**2
      +.002*sin(PI*roll)+fall*(corner-top);
    const z=-.064+.173*f+.015*(1-cos(PI*roll))
      +roll*(.0035*pleat+.0013*hem)+fall*(.0037*pleat-.002*fall);
    q.setXYZ(i,x,y,z);
    weave.setXY(i,.12+.426*f+.057*roll+.277*fall,.28+.628*u);
    const stripe=.58*bell((edge-.088)/.019)+.42*bell((edge-.127)/.009);
    const k=.981+.097*pleat+.061*hem-.091*bell((rows-j-2)/.84);
    yarn.set([k*(1-.48*stripe),k*(.92-.87*stripe),k*(.81-.76*stripe)],3*i);
  }
  towel.computeVertexNormals();
  put(cloth,towel,0,0,0,"#ffebca");
  line(towel,"#ebd4b2");

  // Blunt the underside of each round at the proving cloth. Tip the cut
  // towards the doorway. Both cuts and raised, toasted lips change the mesh.
  function boule(x,z,w,h,d,angle,slashes){
    const lon=60,lat=34,g=new THREE.SphereGeometry(1,lon,lat);
    const {position:p,uv,normal}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
    const score=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
    g.setAttribute("uv2",score);
    const seed=random()*PI*2,c=cos(angle),s=sin(angle);
    const base=cos(stop);
    for(let j=0;j<=lat;j++){
      const t=stop*min(1,j/(lat-1)),r=j===lat?0:sin(t),b=cos(t);
      for(let k=0;k<=lon;k++){
        const i=j*(lon+1)+k,az=2*PI*k/lon;
        const a=-r*cos(az),f=r*sin(az),v=.86*f-.51*b;
        const across=a*c+v*s,along=v*c-a*s;
        const gap=slashes?min(abs(across),abs(abs(across)-.47)):min(abs(across),abs(along));
        const crown=min(1,max(0,(.86*b+.51*f-.14)*2));
        const cut=crown*bell(gap/.094),lip=crown*bell((gap-.148)/.067);
        const bump=.026*sin(8*a+seed)*cos(7*f)+.018*cos(10*a-4*f+seed);
        const radial=1+bump-.116*cut+.036*lip;
        p.setXYZ(i,a*w*radial,(b-base)*h*(1+.47*bump-.082*cut+.024*lip),f*d*radial);
        const tile=j===lat?0:.47*sin(t/2);
        uv.setXY(i,.5+tile*cos(az)+seed,.5+tile*sin(az)+.7*seed);
        light[i]=(.54+1.12*min(1,max(0,b+.45))+.16*crown)*(1-.29*lip)*(1-.28*a**6);
        score.setXY(i,cut,crown*(1-.73*lip));
      }
    }
    g.computeVertexNormals();
    // SphereGeometry duplicates the meridian and both poles for UVs.
    for(let j=0;j<=lat;j++){
      const first=j*(lon+1),last=first+lon;
      if(j===0||j===lat){
        for(let i=first;i<=last;i++)normal.setXYZ(i,0,j===0?1:-1,0);
      }else{
        const n=new THREE.Vector3().fromBufferAttribute(normal,first)
          .add(new THREE.Vector3().fromBufferAttribute(normal,last)).normalize();
        normal.setXYZ(first,n.x,n.y,n.z);
        normal.setXYZ(last,n.x,n.y,n.z);
      }
    }
    put("vellaraCrust",g,hand*x,bed,z,"#fffdf6");
  }
  for(const round of rounds)boule(...round);
  return feet;
}
