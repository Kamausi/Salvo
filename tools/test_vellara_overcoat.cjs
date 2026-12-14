// node tools/test_vellara_overcoat.cjs
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createHash}=require('node:crypto'),assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const game=read('game.js');
function part(a,b){
  const i=game.indexOf(a),j=game.indexOf(b,i);
  assert(i>=0&&j>i,a);
  return game.slice(i,j);
}
// Use the real facade transform, including a raised floor on all four wall
// orientations. Only the final material batch submission is intercepted.
const BK={};
let inspect;
for(const key of ['metal','wood','plain','vellaraDuck']){
  BK[key]={add(g,m,c){inspect(key,g,m,c);}};
}
const {face,vellaraCoatRail}=vm.runInNewContext([
  part('function put(mat,','function seg('),
  part('function rng32(','let RND ='),
  part('function face(id,','const fpoint ='),
  read('environment/vellara-overcoat.js'),
  '({face,vellaraCoatRail})'
].join('\n'),{THREE,BK,DUMMY:new THREE.Object3D(),vellaraDuck(){},
  freightMaterial(k,w,h){assert.equal(k,'vellaraDuck');assert.equal(w,1024);assert.equal(h,512);}
});

const paints=new Set(),counts=new Set();
function build(seed,side){
  const [nx,nz]=[[1,0],[0,1],[-1,0],[0,-1]][side];
  const f=face('inside',12.85,-22.46,nx,nz,5.2),floor=3.1,u=-1.37;
  const bounds=new THREE.Box3(),digest=createHash('sha256');
  const a=new THREE.Vector3(),b=a.clone(),c=a.clone();
  let triangles=0,folds=0,brass=0,hat=false,board=false,coat=false;
  inspect=(key,g,m,color)=>{
    const {position:p,uv,normal}=g.attributes,indices=g.index,light=g.userData.hearthLight;
    assert(p.count===uv.count&&p.count===normal.count&&indices.count%3===0);
    digest.update(key+color);
    for(const array of [p.array,uv.array,normal.array,indices.array,m.elements,light||[]])
      digest.update(Buffer.from(Float64Array.from(array).buffer));
    const local=new THREE.Box3();
    for(let i=0;i<p.count;i++){
      a.fromBufferAttribute(p,i).applyMatrix4(m);
      const x=a.x-f.cx,z=a.z-f.cz;
      local.expandByPoint(a.set(x*f.tx+z*f.tz-u,a.y-floor,x*nx+z*nz));
      assert(Math.abs(a.fromBufferAttribute(normal,i).length()-1)<.0001,'invalid surface normal');
      if(key==='vellaraDuck'){
        // The bottom of the atlas carries the luggage labels.
        assert(uv.getX(i)>.01&&uv.getX(i)<.99&&uv.getY(i)>.22&&uv.getY(i)<.99);
        assert(light[i]>.05&&light[i]<1.5,'invalid cloth shadow');
      }
    }
    for(let j=0;j<indices.count;j+=3){
      a.fromBufferAttribute(p,indices.getX(j));
      b.fromBufferAttribute(p,indices.getX(j+1)).sub(a);
      c.fromBufferAttribute(p,indices.getX(j+2)).sub(a);
      assert(b.cross(c).lengthSq()>1e-19,'degenerate fold or seam');
    }
    triangles+=indices.count/3;
    bounds.union(local);
    const size=local.getSize(a);
    if(key==='wood')board=size.x>1&&local.min.z<.002&&Math.min(...light)<.26;
    if(key==='metal'&&size.y>.038&&size.z>.059)brass++;
    if(key!=='vellaraDuck')return;
    if(size.y>.6)folds++;
    if(size.y>1){
      paints.add(color);
      coat=local.max.y>1.8&&local.min.y<.64&&size.x>.35&&size.z>.10&&
        Math.max(...light)-Math.min(...light)>.56;
    }
    if(local.min.x>0&&size.x>.33&&size.y>.34&&size.z>.10)hat=true;
  };
  vellaraCoatRail(f,u,floor,seed);
  const {min,max}=bounds;
  assert(min.x>=-.54&&max.x<=.54&&min.y>=.46&&max.y<=2.03&&min.z>=.001&&max.z<=.235,
    'outside reserved wall, floor or walkway clearance');
  assert(board&&brass>=3&&hat&&coat&&folds>=3,'missing rail, hooks, brim, sleeves or coat');
  counts.add(triangles);
  return digest.digest('hex');
}

const first=build(1,0);
for(let i=0;i<48;i++)build(i,i%4);
assert.equal(first,build(1,0),'unstable rail');
assert.notEqual(first,build(7,0),'seed variation lost');
assert.equal(paints.size,2);
assert.equal(counts.size,1,'lod varies by seed');
console.log('Old Town coat rails passed on all wall directions, both dyes and 48 seeds,',...counts,'triangles');
