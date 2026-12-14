// Plane tree, climbing ivy and overhead services at Pier 07.
// Isolate this scatter sequence from architecture and street furnishing.
export function green({ box, beam, tube, tri, rng }) {
  let seed = (rng() * 0xffffffff) >>> 0 || 503;
  function random() {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  const R = (a,b) => a+(b-a)*random();
  const pick = a => a[Math.floor(random()*a.length)];
  const {cos,sin,PI} = Math, TAU=2*PI;
  const add = (p,q,k=1) => [p[0]+k*q[0],p[1]+k*q[1],p[2]+k*q[2]];
  const unit = v => { const k = 1 / Math.hypot(...v); return v.map(x=>x*k); };
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const tone = (hex,k) => '#'+[1,3,5].map(i=> Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('');
  const lin = (a,b,t) => add(a,add(b,a,-1),t);
  const up=[0,1,0], east=[1,0,0];

  // Parallel-transport the ring frame along the path to maintain a continuous
  // grain direction from the fork all the way to the stem.
  function sweep(mat,path,width,color,n=5,turn=0) {
    let basis, prev, v=0;
    for(let i=0;i<path.length;i++){
      const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
      const t=unit(add(b,a,-1));
      if(!basis)basis=Math.abs(t[1])<.84?up:east;
      const radial=unit(cross(t,basis));
      basis=cross(radial,t);
      const r=typeof width==='number'?width:width[i];
      const u=i/(path.length-1);
      const ring=[];
      for(let j=0;j<n;j++){
        const theta=TAU*(j/n+u*turn);
        ring.push(add(add(p,basis,cos(theta)*r),radial,sin(theta)*r));
      }
      if(i){
        const v1=v+Math.hypot(...add(p,a,-1));
        for(let j=0;j<n;j++){
          const k=(j+1)%n, c=color instanceof Array?color[j%color.length]:color;
          const U=j/n, W=(j+1)/n;
          tri(mat,prev[j],prev[k],ring[k],{color:c,uv:[[U,v],[W,v],[W,v1]]});
          tri(mat,prev[j],ring[k],ring[j],{color:c,uv:[[U,v],[W,v1],[U,v1]]});
        }
        v=v1;
      }
      prev=ring;
    }
  }
  const canopy=['#658334','#4f6f29','#6b8533','#9caa38','#879830','#6f7d1e','#758a45','#829333'];
  const ivy=['#314b23','#445921','#3b5427','#4e672d','#5e7132','#365023'];
  const lobes=[
    [0,0],[-.49,-.1],[-.36,.18],[-.76,.42],[-.31,.45],[-.29,.71],
    [0,1.15],[.28,.73],[.31,.43],[.73,.37],[.32,.17],[.47,-.1]
  ];
  // Three-pointed juvenile ivy leaves and five-lobed plane leaves. Facets on
  // opposite sides of the midrib have different curvature and reflectance.
  function leaf(p,axis,wide,size,color,vine=false){
    const dir=unit(axis),normal=unit(cross(wide,dir)),side=cross(dir,normal);
    const bend=R(-.19,.15);
    function point(x,y,h){
      const q=add(add(p,dir,size*y),side,size*x);
      return add(q,normal,size*(h+bend*y*y));
    }
    const mid=point(0,.28,.135),rim=lobes.map(([x,y],i)=>{
      if(vine&&(i===1||i===11)){x*=.42;y=.045;}
      return point(x*R(.89,1.09),y*R(.93,1.07),Math.abs(x)*.07);
    });
    const bright=tone(color,1.13);
    for(let j=0;j<rim.length;j++){
      tri('leaf',mid,rim[j],rim[(j+1)%rim.length],{color:j%3===0?bright:color});
    }
  }
  const bark=['#70604b','#675b49','#5a5142','#82765a','#6b604b'];
  const stemTone=['#433b25','#5c4e30','#6f5e39'];
  function tree(){
    // Splitting bole over the workshop-side quay. The narrow solid inner
    // core shares the visible trunk centre and ends below the first fork.
    const x=3.86,z=8;
    tube('wood',[x,.01,z],[x,2.52,z],.193,{color:'#5c5044',solid:true,sides:10});
    const bole=[[x,0,z],[x,.21,z],[x-.03,.69,z+.03],[x+.01,1.48,z+.02],
      [x-.025,2.17,z-.05],[x-.14,2.59,z-.11],[x-.26,3.18,z-.14],[x-.51,3.89,z-.19]];
    sweep('wood',bole,[.39,.29,.25,.24,.247,.238,.19,.091],bark,14,.16);
    for(let j=0;j<9;j++){
      const a=j*TAU/9;
      sweep('wood',[[x-.025,.72,z+.025],[x+.22*cos(a),.27,z+.22*sin(a)],
        [x+.34*cos(a),.11,z+.34*sin(a)],[x+.49*cos(a),-.02,z+.49*sin(a)]],
        [.083,.105,.071,.027],bark,6);
    }
    // Landmarks for the open crown. Keep the low edge above the street
    // while reaching across the sky in the view down the quay.
    const tips=[[-.32,4.13,2.83],[1.29,4.07,2.17],[3.03,4.13,2.78],
      [-.64,4.64,4.35],[.67,4.97,8.37],[2.72,6.19,7.18],[2.48,4.58,10.51]];
    for(const [i,end] of tips.entries()){
      const a=bole[5+i%3],delta=add(end,a,-1);
      const limb=[a,add(add(a,delta,.19),[.05,.39,-.05]),
        add(add(a,delta,.39),[R(-.22,.06),.63,R(-.2,.27)]),
        add(add(a,delta,.71),[R(-.14,.15),.44,R(-.14,.15)]),end];
      sweep('wood',limb,[.136,.111,.079,.045,.022],bark,8);
      const yaw=Math.atan2(delta[2],delta[0]);
      for(let k=0;k<4;k++){
        const b=limb[Math.min(4,2+Math.floor(.77*k))];
        const f=yaw+(k%2?-1:1)*R(.46,1.53);
        const reach=R(.59,1.17),lift=R(-.08,.74);
        const c=add(b,[cos(f)*reach,lift,sin(f)*reach]);
        c[0]=Math.min(3.83,c[0]);
        const elbow=add(lin(b,c,.52),[R(-.12,.12),R(.11,.32),R(-.11,.11)]);
        sweep('wood',[b,elbow,c],[.041,.028,.014],stemTone);
        for(let s=-1;s<=1;s++){
          const base=s===0?elbow:c;
          const angle=f+s*R(.74,1.59),v=R(.37,.78);
          const bud=add(base,[v*cos(angle),R(-.57,.53),v*sin(angle)]);
          bud[0]=Math.min(4.03,bud[0]);bud[1]=Math.max(3.59,bud[1]);
          const pivot=add(lin(base,bud,.56),[0,.18,0]);
          sweep('plain',[base,pivot,bud],[.017,.009,.003],stemTone,4);
          for(let h=0;h<4;h++){
            const theta=angle+h*2.4,len=R(.23,.48);
            const origin=lin(pivot,bud,.2+h*.26);
            const end=add(origin,[cos(theta)*len,R(-.25,.19),sin(theta)*len]);
            sweep('plain',[origin,end],[.005,.002],'#534822',3);
            for(let m=0;m<5;m++){
              const p=lin(origin,end,.15+.21*m),y=theta+(m%2?1:-1)*R(.24,1.39);
              const c=pick(canopy),t=R(.116,.221);
              const side=[-sin(y),R(-.67,.67),cos(y)];
              leaf(p,[cos(y),R(-1.59,.25),sin(y)],side,t,c);
            }
          }
        }
      }
    }
  }
  function wallIvy(z,ht,lim){
    const steps=Math.floor(ht/.149);
    for(let i=0;i<lim;i++){
      const s=R(0,TAU),wave=R(.3,.94),reach=R(.055,.176);
      const mid=z+.155*(i-lim*.5),len=Math.max(4,Math.floor(steps*R(.45,1)));
      const vine=[];
      for(let j=0;j<=len;j++){
        const x=-3.6+reach+.036*cos(s+wave*j)+.39*Math.max(0,1-.22*j);
        const y=4.13-.143*j;
        const pos=[x,y,mid+.123*sin(s+.62*j)];
        vine.push(pos);
        const r=R(.115,.188)*(1-.28*j/len);
        for(let k=0;k<2;k++){
          const sign=k?-1:1;
          leaf(pos,[R(.09,.82),R(-1.34,-.43),sign*R(.18,1.46)],[R(-.42,.42),0,1],r,pick(ivy),true);
        }
      }
      sweep('plain',vine,.006,'#52462d',3);
    }
  }
  tree();
  wallIvy(9.15,3.24,11);
  wallIvy(6.14,.88,7);
  wallIvy(6.518,1.3,3);
  wallIvy(-3.17,2.06,4);

  // A trailing runner grips the canopy, with tendrils falling past the fascia.
  for(let j=0;j<7;j++){
    const z=6.18-j*.113, points=[[-3.42,3.7,z]];
    for(let k=0;k<10;k++){
      const p=[-3.28+k*.124,3.617-k*.019,z+.036*sin(.8*k)];
      points.push(p);
      leaf(p,[.4,.15,R(-1,1)],[1,.05,.42],R(.12,.195),pick(ivy),true);
    }
    const length=3+Math.floor(R(0,6));
    for(let k=0;k<length;k++){
      const p=[-2.133+.043*cos(k),3.37-k*.112,z+.082*sin(k*.78+j)];
      points.push(p);
      leaf(p,[.38,-1,R(-.9,.9)],[.06,0,1],R(.111,.174),pick(ivy),true);
    }
    sweep('plain',points,.007,'#544a2d',3);
  }

  const iron='#49433e';
  function mooringRope(z,y,loops,r,fall){
    const hook=[-3.385,y,z];
    box('rust',[-3.564,y-.034,z],[.063,.234,.14],{color:'#9d8068'});
    tube('rust',[-3.577,y,z],hook,.023,{sides:8});
    tube('rust',hook,add(hook,[.034,.069,0]),.023,{sides:8});
    const line=[];
    for(let i=0;i<=loops*20;i++){
      const t=TAU*i/20,depth=fall*(1+.07*sin(t/loops));
      const h=.5*(1-cos(t));
      line.push([-3.501+i*.03/20+.009*sin(t*2),
        y+.039-h*depth,z+sin(t)*r*(.79+.58*h)+.016*sin(t/loops)]);
    }
    const tail=line.at(-1);
    line.push(add(tail,[.027,-.09,.095]),add(tail,[.045,-.27,.22]),
      add(tail,[.052,-.43,.205]),add(tail,[.049,-.71,.23]));
    sweep('cloth',line,.016,['#c39a6e','#9b7d59','#af8963','#a38463','#be9a6b','#b59472'],6,loops*1.6);
  }
  mooringRope(7.93,1.426,4,.148,.76);
  mooringRope(8.49,1.394,3,.119,.57);

  // Pole, wrap bands, porcelain spools, attachment plates and tensioned leads.
  const pole=[-3.021,0,-3.69],at=y=>add(pole,[0,y,0]);
  tube('wood',pole,at(5.87),.096,{color:'#847567',solid:true,sides:9});
  for(const y of [.2,1.33,3.25,5.14,5.59,5.72])
    tube('plain',at(y),at(y+.05),.109,{color:iron,sides:9});
  box('wood',at(5.48),[1.02,.097,.105],{color:'#8e7665'});
  box('metal',add(at(2.71),[.125,0,0]),[.125,.38,.27],{color:'#aca38d'});
  function insulator(x){
    tube('plain',[x,5.5,-3.69],[x,5.76,-3.69],.018,{color:iron,sides:5});
    for(let i=0;i<3;i++)tube('plain',[x,5.56+.046*i,-3.69],[x,5.59+.046*i,-3.69],
        i===2?.049:.064,{color:'#706954',sides:7});
    return [x,5.695,-3.69];
  }
  function cable(start,end,drop,thick){
    const points=[];
    for(let j=0;j<=16;j++){
      const u=j/16,sag=(Math.cosh(.75)-Math.cosh(.75*(2*u-1)))/(Math.cosh(.75)-1);
      points.push(add(lin(start,end,u),[0,-drop*sag,0]));
    }
    sweep('plain',points,thick,'#292729',4);
  }
  const pair=[insulator(-3.434),insulator(-2.611)];
  // The return cable ends on an actual crossarm at the lane entrance.
  tube('wood',[-3.021,0,12.55],[-3.021,6.25,12.55],.09,{color:'#776450',solid:true,sides:8});
  box('wood',[-3.021,6.04,12.55],[1.02,.081,.1],{color:'#856855'});
  for(const [i,lead] of pair.entries()){
    const anchor=[4.459,6.43-i*.16,2.06-i*.29];
    box('metal',anchor,[.094,.16,.14],{color:'#786652'});
    cable(lead,anchor,.88+i*.19,.016-i*.003);
    const socket=[lead[0],6.158,12.55];
    tube('plain',add(socket,[0,-.13,0]),socket,.041,{color:iron,sides:6});
    cable(lead,socket,1.02+i*.14,.013);
  }
  const far=[4.432,5.05,-8.52];
  box('rust',far,[.17,.18,.12]);
  cable(at(5.18),far,.812,.015);
  cable(at(5.23),add(far,[0,.08,0]),.93,.009);
  const loop=[];
  for(let i=0;i<=15;i++)loop.push(add(at(5.367),[.172,.223*cos(TAU*i/15),.124*sin(TAU*i/15)]));
  sweep('plain',loop,.014,'#312e2c',4);
}
