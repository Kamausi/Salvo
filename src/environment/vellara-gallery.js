// The keeper plastered the end of the gallery around the boards. Loss of
// adhesion follows the damp stair edge. Cut the missing areas all the way
// through to the original stone instead of painting another stone pattern.
function vellaraTowerWash(f,u,s,east){
  const {floor,rail,top,level}=s,high=level===2;
  const seed=1221+level*71+(east?303:0),rand=rng32(seed),phase=rand()*24;
  const right=f.W/2-.002,left=u-(high?2.3:1.16);
  const low=high?rail+.024:rail+.027,upper=top-floor-.108;
  const nx=Math.ceil((right-left)*37),ny=Math.ceil((upper-low)*37);
  const g=new THREE.BufferGeometry();
  const pos=[],uv=[],index=[],colour=g.userData.roomRadiance=[];
  const {sin,cos,abs,exp,max,min,hypot}=Math;
  const solid=[],cuts=new Map();
  const roughEdge=high?u-1.76:u-.72;
  const salt=Array.from({length:23},(_,k)=>[
    right-rand()*(right-roughEdge),k%2?low+.24*rand():upper-.21*rand(),
    .014+rand()**3*.17,.18+.85*rand()]);
  for(let j=0,i=0;j<=ny;j++)for(let k=0;k<=nx;k++,i++){
    const x=left+(right-left)*(k+(k&&k<nx?.42*(rand()-.5):0))/nx;
    const y=upper-(upper-low)*(j+(j&&j<ny?.42*(rand()-.5):0))/ny;
    const dx=x-u,wet=.55+.23*sin(13*x+phase)+.09*cos(37*x)+.1*sin(63*x+phase);
    const tooth=.018*cos(47*y+phase)+.021*sin(x*37-9*y)+.024*(rand()-.5);
    const shoulder=roughEdge+.19*sin(y*4+phase)+.07*cos(12*y+x*2)+.023*cos(y*22);
    let edge=x-shoulder+tooth;
    for(const [cx,cy,r,stretch] of salt)
      edge=min(edge,hypot((x-cx)*stretch,y-cy)-r+tooth);
    solid[i]=edge;
    // Smoke darkens the wash between rafters.
    const soot=sin(x*15+phase+cos(3*y))*.5+.5;
    const smoke=exp(-max(0,upper-y)*1.15)*soot;
    // A crumbled lip, pale exposed lime and older ochre wash. Bleed some
    // light back in from the window, then darken the corner and top bead.
    const lip=exp(-abs(edge)*55),chalk=exp(-abs(edge-.046)*22);
    const grime=wet*exp(-(upper-y)*(7-5*wet))+.28*exp(-(y-low)*8);
    const side=exp((x-right)*16),foot=exp((low-y)*25);
    const patina=.89+.14*cos(4*x+3*y)+.08*sin(8*x-4*y+phase)+.07*rand();
    let value=patina*(1-.41*grime-.46*side-.31*foot-.36*lip-.16*smoke);
    const shadow=(a,b,w,h)=>exp(-19*hypot(max(abs(dx-a)-w,0),max(abs(y-b)-h,0)));
    if(high){
      const sign=east?1:-1;
      value*=1-.48*shadow(.154*sign,1.37,.33,.356);
      value*=1-.36*exp(-24*max(0,hypot(dx+.35*sign,y-1.55)-.137));
      const cord=abs(hypot((dx+.84)*2.9,y-1.69)-.392);
      value*=1-.24*exp(-9*cord)-.19*shadow(-.841,2.145,.048,.123);
    }else value*=1-.58*shadow(0,1.737,.465,.65);
    const light=max(.16,value)*(.97+.22*(x-left)/(right-left));
    colour.push(light,light*(1-.18*grime+.21*chalk),light*(1-.26*grime+.42*chalk));
    pos.push(x,floor+y,.0032-.0015*lip+.00044*(rand()-.5));
    uv.push((x+phase+.028*sin(y*8))/1.47,(floor+y+.018*sin(11*x))/1.47);
  }

  // Cut every crossing at the signed edge of the wash. Neighbouring
  // triangles must share the same intersection, including its depth.
  function crossing(a,b){
    const key=min(a,b)*solid.length+max(a,b);
    if(cuts.has(key))return cuts.get(key);
    const t=max(.035,min(.965,solid[a]/(solid[a]-solid[b])));
    const point=pos.length/3;
    const blend=(v,stride,k)=>v[a*stride+k]*(1-t)+v[b*stride+k]*t;
    pos.push(blend(pos,3,0),blend(pos,3,1),.00085+.00045*rand());
    uv.push(blend(uv,2,0),blend(uv,2,1));
    const chalk=.7+.54*rand();
    colour.push(chalk,chalk*1.06,chalk*1.22);
    cuts.set(key,point);
    return point;
  }
  function clip(a,b,c){
    const A=solid[a]>0,B=solid[b]>0,C=solid[c]>0;
    if(A&&B&&C){index.push(a,b,c);return;}
    if(!A&&!B&&!C)return;
    // Rotate to put the single isolated corner at a.
    if(B!==C){
      if(A===B)[a,b,c]=[c,a,b];
      else [a,b,c]=[b,c,a];
    }
    const ab=crossing(a,b),ca=crossing(a,c);
    if(solid[a]>0)index.push(a,ab,ca);
    else index.push(ab,b,c,ab,c,ca);
  }
  for(let j=0;j<ny;j++)for(let k=0;k<nx;k++){
    const i=j*(nx+1)+k,l=i+nx+1;
    clip(i,l,i+1);clip(l,l+1,i+1);
  }
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  fput('valeLime',g,f,0,0,0,east?'#cda46b':'#dcb981');
}

// The rear panel is continuous above both turns. The clockworks, electric
// light and stair arrow keep their existing slots on the opposite wall.
function vellaraTowerBay(room,s,wall){
  const {f,u,w}=wall,{floor,level,top}=s,east=room.id===25;
  if(w<1.14||top-floor<2.9)return false;
  const backing=vellaraBacking(room,f,0,(floor+top)/2,f.W-.001,top-floor);
  if(!backing)return false;
  FerroOwners.withId(backing.i+1,()=>{
    vellaraTowerWash(f,u,s,east);
    if(level===1)vellaraBellBoard(f,u,floor,east);
    else {
      vellaraTides(f,u,floor,east);
      vellaraCoil(f,u-.84,floor,east);
    }
  });
  s.dressing.push({f,u,w:1.04});
  if(level===2)s.dressing.push({f,u:u-.84,w:.46});
  return true;
}
