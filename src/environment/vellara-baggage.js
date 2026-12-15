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

// The delivery sacks are coarse, unprinted cloth. Keep the small branded
// paper packet on the worktop. Each pair sits on an 86 × 52 cm floor bay.
function vellaraMillDelivery(f,u,floor,seed){
  vellaraFornoMaterial();
  freightMaterial("vellaraDuck",1024,512,vellaraDuck,.31,0,.91);
  const random=rng32(seed),tau=2*Math.PI,steps=34,n=64,stride=n+1;
  const bell=x=>Math.exp(-x*x);
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  for(const side of [-1,1]){
    const tall=side<0,x=u+side*.198,z=.25+side*.028;
    const waist=tall?.617:.506,tilt=tall?.034:-.019,ry=side*(.035+.064*random());
    const phase=tau*random(),turn=tau*random(),selvedge=n/2+(tall?10:-13);
    const put=(mat,g,tint)=>fput(mat,g,f,x,floor,z,tint,{ry});
    const pos=[],uv=[],shade=[],indices=[],brown=tall?.96:1;
    function vertex(a,b,c,s,t,k,dust){
      pos.push(a,b,c);uv.push(.017+.966*s,.235+.743*t);
      // The same yarn runs through the scuffed, flour-whitened ridges.
      shade.push(k*(.92+.45*dust),k*(.59*brown+.75*dust),k*(.37*brown+.88*dust));
    }
    // Each row travels from the seam at the back around to the front.
    // Compression at the floor fans out into several diagonal folds,
    // which die away before the cloth is gathered under the tie.
    const cuff=[
      // half width, half depth, rise, gathering, light
      [.117,.068,.008,.002,.51],[.126,.076,.033,.008,.86],
      [.144,.089,.031,.014,.65],[.15,.096,.016,.015,.52],
      [.156,.103,.017,.016,1.42],[.152,.1,.027,.017,1.11],
      [.145,.092,.043,.019,1.24],[.128,.073,.054,.015,1.37],
      [.109,.043,.049,.013,.98],[.093,.024,.042,.01,.59],
      [.059,.007,.035,.004,.19]
    ];
    const rows=steps+cuff.length;
    for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
      const a=tau*(i/n-.5),s=Math.sin(a),c=Math.cos(a);
      const pleat=.67*Math.sin((tall?11:13)*a+phase+1.6*Math.cos(3*a+turn))+.33*Math.sin(17*a+turn);
      const low=tilt*s+.011*c+.009*Math.sin(3*a+turn);
      const t=Math.min(j/steps,1);
      let w,d,y,light,dust;
      if(j<=steps){
        const pinch=smooth((t-.76)/.24);
        const hem=1-smooth(t*15);
        const fold=t-.17-.063*Math.cos(2*a+phase)-.039*Math.sin(4*a+turn);
        const sag=t-.41-.099*Math.sin(2*a+turn)-.055*c;
        const tuck=t-.69+.067*s-.036*Math.sin(4*a+phase);
        const crumple=(.009*bell(fold/.052)-.011*bell((fold-.064)/.031))*(.77+.26*Math.cos(3*a+turn))
          +(.007*bell(sag/.059)-.008*bell((sag+.051)/.033))*(.64+.36*c)
          -.008*bell(tuck/.038)+.007*bell((tuck+.056)/.052);
        const pucker=.005*Math.sin(5*a+turn+3*t)+.004*Math.sin(9*a+phase-4*t)
          +pleat*(.009*hem+.016*t**3);
        const bulge=crumple+pucker+(i===selvedge?.004:0);
        w=(.187-.019*t-.014*hem+bulge)*(1-pinch)+(.116+.002*pleat)*pinch;
        d=(.155-.021*t-.015*hem+bulge)*(1-pinch)+(.067+.002*pleat)*pinch;
        y=t*(waist+low*t);
        light=(.29+.83*smooth(t*9))*(1+17*bulge-.42*pinch);
        dust=.08+.08*Math.sin(5*a+16*t+turn)+(.47+.36*c)*(
          .51*bell(fold/.021)*(.51+.43*Math.sin(8*a+turn))
          +.39*bell(sag/.028)*(.5+.44*Math.cos(6*a+phase))
          +.62*bell((tuck+.05)/.017)*(.5+.4*Math.sin(9*a+phase)));
      }else{
        const [width,depth,rise,ruffle,gain]=cuff[j-steps-1];
        w=width+ruffle*pleat;d=depth+ruffle*pleat;
        y=waist+low+rise+ruffle*(.47*Math.sin(4*a+turn)+.42*pleat);
        light=gain*(1+.36*pleat);dust=.33+.17*Math.cos(7*a+phase);
      }
      // The sides compress against the next sack. A soft limit keeps the
      // cloth within its own half of the footprint without a flat cut.
      let dx=w*s*(1+.15*c*c)-side*.013*t*t;
      if(Math.abs(dx)>.173)dx=Math.sign(dx)*(.173+.022*Math.tanh((Math.abs(dx)-.173)/.022));
      const dz=d*c*(1+.12*s*s)-.016*t*t;
      light*=(1-.42*smooth((-side*dx-.13)/.07))*(1-.29*t**4*smooth((-pleat-.36)/.5));
      vertex(dx,y,dz,i/n,j/rows,light,dust);
      if(i<n&&j<rows){
        const k=j*stride+i;
        indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
      }
    }
    // Close the footprint and the dark slit inside the bunched mouth.
    const center=pos.length/3;
    vertex(0,0,0,.5,.1,.17,0);
    vertex(-side*.013,waist+.023,-.016,.5,.97,.09,0);
    for(let i=0;i<n;i++){
      const k=rows*stride+i;
      indices.push(center,i+1,i,center+1,k,k+1);
    }
    const body=new THREE.BufferGeometry();
    body.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    body.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    body.userData.roomRadiance=new Float32Array(shade);
    body.setIndex(indices);body.computeVertexNormals();
    const normal=body.attributes.normal;
    for(let j=0;j<=rows;j++){
      const i=j*stride;
      const v=new THREE.Vector3().fromBufferAttribute(normal,i)
        .add(new THREE.Vector3().fromBufferAttribute(normal,i+n)).normalize();
      for(const k of [i,i+n])normal.setXYZ(k,v.x,v.y,v.z);
    }
    put("vellaraDuck",body,"#fffbf2");

    // Loose weft hangs from interpolated points on the rolled hem.
    const at=(j,i)=>new THREE.Vector3().fromArray(pos,3*(j*stride+i));
    const fringe=[],fibres=[],fade=[];
    for(let i=0;i<n;i++){
      const a=at(steps+5,i),b=at(steps+5,i+1);
      for(let k=0;k<2;k++){
        const root=a.clone().lerp(b,(k+.12+.69*random())/2);
        const tip=root.clone();
        tip.y-=.004+.016*random()**2;
        tip.x+=.006*random()-.003;
        tip.z+=.002*(random()-.5);
        const end=root.clone().lerp(b,.22);
        fringe.push(...root.toArray(),...end.toArray(),...tip.toArray());
        fibres.push(.1,.26,.12,.26,.12,.31);
        fade.push(1.32,1.23,.67);
      }
    }
    const weft=new THREE.BufferGeometry();
    weft.setAttribute("position",new THREE.Float32BufferAttribute(fringe,3));
    weft.setAttribute("uv",new THREE.Float32BufferAttribute(fibres,2));
    weft.userData.hearthLight=fade;
    weft.computeVertexNormals();
    put("fabric",weft,"#ebd2aa");

    // Route the seam, two turns of cord and drooping ends over the actual
    // folds. The unprinted margin of the mill atlas supplies the fibres.
    function cord(points,radius,count,loop=false,tint="#b89361"){
      const line=new THREE.CatmullRomCurve3(points,loop);
      const g=new THREE.TubeGeometry(line,count,radius,6,loop);
      const tex=g.attributes.uv,light=g.userData.hearthLight=new Float32Array(tex.count);
      for(let i=0;i<tex.count;i++){
        const a=tex.getX(i),b=tex.getY(i);
        light[i]=.92+.26*Math.cos(tau*(count*a*.5+2*b));
        tex.setXY(i,(672+24*b)/1024,(119+297*a)/512);
      }
      put("vellaraForno",g,tint);
    }
    cord(Array.from({length:steps},(_,i)=>at(i+1,selvedge)),.0023,steps*2,false,"#ebcc9a");
    for(const dy of [-.002,.004]){
      const wrap=Array.from({length:n},(_,i)=>{
        const p=at(steps,i),a=tau*(i/n-.5);
        return p.add(new THREE.Vector3(.003*Math.sin(a),dy,.003*Math.cos(a)));
      });
      cord(wrap,.0035,n,true);
    }
    const k=n/2+(tall?-2:4),tie=at(steps,k);
    const over=(x,y,z)=>tie.clone().add(new THREE.Vector3(x,y,z));
    cord([over(-.011,.004,.006),over(-.006,-.007,.009),over(.007,-.006,.009),
      over(.011,.004,.006),over(.001,.007,.012),over(-.008,-.004,.012)],.004,18);
    for(const sign of [-1,1]){
      const path=[over(0,-.004,.011)];
      const length=sign===side?8:5;
      for(let j=1;j<=length;j++){
        const p=at(steps-j,k+sign*Math.min(tall?2:3,j));
        p.z+=.009+.003*Math.sin(j+phase);
        path.push(p);
      }
      cord(path,.003,length*3);
    }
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
