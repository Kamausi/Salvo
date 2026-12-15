// Cut lengths in the upstairs workrooms on Market Street. Each piece,
// including the cloth, belongs to the masonry below the breakable pane.
const vellaraPatterns=(()=>{
  const fabric="vellaraDamask";
  // Four quarter-sheet repeats. Ochre, indigo and pearl have a two-colour
  // flowering vine. The smaller parcels wear a red-edged cotton tape.
  function weave(g,w,h){
    const r=rng32(34192),im=g.createImageData(w,h);
    const warp=Float32Array.from({length:w},()=>19*(r()-.5));
    const stock=[
      [[184,126,77],[249,209,146],[99,59,44]],
      [[48,69,100],[222,183,112],[97,131,147]],
      [[226,207,170],[156,111,65],[248,236,202]],
      [[236,223,192],[161,64,39],[173,137,90]]
    ];
    // Keep the vine repeat in the original 256-unit swatch. Sample
    // the curves at each new pixel centre, then weave individual yarns.
    const halfW=w/2,halfH=h/2;
    for(let y=0,k=0;y<h;y++){
      const weft=(r()-.5)*13,t=(y%halfH+.5)*256/halfH;
      for(let x=0;x<w;x++,k+=4){
        const i=(x>=halfW?1:0)+(y>=halfH?2:0),s=(x%halfW+.5)*256/halfW;
        const [base,gold,shadow]=stock[i];
        const edge=Math.floor(Math.min(s,256-s)),tie=Math.abs(s-128);
        let yarn=base;
        if(i===3){
          if(tie<6)yarn=tie<4?shadow:gold;
          else if(edge===19||edge===22)yarn=gold;
        }else{
          // Mirrored leaves flank each ogee. Stagger the flowers by half
          // a repeat and pick out a line of gold thread along the stem.
          const a=Math.abs((s+(t&32?16:0))%32-16),b=t%32-16;
          const vine=a-8+7*Math.cos(b*Math.PI/16);
          const leaf=(a-5+b*.5)**2/4+(b+5)**2/16;
          if(Math.abs(vine)<2.2||leaf<1.65)yarn=shadow;
          if(Math.abs(vine)<.89||leaf<1||a*a+b*b<6||
              (a-4)**2/6+(b-5)**2/12<1)yarn=gold;
        }
        if(edge<15)yarn=edge===5||edge===13||edge===9&&t%5<3?gold:shadow;
        const thread=warp[x]+weft+(r()-.5)*24+((x+y)%2?8:-8);
        for(let c=0;c<3;c++)im.data[k+c]=yarn[c]+thread;
        im.data[k+3]=255;
      }
    }
    g.putImageData(im,0,0);
  }

  // Sweep from the back over the crown, into a pinched double return on
  // the front and back under the parcel. Close both cut ends with tucked
  // rings. The near black band inside the fold is occlusion, not paint.
  function bolt(w,h,d,swatch,phase){
    const profile=[[-1,.04],[-.98,.65],[-.9,.93],[-.74,1],[-.4,1],[0,1],[.46,1],
      [.79,.987],[.94,.92],[.996,.72],[1,.44],[.966,.28],[.86,.185],[.94,.11],
      [.988,-.11],[.99,-.55],[.95,-.85],[.83,-.98],[.61,-1],[0,-1],[-.67,-1],
      [-.91,-.94],[-.987,-.68],[-1,.04]];
    const count=profile.length;
    const pos=[],uv=[],indices=[],gain=[];
    let distance=0;
    const path=profile.map(([z,y],i)=>{
      if(i)distance+=Math.hypot(d*(z-profile[i-1][0]),h*(y-profile[i-1][1]));
      return distance;
    });
    function point(x,y,z,s,t,light){
      pos.push(x,y,z);gain.push(light);
      uv.push(((swatch%2)*256+4+248*s)/512,1-((swatch>>1)*256+4+248*t)/512);
    }
    function ring(x,r,light){
      const start=pos.length/3,sign=Math.sign(x);
      const u=x/w+.5,a=phase+7*u,pleat=.63*Math.sin(a*3)+.37*Math.sin(a*6);
      const squeeze=swatch===3?Math.exp(-((u-.5)**2)*1500):0;
      for(let j=0;j<count;j++){
        const [z,y]=profile[j],t=path[j]/distance;
        const hem=r<1?sign*(1-r)*.009*pleat:0;
        const crimp=.067*pleat+.045*Math.sin(9*z+a);
        const forward=z*(1-.045*squeeze)+.025*pleat+.022*Math.cos(2*a+y);
        const up=y*(1-.085*squeeze)+crimp*(1-y*y);
        const shade=j===12?.19:j===11||j===13?.56:1;
        point(x+hem,.5*h*(1+up*r),.5*d*forward*r,x/(w+.02)+.5,t,
          light*shade*(.87+.34*y+.08*pleat-.16*squeeze));
        if(start&&j){
          const k=start+j;
          indices.push(k-count-1,k-count,k-1,k-count,k,k-1);
        }
      }
    }
    for(const side of [-1,1]){
      const edge=[[0,.24,.53],[.007,.42,.89],[.001,.58,.43],[.008,.71,1],
        [.006,.84,.79],[0,.91,.92],[-.008,.982,1]];
      if(side>0)edge.reverse();
      for(const [out,r,l] of edge)ring(side*(w*.5+out),r,l);
      if(side<0)for(let i=-15;i<=15;i++)ring(i*w/32,1,1);
    }
    for(const side of [-1,1]){
      const j=side<0?0:pos.length/3-count,center=pos.length/3;
      point(side*(w*.5-.005),h*.5,0,side<0?.025:.975,.5,.42);
      for(let i=j;i<j+count-1;i++){
        if(side<0)indices.push(center,i+1,i);
        else indices.push(center,i,i+1);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();g.userData.hearthLight=gain;
    return g;
  }

  function material(){
    freightMaterial(fabric,1024,1024,weave,.12,0,.87);
    return fabric;
  }
  function shelf(f,u,y,east){
    material();
    const add=(m,g,x,h,z,c,o)=>fput(m,g,f,u+x,y+h,z,c,o);
    const plank=new THREE.BoxGeometry(1.44,.039,.209,61,1,10);
    const {position:p,uv}=plank.attributes,light=plank.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      const dx=Math.min(Math.max(0,Math.abs(x+.30)-.34),Math.max(0,Math.abs(x-.395)-.22));
      const dz=Math.max(0,Math.abs(z-.008)-.078);
      const shadow=1-.81*Math.exp(-2200*(dx*dx+dz*dz));
      light.push(p.getY(i)<0?.54:shadow*(.98+z*1.48));
      uv.setXY(i,.51+.62*x,.5+z*2.5+p.getY(i));
    }
    add("valeTimber",plank,0,-.0195,.1095,"#dfb481");
    fbox("wood",f,u,y-.029,.218,1.45,.014,.012,"#ad7240",{tu:1.11});
    // Scroll brackets with a stepped foot, a raised boss and a returned
    // bead along the front edge. Stop above the stone skirting.
    const shape=new THREE.Shape();
    shape.moveTo(.014,0);shape.lineTo(.192,0);shape.lineTo(.192,-.021);
    shape.bezierCurveTo(.179,-.065,.134,-.022,.109,-.077);
    shape.bezierCurveTo(.073,-.149,.069,-.118,.06,-.182);
    shape.lineTo(.03,-.182);shape.lineTo(.03,-.208);shape.lineTo(.014,-.208);
    shape.closePath();
    const bracket=new THREE.ExtrudeGeometry(shape,{depth:.042,bevelSize:.0025,
      bevelThickness:.003,bevelSegments:2,curveSegments:5}).translate(0,0,-.021).rotateY(-Math.PI/2);
    for(const s of [-1,1]){
      const x=s*.565;
      add("valeTimber",bracket,x,-.041,0,"#ab764d");
      fbox("wood",f,u+x,y-.14,.013,.073,.211,.018,"#ad7647");
      add("metal",new THREE.CylinderGeometry(.008,.011,.007,10),x,-.232,.025,"#d1a96a",{rx:Math.PI/2});
    }
    const piles=[
      [[-.302,.732,.106,.182,.018,0],[-.315,.701,.103,.175,-.022,east?2:1],[-.294,.666,.095,.18,.01,east?1:2]],
      [[.394,.516,.075,.17,-.025,3],[.387,.482,.072,.175,.023,3],[.393,.46,.078,.166,-.018,3]]
    ];
    let phase=east?3:1;
    for(const pile of piles){
      let bottom=0;
      for(const [x,w,h,d,ry,swatch] of pile){
        const g=bolt(w,h,d,swatch,phase++);
        add(fabric,g,x,bottom,.118,"#fffbed",{ry});
        bottom+=h;
      }
    }
  }

  function vellaraPatterns(room,{level,floor,sides}){
    if(room.map!==0||level!==1||room.id!==16&&room.id!==17)return;
    for(const {f,bays,stairEdge} of sides)for(const bay of bays){
      if(bay.door||bay.width<1.50||bay.bottom-floor<.84)continue;
      if(stairEdge&&stairEdge.depth<.45&&Math.abs(stairEdge.u-bay.u)<stairEdge.half+.90)continue;
      const sill=room.parts.find(p=>p.role==="wall"&&p.face===f.id&&
        p.y0<=floor+.16&&Math.abs(p.h-bay.bottom)<.001&&
        p.x0<=bay.x0&&p.x1>=bay.x1&&p.z0<=bay.z0&&p.z1>=bay.z1);
      if(!sill)continue;
      FerroOwners.withId(sill.i+1,()=>shelf(f,bay.u,floor+.422,room.id===17));
    }
  }
  return Object.assign(vellaraPatterns,{material});
})();
