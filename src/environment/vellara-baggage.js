// Left behind at curfew. All dimensions are local to the selected wall.
// Share the town's material batches and the owner of the supporting floor.
function vellaraBarrel(f,u,floor,seed,stock){
  // Use the market cooper's individually bevelled oak staves and riveted
  // hoops. Reuse its private seed for the location of the off-centre bung.
  const [cx,cz]=fpoint(f,u,.29);
  const b={kind:9,cx,cz,i:seed,w:.58,d:.58,y0:floor,h:floor+.82};
  vellaraCover(b);
  const rand=rng32(94963+Math.imul(seed,691));
  const angle=(Math.floor(rand()*20)-.075)*Math.PI/10;
  const x=cx+.166*Math.sin(angle),z=cz+.166*Math.cos(angle),top=b.h-.023;
  if(stock)MarketProduce.counter(cx,top+.002,cz,seed+211,seed%2?"apple":"citrus");
  // Dark contact rings round the cork and a scar of dried wine. The
  // grain follows the cut end rather than the printed planks below it.
  for(const [inner,outer,h,tint] of [[.029,.035,.0006,'#542a21'],
    [.035,.042,.0003,'#90452f'],[.204,.219,.00045,'#3d2a1d']]){
    const rim=new THREE.RingGeometry(inner,outer,inner>.2?40:24);
    const p=rim.attributes.position;
    if(inner<.2)for(let i=0;i<p.count;i++){
      const r=1+rand()*.061;
      p.setXY(i,r*p.getX(i),r*p.getY(i));
    }
    put('plain',rim,inner>.2?cx:x,top+h,inner>.2?cz:z,tint,{rx:-Math.PI/2});
  }
  for(const r of [.009,.014,.022]){
    const ring=new THREE.RingGeometry(r,r+.0011,24,1,rand(),3.8+rand()*2);
    put('plain',ring,x+.002,top+.0086,z-.001,'#7e5129',{rx:-Math.PI/2});
  }
}

// Cotton duck for the table linen with two letterpress transfers in the margin.
function vellaraDuck(g,w,h){
  const yarn=vellaraLoom(w,h,68254),image=g.createImageData(w,h);
  for(let y=0,k=0;y<h;y++){
    for(let x=0;x<w;x++,k+=4){
      const v=225+1.25*yarn(x,y);
      image.data[k]=v;image.data[k+1]=v-4;image.data[k+2]=v-9;image.data[k+3]=255;
    }
  }
  g.putImageData(image,0,0);
  // Keep the print rectangles in atlas space. Rasterise the type directly
  // at the native size and let some of the cotton show through the ink.
  const unit=w/512,r=rng32(41972);
  for(const [i,name] of ["PENSIONE VELLARA","PORTO  •  VII"].entries()){
    const x=i*w/2+4*unit;
    g.fillStyle="#f2ddaecc";g.fillRect(x,206*unit,248*unit,48*unit);
    g.fillStyle=i?"#1b4143f2":"#8a3221f2";g.fillRect(x+5*unit,210*unit,238*unit,40*unit);
    g.fillStyle="#fce8b1";g.font="bold "+27*unit+"px serif";g.textAlign="center";
    g.fillText(name,x+124*unit,239*unit,222*unit);
  }
  for(let i=0;i<180;i++){
    const x=r()*w,y=r()*h,size=unit*(1+32*r()**3);
    const stain=g.createRadialGradient(x,y,0,x,y,size);
    stain.addColorStop(0,i%3?'#5d412143':'#ffefc44a');
    stain.addColorStop(1,'#745d3700');
    g.fillStyle=stain;g.fillRect(x-size,y-size,2*size,2*size);
  }
}

function vellaraTravelMaterial(){
  const mat="vellaraTravel";
  if(!MAT[mat]){
    const map=loadSurfaceTexture("@@SALVO_ASSET:assets/props/vellara/travel.webp@@");
    MAT[mat]=std({map,bumpMap:map,bumpScale:.0011,roughness:.74});
    SHARED_MATS.add(MAT[mat]);
  }
  if(!BK[mat])BK[mat]=new Batch();
  freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
  return mat;
}

