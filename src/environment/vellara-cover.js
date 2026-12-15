// The market's stone parapets, timber cases and wine casks. All vertices
// stay within the original native boxes, including fittings and labels.
// Keep the current batch owner. The same kinds have different owners in
// other districts, where the normal shippingCase and barrel still apply.
const {vellaraCover,vellaraCaskSeal}=(()=>{
  // Six faces, twelve arrises, eight worn corners. Independent corner cuts
  // leave the bearing planes true while breaking up the hard silhouette.
  function dressed(w,h,d,cut,rand,stone=false){
    const xyz=[],uv=[],indices=[],shade=[];
    const half=[w/2,h/2,d/2],u0=rand(),v0=rand(),repeat=stone?2.35:1.04;
    const points=[];
    for(let i=0;i<8;i++){
      const chip=stone&&rand()<.085;
      const r=cut*(chip?2.4:.67+rand()*.68);
      const inset=half.map(a=>Math.min(.67*a,r*(.69+.62*rand())));
      points.push(half.map((_,axis)=>half.map((a,j)=>
        (i>>j&1?1:-1)*(a-(axis===j?0:inset[j])))));
    }
    function panel(vertices,tone){
      const [a,b,c]=vertices;
      const normal=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a))
        .cross(new THREE.Vector3().fromArray(c).sub(new THREE.Vector3().fromArray(a)));
      if(normal.dot(new THREE.Vector3().fromArray(a))<0)vertices.reverse();
      const nx=Math.abs(normal.x),ny=Math.abs(normal.y),nz=Math.abs(normal.z);
      const start=xyz.length/3;
      for(const [x,y,z] of vertices){
        xyz.push(x,y,z);
        // Long grain follows local +X. Project crosscut ends on ZY.
        uv.push(u0+(nx>Math.max(ny,nz)?z:x)/repeat,v0+(ny>Math.max(nx,nz)?z:y)/repeat);
        const k=tone*(stone?(y<0?.83:1):nx>Math.max(ny,nz)?.72:1);
        shade.push(k,k,k);
      }
      indices.push(start,start+1,start+2);
      if(vertices.length===4)indices.push(start,start+2,start+3);
    }
    for(let a=0;a<3;a++){
      const b=(a+1)%3,c=(a+2)%3;
      for(const side of [0,1<<a]){
        panel([side,side|1<<b,side|1<<b|1<<c,side|1<<c].map(i=>points[i][a]),1);
        for(const j of [0,1<<b]){
          const p=points[side|j],q=points[side|j|1<<c];
          panel([p[a],q[a],q[b],p[b]],1.06+rand()*.09);
        }
      }
    }
    for(const corner of points)panel(corner,1.17);
    const g=new THREE.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.userData.roomRadiance=shade;
    g.computeVertexNormals();
    return g;
  }

  function parapet(b,rand){
    // Reuse the district's eroded plaster scan. Sampling a different
    // patch per block avoids baked joints fighting the real mortar.
    stockSurface('vellaraAshlar',OASIS_DATA.rough_plaster_broken_diff,
      OASIS_DATA.rough_plaster_broken_nor_gl,[2.08,2.75,4.49],.58,.95);
    const across=b.w>b.d,L=across?b.w:b.d,T=across?b.d:b.w,H=b.h-b.y0;
    const cap=.129,lip=.042,rise=(H-cap-lip)/4;
    const faces=['#e2c9ad','#decbb3','#dcc7aa','#d1bda7','#cfb596','#e8d7c0'];
    // Inset lime pointing visible between stones and under the drip.
    box('vellaraAshlar',b.w-.071,H-.048,b.d-.071,b.cx,b.y0+(H-.048)/2,b.cz,
      '#a3937e',{tu:1.37,ao:true});
    function course(row,y,height,thick,spacing){
      const top=row===5;
      let a=-L/2;
      while(a<L/2-.001){
        const first=a===-L/2;
        const len=spacing*(first&&row%2?.59:.89+.24*rand());
        const last=L/2-a-len<spacing*.54;
        const end=last?L/2:a+len;
        const setback=top?0:.021;
        const left=a+(first?setback:.004),right=end-(last?setback:.004);
        const u=(left+right)/2;
        const width=thick-(top?0:rand()*.007);
        const g=dressed(right-left,height,width,top?.012:.0085,rand,true);
        const shade=g.userData.roomRadiance,P=g.attributes.position;
        const damp=.64+rand()*.21;
        for(let i=0;i<P.count;i++){
          const above=P.getY(i)>0;
          const ao=row===0&&!above?damp:row===4?.69:row===3&&above?.83:1;
          const k=ao*AOF(y+P.getY(i));
          shade[3*i]*=k*(row===0&&!above?.78:1);
          shade[3*i+1]*=k;
          shade[3*i+2]*=k;
        }
        const tint=top?'#eee1cf':row===4?'#cab497':faces[Math.floor(rand()*faces.length)];
        put('vellaraAshlar',g,b.cx+(across?u:0),y,b.cz+(across?0:u),tint,{ry:across?0:-Math.PI/2});
        a=end;
      }
    }
    for(let i=0;i<4;i++)course(i,b.y0+rise*(i+.5),rise-.009,T-(i?.046:.027),.455);
    course(4,b.h-cap-lip/2,lip-.006,T-.018,.72);
    course(5,b.h-cap/2,cap,T,.76);
  }

  // A torn produce docket and three dry-brush stamps in a shared cutout
  // atlas. Alpha testing keeps the lettering on the opaque depth pass.
  function tradeInk(){
    if(MAT.vellaraTrade)return;
    const map=canvasTex(1024,512,g=>{
      const rand=rng32(375);
      g.scale(2,2);
      g.textAlign='center';
      function line(s,x,y,size,c){
        g.fillStyle=c;g.font='bold '+size+'px serif';g.fillText(s,x,y,226);
      }
      g.fillStyle='#e9d5ac';g.fillRect(6,7,244,114);
      g.fillStyle='#883926';g.fillRect(14,14,228,48);
      line('ARANCE',128,52,45,'#fff3c8');
      line('MERCATO  •  VELLARA',128,88,19,'#342b20');
      line('CASSA    N°   048',128,112,17,'#674920');
      line('PIER 07',384,79,65,'#fff6dc');
      line('V E L L A R A',384,111,22,'#fff6dc');
      line('CANTINA',128,193,42,'#fff6dc');
      line('VELLARA   •   1926',128,224,22,'#fff6dc');
      for(const x of [338,430]){
        g.fillStyle='#fff6dc';g.fillRect(x-9,171,18,48);
        g.beginPath();g.moveTo(x-31,180);g.lineTo(x,142);g.lineTo(x+31,180);g.fill();
      }
      g.fillRect(305,225,158,8);
      for(let i=0;i<4800;i++)g.clearRect(rand()*512,rand()*256,.6+13*rand()**4,.6+rand()*2);
      for(let i=0;i<2300;i++)g.clearRect(rand()*512,rand()*256,.46+2*rand(),.45);
      for(let i=0;i<230;i++)g.clearRect(rand()*256,rand()>.5?3:116,rand()*13,rand()*11);
    });
    const mat=std({map,alphaTest:.43,roughness:.92});
    MAT.vellaraTrade=mat;SHARED_MATS.add(mat);SHARED_TEX.add(map);
    BK.vellaraTrade=new Batch();
  }
  function stamp(index,w){
    const g=new THREE.PlaneGeometry(w,w*.5),uv=g.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,((index&1)+.01+.98*uv.getX(i))*.5,
      ((index<2?1:0)+.02+.96*uv.getY(i))*.5);
    return g;
  }

  function marketCase(b,rand){
    // Keep the single legacy scenery draw. Local wear is independent of
    // other buildings and never changes the sequences of following props.
    const variant=Math.floor(RND()*4);
    const frame=['#e6d4bf','#cba784','#c6b8a3','#b39880'][variant];
    const plank=['#fffaf3','#edddcc','#f9e6c8','#f8eddd'][variant];
    const height=b.h-b.y0,mid=(b.h+b.y0)/2,rail=Math.min(.099,height*.12);
    const inset=.045,strap=variant%2?'#535346':'#435650';
    box('ply',b.w-.101,height-.088,b.d-.101,b.cx,mid,b.cz,'#5f5044',{tu:1.3,ao:true});
    // Lid boards finish flush with the top rail, leaving the upper
    // crate supported at the native top plane on the stacked pair.
    box('planks',b.w-2*inset,.046,b.d-2*inset,b.cx,b.h-.023,b.cz,plank,{tu:1.48});
    for(const f of facesOf(b)){
      const span=f.W-(f.nx?2*inset:0),inner=span-2*rail,clear=height-2*rail;
      function cleat(u,y,len,width,angle=0,mitre=false){
        const g=dressed(len,width,.042,.0035,rand);
        if(mitre){
          // Cut both ends parallel to the upright they bear against.
          const p=g.attributes.position;
          for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+Math.tan(angle)*p.getY(i));
          g.computeVertexNormals();
        }
        const light=g.userData.roomRadiance;
        for(let i=0;i<light.length;i++)light[i]*=.77+.3*(y-b.y0)/height;
        fput('ply',g,f,u,y,-.0225,frame,{rz:angle});
      }
      function nail(u,y){
        fput('metal',new THREE.CircleGeometry(.0085,7),f,u,y,0,'#423429');
      }
      const panel=new THREE.PlaneGeometry(span-.035,height-.04),uv=panel.attributes.uv;
      const grain=rand(),boards=Math.max(5,Math.round(span/.141));
      for(let i=0;i<4;i++)uv.setXY(i,grain+uv.getY(i)*height/1.51,uv.getX(i)*boards/13);
      panel.userData.hearthLight=[1,1,.5,.54];
      fput('planks',panel,f,0,mid,-inset,plank);
      for(const s of [-1,1]){
        const y=mid+s*(height-rail)/2;
        cleat(0,y,span,rail);
        cleat(s*(span-rail)/2,mid,clear,rail,Math.PI/2);
        for(const end of [-1,1])nail(end*(span-rail)/2,y);
      }
      if(f.nx){
        // A diagonal brace bears against the inside corners of the frame.
        const dx=inner,dy=clear-.135;
        cleat(0,mid,Math.hypot(dx,dy),.085,f.nx*Math.atan2(dy,dx),true);
        for(const s of [-1,1])nail(s*dx*.45,mid+s*dy*.45*f.nx);
      }else{
        for(const s of [-1,1]){
          const u=s*inner*.324;
          fbox('metal',f,u,mid,-.041,.036,clear,.007,strap);
          fbox('metal',f,u,mid-.15*clear,-.035,.045,.062,.007,'#92856c');
          for(const k of [-1,1])fbox('metal',f,u,mid-.15*clear+k*.018,-.03,.043,.006,.004,'#494239');
        }
        const tag=f.nz>0?variant%2:3;
        const w=tag===3?.146:Math.min(.318,inner*.44);
        fput('vellaraTrade',stamp(tag,w),f,0,mid+.095*clear,-inset+.001,
          tag===0?'#fffaf3':tag===1?'#ebd8ae':'#2a261d',{rz:(rand()-.5)*.086});
      }
    }
  }

  function cask(b,rand){
    const r=Math.min(b.w,b.d)*.5,H=b.h-b.y0;
    const staves=20,arc=Math.PI*2/staves,start=(Math.floor(rand()*staves)-.075)*arc;
    const profile=[[.80,0],[.826,.055],[.88,.18],[.948,.335],[1,.5],
      [.948,.665],[.88,.82],[.826,.945],[.8,1],[.755,1],[.74,.99],[.74,.974]];
    // Bevel each stave independently. One real board per stave, with
    // darkened joints, a little heartwood variation and damp lower ends.
    for(let k=0;k<staves;k++){
      const g=new THREE.LatheGeometry(profile.map(([rad,y])=>new THREE.Vector2(rad*r,H*y)),3);
      const {position:P,uv}=g.attributes,shade=[];
      const board=Math.floor(rand()*13),offset=rand(),tone=.81+.25*rand();
      for(let i=0;i<P.count;i++){
        const j=i%profile.length,[rad,y]=profile[j],t=[0,.075,.925,1][Math.floor(i/profile.length)];
        const seam=t===0||t===1,angle=start+(k+t)*arc,radius=rad*r-(seam?.003:0);
        P.setXYZ(i,Math.sin(angle)*radius,y*H,Math.cos(angle)*radius);
        uv.setXY(i,offset+y*.72+(j>8?(j-8)*.014:0),(board+.035+t*.93)/13);
        shade.push((seam?.48:tone)*(.67+.36*Math.min(1,y*2.9)));
      }
      g.userData.hearthLight=shade;
      g.computeVertexNormals();
      put('planks',g,b.cx,b.y0,b.cz,'#fff4df');
    }
    // Rolled edges catch the sky on both sides of each iron hoop. The
    // lap and its brass rivets sit between the barrel's widest staves.
    for(const [y,rad] of [[.078,.856],[.294,.949],[.706,.949],[.922,.856]]){
      const radius=r*rad,Y=b.y0+y*H;
      const rim=[[radius-.014,-.019],[radius-.002,-.019],[radius,-.016],
        [radius,.016],[radius-.002,.019],[radius-.014,.019]];
      const g=new THREE.LatheGeometry(rim.map(v=>new THREE.Vector2(...v)),40);
      g.userData.hearthLight=Array.from({length:g.attributes.position.count},(_,i)=>
        [.51,1.18,.83,.88,1.35,.73][i%rim.length]*(.78+.22*Math.sin(i*.17)**2));
      put('metal',g,b.cx,Y,b.cz,'#6c665b');
      const a=start+rand()*.71;
      const x=b.cx+(radius+.001)*Math.sin(a),z=b.cz+(radius+.001)*Math.cos(a);
      box('metal',.062,.04,.004,x,Y,z,'#524938',{ry:a});
      for(const s of [-1,1]){
        const u=x+s*.019*Math.cos(a)+.003*Math.sin(a),v=z-s*.019*Math.sin(a)+.003*Math.cos(a);
        put('metal',new THREE.CircleGeometry(.0054,7),u,Y,v,'#b89558',{ry:a});
      }
    }
    const top=b.h-.023;
    put('planks',new THREE.CylinderGeometry(.764*r,.764*r,.036,40),
      b.cx,top-.018,b.cz,'#fff6e5',{ry:start});
    put('vellaraTrade',stamp(2,.238),b.cx,top+.001,b.cz,'#3d271a',{ry:start,rx:-Math.PI/2});
    put('ply',new THREE.CylinderGeometry(.028,.031,.009,14),
      b.cx+.166*Math.sin(start),top+.004,b.cz+.166*Math.cos(start),'#c5a673');
  }

  function vellaraCover(b){
    if(MAPID!==0||!(b.kind===1||b.kind===3||b.kind===9))return false;
    const rand=rng32(94963+Math.imul(b.i,691));
    if(b.kind===3)parapet(b,rand);
    else{
      packingMaterials();tradeInk();
      if(b.kind===1)marketCase(b,rand);
      else cask(b,rand);
    }
    return true;
  }
  function vellaraCaskSeal(w){
    tradeInk();
    if(!BK.vellaraTrade)BK.vellaraTrade=new Batch();
    return stamp(2,w);
  }
  return {vellaraCover,vellaraCaskSeal};
})();
