// A few tufts share each card. Vary the silhouette across the width and
// shade the bases so the crossed planes disappear into the soil.
function meadowAtlas(g, kind, rand) {
  const grain = kind === "wheat", wet = kind === "reeds";
  const palette = grain ? ["#9b8149","#96814a","#ac9254","#807342"]
    : wet ? ["#52643b","#747548","#5c6838","#726a42","#616938"]
    : ["#627743","#6d7041","#858357","#455d35","#646536","#8c784d"];
  const choose = () => palette[Math.floor(rand()*palette.length)];
  const blade = (x,y,w,bend,tip,tone) => {
    const dx = x + bend;
    const curve = x + bend*.25 + (rand()-.5)*4;
    const middle = y - tip*.8;
    g.beginPath();
    g.moveTo(x-w,y);
    g.quadraticCurveTo(curve-w*.63,middle,dx,y-tip);
    g.quadraticCurveTo(curve+w*.62,middle+2,x+w,y);
    g.fillStyle=tone;g.fill();
    g.lineWidth=.48;g.strokeStyle="#f0dd9b4d";
    g.beginPath();g.moveTo(x+w*.18,y);
    g.quadraticCurveTo(curve+w*.17,middle,dx,y-tip);g.stroke();
  };
  // Gaps between the sheaves leave negative space around the long stems.
  const count=grain?7:wet?5:6;
  for(let j=0;j<count;j++){
    const u=(j+.4+rand()*.2)/count,base=u*256;
    const envelope=.36+.64*Math.pow(Math.sin(Math.PI*u),.65);
    const h=(62+46*rand())*(grain?.92+.08*envelope:envelope);
    const lean=(u-.5)*(wet?50:34)+15*(rand()-.5);
    for(let k=0;k<(grain?8:wet?9:13);k++){
      const x=base+(rand()-.5)*23,bend=lean+(rand()-.5)*(grain?12:wet?33:58);
      const tip=h*(.34+.65*rand());
      const tone=choose();
      blade(x,130,1.5+1.8*rand(),bend,tip,tone);
      if(!wet&&!grain)continue;
      const height=h*(.65+.35*rand());
      const dx=bend*.55, y=131-height;
      g.beginPath();g.moveTo(x,130);
      g.quadraticCurveTo(x+dx*.22,130-height*.65,x+dx,y);
      g.lineWidth=grain?1.7:2.2;g.strokeStyle=tone;g.stroke();
      if(grain){
        for(let i=0;i<7;i++){
          const rx=x+dx+(i%2?1:-1)+i*.12*dx;
          g.fillStyle=i%2?"#b3955a":"#ceb376";
          g.beginPath();g.ellipse(rx,y-i*1.8,1.4,2.55,i%2?.4:-.4,0,Math.PI*2);g.fill();
        }
      }else if(rand()<.3){
        g.fillStyle="#574632";
        g.beginPath();g.ellipse(x+dx,y-6,2.4,8,dx*.01,0,Math.PI*2);g.fill();
      }
    }
  }
  // Longer and darker leaves at the foot of each card join it to the ground.
  for(let i=0;i<55;i++){
    const x=15+rand()*226;
    blade(x,130,1.6+rand()*2.7,(rand()-.5)*52,9+22*rand(),choose());
  }
  const occlusion=g.createLinearGradient(0,64,0,128);
  occlusion.addColorStop(0,"#231f1400");occlusion.addColorStop(1,"#3f411f4d");
  g.globalCompositeOperation="source-atop";
  g.fillStyle=occlusion;g.fillRect(0,0,256,128);
  g.globalCompositeOperation="source-over";
}

// The high-quality depth prepass runs before the first colour draw. It
// must consume the same instanced roots and wind as the visible grass.
// A stock depth material puts every blade at the origin and leaves the renderer
// without an instance capacity on a freshly uploaded cell.
let meadowDepth=null;
function meadowDepthFor(material){
  if(!meadowDepth){
    meadowDepth=new THREE.MeshDepthMaterial({
      depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide,toneMapped:false
    });
    meadowDepth.customProgramCacheKey=()=>"grassRootDepth";
    meadowDepth.onBeforeCompile=shader=>{
      const vertex={uniforms:shader.uniforms,vertexShader:shader.vertexShader,fragmentShader:""};
      material.onBeforeCompile(vertex);
      shader.vertexShader=vertex.vertexShader;
    };
  }
  return meadowDepth;
}

