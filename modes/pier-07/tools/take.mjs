// Twenty seconds of controls. The normal player controller owns the pose,
// acceleration, sway, occlusion, score and contact with the environment.
const hz=60, shots=[2,4.4,7.4,10.4,14.5,19.5].map(t=>Math.round(t*hz));
// [seconds, route x, route z, look yaw, look pitch]. Sight angles are recorded,
// not updated from the positions of the moving targets.
const keys=[
  [0,.35,11.8,.245,.045], [1,.25,9.64,.38,.15],
  [1.8,0.26,7.62,0.208,-0.062], [2,0.27,7.17,0.208,-0.062], [3,-.25,5.65,-.02,.04],
  [4.2,-0.41,4.16,-0.404,-0.057], [4.4,-0.4,3.9,-0.404,-0.057], [5.5,.05,2.2,0,.145],
  [6.5,.89,.81,.39,.214], [7.2,1.16,-0.104,0.596,-0.060], [7.4,1.18,-0.34,0.596,-0.060],
  [8.4,.55,-1.53,.063,.12], [9.3,-.6,-2.3,-.52,.12],
  [10.2,-1,-3.58,-0.451,-0.067], [10.4,-1.03,-3.9,-0.451,-0.067], [11.25,-.66,-5.29,-.72,.14],
  [12.25,.1,-6,-.25,-.06], [13.75,.64,-7.9,.43,.065],
  [14.3,0.423,-8.32,0.489,-0.058], [14.5,0.32,-8.52,0.489,-0.058], [15.75,-.6,-10.2,.76,.09],
  [16.75,-1.35,-11,.45,.02], [17.5,-1.7,-11.55,.02,.08],
  [18.5,-1.2,-12.35,-.4,.25], [19.3,-0.83,-12.75,-0.254,-0.094], [19.5,-0.8,-12.8,-0.254,-0.094],
  [20,-.8,-12.8,-.254,-.094],
];
// Nonuniform cubic Hermite interpolation, with a zero tangent at reversals.
function sample(t){
  const i=Math.max(1,keys.findIndex(k=>k[0]>=t));
  const a=keys[Math.max(0,i-2)],b=keys[i-1],c=keys[i],d=keys[Math.min(i+1,keys.length-1)];
  const h=c[0]-b[0], u=(t-b[0])/h;
  return [1,2,3,4].map(k=>{
    const slope=(x,y,z)=>(z[k]-y[k])*(y[k]-x[k])>0?(z[k]-x[k])/(z[0]-x[0]):0;
    return b[k]+(c[k]-b[k])*u*u*(3-2*u)
       +h*u*(1-u)*((1-u)*slope(a,b,c)-u*slope(b,c,d));
  });
}
export function take(game,camera){
  let frame=0;
  game.start({interactive:false});
  return function advance(seconds){
    const end=Math.round(Math.min(20,Math.max(0,seconds))*hz);
    if(end<frame){game.start({interactive:false});frame=0}
    while(frame<end){
      const [x,z]=sample(frame/hz);
      const [nextX,nextZ,yaw,pitch]=sample(++frame/hz);
      const aim=shots.some((s,i)=>i%2===0&&frame>=s-34&&frame<=s+8);
      const speed=aim?2.1:3.5;
      const dx=((nextX-x)*hz+3*(x-camera.position.x))/speed;
      const dz=((nextZ-z)*hz+3*(z-camera.position.z))/speed;
      const f=-dx*Math.sin(yaw)-dz*Math.cos(yaw),r=dx*Math.cos(yaw)-dz*Math.sin(yaw);
      game.step(1/hz,{yaw,pitch,forward:f,right:r,aim,shoot:shots.some(s=>frame>=s-12&&frame<=s),reload:frame===680});
    }
  };
}
