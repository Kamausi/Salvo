// Exercise the tower mechanism through the room dressing entry point.
// node tools/test_vellara_clock.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../src/vendor/three-r128.js');
const source=fs.readFileSync(path.join(__dirname,'../src/environment/vellara-furnishings.js'),'utf8');
const face={W:3.64},room={name:'Tower',id:24,parts:[]};
const floor=3,base=floor+1.01;
let owner=0,bounds,gears;
function mesh(mat,g,f,x,y,z,c,o={}){
  assert.equal(owner,24,'attachment lost its supporting wall');
  assert.equal(f,face);
  const {rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}=o;
  const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));
  m.scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y-base,z);
  const {position,normal}=g.attributes,v=new THREE.Vector3();
  for(let i=0;i<position.count;i++)bounds.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(m));
  const light=g.userData.roomRadiance;
  if(!light)return;
  assert.equal(light.length,position.count*3);
  assert(light.every(v=>Number.isFinite(v)&&v>0));
  for(let i=0;i<normal.count;i++)
    assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.0001,'invalid rim normal');
  // The first chamfer joins the back face to the outer tooth profile.
  const points=[];
  for(let i=1;i<position.count/7;i+=2)
    points.push(new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(m));
  gears.push(points);
}
const dress=vm.runInNewContext(source+'\n;vellaraFurnishings',{
  THREE,MAPID:0,VELLARA_PRINTS:Array(7).fill(['Shop']).concat([['Tower']]),
  rng32:()=>()=>.5,mixHex:a=>a,fpoint:(f,u,z)=>[u,z],
  FerroOwners:{
    at:(x,y,z)=>x===0&&y===floor+1.61&&z<0?24:0,
    withId:(id,fn)=>{owner=id;try{fn();}finally{owner=0;}}
  },
  fput:mesh,
  fbox:(m,f,x,y,z,w,h,d,c,o)=>mesh(m,new THREE.BoxGeometry(w,h,d),f,x,y,z,c,o)
});
const turn=(a,b,c)=>Math.sign((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x));
// Both towers share the same clear widths. Include the upper clamp too.
for(const [level,w] of [[0,1.252],[1,1.237],[2,1.463],[2,1.74]]){
  bounds=new THREE.Box3();gears=[];
  dress(room,{door:'#876543'},[{
    level,floor,top:floor+2.4,runs:[{f:face,a:-w/2,z:w/2}],lamps:[],dressing:[]
  }]);
  const {min,max}=bounds;
  assert(min.x>=-w/2&&max.x<=w/2&&min.y>=0&&max.y<=1.26*w/1.43,'clock extends beyond the bay');
  assert(min.z>=0&&max.z<=.18,'clock extends into the stair lane');
  assert.equal(gears.length,2);
  const [left,right]=gears;
  assert(Math.max(...left.map(p=>p.x))>Math.min(...right.map(p=>p.x)),'gear teeth no longer mesh');
  for(let i=0;i<left.length;i++){
    const a=left[i],b=left[(i+1)%left.length];
    for(let j=0;j<right.length;j++){
      const c=right[j],d=right[(j+1)%right.length];
      assert(!(turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0),'gear teeth intersect');
    }
  }
}
console.log('Vellara clock wall attachment, clearance, normals, tints and gear profiles passed');
