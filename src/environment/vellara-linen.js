// Vellara guest beds. Local z runs from the head rail towards the foot.
// These pieces share the frame's owner and both existing textile batches.
function vellaraBedLinen(f,u,floor,width,length,seed,bounce){
  const rand=rng32(seed),pi=Math.PI,tau=2*pi,half=width*.5;
  const phase=tau*rand(),turn=rand()-.5,offset=.589+rand()*.044;
  const [wool,border]=[
    ["#bc6b51","#e6ba84"],["#658e8b","#e9d1a1"],["#989976","#e1c999"],
    ["#946774","#dbb782"],["#708ea1","#dfceac"]
  ][Math.floor(5*rand())];
  const duck="vellaraDuck",spread="vellaraBedspread";
  const white=rand()<.5?"#fff7de":"#fff1d7",pillow="#fff5d9";
  const put=(mat,g,tint)=>{
    if(bounce)bounce(g);
    fput(mat,g,f,u,floor,0,tint);
  };
  const sq=x=>x*x,clamp=x=>Math.min(1,Math.max(0,x));
  // In the duck atlas, reserve the printed hotel transfers for luggage.
  // The wool has its own repeating weave. UVs there follow the cut cloth.
  function sew(nx,nz,sample,dye,mat=duck){
    const g=new THREE.PlaneGeometry(1,1,nx,nz);
    const {position:p,uv}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
    for(let j=0,i=0;j<=nz;j++)for(let a=0;a<=nx;a++,i++){
      const s=a/nx,t=j/nz,[x,y,z,gain,U,V]=sample(s,t,a,j);
      p.setXYZ(i,x,y,z);
      if(mat===spread)uv.setXY(i,U,V);
      else uv.setXY(i,.014+.972*s,.973-.726*t);
      light[i]=gain;
    }
    g.computeVertexNormals();
    put(mat,g,dye);
  }
  function edging(points,r,tint,loop=false){
    const path=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v)),loop);
    put("plain",new THREE.TubeGeometry(path,points.length,r,4,loop),tint);
  }
  function trace(n,fn){return Array.from({length:n+1},(_,i)=>fn(i/n));}

  // A single swept cushion profile forms both raised welts and their
  // recessed seams. The shoulder rounds into the fitted cotton above.
  const outline=[[.034,.494,.81],[.016,.489,.89],[.007,.473,.74],[.004,.469,1.12],
    [.003,.465,1.15],[.006,.461,.56],[.004,.417,.9],[.006,.364,.69],
    [.003,.36,.94],[.004,.356,.91],[.008,.352,.64],[.033,.335,.46]];
  function welt(i,j){
    const [inset,y,k]=outline[j],corner=Math.floor(i/8)%4;
    const a=(corner+Math.min(1,(i%8)/7))*pi*.5;
    const x=(corner===0||corner===1?1:-1)*(half-.058);
    const z=length*.5+(corner===0||corner===3?1:-1)*(length*.5-.058);
    return [x+(.058-inset)*Math.sin(a),y,z+(.058-inset)*Math.cos(a),k];
  }
  sew(32,outline.length-1,(s,t,i,j)=>welt(i,j),"#e3c69c");
  for(const top of [true,false]){
    // Match every welt vertex so square corners cannot poke through.
    const j=top?0:outline.length-1;
    const pts=[0,outline[j][1],length*.5],uv=[.5,.6],indices=[];
    for(let i=0;i<32;i++){
      const [x,y,z]=welt(i,j),a=i+1,b=(i+1)%32+1;
      pts.push(x,y,z);
      uv.push(.5+x/width,.25+.7*z/length);
      indices.push(0,top?a:b,top?b:a);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(pts,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    g.userData.hearthLight=new Float32Array(33).fill(top?.72:.38);
    put(duck,g,"#e3c69c");
  }

  // Give the cotton a little slack at the head. The tension in the sheet
  // changes direction as it passes over the two rolled mattress shoulders.
  const across=36;
  const sheet=(s,t)=>{
    const a=2*s-1,lip=clamp((Math.abs(a)*18-14)/4);
    const angle=lip*pi*.5;
    const x=(half-.038)*Math.max(-1,Math.min(1,18*a/14))+
      Math.sign(a)*(.048*Math.sin(angle)+.003*lip);
    const z=.018+(length-.054)*t;
    const tuck=.0027*Math.sin(31*x+17*z+phase)+.0024*Math.cos(27*x-22*z+phase);
    const shade=.94-.45*Math.exp(-sq((z-.264)/.205))-.26*lip;
    return [x,.508-.11*sq(lip)+tuck,z,shade+32*tuck];
  };
  sew(across,21,sheet,white);

  // Stuffed pillows, front and back joined at a pinched edge. The small
  // gathers start at the seam. The weight of the filling softens them
  // towards the middle, where there is a shallow hollow in the cotton.
  const count=width>=1.14?2:1;
  for(let id=0;id<count;id++){
    const sign=count===1?1:id?1:-1;
    const cx=count===1?turn*.084:sign*half*.51;
    const w=count===1?Math.min(.403,half-.078):half*.452;
    const d=.2+.012*rand(),bias=(rand()-.5)*.053;
    const dz=.256+(rand()-.5)*.027,slant=(rand()-.5)*.036;
    const crease=tau*rand(),hollow=.014+.023*rand();
    function caseAt(a,b,top=true){
      const fill=Math.sqrt(Math.max(0,(1-a**4)*(1-b**4)));
      const seam=.58-.029*b+slant*a+.009*Math.sin(a*6+b*4+crease);
      const pinch=.021*Math.sin(19*b-7*a+crease)*a**4+.024*Math.cos(25*a+5*b+crease)*b**4;
      const dent=hollow*Math.exp(-8*sq(a-.26*turn)-5*sq(b+.02));
      const y=top?seam+(.121-dent)*fill+pinch*fill:.515+(seam-.515)*sq(1-fill);
      const x=w*a*(.964+.034*b*b)+bias*b*.5;
      const z=d*b*(.962+.032*a*a)-bias*a*.5;
      return [cx+x,y,dz+z,(top?.91+.18*fill-4*dent:.49)+6*pinch];
    }
    const nx=24,nz=16;
    sew(nx,nz,(s,t)=>caseAt(2*s-1,2*t-1),pillow);
    sew(nx,nz,(s,t)=>caseAt(1-2*s,2*t-1,false),white);
    const rim=[];
    for(const [n,edge] of [[nx,t=>[2*t-1,-1]],[nz,t=>[1,2*t-1]],
      [nx,t=>[1-2*t,1]],[nz,t=>[-1,1-2*t]]])
      for(let i=0;i<n;i++)rim.push(caseAt(...edge(i/n)));
    edging(rim,.0032,"#dbccb1",true);
    // French seam beside the folded envelope closure.
    for(const a of [.751,.779])edging(trace(nz,t=>caseAt(sign*a,2*t-1)),.0015,"#d5c6ad");
  }

  // A heavy coverlet. Horizontal distance turns into hanging length over
  // the edge. Narrow flutes gather on the side drops. The foot rolls under
  // between the ticking and the end rail, leaving the lower corners loose.
  const start=(s)=>offset+.072*turn*(2*s-1)+.013*Math.sin(8*s+phase);
  const span=length-.057-offset;
  function cloth(s,t){
    const a=2*s-1,sign=Math.sign(a),edge=clamp((Math.abs(a)*18-12)/6);
    const acrossTop=Math.max(-1,Math.min(1,a*1.5));
    const lip=clamp(edge*2.25)*pi*.5;
    const foot=clamp((t-1)*6),rolled=foot*pi/2;
    const z0=start(s),dist=Math.min(t,1)*(length-.057-z0);
    const ribs=Math.sin(21*dist+phase+sign*1.34+edge)+.43*Math.sin(37*dist-3*edge);
    const x=acrossTop*(half-.041)+sign*(.076*Math.sin(lip)+edge*(.007+.012*ribs));
    const z=z0+dist+.066*Math.sin(rolled)+.007*edge*Math.sin(11*a+t*8);
    const valley=Math.sin(12*x+7*t+phase)+.48*Math.cos(21*x-9*t+phase);
    const ridge=Math.cos(28*dist+5*x+phase)*Math.exp(-sq(3*dist));
    // A diagonal pinch pulled up by a hand. Compress it into a low ridge
    // instead of making every seed an undulating wave across the whole bed.
    const pull=dist-.44-.16*Math.sin(4*x+phase)-.095*x;
    const roll=Math.exp(-sq(17*pull))*(.62+.38*Math.sin(7*x+phase));
    const folds=.012*valley+.013*ridge+.036*roll+.004*Math.sin(32*x-17*t+phase);
    const drape=.286+.025*sign*turn+.025*Math.cos(7*t+phase)+.012*ribs;
    const y=.559+folds*(1-.65*edge)-drape*edge**1.65-.097*foot*foot*(1-.72*edge);
    const k=.93+.12*valley+.11*ridge+.16*roll-edge*(.18-.12*ribs)-.14*foot;
    return [x,y,z,k,acrossTop*(half-.041)+sign*edge*.31,dist+foot*.119];
  }
  // Follow the actual edge segments when tying the warp into tassels.
  // Each knot shares a root then splits into two differently weighted tails.
  const ends=[[],[]];
  function band(t0,t1,n,tint){
    for(let i=0;i<n;i++)for(const s of [0,1])ends[s].push(cloth(s,t0+(t1-t0)*i/n));
    sew(across,n,(s,t)=>cloth(s,t0+(t1-t0)*t),tint,spread);
  }
  const stripe=.014/span,trim=.883-.021*rand();
  band(0,trim,28,wool);
  band(trim,trim+stripe,1,border);
  band(trim+stripe,trim+2*stripe,1,wool);
  band(trim+2*stripe,trim+4*stripe,2,border);
  band(trim+4*stripe,1,4,wool);
  band(1,1+1/6,5,wool);

  for(const side of [0,1]){
    const pts=[],uv=[],shade=[],indices=[];
    const hem=ends[side];
    for(let j=1;j<hem.length;j++){
      const a=hem[j-1],b=hem[j],n=Math.round((b[2]-a[2])/.014);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n;
        const x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]),z=a[2]+t*(b[2]-a[2]);
        const shift=(rand()-.5)*.009,h=.029+rand()*.009;
        const k=shade.length;
        for(const [dz,dy] of [[-.005,0],[.005,0],[-.002,.009],[.002,.009],
          [shift-.005,h],[shift+.002,h*.89],[shift+.006,h*1.02]]){
          pts.push(x+.002*Math.sin(dy*90),y-dy,z+dz);
          shade.push(.69+rand()*.28);
          uv.push(.63+dz,.72-dy);
        }
        for(const [l,r,v] of [[0,1,2],[1,3,2],[2,3,5],[2,5,4],[3,6,5]])
          indices.push(k+l,k+(side?r:v),k+(side?v:r));
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(pts,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();g.userData.hearthLight=shade;
    put(duck,g,border);
  }

  // The white turn-back folds up out of the bottom sheet. Its trailing
  // edge is slightly skew to the woven border, with two lines of hemstitch.
  function fold(s,t){
    const q=cloth(s,.131*t+.008*Math.sin(pi*s));
    const side=clamp((Math.abs(2*s-1)*18-12)/6);
    const lift=.016+.011*Math.sin(t*pi)+.005*Math.cos(31*s+phase+8*t);
    q[0]+=Math.sign(s-.5)*.005*side;
    q[1]+=lift-.005*side;
    q[2]-=.015*(1-t);
    q[3]=.96-.14*side+.06*Math.sin(pi*t);
    return q;
  }
  sew(across,7,fold,white);
  // Close the rolled leading edge to the underside of the plain cotton.
  sew(across,3,(s,t)=>{
    const p=fold(s,0),q=cloth(s,0);
    return [p[0]+(q[0]-p[0])*(1-t),q[1]+(p[1]-q[1])*t,
      q[2]+(p[2]-q[2])*t-.01*Math.sin(pi*t),.71+.19*t];
  },white);
  for(const t of [6/7,1])edging(trace(across,s=>fold(s,t)),.0021,"#d7bf9d");
}