// Two civilian shapes share a surface atlas. The rigid valise has a lid,
// corner guards and a pair of belted closures. The soft bag gathers under
// a hinged brass mouth. Both stand on the same reserved strip by the wall.
function vellaraBaggage(f,u,floor,seed){
  const mat=vellaraTravelMaterial(),r=rng32(seed),soft=seed%3===2,linen=seed%3===1;
  const w=(soft?.237:.286)+.032*r(),d=(soft?.131:.102)+.014*r();
  const h=(soft?.26:.292)+.027*r(),phase=r()*Math.PI*2;
  const shell=linen?(r()<.5?"#ffecc7":"#c6d6d3"):(r()<.5?"#fff4db":"#e0c9b0");
  const hide=linen?"#693c28":"#512717",stitch="#bc8e60",brass="#bf934d";
  const add=(key,g,x,y,z,c,o)=>fput(key,g,f,u+x,floor+y,.19+z,c,o);
  const bar=(x,y,z,a,b,c,color,key="plain")=>fbox(key,f,u+x,floor+y,.19+z,a,b,c,color);
  function wire(points,radius,color,key="plain"){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add(key,new THREE.TubeGeometry(path,points.length*2,radius,7,false),0,0,0,color);
  }
  const head=new THREE.SphereGeometry(.0043,8,5);
  // The first two rings on each edge follow the radius. Shared positions
  // have identical deformations on both sides of each texture seam.
  const g=new THREE.BoxGeometry(2,2,2,soft?22:10,soft?16:8,8);
  const {position:p,uv}=g.attributes,light=g.userData.hearthLight=[];
  const rad=soft?.047:.024;
  function edge(s,n,length){
    if(Math.abs(s)>.999)return Math.sign(s)*length;
    const a=Math.abs(s)*n;
    return Math.sign(s)*(a>n-1.5?length-rad*.5:(length-rad)*a/(n-2));
  }
  const v=new THREE.Vector3(),core=new THREE.Vector3();
  const inner=new THREE.Vector3(w-rad,h/2-rad,d-rad),lo=inner.clone().negate();
  for(let i=0;i<p.count;i++){
    v.set(edge(p.getX(i),soft?11:5,w),edge(p.getY(i),soft?8:4,h/2),edge(p.getZ(i),4,d));
    core.copy(v).clamp(lo,inner);
    v.sub(core).setLength(rad).add(core);
    const s=v.x/w,t=v.y/h+.5;
    const pinch=Math.sin(Math.PI*t);
    let k=.48+.57*Math.min(1,t*4);
    if(soft){
      const fold=Math.sin(17*s+phase+6*t)+.48*Math.cos(39*s-8*t+phase);
      v.x*=1-.133*t*t+.032*pinch;
      v.z*=1-.89*t**3+pinch*(.03+.067*fold-.23*s**8);
      v.y+=.012*pinch*Math.sin(11*s+3*t+phase);
      k*=1+.125*pinch*fold;
    }else k*=1-.31*Math.exp(-(((Math.abs(s)-.6)*13)**2));
    p.setXYZ(i,v.x,v.y+h*.5,v.z);
    uv.setXY(i,.009+.982*uv.getX(i),(linen?.009:.509)+uv.getY(i)*.482);
    light.push(k);
  }
  g.computeVertexNormals();add(mat,g,0,0,0,shell);
  if(soft){
    bar(0,h-.011,0,w*1.71,.022,.052,hide);
    for(const sign of [-1,1]){
      bar(0,h+.002,.014*sign,w*1.7,.009,.012,brass,"metal");
      wire([[sign*w*.84,h,.011],[sign*w*.87,h-.022,.012],
        [sign*w*.925,h-.051,.014],[sign*w*.951,h-.068,.012]],.005,brass,"metal");
      bar(sign*w*.948,h-.068,0,.021,.025,.038,hide);
      add("metal",head,sign*w*.948,h-.068,.021,brass);
    }
    bar(0,h+.009,0,.04,.013,.045,brass,"metal");
  }else{
    // A recessed lid seam and a pair of short catches on top.
    bar(0,h,.032,2*w-.034,.007,.01,hide);
    for(const sign of [-1,1]){
      bar(sign*w,h*.5,.032,.008,h-.031,.01,hide);
      const x=sign*.60*w;
      bar(x,h*.5+.00125,0,.037,h+.0025,2*d+.006,hide);
      for(const side of [-1,1]){
        bar(x+side*.014,h*.5,d+.004,.0012,h-.012,.0013,stitch);
        bar(x+side*.014,h+.003,0,.0012,.0015,2*d-.01,stitch);
        bar(x+side*.021,h*.67,d+.008,.005,.049,.008,brass,"metal");
        bar(x,h*.67+side*.022,d+.008,.045,.005,.008,brass,"metal");
      }
      for(let i=1;i<4;i++)add("plain",head,x,h*.67-i*.019,d+.002,"#281816");
      bar(x,h*.67,d+.012,.005,.029,.006,brass,"metal");
      bar(sign*.403*w,h+.002,.03,.043,.009,.06,brass,"metal");
      bar(sign*.403*w,h+.008,.021,.027,.006,.031,"#99713a","metal");
      // Saddle leather wraps around the corners. Rivets fasten the
      // front and back of each guard to the board beneath.
      for(const end of [-1,1]){
        const shoe=new THREE.BoxGeometry(.071,.053,d*2+.009,6,4,4);
        const pos=shoe.attributes.position;
        const half=new THREE.Vector3(.021,.012,d-.010);
        const min=half.clone().negate();
        for(let n=0;n<pos.count;n++){
          v.fromBufferAttribute(pos,n);core.copy(v).clamp(min,half);
          v.sub(core).setLength(.0145).add(core);
          pos.setXYZ(n,v.x,v.y,v.z);
        }
        shoe.computeVertexNormals();
        const y=end>0?h-.025:.0265;
        add("plain",shoe,sign*(w-.032),y,0,hide);
        for(const z of [-1,1])add("metal",head,sign*(w-.052),y,z*(d+.005),brass);
      }
    }
    // The small paper hotel transfer is printed on the cloth atlas margin.
    const slip=new THREE.PlaneGeometry(.132,.054),a=slip.attributes.uv;
    const start=(seed%2)*.5;
    for(let i=0;i<a.count;i++)a.setXY(i,start+.011+.477*a.getX(i),.017+.162*a.getY(i));
    add("vellaraDuck",slip,(r()-.5)*.102,h*(.43+.23*r()),d+.0017,"#fff8e4",{rz:(r()-.5)*.53});
  }
  // A rolled hide handle with visible clearance under the grip.
  const y=h+.012,z=soft?-.014:-.023;
  for(const s of [-1,1]){
    bar(.083*s,y,z,.033,.021,.026,hide);
    add("metal",head,.083*s,y,z+.013,brass);
  }
  wire([[-.083,y,z],[-.067,y+.04,z],[-.043,y+.051,z],[.036,y+.051,z],
    [.065,y+.042,z],[.083,y,z]],.0105,hide);
  wire([[-.055,y+.047,z+.01],[0,y+.052,z+.01],[.055,y+.047,z+.01]],.0012,stitch);
}

