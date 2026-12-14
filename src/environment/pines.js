// Four branch profiles, with bands of needles supporting irregular snow cuffs.
// Shadow cutouts sample the same atlas and threshold as the visible foliage.
let NEEDLE_DEPTH=null;
function kessaSpruceMaterials(){
  if(MAT.needle)return;
  const r=rng32(310819),powder=rng32(1015);
  // Both textures are built once, when the player first visits the ridge.
  const bark=canvasTex(256,256,(g,w,h)=>{
    const rand=rng32(32078),cloud=kessaSnowField(4,8,rand);
    const plates=kessaSnowField(32,8,rand),fibre=kessaSnowField(64,32,rand);
    const image=g.createImageData(w,h),d=image.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/h,k=4*(y*w+x);
      const wash=cloud(u,v),grit=fibre(u,v);
      const bend=u+.018*wash+.005*grit;
      const plate=plates(bend,v);
      const vein=fibre(bend,v+plate*.06);
      const fissure=Math.pow(Math.max(0,1-Math.abs(plate)*3.45),2);
      const l=85+15*wash+14*plate+11*vein+11*grit-29*fissure+36*(rand()-.5);
      d[k]=l+8;d[k+1]=l-5;d[k+2]=l-15;d[k+3]=255;
    }
    g.putImageData(image,0,0);
  });
  RELIEF_OF.set(bark,.81);
  const atlas=canvasTex(512,512,(g)=>{
    g.lineCap="round";
    function stroke(x,y,X,Y,w,c){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
    }
    for(let k=0;k<4;k++){
      g.save();g.translate((k&1)*256,(k>>1)*256);
      g.beginPath();g.rect(3,3,250,250);g.clip();
      const spine=t=>76+79*t+12*Math.sin(t*4+k);
      for(let i=0;i<24;i++){
        const t=i/24;stroke(5+t*228,spine(t),5+(i+1)*9.5,spine((i+1)/24),12-9*t,"#433b32");
      }
      for(let layer=0;layer<3;layer++){
        for(let i=0;i<29;i++){
          const t=(i+r())/30,x=8+t*208,y=spine(t),u=1-t*.64;
          const L=(68+49*r())*u*(1-layer*.15);
          const dx=Math.min(238-x,L*(.24+r()*.38));
          const dy=layer===1?-L*.53:L*(.74+.16*r());
          const hue=["#1c332e","#2e4a43","#486257"][layer];
          stroke(x,y,x+dx,y+dy,8,hue);
          for(let j=0;j<19;j++){
            const a=j/19,X=x+dx*a,Y=y+dy*a,w=u*(6+13*r())*(1-.4*a);
            for(const sign of [-1,1]){
              const c=["#2b4037","#435d50","#647967","#243e35","#526e5d"][Math.floor(r()*5)];
              stroke(X,Y,X+sign*w+.14*dx,Y+dy*.22+3*r(),1.5+r(),c);
            }
          }
          if(layer!==2 || r()<(k===0?.51:.09))continue;
          // Snow settles on the upper shoulder. Keep green fringes below.
          // Wind breaks the cuffs into patches. Let individual tips show
          // through at the lower edge instead of a solid band of white.
          const count=2+Math.floor(5*powder());
          for(let n=0;n<count;n++){
            const a=n/7,X=x+a*dx,Y=y+a*dy-11;
            const width=(6+10*u)*(.65+.69*powder()),depth=(8+17*r())*(1-.6*a);
            const angle=powder()-.93;
            for(const [offset,col] of [[3,"#8da4b4"],[0,"#c4d1d9"],[-4,"#eef3f6"]]){
              g.beginPath();g.ellipse(X,Y+offset,width,depth,angle,0,Math.PI*2);
              g.fillStyle=col;g.fill();
            }
            for(let j=0;j<12;j++){
              const t=powder()*6.28,dx=width*Math.cos(t),dy=depth*Math.sin(t);
              g.fillStyle=dy<0?"#ffffff9d":"#a4baca96";
              g.beginPath();g.arc(X+dx,Y+dy,1+powder()*3,0,Math.PI*2);g.fill();
            }
          }
        }
      }
      g.restore();
    }
  });
  atlas.wrapS=atlas.wrapT=THREE.ClampToEdgeWrapping;
  const cutout={map:atlas,side:THREE.DoubleSide,alphaTest:.41};
  NEEDLE_DEPTH=new THREE.MeshDepthMaterial({...cutout,depthPacking:THREE.RGBADepthPacking});
  MAT.needle=std({...cutout,roughness:.95});
  MAT.kessaBark=std({map:bark,roughness:1});
  for(const key of ["needle","kessaBark"]){
    const mat=MAT[key];
    SHARED_MATS.add(mat);
    for(const tex of [mat.map,mat.normalMap,mat.roughnessMap])if(tex)SHARED_TEX.add(tex);
    BK[key]=new Batch();
  }
}