// A grass tuft is a small cluster of individually tapered blades. One
// instance carries only its root, width, height, rotation and local tint.
// Coordinates from the same root drive wind, wheel tracks and trampling.
function meadowCell(chunk, material, key, cellSize) {
  const seed = rng32(27 + 47*key.charCodeAt(0) + key.charCodeAt(key.length-1));
  const p=[], n=[], uv=[], color=[];
  const grass = ['#67733d','#808049','#8b8145','#526235','#736f3f','#797249'];
  for(let i=0;i<36;i++){
    const theta=2.39996323*i, r=Math.sqrt(seed())*.46;
    const x=Math.cos(theta)*r, z=Math.sin(theta)*r;
    const a=theta+seed()*3.1, wx=Math.cos(a), wz=Math.sin(a);
    const dx=wx*(.04+.21*seed()), dz=wz*(.04+.21*seed());
    const h=(.41+.54*seed())*(1-.83*r), width=.009+.013*seed();
    const tint=lin(grass[Math.floor(seed()*grass.length)]);
    const point=(s,t)=>{
      const bend=t*t;
      const w=width*s*(1-bend);
      p.push(x+dx*bend-wz*w, h*t-.012, z+dz*bend+wx*w);
      n.push(.27*wx,.96,.27*wz);
      uv.push(.5+.5*s,t);
      const k=.63+.66*t;
      color.push(tint.r*k,tint.g*k,tint.b*k);
    };
    // Give the longer blades a bowed spine and thin, sunlit points.
    if(i%3===0){
      point(-1,0);point(1,0);point(-1,.51);
      point(-1,.51);point(1,0);point(1,.51);
      point(-1,.51);point(1,.51);point(0,1);
    }else{point(-1,0);point(1,0);point(0,1)}
  }
  const g=new THREE.InstancedBufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  g.setAttribute('rootSize',new THREE.InstancedBufferAttribute(new Float32Array(chunk.p),4));
  g.setAttribute('spinShade',new THREE.InstancedBufferAttribute(new Float32Array(chunk.c),3));
  g.instanceCount=chunk.p.length/4;
  // Three derives bounds from the template positions alone. Expand
  // to include every root in the cell plus the maximum gust displacement.
  const [cx,cz]=key.split(',').map(Number);
  const center=new THREE.Vector3((cx+.5)*cellSize-HALF,.3,(cz+.5)*cellSize-HALF);
  g.boundingSphere=new THREE.Sphere(center,cellSize*Math.SQRT1_2+1.5);
  const mesh=new THREE.Mesh(g,material);
  mesh.customDepthMaterial=meadowDepthFor(material);
  mesh.receiveShadow=true;
  mesh.matrixAutoUpdate=false;
  return mesh;
}

