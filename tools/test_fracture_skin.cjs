// Verify color, material, texture and triangle area continuity across an
// oblique cut. Restoring the level must leave all shared resources intact.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const assert=require("node:assert/strict"),THREE=require("../src/vendor/three-r128.js");
const read=file=>fs.readFileSync(path.join(__dirname,"../src/environment",file+".js"));
const {create}=vm.runInNewContext(read("fracture-skin")+"\nSalvoFractureSkin",{THREE,Math});
const group=new THREE.Group(),opaque=new THREE.MeshStandardMaterial(),trim=opaque.clone();
const panel={i:47,x0:-2,x1:2,y0:0,h:2,z0:-.1,z1:.1};
function skin(id,z,material,indexed){
  const plane=new THREE.PlaneGeometry(4,2,2,2).translate(0,1,z);
  const g=indexed?plane:plane.toNonIndexed(), pos=g.attributes.position;
  const tint=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++)tint.set([.31,pos.getY(i)*.12,.089],3*i);
  g.setAttribute("color",new THREE.BufferAttribute(tint,3));
  g.setAttribute("bid",new THREE.BufferAttribute(new Float32Array(pos.count).fill(id+1),1));
  group.add(new THREE.Mesh(g,material));
}
skin(47,.1,opaque,true);
skin(47,.16,trim,false);
skin(48,0,opaque,true);
const cut=create(group);
assert.equal(cut(panel,{...panel,x0:1,x1:1.3}).material.length,2);
assert.equal(cut({...panel,i:99},panel),null);
let area=0;
const close=(x,y)=>assert.ok(Math.abs(x-y)<.00001,x+" versus "+y);
for(const x of [-2,0])for(const y of [0,1]){
  const m=cut(panel,{...panel,x0:x,x1:x+2,y0:y,h:y+1});
  assert.equal(m.material[0],opaque);assert.equal(m.material[1],trim);
  assert.equal(m.geometry.groups.length,2);
  const {position,uv,normal,color,bid}=m.geometry.attributes;
  const v=i=>new THREE.Vector3().fromBufferAttribute(position,i).add(m.position);
  for(let i=0;i<position.count;i++){
    const p=v(i);
    if(i%3===0)area+=new THREE.Triangle(p,v(i+1),v(i+2)).getArea();
    close(p.x/4+.5,uv.getX(i));close(p.y/2,uv.getY(i));
    close(.12*p.y,color.getY(i));
    close(p.z>.13?.16:.1,p.z);
    assert.equal(normal.getZ(i),1);assert.equal(bid.getX(i),0);
  }
  m.geometry.dispose();
}
close(area,16);
assert.equal(group.children[0].geometry.attributes.bid.getX(0),48);
console.log("Fracture clipping preserved paint, overhanging trim, materials, UVs, normals, area and part isolation.");

// Only siding should fold. Preserve every vertex on the trim material,
// including fragments that occupy the same batch as the buckled panel.
opaque.userData.ferroSkin=true;
const mixed=cut({...panel,role:"wall",material:"metal",face:"+z"},{...panel,x1:0,h:1},81);
const fixed=mixed.geometry.groups.find(g=>mixed.material[g.materialIndex]===trim);
const trimData=()=>Object.values(mixed.geometry.attributes).map(a=>
  a.array.slice(fixed.start*a.itemSize,(fixed.start+fixed.count)*a.itemSize));
const originalTrim=trimData();
mixed.userData.peel(26);
assert.deepEqual(trimData(),originalTrim);
mixed.geometry.dispose();

