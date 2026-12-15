// Two silk fans and two stitched vine panels. Paint the folds in flat
// pattern space, before bending the leaf around its ribs.
function vellaraNeedleworkSheet(g,w,h){
  const {PI,sin,cos}=Math,rand=rng32(75043);
  function spot(x,y,a,b,t,c){
    g.fillStyle=c;
    g.beginPath();g.ellipse(x,y,a,b,t,0,2*PI);g.fill();
  }
  function arc(x,y,r,a,b,c,d){
    g.strokeStyle=c;g.lineWidth=d;
    g.beginPath();g.arc(x,y,r,a,b);g.stroke();
  }
  function leaf(x,y,f,s,c){
    g.save();g.translate(x,y);g.rotate(f);g.scale(s,s);
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(3,-39,44,-20,66,-48);
    g.bezierCurveTo(55,-8,38,6,0,0);
    g.fillStyle=c;g.fill();
    g.strokeStyle="#eac385";g.lineWidth=1.9;
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(34,-10,62,-43);g.stroke();
    g.restore();
  }
  function flower(x,y,s,even){
    g.save();g.translate(x,y);g.scale(s,s);
    for(let j=0;j<3;j++){
      for(let i=0;i<8;i++){
        g.rotate(PI/4);
        spot(0,20-j*5,13-j*3,18-j*3,.14,even?
          ["#763528","#b5573b","#e4a067"][j]:["#c99558","#ffda90","#fff2c6"][j]);
        spot(1,26-j*6,2,7-j,.2,"#fce6a38c");
      }
      g.rotate(.38);
    }
    spot(0,0,6,6,0,"#6a472a");spot(-1,1,4,4,0,"#eeba51");
    g.restore();
  }
  for(let i=0;i<2;i++){
    const ink=i?"#243f4f":"#8a3530",leafy=i?"#557057":"#4c664c";
    const gold="#edc37e";
    g.save();g.translate(i*768,0);
    // A garland follows the arc of the silk. The outer border and the
    // hinge line intersect all forty folds at constant radius.
    g.fillStyle=ink;g.fillRect(0,0,768,450);
    for(const [r,d,c] of [[268,193,"#ebd9ad"],[362,5,gold],[351,3,ink],
        [177,4,ink],[168,7,gold]])
      arc(384,407,r,-2.99,-.15,c,d);
    for(let j=-6;j<=6;j++){
      const a=j*.188;
      g.save();g.translate(384,407);g.rotate(a);g.translate(0,-267+18*sin(j*2.6));
      for(let k=0;k<3;k++)leaf(0,0,k*2.8+.1*j,.88,k%2?leafy:"#788053");
      g.restore();
    }
    for(let j=-5;j<=5;j++){
      const a=j*.217,r=265+sin(j*2.6)*17;
      flower(384+sin(a)*r,407-cos(a)*r,1.03+.15*cos(j),!(j%3===0&&j));
    }
    for(let j=-44;j<=44;j++){
      const a=j*.0286;
      spot(384+sin(a)*373,407-cos(a)*373,3,6,a,gold);
    }
    // The two woven hangings have different field colours and fruit.
    g.translate(0,450);g.fillStyle=ink;g.fillRect(0,0,768,1086);
    for(const [edge,col,d] of [[16,gold,6],[27,gold,2],[94,gold,8],[111,"#e3b47c",4]]){
      g.strokeStyle=col;g.lineWidth=d;g.strokeRect(edge,edge,768-edge*2,1086-edge*2);
    }
    for(const x of [60,708])for(let j=0;j<16;j++)
      flower(x,63+j*64,.69,j%3===1);
    for(const y of [60,1026])for(let j=1;j<10;j++)
      flower(60+j*64,y,.68,!(j%3));
    g.fillStyle=i?"#ccbe93":"#edcf99";g.fillRect(117,117,534,852);
    for(const side of [1,-1]){
      g.save();g.translate(384,473);g.scale(side,1);
      g.beginPath();g.moveTo(0,375);g.bezierCurveTo(306,300,241,-297,0,-238);
      g.strokeStyle=leafy;g.lineWidth=11;g.stroke();
      for(let k=0;k<15;k++){
        const t=(k+.13)/15,l=1-t;
        const x=3*t*l*(306*l+241*t);
        const y=375*l**3+900*l*l*t-891*l*t*t-238*t**3;
        leaf(x,y,k%2?-.32-t*1.75:-1.15-t*1.76,k%2?.94:1.24,k%2?leafy:"#758043");
        if(k%4===1)flower(x,y,.76,true);
      }
      g.restore();
    }
    // A central bunch hangs on the brown stock. Stagger the berries and
    // cut the light into the upper left of each stitch.
    for(let j=0;j<7;j++)for(let k=0;k<7-j;k++){
      const x=384+(k-3+j*.5)*38+rand()*13-6,y=406+j*43+rand()*9;
      spot(x,y,23,26,.3,"#3e3929");
      spot(x,y-2,21,23,.3,i?"#879444":"#6f3f51");
      spot(x-4,y-8,11,12,.5,i?"#b9ba65":"#a25e64");
      spot(x-9,y-12,4,5,.3,gold);
    }
    for(let j=0;j<9;j++)leaf(384,376,-2.33+j*.34,1.1+rand()*.64,j%2?leafy:"#7e864c");
    for(const y of [232,836])flower(384,y,1.54,true);
    g.restore();
  }
  const pixels=g.getImageData(0,0,w,h),p=pixels.data;
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    const weave=(rand()-.5)*27+(y>450?((x+y)%4===0?-33:7)+(x%3-1)*14:0);
    for(let i=0;i<3;i++)p[k+i]+=weave;
  }
  g.putImageData(pixels,0,0);
}

