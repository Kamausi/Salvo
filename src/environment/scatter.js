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
      if(kind==="clay"){
        // Fired clay, with lime adhering to the gutters and fine kiln
        // streaks running the length of the tile. No metallic flecks.
        const pores=grit>.965?.62:1;
        const lime=Math.abs(v)+noise+.21*grit>1.1;
        const streak=Math.sin(v*97+3*noise+u*.85);
        const k=Math.min(255,193+noise*92+grit*48+streak*9)*pores;
        data[i]=k;
        data[i+1]=lime?255:k*.94;
        data[i+2]=lime?247:k*.9;
        data[i+3]=255;
      }else if(kind==="oxide"||kind==="cement"){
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
    function tri(a,b,c,k,g=1,bv=1){
      for(const v of [a,b,c]){
        xyz.push(...v);
        const shade=k*(.65+.35*v[1]);
        rgb.push(shade,shade*g,shade*bv);
        uv.push(v[0]+.5,v[2]+.5);
      }
    }
    function quad(a,b,c,d,k,g,bv){
      tri(a,b,c,k,g,bv);tri(a,c,d,k,g,bv);
    }
    if(kind==="coppo"||kind==="channel"||kind==="lath"){
      // The roof sheds both convex and concave sections. Carry the clay
      // shell across to its underside for a visible pale broken edge.
      // Laths use the same sections but split along the grain at the ends.
      const wood=kind==="lath",up=kind==="coppo",n=wood?6:8;
      let last;
      for(let j=0;j<=n;j++){
        const t=j/n,z=t-.5;
        const cut=wood?(j%2?.32:.04)*rand():Math.abs(t-.38)*.18;
        const left=-.5+(j===0?0:cut+.086*rand());
        const right=.5-(j===n?0:cut+.11*rand()+(wood?0:Math.max(0,.22-Math.abs(t-.69))));
        const crest=Math.sqrt(Math.max(0,1-4*z*z));
        const arc=wood?0:up?crest:1-crest;
        const y=arc*.68,thick=wood?.32+.2*rand():.15+.035*rand();
        const ridge=wood?.27+rand()*.2:.102;
        const a=[left,y,z],b=[right,y+ridge,z*(wood?1:.79)];
        const c=[right,b[1]+thick,b[2]],d=[left,y+thick,z];
        if(last){
          const [la,lb,lc,ld]=last;
          const k=wood?.97+rand()*.54:up?1.17:1.04;
          quad(ld,d,c,lc,k);
          quad(la,lb,b,a,.72);
          quad(la,a,d,ld,1.43,1.32,1.5);
          quad(lb,lc,c,b,1.65,1.42,1.71);
        }else quad(a,d,c,b,1.14);
        if(j===n)quad(a,b,c,d,1.32);
        last=[a,b,c,d];
      }
    }else if(kind==="sheet"){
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
    }else if(kind==="plinth"||kind==="limestone"){
      // A section of broken precast sill. Chamfered top and bottom edges,
      // an irregular diagonal break and exposed aggregate on the open ends.
      let start,last;
      const lime=kind==="limestone";
      const profile=lime?[[0,-.39],[.46,-.33],[.61,-.5],[1,-.39],[.99,.28],[.53,.5],[0,.4]]:
        [[0,-.4],[.72,-.5],[.97,-.33],[1,.31],[.55,.49],[0,.41]];
      for(let j=0;j<5;j++){
        const section=profile.map(([y,z])=>{
          const x=j===0?-.5+(lime?.27:.14)*rand():j===4?.44-.12*z-.09*rand():j*.25-.5;
          return [x,y*(.96-.36*(x+.5)+.04*rand()),z*(1-rand()*.16)];
        });
        if(last)for(let k=0;k<profile.length-1;k++){
          quad(last[k],last[k+1],section[k+1],section[k],[.8,1.43,1.06,1.19,.71,.86][k]);
        }
        if(!j)start=section;
        last=section;
      }
      for(let j=0;j<profile.length;j++){
        const next=(j+1)%profile.length;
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

  function create(scene,map){
    const town=map===0;
    const finish=coating(town?"clay":"oxide"),cement=coating("cement");
    const skin=new THREE.MeshStandardMaterial({map:finish,bumpMap:finish,bumpScale:.0025,
      metalness:town?0:.18,roughness:town?.86:.59,vertexColors:true,side:THREE.DoubleSide});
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
    // Exchange the models in the existing five draws. The two districts
    // never retain one another's solid geometry or material maps.
    function solid(yardName,townName,mat,n){
      const name=town?townName:yardName;
      return pool(name,shard(name),mat,n);
    }
    const sheet=solid("sheet","coppo",skin,3);
    const trim=solid("trim","channel",skin,3);
    const plinth=solid("plinth","limestone",chalk,2);
    const wood=solid("sliver","lath",matte,4);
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
    function place(mesh,x,z,yaw,w,h,d,color,gain=1,y=GROUND){
      matrix.makeRotationY(yaw).scale(size.set(w,h,d)).setPosition(x,y,z);
      tint.setHex(color).convertSRGBToLinear().multiplyScalar(gain);
      mesh.setMatrixAt(mesh.count,matrix);
      mesh.setColorAt(mesh.count++,tint);
    }
    // Local breaks leave smaller deposits than a collapsed roof. Project
    // the long axis onto the actual bay so the densest part of the fan
    // stays at the sill, broken furniture or former cover footprint.
    function remnant(b,kind,rand,offcut){
      const glass=kind==="glass",wooden=kind==="wood";
      const w=b.x1-b.x0,d=b.z1-b.z0,xLong=w>=d,yaw=xLong?0:Math.PI/2;
      const along=Math.min(1,Math.max(w,d)*.5),across=Math.min(.79,Math.min(w,d)*.5);
      const cx=(b.x0+b.x1)*.5,cz=(b.z0+b.z1)*.5;
      const outward=glass&&b.face[0]==="-"?-1:1;
      const colors=glass?[0x628586,0xabc2bf,0x79969b,0xc3e6e5,0x8fa7a3]:
        wooden?[0xe4c28f,0x844b28,0xb98453,0x593621]:[0xdcbf95,0xa78368,0xd29b73,0xc7ae95];
      const reach=glass?.4:across;
      // Glass falls outside. Match the cobbles, flagstones and drainage
      // strip in vellaraStonework instead of using the higher interior tile.
      const paving=x=>!glass?GROUND:Math.abs(x)>6?.001:Math.abs(x)>5.21?.010:.005;
      for(const s of [-1,1]){
        const t=along*s*.37,l=glass?outward*(.38+.06*s):s*reach*.23;
        const x=cx+(xLong?t:l);
        place(stain,x,cz+(xLong?l:t),yaw,along*1.46,1,reach*1.57,
          glass?0x91a2a2:wooden?0xa57950:0x9e8166,glass?.42:1,paving(x));
      }
      if(wooden)for(let j=0;j<4;j++){
        const t=(rand()-.5)*along,l=(rand()-.5)*reach*1.52;
        const len=Math.min(.76,along*(.6+.58*rand()));
        offcut(wood,cx+(xLong?t:l),cz+(xLong?l:t),yaw+(rand()-.5)*1.18,
          len,len*(.1+.08*rand()),Math.min(.067,len*.095),colors[j]);
      }
      const n=(glass?24:wooden?16:29)+Math.floor(rand()*8);
      for(let i=0;i<n;i++){
        const t=(rand()-.5)*2*along;
        // The outside edge of a wall is 9 cm from the pane. Even the
        // nearest sharp sliver clears it. No fragments hang on a ledge.
        const l=glass?outward*(.23+.72*rand()**2):(rand()-.5)*2*reach;
        const len=glass?.028+.135*rand()**2:.042+.198*rand()**2;
        const depth=len*(wooden?.11+.17*rand():.29+.51*rand());
        const height=glass?.003+.006*rand():Math.min(.072,depth*(.3+.68*rand()));
        const x=cx+(xLong?t:l);
        offcut(stone,x,cz+(xLong?l:t),rand()*TAU,
          len,depth,height,colors[i%colors.length],paving(x));
      }
    }
    function land(b,kind,seed){
      const glass=town&&kind==="glass"&&b?.role==="glass"&&["+x","-x","+z","-z"].includes(b.face);
      if(disposed||!b||(!glass&&!["concrete","metal","wood"].includes(kind))||
        ![b.x0,b.x1,b.y0,b.h,b.z0,b.z1,seed].every(Number.isFinite)||
        (glass?b.y0<=0:Math.abs(b.y0)>.1)||b.x0>=b.x1||b.z0>=b.z1||b.y0>=b.h)return false;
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
      const rand=stream(seed);
      function offcut(mesh,x,z,a,len,depth,height,col,y){
        place(mesh,x,z,a,len,height,depth,col,.69+rand()*.44,y);
        place(contact,x,z,a,len*1.64,1,depth*1.68+height*.92,0x17110e,1,y);
      }
      if(town&&(glass||kind==="wood"||b.role==="wreckage"))remnant(b,kind,rand,offcut);
      else collapse(b,kind,rand,offcut);
      for(const [i,m] of batches.entries()){
        counts[i]=m.count-counts[i];
        m.visible=m.count>0;
        if(counts[i]||retired?.[i])m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=true;
      }
      sites.push(counts);
      landed++;
      return true;
    }
    function collapse(b,kind,rand,offcut){
      const pick=colors=>colors[Math.floor(rand()*colors.length)];
      const w=b.x1-b.x0,d=b.z1-b.z0;
      const span=Math.min(2.35,Math.max(w,d)),size=Math.min(1.71,.22+span*.82);
      const yaw=(w<d?Math.PI/2:0)+(rand()-.5)*1.11;
      const cx=(b.x0+b.x1)/2+(rand()-.5)*Math.min(w,2)*.61;
      const cz=(b.z0+b.z1)/2+(rand()-.5)*Math.min(d,2)*.61;
      const angle=rand()*TAU;
      const dx=Math.cos(angle)*size,dz=Math.sin(angle)*size;
      const metal=kind==="metal",timber=kind==="wood";
      // A dense impact area trails off in the same direction as the grit.
      place(stain,cx,cz,yaw,size*1.88,1,size*1.15,town?0xc2845f:metal?0xad825d:0xc3b59d);
      place(stain,cx+dx*.46,cz+dz*.46,-angle,size*1.44,1,size*.52,0xdfc39c);
      if(rand()<.58)place(stain,cx-dx*.32,cz-dz*.32,yaw+.57,size*1.21,1,size*.54,0x9e886e);
      if(town){
        // In the piazza mixed masonry brings the roof courses down with
        // it. Pitch the larger fragments along the fall line, clustering
        // the smaller channels alongside their broken convex neighbours.
        const clay=[0xb35832,0x993e26,0xca693b,0x9e4528,0xd7804c,0x843b27];
        const lead=(rand()-.5)*.85,across=.13+rand()*.18;
        const pairs=1+Math.floor(rand()*3);
        for(let i=0;i<pairs;i++){
          const t=lead+(i-1)*.18,side=(rand()-.5)*.5;
          const x=cx+dx*t-dz*side,z=cz+dz*t+dx*side;
          const len=Math.min(size*.8,.23+rand()*.24);
          const depth=Math.min(.215,len*(.43+rand()*.29));
          offcut(sheet,x,z,yaw+(rand()-.5)*1.61,len,depth,
            Math.min(.079,depth*.48),pick(clay));
          offcut(trim,x+dz*across,z-dx*across,yaw+(rand()-.5)*3.2,
            len*(.4+.43*rand()),depth*.77,Math.min(.057,depth*.3),pick(clay));
        }
        const blocks=rand()<.63?1:2;
        for(let i=0;i<blocks;i++){
          const t=i?-.28:.07,len=Math.min(.81,size*(.19+.42*rand()));
          offcut(plinth,cx+dx*t,cz+dz*t,yaw+(rand()-.5)*2.3,len,
            Math.min(.271,len*.61),Math.min(.079,len*.21),pick([0xe4cfaa,0xd7bb92,0xbda37b]));
        }
        const laths=1+Math.floor(2*rand());
        for(let i=0;i<laths;i++){
          const t=.27*rand()-.19,side=.41*(rand()-.5),len=size*(.25+rand()*.52);
          const depth=Math.min(.116,len*(.068+rand()*.09));
          offcut(wood,cx+dx*t-dz*side,cz+dz*t+dx*side,yaw+(rand()-.5)*2,
            len,depth,Math.min(.069,depth*.54),pick([0x73442a,0x8d5734,0x544033,0xb38353]));
        }
      }else{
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
      }
      const n=(timber?9:metal?17:25)+Math.floor(rand()*12);
      for(let j=0;j<n;j++){
        const t=rand()**1.56,a=angle+(rand()-.5)*(j%3?TAU:1.18);
        const radius=(.17+t*.94)*size;
        const x=cx+Math.cos(a)*radius,z=cz+Math.sin(a)*radius;
        const len=(.031+.248*rand()**2)*(1-.58*t)*Math.min(1,size*1.45);
        const col=town?pick([0xe0c49a,0x9d4926,0xceaf88,0xa48866,0xc66b42,0xf0dcbc,0x85634f]):
          pick([0xb5a790,0xd4c3b1,0x847766,0x706354,0xaca598,0xdfccb5]);
        const depth=len*(.45+.51*rand()),height=Math.min(.075,len*(.26+.49*rand()));
        offcut(stone,x,z,a,len,depth,height,col);
      }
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
