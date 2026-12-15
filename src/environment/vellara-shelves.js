// The wall stays visible between the goods and behind the shelf ends.
// Mount each rack, including its merchandise, to one physical masonry pier.
const vellaraShopShelves=(()=>{
  const brass="#cc9950",iron="#43382f",oak="#ecddc6";
  const bookCloth=["#893c2b","#81502d","#485a41","#71553f","#345057","#71363b"];
  const shelfKeys=["shelfSkin","shelfReed","shelfLeaf"];
  const dough=[];
  let fastener,spine,parcel,tie,seal;

  // The same fruit roll used by the open stalls can put a leaf through a
  // slat. Curl just the flexible tips over the wood, in the shelf's frame.
  // The last 6 mm bend smoothly toward the stop. Transform the normal by
  // the inverse slope so the folded edge catches the light.
  const back=.014,front=.218,stepDepth=.072,stepHalf=.031;
  function tuckLeaves(batch,first,f,y,rear,centre,half){
    const {position:p,normal:n}=batch.data;
    const axis=f.nx?0:2,sign=f.nx||f.nz,wall=f.nx?f.cx:f.cz;
    const low=wall+sign*(rear?back+.007:stepDepth+stepHalf);
    const high=wall+sign*(front-.007);
    function fold(i,dir,edge){
      const gap=dir*(p[i]-edge);
      if(gap>=.006)return;
      const t=.006/(.012-gap);
      p[i]=edge+dir*.006*t;
      n[i]/=t*t;
    }
    for(let j=first*3;j<batch.count*3;j+=3){
      fold(j+1,1,y);
      fold(j+axis,sign,low);
      fold(j+axis,-sign,high);
      fold(j+2-axis,1,centre-half);
      fold(j+2-axis,-1,centre+half);
      const d=Math.hypot(n[j],n[j+1],n[j+2]);
      for(let k=j;k<j+3;k++)n[k]/=d;
    }
  }

  // Stalls flush and cull their own market batches independently. Share
  // the maps but keep the wall-mounted fruit in the normal collapse pass.
  function produce(f,u,y,rear,seed,kind,centre,half){
    for(const key of shelfKeys)BK[key]??=new Batch();
    const [x,z]=fpoint(f,u,rear?stepDepth:.156),first=BK.shelfLeaf.count;
    MarketProduce.fruit(x,y,z,.036,seed,kind,[],{},true,shelfKeys);
    if(BK.shelfLeaf.count>first)tuckLeaves(BK.shelfLeaf,first,f,y,rear,centre,half);
    if(MAT.shelfSkin)return;
    for(const k of shelfKeys){
      const {map,normalMap,roughnessMap,roughness,side}=MAT[k.replace("shelf","market")];
      const mat=MAT[k]=std({map,normalMap,roughnessMap,roughness,side});
      SHARED_MATS.add(mat);
    }
  }

  // A flour-dusted split follows the cut in the crust. The base is flat
  // for upright batons. Shorter round loaves rise from a wider heel.
  function loaf(style){
    if(dough[style])return dough[style];
    const g=new THREE.CylinderGeometry(1,1,1,12,19);
    const {position:p}=g.attributes,light=g.userData.hearthLight=new Float32Array(p.count);
    const score=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
    g.setAttribute("uv2",score);
    const round=style===0,country=style===3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),t=p.getY(i)+.5;
      const dome=Math.sin(.021+3.11*t)**(round?.47:.31);
      const shoulder=Math.max(dome,(round?.64:.44)*(1-t));
      const cut=round?t-.59+.34*x:t*(country?4.3:3.4)+.46*x+.062*style;
      const dist=round?Math.abs(cut):Math.abs(cut-Math.round(cut));
      const gap=z>0&&t>.12&&t<.94?Math.exp(-((dist/(round?.083:.126))**2))*z:0;
      const lip=Math.exp(-((gap-.36)**2)*41);
      const r=shoulder*(1-.159*gap+.073*lip+.037*Math.sin(14*t+2*x+style));
      if(country)p.setXYZ(i,t-.5,Math.max(0,.61-x*r),z*r);
      else p.setXYZ(i,x*r+(round?0:(style===1?-1:1)*2.13*t),t,z*r);
      light[i]=(.54+.57*Math.sqrt(t))*(1-.33*lip);
      score.setXY(i,gap,Math.max(0,z)*(1-.73*lip));
    }
    g.computeVertexNormals();
    return dough[style]=g;
  }

  function display(f,u,w,id,rand){
    vellaraBoards();
    const paint=RIVIERA_SHOPS[id][2],edge=mixHex(paint,"#d5bd8f",.35);
    const add=(m,g,x,y,z,c,o)=>fput(m,g,f,u+x,y,z,c,o);
    const box=(m,x,y,z,W,H,D,c)=>fbox(m,f,u+x,y,z,W,H,D,c,{stretch:true});
    const bolt=(x,y,z)=>add("metal",fastener??=new THREE.CylinderGeometry(.009,.009,.005,7),
      x,y,z,brass,{rx:Math.PI/2});
    function board(x,y,z,W,H,D,tint=oak){
      // Select one course from the local oak atlas. Light falls off toward
      // the wall and below the rolled front lip of the shelf above.
      const g=new THREE.BoxGeometry(W,H,D),{uv,position:p,normal:n}=g.attributes;
      const ao=g.userData.hearthLight=new Float32Array(p.count),row=rand()*16|0;
      for(let i=0;i<p.count;i++){
        const along=Math.abs(n.getY(i))>.5?p.getZ(i)/D:p.getY(i)/H;
        uv.setXY(i,(p.getX(i)+x)*.69+row*.33,(row+.5+.85*along)/16);
        ao[i]=(p.getZ(i)<0?.59:1.12)*(n.getY(i)<-.5?.49:1);
      }
      add("vellaraBoards",g,x,y,z,tint);
    }

    // Narrow cedar trays allow daylight through their lower rail.
    function crate(x,y,width,tall=false){
      const half=width*.5-.012,h=tall?.172:.098;
      for(const s of [-1,1]){
        box("valeTimber",x+s*half,y+h*.5,(front+back)/2,.018,h,front-back-.01,"#d6b08a");
        bolt(x+s*half,y+.041,front+.008);
        if(tall)bolt(x+s*half,y+.134,front+.008);
      }
      board(x,y+.041,front,width,.026,.014);
      if(tall)board(x,y+.134,front,width,.043,.014,"#daa168");
      board(x,y+.078,back,width,.029,.014,"#c79a6e");
    }
    // Tied wax-paper packets with a pleated, flared neck. The pressed
    // seal is set into the crease at the front of the knot.
    function flour(x,y,width){
      if(!parcel){
        parcel=new THREE.CylinderGeometry(1,1,1,12,8);
        const p=parcel.attributes.position;
        const gain=parcel.userData.hearthLight=new Float32Array(p.count);
        const folds=[.72,.96,1,.94,.85,.63,.27,.58,.78];
        for(let i=0;i<p.count;i++){
          const a=p.getX(i),b=p.getZ(i),t=p.getY(i)+.5;
          const pleat=Math.cos(6*Math.atan2(a,b)),k=folds[Math.round(t*8)]*(1+.119*pleat*t);
          p.setXYZ(i,k*a+.1*t,t+.034*t*t*pleat,k*b);
          gain[i]=(.54+.55*Math.min(1,5*t))*(1+.26*pleat*t);
        }
        parcel.computeVertexNormals();
        tie=new THREE.CylinderGeometry(.027,.029,.011,10);
        seal=new THREE.CylinderGeometry(.016,.016,.008,10);
      }
      const n=Math.max(1,Math.floor(width/.161));
      for(let i=0;i<n;i++){
        const dx=x+(i+.5-n*.5)*width/n,h=.198+.057*rand(),z=.107+.018*rand();
        add("fabric",parcel,dx,y,z,i%2?"#dfbb85":"#f2e3b3",{sx:.068,sy:h,sz:.061});
        add("fabric",tie,dx+.005,y+h*.75,z,"#865533");
        add("plain",seal,dx+.005,y+h*.75,z+.029,"#8a3527",{rx:Math.PI/2});
      }
    }
    // Striped linen under the country bread. Fold the leading edge over
    // the shelf nose, above the iron bracket and inside the 23 cm limit.
    function cloth(x,y,width){
      const fold=[[.024,.002],[.173,.002],[.21,.003],[.22,0],[.224,-.023],[.224,-.053],[.223,-.094],[.22,-.126]];
      const g=new THREE.PlaneGeometry(1,1,24,fold.length-1),p=g.attributes.position;
      const light=g.userData.roomRadiance=new Float32Array(p.count*3);
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),j=i%25,k=i/25|0,[z,h]=fold[k],t=k/(fold.length-1);
        const crease=Math.cos(33*a+2*t)+.36*Math.sin(a*47-3*t);
        p.setXYZ(i,a*width,h+.008*t**3*crease,z+.0021*t*crease);
        const stripe=[2,4,20,22].includes(j),v=(.96+.11*crease)*(k===6?.73:1);
        light.set([v,stripe?.085*v:v,stripe?.05*v:v],3*i);
      }
      g.computeVertexNormals();
      add("fabric",g,x,y,0,"#eddfbe");
    }
    function bakery(x,y,width,type,sparse){
      if(type==="flour")return flour(x,y,width);
      if(type==="jars")return bottles(x,y,width,true);
      vellaraCrust();
      const country=type==="country",tall=type==="batons";
      if(country)cloth(x,y,width*.94);
      else crate(x,y,width,tall);
      const usable=width-(tall?.139:.057);
      const n=Math.max(1,Math.floor(usable/(country?.278:tall?.096:.163)));
      const step=usable/n,lean=rand()<.5?-1:1;
      const start=sparse&&lean<0?n-1:0;
      for(let i=start;i<(sparse?start+1:n);i++){
        const dx=x+step*(i+.5-n*.5)-(tall?.042*lean:0);
        const style=country?3:tall?(lean<0?1:2):0;
        const toast=["#fff8eb","#f8e4cd","#fffdf8","#e9cdb3"][rand()*4|0];
        const sx=country?Math.min(step-.018,.341):tall?.041:.073;
        const sy=country?.079:tall?.272+.074*rand():.118+.044*rand();
        add("vellaraCrust",loaf(style),dx,y+(country?.002:0),.115+.014*rand(),toast,
          {sx,sy,sz:tall?.05:.069,ry:(rand()-.5)*(country?.092:.24)});
      }
    }
    function bottles(x,y,width,jar){
      const colors=jar?["#233731","#9b5925","#676b3b","#a26129"]:["#693224","#46411f","#6f301f","#233731"];
      const choice=rand()*4|0,n=Math.max(1,Math.floor((width-.043)/(jar?.127:.114)));
      const step=(width-.043)/n;
      for(let i=0;i<n;i++){
        if(i&&i<n-1&&rand()<.23)continue;
        const dx=x+(i+.5-n*.5)*step;
        // Well Street sells the same MINERALE glass as the water counter.
        const tint=id===4?"#233731":colors[(choice+Math.floor(i/3))%4];
        vellaraStock(add,dx,y,.121+.029*(rand()-.5),jar?"jar":"bottle",tint,rand);
      }
    }
    function tailoring(x,y,width,reels){
      const n=Math.max(1,Math.floor((width-.04)/.112)),step=(width-.04)/n;
      for(let i=0;i<n;i++){
        const dx=x+(i+.5-n*.5)*step,z=.126+.026*(rand()-.5),ink=rand()*6|0;
        if(reels){
          vellaraBobbin(f,u+dx,y,z,bookCloth[ink]);
          continue;
        }
        // Alternate the short maple bobbins with upright rolls cut from
        // the six actual swatches in the tailoring workshop.
        const h=.242+.083*rand();
        const cloth=tailorPrint(new THREE.CylinderGeometry(.045,.045,h,16,1,true),ink);
        add("vellaraTailorPrint",cloth,dx,y+h*.5,z,"#fff7de",{ry:rand()});
        add("wood",new THREE.RingGeometry(.012,.045,16),dx,y+h,z,"#dac59c",{rx:-Math.PI/2});
        add("plain",new THREE.CircleGeometry(.012,16),dx,y+h-.002,z,"#492f1a",{rx:-Math.PI/2});
      }
    }
    function books(x,y,width,stack){
      // Keep the edition count and seed sequence. The extra shelf in a
      // bookcase brings the diagonal stays down to the last books' height.
      const n=Math.max(1,Math.floor((width-.021)/.058));
      const scale=(w-.328)/(w-.147);
      x*=scale;width*=scale;
      if(stack){
        const n=4+(rand()*3|0);
        for(let k=0;k<n;k++){
          const dx=x+.013*(rand()-.5),v=y+k*.042,W=width*(.79+.13*rand());
          const cover=bookCloth[rand()*bookCloth.length|0];
          box("plain",dx,v+.021,.117,W-.009,.034,.143,"#ddcba2");
          for(const d of [.002,.04])box("fabric",dx,v+d,.117,W,.004,.155,cover);
          box("fabric",dx-W*.5+.004,v+.021,.117,.008,.042,.154,cover);
          if(k===2)box("fabric",dx+.037,v+.022,.194,.021,.037,.006,"#93332a");
        }
        return;
      }
      // Half-round buckram spines and gilt raised bands in front of a
      // recessed page block. Each volume has its own head and tail.
      spine??=new THREE.CylinderGeometry(1,1,1,8,1,false,-Math.PI/2,Math.PI);
      const step=(width-.021)/n;
      for(let k=0;k<n;k++){
        const dx=x+(k+.5-n*.5)*step,h=.183+.101*rand(),z=.174-.019*rand();
        const c=bookCloth[rand()*bookCloth.length|0],r=Math.min(.034,step*.46);
        box("plain",dx,y+h*.49,z-.063,2*r-.006,h*.98,.126,"#dccba8");
        for(const side of [-1,1])box("fabric",dx+side*(r-.0015),y+h/2,z-.065,.003,h,.13,c);
        add("fabric",spine,dx,y+h/2,z,c,{sx:r,sy:h,sz:.017});
        for(const v of [.026,h-.047])
          add("metal",spine,dx,y+v,z,brass,{sx:r+.0007,sy:.004,sz:.018});
      }
    }

    const side=w/2-.044,rows=id===3?4:3,bottled=id===1||id===4;
    if(id===5)vellaraTailorMaterials();
    const start=.806,top=2.276,pitch=(top-start)/rows;
    // Bakes arrive in batches. Move whole courses to different heights
    // and use wider trays for country loaves than for jars and flour.
    const menu=id===0?[
      {rise:.536,goods:["rounds","batons","batons"]},
      {rise:.434,goods:["flour","rounds","jars"]},
      {rise:.5,goods:["country","batons"]}
    ]:null;
    if(menu){
      const shuffle=a=>{
        for(let k=a.length-1;k>0;k--){
          const j=rand()*(k+1)|0;
          [a[k],a[j]]=[a[j],a[k]];
        }
      };
      shuffle(menu);
      const pending=rand()<.64?rand()*3|0:-1;
      let base=start;
      for(const [i,line] of menu.entries()){
        shuffle(line.goods);
        line.height=base;base+=line.rise;
        const widths=line.goods.map(k=>({batons:1,rounds:.87,flour:.83,country:1.39,jars:.73}[k])*(.86+.29*rand()));
        const unit=(w-.147)/widths.reduce((a,b)=>a+b);
        let left=-(w-.147)*.5;
        const sparse=pending===i?line.goods.findIndex(k=>k==="rounds"||k==="batons"):-1;
        line.trays=widths.map((k,j)=>{
          const span=unit*k;left+=span;
          return [left-span*.5,span-.018,line.goods[j],sparse===j];
        });
      }
    }
    const cells=Math.max(1,Math.floor((w-.147)/.504));
    const span=(w-.147)/cells;
    for(const s of [-1,1]){
      box("valeTimber",s*side,1.49,.021,.084,1.631,.046,paint);
      box("valeTimber",s*side,1.49,.119,.043,1.593,.157,paint);
      box("valeTimber",s*side,1.49,.199,.033,1.565,.009,edge);
      for(const h of [.749,2.244])bolt(s*side,h,.205);
    }
    for(let row=0;row<=rows;row++){
      const y=menu?.[row]?.height??start+row*pitch;
      board(0,y-.021,.12,w-.018,.042,.191);
      box("valeTimber",0,y-.035,.216,w,.019,.011,paint);
      for(const s of [-1,1]){
        const x=s*(side-.095);
        box("metal",x,y-.048,.105,.026,.012,.196,iron);
        fbox("metal",f,u+x,y-.093,.103,.019,.014,.161,iron,{rx:-.565});
        box("metal",x,y-.102,.014,.044,.117,.033,iron);
        bolt(x,y-.127,.033);
      }
      if(row===rows)break;
      if(menu){
        for(const [x,width,type,sparse] of menu[row].trays)bakery(x,y,width,type,sparse);
        continue;
      }
      for(let j=0;j<cells;j++){
        const x=span*(j+.5-cells*.5),width=span-.013;
        if(id===3){books(x,y,width,(row+j)%4===1);continue;}
        if(id===5){tailoring(x,y,width,(row+j)%2);continue;}
        const jar=id===2&&row===2;
        if(!jar&&!bottled)crate(x,y,width);
        if(bottled||jar)bottles(x,y,width,jar);
        else{
          const kind=["apple","lemon","citrus"][(row+j)%3];
          const n=Math.floor((width-.055)/.091),step=(width-.055)/n;
          const [cx,cz]=fpoint(f,u+x,0);
          // The staggered row rests on a wooden riser behind the rail.
          board(x,y+.031,stepDepth,width-.045,.062,2*stepHalf,"#bb8e69");
          for(const rear of [0,1])for(let k=0;k<n-rear;k++){
            const dx=(k+.5-(n-rear)*.5)*step;
            produce(f,u+x+dx,y+rear*.062,rear,rand()*4294967296>>>0,kind,f.nx?cz:cx,width*.5-.021);
          }
        }
      }
      if(bottled){
        // Restrained by a narrow brass rail below the bottle labels.
        box("metal",0,y+.039,.196,w-.08,.011,.014,brass);
        for(const s of [-1,1])bolt(s*side,y+.039,.205);
      }
    }
    box("valeTimber",0,top+.031,.117,w,.062,.219,paint);
    board(0,top+.071,.117,w,.019,.223);
  }
  return function vellaraShopShelves(f,u,w,id){
    if(MAPID!==0||Batch.omit)return;
    const [x,z]=fpoint(f,u,-.067),seed=hash3(x,id,z,9241)*4294967296>>>0;
    const owner=CUR_BID||FerroOwners.at(x,1.41,z);
    FerroOwners.withId(owner,()=>display(f,u,w,id,rng32(seed)));
  };
})();
