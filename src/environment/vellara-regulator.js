// West Wine Street. Cabinet elevations in millimetres, seen from the room.
// All fittings go to the same wall owner. The backboard starts at Z = 0.
function vellaraRegulator(put){
  const tau=2*Math.PI,oak="valeTimber",metal="metal",plain="plain";
  const walnut="#975131",ebony="#543025",gilt="#daa353",dark="#2a1d18",dial=164;
  function piece(m,g,x,y,z,c){
    put(m,g.scale(.001,.001,.001),x*.001,y*.001,z*.001,c);
  }
  // A cornice course may flare across the width and toward the room.
  // Follow the longer edge with the grain, including the two short returns.
  function board(x,y,w,h,back,front,tint,flare=0){
    const g=new THREE.BoxGeometry(w,h,front-back);
    const {position:p,normal:n,uv}=g.attributes;
    for(let i=0;i<p.count;i++){
      const k=p.getY(i)>0?1:-1;
      const a=p.getX(i)+k*Math.sign(p.getX(i))*flare;
      const b=p.getY(i),d=p.getZ(i)+(p.getZ(i)>0?k*flare:0);
      p.setXYZ(i,a,b,d);
      const u=Math.abs(n.getX(i))>.5?d:a+x,v=Math.abs(n.getY(i))>.5?d:b+y;
      uv.setXY(i,.52+(w>h?v:u)/1450,.39+(w>h?u:v)/830);
    }
    if(flare)g.computeVertexNormals();
    piece(oak,g,x,y,(back+front)*.5,tint);
  }
  // Turn a profile on the vertical axis or on the clock spindle. The
  // optional third coordinate models shadow in the grooves of a turning.
  function turn(m,c,x,y,z,rows,forward=false,n=24,depth=1){
    const g=new THREE.LatheGeometry(rows.map(([r,h])=>new THREE.Vector2(r,h)),n);
    const {uv,position:p}=g.attributes,k=g.userData.hearthLight=[];
    for(let i=0;i<p.count;i++){
      const row=rows[i%rows.length];
      k.push(row[2]??1);
      if(m===oak)uv.setXY(i,.25+uv.getX(i)*.43,.5+row[1]/860);
    }
    if(depth!==1)g.scale(1,1,depth);
    if(forward)g.rotateX(tau/4);
    piece(m,g,x,y,z,c);
  }
  function pin(x,y,z,r,h,c){
    piece(metal,new THREE.CylinderGeometry(r,r,h,16).rotateX(tau/4),x,y,z,c);
  }

  // Recessed walnut panel, stiles and paired turned pilasters.
  board(0,27,376,660,0,20,"#70432c");
  board(0,175,318,326,20,68,ebony);
  board(0,-274.5,318,47,20,76,walnut);
  board(0,-254,274,7,76,81,"#a76b3c");
  board(0,-292.5,318,11,76,94,ebony,2);
  for(const s of [-1,1]){
    const x=185*s;
    board(x,25,50,638,4,84,"#754026");
    board(149*s,29,22,610,20,89,walnut);
    board(134*s,-119,8,264,20,47,ebony);
    board(140*s,29,4,610,89,92,"#b88049");
    board(x,-282,56,32,4,126,ebony,2);
    board(x,313,58,20,4,128,ebony,1);
    turn(oak,walnut,x,0,104,[
      [24,-266],[25,-262,1.3],[24,-258],[19,-254,.61],[19,-248],
      [24,-242],[23,-236,1.18],[18,-230,.55],[22,-225],[26,-215],
      [26,-205],[23,-189],[17,-166],[19,-155,.58],[26,-151],
      [27,-146,1.27],[22,-140],[19,-133,.58],[21,-126],[21,218],
      [19,226,.54],[24,230],[25,234,1.31],[19,239],[18,265],
      [22,270,.56],[26,278],[26,288,1.2],[20,296],[24,303]
    ]);
    for(const y of [-246,-146,233,272]){
      const r=y===-146?28:25;
      turn(metal,y===-146?"#ad7643":"#69412b",x,y,104,[[r-4,-4],[r,-1],[r,2],[r-4,4]]);
    }
  }
  // Mitred crown and apron. The lower courses step in to a drop finial.
  for(const [y,w,h,z,c,f] of [
    [328,446,10,113,ebony,3],[359,410,52,97,walnut],[392,437,14,121,ebony,5],
    [407,470,16,127,walnut,8],[419,492,8,137,"#ae6838",2],[437,426,28,108,ebony],
    [464,282,26,85,walnut,-13],[482,260,10,86,"#683522",3],[491,268,8,90,"#995936",2],
    [-303,452,10,135,walnut,-2],[-313,425,10,123,ebony,-3],[-325,394,14,114,walnut,-5],
    [-345,317,26,97,"#7c4026",-17],[-363,273,10,82,ebony,-4]
  ])board(0,y,w,h,2,z,c,f);
  // Routed shoulder above the dial, with two oxblood corner blocks.
  for(const s of [-1,1])board(0,359+s*20,320,10,97,108,ebony,s*3);
  for(const x of [-185,185]){
    board(x,359,48,48,97,119,"#70402c");
    turn(metal,"#ac7037",x,359,119,[[14,-1],[13,3],[10,5],[9,3,.45],[3,3]],true);
    pin(x,359,124,5,6,gilt);
    turn(oak,walnut,x,-332,89,[[1,-16],[6,-13],[10,-8],[9,-4,.51],[12,0]],false,16);
  }
  // Half-round underneath so the entire carved shoulder meets the apron.
  turn(oak,walnut,0,0,42,[
    [1,-516],[12,-511],[18,-503],[19,-494],[14,-485],[9,-481,.55],
    [16,-476],[29,-474],[32,-467],[36,-455,.64],[47,-446],[63,-442],
    [65,-435,1.36],[57,-431,.63],[55,-418],[61,-397],[66,-391],[66,-368]
  ],false,32,.56);

  // Brass pendulum suspended behind the dial, fluted rod and rating nut.
  for(const s of [-1,0,1]){
    const r=s?3:5;
    piece(metal,new THREE.CylinderGeometry(r,r,185,10),s*8,-54,48,s?"#ab7538":gilt);
  }
  turn(metal,gilt,0,-167,56,[
    [4,-21],[45,-15],[54,-7],[56,-3],[56,0],[54,4],[50,5,.55],[49,7],
    [47,10,1.12],[36,13],[19,16],[5,17],[1,18]
  ],true,48);
  pin(0,-167,74,3,3,"#ad7738");
  turn(metal,"#ad7738",0,-229,52,[[3,-10],[5,-8],[5,-4],[10,-3],[10,2],[4,4],[4,12]]);

  // Two inlaid arcs in the exposed corners above the bezel. Stop the
  // arcs before the vertical moulding so a sliver of walnut remains.
  for(const s of [-1,1]){
    const a=s>0?.62:Math.PI-1.17;
    piece(metal,new THREE.RingGeometry(158,161,24,1,a,.55),0,dial,68.6,"#a36639");
    pin(118*s,296,69,6,4,"#6b391f");
    pin(118*s,296,72,3,3,gilt);
  }

  // Recessed enamel dial, two rolled beads on the cast bezel.
  turn(metal,"#89522f",0,dial,0,[
    [150,65],[150,96],[154,102],[154,107],[151,111,.48],[152,117],
    [149,123],[145,125,1.45],[142,122],[142,117,.5],[140,115],[138,110]
  ],true,80);
  turn(metal,gilt,0,dial,0,[[142,114],[141,117],[139,118],[138,116],[138,111]],true,80);
  const plate=new THREE.RingGeometry(2,140,80,22);
  const pos=plate.attributes.position,shade=plate.userData.hearthLight=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),r=Math.hypot(x,y)/140;
    const age=Math.sin(.19*x+1.3*Math.sin(.27*y))*Math.cos(.13*y-.3*x);
    shade.push(1-.32*r**10+.058*age+.026*Math.sin(x*7+y*18));
  }
  piece(plain,plate,0,dial,111,"#efd49a");
  // Fine double rule on the minute track, and a much fainter inner ring.
  for(const r of [86,129,137]){
    const g=new THREE.RingGeometry(r,r+1,96);
    piece(plain,g,0,dial,111.5,r===86?"#c4a16a":"#765032");
  }

  // Printed indices share one planar mesh. Positive angles proceed
  // clockwise from noon. The tall Roman type uses a clockmaker’s IIII.
  const marks=[],indices=[];
  function stroke(a,x,y,u,v,w){
    const C=Math.cos(a),S=Math.sin(a),i=marks.length/3;
    for(const [p,q] of [[x-w/2,y],[x+w/2,y],[u+w/2,v],[u-w/2,v]]){
      marks.push(p*C+q*S,q*C-p*S,0);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const hours=["XII","I","II","III","IIII","V","VI","VII","VIII","IX","X","XI"];
  for(let i=0;i<60;i++){
    const a=i*tau/60;
    stroke(a,0,i%5?133:130,0,137,i%5?1.3:3.1);
    if(i%5)continue;
    const label=hours[i/5],width=label.length*10+(label.includes("X")||label.includes("V")?7:0);
    let x=-width/2;
    for(const ch of label){
      if(ch==="I"){
        stroke(a,x+5,88,x+5,128,4.7);
        x+=10;
      }else{
        stroke(a,x+(ch==="X"?14:8),88,x+3,128,4.7);
        stroke(a,x+(ch==="X"?3:9),88,x+14,128,1.9);
        x+=17;
      }
    }
    for(const y of [88,128])stroke(a,0,y-.85,0,y+.85,width);
  }
  const print=new THREE.BufferGeometry();
  print.setAttribute("position",new THREE.Float32BufferAttribute(marks,3));
  print.setIndex(indices);print.computeVertexNormals();
  piece(plain,print,0,dial,112,"#221815");
  // Two recessed winding squares inside the chapter ring. The small
  // bosses around the shafts have a dark return and a raised brass lip.
  for(const x of [-49,49]){
    turn(metal,"#91643d",x,dial-59,111,[[8,-1],[8,2],[7,3],[5,3],[5,1,.55]],true,16);
    pin(x,dial-59,111,5,2,dark);
    piece(metal,new THREE.BoxGeometry(4,4,3).rotateZ(tau/9),x,dial-59,113.5,"#a78252");
  }

  // Pierced steel hands stopped at 10:08. The hour hand advances with
  // the minutes. Each shaft clears the other and the winding holes.
  function hand(angle,length,z,r){
    const path=new THREE.Shape(),b=length*.66;
    path.moveTo(0,-12);
    for(const [x,y] of [[3,0],[2,b-15],[r,b],[2,b+13],[0,length],[-2,b+13],
      [-r,b],[-2,b-15],[-3,0]])path.lineTo(x,y);
    path.closePath();
    const hole=new THREE.Path();
    hole.moveTo(0,b-8);hole.lineTo(2,b);hole.lineTo(0,b+8);hole.lineTo(-2,b);hole.closePath();
    path.holes.push(hole);
    const g=new THREE.ExtrudeGeometry(path,{depth:2,bevelEnabled:false});
    piece(metal,g.rotateZ(-angle),0,dial,z,"#231c1a");
  }
  hand(tau*(10+8/60)/12,94,117,7);
  hand(tau*8/60,129,121,5);
  pin(0,dial,119,10,18,dark);
  pin(0,dial,130,6,4,gilt);
  pin(0,dial,133,3,2,dark);
}
