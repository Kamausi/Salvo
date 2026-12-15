// Direct response for Vellara's opaque environment. Three supplies incident
// radiance after visibility, spot attenuation and directional shadow tests.
// H = bisector, alpha = variance parameter of the GGX distribution.
float townPow5(float x) { float x2=x*x; return x2*x2*x; }
void townDirect(const in IncidentLight lamp,const in vec3 pos,const in vec3 n,
                const in vec3 v,const in vec3 coatNormal,const in PhysicalMaterial mat,
                inout ReflectedLight light) {
    if (uVellaraAir + uVellaraRain < .5) {
        RE_Direct_Physical(lamp,pos,n,v,coatNormal,mat,light);
        return;
    }
    vec3 l=lamp.direction;
    float nl=clamp(dot(n,l),0.,1.);
    if(nl<=0.)return;
    float nv=clamp(dot(n,v),.001,1.);
    vec3 sum=l+v;
    vec3 h=sum*inversesqrt(max(1.e-7,dot(sum,sum)));
    float nh=clamp(dot(n,h),0.,1.);
    float lh=clamp(dot(l,h),0.,1.);
    float a=mat.roughness*mat.roughness;
    float a2=max(.00005,a*a);
    float d=(1.-nh*nh)+nh*nh*a2;
    float distribution=a2/(PI*d*d);
    // Height-correlated Smith visibility, including the 1/(4 nl nv) factor.
    float masking=nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2);
    float visibility=.5/max(masking,.00001);
    float grazing=townPow5(1.-lh);
    vec3 fresnel=mix(mat.specularColorBlended,vec3(mat.specularF90),grazing);
    // Burley's rough diffuse response (Disney 2012). Reserve the
    // dielectric reflection once. diffuseContribution excludes metals.
    float fd90=.5+2.*mat.roughness*lh*lh;
    float diffuse=mix(1.,fd90,townPow5(1.-nl))*mix(1.,fd90,townPow5(1.-nv));
    vec3 reflected=mix(mat.specularColor,vec3(mat.specularF90),grazing);
    vec3 incoming=nl*lamp.color;
    #ifdef VELLARA_PULL_SHADOW
        // Leave the secondary directional fill, lamps and baked light intact.
        if(dot(l,mat3(viewMatrix)*uSkySun)>.99999)incoming*=townPullVisibility;
    #endif
    #ifdef VELLARA_WINDFALL
        if(dot(l,mat3(viewMatrix)*uSkySun)>.99999)incoming*=1.-.83*townLeaves.g;
    #endif
    light.directDiffuse+=incoming*mat.diffuseContribution*(1.-reflected)*(diffuse/PI);
    light.directSpecular+=incoming*fresnel*(distribution*visibility)*mat.multiScatteringCompensation;
}
#undef RE_Direct
#define RE_Direct townDirect

// Stationary separable 5x5 tent over the cached comparison texture.
// Combine neighbouring taps using bilinear depth comparisons. At a
// texel centre the kernel is [1 3 4 3 1] per axis. Shifting a fraction
// of a texel redistributes that sum over six samples, read as three pairs.
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && (NUM_DIR_LIGHT_SHADOWS > 0)
float townShadow(sampler2DShadow depthMap,vec2 size,float opacity,float bias,
                 float radius,vec4 coord){
    if(uVellaraAir+uVellaraRain<.5)
        return getShadow(depthMap,size,opacity,bias,radius,coord);
    vec3 p=coord.xyz/coord.w;
    #ifdef USE_REVERSED_DEPTH_BUFFER
        p.z-=bias;
    #else
        p.z+=bias;
    #endif
    if(min(min(p.x,p.y),p.z)<=0.||max(max(p.x,p.y),p.z)>=1.)return 1.;
    vec2 texel=p.xy*size-.5;
    vec2 f=fract(texel);
    vec2 u=floor(texel)+.5;
    vec2 w0=4.-3.*f,w2=1.+3.*f;
    vec2 a=(u-2.+(3.-2.*f)/w0)/size;
    vec2 b=(u+(3.+f)/7.)/size;
    vec2 c=(u+2.+f/w2)/size;
    vec3 w=vec3(w0.x,7.,w2.x);
    float t0=dot(w,vec3(texture(depthMap,vec3(a.x,a.y,p.z)),
                        texture(depthMap,vec3(b.x,a.y,p.z)),texture(depthMap,vec3(c.x,a.y,p.z))));
    float t1=dot(w,vec3(texture(depthMap,vec3(a.x,b.y,p.z)),
                        texture(depthMap,vec3(b.x,b.y,p.z)),texture(depthMap,vec3(c.x,b.y,p.z))));
    float t2=dot(w,vec3(texture(depthMap,vec3(a.x,c.y,p.z)),
                        texture(depthMap,vec3(b.x,c.y,p.z)),texture(depthMap,vec3(c.x,c.y,p.z))));
    return mix(1.,dot(vec3(t0,t1,t2),vec3(w0.y,7.,w2.y))/144.,opacity);
}
#define getShadow townShadow
#endif
