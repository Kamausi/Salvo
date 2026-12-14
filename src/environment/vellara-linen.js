// Vellara guest beds. Local z runs from the head rail towards the foot.
// These pieces share the frame's owner and both existing textile batches.
function vellaraBedLinen(f,u,floor,width,length,seed,bounce){
  const rand=rng32(seed),pi=Math.PI,tau=2*pi,half=width*.5;
  // Material choice and undisturbed, half drawn or pushed-back folds
  // use an isolated stream. Changing fringe density cannot move a pillow.
  const loom=rng32(seed^7820),design=Math.floor(6*loom()),state=Math.floor(3*loom());
  const side=loom()<.5?-1:1,draw=[.025,.38,.68][state];
  const phase=tau*rand(),turn=rand()-.5,offset=.563+rand()*.035;
  const [plate,wool,border]=[
    [0,"#b2634b","#e5c199"],[0,"#6a889b","#c7b99b"],[1,"#fcfaf6","#8d9ba7"],
    [2,"#f8f2e8","#954834"],[3,"#e7ebf1","#e3cda6"],[0,"#939676","#cfba94"]
  ][design];
  const duck="vellaraDuck",spread="vellaraBedspread";
  const white=rand()<.5?"#fff7de":"#fff1d7",pillow="#fff5d9";
  const put=(mat,g,tint)=>{
    if(bounce)bounce(g);
    fput(mat,g,f,u,floor,0,tint);
  };
  const sq=x=>x*x,clamp=x=>Math.min(1,Math.max(0,x));
  // In the duck atlas, reserve the printed hotel transfers for luggage.
  // Canvas V is flipped. Leave space for mip filtering on every edge.
  function sew(nx,nz,sample,dye,mat=duck){
    const g=new THREE.PlaneGeometry(1,1,nx,nz);
    const {position:p,uv}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
    for(let j=0,i=0;j<=nz;j++)for(let a=0;a<=nx;a++,i++){
      const s=a/nx,t=j/nz,[x,y,z,gain,U,V]=sample(s,t,a,j);
      p.setXYZ(i,x,y,z);
      if(mat===spread)uv.setXY(i,((plate&1)+.5+U/2.22)*.5,1-((plate>>1)+.054+V/2.04)*.5);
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
  const across=52;
  const start=s=>{
    const a=s*2-1;
    const gathered=clamp(.51+.68*side*a+.13*Math.sin(5*a+phase));
    const pulled=state===2?.46+.54*gathered:gathered;
    return offset+draw*pulled+.071*turn*a+.016*Math.sin(8*s+phase);
  };
  // A few soft compression ridges trail from the drawn side into the
  // exposed part of the sheet. The cotton is still taut under the pillows.
  const pillows=[];
  const cottonAt=(x,z)=>.508+.0027*Math.sin(31*x+17*z+phase)+.0024*Math.cos(27*x-22*z+phase);
  function sheet(s,t){
    const a=2*s-1,lip=clamp((Math.abs(a)*26-20)/6),angle=lip*pi*.5;
    const x=(half-.038)*Math.max(-1,Math.min(1,26*a/20))+
      Math.sign(a)*(.048*Math.sin(angle)+.003*lip);
    const z=.018+(length-.054)*t;
    const pull=z-start(.5+x/(2*half));
    const ridge=Math.exp(-sq((z-.66+side*x*.27+.09*Math.sin(5*x+phase))/.052));
    const pinch=Math.cos(41*x+side*33*z+phase)*Math.exp(-sq((z-.81)/.27));
    const tuck=draw*(.026*ridge+.009*pinch)*clamp((z-.46)*8)*(1-lip);
    // Occlusion follows each shifted, tilted pillow instead of running
    // in a horizontal line across the entire head end of the sheet.
    let occlusion=0;
    for(const {cx,dz,w,d,bias} of pillows){
      const a=(x-cx)/w,b=(z-dz)/d;
      const r=(a-bias*b/(2*w))**4+(b+bias*a/(2*d))**4;
      occlusion=Math.max(occlusion,1/(1+.72*r*r));
    }
    const shade=.96-.69*occlusion-.26*lip-.38*Math.exp(-sq(pull/.095));
    return [x,cottonAt(x,z)-.11*sq(lip)+tuck,z,Math.max(.2,shade+20*tuck)];
  }

  // Stuffed pillows, front and back joined at a pinched edge. The small
  // gathers start at the seam. The weight of the filling softens them
  // towards the middle, where there is a shallow hollow in the cotton.
  const count=width>=1.14?2:1;
  for(let id=0;id<count;id++){
    const sign=count===1?1:id?1:-1;
    const rumpled=state>0&&sign===side;
    const cx=count===1?turn*.103:sign*half*.493;
    const w=count===1?Math.min(.386,half-.086):half*.424;
    const d=.191+.016*rand(),bias=(rand()-.5)*(rumpled?.152:.076);
    const dz=.268+(rumpled?.054:0)+.022*rand(),slant=(rand()-.5)*.046;
    const crease=tau*rand(),hollow=rumpled?.062:.016+.028*rand();
    const loft=.094+.031*rand()-(rumpled?.021:0),lean=rumpled?.012:.029+.028*rand();
    pillows.push({cx,dz,w,d,bias});
    const dentX=turn*.66+(rand()-.5)*.29;
    function caseAt(a,b,top=true){
      const fill=Math.sqrt(Math.max(0,(1-a**4)*(1-b**4)));
      const seam=Math.max(.522,.568-lean*b+slant*a+.011*Math.sin(a*6+b*4+crease)-.016*sq(a*b));
      const pinch=.021*Math.sin(19*b-7*a+crease)*a**4+.024*Math.cos(25*a+5*b+crease)*b**4;
      const dent=hollow*Math.exp(-7*sq(a-dentX)-4*sq(b-.09));
      const valley=Math.exp(-sq((a-.21*Math.sin(4*b+crease)-dentX-.42)*9));
      const wrinkle=(.008+.012*state)*valley*Math.exp(-sq((b-.51)*2.2));
      const x=w*a*(.94+.045*b*b)+bias*b*.5;
      const z=d*b*(.958+.04*a*a)-bias*a*.5;
      const base=cottonAt(cx+x,dz+z);
      const y=top?seam+Math.max(.014,loft-dent-wrinkle+pinch)*fill:base+(seam-base)*sq(1-fill);
      return [cx+x,y,dz+z,(top?.81+.23*fill-4*dent-6*wrinkle:.33)+4*pinch];
    }
    const nx=30,nz=20;
    sew(nx,nz,(s,t)=>caseAt(2*s-1,2*t-1),pillow);
    sew(nx,nz,(s,t)=>caseAt(1-2*s,2*t-1,false),white);
    const rim=[];
    for(const [n,edge] of [[nx,t=>[2*t-1,-1]],[nz,t=>[1,2*t-1]],
      [nx,t=>[1-2*t,1]],[nz,t=>[-1,1-2*t]]])
      for(let i=0;i<n;i++)rim.push(caseAt(...edge(i/n)));
    edging(rim,.0027,"#bdaa8f",true);
    // French seam beside the folded envelope closure.
    for(const a of [.751,.779])edging(trace(nz,t=>caseAt(sign*a,2*t-1)),.0015,"#d5c6ad");
  }

  sew(across,56,sheet,white);

  // A heavy coverlet. Horizontal distance turns into hanging length over
  // the edge. Narrow flutes gather on the side drops. The foot rolls under
  // between the ticking and the end rail, leaving the lower corners loose.
  // The weave follows the original length. Where one side is drawn up,
  // compress the length in the first half and distribute it into folds.
  const span=length-.057-offset;
  function cloth(s,t){
    const a=2*s-1,sign=Math.sign(a),edge=clamp((Math.abs(a)*26-17)/9);
    const acrossTop=Math.max(-1,Math.min(1,a*26/17));
    const lip=clamp(edge*2.5)*pi*.5;
    const foot=clamp((t-1)*6),rolled=foot*pi/2;
    const z0=start(s),portion=Math.min(t,1);
    const dist=portion*span;
    const compression=clamp((z0-offset)*1.6);
    const ribs=Math.sin(21*dist+phase+sign*1.34+edge)+.43*Math.sin(37*dist-3*edge);
    // The loose corners turn back toward the end rail only after the
    // fabric clears the ticking. They still hang to either side on top.
    const corner=clamp((foot-.55)/.45);
    const returnFold=edge**1.7*corner*corner*(3-2*corner);
    const overhang=.073*Math.sin(lip)+edge*(.009+.012*ribs);
    const x=acrossTop*(half-.041)+sign*(overhang-returnFold*(.058+.009*sign*turn));
    const z=z0+portion*(length-.057-z0)+.077*Math.sin(rolled)+
      .007*edge*Math.sin(11*a+t*8)+.012*returnFold;
    const valley=Math.sin(12*x+7*t+phase)+.48*Math.cos(21*x-9*t+phase);
    const ridge=Math.cos(28*dist+5*x+phase)*Math.exp(-sq(3*dist));
    const pull=dist-.44-.16*Math.sin(4*x+phase)-.095*x;
    const roll=Math.exp(-sq(17*pull))*(.62+.38*Math.sin(7*x+phase));
    const lift=dist+.11*Math.sin(5*x+phase)-.17*side*x;
    const bunch=Math.exp(-sq((lift-.17)*12))+.65*Math.exp(-sq((lift-.39)*16));
    const trough=Math.exp(-sq((lift-.024)*16))+.75*Math.exp(-sq((lift-.3)*21));
    const slack=compression*(.093*bunch-.014*trough+.041*Math.exp(-sq((lift-.25)*4)));
    const folds=.011*valley+.011*ridge+.032*roll+.006*Math.sin(32*x-17*t+phase)+slack;
    const drape=.284+.045*sign*turn+.029*Math.cos(7*t+phase)+.012*ribs-.046*compression;
    const depth=.156+.028*Math.sin(phase)**2;
    const y=.564+folds*(1-.65*edge-.42*foot*(1-edge))-drape*edge**1.78-depth*foot*foot*(1-.86*edge);
    const k=.91+.097*valley+.08*ridge+.13*roll-edge*(.21-.14*ribs)-.17*foot+
      compression*(.17*bunch-.32*trough);
    return [x,y,z,k,acrossTop*(half-.041)+sign*edge*.31,dist+foot*.21];
  }
  // Follow the actual edge segments when tying the warp into tassels.
  // Each knot shares a root then splits into two differently weighted tails.
  const ends=[[],[]];
  function band(t0,t1,n,tint){
    for(let i=0;i<n;i++)for(const s of [0,1])ends[s].push(cloth(s,t0+(t1-t0)*i/n));
    sew(across,n,(s,t)=>cloth(s,t0+(t1-t0)*t),tint,spread);
  }
  const stripe=(design===0?.027:.013)/span,trim=.81+.044*rand();
  band(0,trim,46,wool);
  if(plate===0){
    band(trim,trim+stripe,1,border);
    band(trim+stripe,trim+2.5*stripe,2,wool);
    band(trim+2.5*stripe,trim+4.5*stripe,2,border);
    band(trim+4.5*stripe,1,6,wool);
  }else band(trim,1,9,wool);
  band(1,1+1/6,7,wool);
  // Turn the last centimetre of wool back under. Continue into the
  // ticking at the foot, tapering to the two free hanging corners.
  sew(across,4,(s,t)=>{
    const p=cloth(s,1+1/6),edge=clamp((Math.abs(2*s-1)*26-17)/9);
    p[1]-=.006*Math.sin(t*pi);
    p[2]-=(.026-.017*edge)*t;
    p[3]*=1-.6*t;
    p[5]+=.023*t;
    return p;
  },wool,spread);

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
    const width=state===0?.112:state===1?.143+.061*side*(s-.5):
      .052+.083*Math.exp(-sq((s-.5-.2*side)*4));
    const q=cloth(s,width*t);
    const drop=clamp((Math.abs(2*s-1)*26-17)/9);
    const lift=.016+.011*Math.sin(t*pi)+.005*Math.cos(31*s+phase+8*t);
    q[0]+=Math.sign(s-.5)*.005*drop;
    q[1]+=lift-.005*drop;
    q[2]-=.015*(1-t);
    q[3]=.96-.14*drop+.06*Math.sin(pi*t);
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