// Real wall proportions. Both sides of a shared oblique cut must meet at
// release; interior and exterior paint then move with the same piece.
function foldedWall(face,seed){
  const axis=face.endsWith("x")?"z":"x",depth=axis==="x"?"z":"x";
  const a=new THREE.Group();
  const b={i:9,role:"wall",material:"metal",face,y0:1,h:2.2,
    [axis+"0"]:-1.5,[axis+"1"]:1.5,[depth+"0"]:-.09,[depth+"1"]:.09};
  const g=new THREE.BoxGeometry(b.x1-b.x0,1.2,b.z1-b.z0,1,2,1).translate(0,1.6,0);
  const {position,uv}=g.attributes;
  const light=uv.clone();
  for(let i=0;i<uv.count;i++)light.setXY(i,.01+.7*uv.getX(i),.1+.6*uv.getY(i));
  g.setAttribute("uv2",light);
  g.setAttribute("bid",new THREE.BufferAttribute(new Float32Array(position.count).fill(10),1));
  g.setAttribute("color",new THREE.BufferAttribute(new Float32Array(position.count*3).fill(.3),3));
  const source=position.array.slice();
  a.add(new THREE.Mesh(g,opaque));
  const splitter=create(a),summary=[];
  let total=0;
  const edges=[];
  for(let part=0;part<2;part++){
    const m=splitter(b,{...b,[axis+"0"]:(part-1)*1.5,[axis+"1"]:part*1.5},seed+part);
    const {position:pos,normal,uv:base,uv2,color}=m.geometry.attributes;
    const paint=color.array.slice(),rest=pos.array.slice(),start=normal.array.slice();
    const v=i=>new THREE.Vector3().fromBufferAttribute(pos,i);
    const peel=m.userData.peel;
    const seam=[[],[]];
    peel(0);
    assert.equal(m.scale.lengthSq(),3);
    for(let i=0;i<pos.count;i++){
      const local=v(i),p=local.clone().add(m.position);
      if(i%3===0)total+=new THREE.Triangle(local,v(i+1),v(i+2)).getArea();
      close(uv2.getX(i),.01+.7*base.getX(i));
      close(uv2.getY(i),.1+.6*base.getY(i));
      if(Math.abs(p.y-b.y0)<1e-6)seam[0].push(p[axis]);
      if(Math.abs(p.y-b.h)<1e-6)seam[1].push(p[axis]);
    }
    edges.push(seam.map(points=>part?Math.min(...points):Math.max(...points)));
    peel(5);
    const early=pos.array.slice();
    peel(26);
    let delta=0,normalDelta=0;
    for(let i=0;i<pos.count;i++){
      const d=v(i).distanceTo(new THREE.Vector3().fromArray(rest,3*i));
      const first=new THREE.Vector3().fromArray(early,3*i).distanceTo(new THREE.Vector3().fromArray(rest,3*i));
      assert.ok(first<=d*.25+1e-6,"panel exploded apart at release");
      delta=Math.max(delta,d);
      normalDelta=Math.max(normalDelta,new THREE.Vector3().fromBufferAttribute(normal,i)
        .distanceTo(new THREE.Vector3().fromArray(start,3*i)));
      close(new THREE.Vector3().fromBufferAttribute(normal,i).length(),1);
      assert.ok(m.geometry.boundingSphere.containsPoint(v(i)));
    }
    assert.ok(delta>.1&&delta<.42,"unbounded or absent sheet curl");
    assert.ok(normalDelta>.2);
    assert.ok(color.array.some(x=>x>.45),"missing exposed metal");
    const result=pos.array.slice();
    const version=pos.version;
    peel(90);
    assert.equal(pos.version,version,"settled folds should not trigger further GPU uploads");
    peel(0);
    assert.deepEqual(pos.array,rest);
    assert.deepEqual(color.array,paint);
    assert.deepEqual(normal.array,start);
    peel(26);
    assert.deepEqual(pos.array,result);
    summary.push(result);
    m.geometry.dispose();
  }
  close(total,2*(3*1.2+.18*3+.18*1.2));
  assert.deepEqual(position.array,source);
  assert.ok(Math.abs(edges[0][1]-edges[0][0])>.16);
  close(edges[0][0],edges[1][0]);
  close(edges[0][1],edges[1][1]);
  return summary;
}
const folded=foldedWall("+x",123);
assert.deepEqual(folded,foldedWall("+x",123));
assert.notDeepEqual(folded,foldedWall("+x",129));
foldedWall("-z",29);
console.log("Seeded cladding folds, normal response, reverse faces, lightmap UVs and release continuity passed.");

