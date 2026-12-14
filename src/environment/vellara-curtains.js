// Washed linen in Old Town. One repeat of the bleached voile, including the
// hemstitch and eyelets, across each panel. UV.y=1 is the rod pocket.
function vellaraVoile(){
  if(MAT.vellaraVoile)return MAT.vellaraVoile;
  const w=512,h=2048,pixels=new Uint8Array(w*h*4),yarn=vellaraLoom(w,h,72503);
  // Keep the original seam spacing and eight eyelets across a panel. The
  // needlework uses pattern coordinates, the open weave actual texels.
  for(let y=0;y<h;y++){
    const v=(y+.5)*512/h;
    for(let x=0;x<w;x++){
      const u=(x+.5)*128/w,edge=Math.min(u,128-u);
      const weave=yarn(x,y);
      const facing=edge<4||v<7||v>=496;
      const seam=(edge>3&&edge<4&&v%6<4)||
        ((Math.abs(v-6.5)<.5||Math.abs(v-497.5)<.5)&&u%6<4);
      // Four-petal openwork just above the hem. A reinforced rim between
      // the cutwork and the sheer body still reads at oblique angles.
      const a=Math.abs(u%16-8),b=Math.abs(v-22);
      const eye=Math.min(a*a/9+(b-4)**2/3,(a-5)**2/4+b*b/7);
      const rung=Math.min(Math.abs(v-11.5),Math.abs(v-32.5));
      const ladder=rung<.5&&u%4<2;
      const thread=eye<2||(rung>.5&&rung<1.5);
      const c=236+.81*weave-(facing?12:0)-(thread?27:0)+(seam?24:0);
      const k=(y*w+x)*4;
      pixels[k]=Math.min(255,c+9);
      pixels[k+1]=Math.min(255,c+4);
      pixels[k+2]=Math.min(255,c-(thread?21:3));
      pixels[k+3]=eye<1||ladder?0:facing||thread?252:Math.min(250,209+weave*1.58);
    }
  }
  const map=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat);
  map.colorSpace=THREE.SRGBColorSpace;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  const m=std({map,roughness:1,side:THREE.DoubleSide,transparent:true,alphaTest:.22,depthWrite:false});
  SHARED_MATS.add(m);SHARED_TEX.add(map);
  return MAT.vellaraVoile=m;
}

function vellaraCurtains(f,{u,width,bottom,top},floor){
  if(top-bottom<.68)return;
  // The pocket is below a short brass rail on each pier. Independent rails
  // avoid a suspended rod spanning the void if either pier is knocked out.
  const rail=top+.128,head=rail-.022,drop=head-floor-.042;
  const rows=16,tieRow=9,tieY=head-drop*tieRow/rows;
  const rodDepth=.091,edge=width*.5+.063;
  for(const s of [-1,1]){
    const w=Math.min(.37,f.W*.5-s*u-edge-.081);
    if(w<.15)continue;
    const center=u+s*(edge+w*.5);
    const [x,z]=fpoint(f,center,rodDepth);
    const [wallX,wallZ]=fpoint(f,center,0);
    const bid=FerroOwners.at(wallX,rail,wallZ);
    const seed=17*x+9*z+top;
    const phase=seed%6.283;
    const tuck=.46+.13*Math.sin(phase);
    const grip=w*(1-tuck),pull=s*w*tuck*.43;
    const linen=new THREE.PlaneGeometry(w,drop,20,rows);
    const {position:p,uv}=linen.attributes;
    const dye=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i),t=1-uv.getY(i);
      const away=t*rows-tieRow;
      const along=away<0?-away/tieRow:away/(rows-tieRow);
      const tie=(1-along)**(away<0?2:1.35);
      const loose=Math.sin(Math.PI*along);
      const skirt=away>0?along**3:0;
      const drift=.32*Math.sin(8*a+phase+2*t)+.4*Math.cos(4*a-6*t+phase);
      const pleat=Math.cos(8*Math.PI*a+loose*drift+.74*skirt);
      const roll=(1-.46*tie)*(.47+.53*Math.min(1,t*8));
      const bias=.013*loose*Math.sin(t*7+phase);
      const sag=.012*loose*Math.sin(6*a+phase)+skirt*(.011*pleat+.008*Math.sin(7*a+phase));
      const breadth=w*(1-tuck*tie+.082*skirt);
      const depth=.027*roll*pleat+.028*skirt+bias;
      const y=head-t*drop+sag;
      p.setXYZ(i,pull*tie+(a-.5)*breadth,y,depth);
      // The face turned toward the reveal gathers more sky. Fold valleys
      // and the doubled, cinched cloth admit less. The existing sun, lamp
      // and shadow passes still shade the moving normals of the weave.
      const near=s>0?1-a:a;
      const spill=Math.max(0,Math.min(1,(y-bottom+.45)*1.8,(top+.2-y)*2.8));
      const sky=spill*(.21+1.39*near*near);
      const diffuse=(.91+.28*pleat*roll)*(1-.23*tie)*(1-.32*skirt);
      dye.set([diffuse*(1.15+sky),diffuse*(1.09+sky),diffuse*(1.01+sky*1.09)],3*i);
    }
    linen.rotateY(f.yaw).translate(x,0,z);
    linen.computeVertexNormals();
    linen.userData.roomRadiance=dye;
    SalvoCloth.pattern(linen,{material:vellaraVoile(),color:"#fff6e8",wind:.54,
      seed,tieRow,floor:floor+.008,partIds:bid?[bid-1]:[]});
    FerroOwners.withId(bid,()=>{
      const bronze="#856341",brass="#c19357";
      fput("metal",new THREE.CylinderGeometry(.012,.012,w+.065,8),f,
        center,rail,rodDepth,bronze,{rz:Math.PI/2});
      for(const end of [-1,1]){
        const tip=center+end*(w*.5+.024);
        fbox("metal",f,tip,rail,.046,.014,.016,.092,bronze);
        fput("metal",new THREE.SphereGeometry(.018,7,4),f,tip+end*.011,rail,rodDepth,brass);
      }
      const ring=new THREE.TorusGeometry(.024,.0038,4,9);
      for(let k=0;k<5;k++)fput("metal",ring,f,center+(k-2)*w*.245,rail,rodDepth,brass,{ry:Math.PI/2});
      // A braided tie around the pinned row, with one hanging cord and a
      // turned olivewood toggle. A return shank runs back to the plaster.
      const mid=center+pull,hook=mid+s*(grip*.5+.008);
      fbox("metal",f,hook,tieY,.046,.012,.012,.092,bronze);
      const cord=new THREE.TorusGeometry(1,.075,4,14);
      for(const dy of [-.004,.004])fput("wood",cord,f,mid,tieY+dy,rodDepth,"#cea471",
        {rx:Math.PI/2,sx:grip*.5+.006,sy:.029,sz:.068});
      fput("wood",new THREE.CylinderGeometry(.004,.004,.102,6),f,mid,tieY-.049,rodDepth+.032,"#b48858");
      fput("wood",new THREE.SphereGeometry(.012,7,5),f,mid,tieY-.106,rodDepth+.032,"#986739",{sy:1.8});
    });
  }
}
