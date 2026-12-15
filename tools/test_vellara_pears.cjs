#!/usr/bin/env node
// Verify the exported surfaces in metres. No renderer, texture downloads or browser.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'..','src',file),'utf8');
const seed=read('game.js').split('\n').find(s=>s.startsWith('function rng32('));
const {vellaraPears,vellaraGazette}=vm.runInNewContext(
  [seed,read('environment/vellara-pears.js'),'({vellaraPears,vellaraGazette})'].join('\n'),{
    THREE,assetBytes(token){
      assert.equal(token,'@@SALVO_ASSET:assets/props/vellara/press.r4@@');
      return fs.readFileSync(path.join(__dirname,'../src/assets/props/vellara/press.r4'));
    }
  });

function fixture(east){
  const parts=[];
  const feet=vellaraPears((mat,g,x,y,z,color,pose={})=>{
    const {rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}=pose;
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'))
      .scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y,z);
    const {position}=g.attributes;
    const p=Array.from({length:position.count},(_,i)=>new THREE.Vector3()
      .fromBufferAttribute(position,i).applyMatrix4(m));
    const bounds=new THREE.Box3().setFromPoints(p),tri=[];
    for(let i=0;i<g.index.count;i+=3)tri.push(new THREE.Triangle(
      p[g.index.getX(i)],p[g.index.getX(i+1)],p[g.index.getX(i+2)]));
    parts.push({mat,g,m,p,bounds,tri,color,x,y,z});
  },east);
  return {feet,parts,pears:parts.filter(o=>o.mat==='counterSkin')};
}

// The vertical separation between two overlapping projected triangles is
// affine on the intersection polygon. Its minimum occurs at a vertex of
// either face inside the other, or the crossing of two projected edges.
function projected(part,up){
  const normals=new THREE.Vector3(),faces=[];
  for(const tri of part.tri){
    if(tri.getNormal(normals).y*up<1e-10)continue;
    const {a,b,c}=tri;
    faces.push({points:[a,b,c],
      left:Math.min(a.x,b.x,c.x),right:Math.max(a.x,b.x,c.x),
      front:Math.min(a.z,b.z,c.z),back:Math.max(a.z,b.z,c.z)});
  }
  return faces;
}
function heightGap(top,base){
  let gap=Infinity;
  function test(p,q,sign){
    const [a,b,c]=q,dx=b.x-a.x,dz=b.z-a.z,ex=c.x-a.x,ez=c.z-a.z;
    const d=dx*ez-ex*dz;
    for(const v of p){
      const x=v.x-a.x,z=v.z-a.z;
      const s=(x*ez-z*ex)/d,t=(z*dx-x*dz)/d;
      if(s>=0&&t>=0&&s+t<=1)gap=Math.min(gap,sign*(v.y-a.y-s*(b.y-a.y)-t*(c.y-a.y)));
    }
  }
  for(const t of top)for(const b of base){
    if(t.left>b.right||t.right<b.left||t.front>b.back||t.back<b.front)continue;
    const p=t.points,q=b.points;
    test(p,q,1);test(q,p,-1);
    for(let i=0;i<3;i++){
      const a=p[i],u=p[(i+1)%3],dx=u.x-a.x,dz=u.z-a.z;
      for(let j=0;j<3;j++){
        const l=q[j],r=q[(j+1)%3],ex=r.x-l.x,ez=r.z-l.z;
        const x=l.x-a.x,z=l.z-a.z,d=dx*ez-dz*ex;
        if(!d)continue;
        const s=(x*ez-z*ex)/d,t=(x*dz-z*dx)/d;
        if(s>=0&&t>=0&&s<=1&&t<=1)gap=Math.min(gap,a.y+s*(u.y-a.y)-l.y-t*(r.y-l.y));
      }
    }
  }
  return gap;
}


function inspect(parts){
  const count=parts.reduce((n,o)=>n+o.p.length,0);
  assert(count>=12000&&count<=22000,'Crate vertex budget');
  const density={vellaraBoards:[1280,1280],vellaraGazette:[1024,1024],
    counterSkin:[1024,512],counterLeaf:[512,1024]};
  const n=new THREE.Vector3(),face=new THREE.Vector3();
  for(const {mat,g,m,p,bounds,tri,color} of parts){
    const {normal,uv}=g.attributes;
    assert.match(color,/^#[0-9a-f]{6}$/i);
    const {min,max}=bounds;
    assert(min.x>=-.255&&max.x<=.255&&min.y>=-1e-8&&max.y<=.4&&min.z>=-.144&&max.z<=.144,
      mat+' breaks crate clearance');
    assert.equal(normal.count,p.length);assert.equal(uv.count,p.length);
    assert(uv.array.every(Number.isFinite));
    const light=g.userData.hearthLight;
    if(light){
      assert.equal(light.length,p.length);
      assert(light.every(f=>f>0&&Number.isFinite(f)));
    }
    for(const [i,t] of tri.entries()){
      const area=t.getArea();
      assert(area>1e-10,mat+' has a degenerate face');
      t.getNormal(face);
      const a=g.index.getX(3*i),b=g.index.getX(3*i+1),c=g.index.getX(3*i+2);
      for(const v of [a,b,c]){
        assert(Math.abs(n.fromBufferAttribute(normal,v).length()-1)<1e-5);
        assert(n.transformDirection(m).dot(face)>.05,mat+' inverted shading');
      }
      const size=density[mat];
      if(size){
        const determinant=(uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))
          -(uv.getX(c)-uv.getX(a))*(uv.getY(b)-uv.getY(a));
        const pixels=.5*Math.abs(determinant)*size[0]*size[1];
        assert(pixels/area>=512**2,mat+' stretched texture below 512 px/m');
      }
    }
    if(mat==='counterSkin')for(let i=0;i<uv.count;i++){
      assert(uv.getX(i)>.50&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<.5,'Wrong orchard atlas quadrant');
    }
  }
  return count;
}