// Four botanical silhouettes in one sheet. The stems, seed heads and
// flowering tops share the same wind, scorch and trampling as the wheat.
let parishMeadow;
function parishVergeMaterial(){
  if(parishMeadow)return parishMeadow;
  const atlas=canvasTex(1024,256,g=>{
    const r=rng32(4227);
    g.lineCap="round";
    function leaf(x,y,w,h,a,col){
      g.fillStyle=col;g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);g.fill();
    }
    function stem(x,y,mx,my,u,v,w,col){
      g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(mx,my,u,v);g.stroke();
    }
    for(let k=0;k<4;k++){
      g.save();g.translate(256*k,0);g.beginPath();g.rect(3,2,250,254);g.clip();
      const grass=k===0, dry=k===1;
      const colors=dry?["#977644","#b39c62","#ddd08d","#eac89a"]:
        ["#687537","#93914b","#899249","#b4ab64","#495d27"];
      for(let j=0;j<(grass?88:dry?61:16);j++){
        const dx=(r()-.5)*192;
        const x=128+.55*dx, h=(105+130*r())*(1-.002*dx*dx/82);
        const u=128+dx+(r()-.5)*54,v=258-h;
        const c=colors[Math.floor(r()*colors.length)];
        const x1=x*.7+u*.3+(r()-.5)*30;
        stem(x,258,x1,250-.62*h,u,v,grass?3.5:2.2,c);
        if(dry){
          if(r()<.63)continue;
          for(let m=0;m<9;m++)
            leaf(u+m*(u-x)*.021+(m%2?2:-2),v-2.83*m,1.72,4.54,(m%2?.42:-.42)+(u-x)*.007,m%3?"#e0c285":"#b59759");
        }else{
          for(let m=1;m<=4;m++){
            const t=m*.194, l=8+12*r(),a=(m%2?1:-1)*(.3+r()*.87);
            const px=x*(1-t)**2+2*x1*t*(1-t)+u*t*t;
            const py=258*(1-t)**2+2*(250-h*.62)*t*(1-t)+v*t*t;
            leaf(px+.64*l*Math.sin(a),py-.66*l*Math.cos(a),grass?2:4,l,a,c);
          }
          if(grass)continue;
          const size=2.61+2.77*r(),gold=k===3;
          const f=gold?"#f4c452":r()>.23?"#fff7de":"#ead0c1";
          for(let m=0;m<6;m++){
            const a=m*Math.PI/3;
            leaf(u+Math.sin(a)*size,v-Math.cos(a)*size,size*.43,size*.77,a,f);
          }
          leaf(u,v,size*.51,size*.51,0,gold?"#a55029":"#d9aa39");
        }
      }
      // A dark, broad basal rosette connects the narrow stalks to the soil.
      for(let j=0;j<92;j++){
        const a=r()*2.8-1.4,l=18+r()*37;
        leaf(128+(r()-.5)*171+l*Math.sin(a)*.7,262-.72*l*Math.cos(a),3+2*r(),l,a,
          colors[Math.floor(r()*colors.length)]);
      }
      g.restore();
    }
  });
  // Retain the colour behind transparent texels through the mip chain.
  // A canvas premultiplies zero-alpha RGB when uploaded directly.
  const pixels=atlas.image.getContext('2d').getImageData(0,0,1024,256);
  for(let j=0;j<pixels.data.length;j+=4)if(!pixels.data[j+3]){
    pixels.data[j]=105;pixels.data[j+1]=112;pixels.data[j+2]=59;
  }
  const data=new Uint8Array(pixels.data.length);
  for(let y=0;y<256;y++)data.set(pixels.data.subarray(y*4096,(y+1)*4096),(255-y)*4096);
  const map=new THREE.DataTexture(data,1024,256,THREE.RGBAFormat);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
  map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
  const wheat=coverMat("wheat");
  const material=wheat.clone();material.map=map;material.alphaTest=.33;
  material.onBeforeCompile=wheat.onBeforeCompile;
  material.customProgramCacheKey=wheat.customProgramCacheKey;
  SHARED_TEX.add(map);SHARED_MATS.add(material);
  return parishMeadow=material;
}