function pine(x,z,s,trunkOnly){
  kessaSpruceMaterials();
  const local=Math.max(Math.abs(x),Math.abs(z))<=HALF+1;
  const r=rng32(Math.floor(hash3(x,1,z,671)*4294967296));
  const height=trunkOnly?3:7.48+r()*.62;
  const trunk=new THREE.CylinderGeometry((trunkOnly?.12:.028)*s,.24*s,height*s,local?9:5);
  const tex=trunk.attributes.uv;
  for(let i=0;i<tex.count;i++)tex.setY(i,tex.getY(i)*3);
  put("kessaBark",trunk,x,height*s*.5,z,"#f2e8da",{ao:true});
  if(trunkOnly)return;
  // The classic map shares a random stream between trees, gate pickets and
  // mountain placement. Consume the exact legacy card draws independently
  // of detail level, including the single conditional frosted-tip draw.
  for(let i=0;i<90;i++){
    const upper=RND()*.82>.3; // Four original tiers: 30 + 25 + 20 + 15.
    for(let j=0;j<5;j++)RND(); // Azimuth, reach, size, roll, pitch.
    if(!upper || RND()>=.3)RND(); // A non-frosted card picks its tint.
  }
  const layers=local?14:10, branches=local?7:5;
  const phase=r()*6.28, width=1.8+r()*.41;
  // Fold the near sprays along their rachis and bend them under snow
  // load. Distant trees retain a single quad with the same cutout.
  const splits=local?2:1;
  const g=new THREE.PlaneGeometry(1,1,splits,splits),{position:p,normal:n,uv}=g.attributes;
  const tint=["#d2cfd0","#b2b9bf","#ede6e4"];
  // Darken the core while keeping the sky-facing ends of each spray pale.
  const light=g.userData.hearthLight=new Float32Array(p.count);
  for(let row=0;row<layers;row++){
    const t=1-Math.pow(1-row/(layers-1),1.32);
    const anchor=s*(2.37+t*(height-2.32)+.17*(r()-.5));
    const length=width*(1-.84*t**1.22)*s;
    for(let j=0;j<branches;j++){
      const a=phase+row*2.4+(j+r()*.37)*Math.PI*2/branches;
      const X=Math.cos(a),Z=Math.sin(a),reach=length*(.77+.51*r());
      const bank=(j%2?-1:1)*(.42+r()*.52);
      const extent=reach*(.89+r()*.16)+s*(local?.32:.47);
      const profile=(r()<.22?0:1+Math.floor(r()*3));
      const drop=(.055+.34*r())*reach*(1-t)+s*(.09+.17*r()),tilt=.81-.14*t;
      for(let i=0;i<p.count;i++){
        const u=(i%(splits+1))/splits,v=1-Math.floor(i/(splits+1))/splits;
        const lateral=(v-.5)*extent*bank;
        const side=lateral*(.30+.66*u)+.056*reach*bank*u*(1-u)*4;
        const fold=4*v*(1-v),bow=4*u*(1-u);
        const y=anchor+(v-.67)*extent*tilt-u*drop+extent*(.063*fold-.088*bow);
        // Ease the skirt above the walking lane to avoid a flat cut at
        // shoulder height, preserving the existing minimum clearance.
        const floor=local?1.99+.23*(1-t)*Math.abs(Z):0;
        const h=local?.5*(y+floor+Math.hypot(y-floor,.36)):Math.max(0,y);
        p.setXYZ(i,x+u*reach*X-side*Z,h,z+u*reach*Z+side*X);
        // Radial canopy normals diffuse the sharp junction between sprays.
        const front=bank>0?-1:1,radial=.63-.27*u;
        n.setXYZ(i,X*radial*front,(.74+.21*u)*front,Z*radial*front);
        light[i]=.43+.42*u+.21*v-.14*fold*(1-u);
        uv.setXY(i,((profile&1)*256+4+248*u)/512,1-((profile>>1)*256+4+248*(1-v))/512);
      }
      BK.needle.add(g,IDENT,tint[Math.floor(r()*3)],false);
    }
  }
}
