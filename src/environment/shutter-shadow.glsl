// The tube of the pull is 12.2 mm across. One sun-map texel covers 41 mm.
// Project the loop and hinge pin along the sun onto the actual leaf profile.
// This material alone uses the extra visibility term in townDirect.
#define VELLARA_PULL_SHADOW
float townPullVisibility = 1.;

vec3 pullProject(vec3 p,vec3 sunDir){
    return p-sunDir*dot(p,sunDir);
}

float pullSegment2(vec3 p,vec3 a,vec3 b){
    vec3 s=b-a;
    vec3 d=p-a;
    d-=s*clamp(dot(d,s)/max(dot(s,s),1.e-12),0.,1.);
    return dot(d,d);
}

float shutterSun(vec2 xy,vec3 plane,vec3 sunDir,float tilt){
    vec2 footprint=fwidth(xy);
    float pixel=max(footprint.x,footprint.y);
    float incidence=dot(plane.xy,sunDir.xz);
    if(incidence<=0. || pixel>=.026 || max(abs(xy.x),abs(xy.y))>.16) return 1.;

    vec3 l=vec3(dot(sunDir.xz,vec2(plane.y,-plane.x)),sunDir.y,incidence);
    vec3 p=pullProject(vec3(xy,plane.z),l);
    // Only trace pixels near the projected silhouette. No samples from
    // neighbouring shutters and no dependency on camera orientation.
    if(dot(p,p)>.0049)return 1.;
    vec3 ax=pullProject(vec3(.036,0.,0.),l);
    vec3 ay=pullProject(vec3(0.,.036*cos(tilt),.036*sin(tilt)),l);
    vec2 radial=vec2(1.,0.);
    vec3 a=ax;
    float d2=1.;
    // 24 segments bound centreline error below 0.31 mm.
    const mat2 stepAngle=mat2(.965925826,.258819045,-.258819045,.965925826);
    for(int i=0;i<24;i++){
        radial=stepAngle*radial;
        vec3 b=ax*radial.x+ay*radial.y;
        d2=min(d2,pullSegment2(p,a,b));
        a=b;
    }
    vec3 hinge=pullProject(vec3(0.,.0355,.0075),l);
    vec3 base=pullProject(vec3(0.,.0355,-.0195),l);
    float dist=min(sqrt(d2)-.0061,sqrt(pullSegment2(p,base,hinge))-.0105);
    float width=max(.00065,pixel*.58);
    float coverage=1.-smoothstep(-width,width,dist);
    return 1.-coverage*(1.-smoothstep(.009,.026,pixel));
}