// Old Town cuts use the bearing wall and seam coordinates, not the random
// state of a moving piece. Check both orientations, a four-way intersection,
// two independently released halves, and closed sections viewed edge-on.
function plaster(face,id=81){
  const horizontal=face.endsWith("z"),axis=horizontal?"x":"z",depth=horizontal?"z":"x";
  const width=3.625,height=2.5,thickness=.1875,mid=-4.375,across=9.125;
  const wall={i:id,role:"wall",face,y0:1,h:1+height,
    [axis+"0"]:mid-width/2,[axis+"1"]:mid+width/2,
    [depth+"0"]:across-thickness/2,[depth+"1"]:across+thickness/2};
  // A dense enough indexed run to exercise on-demand range culling.
  const g=new THREE.BoxGeometry(wall.x1-wall.x0,height,wall.z1-wall.z0,12,7,4)
    .translate((wall.x0+wall.x1)/2,1+height/2,(wall.z0+wall.z1)/2);
  const {position:p,uv}=g.attributes;
  const paint=new Float32Array(3*p.count);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    uv.setXY(i,x*.4+z*.09,y*.2);
    paint.set([.31+.02*x,.12*y,.29+.02*z],3*i);
  }
  const uv2=uv.clone();
  for(let i=0;i<uv.count;i++)uv2.setXY(i,.21+.37*uv.getX(i),.45+.63*uv.getY(i));
  g.setAttribute("color",new THREE.BufferAttribute(paint,3));
  g.setAttribute("bid",new THREE.BufferAttribute(new Float32Array(p.count).fill(id+1),1));
  g.setAttribute("uv2",uv2);
  const scene=new THREE.Group();
  scene.add(new THREE.Mesh(g,opaque));
  const split=create(scene,0),original=p.array.slice(),corners=new Map(),line=[];
  let area=0,volume=0;
  for(let a=0;a<2;a++)for(let j=0;j<2;j++){
    const body={...wall,[axis+"0"]:mid+(a-1)*width/2,[axis+"1"]:mid+a*width/2,
      y0:1+j*height/2,h:1+(j+1)*height/2};
    const m=split(wall,body,a+491*j);
    assert.equal(m.userData.stoneCore,true);
    assert.equal(m.scale.lengthSq(),3,"must not shrink before separation");
    assert.equal(m.material[0],opaque);
    const {position:q,uv:t,uv2:light,color,normal,bid}=m.geometry.attributes;
    const seam=m.geometry.groups.at(-1).start;
    const repeat=split(wall,body,59843);
    assert.deepEqual(q.array,repeat.geometry.attributes.position.array);
    repeat.geometry.dispose();
    assert(q.count<5000,"excessive subdivision");
    const v=i=>new THREE.Vector3().fromBufferAttribute(q,i).add(m.position);
    const flux=new THREE.Vector3();
    for(let i=0;i<q.count;i+=3){
      const pa=v(i),pb=v(i+1),pc=v(i+2);
      const n=new THREE.Vector3().crossVectors(pb.sub(pa),pc.sub(pa));
      assert(n.lengthSq()>1e-20,"zero-area triangle at clipping knot");
      flux.add(n);
      volume+=pa.dot(n)/6;
      if(i<seam)area+=.5*n.length();
      for(let k=i;k<i+3;k++){
        const pt=v(k),norm=new THREE.Vector3().fromBufferAttribute(normal,k);
        assert.equal(bid.getX(k),0);
        close(norm.length(),1);
        if(i<seam){
          close(t.getX(k),pt.x*.4+pt.z*.09);close(t.getY(k),pt.y*.2);
          close(light.getX(k),.21+.37*t.getX(k));close(light.getY(k),.45+.63*t.getY(k));
          close(color.getX(k),.31+.02*pt.x);close(color.getY(k),.12*pt.y);
          close(color.getZ(k),.29+.02*pt.z);
        }else{
          assert(n.dot(norm)>=-1e-8,"inside-out fresh stone face");
          const key=pt.toArray().map(x=>Math.round(x*10000)).join('/');
          if(!corners.has(key))corners.set(key,new Set());
          corners.get(key).add(a*2+j);
          if(Math.abs(norm[axis])>.72)line.push(pt[axis]-mid);
        }
      }
    }
    close(flux.length(),0);
    m.geometry.dispose();
  }
  for(const cells of corners.values())assert(cells.size>=2,"unmatched stone return");
  const span=Math.max(...line)-Math.min(...line);
  assert(span>.11&&span<.38,"straight or unbounded plaster break");
  close(area,2*(width*height+width*thickness+height*thickness));
  close(volume,width*height*thickness);
  assert.deepEqual(p.array,original);
  g.dispose();
  return line;
}
assert.notDeepEqual(plaster("+x"),plaster("+x",83));
plaster("-z");
console.log("Vellara wall seams interlock across both axes, close the exposed core and preserve paint, UVs and volume.");

