// Persistent, non-colliding ground detail. Only land() mutates the draws.
// One site owns its markings as well as its solids so they retire together.
const SalvoScatter=(()=>{
  const LIMIT=80,GROUND=.02,TAU=Math.PI*2;
  function stream(seed){
    let s=seed|0;
    return ()=>{
      let x=s=(s+0x6d2b79f5)|0;
      x=Math.imul(x^(x>>>15),x|1);
      x^=x+Math.imul(x^(x>>>7),x|61);
      return ((x^(x>>>14))>>>0)/4294967296;
    };
  }

  // The baked crease lines carry the same dirt and chipped oxide all the
  // way around a torn edge. Marks have soft, irregular falloff into asphalt.
  function coating(kind){
    const rand=stream(7501),n=128,data=new Uint8Array(n*n*4);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=4*(y*n+x),u=x/63.5-1,v=y/63.5-1;
      const noise=.12*Math.sin(18*u+3*Math.sin(6*v))+.14*Math.cos(11*v-7*u);
      const grit=rand(),r=Math.max(0,1-u*u-v*v);
      if(kind==="oxide"||kind==="cement"){
        const oxide=kind==="oxide";
        const seams=Math.abs(Math.sin(15.708*v));
        const worn=grit+noise>1||Math.abs(u)>.96&&grit>.59;
        const streak=oxide?Math.sin(46*v+.4*Math.cos(8*u)):Math.sin(28*u-15*v);
        const k=Math.min(255,184+noise*103+grit*47+streak*14+(oxide&&seams<.11?27:0));
        const patina=oxide&&worn;
        data[i]=patina?153:worn?116:k;
        data[i+1]=patina?107:worn?105:k;
        data[i+2]=patina?79:worn?97:k;
        data[i+3]=255;
      }else{
        data[i]=data[i+1]=data[i+2]=255;
        const dust=Math.max(0,.35+noise*1.6+.91*grit**4);
        data[i+3]=Math.min(255,255*r*(kind==="powder"?dust:Math.min(1,r*1.47)));
      }
    }
    const map=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
    map.generateMipmaps=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    return map;
  }

  // Normalize every model onto a unit footprint resting on y=0. After
  // scaling, rotate only about Y so no corner ever rises into cover.
  function shard(kind){
    const xyz=[],rgb=[],uv=[];
    const rand=stream(179);
    function tri(a,b,c,k){
      for(const v of [a,b,c]){
        xyz.push(...v);
        const shade=k*(.65+.35*v[1]);
        rgb.push(shade,shade,shade);
        uv.push(v[0]+.5,v[2]+.5);
      }
    }
    function quad(a,b,c,d,k){
      tri(a,b,c,k);tri(a,c,d,k);
    }
    if(kind==="sheet"){
      // Five pressed ribs interrupted by a diagonal fold. The two torn ends
      // buckle independently and one edge curls back to catch the light.
      const rows=[];
      for(let j=0;j<=20;j++){
        const z=j/20-.5,rib=[0,.02,.26,.23][j%4];
        const torn=j>8&&j<12?.17:0;
        rows.push([[-.5+rand()*.134+torn,rib+.14*rand(),z],
          [-.189+.18*z,rib+.42+(z+.5)*.24,z],
          [.084+.17*z,rib*.5+.04*rand(),z],
          [.328+.065*z,rib+.21+z*.33,z],
          [.5-rand()*.09,rib*.3+.27+.13*Math.cos(7*z),z]]);
      }
      rows[4][0][0]=-.5;rows[0][2][1]=0;
      for(let j=0;j<20;j++){
        const a=rows[j],b=rows[j+1];
        for(let k=0;k<4;k++)quad(a[k],b[k],b[k+1],a[k+1],[1.02,1.4,1.26,.81][j%4]);
        const hem=([x,y,z])=>[x+.022,y+.31,z];
        quad(a[0],b[0],hem(b[0]),hem(a[0]),1.86);
      }
    }else if(kind==="plinth"){
      // A section of broken precast sill. Chamfered top and bottom edges,
      // an irregular diagonal break and exposed aggregate on the open ends.
      let start,last;
      const profile=[[0,-.4],[.72,-.5],[.97,-.33],[1,.31],[.55,.49],[0,.41]];
      for(let j=0;j<5;j++){
        const section=profile.map(([y,z])=>{
          const x=j===0?-.5+.14*rand():j===4?.44-.12*z-.09*rand():j*.25-.5;
          return [x,y*(.96-.36*(x+.5)+.04*rand()),z*(1-rand()*.16)];
        });
        if(last)for(let k=0;k<5;k++){
          quad(last[k],last[k+1],section[k+1],section[k],[.8,1.43,1.06,1.19,.71][k]);
        }
        if(!j)start=section;
        last=section;
      }
      for(let j=0;j<6;j++){
        const next=(j+1)%6;
        tri([-.5,.39,.1],start[next],start[j],1.19-.53*rand());
        tri([.5,.31,.07],last[j],last[next],1.38-.76*rand());
      }
    }else if(kind==="trim"){
      // Flattened angle section with a bent return and discoloured lip.
      const cuts=[[-.5,.035,.12],[-.17,0,-.18],[.19,.11,-.071],[.46,.42,.19]];
      let last;
      for(const [x,y,z] of cuts){
        const edge=[[x,y,z-.31],[x,y,z+.31],[x-.009,y+.51,z+.27],[x+.013,y+.57,z+.22]];
        if(last)for(let j=0;j<3;j++)quad(last[j],edge[j],edge[j+1],last[j+1],[1.16,.67,1.68][j]);
        last=edge;
      }
    }else{
      const wood=kind==="sliver";
      const outline=wood?[[-.5,-.39],[.28,-.5],[.48,-.17],[.14,.033],[.3,.4],[-.28,.5]]:
        [[-.44,-.29],[.03,-.5],[.48,-.17],[.31,.33],[-.18,.46],[-.5,.24]];
      const rim=outline.map(([x,z])=>[x,0,z]);
      const cap=outline.map(([x,z])=>[x*.69,.38+rand()*.55,z*.62]);
      for(let j=0;j<rim.length;j++){
        const k=(j+1)%rim.length;
        quad(rim[j],cap[j],cap[k],rim[k],wood&&j===1?1.32:.81);
        tri([-.12,1,.07],cap[k],cap[j],1.19);
      }
    }
    const g=new THREE.BufferGeometry();
    for(const [name,data,size] of [["position",xyz,3],["color",rgb,3],["uv",uv,2]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
    g.computeVertexNormals();
    return g;
  }

  function create(scene){
    const oxide=coating("oxide"),cement=coating("cement");
    const steel=new THREE.MeshStandardMaterial({map:oxide,bumpMap:oxide,bumpScale:.0025,
      metalness:.18,roughness:.59,vertexColors:true,side:THREE.DoubleSide});
    const chalk=new THREE.MeshStandardMaterial({map:cement,bumpMap:cement,bumpScale:.004,
      vertexColors:true,roughness:.89,side:THREE.DoubleSide});
    const matte=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,side:THREE.DoubleSide});
    const plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    const batches=[],sites=[];
    function pool(name,g,material,perSite){
      const capacity=LIMIT*perSite;
      const mesh=new THREE.InstancedMesh(g,material,capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(3*capacity),3);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled=mesh.visible=false;
      mesh.name="Ground breakup / "+name;
      mesh.receiveShadow=true;mesh.count=0;
      batches.push(mesh);
      scene.add(mesh);
      return mesh;
    }
    const sheet=pool("sheet",shard("sheet"),steel,3);
    const trim=pool("trim",shard("trim"),steel,3);
    const plinth=pool("plinth",shard("plinth"),chalk,2);
    const wood=pool("sliver",shard("sliver"),matte,4);
    const stone=pool("aggregate",shard("stone"),matte,36);
    function mark(name,n,opacity){
      return pool(name,plane,new THREE.MeshBasicMaterial({
        map:coating(name),depthWrite:false,transparent:true,opacity,
        polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1
      }),n);
    }
    const solids=[sheet,trim,plinth,wood,stone];
    const stain=mark("powder",3,.43);
    const contact=mark("contact",solids.reduce((n,m)=>n+m.instanceMatrix.count/LIMIT,0),.8);
    const tint=new THREE.Color(),matrix=new THREE.Matrix4(),size=new THREE.Vector3();
    let disposed=false,landed=0;
    function place(mesh,x,z,yaw,w,h,d,color,gain=1){
      matrix.makeRotationY(yaw).scale(size.set(w,h,d)).setPosition(x,GROUND,z);
      tint.setHex(color).convertSRGBToLinear().multiplyScalar(gain);
      mesh.setMatrixAt(mesh.count,matrix);
      mesh.setColorAt(mesh.count++,tint);
    }
    function land(b,kind,seed){
      if(disposed||!b||!["concrete","metal","wood"].includes(kind)||
        ![b.x0,b.x1,b.y0,b.h,b.z0,b.z1,seed].every(Number.isFinite)||
        Math.abs(b.y0)>.1||b.x0>=b.x1||b.z0>=b.z1||b.y0>=b.h)return false;
      // Compact by whole site, never by material. This keeps contact
      // shadows attached even when the next surface has different pieces.
      const retired=sites.length===LIMIT?sites.shift():null;
      const counts=new Uint16Array(batches.length);
      for(const [i,m] of batches.entries()){
        if(retired&&retired[i]){
          for(const a of [m.instanceMatrix,m.instanceColor])
            a.array.copyWithin(0,a.itemSize*retired[i],a.itemSize*m.count);
          m.count-=retired[i];
        }
        counts[i]=m.count;
      }
      const rand=stream(seed),pick=colors=>colors[Math.floor(rand()*colors.length)];
      const w=b.x1-b.x0,d=b.z1-b.z0;
      const span=Math.min(2.35,Math.max(w,d)),size=Math.min(1.71,.22+span*.82);
      const yaw=(w<d?Math.PI/2:0)+(rand()-.5)*1.11;
      const cx=(b.x0+b.x1)/2+(rand()-.5)*Math.min(w,2)*.61;
      const cz=(b.z0+b.z1)/2+(rand()-.5)*Math.min(d,2)*.61;
      const angle=rand()*TAU;
      const dx=Math.cos(angle)*size,dz=Math.sin(angle)*size;
      const metal=kind==="metal",timber=kind==="wood";
      // A dense impact area trails off in the same direction as the grit.
      place(stain,cx,cz,yaw,size*1.88,1,size*1.15,metal?0xad825d:0xc3b59d);
      place(stain,cx+dx*.46,cz+dz*.46,-angle,size*1.44,1,size*.52,0xdfc39c);
      if(rand()<.58)place(stain,cx-dx*.32,cz-dz*.32,yaw+.57,size*1.21,1,size*.54,0x9e886e);
      function offcut(mesh,x,z,a,len,depth,height,col){
        place(mesh,x,z,a,len,height,depth,col,.69+rand()*.44);
        place(contact,x,z,a,len*1.64,1,depth*1.68+height*.92,0x17110e);
      }
      if(metal){
        const n=rand()<.5?3:2;
        for(let i=0;i<n;i++){
          const shift=[0,.34,-.32][i],len=size*(i?.43+rand()*.46:.87+rand()*.57);
          const paint=i===1?pick([0xafa99d,0x818a91,0xb25029]):pick([0xbb5d35,0xbf724b,0x984226,0xa25f3d]);
          offcut(sheet,cx+shift*dx,cz+shift*dz,yaw+i*(.62+rand()*1.25),
            len,len*(.29+rand()*.37),Math.min(.079,len*.13),paint);
        }
      }
      if(!timber&&(!metal||rand()<.38)){
        const n=metal?1:2;
        for(let j=0;j<n;j++){
          const offset=j?-.33:.16,len=size*(.42+rand()*.55);
          offcut(plinth,cx+dx*offset,cz+dz*offset,yaw+(rand()-.5)*1.64,len,
            Math.min(.37,len*(.21+.26*rand())),Math.min(.079,len*.19),pick([0xbeb6a6,0xd6c7b6,0xada393]));
        }
      }
      if(timber){
        for(let i=0;i<4;i++){
          const len=size*(.19+.47*rand());
          offcut(wood,cx+dx*i*.105,cz+dz*i*.105,yaw+(rand()-.5)*1.21,len,
            len*(.09+.19*rand()),Math.min(.049,len*.08),pick([0xc49662,0x846044,0x704730]));
        }
      }else{
        const n=metal?2+Math.floor(rand()*2):rand()<.62?1:0;
        for(let i=0;i<n;i++){
          const r=[.37,-.43,.16][i],len=size*(.43+rand()*.81);
          offcut(trim,cx+dx*r,cz+dz*r,yaw+(rand()-.5)*2.32,len,.059+rand()*.12,
            Math.min(.079,len*.107),pick([0xd5d3ca,0xaaa496,0x727c81,0xad603d]));
        }
      }
      const n=(timber?9:metal?17:25)+Math.floor(rand()*12);
      for(let j=0;j<n;j++){
        const t=rand()**1.56,a=angle+(rand()-.5)*(j%3?TAU:1.18);
        const radius=(.17+t*.94)*size;
        const x=cx+Math.cos(a)*radius,z=cz+Math.sin(a)*radius;
        const len=(.031+.248*rand()**2)*(1-.58*t)*Math.min(1,size*1.45);
        const col=pick([0xb5a790,0xd4c3b1,0x847766,0x706354,0xaca598,0xdfccb5]);
        const depth=len*(.45+.51*rand()),height=Math.min(.075,len*(.26+.49*rand()));
        offcut(stone,x,z,a,len,depth,height,col);
      }
      for(const [i,m] of batches.entries()){
        counts[i]=m.count-counts[i];
        m.visible=m.count>0;
        if(counts[i]||retired?.[i])m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=true;
      }
      sites.push(counts);
      landed++;
      return true;
    }
    function dispose(){
      if(disposed)return;
      disposed=true;
      sites.length=0;
      const resources=new Set();
      for(const m of batches){
        scene.remove(m);
        m.visible=false;m.count=0;m.dispose();
        resources.add(m.geometry);resources.add(m.material);
        if(m.material.map)resources.add(m.material.map);
      }
      for(const r of resources)r.dispose();
    }
    function stats(){
      return {active:sites.length,capacity:LIMIT,landed,
        pieces:solids.reduce((n,m)=>n+m.count,0),marks:contact.count+stain.count};
    }
    return {land,dispose,stats};
  }
  return {create};
})();