// Two different deliveries on the shop side of the entry. The print and
// paper are shared with the open packet on the baker's work surface.
function vellaraMillDelivery(f,u,floor,seed){
  vellaraFornoMaterial();
  const sack=vellaraFlourSack(),r=rng32(seed);
  for(const side of [-1,1]){
    const x=u+side*.202,sz=side<0?1.57:1.29,sy=side<0?1.96:1.67;
    const z=.25+side*.034,ry=side*(.04+.14*r());
    const c=side<0?"#ead7ae":"#eee3d0";
    fput("vellaraForno",sack,f,x,floor,z,c,{sx:1.52,sy,sz,ry});
    fbox("fabric",f,x,floor+.327*sy,z,.333,.023,.017,"#cda867",{ry});
    fbox("fabric",f,x,floor+.329*sy,z,.317,.004,.019,"#903328",{ry});
  }
}

// Reduction-fired stoneware. Scallop the mouths, form a recessed foot and
// turn the slip stripes on the same profile as the clay. No flat black lids.
function vellaraWaterJars(f,u,floor,seed){
  const r=rng32(seed);
  for(const side of [-1,1]){
    const x=u+side*.231,z=.27+side*.014,h=side<0?.654:.49;
    const contours=[[0,0],[.115,0],[.12,.019],[.115,.06],[.141,.15],
      [.181,.32],[.19,.56],[.185,.63],[.18,.652],[.18,.665],[.176,.68],
      [.169,.71],[.154,.75],[.143,.765],[.118,.80],[.084,.86],[.077,.925],
      [.083,.934],[.098,.943],[.098,.985],[.09,1],[.079,1],[.074,.982],
      [.068,.912],[.071,.864],[.12,.723],[.134,.56],[0,.48]];
    const g=new THREE.LatheGeometry(contours.map(([a,b])=>new THREE.Vector2(a,b*h)),32);
    const p=g.attributes.position,shade=g.userData.roomRadiance=new Float32Array(3*p.count);
    const phase=r()*2*Math.PI;
    for(let i=0;i<p.count;i++){
      const n=i%contours.length,t=contours[n][1],a=i/contours.length|0;
      const ring=a*Math.PI/16,score=Math.sin(phase+5*ring+7*t)*.003+Math.cos(3*ring)*.006;
      const band=n===8||n===9||n===12||n===13||n===19;
      const lap=1+score;
      p.setXYZ(i,p.getX(i)*lap,t*(h+score*.39),p.getZ(i)*lap);
      const k=(n>=22?Math.max(.035,1-(n-21)*.28):.4+.7*Math.min(1,t*4))*(1+.05*Math.cos(ring*7+t));
      shade.set(band?[.135*k,.35*k,.58*k]:[k,.8*k,.61*k],3*i);
    }
    g.computeVertexNormals();
    const a=.26+.38*r();
    const clay=side===1?"#e6b78b":"#db9163";
    fput("valeLime",g,f,x,floor,z,clay,{ry:a});
    for(const sign of [-1,1]){
      const arc=new THREE.CatmullRomCurve3([[.082,.895],[.144,.895],[.192,.821],[.178,.718],[.157,.702]]
        .map(([dx,y])=>new THREE.Vector3(sign*dx,y*h,0)));
      fput("valeLime",new THREE.TubeGeometry(arc,12,.016,7,false),f,x,floor,z,clay,{ry:a});
    }
  }
}
