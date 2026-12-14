// One analytic daylight environment for direct views and planar reflection
// cameras. Air is integrated between eye and surface through an exponential
// density profile, including the cool sea-level layer under the hills.
export const atmosphere=`
uniform vec3 sunDir;
uniform float clockTime;
float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 x){vec2 p=floor(x),u=fract(x);u=u*u*(3.-2.*u);
 return mix(mix(h(p),h(p+vec2(1,0)),u.x),mix(h(p+vec2(0,1)),h(p+1.),u.x),u.y);}
vec3 sky(vec3 d){
  float a=max(0.,dot(d,sunDir)),m=clamp(d.y,.001,1.);
  float phase=.745*(1.+a*a);
  vec3 gradient=mix(vec3(1.04,1.37,1.78),vec3(.033,.184,.57),pow(m,.313));
  vec3 aureole=vec3(1.,.789,.52)*(.58*pow(a,7.)+1.4*pow(a,52.)+4.1*pow(a,480.)+8.*smoothstep(.9997,.99998,a));
  return gradient*(.78+.235*phase)+aureole;
}
vec3 air(vec3 rgb,vec3 viewDir,float dist,float y){
  float origin=max(cameraPosition.y,0.);
  float dy=(max(y,0.)-origin)*.056;
  float height=abs(dy)<.001?1.-dy*.5:(1.-exp(-dy))/dy;
  float optical=dist*(.00072+.00054*exp(-origin*.056)*height);
  float scatter=1.-exp(-optical);
  vec3 fog=mix(vec3(.193,.315,.535),vec3(.756,.627,.474),pow(max(0.,dot(viewDir,sunDir)),5.2));
  return mix(rgb,fog,scatter*.94);
}
`;
export const cloudLayer=`
float bank(vec2 p){
  const mat2 turn=mat2(.8,-.6,.6,.8);
  float q=.55*noise2(p);
  p=turn*p*2.14+8.132;q+=.255*noise2(p);
  p=turn*p*2.31+17.62;q+=.126*noise2(p);
  p=turn*p*2.07+22.34;q+=.069*noise2(p);
  return q;
}
vec3 daylight(vec3 d){
  vec3 clearSky=sky(d);
  if(d.y<=0.)return clearSky;
  vec2 p=d.xz/max(.035,d.y)*1.88+vec2(-.009,.002)*clockTime;
  float density=bank(p);
  float nearSun=max(0.,dot(d,sunDir));
  float coverage=smoothstep(.49,.676,density)*smoothstep(.013,.135,d.y)*(1.-smoothstep(.27,.72,d.y));
  float lit=clamp(.58+(density-bank(p+sunDir.xz*.29))*4.,0.,1.);
  float fringe=1.-smoothstep(.49,.655,density);
  vec3 cloud=mix(vec3(.77,.908,1.095),vec3(2.10,2.034,1.911),lit);
  cloud+=vec3(.88,.7,.38)*(fringe+.35)*pow(nearSun,5.);
  float fiber=bank(p*vec2(.54,2.35)+21.);
  vec3 high=mix(clearSky,vec3(1.252,1.33,1.46),.19*smoothstep(.5,.8,fiber));
  return mix(high,cloud,.91*coverage);
}
`;
