// Two specimens kept upstairs at the wash houses. Draw in the coordinates
// of each mount, with extra vertical samples for the fine stems and writing.
function vellaraErbario(g){
  const rand=rng32(193608);
  function ellipse(x,y,a,b,angle,c){
    g.beginPath();g.ellipse(x,y,a,b,angle,0,Math.PI*2);
    g.fillStyle=c;g.fill();
  }
  function stroke(x,y,a,b,u,v,w,c){
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(a,b,u,v);
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  // Place the paired leaves and flowers on the actual bend of each stem.
  function stem(x,y,a,b,u,v,w){
    stroke(x+3,y+4,a+3,b+4,u+3,v+4,w+2,"#6940173d");
    stroke(x,y,a,b,u,v,w,"#51432b");
    stroke(x-1,y,a-1,b,u-1,v,w*.35,"#a09b56");
    return t=>{
      const s=1-t;
      return [s*s*x+2*s*t*a+t*t*u,s*s*y+2*s*t*b+t*t*v,
        Math.atan2(s*(a-x)+t*(u-a),s*(y-b)+t*(b-v))];
    };
  }
  function leaf([x,y,angle],turn,len,width){
    g.save();g.translate(x,y);g.rotate(angle+turn);
    const tip=len*(rand()-.5)*.34,back=rand()<.29;
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(-width,-len*.22,tip-width,-len*.69,tip,-len);
    g.bezierCurveTo(tip+width*.79,-len*.71,width*1.17,-len*.46,0,0);
    g.fillStyle=back?"#878e72":rand()<.5?"#4d653f":"#314e40";g.fill();
    g.strokeStyle="#433f24ad";g.lineWidth=.88;g.stroke();
    g.quadraticCurveTo(tip*.24,-len*.45,tip,-len);
    g.fillStyle="#ced28954";g.fill();
    stroke(0,0,tip*.24,-len*.45,tip,-len,1.35,"#c9be81b0");
    g.restore();
  }
  function lavender(){
    for(const [x,a,u,v] of [[272,174,94,190],[218,319,403,206],[253,201,171,117],
      [244,307,347,144],[229,230,269,94]]){
      const stalk=stem(x,516,a,319,u,v,4);
      for(let k=0;k<4;k++)for(const sign of [-1,1]){
        const t=.18+.094*k;
        leaf(stalk(t),sign*(.37+.66*rand()),57+40*rand()-k*8,5+5*rand());
      }
      for(let k=0;k<9;k++){
        const [px,py,angle]=stalk(.67+.33*(1-(1-k/8)**1.26));
        g.save();g.translate(px,py);g.rotate(angle);
        for(const side of [-1,1,0]){
          const h=8+rand()*5-k*.46,r=rand()*3+4;
          const dx=side*(2+h*.74),dy=-h-rand()*7,turn=.73*side+.5*rand()-.25;
          ellipse(dx*.55,dy*.5,r,h,turn,"#423750");
          ellipse(dx,dy,r,h,turn,rand()<.55?"#514887":"#373b76");
          ellipse(dx-1.7,dy-3,r*.58,h*.68,turn,rand()<.4?"#afa2ce":"#8276b6");
        }
        g.restore();
      }
    }
  }
  function olive(){
    const main=stem(145,515,231,285,327,136,8);
    const [x,y]=main(.31),arm=stem(x,y,126,278,141,172,5);
    for(const twig of [arm,main]){
      const n=twig===arm?3:6;
      for(let k=0;k<n;k++)for(const side of [-1,1]){
        const t=(k+.6)/n;
        leaf(twig(t),side*(.66+.8*rand()),78+43*rand(),17+13*rand());
      }
      leaf(twig(.985),-.15,71,16);
    }
    for(const [twig,t,dx] of [[main,.44,36],[main,.44,1],[main,.72,40],
      [main,.72,18],[arm,.59,18],[arm,.59,-21]]){
      const [a,b]=twig(t),u=a+dx,v=b+39+rand()*19;
      stroke(a,b,u,b+4,u,v,3,"#786233");
      const rot=-dx*.013;
      ellipse(u+3,v+5,19,26,rot,"#3e2c2670");
      ellipse(u,v,19,26,rot,"#352537");
      ellipse(u-3,v-4,15,20,rot,"#42405a");
      ellipse(u-8,v-10,6,11,rot,"#928791");
      ellipse(u-9,v-13,3,4,rot,"#d1c5ad");
    }
  }

  for(const east of [false,true]){
    g.save();g.translate(east?512:0,0);g.scale(1,1.5);
    const ink=east?"#3c5746":"#34466a";
    g.fillStyle=ink;g.fillRect(0,0,512,683);
    g.fillStyle="#bb9054";g.fillRect(31,31,450,620);
    g.fillStyle=east?"#f4e5c2":"#f8ead4";g.fillRect(33,33,446,616);
    for(let i=0;i<100;i++){
      const x=rand()*512,y=rand()*683;
      ellipse(x,y,rand()*15+1,rand()*12+.5,rand()*6,"#b1772910");
    }
    g.lineCap="round";
    if(east)olive();else lavender();
    // Gummed paper ties across the cut ends, and a faded ink caption.
    g.save();g.translate(east?164:242,468);g.rotate(east?.31:-.069);
    g.fillStyle="#7349275a";g.fillRect(-42,-6,92,21);
    g.fillStyle="#e1c594ed";g.fillRect(-45,-10,91,20);
    g.fillStyle="#fff1cb";g.fillRect(-45,-10,91,2);g.restore();
    g.fillStyle=ink;g.textAlign="center";g.font="italic 44px serif";
    g.fillText(east?"Olivo":"Lavanda",256,575);
    g.font="22px serif";g.fillText(east?"Ottobre 1938":"Giugno 1936",256,611);
    for(let i=0;i<8700;i++){
      g.fillStyle=i%3?"#7045211f":"#fff8e34d";
      g.fillRect(rand()*512,rand()*683,.6+rand()**6*7,.45+rand());
    }
    g.restore();
  }
}

function vellaraHerbariumWall(room,storey){
  if(room.map!==0||storey.level!==1||room.id!==12&&room.id!==13||
    !room.parts.some(p=>p.role==="bed"&&p.y0===storey.floor))return;
  // From the worn rectangle towards the cupboard, on one continuous pier.
  const east=room.id===13,u=-1.6,y=storey.floor+(east?1.58:1.53);
  const w=east?.554:.512,h=east?.656:.69;
  const side=storey.sides.find(s=>s.f.id===(east?"+x":"-x"));
  if(!side||!side.runs(y-h/2,y+h/2+.12,.29,true).some(([a,b])=>a<u-w/2&&u+w/2<b))return;
  const {f}=side,wall=vellaraBacking(room,f,u,y+.06,w+.024,h+.15);
  if(!wall||storey.dressing?.some(p=>p.f===f&&Math.abs(p.u-u)<(p.w+w)/2+.14)||
    storey.lamps.some(l=>l.run.f===f&&Math.abs(l.run.u-u)<w/2+.23))return;

  const oak="vellaraOak",print="vellaraErbario",metal="metal",rz=east?.014:-.009;
  const put=(key,g,d,c)=>fput(key,g,f,u,y,d,c,{rz});
  FerroOwners.withId(wall.i+1,()=>{
    vellaraOak();
    freightMaterial(print,1024,1024,vellaraErbario,0,0,.94,{roomLight:true});
    const timber=east?"#d1a569":"#f1c587";
    put(oak,new THREE.BoxGeometry(w,h,.012),.007,timber);
    // Mitre the four lengths at each change of depth. Turn the grain along
    // the long axis of each piece, including the sides of the rebate.
    const profile=[[.032,.016,.51],[.027,.024,1.48],[.023,.025,1.21],[.017,.021,.77],
      [.012,.03,1.34],[.004,.03,1.13],[0,.026,.81],[0,.013,.51]];
    const distance=[0];
    for(let j=1;j<profile.length;j++){
      const [a,b]=profile[j-1],[c,d]=profile[j];
      distance.push(distance[j-1]+Math.hypot(c-a,d-b));
    }
    for(let k=0;k<4;k++){
      const rim=new THREE.PlaneGeometry(1,1,1,profile.length-1);
      const {position:p,uv}=rim.attributes,light=rim.userData.hearthLight=[];
      for(let i=0;i<p.count;i++){
        const [inset,d,l]=profile[i>>1];
        const x=p.getX(i)*((k%2?h:w)-2*inset);
        p.setXYZ(i,x,inset-(k%2?w:h)/2,d);
        uv.setXY(i,.44*x,.11*k-.44*distance[i>>1]);
        light.push(l);
      }
      rim.computeVertexNormals();rim.rotateZ(k*Math.PI/2);
      put(oak,rim,0,timber);
    }
    const plate=new THREE.PlaneGeometry(w-.062,h-.062,12,16);
    const {uv}=plate.attributes,shade=plate.userData.hearthLight=[];
    for(let i=0;i<uv.count;i++){
      const a=uv.getX(i),b=uv.getY(i);
      shade.push(1.06-.38*b**17-.16*Math.abs(2*a-1)**11);
      uv.setXY(i,((east?512:0)+16+480*a)/1024,1-1.5*(666-650*b)/1024);
    }
    put(print,plate,.015,"#fffefb");

    const nail=h/2+(east?.093:.074);
    for(const sign of [-1,1]){
      const line=new THREE.LineCurve3(new THREE.Vector3(sign*w*.33,h/2-.004,.007),
        new THREE.Vector3(0,nail,.007));
      put(metal,new THREE.TubeGeometry(line,1,.0026,5),0,"#503927");
    }
    put(metal,new THREE.CylinderGeometry(.005,.005,.012,10)
      .rotateX(Math.PI/2).translate(0,nail,0),.007,"#604125");
    put(metal,new THREE.SphereGeometry(.009,10,6).scale(1,1,.52)
      .translate(0,nail,0),.014,"#d1a254");
  });
}
