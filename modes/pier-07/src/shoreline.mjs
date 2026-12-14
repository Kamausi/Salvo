// The bay is modelled in polar co-ordinates about the end of the quay.
// All terraces, shoreline rocks and tree roots use the same sampled landform.
// Each row winds once. Sharing the xyz arrays across faces (including the
// closing edge) lets the renderer smooth ridges independently of buildings.
export function shoreline({tri,box,beam,rng}){
  const {sin,cos,exp,floor,min,max,PI}=Math;
  const tau=PI*2,uniform=(a,b)=>a+(b-a)*rng(),pick=items=>items[floor(rng()*items.length)];
  const mix=(a,b,t)=>a+(b-a)*t, fade=u=>u*u*(3-2*u);
  const quad=(m,a,b,c,d,o)=>{tri(m,a,b,c,o);tri(m,a,c,d,o)};
  const bell=x=>exp(-x*x);
  const N=128,field=Float32Array.from({length:N*N},()=>2*rng()-1);
  const at=(i,j)=>field[(i&127)+(j&127)*N];
  function noise(x,z){
    const i=floor(x),j=floor(z),a=fade(x-i),b=fade(z-j);
    return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b);
  }
  const seaEdge=a=>169+11*sin(a*3+.1)+6*cos(7*a)+3*sin(14*a+.7)+1.22*sin(25*a);
  const world=(a,d,y)=>[d*sin(a),y,-17-d*cos(a)];
  function elevation(a,d){
    const r=d-seaEdge(a),x=d*sin(a),z=d*cos(a);
    const f=noise(x*.038,z*.038),g=noise(x*.095,z*.095),q=noise(x*.213,z*.213);
    const relief=f*.68+g*.27+q*.15;
    // Shore shelf, coastal fold and two offset limestone ridges. Noise is
    // sampled in metres to avoid streaks running radially up the mountain.
    const h0=.67+max(0,r-3)*.22+relief*max(0,min(6,r*.4));
    const h1=bell((r-47-5*f)/24)*(9-4*sin(5*a)+4*relief);
    const spine=noise((x+.42*z)*.025,(z-.23*x)*.018);
    const clefts=noise((x+.39*z)*.13,(z-.19*x)*.061);
    const h2=bell((r-79-9*spine-11*sin(5*a))/32)*(37-10*sin(a*4)+9*relief+3*clefts);
    const massif=bell((a+.55)/.64)+.74*bell((a-1.46)/.64);
    const h3=bell((d-307-14*sin(4*a)+9*f)/40)*(34+58*massif+6*sin(6*a+1)+5*relief+3*spine+2*clefts);
    return min(h0,7)+h1+h2+h3;
  }
  const cols=382,rows=35,land=[],shelf=[-3,-.6,1.2,3.9,6.5,9.7,13.8,17.8];
  for(let i=0;i<cols;i++){
    const s=i*tau/cols-PI,a=s-.51*sin(s), d0=seaEdge(a),row=[];
    for(let k=0;k<=rows;k++){
      let d=k<shelf.length?d0+shelf[k]:
        mix(d0+21.2,334,(k-shelf.length)/(rows-shelf.length))+uniform(-1.9,1.9);
      if(k<3)d+=uniform(-.38,.38);
      const h=k===0?-2.75:k===1?uniform(-.12,.46):elevation(a,d);
      row.push(world(a,d,h));
    }
    land.push(row);
  }
  const terrain={terrain:true,color:'#7a8361'};
  for(let i=0;i<cols;i++){
    const a=land[i],b=land[(i+1)%cols];
    for(let k=0;k<rows;k++){
      const o=k<3?{color:k?'#908776':'#666557'}:terrain;
      if((i+k)%2)quad('plain',a[k],b[k],b[k+1],a[k+1],o);
      else quad('plain',b[k],b[k+1],a[k+1],a[k],o);
    }
  }

  // Crown lobes vary with aspect and exposure. A taller, narrower form
  // marks the courtyard cypresses. Break the outline with smaller shoots.
  const crowns=['#818153','#666e41','#73784a','#8b8858','#7e874c','#727845','#999962'];
  function crown([x,y,z],h,column=false){
    const r=h*(column?uniform(.072,.095):uniform(.31,.47));
    const o={color:column?'#566840':pick(crowns),tile:.5};
    const lobes=column?1:2;
    for(let k=0;k<lobes;k++){
      const dx=x+(k?r*.63:0),dz=z+(k?r*.17:0),s=k?.67:1;
      const tip=[dx+(k?r*.31:-r*.19),y+h*(k?.79:1),dz],root=[dx,y-h*.52-.79,dz];
      const ring=[];
      for(let j=0;j<4;j++){
        const a=j*tau/4+uniform(.05,.55);
        ring.push([dx+s*r*cos(a),y+uniform(.27,.69)*s*h,dz+s*r*sin(a)]);
      }
      // Suppress side lobes in sparse patches without shifting the seed
      // sequence for adjacent vegetation and buildings.
      if(k&&noise(x*.58,z*.58)<0)continue;
      for(let j=0;j<4;j++){
        const a=ring[j],b=ring[(j+1)%4];
        tri('plaster',a,tip,b,o);tri('plaster',a,b,root,o);
      }
    }
  }
  const coves=[[-1.62,5],[-1.04,7],[-.44,8],[-.13,8],[.51,8],[1.17,7],[1.8,6]];
  // Terraced stucco frontages. Two roof pitches, recessed shutter shadows,
  // stone retaining walls and breakwaters keep a human scale from the pier.
  function house(a,r,storeys,tower=false){
    const d=seaEdge(a)+r,[x,,z]=world(a,d,0);
    const yaw=a+uniform(-.175,.175),roof=pick(['#f3c697','#c2a9a4','#ffdcb5','#ecb3a4']);
    const p=(u,v,w)=>[x+u*cos(yaw)-w*sin(yaw),v,z+w*cos(yaw)+u*sin(yaw)];
    const add=(m,u,v,w,l,h,b,color)=>box(m,p(u,v,w),[l,h,b],{color,rot:[0,-yaw,0]});
    const panel=(u,y,w,s,h,c)=>quad('plain',p(u-s,y,w),p(u+s,y,w),p(u+s,y+h,w),p(u-s,y+h,w),{color:c});
    const W=uniform(2.4,3.54),D=uniform(2.03,2.77),base=elevation(a,d-D)+.22;
    const top=base+storeys*2.41, height=top+uniform(.9,1.39);
    const walls=pick(['#eddebd','#e4b58e','#fff7e5','#ddc49a','#ffeecc','#c98465','#ebd8be']);
    add('plaster',0,(top+base-4)*.5,0,2*W,top-base+4,2*D,walls);
    if(r>14){
      // Upper terraces step out over the rock. The battered wall carries
      // the façade down to the sampled slope even where a gully cuts across.
      add('stone',0,base-5.42,0,2*W+.83,11.08,2*D+2.05,'#958b73');
      add('stone',0,base+.19,D+.974,2*W+.97,.19,.437,'#d9caad');
    }else panel(0,base-3.5,D+.031,W,3.77,'#ac9378');
    const tile={color:roof,tile:.45};
    for(const s of [-1,1]){
      const w=W+.23;
      quad('roof',p(-w*s,top,(D+.23)*s),p(w*s,top,(D+.23)*s),p(w*s,height,0),p(-w*s,height,0),tile);
      tri('plaster',p(s*W,top,s*D),p(s*W,top,-s*D),p(s*W,height,0),{color:walls});
    }
    panel(0,top-.23,D+.035,W,.237,'#675440');
    if(rng()<.62)add('plain',-W*.62,height-.14,-.68,.55,1.45,.51,'#beaa90');
    const shade=pick(['#728279','#4c614d','#68483b','#70808b']);
    const bays=pick([2,3,3,4]);
    const spacing=2*W/bays;
    const shop=rng()<.56&&r<17;
    for(let j=0;j<storeys;j++){
      const level=base+j*2.41;
      for(let k=0;k<bays;k++){
        const u=spacing*(k+.5)-W;
        const door=!j&&(shop||k===0),s=door?.54:.32,h=door?1.97:1.17;
        const v=level+(door?0:.76);
        panel(u,v-.09,D+.042,s+.12,h+.18,'#e7d2b2');
        panel(u,v,D+.072,s,h,'#302d29');
        if(!door&&rng()<.69){
          const side=rng()<.5?-1:1;
          panel(u+side*.46,v,D+.091,.163,h,shade);
          panel(u,v-.09,D+.126,s+.23,.11,'#fff3d3');
        }
      }
      if(j>0&&rng()<.44){
        const q=pick([-.77,.57,0]);
        add('plain',q,level+.23,D+.27,2.57,.19,.68,'#e3d8ca');
        panel(q,level+.33,D+.62,1.27,.47,shade);
      }
    }
    if(shop){
      const c=pick(['#d48949','#ffdfae','#427071','#b76146']);
      quad('plain',p(-W,base+1.84,D+1.63),p(W,base+1.84,D+1.63),
        p(W,base+2.45,D),p(-W,base+2.45,D),{color:c});
      panel(0,base+1.59,D+1.63,W,.25,c);
    }
    if(rng()<.81)crown(p(W+.68,base-.6,.1),uniform(3.2,6.9),true);
    if(rng()<.47)crown(p(-W-.2,base-.29,D+1),uniform(2.85,5.48));
    if(tower){
      const h=top+8.35;
      add('plaster',1,top+2.5,0,2.65,10.26,2.65,'#d6bc97');
      add('plain',1,h-1.67,0,2.8,.36,2.8,'#a08769');
      for(const i of [-1,1])for(const j of [-1,1])
        add('plain',1+i*1.05,h-.64,j*1.05,.49,2.23,.49,'#e5d7bf');
      add('plain',1,h+.48,0,2.95,.56,2.95,'#c9b194');
      const edge=i=>p(1+1.94*sin(i*PI/2+.785),h+.77,1.94*cos(i*PI/2+.785));
      for(let i=0;i<4;i++)tri('plain',edge(i),edge(i+1),p(1,h+4.8,0),{color:'#4e6259'});
      beam('plain',p(1,h+4,0),p(1,h+5.7,0),.12,{color:'#3a3937'});
    }
  }
  for(const [axis,n] of coves){
    for(let lane=0;lane<4;lane++){
      for(let i=0;i<n;i++){
        const a=axis+(i-n*.5+lane*.35)*.047;
        const spire=axis===-.13&&i===3&&lane===2;
        if(!spire&&rng()<.056+.19*lane)continue;
        house(a,5.6+lane*8.45+uniform(0,2),rng()<.33?3:2,spire);
      }
    }
    for(let k=0;k<n;k++){
      const a=axis+(k-n*.5)*.047;
      box('stone',world(a,seaEdge(a)-.26,-.55),[8.76,2.79,2.87],{rot:[0,-a,0],tile:.21});
    }
    const a=axis-.045;
    box('stone',world(a,seaEdge(a)-4,.03),[3.4,1.49,11.3],{rot:[0,-a,0]});
  }
  // Broken promontories, then forest belts. Root every crown by barycentric
  // interpolation of the actual triangle below it, including on steep faces.
  const groves=[];
  for(let i=0;i<cols;i++){
    const a=land[i],b=land[(i+1)%cols];
    if(a[0][2]>14)continue;
    const [x,,z]=a[1];
    if(noise(x*.043,z*.043)>.18){
      const size=uniform(1.4,3.6);
      box('stone',a[1],[size,.74*size,.88*size],
          {rot:[uniform(-.61,.32),rng()*PI,uniform(.03,.67)],tile:.17,color:'#b9ae9b'});
    }
    for(let k=3;k<21;k++){
      const A=a[k],B=b[k],C=(k+i)%2?b[k+1]:a[k+1];
      const forest=noise(A[0]*.074,A[2]*.074);
      if(forest<-.45||A[1]>27)continue;
      const count=forest>.18&&k>=7?2:1;
      for(let j=0;j<count;j++){
        const u=rng(),v=(1-u)*rng(),p=A.map((n,t)=>n+(B[t]-n)*u+(C[t]-n)*v);
        if(k<7&&rng()<.55)continue;
        crown(p,uniform(1.53,3.73),rng()<.21);
        if(k>7&&k<15&&j===0&&p[0]>-122&&p[0]<79&&forest>.17)groves.push(p);
      }
    }
  }
  // Thickets over the hillside terraces. Cluster around sampled roots to
  // leave pale limestone outcrops visible between the dark tree lines.
  for(const [x,y,z] of groves){
    const h=uniform(2.1,4.8);
    for(const side of [-1,1]){
      const dx=uniform(.72,1.51)*side;
      crown([x+dx,y-.35,z+.23],h*uniform(.69,1.11),true);
    }
  }
}
