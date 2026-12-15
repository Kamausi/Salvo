// node tools/test_vellara_hamper.cjs — inspect the generated contact
// surfaces, independent of the room allocator and the browser's canvas.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const src=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const rng=src('game.js').split('\n').find(s=>s.startsWith('function rng32('));
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const parts=[];
const hamper=vm.runInNewContext([rng,src('environment/vellara-tailor.js'),'vellaraClothHamper'].join('\n'),{
  THREE,BK:{vellaraTailorPrint:1},
  fput(key,g,f,u,y,z){
    const mesh=new THREE.Mesh(g,material);
    mesh.position.set(u,y,z);mesh.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(mesh,true);
    assert(box.min.x>-.38&&box.max.x<.38&&box.min.z>0&&box.max.z<.38,'outside luggage bay');
    assert(box.min.y>=-1e-6&&box.max.y<.91,'above free space or below tile');
    density(g,key==='wood'?256:1024);
    parts.push({key,g,box,mesh});
  }
});

// A triangle may look sharp along both edges but stretch on the diagonal.
// Require a positive Gram matrix for the UV metric minus the target metric.
function density(g,size){
  const {position:p,uv}=g.attributes;
  const x=new THREE.Vector3(),a=x.clone(),b=x.clone();
  const u=new THREE.Vector2(),c=u.clone(),d=u.clone();
  for(let t=0;t<g.index.count;t+=3){
    const [i,j,k]=g.index.array.subarray(t,t+3);
    x.fromBufferAttribute(p,i);u.fromBufferAttribute(uv,i);
    a.fromBufferAttribute(p,j).sub(x).multiplyScalar(512);
    b.fromBufferAttribute(p,k).sub(x).multiplyScalar(512);
    c.fromBufferAttribute(uv,j).sub(u).multiplyScalar(size);
    d.fromBufferAttribute(uv,k).sub(u).multiplyScalar(size);
    const aa=c.dot(c)-a.dot(a),bb=d.dot(d)-b.dot(b),ab=c.dot(d)-a.dot(b);
    assert(aa>0&&aa*bb>ab*ab,'under 512 texels per metre');
  }
}
for(const id of [22,23]){
  parts.length=0;
  hamper({},0,0,484391+31991*id);
  const basket=parts.filter(p=>p.key==='wood');
  const plate=basket.find(p=>p.box.min.y<1e-6);
  const courses=basket.filter(p=>p.g.type==='PlaneGeometry'&&p.box.max.y<.27);
  const cloth=parts.filter(p=>p.key==='vellaraTailorPrint');
  const shaft=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const point=new THREE.Vector3(),axes=[];
  let inner=Infinity,outer=0,side=0;
  for(const {g,box,mesh,key} of [...courses,...cloth]){
    const {position:p,uv}=g.attributes;
    const wood=key==='wood',foot=new THREE.Box3(),head=new THREE.Box3();
    const bolt=!wood&&(uv.getX(0)<.5||uv.getY(0)>.5);
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).add(mesh.position);
      const {x,y,z}=point;
      const radius=Math.hypot(x/(.268+.038*y/.276),(z-.19)/(.148+.019*y/.276));
      if(wood)inner=Math.min(inner,radius);
      else if(y<.286)outer=Math.max(outer,radius);
      if(!bolt)continue;
      if(y>box.max.y-.04)head.expandByPoint(point);
      if(y<box.min.y+1e-6){
        foot.expandByPoint(point);
        shaft.ray.origin.copy(point);shaft.ray.origin.y+=.01;
        const hit=shaft.intersectObject(plate.mesh)[0];
        assert(hit&&Math.abs(hit.distance-.01)<1e-6,'roll not resting on wicker base');
      }
    }
    if(wood){
      const next=Math.sign(p.getZ(0)-.148-.019*p.getY(0)/.276);
      assert(side!==next,'weft did not cross the upright');side=next;
    }else if(bolt){
      // Bound each tilted roll with its own measured axis, not a vertical box.
      const axis=new THREE.Line3(foot.getCenter(new THREE.Vector3()),head.getCenter(new THREE.Vector3()));
      let r=0;
      const q=new THREE.Vector3();
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).add(mesh.position);
        r=Math.max(r,axis.closestPointToPoint(point,true,q).distanceTo(point));
      }
      const ray=new THREE.Ray(axis.start,axis.delta(q).normalize());
      for(const o of axes)assert(ray.distanceSqToSegment(o.axis.start,o.axis.end)>(r+o.r)**2,'intersecting bolts');
      axes.push({axis,r});
    }
  }
  assert(courses.length>=20&&outer+.01<inner,'reed penetrates cloth');
  assert.equal(axes.length,5);
}
console.log('Both Tanners’ Lane baskets, contacts, clearance, weave and 512 texels/m passed');
