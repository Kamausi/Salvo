// Civilian walking boots. The last, vamp, quarters and lining are drafted
// in millimetres. Both shoes inherit the caller's support and material batches.
function vellaraBoots(f,u,floor,seed){
  const rand=rng32(seed),hide=vellaraTravelMaterial(),pi=Math.PI;
  const {abs,sin,cos}=Math,sat=x=>Math.min(1,Math.max(0,x));
  const dye=["#ffedde","#fffbe8","#dcd6dd"][Math.floor(rand()*3)];
  const cord=rand()<.5?"#88674c":"#705641",welt="#3d2b20",brass="#c19a5b",thread="#a47a56";
  const spacing=.096+.013*rand(),stagger=.004+.005*rand();
  // Width and depth along half of the outsole, toe to heel. Morph to a
  // rounded section near the ankle, keeping the inside waist indented.
  const last=[[0,0],[.36,.012],[.68,.047],[.89,.109],[1,.197],[.99,.315],[.84,.47],
    [.76,.596],[.81,.749],[.8,.865],[.69,.943],[.43,.987],[0,1]];
  const sole=[[0,-3,.49],[2,0,.71],[10,0,.54],[13,-1,.85],[14,1,1.3],[17,1,1],[19,-1,.62]];
  // Height, toe, back, radius, residual camber, grain brightness.
  const rows=[[18,146,-145,54,1,.55],[27,146,-146,56,1,.87],
    [41,141,-147,55,1,1.14],[53,128,-147,52,.92,1.34],
    [62,91,-144,50,.7,1.11],[66,57,-142,48,.59,.84],[74,34,-141,47,.46,.91],
    [88,13,-140,47,.28,1.04],[106,-6,-132,44,.12,.75],[124,-18,-130,46,0,.96],
    [145,-23,-134,45,0,.74],[167,-26,-136,47,0,1.04],[191,-24,-138,50,0,.91],
    [213,-21,-140,51,0,.94],[231,-16,-144,54,0,1],[235,-15,-144,54,0,1.52],
    [237,-19,-140,50,0,1.16],[231,-22,-137,48,0,.63],[197,-29,-130,44,0,.29],
    [141,-34,-129,40,0,.14],[65,-40,-127,38,0,.05]];
  const camber=t=>20*sat((t-.46)*4.1)+12*sat(1-t/.22)**2;
  for(const side of [-1,1]){
    const phase=rand()*pi*2,yaw=side*(.075+.26*rand()),slant=(rand()-.5)*.28;
    function add(key,g,color){
      g.scale(.001,.001,.001);
      fput(key,g,f,u+side*spacing,floor,.214+side*stagger,color,{ry:yaw});
    }
    // The first grid coordinate runs around the last, the second rises.
    function panel(nx,ny,sample,color,key=hide,reverse=false){
      const g=new THREE.PlaneGeometry(1,1,nx,ny),{position,uv}=g.attributes;
      const shade=g.userData.hearthLight=[];
      for(let j=0,i=0;j<=ny;j++)for(let a=0;a<=nx;a++,i++){
        const [x,y,z,k=1]=sample(reverse?nx-a:a,j);
        position.setXYZ(i,x,y,z);
        uv.setXY(i,.017+.966*a/nx,.515+.469*j/ny);
        // Chalky toe scuffs catch light at the tip of the last. Leave the
        // recessed lining and the inside of each crease in shade.
        const scuff=key===hide&&z>74?sat((z-74)/68)*sat((y-20)/14):0;
        shade.push(key===hide?k*(1.48+scuff*(.68+.29*cos(x*.37+y*.09))):k);
      }
      const ix=g.index.array;
      for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];
      g.computeVertexNormals();
      add(key,g,color);
    }
    function cordage(samples,r,color,n=samples.length-1){
      const path=new THREE.CatmullRomCurve3(samples.map(p=>new THREE.Vector3(...p)));
      add("plain",new THREE.TubeGeometry(path,n,r,4),color);
    }
    function lastAt(i){
      const [w,t]=last[abs(i)],inside=i*side<0;
      return [Math.sign(i)*w*(1-(inside?.13:.04)*sin(t*pi)**4),t];
    }
    panel(24,sole.length-1,(a,j)=>{
      const [w,t]=lastAt(a-12),[y,b,k]=sole[j];
      return [w*(58+b),y+camber(t),(1-2*t)*(149+b),k];
    },welt,"plain");
    // A heel stack meets the lifted seat of the outsole. Square off the
    // inside edge, but preserve the rounded back and the worn bottom bevel.
    const heel=[[0,2,.47],[3,0,.8],[7,0,.49],[9,0,.85],[16,0,.61],[20,1,.9]];
    panel(16,heel.length-1,(i,j)=>{
      const a=i*pi/8,[y,b,k]=heel[j],z=-cos(a);
      return [(45-b)*sin(a)*(1+.34*z*z),y,-105+(39-b)*Math.min(1,z*1.34),k];
    },welt,"plain",true);

    function upper(i,j){
      const [w0,t0]=lastAt(i),[h,front,back,r,c,k]=rows[j];
      const round=sat((j-2)/6),angle=i*pi/12;
      const w=w0+(sin(angle)-w0)*round,t=t0+((1-cos(angle))*.5-t0)*round;
      const grain=sin(3*angle+phase+j*1.31)+.5*cos(7*angle-j*.57);
      const fold=grain*sat((j-3)/4)*sat((16-j)/5);
      const cuff=sat((j-11)/4)*sat((19-j)/3);
      const gap=sat(1-abs(i)*.6)*cuff;
      const x=w*(r+3.1*fold)+slant*53*cuff-side*3*(1-t)**5*(1-round);
      const y=h+camber(t)*c+(4*sin(angle+phase)+5*cos(2*angle))*cuff-39*gap;
      const z=front+(back-front)*t+cos(angle)*2.1*fold-6*gap;
      return [x,y,z,k*(1+.12*fold+.07*grain)];
    }
    panel(24,rows.length-1,(a,j)=>upper(a-12,j),dye);

    // Recessed sock liner and underside. Close both outlines when a deck
    // falls away, without pinching the grain at a pole.
    function close(n,at,center){
      const g=new THREE.CircleGeometry(1,n),p=g.attributes.position;
      p.setXYZ(0,...center);
      for(let i=0;i<=n;i++)p.setXYZ(i+1,...at(i));
      g.computeVertexNormals();
      add("plain",g,"#211711");
    }
    close(24,i=>upper(i-12,rows.length-1),[0,55,-84]);
    close(24,i=>{
      const [w,t]=lastAt(12-i);return [w*55,camber(t),146*(1-2*t)];
    },[0,7,0]);
    close(16,i=>{
      const a=i*pi/8,z=-cos(a);return [43*sin(a)*(1+.34*z*z),0,-105+37*Math.min(1,z*1.34)];
    },[0,0,-105]);

    // Cap seam, rear counter and a loop of leather for pulling the boot on.
    const cap=[];
    for(const sign of [-1,1]){
      const seam=[];
      for(const [i,j] of [[5,0],[5,1],[5,2],[5,3],[4,4],[3,4],[2,4],[1,4]]){
        const [x,y,z]=upper(i*sign,j);
        seam.push([x+sign*.8,y+(j>=4?.9:0),z]);
      }
      if(sign<0)cap.push(...seam,upper(0,4));else cap.push(...seam.reverse());
    }
    cordage(cap,1.15,thread);
    panel(2,14,(a,j)=>{
      const [x,y,z]=upper(12,j);
      return [x+(a-1)*10,y,z+abs(a-1)*1.3-2,a===1?.66:1.29];
    },dye,hide,true);
    panel(2,6,(a,j)=>{
      const [x,y,z]=upper(12,14);
      return [x+(1-a)*8,y+[-27,-2,19,22,17,-2,-22][j],z+[-1,-6,-4,2,10,13,14][j],.74];
    },dye);

    cordage(Array.from({length:25},(_,i)=>upper(i-12,15)),1.85,"#543224");
    // The tongue falls away from the instep. Each welt has its own row
    // of eyelets. Their locations and the lacing use the same leather edge.
    const turn=side*(.4+.42*rand());
    function tongue(a,j){
      const s=a/4-1,t=sat((j-6)/4),[x,y,z]=upper(0,j+5);
      return [x+s*(24+7*t)+turn*15*t*t,y+t*(50-7*s*s+turn*s*11),
        z+2-(12+6*t)*s*s+22*t*t,.85+.21*t-.22*abs(s)];
    }
    panel(8,10,tongue,dye);
    cordage(Array.from({length:9},(_,i)=>tongue(i,10)),1.32,"#835438");
    const eyes=[];
    for(const sign of [-1,1]){
      const edge=[];
      function facing(a,j){
        // Use the ring itself for the two quarter flaps. They curve around
        // the instep even where the leather gathers below the ankle.
        const t=sat((j-3)/7),offset=12+17*a+10*t*t;
        let p=upper(0,j+5),q=upper(sign,j+5);
        const x=p[0]+sign*offset;
        for(let i=2;i<=6&&sign*(x-q[0])>0;i++){
          p=q;q=upper(i*sign,j+5);
        }
        const b=sat((x-p[0])/(q[0]-p[0]));
        const y=p[1]+(q[1]-p[1])*b,z=p[2]+(q[2]-p[2])*b;
        return [x,y+1.6*(1-t),z+1.7+1.9*(1-a),.88+.38*(1-a)];
      }
      panel(3,10,(a,j)=>facing(a/3,j),dye,hide,sign<0);
      for(let j=0;j<=10;j++)edge.push(facing(.95,j));
      cordage(edge,1.05,"#987255");
      for(let j=1;j<=7;j++){
        const [x,y,z]=facing(.36,j);
        (eyes[j]??=[]).push([x,y,z+1]);
        const tilt=j===1?.92:j===2?.64:.15;
        panel(7,2,(a,b)=>{
          const t=pi*a/3.5,r=[2,3.7,4.3][b],dy=r*sin(t),dz=b===2?-.8:1.6;
          return [x+r*cos(t),y+dy*cos(tilt)+dz*sin(tilt),z+dz*cos(tilt)-dy*sin(tilt)-.37*r*cos(t)*sign,b===2?.55:1];
        },brass,"metal",true);
      }
    }
    // Toe-end link tucks beneath the bottom crossing.
    cordage([eyes[1][0],[0,76,37],eyes[1][1]],1.62,cord,5);
    // Crossings lift one strand above the other. The last holes remain
    // open, with the ends falling loosely over the sides.
    for(let j=1;j<=6;j++)for(const s of [0,1]){
      const a=eyes[j][s];
      if(j<6){
        const b=eyes[j+1][1-s];
        const z=(upper(0,j+5)[2]+upper(0,j+6)[2])*.5;
        cordage([a,[0,(a[1]+b[1])*.5+2,z+(s?8:4.5)],b],1.62,cord,5);
      }else{
        const d=s?1:-1;
        cordage([a,[d*41,169,-34],[d*52,159,-56],[d*51,135,-71],
          [d*50,92,-73],[d*51,63+rand()*19,-62]],1.58,cord,12);
      }
    }
  }
}
