// Plane tree, climbing ivy and overhead services at Pier 07.
// Isolate this scatter sequence from architecture and street furnishing.
export function green({ box, tube, tri, rng }) {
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

  // Exfoliating plates occur only on the mature bole. Sample a jagged
  // contour on the two actual triangles, then raise its dry edge.
  function barkPlate(a,b,c,d,base,top){
    const u=R(.31,.68),v=R(.26,.71),w=.92*Math.min(u,1-u),h=.9*Math.min(v,1-v);
    const point=(s,t,lift)=>{
      const pos=s>t?add(lin(a,b,s),add(c,b,-1),t):add(lin(a,d,t),add(c,d,-1),s);
      return add(pos,unit(add(pos,lin(base,top,t),-1)),lift);
    };
    const mid=point(u,v,.0036),edge=[];
    const color=pick(['#94876e','#c3b490','#b9ab85','#d5c79e','#998569','#ad9b74']);
    for(let i=0;i<9;i++){
      const angle=(i+random()*.48)*TAU/9,r=R(.62,1.04);
      edge.push(point(u+w*r*cos(angle),v+h*r*sin(angle),R(.001,.0042)));
    }
    for(let j=0;j<9;j++)tri('plaster',mid,edge[j],edge[(j+1)%9],{color});
  }

  // Parallel-transport the ring frame along the path to maintain a continuous
  // grain direction from the fork all the way to the stem.
  function sweep(mat,path,width,color,n=5,turn=0,plates=false) {
    let basis, prev, v=0;
    // Keep bark weathering independent of the branch layout.
    const layoutSeed=seed;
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
        const ridges=mat==='plaster'?1+.042*sin(3*theta+u*2.23)+.023*cos(7*theta+u*.88):
          mat==='cloth'&&turn?(j%2 ? .892 : 1.066):1;
        ring.push(add(add(p,basis,cos(theta)*r*ridges),radial,sin(theta)*r*ridges));
      }
      if(i){
        const v1=v+Math.hypot(...add(p,a,-1));
        for(let j=0;j<n;j++){
          const k=(j+1)%n, c=color instanceof Array?color[j%color.length]:color;
          const U=j/n, W=(j+1)/n;
          if(mat==='plaster'){
            // Pale patches on a plane tree: flaking plate relief follows
            // the ring, broadening and bending at the junctions.
            const uv=(a,b)=>[a+.041*sin(9*b+a*6.28)+.027*cos(12.56*a-5*b),.65*b+.073*sin(a*12.566+4*b)];
            const patch=sin(j*.7+v1*2)*cos(v*3.75+j*.28);
            const finish=tone(c,1.102+.143*patch+.044*sin(5*j-9.15*v1));
            tri(mat,prev[j],prev[k],ring[k],{color:finish,uv:[uv(U,v),uv(W,v),uv(W,v1)]});
            tri(mat,prev[j],ring[k],ring[j],{color:finish,uv:[uv(U,v),uv(W,v1),uv(U,v1)]});
            if(plates&&random()<.32)barkPlate(prev[j],prev[k],ring[k],ring[j],a,p);
            continue;
          }
          if(turn>0){
            // Bias the diagonal against the twist to avoid a pinched
            // cross-section where the lay of the line reverses on screen.
            tri(mat,prev[j],prev[k],ring[j],{color:c,uv:[[U,v],[W,v],[U,v1]]});
            tri(mat,prev[k],ring[k],ring[j],{color:c,uv:[[W,v],[W,v1],[U,v1]]});
            continue;
          }
          tri(mat,prev[j],prev[k],ring[k],{color:c,uv:[[U,v],[W,v],[W,v1]]});
          tri(mat,prev[j],ring[k],ring[j],{color:c,uv:[[U,v],[W,v1],[U,v1]]});
        }
        v=v1;
      }
      prev=ring;
    }
    seed=layoutSeed;
  }
  // Leaf-space UVs. A petiole always joins at (0,0), the main vein runs
  // along +V and two lateral veins reach out toward the lobe tips.
  // Lobes step away from the petiole in angular order about the vein fork.
  // Larger leaves have a second pair of shoulders. Keep the main veins
  // pointing at the same tips on the reduced silhouettes of new growth.
  const mirror=half=>[...half,...half.slice(1,-1).reverse().map(([u,v])=>[-u,v])];
  const planeRim=mirror([[0,0],[-.231,-.064],[-.525,-.111],[-.411,.145],
    [-.69,.244],[-.64,.416],[-.764,.513],[-.347,.483],[-.316,.708],[-.208,.699],[0,1.09]]);
  const ivyRim=mirror([[0,0],[-.156,-.127],[-.369,-.134],[-.522,-.057],
    [-.448,.125],[-.567,.18],[-.674,.447],[-.385,.431],[-.282,.552],[-.217,.814],[0,1.096]]);
  const planeBud=planeRim.filter((_,j)=>![1,4,5,9,11,15,16,19].includes(j));
  const ivyBud=ivyRim.filter((_,j)=>![2,5,8,12,15,18].includes(j));
  const sunTips=['#b99019','#998d15','#a59829'];
  const canopy=['#414519','#354218','#556222','#85902c','#686e19','#53531d','#414c15','#565217'];
  const ivy=['#22311c','#293d1a','#253628','#304026','#485320','#1d2f1e'];
  function leaf(p,axis,wide,size,color,vine=false){
    const dir=unit(axis),normal=unit(cross(wide,dir)),side=cross(dir,normal);
    const bow=R(-.17,.12),roll=R(-.25,.23),curl=R(-.14,.166);
    const width=R(.84,1.08), bend=R(-.1,.1);
    function point(u,v,h){
      const q=add(add(p,dir,size*v),side,size*(u*width+bend*v*v));
      return add(q,normal,size*(h+bow*v*v+roll*u*v+curl*u*u));
    }
    const mid=point(0,.32,vine ? .028 : .054),midUV=[0,.32];
    const outline=vine ? (size>.145&&p[2]>7.9 ? ivyRim : ivyBud)
                       : (size>.24 ? planeRim : planeBud);
    const edge=outline.map(([u,v])=>point(u*R(.948,1.049),v*R(.963,1.04),R(-.011,.02)));
    edge[0]=p;
    // The lower surface gets progressively paler towards the tips.
    const light=tone(color,vine?1.054:1.082),shade=tone(color,.937);
    for(let j=0;j<edge.length;j++){
      const k=(j+1)%edge.length;
      const v=(outline[k][1]+outline[j][1])*.5;
      tri('leaf',mid,edge[j],edge[k],{color:v<.045?shade:v>.55?light:color,
        uv:[midUV,outline[j],outline[k]]});
    }
  }

  // Cardinal spline through the fork landmarks. Unlike a line strip, each
  // daughter branch starts at an actual knot in the parent branch.
  function arc(knots,subdivisions){
    const path=[knots[0]];
    for(let k=0;k<knots.length-1;k++){
      const a=knots[Math.max(0,k-1)],b=knots[k],c=knots[k+1],d=knots[Math.min(knots.length-1,k+2)];
      const start=add(c,a,-1),end=add(d,b,-1);
      for(let step=1;step<=subdivisions;step++){
        const t=step/subdivisions,s=1-t;
        const center=lin(b,c,t*t*(3-2*t));
        path.push(add(add(center,start,.5*t*s*s),end,-.5*t*t*s));
      }
    }
    return path;
  }
  const bark=['#a7997e','#ac9e83','#ae9f7e','#998d6f','#ad9f7d','#9e9075','#978a6f'];
  const twig=['#73573c','#6f5841','#62513c'];
  const axis=(yaw,horizontal,lift)=>[cos(yaw)*horizontal,lift,sin(yaw)*horizontal];
  function limb(knots,profiles,sides,steps=3,root=false){
    const path=arc(knots,steps);
    const width=path.map((p,i)=>{
      const k=Math.min(profiles.length-2,Math.floor(i/steps)),u=i/steps-k;
      return (profiles[k]*(1-u)+profiles[k+1]*u)*(1+R(-.036,.033));
    });
    sweep('plaster',path,width,bark,sides,root ? .133 : .07,root);
    return path;
  }

  // New growth: tapered, drooping whips with staggered leaves. An alternating
  // long and short internode and golden-angle azimuth prevent flat fans.
  function spray(start,yaw,size,exposure){
    const reach=R(.48,.92)*size,offset=R(-.31,.29);
    const bend=add(start,axis(yaw+offset,.53*reach,R(.015,.23)*size));
    const tip=add(bend,axis(yaw,(.47+R(-.11,.09))*reach,R(-.35,.065)*size));
    const path=arc([start,bend,tip],2);
    sweep('plain',path,[.009,.006,.005,.003,.0016],twig,3);
    const count=Math.floor(R(8,12)),face=R(-.3,.35);
    const tint=pick(canopy);
    // Sunned new shoots have lime to gold tips over older, darker wood.
    const flush=random()<.46;
    for(let j=0;j<count;j++){
      const u=4*(j+R(.1,.84))/count,k=Math.floor(u);
      const pos=lin(path[k],path[k+1],u-k);
      const turn=yaw+face+j*2.4+R(-.26,.26),angle=turn+.39*sin(turn-yaw);
      const tilt=R(-1.51,.23)-(k===3?.49:0);
      const fin=axis(angle+PI/2,1,R(-.53,.45));
      const length=R(.191,.277)*(k===3?.85:1)*Math.sqrt(size);
      const pigment=flush&&k>1 ? pick(sunTips) : random()<.59 ? tint : pick(canopy);
      const c=tone(pigment,R(.86,1.16)*exposure);
      leaf(pos,axis(angle,1,tilt),fin,length,c);
    }
  }

  function crown(path,count){
    const side=random()<.5?-1:1;
    for(let i=0;i<count;i++){
      const end=i===count-1;
      const fraction=end?1:.29+.67*(i+R(.17,.81))/(count-1);
      const k=Math.round(fraction*(path.length-1));
      const start=path[k],before=path[k-1];
      const yaw=Math.atan2(start[2]-before[2],start[0]-before[0])+
        (end?R(-.32,.36):side*(i%2?1:-1)*R(.65,1.33));
      const len=R(.51,1.05)*(end?.74:1);
      const tip=add(start,axis(yaw,len,R(-.16,.44)));
      tip[0]=Math.min(3.42,tip[0]);
      tip[1]=Math.max(tip[1],4.02);
      const elbow=add(lin(start,tip,.42),axis(yaw+PI/2,R(-.145,.145),R(.06,.225)));
      const spur=arc([start,elbow,tip],2);
      const w=R(.012,.025)*(end?.54:1);
      sweep('plain',spur,[w,.8*w,.54*w,.009,.004],twig,4);
      const shine=tip[1]>5.3?1.06:R(.8,1.06);
      for(let s=1;s<=4;s++){
        const theta=yaw+(s%2===0?-1:1)*(s===4?R(-.2,.39):R(.53,1.59));
        const scale=s===1?R(.64,.94):R(.86,1.16);
        spray(spur[s],theta,scale,shine);
      }
    }
  }

  function tree(){
    const x=3.86,z=8;
    // The collision cylinder stays inside the flared bole, unchanged.
    tube('wood',[x,.01,z],[x,2.52,z],.193,{color:'#c4b491',solid:true,sides:10});
    const bole=[[x,.01,z],[x,.21,z],[x-.03,.69,z+.03],[x+.01,1.48,z+.02],
      [x-.02,2.17,z-.044],[x-.04,2.53,z-.058],[3.73,2.93,7.94],
      [3.64,3.43,7.79],[3.69,4.01,7.9],[3.59,4.59,7.81]];
    limb(bole,[.393,.305,.253,.24,.252,.275,.208,.173,.12,.08],26,4,true);
    for(let j=0;j<8;j++){
      const a=(j+.185*random())*TAU/8;
      const h=R(.37,.77);
      limb([[x-.025,h,z+.025],add([x,.258,z],axis(a,.237,0)),
        add([x,.118,z],axis(a+.086,.315,0)),add([x,.008,z],axis(a-.06,.418,0))],
      [.074,.095,.079,.024],7,2);
    }

    // Open pollarded silhouette. The taller leaders screen the warehouse.
    // The lower forks frame rather than cross the sightline to the dock crane.
    const front=[bole[5],[3.57,3.12,7.53],[3.16,3.61,6.92],[2.84,4.18,6.07],
      [2.39,4.59,5.54],[2.27,4.95,4.83],[1.83,5.09,3.96],[1.37,4.95,3.53]];
    const west=[bole[6],[3.37,3.31,7.69],[2.69,3.68,7.63],[2.22,4.18,7.38],
      [1.52,4.48,7.21],[.94,4.81,7.42],[.22,4.96,7.28]];
    const rear=[bole[7],[3.27,3.79,8.16],[3.04,4.41,8.68],[2.47,4.7,9.41],
      [2.08,4.84,10.31],[1.56,4.76,10.68]];
    const leaders=[
      [front,[.167,.151,.116,.095,.062,.046,.027,.009],7],
      [[front[2],[2.64,4.11,6.46],[1.87,4.48,5.99],[1.27,4.92,5.63],
        [.46,5.33,5.21],[-.22,5.52,4.72],[-.88,5.37,4.21]],
        [.101,.087,.062,.045,.034,.018,.007],5],
      [[front[5],[1.93,5.24,4.61],[1.49,5.37,4.24],[.85,5.32,3.9],[.61,5.16,3.45]],
        [.039,.03,.019,.014,.006],4],
      [[front[4],[2.25,4.58,5.09],[1.92,4.53,4.76],[1.31,4.36,4.52],
        [.98,4.26,4.21]],[.035,.027,.019,.014,.005],4],
      [[front[3],[2.94,4.63,5.51],[3.18,4.96,4.94],[3.02,5.45,4.42],
        [3.18,5.59,3.59]],[.066,.048,.037,.016,.007],5],
      [west,[.137,.107,.081,.068,.04,.023,.008],4],
      [[west[3],[1.88,4.65,7.58],[1.66,5.18,7.84],[1.07,5.57,8.34],
        [.52,5.71,8.85]],[.055,.042,.029,.018,.008],3],
      [rear,[.123,.091,.065,.043,.017,.006],4],
      [[bole[9],[3.4,5.07,7.47],[3.29,5.6,6.7],[2.78,6.14,6.51],
        [2.42,6.85,6.71]],[.08,.069,.049,.023,.007],4],
      [[bole[8],[3.66,4.43,8.34],[3.42,4.98,9.36],[3.44,5.17,10.09],
        [3.08,5.3,10.43]],[.086,.061,.047,.024,.009],3]
    ];
    for(const [knots,width,count] of leaders)
      crown(limb(knots,width,width[0]>.11?10:7),count);
    // The leeward spur holds a few denser sunlit sprays. Keep growth
    // at the tips to retain negative space above the power lines.
    for(const knot of [front[4],front[5],front[6],leaders[2][0][2]]){
      const path=arc([knot,add(knot,[.18,-.07,.18]),add(knot,[.54,-.32,.19])],2);
      sweep('plain',path,[.014,.011,.008,.005,.003],twig,4);
      spray(path[2],.74,.96,.85);
      spray(path[4],-.21,1.12,1.02);
    }
    // The advancing edges of the crown arc over the lane and trail
    // back under the bulk of the tree with the prevailing coastal wind.
    for(const [base,yaw,len,offset] of [[front[6],-.41,.78,-.25],[front[5],-1.06,1.14,.29],
      [front[4],-.64,.71,-.51],[front[2],-1.29,1.09,-.12],[leaders[1][0][5],-2.32,1.19,-.24],
      [west[4],-2.87,.68,.04],[rear[2],2.09,1.03,.18]]){
      const path=arc([base,add(base,axis(yaw-.23,len*.39,.19)),
        add(base,axis(yaw,len*.74,offset*.35)),add(base,axis(yaw+.14,len,offset))],2);
      sweep('plain',path,[.021,.014,.009,.008,.006,.004,.002],twig,4);
      for(let i=2;i<=6;i+=2)spray(path[i],yaw+i*.74-3,.87,1.09);
    }
    cut(bole[3],2.81,.228,.054);
    cut(bole[6],.84,.199,.093);
    cut(front[1],-2.61,.13,.052);
    pit(x,z);
  }

  // Old pruning scars. A rolled outer lip grows up around the darker
  // cambium, with an inset centre rather than a disc on the trunk.
  function cut(knot,yaw,r,size){
    const out=axis(yaw,1,0),tangent=axis(yaw+PI/2,1,0),count=14;
    const core=add(knot,out,r);
    let prev;
    for(const [scale,depth,color] of [[1.84,-.76,'#978866'],[1.21,.26,'#a28f74'],
      [.96,.39,'#b7a17b'],[.73,.37,'#ac8e69'],[.64,.26,'#806644'],[.39,.28,'#725a3a']]){
      const ring=[];
      for(let j=0;j<count;j++){
        const theta=TAU*j/count;
        const radius=scale*size*(1+.11*cos(3*theta)+.097*sin(5*theta+scale));
        const pos=add(add(core,tangent,radius*cos(theta)),up,1.41*radius*sin(theta)+.22*size*cos(theta));
        ring.push(add(pos,out,depth*size));
      }
      if(prev){
        for(let i=0;i<count;i++){
          const j=(i+1)%count;
          tri('plaster',prev[i],prev[j],ring[j],{color});
          tri('plaster',prev[i],ring[j],ring[i],{color});
        }
      }
      prev=ring;
    }
    const center=add(core,out,.26*size);
    for(let i=0;i<count;i++)tri('plaster',center,prev[i],prev[(i+1)%count],{color:'#3b2d20'});
  }

  // A slatted tree well covers the cut in the stone. A handful of grass
  // clumps colonise the slots and the expansion joint against the wall.
  function grass(p,h){
    for(let i=0;i<12;i++){
      const a=R(0,TAU),r=h*R(.48,1.28),w=axis(a+PI/2,R(.002,.009),0);
      const root=add(p,axis(a,R(0,.035),0));
      const bend=add(root,axis(a,r*.17,r*.55));
      const tip=add(root,axis(a,r*R(.31,.6),r*R(.68,1.01)));
      const col=pick(['#7d873d','#718339','#858342','#4e6430','#ae9a59']);
      const l=add(root,w,-1),m=add(bend,w,-.68),n=add(bend,w,.68);
      tri('plain',l,add(root,w),m,{color:tone(col,.68)});
      tri('plain',m,add(root,w),n,{color:tone(col,.68)});
      tri('plain',m,n,tip,{color:col});
    }
  }
  function pit(x,z){
    const c={color:'#c9c3b2'};
    box('stone',[x,.01,z],[.96,.008,1.16],{color:'#46392c'});
    for(const s of [-1,1]){
      box('metal',[x+s*.46,.022,z],[.041,.024,1.16],c);
      box('metal',[x,.022,z+s*.56],[.88,.024,.042],c);
      for(let j=-9;j<=9;j++){
        const u=j*.046;
        const inset=Math.sqrt(Math.max(0,.39*.39-u*u));
        box('metal',[x+u,.02,z+s*(.54+inset)/2],[.031,.019,.54-inset],c);
      }
      for(const t of [-1,1]){
        const a=[x+s*.46,.03,z+t*.546];
        tube('rust',a,add(a,up,.014),.013,{sides:6,color:'#97856e'});
        grass([x+s*.24,.022,z+t*.37],R(.136,.27));
      }
    }
    for(let k=0;k<6;k++)grass([4.36,.002,z+R(-.79,.91)],R(.17,.36));
  }

  // Mature woody runners use the joint in the plinth and reach up behind
  // the gutters. Thin juvenile vines loop over the lip into the sunlight.
  function wallIvy(z,height,count){
    for(let i=0;i<count;i++){
      const key=R(0,TAU),freq=R(.23,.59),reach=R(.054,.172);
      const mid=z+.133*(i-(count-1)*.5),wave=R(.05,.168);
      const len=Math.ceil(height*R(.23,.99)/.089);
      const vine=[[-3.59,3.66,mid],[-3.48,4.04,mid],[-3.29,4.116,mid],[-3.116,4.041,mid]];
      const fall=i%3!==0?1:.32;
      for(let j=0;j<=len;j++){
        const x=-3.6+reach+.031*cos(key+freq*j)+.38*Math.exp(-j*.29*fall);
        // Keep a clean gap above the mooring hooks.
        const drop=mid>7.9&&mid<8.58 ? .054 : .089;
        const y=3.91-drop*j;
        const pos=[x,y,mid+wave*sin(key+freq*j)*Math.min(1,j*.35)];
        vine.push(pos);
      }
      const width=vine.map((_,j)=>.0057-.0034*j/vine.length);
      sweep('plain',vine,width,'#56442c',3);
      const green=pick(ivy);
      for(let j=2;j<vine.length;j++){
        const r=R(.119,.176)*(1-.21*j/vine.length);
        const s=j%2?-1:1;
        const fans=j<10?2:random()<.52?2:1;
        for(let k=0;k<fans;k++){
          const sign=k?-s:s;
          const pos=lin(vine[j-1],vine[j],R(.24,.99));
          const dir=[R(.16,.51),j===2?R(-.15,.45):R(-1.48,-.64),sign*R(.04,1.31)];
          const hand=[R(-.71,-.14),R(-.18,.23),1];
          const c=tone(random()<.75?green:pick(ivy),R(.89,1.16));
          const juvenile=(j-2)/(vine.length-2);
          const tip=mid>7.9&&mid<8.78?1-.43*juvenile**1.6:1;
          leaf(pos,dir,hand,r*tip,c,true);
        }
      }
    }
  }
  function runners(){
    const base=[-3.506,.001,9.53];
    for(let j=0;j<3;j++){
      const k=j-1;
      const vine=arc([base,[-3.51,.59,9.37+.14*k],[-3.548,1.15,9.65+.29*k],
        [-3.555,1.76,9.52+.31*k],[-3.55,2.34,9.71+.65*k],
        [-3.535,3.08,9.54+.62*k],[-3.54,3.86,9.31+.64*k]],6);
      sweep('wood',vine,vine.map((p,i)=>.016-.008*i/vine.length),'#e4c5a3',5);
      // Low shoots follow hairline faults, attached to the main climber.
      for(let h=1;h<=20;h++){
        const p=vine[Math.round(h*1.5)];
        if(h>5&&random()<.22)continue;
        const side=random()<.5?1:-1;
        const shift=side*R(.185,.423),height=R(.034,.311);
        const stem=arc([p,add(p,[.039,height*.25,shift*.5]),add(p,[.045,height,shift])],2);
        sweep('plain',stem,[.004,.003,.0025,.002,.0016],'#634328',3);
        for(let n=1;n<=4;n++)leaf(stem[n],[R(.13,.55),R(-1.17,-.23),side*R(.21,.84)],
          [R(-.61,.11),.08,1],R(.108,.183),pick(ivy),true);
      }
    }
    for(let i=0;i<7;i++)grass([-3.467,.001,9.44+R(-.67,.52)],R(.082,.206));
  }
  const gardenSeed=seed;
  tree();
  // Keep the ground climber layout independent of the canopy.
  seed=gardenSeed^0x3fb1596b;
  runners();
  wallIvy(9.407,3.39,17);
  wallIvy(6.134,1.04,7);
  wallIvy(-3.12,1.92,4);

  // The workshop awning collects a single spill from the corner of the roof.
  for(let j=0;j<6;j++){
    const z=6.145-j*.123, points=[[-3.52,3.725,z]];
    for(let k=0;k<10;k++){
      const p=[-3.409+k*.137,3.595-k*.022,z+.071*sin(.8*k+j)];
      points.push(p);
      leaf(p,[.44,R(-.08,.26),R(-1,1)],[.93,.05,.42],R(.105,.17),pick(ivy),true);
    }
    const length=3+Math.floor(R(0,7));
    for(let k=0;k<length;k++){
      const p=[-2.157+.04*cos(k),3.36-k*.093,z+.096*sin(k*.68+j)];
      points.push(p);
      leaf(p,[.33,-1,R(-.85,.95)],[.06,0,1],R(.116,.147),pick(ivy),true);
    }
    sweep('plain',points,.005,'#544a2d',3);
  }
  // Grass roots in the joints at the ends of the door tracks and at
  // the warehouse plinth. Keep the thresholds themselves clear.
  seed=gardenSeed^0x68e31da4;
  for(const [x,z,w,h] of [[-3.497,8.41,.38,.17],[-3.285,5.57,.26,.124],
    [-3.339,1.43,.21,.109],[-3.446,-.37,.44,.164],[-3.451,-1.52,.26,.14],
    [4.34,2.85,.26,.116],[4.303,7.04,.2,.17],[4.349,9.25,.34,.128]]){
    for(let i=0;i<6;i++)grass([x+R(-.014,.017),.001,z+R(-w,w)],R(.36,1.16)*h);
  }
  const iron='#49433e';
  // Three-strand hawser. Re-space the samples by arc length before
  // winding the strands so the lay stays constant even over a hook.
  function hawser(points,r){
    const step=.025,out=[points[0]];
    let length=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],d=Math.hypot(...add(b,a,-1));
      while(out.length*step<length+d)out.push(lin(a,b,(out.length*step-length)/d));
      length+=d;
    }
    out.push(points.at(-1));
    sweep('cloth',out,r,['#cdbaa2','#fee9c9','#cab499','#fff2db','#ceb798','#f8e6c4'],6,length/.211);
  }
  function mooringRope(z,y,loops,r,fall){
    const hook=[-3.385,y,z];
    box('rust',[-3.564,y-.034,z],[.063,.234,.14],{color:'#9d8068'});
    tube('rust',[-3.577,y,z],hook,.023,{sides:8});
    tube('rust',hook,add(hook,[.034,.069,0]),.023,{sides:8});
    const line=[];
    // The inner loops collect against the wall, the outer bights hang
    // longer. The open tail clears the wall-mounted electrical box.
    const samples=40;
    for(let i=0;i<=loops*samples;i++){
      const j=i/samples,t=TAU*j,depth=fall*(.935+.089*sin(t/loops)+.095*j/loops);
      const h=.5*(1-cos(t));
      line.push([-3.538+j*.046+.016*sin(t*2+.9)*h,
        y+.045-Math.pow(h,.928)*depth,z+sin(t)*r*(.94+.42*h)+.013*sin(t/loops)]);
    }
    const tail=line.at(-1);
    const loose=arc([tail,add(tail,[.047,-.09,.086]),add(tail,[.066,-.28,.157]),
      add(tail,[.049,-.49,.158]),add(tail,[.018,-fall-.156,.129])],4);
    line.push(...loose.slice(1));
    hawser(line,.025);
    // A couple of round turns bind the bottom of the taller bight.
    if(loops>3){
      const tie=[];
      for(let i=0;i<=44;i++){
        const t=i*TAU/22;
        tie.push([-3.453+.122*cos(t),y-.67*fall-.061*i/44+.023*cos(t+.79),z+.198*sin(t)]);
      }
      hawser(tie,.019);
    }
    const tip=line.at(-1);
    tube('cloth',tip,lin(tip,line.at(-2),.63),.023,{sides:7,color:'#828881'});
    for(let i=0;i<6;i++){
      const a=TAU*i/6;
      sweep('cloth',[add(tip,axis(a,.012,0)),add(tip,axis(a,.013,-.021)),
        add(tip,axis(a+.64,.016,-.036-.009*sin(a)))],[.008,.007,.004],'#edcaab',3);
    }
  }
  mooringRope(7.931,1.426,4,.136,.807);
  mooringRope(8.424,1.394,3,.128,.717);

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
