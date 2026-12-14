import {world,diffuse,atlasSize} from '../src/world.mjs';
import {createWriteStream,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const scene=world();
const faces=scene.tris.filter(t=>t.lm[0][0]>=0||t.pos.some(p=>Math.abs(p[0])<30&&Math.abs(p[2])<32));
const out=createWriteStream(process.argv[2]),hash=createHash('sha256');
function add(s){hash.update(s);out.write(s);}
add(atlasSize+' '+faces.length+'\n');
for(const t of faces){
  const numbers=[...t.pos.flatMap((p,i)=>p.concat(t.lm[i])),...diffuse(t),...t.emit,t.lm[0][0]>=0?1:0];
  if(numbers.some(x=>!Number.isFinite(x)))throw Error('Nonfinite scene data '+JSON.stringify(t));
  add(numbers.map(x=>+x.toFixed(7)).join(' ')+'\n');
}
const report={sha256:hash.digest('hex'),triangles:scene.tris.length,bakeTriangles:faces.length,charts:scene.chartCount,density:scene.density,atlasSize,colliders:scene.colliders.length};
writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(report);
