// A 1x1 GPU meter for an uninterrupted walk. A static stratified grid keeps
// the meter steady at rest. No readback, random per-frame sampling or CPU
// interpolation. Clamp isolated highlights and deep crevices before averaging.
uniform sampler2D tHistory,tLinear;
uniform float uInterval;
uniform bool uContinuous;
void main(){
    float sum=0., weight=0.;
    for(int j=0;j<9;j++)for(int i=0;i<15;i++){
        vec2 cell=vec2(float(i),float(j));
        vec2 offset=fract(mat2(.38,.67,.71,.41)*cell)*.7+.15;
        vec2 at=(cell+offset)/vec2(15.,9.);
        vec3 rgb=texture2D(tLinear,at).rgb;
        if(!validSample(rgb))continue;
        vec2 p=at-.5;
        float w=.18+exp(-8.*dot(p,p));
        float luminance=dot(rgb,vec3(.2126,.7152,.0722));
        sum+=log2(clamp(luminance,.0125,2.5))*w;
        weight+=w;
    }
    float stops=weight>0.?sum/weight:-2.47;
    float goal=exp2(clamp((log2(.18)-stops)*.32,-.48,.72));
    float prev=uContinuous?readGain(tHistory):goal;
    // Contract more quickly on entering daylight than opening in shade.
    float k=1.-exp(-uInterval*(goal<prev?3.6:1.45));
    float adapted=uContinuous?mix(prev,goal,k):goal;
    float digits=.5*adapted*255.;
    gl_FragColor=vec4(floor(digits)/255.,fract(digits),0.,1.);
}
