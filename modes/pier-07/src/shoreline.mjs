// Terraces face the water across the mouth of the harbor. All distances
// are metric, measured from the centerline at the end of the pier.
export function shoreline({tri,box,beam,rng}){
  const {sin,cos,exp,floor,min,max,abs,hypot,PI}=Math;
  const tau=PI*2,uniform=(a,b)=>a+(b-a)*rng(),pick=items=>items[floor(rng()*items.length)];
  const mix=(a,b,t)=>a+(b-a)*t, fade=u=>u*u*(3-2*u);
  const smooth=(lo,hi,t)=>fade(max(0,min(1,(t-lo)/(hi-lo))));
  const quad=(m,a,b,c,d,o)=>{tri(m,a,b,c,o);tri(m,a,c,d,o)};
  const bell=x=>exp(-x*x);
  const N=128,field=Float32Array.from({length:N*N},()=>2*rng()-1);
  const at=(i,j)=>field[(i&127)+(j&127)*N];
  function noise(x,z){
    const i=floor(x),j=floor(z),a=fade(x-i),b=fade(z-j);
    return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b);
  }
  // The central inlet is deeper than the rocky points to the sides. Keep
  // its outline inside the water patch, also from the reflection camera.
  const seaEdge=a=>162+44*smooth(.36,.93,cos(a))+6*sin(3*a)+3*cos(7*a)+1.8*sin(17*a+.7);
  const world=(a,d,y)=>[d*sin(a),y,-17-d*cos(a)];
  function elevation(a,d){
    const r=d-seaEdge(a),x=d*sin(a),z=d*cos(a);
    const f=noise(x*.038,z*.038),g=noise(x*.095,z*.095);
    // Keep the quay nearly level. Farther up, gullies divide the villas
    // into separate hill neighborhoods with their own terraced profiles.
    const bluff=noise(.025*x+.43,.032*z+1.77);
    const fold=.5+.5*sin(24*a+.23+bluff*2.1);
    const apron=.69+max(0,min(32,r-5))*(.292+.069*bluff)
      +(.82*f+.43*g)*smooth(4,17,r)
      +(5.65*fold*fold+1.6*bluff)*smooth(9,36,r);
    // Low, cultivated spurs fall off to the east. Leave the first 30 m
    // to the port and keep the olive belt below the limestone escarpment.
    const flank=11-8*sin(6*a+.35)+2*noise(.017*x,.026*z);
    const hills=bell((r-55-3*f-1.9*g)/14)*(flank+1.8*g)*smooth(30,56,r);
    if(d<226)return apron+hills;
    // Distinct coastal ridge and main divide. Stretch erosion down the
    // fall line, with narrow gullies between fluted outcrops.
    const u=x+.21*z+3*f+1.4*g,v=z-.34*x+5*f;
    const basin=noise(.021*u,.016*v);
    const ridge=noise(.068*u,.031*v);
    const saddle=1.-.28*bell((sin(a)+.08)/.124)-.18*bell((sin(a)-.68)/.116);
    const main=bell((d-325-4*ridge-5*sin(7*a))/25)*(60-19*sin(4*a-.19)+6*basin)*saddle;
    const spur=bell((d-286+4*basin+4*sin(5*a+.51))/21)*(31-16*sin(5*a+.49)+6*basin);
    let rock=0;
    for(let s=11;s>=1;s*=.49){
      const erosion=noise((u-.06*d)/s,v/(2.3*s));
      rock+=s*(.34-abs(erosion))*.72;
    }
    const mass=max(main,spur)+.37*min(main,spur);
    return apron+max(hills,mass)+.18*min(hills,mass)
      +(rock+1.9*g+2.95*ridge)*smooth(7,41,mass);
  }
  const cols=494,rows=44,land=[],shelf=[-3,-.6,1.2,3.9,6.5,9.7,13.8,17.8,22,26,31];
  for(let i=0;i<cols;i++){
    const s=i*tau/cols-PI,a=s-.62*sin(s), d0=seaEdge(a),row=[];
    for(let k=0;k<=rows;k++){
      let d=k<shelf.length?d0+shelf[k]:
        mix(d0+35,347,(k-shelf.length)/(rows-shelf.length))+uniform(-1.04,1.04);
      if(k<3)d+=uniform(-.38,.38);
      const h=k===0?-2.75:k===1?uniform(-.12,.46):elevation(a,d);
      row.push(world(a,d,h));
    }
    land.push(row);
  }
  // Beyond the real-time shadow atlas, estimate the horizon from the
  // actual tessellated mountains. The small angle lookup bounds the search
  // for a strip. Every sample uses its two neighbouring radial profiles.
  const angle=land.map(row=>Math.atan2(row[0][0],-row[0][2]-17));
  angle[0]=-PI;
  const lookup=new Uint16Array(4096);
  for(let i=0,j=0;i<lookup.length;i++){
    while(j<cols-1 && angle[j+1]<=tau*i/lookup.length-PI)j++;
    lookup[i]=j;
  }
  function ground(x,z){
    const a=Math.atan2(x,-17-z),d=hypot(x,z+17);
    let i=lookup[min(4095,floor((a+PI)*4096/tau))];
    while(i+1<cols && angle[i+1]<a)i++;
    const next=(i+1)%cols,u=(a-angle[i])/((next?angle[next]:PI)-angle[i]);
    function sample(index){
      const r=radius[index],p=land[index];
      if(d<r[0])return -.62;
      if(d>=r[rows])return p[rows][1];
      let k=0;
      const start=shelf.length;
      if(d>r[start]){
        k=min(rows-1,start+floor((rows-start)*(d-r[start])/(r[rows]-r[start])));
        if(r[k]>d)k--;
      }
      while(r[k+1]<d)k++;
      return mix(p[k][1],p[k+1][1],(d-r[k])/(r[k+1]-r[k]));
    }
    return mix(sample(i),sample(next),u);
  }
  const radius=land.map(row=>row.map(p=>hypot(p[0],p[2]+17)));
  const visibility=new Map();
  const sun=Math.atan2(-.53,.58),pitch=.62/hypot(.53,.58);
  const directions=Array.from({length:6},(_,i)=>[cos(sun+i*tau/6),sin(sun+i*tau/6)]);
  const samples=[4,9,17,32,62];
  const survey=p=>{
    if(visibility.has(p))return visibility.get(p);
    const [x,y,z]=p;
    let sky=0,light=1;
    for(let i=0;i<directions.length;i++){
      const [dx,dz]=directions[i];
      let horizon=0;
      for(const r of samples)horizon=max(horizon,(ground(x+r*dx,z+r*dz)-y-.38)/r);
      sky+=1/(1+horizon*horizon);
      if(i===0)light=1-smooth(pitch-.22,pitch+.18,horizon);
    }
    const uv=[sky/directions.length,light];
    visibility.set(p,uv);
    return uv;
  };
  function slope(a,b,c){
    tri('plain',a,b,c,{terrain:true,color:'#716747',uv:[survey(a),survey(b),survey(c)]});
  }
  for(let i=0;i<cols;i++){
    const a=land[i],b=land[(i+1)%cols];
    for(let k=0;k<rows;k++){
      if(k<3)quad('plain',a[k],b[k],b[k+1],a[k+1],{color:k?'#908776':'#666557'});
      else if((i+k)%2){
        slope(a[k],b[k],b[k+1]);slope(a[k],b[k+1],a[k+1]);
      }else{
        slope(b[k],b[k+1],a[k+1]);slope(b[k],a[k+1],a[k]);
      }
    }
  }
  // Olive orchards, wild scrub and occasional tall cypresses. Keep trees
  // welded to the slope and taper into it, including on the narrow terraces.
  const olives=['#6d743b','#677550','#637143','#85894d','#6c7949','#757e46','#828357'];
  const cypress=['#3b4b29','#48572a','#556636','#475731'];
  function crown(x,z,h,column=false){
    const y=ground(x,z)-.11;
    const r=h*(column?uniform(.101,.155):uniform(.5,.82));
    const a=uniform(0,PI),color=pick(column?cypress:olives);
    const root=[x,y-h*.54,z],tip=[x+r*uniform(-.16,.19),y+h,z+r*.18];
    const sprig=column?.69:.75;
    const lower=[],upper=[];
    for(let j=0;j<4;j++){
      const t=a+j*PI*.5+uniform(-.16,.16);
      const u=r*uniform(.81,1.22),v=r*uniform(.55,.9);
      lower.push([x+u*cos(t),y+uniform(.12,.24)*h,z+u*sin(t)]);
      upper.push([x+v*cos(t+.37),y+(sprig-uniform(0,.19))*h,z+v*sin(t+.37)]);
    }
    const sun=1-smooth(.16,.8,(ground(x+5,z-4.6)-y-h)/6.8);
    const face=(a,b,c)=>tri('plain',a,b,c,{terrain:true,color,uv:
      [a,b,c].map(p=>[-max(.28,(p[1]-y)/h+.14),sun])});
    for(let j=0;j<4;j++){
      const a=lower[j],b=lower[(j+1)%4],c=upper[(j+1)%4],d=upper[j];
      face(a,b,root);face(a,d,b);face(d,c,b);face(d,tip,c);
    }
  }
  // Little ports follow the curvature of the bay. The seafront carries
  // shop awnings. Back streets and villa gardens step up the hillside.
  const coves=[[-1.62,5],[-1.04,7],[-.61,6],[-.17,14],[.52,7],[1.12,7],[1.68,6]];
  const stucco=['#fceacb','#eec195','#fdf4e5','#ffe0ad','#ffefd2','#bc7867','#ebd7bc','#ebaf8a'];
  function house(a,r,storeys,tower=false){
    const d=seaEdge(a)+r,[x,,z]=world(a,d,0);
    const tangent=(seaEdge(a+.008)-seaEdge(a-.008))/.016;
    const yaw=a-.84*Math.atan2(tangent,d)+uniform(-.22,.145);
    const p=(u,v,w)=>[x+u*cos(yaw)-w*sin(yaw),v,z+w*cos(yaw)+u*sin(yaw)];
    const add=(m,u,v,w,l,h,b,color)=>box(m,p(u,v,w),[l,h,b],{color,rot:[0,-yaw,0]});
    const panel=(u,y,w,s,h,c)=>quad('plain',p(u-s,y,w),p(u+s,y,w),p(u+s,y+h,w),p(u-s,y+h,w),{color:c});
    const W=uniform(2.22,3.20),D=uniform(1.91,2.63);
    const corners=[p(-W,0,D),p(W,0,D),p(-W,0,-D),p(W,0,-D)].map(q=>ground(q[0],q[2]));
    const base=max(corners[0],corners[1],.64)+uniform(.03,.23);
    const bottom=min(...corners)-.6;
    const floorHeight=uniform(2.32,2.84);
    const top=base+storeys*floorHeight, height=top+uniform(.79,1.36);
    const walls=pick(stucco),roof=pick(['#d5976b','#856c5c','#edc7a1','#ad7c65','#70645b','#d69d73']);
    // Subdivide the front around each opening, avoiding coplanar detail
    // as the depth buffer loses precision beyond two hundred metres.
    const front=r<=10;
    const finish=front&&x%3>-.8?'plain':'plaster';
    const block={color:walls,tile:.315};
    const side=(u,w)=>p(u*W,top,w*D),low=(u,w)=>p(u*W,bottom,w*D);
    for(const k of [-1,1])
      quad(finish,low(k,k),low(k,-k),side(k,-k),side(k,k),block);
    quad(finish,low(1,-1),low(-1,-1),side(-1,-1),side(1,-1),block);
    quad(finish,side(-1,1),side(1,1),side(1,-1),side(-1,-1),block);
    if(r>10){
      const foot=bottom-.75;
      add('stone',0,(base+foot)*.5,0,2*W+.48,base-foot+.24,2*D+1.83,'#dfd6c7');
      panel(0,base+.06,D+1.12,W+.235,.16,'#ebccab');
    }else panel(0,bottom,D,W,base-bottom,'#b59d84');
    const hip=rng()<.63?uniform(.58,1.16):0;
    for(const s of [-1,1]){
      const w=W+.18,b=D+.23;
      quad('roof',p(-s*w,top,s*b),p(s*w,top,s*b),p(s*(w-hip),height,0),
        p(-s*(w-hip),height,0),{color:roof,tile:.41});
      if(hip>0) tri('roof',p(s*w,top,s*b),p(s*w,top,-s*b),p(s*(w-hip),height,0),{color:roof});
      else tri(finish,p(s*W,top,s*D),p(s*W,top,-s*D),p(s*W,height,0),block);
    }
    if(rng()<.52)add('plain',-W*.54,height-.18,-.61,.45,1.45,.46,'#bca089');
    const shade=pick(['#5a7169','#4a5846','#735345','#687981','#536364']);
    const bays=W<2.72?2:3;
    const spacing=2*W/bays;
    const shop=rng()<.363&&front;
    const arcade=front&&!shop&&cos(x*1.3)>.22;
    for(let j=0;j<storeys;j++){
      const level=base+j*floorHeight;
      const lintel=level+1.97;
      const eaves=j===storeys-1;
      const fill=(u,y,s,h,c=walls)=>{
        if(c!==walls||finish==='plain')panel(u,y,D,s,h,c);
        else quad(finish,p(u-s,y,D),p(u+s,y,D),p(u+s,y+h,D),p(u-s,y+h,D),block);
      };
      fill(0,lintel,W,floorHeight-1.97-(eaves?.16:0));
      if(eaves)fill(0,level+floorHeight-.16,W,.16,'#988270');
      for(let k=0;k<bays;k++){
        const u=spacing*(k+.5)-W;
        const entrance=!j&&(shop||k===0||arcade);
        const s=entrance?.53:.277,h=entrance?1.97:1.15;
        const v=lintel-h;
        const trim=!entrance&&rng()<.47?.22:0;
        const outer=s+trim,margin=spacing/2-outer;
        const glass=rng()<.36?shade:pick(['#463f3a','#66818d','#634e40','#897968']);
        if(arcade&&!j){
          const arch=sign=>p(u+sign*s,lintel-.38,D);
          const apex=sign=>p(u+sign*s*.4,lintel,D);
          fill(u,v,s,h-.38,glass);
          quad('plain',arch(-1),arch(1),apex(1),apex(-1),{color:glass});
          for(const sign of [-1,1])
            tri(finish,arch(sign),p(u+sign*s,lintel,D),apex(sign),block);
        }else fill(u,v,s,h,glass);
        if(!entrance)fill(u,level,spacing*.5,v-level);
        for(const sign of [-1,1]){
          if(trim)fill(u+sign*(s+trim*.5),v,trim*.5,h,shade);
          fill(u+sign*(outer+margin*.5),v,margin*.5,h);
        }
      }
      if(j>0&&rng()<.48){
        const q=pick([-.77,.57,0]);
        add('plain',q,level+.23,D+.27,2.57,.19,.68,'#e3d8ca');

        panel(q,level+.83,D+.64,1.27,.067,shade);
        for(let k=-3;k<=3;k++)panel(q+k*.41,level+.41,D+.64,.042,.43,shade);
      }
    }
    if(shop){
      const c=pick(['#d48949','#ffdfae','#427071','#b76146']);
      const count=abs(z%2.3)>1.24?9:1,edge=k=>W*(2*k/count-1);
      for(let k=0;k<count;k++){
        const l=edge(k),u=edge(k+1),color=k%2?'#e6d9ca':c;
        quad('plain',p(l,base+1.84,D+1.63),p(u,base+1.84,D+1.63),
          p(u,base+2.37,D),p(l,base+2.37,D),{color});
        panel((u+l)*.5,base+1.59,D+1.63,(u-l)*.5,.25,color);
      }
    }
    if(front){
      const q=p(-W+.37,0,D+2.12);
      if(cos(x)>-.28)crown(q[0],q[2],2.52+.9*sin(x));
    }
    if(rng()<.49){
      const q=p(W+.58,0,.1);
      crown(q[0],q[2],uniform(4.2,7.26),true);
    }
    if(tower){
      const h=top+8.35;
      add('plain',1,top+2.5,0,2.65,10.26,2.65,'#cbaa88');
      for(let level=0;level<3;level++){
        const y=top+.94+level*1.96;
        panel(1,y,1.61,1.33,.17,'#f1dcc2');
        for(const sign of [-1,1])panel(1+sign*.34,y+.53,1.61,.14,.89,'#584a43');
      }
      add('plain',1,h-1.67,0,2.8,.36,2.8,'#a08769');
      for(const i of [-1,1])for(const j of [-1,1])
        add('plain',1+i*1.05,h-.64,j*1.05,.49,2.23,.49,'#e5d7bf');
      add('plain',1,h+.48,0,2.95,.56,2.95,'#c9b194');
      const edge=i=>p(1+1.94*sin(i*PI/2+.785),h+.77,1.94*cos(i*PI/2+.785));
      for(let i=0;i<4;i++)tri('plain',edge(i),edge(i+1),p(1,h+4.8,0),{color:'#4e6259'});
      beam('plain',p(1,h+4,0),p(1,h+5.7,0),.12,{color:'#3a3937'});
    }
  }
  const frontage=6.93;
  for(const [axis,n] of coves){
    const da=frontage/(seaEdge(axis)+5);
    // The shore follows a continuous promenade, with occasional gaps
    // between blocks for gardens. Higher streets thin out around the spurs.
    for(let lane=0;lane<5;lane++){
      const slope=sin(axis*26+lane*2.27);
      for(let i=0;i<n;i++){
        const u=i-(n-1)*.5;
        const spire=axis===-.17&&i===5&&lane===1;
        const a=axis+(u+(lane%2)*.38-.3*lane+.22*slope)*da;
        const r=6.62+lane*8.13+uniform(-.94,1.12);
        const clearing=sin(a*51+lane*1.14+axis*4);
        if(!spire&&rng()<.10+.155*lane+.12*clearing+.23*lane*abs(u)/n){
          if(clearing>.16&&lane<4){
            const [x,,z]=world(a,seaEdge(a)+r,0);
            crown(x-1.1,z,uniform(3.3,5.2));
            crown(x+1.6,z-.9,uniform(6.1,9.8),true);
          }
          continue;
        }
        const levels=pick(lane?[1,1,2,2,2,3]:[1,2,2,3,3]);
        house(a,r,levels,spire);
      }
    }
    for(let k=0;k<n;k++){
      const a=axis+(k-(n-1)*.5)*da;
      const yaw=a-Math.atan2((seaEdge(a+.008)-seaEdge(a-.008))/.016,seaEdge(a));
      const edge=seaEdge(a);
      box('stone',world(a,edge-.26,-.52),[8.6,2.62,2.72],{rot:[0,-yaw,0],tile:.21,color:'#dbd2bf'});
      box('plain',world(a,edge-1.22,.8),[8.54,.17,1.18],{rot:[0,-yaw,0],color:'#e6d7c5'});
      for(const s of [-1,1]){
        const u=a+s*.265*da;
        box('wood',world(u,seaEdge(u)-1.86,.03),[.247,2.37,.24],{rot:[0,-yaw,0]});
      }
    }
    const a=axis-.045;
    box('stone',world(a,seaEdge(a)-4,.01),[3.4,1.49,11.3],{rot:[0,-a,0]});
  }
  // The winding retaining walls carry an agricultural belt. Gap the
  // courses where old gullies cut through the narrower, steeper spurs.
  for(let lane=0;lane<11;lane++){
    let last=null;
    for(let a=-1.82;a<1.84;){
      const d=seaEdge(a),r=6+lane*5.2+1.84*sin(12*a+.46*lane),t=d+r;
      const [x,,z]=world(a,t,0),y=ground(x,z);
      const wild=noise(.058*x,.08*z)+.26*noise(.21*x,.24*z);
      const orchard=noise(.026*x+.7,.044*z-5.4);
      const inTown=r<32&&coves.some(([b,n])=>abs(a-b)*d<(n*.5+1)*frontage);
      if(!inTown&&wild>-.62){
        const p=world(a,t-1.23,y+.24);
        if(last&&lane>3&&abs(last[1]-y)<2.6){
          const foot=q=>[q[0],q[1]-3.25,q[2]];
          quad('stone',foot(last),foot(p),p,last,{color:'#c7b99d'});
        }
        last=p;
        const column=lane>2&&wild>.34&&orchard>.04;
        const [u,,v]=world(a+uniform(-.005,.005),t+uniform(-1.8,1.36),0);
        if(orchard>-.24 || wild>.04)
          crown(u,v,column?uniform(3.87,7.98):uniform(1.5,4.76),column);
        if(wild>.18&&orchard>.15)crown(x,z,uniform(1.99,3.74));
      }else last=null;
      a+=uniform(2.14,3.38)/t;
    }
  }
  for(let i=0;i<cols;i++){
    const p=land[i][1],[x,,z]=p;
    if(z>14||noise(x*.043,z*.043)<.33)continue;
    const size=uniform(.78,2.35);
    box('stone',p,[size,.71*size,.94*size],{rot:[uniform(-.61,.32),rng()*PI,uniform(.03,.67)],tile:.17,color:'#c9bfae'});
  }
}
