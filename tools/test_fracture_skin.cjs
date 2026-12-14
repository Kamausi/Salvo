// Verify color, material, texture and triangle area continuity across an
// oblique cut. Restoring the level must leave all shared resources intact.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const assert=require("node:assert/strict"),THREE=require("../src/vendor/three-r128.js");
const read=file=>fs.readFileSync(path.join(__dirname,"../src/environment",file+".js"));
const {create}=vm.runInNewContext(read("fracture-skin")+"\nSalvoFractureSkin",{THREE});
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
