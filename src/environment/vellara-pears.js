// A local edition folded into the bottom of the greengrocer's crate.
// The same sheet shows through the slats and turns down over the front lip.
function vellaraGazette(g,w,h){
  const rand=rng32(751108),ink="#514639";
  g.save();
  g.scale(w/1024,h/1024);
  const line=(x,y,a,b,tone=ink)=>{g.fillStyle=tone;g.fillRect(x,y,a,b);};
  function type(text,x,y,size,width,face="bold",align="center"){
    g.font=face+" "+size+"px serif";g.fillStyle=ink;g.textAlign=align;
    g.fillText(text,x,y,width);
  }
  const paper=g.createRadialGradient(516,510,114,528,542,670);
  paper.addColorStop(0,"#f2e7ca");paper.addColorStop(.84,"#e2d0af");paper.addColorStop(1,"#ceb68c");
  line(0,0,1024,1024,paper);
  type("La Voce di Vellara",512,94,82,730);
  type("ANNO XI",105,54,23,140);type("N. 47",105,84,21,132,"italic");
  type("EDIZIONE",906,54,19,120);type("del mattino",906,84,22,132,"italic");
  line(40,109,944,4);line(40,116,944,1);
  type("Dalle coste del Baltico",272,163,38,448);
  type("Le rovine di Hammershus",272,194,23,446,"italic");
  type("Fumo sul fiume",754,163,39,450);
  type("Una fotografia dalle banchine",754,194,23,448,"italic");
  // Apply the two dated clippings to the paper before creases and wear.
  // Nibbles hold paper coverage, not sRGB. The white of a scan leaves
  // the underlying stock visible. No extra maps or deferred image loads.
  const plate=new Uint8Array(assetBytes("@@SALVO_ASSET:assets/props/vellara/press.r4@@"));
  const dark=[51,44,39];
  let at=0;
  for(const [centre,width,caption] of [[271,400,"Bornholm   ·   21 giugno 1925"],
      [747,340,"Belgrado   ·   3 novembre 1933"]]){
    const x=centre-width/2;
    const page=g.getImageData(x,216,width,348);
    const dst=page.data;
    for(let k=0;k<dst.length;k+=8){
      const value=plate[at++];
      for(let c=0;c<3;c++){
        const black=dark[c];
        dst[k+c]=black+(dst[k+c]-black)*(value>>4)/15;
        dst[k+c+4]=black+(dst[k+c+4]-black)*(value&15)/15;
      }
    }
    g.putImageData(page,x,216);
    type(caption,centre,588,20,422,"italic");
  }
  const copy=[
    "All’alba sono rientrate le barche della piccola pesca. Sul molo le famiglie hanno ritirato le reti e le ceste.",
    "La corsa delle sette è sospesa. I viaggiatori potranno chiedere informazioni alla biglietteria del porto.",
    "Sono terminati i lavori presso la vecchia torre. Le campane suoneranno di nuovo a mezzogiorno.",
    "Il mercato si terrà sotto i portici. Le merci arriveranno dalla strada del mulino prima del primo rintocco.",
    "Fino a domenica i carri dovranno passare per la porta di ponente. Rimane libero il vicolo dei tintori.",
    "Gli abitanti della piazza ringraziano gli artigiani per il restauro della vasca e dei mosaici."
  ];
  // Narrow columns and double rules remain legible even on the small
  // slivers of print under the fruit. Set the short edition on fixed lines.
  const lines=copy.map(t=>t.match(/.{1,29}(?:\s|$)/g));
  for(let i=0;i<4;i++){
    const start=42+238*i;
    if(i)line(start-8,605,1,190);
    let y=625;
    for(let j=0;j<2;j++){
      for(const row of lines[(2*i+j)%lines.length]){
        if(y<795)type(row,start,y,18,222,"normal","left");
        y+=19;
      }
      y+=7;
    }
    line(start,800,221,2);
    type(["NOTIZIE LOCALI","AL PORTO","CRONACA","IL MERCATO"][i],start+111,832,26,221);
    line(start,839,221,1);
    for(const [index,row] of lines[(i+1)%lines.length].entries()){
      type(row,start,860+index*19,18,222,"normal","left");
    }
  }
  line(42,971,937,2);
  type("TIPOGRAFIA DEL PORTO     •     VIA DEL MERCATO, 18     •     VELLARA",512,994,16,841);
  // The folded sheet catches light intermittently. Avoid a white rule
  // through either photograph. Stain the thumbed ends of the cuttings.
  for(const x of [260,507,762]){
    for(let y=0;y<1024;y+=4){
      const u=x+1.35*Math.sin(y*.016)+.6*rand();
      line(u,y,6,4,"#74432321");
      line(u+6,y,1+rand(),4,rand()<.28?"#fff7e515":"#fff7e545");
    }
  }
  for(const [x,y] of [[47,576],[472,210],[936,593],[530,253]]){
    const stain=g.createRadialGradient(x,y,4,x,y,67);
    stain.addColorStop(0,"#83503133");stain.addColorStop(1,"#75482b00");
    line(x-68,y-68,136,136,stain);
  }
  for(let j=0;j<20000;j++)line(rand()*1024,rand()*1024,
    .45+rand()**4*5,.4+rand()*1.3,j%3?"#6136151a":"#fff8de5c");
  g.restore();
}

