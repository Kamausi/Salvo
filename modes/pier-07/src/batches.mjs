import * as T from '../vendor/three.module.min.js';

// Shared terrain vertices belong to continuous slopes. Repeated wall coordinates
// are independent and stay sharp. Corner angles avoid shading bias on the fine
// triangles along the shoreline and the coarse ones across the foothills.
export function slopeNormals(tris){
  const sums=new Map();
  const a=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3();
  for(const f of tris){
    if(!f.terrain)continue;
    for(let j=0;j<3;j++){
      const key=f.pos[j];
      let sum=sums.get(key);
      if(!sum)sums.set(key,sum=new T.Vector3());
      p.fromArray(key);
      a.fromArray(f.pos[(j+1)%3]).sub(p);
      b.fromArray(f.pos[(j+2)%3]).sub(p);
      const cosine=a.dot(b);
      const angle=Math.atan2(a.cross(b).length(),cosine);
      sum.x+=angle*f.n[0];sum.y+=angle*f.n[1];sum.z+=angle*f.n[2];
    }
  }
  for(const [key,sum] of sums){
    if(sum.lengthSq()<1e-10)sum.set(0,1,0);
    sums.set(key,sum.normalize().toArray());
  }
  return sums;
}

const fields=[['position','pos',3,true],['normal','n',3],['uv','uv',2,true],
  ['bakedUV','lm',2,true],['tint','color',3],['glow','emit',3],['surface','i',1]];

export function batchScene(scene,tris,material){
  const smooth=slopeNormals(tris);
  const cells=new Map();
  for(const face of tris){
    const [x,,z]=face.pos[0];
    const far=Math.abs(x)>37 || Math.abs(z)>55, size=far?46:12;
    const key=(far?'coast ':'pier ')+Math.floor(x/size)+','+Math.floor(z/size);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(face);
  }
  for(const [key,faces] of cells){
    const g=new T.BufferGeometry();
    for(const [name,source,dim,perVertex] of fields){
      const arr=new Float32Array(faces.length*3*dim);
      let j=0;
      for(const t of faces)for(let k=0;k<3;k++){
        if(source==='i'){arr[j++]=t.terrain?15:t.i;continue;}
        const a=source==='n'&&t.terrain?smooth.get(t.pos[k]):perVertex?t[source][k]:t[source];
        for(let c=0;c<dim;c++)arr[j++]=a[c];
      }
      g.setAttribute(name,new T.BufferAttribute(arr,dim));
    }
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);
    mesh.name=key;
    if(faces.some(f=>f.pos.some(p=>p[2]< -18.7)))mesh.layers.enable(3);
    if(key.startsWith('pier '))mesh.layers.enable(2);
    scene.add(mesh);
  }
  return {chunks:cells.size,terrainVertices:smooth.size};
}