function supports({feet,parts,pears}){
  const near=(a,b)=>Math.abs(a-b)<1e-6;
  const timber=parts.filter(p=>p.mat==='vellaraBoards');
  const skids=timber.filter(p=>near(p.bounds.min.y,0));
  assert.equal(skids.length,2);assert.equal(feet.length,skids.length);
  for(const {x,z,w,d} of feet){
    assert(skids.some(({bounds:{min,max}})=>
      near(min.x,x-w/2)&&near(max.x,x+w/2)&&near(min.z,z-d/2)&&near(max.z,z+d/2)),
      'Floor contact decal misses skid');
  }
  const paper=parts.filter(p=>p.mat==='vellaraGazette');
  assert.equal(paper.length,2);
  const [inner,outer]=paper;
  assert.deepEqual(inner.p,outer.p);
  assert.equal(inner.tri.length,outer.tri.length);
  for(let i=0;i<inner.tri.length;i++){
    assert(inner.tri[i].getNormal(new THREE.Vector3()).dot(
      outer.tri[i].getNormal(new THREE.Vector3()))<-.999,'Newsprint lost its reverse face');
  }
  for(const {bounds} of timber){
    if(!bounds.intersectsBox(inner.bounds))continue;
    assert(!inner.tri.some(t=>bounds.intersectsTriangle(t)),'Paper clipped through timber');
  }
  const deck=timber.filter(p=>p.bounds.max.y<=inner.bounds.min.y);
  const clearance=inner.bounds.min.y-Math.max(...deck.map(p=>p.bounds.max.y));
  assert(clearance>=.0001&&clearance<=.0005,'Liner separated from the crate floor');

  assert.equal(pears.length,11);
  const lower=pears.slice(0,8),upper=pears.slice(8),supports=lower.map(p=>projected(p,1));
  for(const layer of [lower,upper])for(const [i,item] of layer.entries()){
    for(const other of layer.slice(0,i))assert(!item.bounds.intersectsBox(other.bounds),
      'Fruit collided in the same layer');
  }
  for(const {p,bounds} of pears){
    assert(bounds.min.z>-.107&&bounds.max.z<.107&&bounds.min.x>-.2&&bounds.max.x<.2,
      'Pear clips a fold or timber');
    assert(p.every(v=>v.y>=inner.bounds.min.y-1e-7),'Pierced paper');
  }
  const surface=projected(inner,1);
  for(const p of lower){
    assert(Math.abs(heightGap(projected(p,-1),surface))<1e-7,'Floating lower pear');
  }
  for(const p of upper){
    const base=projected(p,-1);
    const gaps=supports.map(t=>heightGap(base,t));
    assert(gaps.every(d=>d>=-.00001),'Skin penetration');
    assert.equal(gaps.filter(d=>d<=.00001).length,3,'Upper pear needs three supports');
  }
}

// Recipe-only texture fixture. Exercise the actual painter and verify that
// the regional headline, body and footer are printed on the physical sheet.
const text=[],photos=[];
vellaraGazette({save(){},restore(){},scale(){},fillRect(){},
  getImageData(x,y,w,h){
    assert.equal(y,216);assert.equal(h,348);
    return {data:new Uint8ClampedArray(w*h*4).fill(234),x,y,w};
  },
  putImageData({data,x,y,w},left,top){
    assert.deepEqual([x,y],[left,top]);
    const reds=new Set();
    for(let j=0;j<data.length;j+=4){
      assert.equal(data[j+3],234);
      reds.add(data[j]);
    }
    // The archival sky tops out below pure white in the first clipping.
    assert.equal(reds.size,left===71?15:16,'Unprinted or clipped archive image');
    photos.push([left,w]);
  },
  createRadialGradient(){return {addColorStop(){}};},
  fillText(s,x,y,w){
    assert(x>=0&&x<=1024&&y>=0&&y<=1024&&w>0);
    text.push(s);
  }
},1024,1024);
assert(text.includes('La Voce di Vellara')&&text.some(s=>s.includes('TIPOGRAFIA')));
assert.deepEqual(photos,[[71,400],[577,340]]);
assert(text.includes('Bornholm   ·   21 giugno 1925'));
assert(text.includes('Belgrado   ·   3 novembre 1933'));
assert(text.length>60);

const signatures=[];
for(const east of [false,true]){
  const sample=fixture(east),count=inspect(sample.parts);
  supports(sample);
  const recipe=({parts})=>parts.map(o=>[o.mat,o.color,o.m.elements,o.g.attributes.position.array,
    o.g.attributes.uv.array,o.g.index.array]);
  assert.deepEqual(recipe(sample),recipe(fixture(east)),'Crate changed when re-exported');
  signatures.push(sample.pears.map(p=>p.x));
  console.log((east?'East':'West')+' produce crate · '+count+' vertices · 11 supported pears · two feet');
}
assert.notDeepEqual(signatures[0],signatures[1]);