// One 488 × 268 mm lug, centred over its two oak skids. Call the same
// generator when exporting vertex lighting and when drawing the room.
function vellaraPears(put,east){
  const {PI,cos,sin,abs}=Math,tau=PI*2;
  const rand=rng32(east?78271:104179),V=THREE.Vector3;
  const feet=[],deck=.021,liner=deck+.00032;

  // Draw a continuous grain around the slat, including the bevels. The
  // available spans are the unbroken cuts in the 16-row oak floor tile.
  const cuts=[[15,1110],[12,1440],[10,1330],[13,523],[11,1940],
    [8,1310],[6,1450],[4,1180],[3,942],[1,1040],[0,710],[2,1910],[9,1730]];
  let plank=east?5:0;
  function board(x,y,z,length,height,depth,pose,tint){
    const g=new THREE.BufferGeometry(),pos=[],uv=[],idx=[],shade=[];
    const n=Math.ceil(length/.024),r=.00155,edge=.0011;
    const [row,start]=cuts[plank++%cuts.length],phase=tau*rand();
    const cross=[];
    for(let side=0;side<4;side++){
      for(let j=0;j<3;j++){
        const a=(side+j/2)*PI/2;
        cross.push([(side===0||side===3?1:-1)*(height/2-r)+r*cos(a),
                    (side<2?1:-1)*(depth/2-r)+r*sin(a)]);
      }
    }
    cross.push(cross[0]);
    const arc=[0],count=cross.length;
    for(let j=1;j<count;j++)arc.push(arc[j-1]+Math.hypot(
      cross[j][0]-cross[j-1][0],cross[j][1]-cross[j-1][1]));
    const end=n+2;
    for(let i=0;i<=end;i++){
      const cap=i===0||i===end;
      const u=cap?length*(i/end-.5):(length-2*edge)*((i-1)/n-.5);
      const dent=.00082*Math.max(0,cos(67*u+phase))**9;
      for(let j=0;j<count;j++){
        const [a,b]=cross[j];
        const wear=cap?edge:((j%3===1&&a>0)?dent:0);
        pos.push(u,a-Math.sign(a)*wear,b-Math.sign(b)*wear);
        uv.push((start+u*1100)/1280,(row+.5+.77*(arc[j]/arc.at(-1)-.5))/16);
        shade.push(cap?.81:j%3===1?1.15+.16*sin(57*u+phase):.985);
        if(!j)continue;
        const k=i*count+j;
        if(i)idx.push(k-count-1,k-count,k,k,k-1,k-count-1);
      }
    }
    for(const side of [-1,1]){
      const at=side===1?end*count:0,k=pos.length/3;
      pos.push(side*length/2,0,0);uv.push(.5,.5);shade.push(.86);
      for(let j=0;j<count-1;j++){
        const p=3*(at+j);
        pos.push(...pos.slice(p,p+3));
        uv.push(.5+pos[p+1],.5+pos[p+2]);shade.push(.69);
        if(j)idx.push(k,k+j+(side<0?1:0),k+j+(side>0?1:0));
      }
      idx.push(k,k+(side>0?count-1:1),k+(side<0?count-1:1));
    }
    g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    g.userData.hearthLight=shade;
    put("vellaraBoards",g,x,y,z,tint,pose);
  }
  const crosswise={ry:PI/2},post={rz:PI/2};
  const grain=east?"#f1ccad":"#ffe0b8";
  for(const sign of [-1,1]){
    const x=sign*.217;
    board(x,.006,0,.252,.012,.036,crosswise,"#d1ad91");
    feet.push({x,z:0,w:.036,d:.252});
  }
  for(let j=-2;j<=2;j++)board(0,.0165,.0505*j,.488,.009,.05,{},grain);
  for(const sign of [-1,1]){
    for(const side of [-1,1])board(sign*.225,.086,side*.117,.13,.018,.018,post,grain);
    for(const y of [.033,.085])board(0,y,sign*.13,.488,.039,.008,{},y<.04?"#e4c393":grain);
    for(const y of [.037,.075,.134])board(sign*.239,y,0,.252,.032,.010,crosswise,grain);
    for(const side of [-1,1]){
      // Blued tacks sunk into the four uprights. The cover disc sits
      // just above the grain while the broad bevel stays flush.
      for(const y of [.032,.089])tack(.225*sign,y,.134*side,{ry:side===1?0:PI});
      for(const y of [.038,.074,.134])tack(.244*sign,y,.117*side,{ry:sign*PI/2});
    }
  }
  function tack(x,y,z,o){
    const g=new THREE.CircleGeometry(.0035+rand()*.0008,9);
    g.attributes.position.setZ(0,.0016);g.computeVertexNormals();
    put("metal",g,x,y,z,rand()<.45?"#665243":"#554334",o);
  }


  // Fold one broadsheet over the lip. The creases follow the sheet around
  // the bends and die away where the fruit presses it flat. Measure UVs on
  // each strip so the print doesn't stretch around the roll.
  const cols=52,path=(s)=>{
    const u=east?1-s:s,phi=tau*u;
    const wrinkle=sin(9*phi)+.43*sin(19*phi-.8)+.52*sin(4*phi);
    const fold=.5+.5*cos(3*phi-.84);
    const back=.141+.019*sin(2*phi)+.012*fold+.0023*wrinkle;
    const lip=.10525+.008*fold**5+.00045*abs(wrinkle);
    const flap=(.032+.026*cos(phi-1.74)+.009*fold+.002*wrinkle);
    const inner=.119+.0015*wrinkle;
    const side=[
      [-inner+.003*wrinkle,back],[-inner+.002*wrinkle,back*.65+.039],
      [-inner,.105],[-inner-.0009*wrinkle,.086],
      [-inner,.057],[-.117,.033],[-.114,.025],
      [-.108,liner],[-.088,liner],[-.05,liner],[0,liner],
      [.05,liner],[.088,liner],[.108,liner],[.114,.025],
      [.117,.033],[inner,.058],[inner,.089],[inner,.099],
      [.122,lip-.002],[.125,lip],[.131,lip+.00064],[.135,lip],
      [.137,lip-.0013],[.138,lip-.004],
      [.138+.0008*wrinkle,lip-.004-.6*flap],
      [.139+.0015*wrinkle,lip-.004-flap]
    ];
    const x=(s-.5)*.416,points=side.map(([z,y],j)=>new V(
      x+.0013*sin(6*phi+j*.47)+.0034*sin(j*.32+phi*2),y,z));
    return points;
  };
  const rows=path(0).length-1,stride=cols+1;
  const sheet=new THREE.PlaneGeometry(1,1,cols,rows),shade=[];
  for(let i=0;i<=cols;i++){
    const strip=path(i/cols);
    const arc=[0];
    for(let j=0;j<=rows;j++){
      const p=strip[j],k=j*stride+i;
      if(j)arc.push(arc[j-1]+p.distanceTo(strip[j-1]));
      sheet.attributes.position.setXYZ(k,p.x,p.y,p.z);
      shade[k]=Math.min(1,.51+p.y*4.5);
    }
    // Fit the full edition, including the printer's line on the flap.
    for(let j=0;j<=rows;j++)sheet.attributes.uv.setXY(j*stride+i,i/cols,1-arc[j]/arc[rows]);
  }
  sheet.computeVertexNormals();sheet.userData.hearthLight=shade;
  const back=sheet.clone(),indices=back.index.array;
  for(let i=0;i<indices.length;i+=3){
    const k=indices[i];indices[i]=indices[i+1];indices[i+1]=k;
  }
  back.computeVertexNormals();
  put("vellaraGazette",sheet,0,0,0,"#fff5df");
  put("vellaraGazette",back,0,0,0,"#e4ccb4");

  // Blushed pear quadrant of the counter atlas. Local latitude rings bend
  // around an asymmetric neck, with lobes at the blossom and stem ends.
  const contour=new THREE.CatmullRomCurve3([
    [0,-.855],[.22,-.93],[.55,-.88],[.84,-.64],[1,-.26],[.94,.17],
    [.77,.47],[.583,.78],[.46,1.11],[.39,1.39],[.254,1.55],[.12,1.58],[0,1.55]
  ].map(([r,h])=>new V(r,h,0)));
  const glazes=["#fff5a7","#f2eca4","#ffe38c","#eeffbd","#ffe9a1"];
  function pear(id,x,y,z,r,rx,ry,rz,leaf=false){
    const rnd=rng32((east?32491:87211)+id*13),phase=rnd()*tau;
    const bend=.127+.123*rnd(),height=r*(.923+.158*rnd());
    const top=id>=8,n=top?28:22,m=top?24:18,stride=n+1;
    const pos=[],uv=[],ao=[],faces=[];
    for(let j=0;j<=m;j++){
      const v=j/m,c=contour.getPoint(v);
      for(let i=0;i<=n;i++){
        const u=i/n,a=tau*u,lobe=cos(5*a+.55*v+phase);
        const w=c.x*(1+.013*lobe+.019*sin(3*a+.5*phase)+.009*cos(2*a+phase));
        pos.push(r*(sin(a)*w+bend*v**4),height*(c.y+c.x*(.018*lobe+.029*cos(a+.8))),r*cos(a)*w);
        // Flip the cheek on alternate fruit. Keep the silhouette and the
        // three measured support points of each loose pear fixed in place.
        const across=(id+Number(east))%2?1-u:u;
        const lat=v+.034*sin(PI*v)*cos(phase+a);
        uv.push(.504+.492*across,.01+.48*lat);
        ao.push((.46+.54*Math.min(1,1.85*v))*(1-.48*v**12));
        if(!j||!i)continue;
        const k=j*stride+i;
        if(j>1)faces.push(k-stride-1,k-stride,k);
        if(j<m)faces.push(k,k-1,k-stride-1);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(faces);g.computeVertexNormals();g.userData.hearthLight=ao;
    const normals=g.attributes.normal;
    for(let j=1;j<m;j++){
      const k=j*stride,p=new V().fromBufferAttribute(normals,k)
        .add(new V().fromBufferAttribute(normals,k+n)).normalize();
      for(const h of [k,k+n])normals.setXYZ(h,p.x,p.y,p.z);
    }
    for(let i=0;i<=n;i++){
      normals.setXYZ(i,0,-1,0);normals.setXYZ(i+m*stride,0,1,0);
    }
    const pose={rx,ry,rz};
    if(!top){
      const v=new V(),euler=new THREE.Euler(rx,ry,rz,"YXZ");
      let low=Infinity;
      for(let i=0;i<pos.length;i+=3)low=Math.min(low,v.fromArray(pos,i).applyEuler(euler).y);
      y=liner-low;
    }
    put("counterSkin",g,x,y,z,glazes[Math.floor(glazes.length*rnd())],pose);
    const twig=new THREE.CatmullRomCurve3([
      new V(bend*r,1.52*height,0),
      new V(bend*r+.0015,1.55*height+.007,.001),
      new V(bend*r+.007,1.55*height+.016+.005*rnd(),-.001)
    ]);
    const stalk=new THREE.TubeGeometry(twig,6,.00145,7,false);
    put("plain",stalk,x,y,z,"#614327",pose);
    if(leaf){
      const sprig=new THREE.PlaneGeometry(1,1,8,12),base=twig.getPoint(.74);
      for(let i=0;i<sprig.attributes.position.count;i++){
        const u=sprig.attributes.uv.getX(i)*2-1,t=sprig.attributes.uv.getY(i);
        const w=.00035+.012*sin(PI*t)**.84;
        sprig.attributes.position.setXYZ(i,
          base.x+t*.052,base.y+.014*sin(t*PI)-.007*t+w*(.29*u*u+.25*u*cos(5*t)),
          base.z+w*u+.006*sin(t*PI));
      }
      sprig.computeVertexNormals();
      put("counterLeaf",sprig,x,y,z,leaf<0?"#9fad51":"#b1c055",pose);
    }
  }

  // A bed of upright fruit, stems splayed away from the centre of the lug.
  const layout=rng32(east?9388:14171);
  for(let i=0;i<8;i++){
    const side=i<4?-1:1;
    pear(i,(i%4-1.5)*.097+.005*(layout()-.5),0,
      side*(.048+.004*layout()),.041+.003*layout(),
      side*(.17+.15*layout()),layout()*1.24-.62,layout()*.31-.155);
  }
  // Upper poses were settled against three supporting skins per pear, to
  // 0.01 mm. test_vellara_pears.cjs verifies the projected face contacts.
  const upper=east?
      [[-.096674,.112832,-.000479,.044,.39,.69,.06],
       [.002074,.112368,.000811,.044,-.48,-.39,.07],
       [.095727,.108371,.003475,.042,.26,-.93,.22]]:
      [[-.103099,.114315,.009091,.042,-.57,-.29,.11],
       [-.000194,.111375,.002602,.044,.54,.09,-.15],
       [.099043,.113710,-.000687,.043,-.43,-.81,.22]];
  upper.forEach((pose,i)=>pear(8+i,...pose,i===1?0:i-1));
  return feet;
}