function vellaraNeedlework(room,s){
  if(room.map!==0||s.level!==1||![4,5,8,9].includes(room.id))return;
  const bed=room.parts.find(p=>p.role==="bed"&&p.y0===s.floor);
  if(!bed)return;
  const side=s.sides.find(a=>a.f.id===bed.face);
  if(!side)return;
  const {f}=side,fan=room.id>=8,east=room.id%2;
  const {PI,sin,cos}=Math;
  const u=fan?.66:east?.167:.213,base=s.floor+(fan?1.2:1.12);
  const width=fan?.78:.736,height=fan?.44:.96;
  const wall=vellaraBacking(room,f,u,base+height/2,width,height);
  if(!wall||!side.runs(base,base+height,.23,true).some(([a,b])=>a<=u-width/2&&u+width/2<=b))return;
  if(s.dressing?.some(a=>a.f===f&&Math.abs(u-a.u)<(a.w+width)/2+.16)||
    s.lamps.some(l=>l.run.f===f&&Math.abs(u-l.run.u)<width/2+.18&&l.y<base+height+.19))return;
  const cloth="vellaraRicamo",gold="#dfb06a",wood=east?"#805031":"#623720";
  const put=(key,g,x,y,d,c,o)=>fput(key,g,f,u+x,base+y,d,c,o);
  function pin(x,y,d,r){
    put("metal",new THREE.CylinderGeometry(r,r,d-.006,18),x,y,(d+.006)*.5,gold,{rx:PI/2});
    put("metal",new THREE.SphereGeometry(r*1.26,12,8),x,y,d,"#ffe09a",{sz:.66});
  }
  FerroOwners.withId(wall.i+1,()=>{
    freightMaterial(cloth,1536,1536,vellaraNeedleworkSheet,0,0,.88,{roomLight:true});
    if(fan){
      const a=east?1.196:1.246,radius=east?.376:.388;
      const step=i=>(i/20-1)*a;
      // Faceted segments meet on a fold. Leave the ribs exposed below
      // the fabric, with one real brass pivot through the entire stack.
      const sheet=new THREE.PlaneGeometry(1,1,40,8);
      const {position:p,uv}=sheet.attributes,shade=sheet.userData.hearthLight=[];
      for(let i=0;i<p.count;i++){
        const k=i%41,t=step(k),r=.149+(radius-.149)*uv.getY(i);
        const x=sin(t)*r,y=cos(t)*r;
        p.setXYZ(i,x,y,.031+(k%2?-.009:.009)*r/radius);
        uv.setXY(i,(east*768+384+x*383/radius)/1536,1-(407-y*383/radius)/1536);
        shade.push((k%2?.74:1.14)*(.88+.22*r/radius));
      }
      sheet.computeVertexNormals();
      put(cloth,sheet,0,.02,0,"#fff7e6");
      for(let i=0;i<=40;i+=2){
        const t=step(i),edge=i===0||i===40;
        const r=edge?radius+.003:.155;
        put("valeTimber",new THREE.BoxGeometry(edge?.013:.007,r,.005),
          .5*r*sin(t),.02+.5*r*cos(t),.032,wood,{rz:-t});
        if(edge)pin(.316*sin(t),.02+.316*cos(t),.04,.0045);
      }
      pin(0,.02,.042,.013);
      return;
    }

    // A turned rail with a shallow roll at the top of the hanging.
    const rail=.894,hem=.116;
    for(const x of [-.327,.327]){
      pin(x,rail,.051,.012);
      put("metal",new THREE.TorusGeometry(.019,.004,8,18),x,rail,.038,gold,{ry:PI/2});
    }
    put("valeTimber",new THREE.CylinderGeometry(.012,.012,.71,20),0,rail,.038,wood,{rz:PI/2});
    const sheet=new THREE.PlaneGeometry(1,1,42,37);
    const {position:p,uv}=sheet.attributes,shade=sheet.userData.hearthLight=[];
    const wave=(x,t)=>.01*sin(27*x+t*3.1)+.006*sin(47*x-1.7*t+.75);
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i),b=uv.getY(i),x=(a-.5)*.584;
      const roll=Math.max(0,b*37-34)*PI/3;
      const y=hem+(rail-hem)*Math.min(1,b*37/34)+sin(roll)*.015;
      const d=.038+.015*cos(roll)+(1-b)*wave(x,b);
      p.setXYZ(i,x,y+.0032*(1-b)*cos(32*x),d);
      uv.setXY(i,(768*east+5+758*a)/1536,1-(1530-1074*b)/1536);
      shade.push((.97+.095*cos(31*x+b))*(1-.39*b**16));
    }
    sheet.computeVertexNormals();
    put(cloth,sheet,0,0,0,"#fffaf4");
    const rand=rng32(367*room.id);
    for(let j=0;j<72;j++){
      const x=(j-35.5)*.008,h=.064+rand()*.024;
      const y=hem+.0032*cos(32*x),z=.053+wave(x,0);
      put("plain",new THREE.CylinderGeometry(.0025,.0034,h,6),
        x,y-h*.5,z,"#d4a86a",{rz:.055*(rand()-.5)});
    }
  });
}
