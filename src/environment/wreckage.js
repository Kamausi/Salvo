// Settled cover is owned by native collision. All piles share one solid draw
// and one instanced contact pass. Both change only on native ID changes.
const SalvoWreckage=(()=>{
  const LIMIT=32,TRIANGLES=1024,STRIDE=11;
  const V=THREE.Vector3;
  function random(seed){
    let s=seed|0;
    return ()=>{
      let x=s=(s+0x6d2b79f5)|0;
      x=Math.imul(x^(x>>>15),x|1);
      x^=x+Math.imul(x^(x>>>7),x|61);
      return ((x^(x>>>14))>>>0)/4294967296;
    };
  }

  // Fractured concrete, end-checked timber, galvanized steel and rusted
  // reinforcement. Pack height, roughness and metalness into one sampler.
  function surface(){
    const rand=random(64582),paint=new Uint8Array(256*256*4),finish=new Uint8Array(paint.length);
    const byte=v=>Math.min(255,Math.max(0,Math.round(v)));
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=4*(y*256+x),tile=(x>>7)+2*(y>>7);
      const n=rand()-.5,m=.5*Math.sin(.157*x+Math.cos(y*.31))+.5*Math.sin(y*.121-x*.059);
      let v,relief,rough,metal=0;
      if(tile===0){
        const pit=rand()<.075?58:0;
        v=202+29*m+74*n-pit;
        relief=131+26*m+88*n-pit;rough=225+22*n;
      }else if(tile===1){
        const vein=y+.81*Math.sin(.049*x+y*.199)+m*.23;
        const line=Math.cos(vein*1.86)+Math.sin(vein*.47);
        v=194+line*23+33*n;relief=120+line*33+31*n;rough=201+line*13;
      }else{
        const oxide=m+n*.68>(tile===3?-.33:.64);
        v=oxide?137+76*n:218+42*n;
        relief=133+24*n+(oxide?26:0);rough=oxide?194:96+41*m;metal=oxide?42:171;
        if(oxide){
          paint[i]=byte(v*1.13);paint[i+1]=byte(v*.57);paint[i+2]=byte(v*.31);
        }
      }
      if(!paint[i])paint[i]=paint[i+1]=paint[i+2]=byte(v);
      finish[i]=byte(relief);finish[i+1]=byte(rough);finish[i+2]=metal;
      paint[i+3]=finish[i+3]=255;
    }
    function texture(data){
      const map=new THREE.DataTexture(data,256,256,THREE.RGBAFormat);
      map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
      map.generateMipmaps=map.needsUpdate=true;
      return map;
    }
    const map=texture(paint),properties=texture(finish);
    return new THREE.MeshStandardMaterial({map,vertexColors:true,metalness:1,roughness:1,side:THREE.DoubleSide,
      bumpMap:properties,bumpScale:.006,roughnessMap:properties,metalnessMap:properties});
  }

  // One feathered footprint per pile. The ground can be either asphalt
  // at support height or an interior finish 16 mm above it.
  function contacts(){
    const data=new Uint8Array(64*64*4);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const u=(x-31.5)/31.5,v=(y-31.5)/31.5;
      const r=Math.max(0,1-u*u-v*v);
      const i=(y*64+x)*4;
      data[i]=data[i+1]=data[i+2]=255;
      data[i+3]=Math.round(255*r*r*(3-2*r));
    }
    const map=new THREE.DataTexture(data,64,64,THREE.RGBAFormat);
    map.minFilter=map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
    const material=new THREE.MeshBasicMaterial({map,color:0x0d0906,transparent:true,opacity:.76,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,LIMIT);
    mesh.name="Wreckage contact";
    mesh.count=0;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }

  // Author in a unit pile with the long axis pointing along X. Fit the
  // completed silhouette, including bent bars and toe chips, to the real box.
  function pile(data,start,b,kind,seed){
    const rand=random(seed),shades=new Map(),low=new V(Infinity,Infinity,Infinity);
    const high=new V(-Infinity,-Infinity,-Infinity),ab=new V(),ac=new V(),normal=new V();
    let ptr=start;
    function tri(a,b,c,hex,tile,gain=1){
      if(ptr>=start+TRIANGLES*3*STRIDE)throw Error("Wreckage triangle budget exceeded");
      if(!shades.has(hex))shades.set(hex,new THREE.Color(hex).convertSRGBToLinear());
      const color=shades.get(hex);
      normal.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a)).normalize();
      const nx=Math.abs(normal.x),ny=Math.abs(normal.y),nz=Math.abs(normal.z);
      const end=nx>ny&&nx>nz,top=!end&&ny>nz;
      for(const v of [a,b,c]){
        low.min(v);high.max(v);
        const shade=gain*(.78+.21*normal.y)*(1-.81*Math.exp(-7*Math.max(0,v.y)));
        data[ptr++]=v.x;data[ptr++]=v.y;data[ptr++]=v.z;
        ptr+=3; // normals follow the final nonuniform scale
        data[ptr++]=color.r*shade;data[ptr++]=color.g*shade;data[ptr++]=color.b*shade;
        data[ptr++]=(tile&1)*.5+.25+.29*Math.max(-.8,Math.min(.8,end?v.z:v.x));
        data[ptr++]=(tile>>1)*.5+.25+.29*Math.max(-.8,Math.min(.8,top?v.z:v.y-.5));
      }
    }
    function quad(a,b,c,d,hex,tile,gain){
      tri(a,b,c,hex,tile,gain);tri(a,c,d,hex,tile,gain);
    }
    // Barycentric placement pins exposed stones and dark branching seams
    // directly to each broken face instead of floating near its bounding box.
    function fracture(a,b,c){
      const u=new V().subVectors(b,a),v=new V().subVectors(c,a);
      const out=new V().crossVectors(u,v).normalize();
      const at=(x,y,z)=>a.clone().addScaledVector(u,x).addScaledVector(v,y).addScaledVector(out,z);
      if(rand()<.53){
        let x=.11+rand()*.28;
        for(let i=0;i<3;i++){
          const y=.024+i*.232,k=Math.max(.027,Math.min(.74-y,x+(rand()-.5)*.23));
          quad(at(x,y,.002),at(x+.023,y,.002),at(k+.019,y+.232,.002),at(k,y+.232,.002),
            0x473932,0,.71);
          x=k;
        }
      }
      for(let i=0;i<2;i++){
        const x=.09+rand()*.47,y=.09+rand()*(.77-x),r=.019+rand()*.034;
        const p=at(x-r,y-r,.001),q=at(x+r,y-r*.7,.001),s=at(x,y+r,.001),t=at(x,y,.006);
        const color=rand()<.54?0x887866:0xe5d8be;
        tri(p,q,t,color,0);tri(q,s,t,color,0);tri(s,p,t,color,0);
      }
    }
    function rock(x,y,z,w,h,d,sides){
      const base=[],rim=[],cap=[],phase=rand()*Math.PI;
      const center=new V(x,y+h,z),foot=new V(x,y,z);
      const shade=.82+rand()*.27;
      for(let i=0;i<sides;i++){
        const angle=phase+(i+rand()*.31)*Math.PI*2/sides;
        const dx=w*.5*Math.cos(angle),dz=d*.5*Math.sin(angle);
        const r=.75+rand()*.25,t=.54+rand()*.32;
        base.push(new V(x+dx*r,y,z+dz*r));
        rim.push(new V(x+dx,y+h*(.36+rand()*.36),z+dz));
        cap.push(new V(x+dx*t,y+h*(.72+.26*rand()),z+dz*t));
      }
      for(let i=0;i<sides;i++){
        const j=(i+1)%sides;
        tri(foot,base[i],base[j],0x544c45,0);
        quad(base[i],rim[i],rim[j],base[j],0x716861,0,shade);
        quad(rim[i],cap[i],cap[j],rim[j],0x8c8076,0,shade);
        tri(center,cap[j],cap[i],0x999186,0,shade);
      }
    }
    function steel(a,b,r){
      const axis=new V().subVectors(b,a).normalize();
      const u=new V(0,0,1).cross(axis).normalize(),v=new V().crossVectors(axis,u);
      const low=[],high=[];
      for(let i=0;i<6;i++){
        const angle=i*Math.PI/3;
        const p=u.clone().multiplyScalar(r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle));
        low.push(p.clone().add(a));high.push(p.add(b));
      }
      for(let i=0;i<6;i++){
        const j=(i+1)%6;
        quad(low[i],low[j],high[j],high[i],0x996447,3);
        tri(b,high[i],high[j],0xcc9768,3);
      }
    }
    const lean=rand()<.5?-1:1;
    // Split cast slabs. Anchor the bars in the actual slope of a torn end.
    function slab(side,upper){
      const low=[],rim=[],cap=[];
      const outline=[[-.53,-.29],[-.36,-.49],[.34,-.48],[.5,-.17],[.44,.42],[.09,.51],[-.45,.4]];
      const tilt=side*(upper?.42+rand()*.51:.18+rand()*.38);
      const rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(
        (rand()-.5)*.64,(rand()-.5)*1.24,tilt,"YXZ"));
      const center=new V((rand()-.5)*.157,upper?.54:.29,(upper?1:-1)*(.06+rand()*.063));
      const point=(x,y,z)=>new V(x,y,z).applyQuaternion(rotation).add(center);
      const thick=upper?.18+rand()*.096:.33+rand()*.084;
      const depth=upper?.43+rand()*.17:.64;
      for(const [x,z] of outline){
        const dx=x*(.85+rand()*.17),dz=z*depth;
        low.push(point(dx,-thick*.54,dz));
        rim.push(point(dx+.058*(rand()-.5),thick*(.18+rand()*.25),dz));
        cap.push(point(dx*(.77+.19*rand()),thick*.5,dz*(.77+.2*rand())));
      }
      // Preserve the toe stones' common support plane, even on steep cuts.
      for(let i=0;i<low.length;i++){
        low[i].y=Math.max(.008,low[i].y);
        rim[i].y=Math.max(.034,rim[i].y);
        cap[i].y=Math.max(.05,cap[i].y);
      }
      const top=point(0,thick*.5,0),foot=point(0,-thick*.5,0);
      const color=[0x928779,0x79766d,0x86867f,0x746961][rand()*4|0];
      for(let i=0;i<7;i++){
        const j=(i+1)%7;
        tri(foot,low[i],low[j],0x6f6153,0);
        quad(low[i],rim[i],rim[j],low[j],color,0,.66+rand()*.4);
        quad(rim[i],cap[i],cap[j],rim[j],0xb1a797,0,.74+rand()*.25);
        tri(top,cap[j],cap[i],color,0);
        fracture(low[i],rim[i],rim[j]);
        fracture(top,cap[j],cap[i]);
      }
      if(!upper)return;
      const bars=rand()<.41?2:1;
      for(let i=0;i<bars;i++){
        const z=(i-.4)*.197;
        const a=point(side*.26,0,z),b=point(side*.494,.018,z);
        const c=b.clone().add(new V(side*.076,.043+rand()*.125,rand()*.115));
        steel(a,b,.013);steel(b,c,.013);
        steel(c,c.clone().add(new V(-side*.063,.031,rand()*.17)),.013);
      }
    }

    // Longitudinal folds carry the ribs of the original painted siding.
    // Vary the torn return and the crushed crest independently on each sheet.
    const profile=rand()*4|0;
    function cladding(layer){
      const offset=(layer-1)*.153,angle=(rand()-.5)*1.84;
      const color=(layer===2||rand()<.58)?
        [0xe67334,0xf9a253,0xc16a47,0xe8854b][rand()*4|0]:
        [0xa4b4b5,0xc7c1a6,0xb47150,0x848996][rand()*4|0];
      const k=layer===2?lean:-lean;
      const crest=.36+layer*.161+.14*rand();
      // Torn diagonal, hooked lip, flattened accordion and a low return.
      // Avoid the same symmetrical ridge on every cladding pile.
      const section=[
        [.07,.19,.35,.42,.74,1],
        [.20,.7,.86,1,.31,.08],
        [.57,.31,.9,.69,.42,.52],
        [.17,.37,.48,.95,.83,.68]
      ][(profile+layer)%4];
      const contour=section.map((h,i)=>[(i-2.5)*.202,(.84+rand()*.21)*h*crest]);
      const width=.53+.17*rand(),rows=[],cross=(rand()-.5)*.55;
      for(let j=0;j<=12;j++){
        const z=(j/12-.5)*width,ridge=j%3===1?.024:0;
        rows.push(contour.map(([x,y],i)=>{
          const tear=i===0||i===5?(rand()-.5)*.163:0;
          const u=k*(x+tear+z*.14);
          return new V(u*Math.cos(angle)-z*Math.sin(angle),
            Math.max(.003,y+ridge+z*cross+rand()*.012+.24*z*x),offset+z*Math.cos(angle)+u*Math.sin(angle));
        }));
      }
      for(let j=0;j<12;j++){
        const a=rows[j],c=rows[j+1];
        for(let i=0;i<5;i++){
          const tone=j%3===0?.91:j%3===1?1.47:1.13;
          quad(a[i],c[i],c[i+1],a[i+1],color,2,tone);
        }
        for(const i of [0,5]){
          const hem=p=>new V(p.x+.011,p.y+.018+rand()*.041,p.z-.011);
          quad(a[i],c[i],hem(c[i]),hem(a[i]),0xac9e86,3);
        }
      }
      for(const j of [0,12]){
        const a=rows[j],lip=a.map(p=>new V(p.x,Math.max(.003,p.y-.024),p.z+.017));
        for(let i=0;i<5;i++)quad(a[i],a[i+1],lip[i+1],lip[i],0x64635d,3);
      }
    }
    // A dented run of pressed roof flashing bridges the two broken
    // concrete faces. The middle is folded back into the mass below.
    function flashing(){
      let previous;
      const reverse=rand()<.5?-1:1;
      const color=[0xc1aa8d,0x937663,0xc57642,0xb5b2a0][rand()*4|0];
      for(let i=0;i<=12;i++){
        const z=(i-6)*.039*reverse;
        const ridge=i%3===1?.026:0;
        const y=.6+ridge+.16*z;
        const points=[
          new V(lean*(-.64+rand()*.08),.02+ridge+rand()*.035,z+.15),
          new V(-lean*.22,y*.58,z+.08),
          new V(lean*(.17+.21*z),y+.06,z),
          new V(lean*(.4+.05*rand()),y+.04+z*.26,z-.12),
          new V(lean*(.43+.067*rand()),y-.055,z-.13)
        ];
        if(previous)for(let j=0;j<4;j++)
          quad(previous[j],points[j],points[j+1],previous[j+1],color,2,(i%3===1?1.35:.87));
        previous=points;
      }
    }
    if(kind!=="wood"){
      // Budget before the common 192 toe triangles. 162 ground faces +
      // 420 slab, 108 bar and 96 trim faces, or 564 folded metal faces.
      rock(0,0,0,.89,.41,.85,7);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+rand()*.794;
        rock(.337*Math.cos(a),0,.31*Math.sin(a),.3+rand()*.18,.12+rand()*.161,.39,5);
      }
      if(kind==="concrete"){
        slab(-lean,false);slab(lean,true);flashing();
      }else{
        for(let i=0;i<3;i++)cladding(i);
      }
    }else{
      const tile=1;
      // Frayed timber courses have independent rake, pitch,
      // scour marks and freshly exposed end grain. Courses overlap at center.
      function section(x,y,z,length,height,depth,rake,pitch,color){
        const z0=z-rake/2,z1=z+rake/2;
        const ends=[[],[]];
        for(const side of [0,1]){
          const sign=side?1:-1;
          for(const [h,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
            ends[side].push(new V(x+sign*(length/2-rand()*.084),
              y+height*h/2+pitch*sign*.5,(side?z1:z0)+d*depth/2));
          }
        }
        const [left,right]=ends;
        for(let j=0;j<4;j++){
          const k=(j+1)%4;
          quad(left[j],left[k],right[k],right[j],color,tile,j===3?.53:1);
        }
        quad(...right,0xe0b784,tile);quad(...left.reverse(),0xe0b784,tile);
      }
      for(let row=0;row<4;row++)for(let j=-1;j<=1;j++){
        if(row===3&&j===1)continue;
        const h=.245-row*.006;
        const y=row===0?h*.5:.11+row*.206+(rand()-.5)*.078;
        const z=row===3?j*.114:j*(.302-row*.029),x=(rand()-.5)*.172;
        const length=1.02-row*.046-rand()*.154;
        const pitch=row?(rand()-.5)*.238:0,rake=(rand()-.5)*(row===3?1.12:.284);
        const color=[0x9c724f,0xb8875e,0x795539,0xd2a371][rand()*4|0];
        section(x,y,z,length,h,.26,rake,pitch,color);
        section(x,y+h*.51,z+.037,length*.83,.018,.062,rake*.83,pitch*.83,0xe5be88);
      }
    }
    // Smaller loose aggregate rests on the same support plane all around.
    for(let i=0;i<8;i++){
      const a=(i+rand()*.93)*Math.PI/4;
      rock(.44*Math.cos(a),0,.44*Math.sin(a),.094+rand()*.097,.036+rand()*.091,.157,4);
    }
    const w=b.x1-b.x0,h=b.h-b.y0,d=b.z1-b.z0;
    const size=high.sub(low),p=new V(),q=new V(),r=new V();
    for(let i=start;i<ptr;i+=STRIDE){
      const x=(data[i]-low.x)/size.x,z=(data[i+2]-low.z)/size.z;
      data[i]=b.x0+w*(w>=d?x:1-z);
      data[i+1]=b.y0+h*(data[i+1]-low.y)/size.y;
      data[i+2]=b.z0+d*(w>=d?z:x);
    }
    for(let i=start;i<ptr;i+=3*STRIDE){
      p.fromArray(data,i);q.fromArray(data,i+STRIDE);r.fromArray(data,i+2*STRIDE);
      normal.crossVectors(q.sub(p),r.sub(p)).normalize();
      for(let j=0;j<3;j++)normal.toArray(data,i+j*STRIDE+3);
    }
    return ptr;
  }

  function create(scene){
    const geometry=new THREE.BufferGeometry(),material=surface(),piles=new Map();
    const data=new Float32Array(LIMIT*TRIANGLES*3*STRIDE);
    const buffer=new THREE.InterleavedBuffer(data,STRIDE).setUsage(THREE.DynamicDrawUsage);
    for(const [name,n,start] of [["position",3,0],["normal",3,3],["color",3,6],["uv",2,9]])
      geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(buffer,n,start));
    const mesh=new THREE.Mesh(geometry,material);
    const shadows=contacts();
    mesh.add(shadows);
    mesh.name="Settled cover";
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=mesh.visible=false;
    geometry.setDrawRange(0,0);
    scene.add(mesh);
    let used=0,disposed=false;
    function publish(){
      shadows.count=0;
      for(const slot of piles.values())shadows.setMatrixAt(shadows.count++,slot.shadow);
      shadows.instanceMatrix.needsUpdate=true;
      geometry.setDrawRange(0,used/STRIDE);
      mesh.visible=used>0;
      if(used){
        buffer.updateRange.count=used;
        buffer.needsUpdate=true;
      }
    }
    function add(id,b,kind,seed){
      if(disposed||piles.size>=LIMIT||piles.has(id)||!b||
         !["concrete","wood","metal"].includes(kind)||
         ![id,b.x0,b.x1,b.y0,b.h,b.z0,b.z1,seed].every(Number.isFinite)||
         b.x1<=b.x0||b.h<=b.y0||b.z1<=b.z0)return false;
      const end=pile(data,used,b,kind,seed);
      const shadow=new THREE.Matrix4().makeScale((b.x1-b.x0)*1.56,1,(b.z1-b.z0)*1.56);
      shadow.setPosition((b.x0+b.x1)/2,b.y0+.02,(b.z0+b.z1)/2);
      piles.set(id,{start:used,length:end-used,shadow});
      used=end;publish();return true;
    }
    function remove(id){
      const slot=piles.get(id);
      if(!slot)return false;
      piles.delete(id);
      data.copyWithin(slot.start,slot.start+slot.length,used);
      used-=slot.length;
      for(const other of piles.values())if(other.start>slot.start)other.start-=slot.length;
      publish();return true;
    }
    function dispose(){
      if(disposed)return;
      disposed=true;piles.clear();used=0;publish();scene.remove(mesh);
      shadows.dispose();shadows.geometry.dispose();shadows.material.map.dispose();shadows.material.dispose();
      geometry.dispose();material.map.dispose();material.bumpMap.dispose();material.dispose();
    }
    function stats(){
      return {active:piles.size,capacity:LIMIT,triangles:used/(3*STRIDE)};
    }
    return {add,remove,dispose,stats};
  }
  return {create};
})();
