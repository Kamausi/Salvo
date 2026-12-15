// Sample the actual glTF pivot tracks before merging parts by finish.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const T=require('../../three-classic.cjs');
const scene=require('./lamp.json');

async function posed(file){
  const data=fs.readFileSync(file);
  const glb=await new T.GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  const clip=T.AnimationClip.findByName(glb.animations,'open');
  const mixer=new T.AnimationMixer(glb.scene),action=mixer.clipAction(clip);
  action.clampWhenFinished=true;
  action.setLoop(T.LoopOnce,1).play();
  mixer.setTime(clip.duration);
  glb.scene.updateMatrixWorld(true);

  const parts=new Set(scene.parts.map(p=>p.id)),[joint]=scene.articulations;
  const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(...joint.axis),T.MathUtils.degToRad(joint.amount));
  const groups={};
  glb.scene.traverse(node=>{
    if(!node.isMesh)return;
    const {id,part}=node.userData.construct,name=id||part;
    assert.ok(parts.delete(name),'Missing or duplicate Construct part '+name);
    const turn=joint.parts.includes(name)?tilt:new T.Quaternion();
    assert.ok(node.getWorldQuaternion(new T.Quaternion()).angleTo(turn)<.0001,'Incorrect pose on '+name);
    const geometry=node.geometry.clone().applyMatrix4(node.matrixWorld);
    const group=groups[node.material.name]??={positions:[],normals:[],uv:[],indices:[]};
    const offset=group.positions.length;
    const {position,normal,uv}=geometry.attributes;
    const local=node.geometry.attributes.position;
    // Shade coordinates follow the glass through its tilt. All other
    // materials keep Construct's metre-scale box projection with one offset.
    if(name==='shade')node.geometry.computeBoundingBox();
    for(let i=0;i<position.count;i++){
      group.positions.push([position.getX(i),position.getY(i),position.getZ(i)]);
      group.normals.push([normal.getX(i),normal.getY(i),normal.getZ(i)]);
      if(name==='shade'){
        const {min,max}=node.geometry.boundingBox;
        group.uv.push([(local.getX(i)-min.x)/(max.x-min.x),(local.getY(i)-min.y)/(max.y-min.y)]);
      }else group.uv.push([uv.getX(i)+.5,uv.getY(i)+.5]);
    }
    for(const index of geometry.index.array)group.indices.push(index+offset);
  });
  assert.equal(parts.size,0,'Incomplete assembly');
  return groups;
}
posed(process.argv[2]).then(groups=>process.stdout.write(JSON.stringify(groups)))
  .catch(e=>{console.error(e);process.exitCode=1;});
