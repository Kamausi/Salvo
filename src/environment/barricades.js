// Field repairs. The six independently removable parts are the visual
// counterpart of native box kind 20. Their array order is part of replay.
const RAIL_HALF_DEPTH = .022, POST_HALF_DEPTH = .044;
let barrierTimber, barrierIron;
function barricadeMaterials() {
  if (barrierTimber) return;
  packingMaterials();
  // Reuse the stock sheets and wet-weather shader. Avoid the box-collapse
  // patch on MAT.planks: these boards are already hidden by the native event.
  const {map, normalMap} = MAT.planks;
  barrierTimber = std({ map, normalMap, normalScale: new THREE.Vector2(.94,.94), roughness:.83 });
  barrierTimber.color.setRGB(1.57,1.83,2.04);
  barrierIron = std({ metalness:.53, roughness:.51 });
  SHARED_MATS.add(barrierTimber);
  SHARED_MATS.add(barrierIron);
}

// Extrude along the grain. Separate faces give crisp light breaks where a
// plane meets the worn arris. A narrow UV island never crosses the dark seam
// between the thirteen boards of the common weathered planks scan.
function sawnTimber(length, upright, row, tint, random) {
  const h = upright ? .05 : .1, d = upright ? POST_HALF_DEPTH : RAIL_HALF_DEPTH;
  const color = lin(tint), offset = random(), span = upright ? .41 : .806;
  const positions=[], colors=[], uv=[], triangles=[], cuts=[], caps=[[],[]];
  const n = Math.ceil(length/.235);
  const checks=[-.047,.047].map(y=>(y+.013*(random()-.5))*(random()<.5?-1:1));
  for (let i=0;i<=n;i++) {
    const x = length*(i/n-.5), edge = i===0 || i===n;
    const cut = () => .0023+.0024*random()+(random()**7)*.007+(edge ? .003 : 0);
    const a=cut(), b=cut(), c=cut(), e=cut();
    const contour=[
      [-h+a,-d],[h-b,-d],[h,-d+b],[h,d-c],
      [h-c,d],[-h+e,d],[-h,d-e],[-h,-d+a]
    ];
    const fade = upright ? .24+.76*Math.min(1,(x+length*.5)/.37)
                         : edge ? .71 : i===1 || i===n-1 ? .82 : 1;
    const distance=Math.min(i,n-i);
    const split=checks[x<0?0:1]+.01*(random()-.5);
    const depth=distance===0 ? .74+.26*random() : distance===1 ? .19*random() : 0;
    cuts.push({x,contour,split,depth,light:fade*(.89+.21*random())});
  }
  function vertex(cut, index, v, gain) {
    const [y,z] = cut.contour[index], light = cut.light * gain;
    positions.push(cut.x,y,z);
    colors.push(color.r*light, color.g*light, color.b*light);
    uv.push(offset+cut.x/2.61,(row+v)/13);
  }
  for (let edge=0;edge<8;edge++) {
    const next=(edge+1)%8, first=positions.length/3;
    const bevel=edge%2, across=bevel ? .043 : edge%4===0 ? span : d*4.1;
    // Small end checks taper away from the saw cut on the two broad
    // faces. Give the split a recessed bottom, catching light on one lip.
    const checked=!upright&&(edge===0 || edge===4), stride=checked?5:2;
    for (let i=0;i<cuts.length;i++) {
      const gain = bevel ? 1.25+.38*random() : 1;
      vertex(cuts[i],edge,-across*.5,gain);
      if (checked) {
        const cut=cuts[i], sign=edge===0?-1:1;
        for (const t of [-1,0,1]) {
          const y=cut.split-sign*t*(.0018+.0031*cut.depth);
          positions.push(cut.x,y,sign*(d-(t===0 ? .004*cut.depth : 0)));
          const light=cut.light*(1+cut.depth*(t===0 ? -.79 : t===-1 ? .25 : 0));
          colors.push(color.r*light,color.g*light,color.b*light);
          uv.push(offset+cut.x/2.61,(row-sign*span*.5*y/h)/13);
        }
      }
      vertex(cuts[i],next,across*.5,gain);
      if (i===0 || i===n) {
        const ring=caps[i===0?0:1];
        for (let j=0;j<stride-1;j++) ring.push(first+i*stride+j);
      }
      if (i===0) continue;
      for (let j=0;j<stride-1;j++) {
        const k=first+stride*(i-1)+j,l=k+stride;
        triangles.push(k,k+1,l,l,k+1,l+1);
      }
    }
  }
  // Close the cut ends with the actual split silhouette. Triangulating the
  // concave end profile avoids a sliver spanning the opening of each check.
  caps.forEach((indices,end)=>{
    const first=positions.length/3, cut=cuts[end?n:0];
    const profile=indices.map(i=>new THREE.Vector2(positions[3*i+1],positions[3*i+2]));
    const light=cut.light*(end&&upright ? 1.51 : 1);
    for (const {x:y,y:z} of profile) {
      positions.push(cut.x,y,z);
      colors.push(color.r*light,color.g*light,color.b*light);
      uv.push(offset+z*.64,(row+4*y)/13);
    }
    for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(profile,[]))
      triangles.push(first+a,first+(end?b:c),first+(end?c:b));
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,barrierTimber);
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

// One hardware mesh per rail, so a broken plank takes both its fixing plates
// with it. The post axes are transformed back into the sloping rail's space.
function barricadeBolts(rail, postX, side, random) {
  const batch=new Batch(), transform=new THREE.Matrix4();
  const angle=rail.rotation.z, cos=Math.cos(angle), sin=Math.sin(angle);
  function add(geo, x, y, z, tint, yaw) {
    transform.makeRotationZ(yaw);
    transform.setPosition(x,y,side*(RAIL_HALF_DEPTH+z));
    batch.add(geo,transform,tint);
  }
  function cap(radius, h, faces) {
    return new THREE.CylinderGeometry(radius,radius,h,faces).rotateX(Math.PI*.5);
  }
  const plate=new THREE.BoxGeometry(.044,.142,.003), face=new THREE.BoxGeometry(.038,.136,.003);
  const washer=cap(.016,.002,10), bolt=cap(.010,.005,6);
  for (const sign of [-1,1]) {
    const x=(sign*postX-rail.position.x)/cos;
    const rust=random()<.46?"#794e3c":"#615347";
    add(plate,x,0,.001,rust,-angle);
    add(face,x,0,.003,"#373a38",-angle);
    for (const y of [-.047,.047]) {
      const px=x+sin*y, py=cos*y;
      add(washer,px,py,.005,rust,0);
      add(bolt,px,py,.008,"#989383",random()*Math.PI);
    }
  }
  const metal=batch.mesh(barrierIron,false);
  rail.add(metal);
}

function fieldBarricade(group, length, height, boxIndex) {
  barricadeMaterials();
  const random=rng32(219713+MAPID*7937+boxIndex*953);
  const timber=["#eee3ce","#fff0d7","#d9d2bd","#d8b693","#f5eada"];
  const row=Math.floor(random()*13), postX=length*.5-.12;
  const planks=[];
  // Alternate sides of the posts as in the original. The large-map barrier
  // tops are only 1 m high. Fit the upper rail below that silhouette.
  const first=.159, step=(height-.29)/3;
  for (let k=0;k<4;k++) {
    const side=k%2?1:-1, width=length-.044-random()*.06;
    const board=sawnTimber(width,false,(row+k*5)%13,timber[Math.floor(random()*timber.length)],random);
    board.position.set((random()-.5)*.033,first+k*step,side*(POST_HALF_DEPTH+RAIL_HALF_DEPTH));
    board.rotation.z=(random()-.5)*.031;
    barricadeBolts(board,postX,side,random);
    planks.push(board);
  }
  for (const side of [-1,1]) {
    const post=sawnTimber(height,true,(row+(side<0?7:11))%13,"#d1c0a5",random);
    post.rotation.z=Math.PI*.5;
    post.position.set(postX*side,height*.5,0);
    planks.push(post);
  }
  group.add(...planks);
  return planks;
}