// Native roof contacts stop at the walls. The painted slab does not.
// Exercise overhangs, an interior cell, a lightmapped underside, and a
// narrower, overlapping finish. Separate debris seeds must still interlock.
function roofCuts(id,layers,nx,nz){
  const room={i:id,role:"roof",x0:-10.25,x1:-4.75,z0:5,z1:9,y0:6.09,h:6.25};
  const scene=new THREE.Group(),plate=[],snapshots=[];
  const width=room.x1-room.x0,depth=room.z1-room.z0;
  for(const [lo,hi,rim,material] of layers){
    const slab=new THREE.BoxGeometry(width+2*rim,hi-lo,depth+2*rim,rim?1:9,1,rim?1:7)
      .translate((room.x0+room.x1)/2,(hi+lo)/2,(room.z0+room.z1)/2);
    const g=material===trim?slab.toNonIndexed():slab;
    if(slab!==g)slab.dispose();
    const {position:p,uv}=g.attributes,paint=new Float32Array(p.count*3),light=uv.clone();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      uv.setXY(i,x*.31+y*.08,z*.27);light.setXY(i,x*.04+.68,z*.04+.2);
      paint.set([x*.01+.6,y*.06,z*.05],3*i);
    }
    g.setAttribute("color",new THREE.BufferAttribute(paint,3));
    g.setAttribute("uv2",light);
    g.setAttribute("bid",new THREE.BufferAttribute(new Float32Array(p.count).fill(id+1),1));
    scene.add(new THREE.Mesh(g,material));
    snapshots.push(p.array.slice());
    const box=new THREE.Box3().setFromBufferAttribute(p),s=box.getSize(new THREE.Vector3());
    plate.push({box,material,area:2*(s.x*s.z+s.x*s.y+s.y*s.z),volume:s.x*s.y*s.z});
  }
  const split=create(scene,0),corners=new Map(),seams=[[],[]],positions=[];
  const returns=new Map();
  let area=0,volume=0;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const cell={...room,x0:room.x0+width*i/nx,x1:room.x0+width*(i+1)/nx,
      z0:room.z0+depth*j/nz,z1:room.z0+depth*(j+1)/nz};
    const m=split(room,cell,491*i+j),repeat=split(room,cell,56918);
    assert.equal(m.userData.stoneCore,true);
    assert.equal(m.scale.lengthSq(),3);
    const {position:p,normal:n,color:c,uv,uv2,bid}=m.geometry.attributes;
    assert.deepEqual(p.array,repeat.geometry.attributes.position.array);
    repeat.geometry.dispose();
    assert.ok(p.count<20000,"runaway roof clipping: "+p.count);
    const vertex=k=>new THREE.Vector3().fromBufferAttribute(p,k).add(m.position);
    const flux=new THREE.Vector3();
    const groups=m.geometry.groups;
    for(let q=0;q<groups.length;q++){
      const {start,count,materialIndex}=groups[q],source=q<plate.length;
      if(source)assert.equal(m.material[materialIndex],plate[q].material);
      for(let k=start;k<start+count;k+=3){
        const a=vertex(k),b=vertex(k+1),d=vertex(k+2);
        const face=b.sub(a).cross(d.sub(a));
        assert.ok(face.lengthSq()>1e-20,"degenerate roof facet");
        flux.add(face);
        volume+=a.dot(face)/6;
        if(source)area+=face.length()*.5;
        else{
          // Each seam is monotone along its principal axis. Its projection
          // is exactly the length of the plate times the exposed depth.
          const material=m.material[materialIndex];
          const projected=Math.max(Math.abs(face.x),Math.abs(face.z))*.5;
          returns.set(material,(returns.get(material)||0)+projected);
        }
        for(let h=k;h<k+3;h++){
          const pt=vertex(h),normal=new THREE.Vector3().fromBufferAttribute(n,h);
          close(normal.length(),1);
          assert.ok(face.dot(normal)>0,"inverted roof face");
          assert.equal(bid.getX(h),0);
          if(source){
            close(uv.getX(h),pt.x*.31+pt.y*.08);close(uv.getY(h),pt.z*.27);
            close(uv2.getX(h),pt.x*.04+.68);close(uv2.getY(h),pt.z*.04+.2);
            close(c.getX(h),pt.x*.01+.6);close(c.getY(h),pt.y*.06);close(c.getZ(h),pt.z*.05);
          }else{
            const key=pt.toArray().map(x=>Math.round(x*10000)).join('/');
            if(!corners.has(key))corners.set(key,new Set());
            corners.get(key).add(i*nz+j);
            const alongX=Math.abs(normal.z)>.71;
            if(alongX&&j===0)seams[1].push(pt.z);
            if(!alongX&&i===0)seams[0].push(pt.x);
            if(i===0&&j===0)positions.push(pt.x,pt.z);
          }
        }
      }
    }
    if(layers.length===1)close(flux.length(),0);
    m.geometry.dispose();
  }
  for(const cells of corners.values())assert(cells.size>=2,"orphan roof seam");
  for(const axis of seams){
    const span=Math.max(...axis)-Math.min(...axis);
    assert(span>.1&&span<.38,"straight or unbounded roof break");
  }
  close(area,plate.reduce((a,s)=>a+s.area,0));
  close(volume,plate.reduce((a,s)=>a+s.volume,0));
  // The overhanging course encloses the upper part of the soffit. Count
  // this shared depth only once, while preserving all original surfaces.
  for(let i=0;i<plate.length;i++){
    const {box,material}=plate[i],size=box.getSize(new THREE.Vector3());
    const h=(plate[i+1]?.box.min.y??box.max.y)-box.min.y;
    close(returns.get(material),2*h*((nx-1)*size.z+(nz-1)*size.x));
  }
  const other=create(scene,1)(room,{...room,x1:-7.5},51);
  assert.equal(other.userData.stoneCore,undefined,"non-Vellara roof changed");
  other.geometry.dispose();
  for(let i=0;i<scene.children.length;i++){
    assert.deepEqual(scene.children[i].geometry.attributes.position.array,snapshots[i]);
    scene.children[i].geometry.dispose();
  }
  return positions;
}
const gable=[[6.09,6.29,.12,opaque]];
assert.notDeepEqual(roofCuts(21,gable,2,2),roofCuts(25,gable,2,2));
roofCuts(42,[[6.14,6.4,.17,opaque]],3,3);
roofCuts(60,[[6.11,6.24,.355,trim]],3,2);
roofCuts(73,[[6.09,6.25,0,opaque],[6.14,6.4,.17,trim]],3,2);
console.log("Old Town roof plates retain their full eaves, shared jagged returns, signed volume, paint and lightmaps.");