// Populate shoulders and sheltered wall feet with clustered plants. Keep the
// swept wheel paths and the last metre in front of each doorstep free of stems.
function parishMargins(group,aoAt,alongX,start,length,center,half,paths) {
  const r=rng32(123441+start*2+center*5), plants=[],colors=[],uv=[],normals=[],indices=[];
  const stones=[],tones=[],faces=[];
  function groundPoint(u,d){return alongX?[u,center+d]:[center+d,u]}
  function blocked(x,z){
    if(COVER_AVOID.some(b=>b.y0<.52&&x>b.x0-.09&&x<b.x1+.09&&z>b.z0-.09&&z<b.z1+.09))return true;
    if(paths.some(([a,b])=>Math.abs(x-a)<.63&&Math.abs(z-b)<1.49))return true;
    return alongX?(Math.abs(x-6.5)<1.6||Math.abs(x+25)<2.1&&z<0||Math.abs(x-25)<2.1&&z>0):Math.abs(z)<2.7;
  }
  function tuft(x,z,tile,size,richness){
    const turn=6.28*r(), light=aoAt(x,z)*(.82+.21*r())*richness;
    const w=size*(tile===0?1.34:1.12);
    for(let q=0;q<2;q++){
      const a=turn+q*1.62, dx=Math.cos(a)*w*.5,dz=Math.sin(a)*w*.5;
      const base=plants.length/3;
      for(const v of [0,1])for(const side of [-1,1]){
        plants.push(x+side*dx,v*size-.019,z+side*dz);
        normals.push(.15,1,.17);
        uv.push((tile+.5+side*.494)*.25,v);
        const k=light*(v?1.41:.39);
        colors.push(k,k*.992,k*.956);
      }
      indices.push(base,base+1,base+2,base+2,base+1,base+3);
    }
  }
  function cluster(x,z,scale) {
    const natural=r(),tile=natural<.32?1:natural<.58?2:natural<.69?3:0;
    const n=(alongX?3:2)+Math.floor(r()*(alongX?6:3));
    for(let j=0;j<n;j++){
      const a=j*2.4,dist=.83*Math.sqrt(j/n)*r(),u=x+dist*Math.cos(a),v=z+dist*Math.sin(a);
      if(blocked(u,v))continue;
      const species=j<3?tile:r()<.35?1:0;
      const size=(species?(species===1?.60:.46):.304)*(.53+r()*.66)*scale;
      tuft(u,v,species,size,species===1?.73:1.14);
    }
  }
  // Five-sided flints, with a dark contact band below the irregular crown.
  const pebble=['#ba9e77','#c6b193','#8f7b64','#987d5c','#dfc39a','#665744','#8a7161'].map(lin);
  function chip(x,z,size){
    const tint=pebble[Math.floor(r()*pebble.length)], light=aoAt(x,z);
    const a=r()*6.28, amplitude=size*(.52+.28*r()),base=stones.length/3;
    stones.push(x+size*.137,.015+amplitude,z+size*.14);
    tones.push(tint.r*light,tint.g*light,tint.b*light);
    for(let j=0;j<5;j++){
      const t=a+j*Math.PI*.4,rad=size*(.63+.52*r()),k=light*(.40+.31*r());
      stones.push(x+Math.cos(t)*rad,-.001,z+Math.sin(t)*rad*.75);
      tones.push(tint.r*k,tint.g*k,tint.b*k);
      faces.push(base,base+1+(j+1)%5,base+j+1);
    }
  }
  // Vary the distance between small patches so shoulders never read as rows.
  for(const side of [-1,1]){
    for(let u=start;u<start+length;u+=.4+.85*r()){
      const d=side*(half+.05+.76*r());
      cluster(...groundPoint(u,d),.78+.46*r());
    }
    for(let u=start;u<start+length;u+=(alongX?.31:.522)+.63*r()){
      const edge=r()>.13, d=(edge?half*(.59+.51*r()):r()*.41)*side;
      const [x,z]=groundPoint(u,d);
      const n=edge&&alongX?4:2;
      for(let i=0;i<n;i++)
        chip(x+(r()-.5)*.67,z+(r()-.5)*.42,.014+(edge?.066:.027)*r()**1.5);
    }
  }
  if(alongX){
    // Fresh growth in the rain shadow between the house and the track.
    for(const b of SOLIDS){
      for(const f of facesOf(b)){
        const near=Math.abs(f.cz)<14;
        if(f.nz&&near&&f.cz*f.nz<0&&Math.abs(f.cz)>4.5){
          for(let j=0;j<4;j++){
            const [u,v]=fpoint(f,(r()-.5)*f.W,.91+1.29*r());
            cluster(u,v,.79+.32*r());
          }
        }
        for(let x=-f.W*.5;x<f.W*.5;x+=.57+.82*r()){
          const [px,pz]=fpoint(f,x,.22+.32*r());
          if(near||r()<.54)cluster(px,pz,.57+.5*r());
          for(let k=0;k<2;k++){
            const [u,v]=fpoint(f,x+.36*(r()-.5),.09+r()*.29);
            chip(u,v,.041+.087*r()**1.45);
          }
        }
      }
    }
  }
  function assemble(name,position,color,index,mat){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    geometry.setIndex(index);
    const m=new THREE.Mesh(geometry,mat);
    m.name=name;m.receiveShadow=true;group.add(m);
    return geometry;
  }
  if(plants.length){
    const sprouts=assemble("Verge · seed and flower",plants,colors,indices,parishVergeMaterial());
    sprouts.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    sprouts.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  }
  if(stones.length)assemble("Verge · flint wash",stones,tones,faces,MAT.plain).computeVertexNormals();
}
