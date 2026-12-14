// Painted plates share the customs house border, lettering and oxidation.
// Draw in plate coordinates. A local seed prevents wear moving on reloads.
export function enamel({text,bg,fg,size}){
  const canvas=document.createElement('canvas');
  canvas.width=640;
  canvas.height=Math.round(canvas.width*size[1]/size[0]);
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  let seed=74119;
  for(const ch of text)seed=(Math.imul(seed,47)+ch.codePointAt(0))>>>0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const brass=fg||'#ddc99b',ink=bg||'#264043',tall=h>w*.5;
  c.fillStyle=ink;c.fillRect(0,0,w,h);
  c.textBaseline='middle';c.textAlign='center';
  const line=(s,y,px,weight=800,max=w*.85)=>{
    c.font=weight+' '+Math.round(px)+'px sans-serif';
    c.fillStyle=brass;c.fillText(s,w*.5,h*y,max);
  };
  const edge=tall?21:8;
  c.strokeStyle=brass;c.lineWidth=tall?7:3;
  c.strokeRect(edge,edge,w-edge*2,h-edge*2);
  if(tall&&text==='07'){
    // One district seal at the workshop. The same wind rose marks the
    // old-town basin. Keep the large numbers legible from the quay.
    line('V E L L A R A',.157,h*.071);
    line(text,.505,h*.599,900,w*.79);
    line('P O N T I L E',.847,h*.068);
  } else {
    line(text,.54,h*.68);
  }
  const fade=c.createLinearGradient(0,0,w,h);
  fade.addColorStop(0,'#efcdaa31');fade.addColorStop(.45,'#70462808');
  fade.addColorStop(1,'#160d093d');c.fillStyle=fade;c.fillRect(0,0,w,h);
  for(let i=0;i<w*h*.016;i++){
    const x=rand()*w, y=rand()*h;
    const exposed=Math.min(x,w-x,y,h-y)<edge*1.43;
    const rad=exposed?1.4+4*rand()**3:.3+1.7*rand();
    c.fillStyle=exposed?(rand()<.56?'#a46837b0':'#281d16af'):(rand()<.51?'#e7e1b950':'#190e0c6d');
    c.fillRect(x,y,1.45*rad,rad);
  }
  for(let k=0;k<29;k++){
    const x=w*rand(),y=h*rand()**3;
    c.fillStyle=k%2?'#110c0724':'#e5c29417';
    c.fillRect(x,y,2+4*rand(),rand()*.75*h);
  }
  const screw=tall?8:4;
  for(const x of [edge*1.68,w-edge*1.68])for(const y of [edge*1.68,h-edge*1.68]){
    for(const [r,dy,color] of [[1.45,2,'#2b170c'],[1,0,'#ab8454'],[.8,-1,'#dfbc87']]){
      c.beginPath();c.arc(x,y+dy,screw*r,0,Math.PI*2);
      c.fillStyle=color;c.fill();
    }
    c.fillStyle='#39251b';c.fillRect(x-screw*.82,y-1,screw*1.64,2);
    c.fillStyle='#6a361a4e';c.fillRect(x-screw,y+screw,screw*1.22,rand()*h*.22);
  }
  return canvas;
}
