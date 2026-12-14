// Planked freight crates. One solid core owns the collision volume. All side
// frames, lids, diagonal stays and labels follow its yaw and stacking height.
export function cargo(box,beam,x,z,y,width,angle){
  const c=Math.cos(angle),s=Math.sin(angle),w=width,h=.9*w;
  const world=(u,v,d)=>[x+u*c+d*s,y+v,z+d*c-u*s];
  const part=(mat,u,v,d,a,b,q,color,solid=false)=>
    box(mat,world(u,v,d),[a,b,q],{color,rot:[0,angle,0],solid});
  const kind=Math.abs(Math.floor(x*13.4+z*25.1+y*389))%4;
  const wood=['#e9d6b8','#cfc7ad','#fcdfba','#c6b5a4'][kind];
  part('wood',0,h/2,0,w,h,w,'#b6a78d',true);
  for(const side of [-1,1]){
    // Keep board and strap ends recessed behind the raised rail.
    for(let j=0;j<5;j++){
      const center=w*(j-2)*.182,ink=[wood,'#e2ccb0','#d4bca4'][(j+kind)%3];
      part('wood',center,h/2,side*(.5*w+.006),w*.177,h-.116,.012,ink);
      part('wood',side*(.5*w+.006),h/2,center,.012,h-.116,w*.177,ink);
    }
    for(const v of [.046,h-.046]){
      part('wood',0,v,side*(.5*w+.022),w+.07,.092,.046,wood);
      part('wood',side*(.5*w+.022),v,0,.046,.092,w-.004,wood);
    }
    for(const edge of [-1,1]){
      part('wood',edge*(w*.5-.026),h/2,side*(.5*w+.023),.071,h-.184,.042,wood);
      part('wood',side*(w*.5+.021),h/2,edge*(.5*w-.045),.045,h-.184,.089,wood);
    }
    if(kind===0||kind===2){
      const a=w*.5-.096;
      beam('wood',world(-a,.133,side*(.5*w+.034)),world(a,h-.133,side*(.5*w+.034)),.046,{color:wood});
    }else{
      for(const q of [-.28,.28])
        part('metal',w*q,h/2,side*(.5*w+.018),.028,h-.19,.012,'#938571');
    }
    const d=side*(w*.5-.116);
    beam('wood',world(side*(w*.5+.033),.132,-d),world(side*(w*.5+.033),h-.132,d),.041,{color:wood});
  }
  // Paper consignment slip, narrow strip of tape and two inked bars.
  const side=kind%2?-1:1,u=kind%2?0:-w*.23,v=h*.61;
  const label=(du,dv,d,a,b,color)=>part('plain',u+du,v+dv,side*(w*.5+d),a,b,.002,color);
  label(0,0,.014,.148,.103,'#c9b998');label(.011,.048,.016,.056,.023,'#a6997c');
  for(let j=0;j<2;j++)label(.007,j*.012-.021,.016,.096-.024*j,.007,'#5e5347');
}
