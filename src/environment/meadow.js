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
// A stock depth material puts every blade at the origin and leaves r128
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
  // Three r128 derives bounds from the template positions alone. Expand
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
