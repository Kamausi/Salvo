// Mirror the browser's ArrayBuffer decoder when a test executes unbundled JS.
const fs=require('node:fs'), path=require('node:path');
module.exports=function assetBytes(token){
  const match=/^@@SALVO_ASSET:(assets\/[a-zA-Z0-9_./-]+)@@$/.exec(token);
  if(!match || match[1].includes('..'))throw Error('Invalid source asset token');
  const bytes=fs.readFileSync(path.join(__dirname,'../src',match[1]));
  return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
};
