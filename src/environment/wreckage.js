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

  // Crushed stone in cement, or shell inclusions and small dissolution
  // cavities in limestone. Deposit angular grains on top of the matrix so
  // their edges affect relief, roughness and colour at the same locations.
  function aggregate(town,paint,finish,byte){
    const rand=random(town?78119:34074);
    for(let i=0;i<1520;i++){
      const x=3+122*rand(),y=3+122*rand(),a=rand()*Math.PI;
      const c=Math.cos(a),s=Math.sin(a),pit=rand()<(town?.48:.25);
      const w=.62+(pit?1.04:2.16)*rand()**2,d=w*(.45+.49*rand());
      const tone=pit?-94:rand()<.41?-77:58;
      for(let j=Math.floor(y-w);j<=y+w;j++)for(let k=Math.floor(x-w);k<=x+w;k++){
        const u=((k-x)*c+(j-y)*s)/w,v=((j-y)*c-(k-x)*s)/d;
        const edge=Math.max(Math.abs(v),Math.abs(u)+.45*Math.abs(v+.36*u));
        const mask=Math.min(1,(1.16-edge)*2.3);
        if(mask<=0)continue;
        const t=4*(256*j+k);
        for(let channel=0;channel<3;channel++)paint[t+channel]=byte(paint[t+channel]+tone*mask);
        finish[t]=byte(finish[t]+(pit?-83:35-18*v)*mask);
        finish[t+1]=byte(finish[t+1]+(pit?27:town?-17:-46)*mask);
      }
    }
  }

  // Reuse the yard's sheet/oxide quadrants for kiln-fired clay and lime
  // plaster in Old Town. Height, roughness and metalness share one sampler.
  function surface(town){
    const rand=random(64582),paint=new Uint8Array(256*256*4),finish=new Uint8Array(paint.length);
    const byte=v=>Math.min(255,Math.max(0,Math.round(v)));
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=4*(y*256+x),tile=(x>>7)+2*(y>>7);
      const n=rand()-.5,m=.5*Math.sin(.157*x+Math.cos(y*.31))+.5*Math.sin(y*.121-x*.059);
      let v,relief,rough,metal=0;
      if(tile===0){
        const bed=town?Math.cos(.35*y+1.67*m+.028*x):m;
        v=198+17*m+9*bed+68*n;
        relief=131+19*m+13*bed+74*n;rough=216+31*n-13*m;
      }else if(tile===1){
        const vein=y+.81*Math.sin(.049*x+y*.199)+m*.23;
        const line=Math.cos(vein*1.86)+Math.sin(vein*.47);
        v=194+line*23+33*n;relief=120+line*33+31*n;rough=201+line*13;
      }else if(town){
        const clay=tile===2;
        const grit=rand()<.042?1:0;
        const streak=Math.sin(x*.36+.3*Math.sin(y*.21)+m);
        v=clay?209+27*m+46*n+8*streak+grit*39:229+16*m+35*n-42*grit;
        relief=clay?118+21*n+9*streak+grit*28:124+64*n+15*m-grit*54;
        rough=clay?173+25*m+32*n+grit*28:231+31*n;
      }else if(tile===3&&y<176){
        // A narrow strip along the steel. Alternating sloped ribs meet
        // a longitudinal seam. Rust builds up between the raised edges.
        const arc=(y-132)/39;
        const seam=Math.cos(arc*4*Math.PI);
        const rib=Math.max(0,Math.cos(1.09*x+2.2*seam))**2;
        const ridge=Math.max(rib,Math.max(0,seam)**14);
        const rust=m+.66*n-.92*ridge>.16;
        v=143+45*n+72*ridge;
        paint[i]=byte(v*(rust?1.14:1));
        paint[i+1]=byte(v*(rust?.63:.98));
        paint[i+2]=byte(v*(rust?.36:.95));
        relief=86+123*ridge+23*n;rough=rust?208:152-64*ridge;metal=rust?48:207;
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
    aggregate(town,paint,finish,byte);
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

  // A fallen section of the pan-tiled eaves. The chipped limestone core,
  // broken render and split laths all share the pitch of the surviving pans.
  function oldTown(rand,lean,tri,quad,fracture){
    const pitch=new THREE.Quaternion().setFromEuler(new THREE.Euler(
      (rand()-.5)*.38,(rand()-.5)*1.55,lean*(.23+rand()*.34),"YXZ"));
    const center=new V((rand()-.5)*.127,.394+.075*rand(),(rand()-.5)*.138);
    const point=(x,y,z)=>new V(x,y,z).applyQuaternion(pitch).add(center);
    const base=[],rim=[],edge=[],cap=[];
    // Split both long edges through the section. The deepest bites expose
    // recessed masonry below the laths and interrupt the white plaster lip.
    const gapX=(rand()-.5)*.32;
    const outline=[[-.45,-.21],[-.26,-.31],[gapX-.061,-.31],[gapX,-.135],
      [gapX+.069,-.29],[.41,-.23],[.47,.06],[.33,.24],
      [-gapX+.083,.27],[-gapX,.158],[-gapX-.062,.31],[-.33,.26],[-.47,.08]];
    for(const [x,z] of outline){
      const k=.62+.38*rand(),lip=.012+rand()**2*.075;
      const foot=point(x*k,-.169-.097*rand(),z*k);
      foot.y=Math.max(.012,foot.y);
      base.push(foot);
      rim.push(point(x,-.159+.048*rand(),z));
      const flake=.76+.24*rand();
      edge.push(point(flake*x,-lip,flake*z));
      const chip=flake*(.76+.24*rand());
      cap.push(point(chip*x,0,chip*z));
    }
    const plaster=[0xf1dec2,0xe3c897,0xe6d4b9,0xead6a7][rand()*4|0];
    const foot=point(0,-.245,0);
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length;
      tri(foot,base[i],base[j],0x806349,0);
      const torn=i===2||i===3||i===8||i===9;
      quad(base[i],rim[i],rim[j],base[j],0xb99b73,0,.62+.39*rand());
      quad(rim[i],edge[i],edge[j],rim[j],0xd4b687,0,torn?.49:.76+.33*rand());
      quad(edge[i],cap[i],cap[j],edge[j],torn?0xab9378:0xf0e0c6,torn?0:3);
      tri(center,cap[j],cap[i],plaster,3);
      if(i%2===0||torn)fracture(rim[i],edge[i],edge[j]);
    }

    // A V-shaped split in each lath shows bare end grain beneath the stain.
    for(const z of [-.14,0,.14]){
      const length=.392+.104*rand(),tone=rand()<.5?0x845336:0xa46d49;
      const [left,right]=[-1,1].map(side=>[-.032,0,.032].map(offset=>{
        const x=side*(length-(offset ? .077*rand() : .097));
        return [point(x,-.014,z+offset),point(x,.037,z+offset)];
      }));
      for(let i=0;i<2;i++){
        const a=left[i],b=left[i+1],c=right[i],d=right[i+1];
        quad(a[1],b[1],d[1],c[1],tone,1);
        quad(a[0],c[0],d[0],b[0],tone,1);
        quad(a[0],b[0],b[1],a[1],0xe7c288,1);
        quad(c[0],c[1],d[1],d[0],0xdba877,1);
      }
      quad(...left[0],right[0][1],right[0][0],tone,1);
      quad(...right[2],left[2][1],left[2][0],tone,1);
    }
    // The two splintered rafters are caught beneath the fallen section,
    // with their outer ends embedded in aggregate at the foot of the pile.
    for(const side of [-1,1]){
      const x=(rand()-.5)*.58;
      const end=(z,y)=>[[-1,0],[-1,1],[1,1],[1,0]].map(([dx,dy])=>{
        const p=point(x+dx*.041,y+dy*.049,z+side*rand()*.052);
        if(!y)p.y=dy*.049;
        return p;
      });
      const a=end(-.084*side,-.154),b=end(.48*side,0);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        quad(a[i],a[j],b[j],b[i],0x95633f,1);
      }
      quad(...a,0x795331,1);quad(...b,0xd9a877,1);
    }
    const fired=[0xbe6740,0xd18a5b,0xa95132,0xc0774b,0xad6441,0xe39562];
    // Open half-cylinder, with a jagged cut and a dark inner face. Preserve
    // shell thickness right up to the broken lip, even on the short shards.
    function pan(at,front,back){
      const tone=fired[rand()*fired.length|0];
      let prev;
      for(let i=0;i<=5;i++){
        const a=i*Math.PI/5,x=Math.cos(a),y=.8*Math.sin(a);
        const lo=front+rand()*.057,hi=back-rand()*.03;
        const cur=[at(.057*x,.057*y,lo),at(.057*x,.057*y,hi),
          at(.045*x,.045*y,hi),at(.045*x,.045*y,lo)];
        if(prev)for(let j=0;j<4;j++){
          const k=(j+1)%4;
          quad(prev[j],cur[j],cur[k],prev[k],j%2?0xf3b17c:tone,2,j===2?.52:1);
        }
        if(i===0||i===5)quad(...cur,0xcb8356,2);
        prev=cur;
      }
    }
    const gap=rand()*3|0;
    for(let i=0;i<6;i++){
      if(i===gap||i===gap+3)continue;
      const x=(i-2.5)*.127;
      const tilt=(rand()-.5)*.34,skew=(rand()-.5)*.37;
      const at=(u,v,w)=>point(x+u+w*skew,.037+v+Math.abs(w*tilt)+w*tilt,w);
      pan(at,rand()<.5?-.213:-.055,.11+.126*rand());
    }
    // Short fragments shed from the leading edge rest on the ground.
    for(let i=0;i<3;i++){
      const phi=(i+rand()*.42)*Math.PI*2/3;
      const x=.45*Math.sin(phi),z=.45*Math.cos(phi);
      const angle=rand()*2.8,c=Math.cos(angle),s=Math.sin(angle);
      pan((u,v,w)=>new V(x+c*u-s*w,v,z+s*u+c*w),-.13,.118);
    }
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
  function pile(data,start,b,kind,seed,town){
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
      // Give small broken faces enough texels to resolve the aggregate.
      // Project each facet as a unit without clamping individual UVs.
      let scale=.29,u=.25,t=.25;
      if(!tile){
        const x=end?"z":"x",y=top?"z":"y";
        const left=Math.min(a[x],b[x],c[x]),right=Math.max(a[x],b[x],c[x]);
        const bottom=Math.min(a[y],b[y],c[y]),upper=Math.max(a[y],b[y],c[y]);
        scale=.42/Math.max(.54,right-left,upper-bottom);
        u=Math.max(.032-left*scale,Math.min(.468-right*scale,u));
        t=Math.max(.032-bottom*scale,Math.min(.468-upper*scale,t-(top?0:.5*scale)));
      }
      for(const v of [a,b,c]){
        low.min(v);high.max(v);
        const shade=gain*(.78+.21*normal.y)*(1-.81*Math.exp(-7*Math.max(0,v.y)));
        data[ptr++]=v.x;data[ptr++]=v.y;data[ptr++]=v.z;
        ptr+=3; // normals follow the final nonuniform scale
        data[ptr++]=color.r*shade;data[ptr++]=color.g*shade;data[ptr++]=color.b*shade;
        if(!tile){
          data[ptr++]=u+scale*(end?v.z:v.x);
          data[ptr++]=t+scale*(top?v.z:v.y);
        }else if(tile===4){
          data[ptr++]=v.ribU;data[ptr++]=v.ribV;
        }else{
          const y=.25+.29*Math.max(-.8,Math.min(.8,top?v.z:v.y-.5));
          data[ptr++]=(tile&1)*.5+.25+.29*Math.max(-.8,Math.min(.8,end?v.z:v.x));
          data[ptr++]=tile===3&&!town?.6875+.625*y:(tile>>1)*.5+y;
        }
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
    // Angular wedges with a sloping break, a sheared lip and one broad
    // bedding plane. Bury the cut sides in the core, leave feet on the slab.
    function rock(x,z,w,h,d,sides){
      const base=[],rim=[],phase=rand()*Math.PI*2;
      const dx=Math.cos(phase),dz=Math.sin(phase),shear=.03+.13*rand();
      const center=new V(x+dx*w*.133,h,z+dz*d*.133),foot=new V(x,0,z);
      const shade=.67+rand()*.46;
      const color=town?[0xd1b188,0xbba483,0xb48c65,0xe6d7b5]:[0x887e72,0xa19c90,0x68625e,0xaaa69a];
      const tone=color[rand()*color.length|0];
      for(let i=0;i<sides;i++){
        const angle=(i+.33*rand())*Math.PI*2/sides;
        const u=Math.cos(angle),v=Math.sin(angle);
        const r=.39+rand()*.13,t=.29+rand()*.19;
        const px=u*dx-v*dz,pz=u*dz+v*dx;
        base.push(new V(x+w*px*r,0,z+d*pz*r));
        rim.push(new V(x+w*(t*px+shear*dx),h*(.51+.365*u+.124*rand()),z+d*(t*pz+shear*dz)));
      }
      for(let i=0;i<sides;i++){
        const j=(i+1)%sides;
        tri(foot,base[i],base[j],town?0x775843:0x544c45,0);
        quad(base[i],rim[i],rim[j],base[j],tone,0,shade*(i===1?.58:.86));
        tri(center,rim[j],rim[i],tone,0,shade*1.12);
      }
    }
    // A continuous tube around the bent centreline. Share each bend ring,
    // keep the short end buried in the tear, cap only the broken end.
    function steel(path,reference,radius){
      const lengths=[0];
      for(let i=1;i<path.length;i++)
        lengths.push(lengths[i-1]+path[i].distanceTo(path[i-1]));
      let prev;
      for(let j=0;j<path.length;j++){
        const tangent=new V().subVectors(path[Math.min(j+1,path.length-1)],path[Math.max(0,j-1)]).normalize();
        const u=new V().crossVectors(reference,tangent).normalize();
        const v=new V().crossVectors(tangent,u);
        const ring=[];
        for(let i=0;i<=5;i++){
          const angle=(i%5)*Math.PI*2/5;
          const p=path[j].clone().addScaledVector(u,radius*Math.cos(angle))
            .addScaledVector(v,radius*Math.sin(angle));
          p.ribU=(133+117*lengths[j]/lengths[lengths.length-1])/256;
          p.ribV=(132+39*i/5)/256;
          ring.push(p);
          if(prev&&i)quad(prev[i-1],prev[i],p,ring[i-1],0x766a60,4);
        }
        prev=ring;
      }
      for(let i=0;i<5;i++){
        prev[i].ribU=(244+5*Math.cos(i*Math.PI*2/5))/256;
        prev[i].ribV=(151+5*Math.sin(i*Math.PI*2/5))/256;
      }
      for(let i=1;i<4;i++)tri(prev[0],prev[i],prev[i+1],0xb6a598,4);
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
      if(!upper||(b.x1-b.x0)*(b.z1-b.z0)<.44||b.h-b.y0<.42)return;
      // Place the steel on a single torn face. The first point is under
      // the chipped edge, so even the short bar touches the actual slab.
      const bars=rand()<.5?2:3;
      const along=new V(1,0,0).applyQuaternion(rotation);
      for(let i=0;i<bars;i++){
        const t=.12+.76*i/(bars-1);
        const anchor=low[5].clone().lerp(rim[5].clone().lerp(rim[6],t),.72);
        const lift=.041+.109*rand(),sweep=(rand()-.5)*.155,reach=.162+rand()*.13;
        const bend=(x,y,z)=>new V(x,y,z).applyQuaternion(rotation).add(anchor);
        steel([bend(0,0,-.083),anchor,bend(0,.011,reach*.49),
          bend(sweep*.35,lift*.48,reach*.9),bend(sweep,lift,reach)],along,.008+.003*rand());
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
      // Old Town worst case 172 bed + 16 brace + 212 split core + 84
      // timber + 308 clay + 164 toe. Reserve the shared 1024-triangle slot.
      if(town){
        rock(0,0,.81,.417,.74,7);
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2+rand()*.64;
          rock(.269*Math.cos(a),.27*Math.sin(a),.42+.16*rand(),.23+.17*rand(),.39+.14*rand(),4);
        }
        // Wedge beneath the lifted corner keeps the broken eaves supported.
        rock(.228*lean,.1*(rand()-.5),.41,.466,.37,4);
      }else rock(0,0,.89,.41,.85,7);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+rand()*.794;
        rock(.337*Math.cos(a),.31*Math.sin(a),.3+rand()*.18,.12+rand()*.161,.39,5);
      }
      if(town){
        oldTown(rand,lean,tri,quad,fracture);
      }else if(kind==="concrete"){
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
      rock(.412*Math.cos(a),.412*Math.sin(a),.122+rand()*.133,.048+rand()*.114,.19,4);
      if(i%3===0)rock(.475*Math.cos(a+.21),.475*Math.sin(a+.21),.089,.044,.124,3);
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

  function create(scene,map){
    const town=map===0;
    const geometry=new THREE.BufferGeometry(),material=surface(town),piles=new Map();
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
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0,used);
        buffer.needsUpdate=true;
      }
    }
    function add(id,b,kind,seed){
      if(disposed||piles.size>=LIMIT||piles.has(id)||!b||
         !["concrete","wood","metal"].includes(kind)||
         ![id,b.x0,b.x1,b.y0,b.h,b.z0,b.z1,seed].every(Number.isFinite)||
         b.x1<=b.x0||b.h<=b.y0||b.z1<=b.z0)return false;
      const end=pile(data,used,b,kind,seed,town);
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
