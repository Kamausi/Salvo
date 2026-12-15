'use strict';
const assert=require('node:assert/strict');
// Intersect the open eye-to-subject segment with each native solid.
// A mark may sit on a wall face, but never behind it.
function checkSight(boxes,eye,target,name){
  assert(Math.hypot(...eye.map((v,j)=>v-target[j]))>.05,name+' empty view');
  for(let i=0;i<boxes.length;i+=7){
    if(boxes[i+4]<=0)continue;
    if(boxes[i+1]<1.8){
      const gap=j=>Math.max(0,boxes[i+j]-eye[j],eye[j]-boxes[i+j+3]);
      assert(Math.hypot(gap(0),gap(2))>=.32-1e-5,name+' player overlaps box '+i/7);
    }
    let near=0,far=1-1e-5;
    for(let j=0;j<3&&near<far;j++){
      const d=target[j]-eye[j];
      if(!d){if(eye[j]<boxes[i+j]||eye[j]>boxes[i+j+3])far=0;continue;}
      const a=(boxes[i+j]-eye[j])/d,b=(boxes[i+j+3]-eye[j])/d;
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
    }
    assert(near>=far,name+' sight blocked by box '+i/7);
  }
}

module.exports=checkSight;
