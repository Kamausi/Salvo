// Vellara • Pier 07. All distances in metres. The coast is an actual bowl
// of triangles around the walkable quay. No camera-facing scenery.
export function harbor({ box, beam, tube, tri, rng }) {
  const { sin, cos, PI, exp, abs } = Math;
  const range=(lo,hi)=>lo+rng()*(hi-lo), pick=a=>a[Math.floor(rng()*a.length)];
  const color=c=>({color:c});
  const tint=(c,amount)=>'#'+c.map(v=>Math.round(Math.min(255,v*amount)).toString(16).padStart(2,'0')).join('');
  const quad=(m,a,b,c,d,o)=>{tri(m,a,b,c,o);tri(m,c,d,a,o);};
  const metal='#435052', soot='#282e2d', ivory='#eee4cf', oxide='#a6502e';
  const chord=(a,b,w,c=metal)=>beam('plain',a,b,w,color(c));
  const block=(p,v,c,opts={})=>box('plain',p,v,{color:c,...opts});
  const rod=(a,b,r,c,sides=8)=>tube('plain',a,b,r,{color:c,sides});
  function curve(a,b,w,sag,c,n=8){
    let last=a;
    for(let i=1;i<=n;i++){
      const t=i/n, p=a.map((v,j)=>v+(b[j]-v)*t);
      p[1]-=4*sag*t*(1-t);
      chord(last,p,w,c);
      last=p;
    }
  }

  // Crooked coastline, alluvial shelf, foothills, two successive escarpments.
  // Joined across the azimuth seam. Distant profile breaks down into talus
  // near water level. Cluster the coastal settlements on the gentler slopes.
  const coast=a=>76+15*sin(3*a-.34)+8*sin(5*a+1)-6*cos(8*a)+3*sin(11*a);
  const point=(a,d,h)=>[sin(a)*d,h,-17-cos(a)*d];
  const soft=a=>exp(-a*a);
  const peak=(a,v)=>23+23*soft((a+.22)/.45)+19*soft((a-1.14)/.4)
    +6*sin(4*a+v)+3.4*cos(11*a-v*.4)+1.8*cos(24*a+v*.3)+.66*sin(75*a-v)+.42*cos(132*a);
  const cols=282, rows=15;
  const ring=[];
  for(let i=0;i<cols;i++){
    const s=i*2*PI/cols-PI, a=s-.48*sin(s), row=[], beach=coast(a);
    const fissure=1+.043*sin(a*61)+.027*cos(a*43)+.012*sin(117*a);
    for(let j=0;j<=rows;j++){
      const t=j/rows;
      let d,h;
      if(j<5){
        d=beach+[-.6,0,5,11,19][j];
        h=[-2.6,.56,1.2,3.1,5.5][j]+.27*sin(27*a+j);
      } else {
        d=beach+20+(j-4)*10+range(-3,3);
        const profile=[.23,.28,.38,.47,.6,.69,.63,.73,.85,.94,.96][j-5];
        h=profile*peak(a,2.7*t)*fissure+range(-.56,.56);
      }
      row.push(point(a+.016*sin(18*t+8*a),d,h));
    }
    ring.push(row);
  }
  for(let i=0;i<cols;i++){
    const a=ring[i],b=ring[(i+1)%cols];
    for(let j=0;j<rows;j++){
      const near=a[j], far=a[j+1], steep=far[1]-near[1];
      const c=j===0?[157,145,122]:j<=3?[133,129,86]:
        j<8&&steep<6?[80,96,69]:j<11?[121,128,121]:[146,152,160];
      const stripe=.91+.08*cos(near[0]*.2-near[2]*.07)+.052*sin(far[0])+.03*cos(i*71);
      tri('plain',near,b[j],far,color(tint(c,stripe*range(.94,1.06))));
      tri('plain',far,b[j],b[j+1],color(tint(c,stripe*range(.93,1.07))));
    }
  }

  function cypress([x,y,z],ht){
    const r=ht*range(.063,.146), tip=[x+range(-.1,.1),y+ht,z];
    const c=pick(['#344533','#545f3d','#3f553a','#536643']);
    const p=i=>[x+cos(i*PI/2)*r,y-.4,z+sin(i*PI/2)*r];
    for(let i=0;i<4;i++)tri('plain',p(i),tip,p(i+1),color(c));
  }
  for(let i=0;i<640;i++){
    const a=range(-2.9,2.9), lane=Math.floor(range(2,10));
    const v=ring[Math.round((a+PI)*cols/(2*PI))][lane];
    cypress([v[0]+range(-.7,.7),v[1]-.2,v[2]+range(-.7,.7)],range(.8,3.5));
  }
  const houses=['#e7d1ad','#f9eed9','#efb994','#cc977a','#f2e5d3','#decaac'];
  for(const [axis,number] of [[-.94,9],[-.26,13],[.37,10],[.98,8],[1.84,8],[-1.9,8]]){
    for(let j=0;j<2;j++){
      for(let k=0;k<number;k++){
        const a=axis+(k-number*.5+j*.47)*.054;
        const d=coast(a)+1.9+8*j+range(0,.9);
        const [x,,z]=point(a,d,0);
        const t=range(2,3.85)+j*1.8,half=range(1,1.47), w=half+.18;
        const p=(u,v,l=1.5)=>[x+u*cos(a)-l*sin(a),v,z+u*sin(a)+l*cos(a)];
        block(p(0,(t-1)*.5,0),[2*half,t+1,2.92],pick(houses),{rot:[0,-a,0]});
        const tile=color(pick(['#a3563f','#d38a61','#b86444']));
        for(const s of [-1,1]){
          quad('plain',p(-w*s,t,1.6*s),p(w*s,t,1.6*s),p(w*s,t+.71,0),p(-w*s,t+.71,0),tile);
          tri('plain',p(s*half,t,s*1.46),p(s*half,t,-s*1.46),p(s*half,t+.71,0),color('#f3e6d8'));
        }
        for(const u of [-.58,.58]){
          quad('plain',p(u-.21,t-1.12),p(u+.21,t-1.12),p(u+.21,t-.5),p(u-.21,t-.5),color('#365458'));
        }
        if(k%4===0)cypress(p(1.65,j*2+.54,0),range(3,5.7));
        if(j===1&&k===2){
          block(p(0,4.1,0),[1.91,8.4,1.91],'#d6be98',{rot:[0,-a,0]});
          block(p(0,7.4,0),[2.15,1.1,2.15],metal,{rot:[0,-a,0]});
          block(p(0,8.1,0),[2.2,.42,2.2],ivory,{rot:[0,-a,0]});
          for(let l=0;l<4;l++){
            const edge=i=>p(1.41*sin(i*PI/2+.785),8.32,1.41*cos(i*PI/2+.785));
            tri('plain',edge(l),edge(l+1),p(0,11,0),color('#446859'));
          }
        }
      }
    }
  }

  // Articulated dock derrick. The small A-frame behind the cab and the
  // two traveling cables share the actual lattice endpoints.
  const cx=2.85,cz=-17.35;
  const at=(u,v,l)=>[cx+u,v,cz+l];
  box('stone',at(0,.128,0),[2.62,.256,2.55],{solid:true});
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const foot=at(sx,.29,sz),head=at(sx*.6,2.33,sz*.55);
    block(foot,[.41,.11,.41],soot);
    box('rust',at(sx,.46,sz),[.27,.54,.27],{solid:true});
    beam('rust',foot,head,.205);
    chord(foot,at(-sx*.6,2.27,sz*.55),.065);
    chord(foot,at(sx*.6,2.27,-sz*.55),.065);
    chord(at(sx*.81,1.26,sz*.81),at(-sx*.81,1.26,sz*.81),.08);
    block(at(sx*.34,.32+sz*.03,sz*1.13),[.36,.105,.06],'#ffae3b');
  }
  block(at(0,2.34,0),[1.91,.2,1.72],soot);
  rod(at(0,2.38,0),at(0,2.68,0),.75,oxide,14);
  block(at(0,2.68,0),[2.5,.14,1.92],metal);
  for(const z of [-.85,.85]){
    for(const x of [-1.19,0,1.19])chord(at(x,2.72,z),at(x,3.19,z),.029);
    for(const h of [2.97,3.19])chord(at(-1.19,h,z),at(1.19,h,z),.026);
  }
  box('rust',at(.78,3.07,-.05),[.85,.72,1.33]);
  for(let i=0;i<4;i++)block(at(.82,2.93+i*.104,.63),[.49,.045,.04],soot);
  block(at(-.09,3.26,.35),[.96,1.09,.92],'#a5683d');
  for(let i=0;i<3;i++)box('glass',at(-.39+.303*i,3.46,.814),[.268,.515,.018]);
  box('glass',at(-.577,3.46,.35),[.018,.515,.72]);
  box('metal',at(-.09,3.84,.35),[1.19,.091,1.09]);
  for(const z of [-.76,.2]){
    chord(at(.89,2.81,z),at(.57,4.37,z),.094);
    chord(at(-.65,2.81,z),at(.57,4.37,z),.066);
  }
  rod(at(.57,4.37,-.83),at(.57,4.37,.24),.093,soot);
  const boom=(f,edge,side)=>{
    const r=(.18+.16*sin(PI*f))*(1-.57*f);
    return at(-.68-f*2.52+edge*r*.76,2.92+3.21*f+edge*r*.59,-.26-f*.54+side*r);
  };
  for(const s of [-1,1]){
    for(const e of [-1,1])chord(boom(0,e,s),boom(.5,e,s),.048,oxide);
    for(const e of [-1,1])chord(boom(.5,e,s),boom(1,e,s),.042,oxide);
    for(let i=0;i<10;i++){
      const e=i%2?-1:1;
      chord(boom(i/10,e,s),boom((i+1)/10,-e,s),.03,metal);
      chord(boom(i/10,s,e),boom((i+1)/10,s,-e),.027,metal);
    }
    chord(at(.57,4.37,-.26+s*.47),boom(1,1,s),.017,soot);
  }
  const end=boom(1,0,0);
  const pt=(dx,dy,dz=0)=>[end[0]+dx,end[1]+dy,end[2]+dz];
  rod(pt(0,0,-.22),pt(0,0,.22),.145,oxide);
  for(const e of [-1,1])chord(pt(.12*e,0),pt(.04*e,-2.34),.016,soot);
  block(pt(0,-2.34),[.17,.27,.13],'#e89732');
  for(let i=0;i<7;i++){
    const hook=k=>pt(.08*cos(2.27+k*.68),-.08*sin(2.27+k*.68)-2.59);
    chord(hook(i),hook(i+1),.037,soot);
  }
  // Pointed hull lofts. The sheer line rises at the stem and the red
  // antifouling stripe continues below the water surface.
  function craft(x,z,yaw,scale,paint,sail=false,bare=false){
    const p=(u,v,w=0)=>[x+scale*(u*cos(yaw)+w*sin(yaw)),v*scale-.62,z+scale*(w*cos(yaw)-u*sin(yaw))];
    const sizes=d=>d.map(v=>scale*v);
    const b=(u,v,w,d,c)=>block(p(u,v,w),sizes(d),c,{rot:[0,yaw,0]});
    const spline=[[-3,.93,.72],[-1.5,1,.67],[.3,.99,.66],[1.44,.78,.7],[2.44,.49,.8],[3.42,.022,1.02]];
    const edge=(i,s,f)=>{
      const [u,w,h]=spline[i];
      return p(u*(.93+.07*f),-.22+f*(.22+h),s*w*(.71+.29*f));
    };
    for(let i=0;i<spline.length-1;i++){
      for(const s of [1,-1]){
        const a=i+(s<0?1:0),j=a+s;
        for(const [lo,hi,c] of [[0,.35,oxide],[.35,.91,paint],[.91,1,ivory]])
          quad('plain',edge(a,s,lo),edge(j,s,lo),edge(j,s,hi),edge(a,s,hi),color(c));
      }
      quad('wood',edge(i,1,1),edge(i+1,1,1),edge(i+1,-1,1),edge(i,-1,1),color('#c6b09a'));
    }
    for(const i of [0,spline.length-1]){
      const s=i?-1:1;
      quad('plain',edge(i,-s,0),edge(i,s,0),edge(i,s,1),edge(i,-s,1),color(paint));
    }
    b(-.18,.85,0,[2.8,.52,1.44],ivory);
    if(sail){
      const m=p(.41,7.74);
      chord(p(.41,1),m,.075*scale,metal);
      chord(m,p(3.25,.93),.018*scale,metal);
      chord(m,p(-2.96,.71),.017*scale,metal);
      chord(p(.41,1.62),p(-2.94,1.91),.064*scale,ivory);
      if(!bare){
        for(const [u,v,c] of [[-2.87,1.97,ivory],[2.96,1.16,'#f0c7a1']]){
          const edge=u>0?.6:.29;
          const base=u>0?1.23:1.69;
          const h=(r,t)=>p(edge+(u-edge)*r*(1-t),base+(v-base)*r*(1-t)+5.74*t,sin(r*PI)*.39*(1-t));
          for(let i=0;i<6;i++)for(let j=0;j<5;j++){
            const a=h(i/6,j/5),b=h((i+1)/6,j/5),d=h(i/6,(j+1)/5),e=h((i+1)/6,(j+1)/5);
            const cloth=color(j===1&&u<0?'#d78857':c);
            tri('cloth',a,b,d,cloth);tri('cloth',d,b,a,cloth);
            if(j<4){tri('cloth',b,e,d,cloth);tri('cloth',d,e,b,cloth);}
          }
        }
      }
      for(const s of [-1,1])for(let i=0;i<3;i++)b(-1+i*.68,.91,s*.73,[.52,.19,.04],soot);
      tri('plain',m,p(.41,7.42),p(-.61,7.56),color(oxide));
    }else{
      b(.26,1.39,0,[1.61,.85,1.38],ivory);
      b(.26,1.88,0,[1.87,.15,1.64],paint);
      for(const s of [-1,1]){
        for(let i=0;i<3;i++)b(-.26+i*.5,1.54,s*.699,[.415,.39,.04],metal);
        b(.26+s*.815,1.54,0,[.04,.39,1.18],metal);
      }
      chord(p(.43,1.94),p(.43,3.42),.05*scale,metal);
      chord(p(-.48,2.63),p(1.17,2.63),.06*scale,metal);
      b(.43,3.46,0,[.24,.13,.2],'#f3a85f');
      for(let i=0;i<4;i++)b(-2.43+i*.42,1.19,.21,[.38,.26,.61],i%2?'#d88742':'#367e84');
    }
  }
  craft(-8.4,-41,-.23,.96,'#43667d',true);
  craft(11.9,-39,.42,1.52,'#2b5262');
  craft(-26,-61,-.47,.72,oxide,true);
  craft(4,-67,-.08,.68,'#215774',true,true);
  craft(24,-54,.44,.8,ivory,true);
  craft(-8.91,-21.7,.094,.97,'#1e6269');

  // Quay retaining walls, cast bollards and mooring lines.
  box('stone',[0,-.61,-18.94],[26,1.12,.43]);
  for(let i=-6;i<=6;i++){
    box('stone',[i*2,-.088,-19.08],[1.976,.163,.43],{color:tint([211,202,178],range(.92,1.04))});
  }
  const bollards=[-12.36,-8.63,-5.25,-1.63,1.02,4.76,8.2,11.91];
  for(const x of bollards){
    const z=-18.46;
    box('rust',[x,.045,z],[.48,.09,.44],{solid:true});
    rod([x,.074,z],[x,.566,z],.154,soot,12);
    rod([x,.48,z],[x,.529,z],.156,'#e6bb66',12);
    rod([x,.536,z],[x,.641,z],.211,'#27302f',12);
    for(const d of [-1,1])for(const e of [-1,1])
      rod([x+d*.18,.09,z+e*.16],[x+d*.18,.13,z+e*.16],.025,metal,6);
    if(x< -4){
      for(let i=0;i<3;i++)rod([x,.26+.042*i,z],[x,.299+.042*i,z],.173,'#97815d',12);
    }
  }
  curve([-12.36,.37,-18.46],[-11.52,.06,-20.96],.043,.28,'#957750');
  curve([-5.25,.35,-18.46],[-5.93,.15,-21.3],.044,.3,'#956d41');
  for(let i=4;i<7;i++)curve([bollards[i],.38,-18.46],[bollards[i+1],.38,-18.46],.038,.29,'#716044');

  for(const s of [-1,1]){
    const center=s*22, length=34;
    box('stone',[center,-.19,-23-length*.5],[3.7,1.26,length]);
    for(let i=0;i<12;i++){
      const z=-23-i*2.9;
      block([center-s*1.7,.41,z],[.29,.72,.38],soot);
      if(i%3===0){
        const x=center+s*.9;
        for(let l=0;l<4;l++)box('wood',[x,.83+l*.78,z+l*.06],[1,.77,1],{color:'#deba85'});
      }
    }
    const beacon=[center,0,-55];
    const light=s===1?'#489380':'#c74335';
    for(const [i,w] of [1.24,1.19,1,1,.98,.98].entries())
      rod([beacon[0],.36+i*.87,-55],[beacon[0],.36+(i+1)*.87,-55],w,i%2?ivory:light,12);
    rod([center,5.55,-55],[center,5.8,-55],1.33,metal,12);
    rod([center,5.8,-55],[center,6.72,-55],.62,'#879b96',10);
    rod([center,6.72,-55],[center,7.06,-55],.86,light,10);
    chord([center,7,-55],[center,8.5,-55],.055);
    for(let j=0;j<5;j++){
      const x=s*(13+.27*j),z=-26-5.6*j;
      rod([x,-.82,z],[x,-.34,z],.35,light);
      rod([x,-.34,z],[x,.17,z],.12,ivory);
      rod([x,.17,z],[x,.39,z],.149,light);
    }
  }
}
