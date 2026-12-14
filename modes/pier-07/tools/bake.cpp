// Pier 07 diffuse transport. No runtime dependencies beyond C++17.
// Input: square atlas width N, triangle count M. Then M lines with
// three vertices (x y z u v), albedo RGB, emission RGB, mapped 0/1.
// Units are metres and linear RGB. The UV origin is lower left.
// Both binary outputs are little-endian RGB float32 (no header).
// Lightmap: N*N triplets of irradiance, index x + N*y. Apply albedo / pi.
// Probes: 12*4*17 records of four RGB triples C0,Cx,Cy,Cz. Use
// max(0,C0+Cx*nx+Cy*ny+Cz*nz) for world-space normal n. Probe index
// x + 12*(y+4*z), origin (-11,.5,-19), spacing 2 metres on all axes.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <string>
#include <thread>
#include <utility>
#include <vector>
#if defined(__SSE2__)
#include <emmintrin.h>
#endif

namespace {
constexpr float PI = 3.141592653589793f;
constexpr float FAR = 1.e28f;
constexpr int MAX_BOUNCES = 12;
struct V {
    float x=0, y=0, z=0;
    float operator[](int i) const {return i==0?x:i==1?y:z;}
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator*(V b) const {return {x*b.x,y*b.y,z*b.z};}
    V operator*(float s) const {return {x*s,y*s,z*s};}
};
static_assert(sizeof(V)==12 && std::numeric_limits<float>::is_iec559);
float dot(V a,V b) { return a.x*b.x + a.y*b.y + a.z*b.z; }
V cross(V a,V b) { return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x}; }
V unit(V v) {return v*(1.f/std::sqrt(dot(v,v)));}
V lo(V a,V b) {return {std::min(a.x,b.x),std::min(a.y,b.y),std::min(a.z,b.z)};}
V hi(V a,V b) {return {std::max(a.x,b.x),std::max(a.y,b.y),std::max(a.z,b.z)};}
constexpr float eps = .00125f;
// Defaults reproduce Pier 07 byte-for-byte. Classic exports a scene-specific
// probe grid and sun. No worker writes configuration once tracing begins.
struct Environment {
    int nx=12,ny=4,nz=17;
    V origin{-11,.5f,-19},step{2,2,2};
    V sun=unit({.58f,.62f,-.53f});
    V sunRadiance=V{3.6f,2.95f,2.2f}*(1.f/PI);
    V horizon{.475f,.505f,.545f},falloff{.16f,.119f,.041f};
};
Environment env;
V sky(V d) {
    if (d.y < 0) return {};
    // A bright horizon and cool zenith. The sun disk is sampled separately.
    return env.horizon - env.falloff*d.y;
}
struct Box {
    V mn{FAR,FAR,FAR}, mx{-FAR,-FAR,-FAR};
    void add(V p){mn=lo(mn,p);mx=hi(mx,p);}
    void add(const Box& b){mn=lo(mn,b.mn);mx=hi(mx,b.mx);}
    float area() const {
        V v=mx-mn;
        return v.x*v.y+v.y*v.z+v.z*v.x;
    }
};
struct Tri {
    V a,ab,ac,n,kd,le;
};
struct Primitive {Box bounds; V centre; unsigned id;};
struct Range {Box box; int first,last; int count() const {return last-first;}};
struct Slice {
    Box b;
    int size=0;
    void add(const Box& box,int n=1){b.add(box);size+=n;}
    float cost() const {return size>0 ? b.area()*size : 0.f;}
};
struct Ray {
    V o,d,inv;
    static float recip(float d) {return std::abs(d)>1.e-20f ? 1.f/d : std::copysign(1.e20f,d);}
    Ray(V origin,V dir):o(origin),d(dir),inv{recip(d.x),recip(d.y),recip(d.z)}{}
};

// Collapse two levels of a binned surface-area hierarchy into each node.
// Four simultaneous slab tests let shadow rays terminate on their first hit.
struct alignas(16) Node {
    float lower[3][4]{},upper[3][4]{};
    int child[4]{}, count=0;
    void push(int ref,const Box& b){
        for(int k=0;k<3;++k){
            lower[k][count]=b.mn[k]-.0001f;
            upper[k][count]=b.mx[k]+.0001f;
        }
        child[count++]=ref;
    }
    int intersect(const Ray& r,float t,float *near) const {
#if defined(__SSE2__)
        __m128 nt=_mm_setzero_ps(), ft=_mm_set1_ps(t);
        for(int k=0;k<3;k++){
            __m128 o=_mm_set1_ps(r.o[k]), inv=_mm_set1_ps(r.inv[k]);
            __m128 a=_mm_mul_ps(_mm_sub_ps(_mm_load_ps(lower[k]),o),inv);
            __m128 b=_mm_mul_ps(_mm_sub_ps(_mm_load_ps(upper[k]),o),inv);
            nt=_mm_max_ps(nt,_mm_min_ps(a,b));
            ft=_mm_min_ps(ft,_mm_max_ps(a,b));
        }
        _mm_storeu_ps(near,nt);
        return _mm_movemask_ps(_mm_cmple_ps(nt,ft)) & ((1<<count)-1);
#else
        int mask=0;
        for(int j=0;j<count;++j){
            float nt=0,ft=t;
            for(int k=0;k<3;k++){
                float a=(lower[k][j]-r.o[k])*r.inv[k],b=(upper[k][j]-r.o[k])*r.inv[k];
                nt=std::max(nt,std::min(a,b));ft=std::min(ft,std::max(a,b));
            }
            near[j]=nt;
            mask|=(nt<=ft)<<j;
        }
        return mask;
#endif
    }
};

class BVH {
    std::vector<Primitive> ids;
    std::vector<Node> nodes;
    std::vector<Tri> tris;
    static constexpr int B=12;
    static int bin(float pos,float start,float scale) {
        return std::min(B-1,std::max(0,int((pos-start)*scale)));
    }
    std::pair<Range,Range> split(Range r,int depth){
        Box centres;
        for(int j=r.first;j<r.last;++j)centres.add(ids[j].centre);
        float score=std::numeric_limits<float>::max(),bestScale=0;
        int axis=-1,cut=-1;
        for(int k=0;k<3 && depth<20;++k){
            float extent=centres.mx[k]-centres.mn[k];
            if(extent<.0001f)continue;
            float scale=B/extent;
            Slice bins[B],prefix;
            for(int j=r.first;j<r.last;++j)
                bins[bin(ids[j].centre[k],centres.mn[k],scale)].add(ids[j].bounds);
            float cost[B];
            for(int i=0;i<B-1;i++){
                prefix.add(bins[i].b,bins[i].size);
                cost[i]=prefix.cost();
            }
            Slice suffix;
            for(int i=B-1;i>0;--i){
                suffix.add(bins[i].b,bins[i].size);
                float total=cost[i-1]+suffix.cost();
                if(total<score){score=total;axis=k;cut=i;bestScale=scale;}
            }
        }
        int mid=(r.first+r.last)/2;
        if(axis>=0){
            auto it=std::partition(ids.begin()+r.first,ids.begin()+r.last,[&](const Primitive& p){
                return bin(p.centre[axis],centres.mn[axis],bestScale)<cut;
            });
            int i=int(it-ids.begin());
            if(i>r.first && i<r.last)mid=i;
        }
        Range left{{},r.first,mid},right{{},mid,r.last};
        for(int j=r.first;j<mid;++j)left.box.add(ids[j].bounds);
        for(int j=mid;j<r.last;++j)right.box.add(ids[j].bounds);
        return {left,right};
    }
    int build(Range r,int depth){
        // Encode 1..4 consecutive triangles directly in a negative reference.
        if(r.count()<=4)return ~(r.first*4+r.count()-1);
        Node n;
        auto pair=split(r,depth);
        for(Range part:{pair.first,pair.second}){
            if(part.count()<=4)n.push(build(part,depth+1),part.box);
            else {
                auto sub=split(part,depth+1);
                n.push(build(sub.first,depth+2),sub.first.box);
                n.push(build(sub.second,depth+2),sub.second.box);
            }
        }
        nodes.push_back(n);return int(nodes.size()-1);
    }
    int root=0;
public:
    explicit BVH(std::vector<Tri> source){
        Box scene;
        ids.reserve(source.size());
        for(unsigned i=0;i<source.size();i++){
            auto& t=source[i];
            Box b;b.add(t.a);b.add(t.a+t.ab);b.add(t.a+t.ac);
            scene.add(b);ids.push_back({b,(b.mn+b.mx)*.5f,i});
        }
        nodes.reserve(source.size()/3);
        root=build({scene,0,int(source.size())},0);
        tris.reserve(source.size());
        for(auto& i:ids)tris.push_back(source[i.id]);
        std::vector<Primitive>().swap(ids);
    }
    size_t size() const {return nodes.size();}
    template<bool shadow>
    const Tri* trace(const Ray& r,float& t)const{
        // First 20 binary levels use SAH, remaining levels split at the median.
        struct Item{int index;float entry;};
        Item todo[96];
        int count=0,ref=root;
        const Tri* hit=nullptr;
        for(;;){
            if(ref<0){
                const Tri* first=tris.data()+((~ref)>>2);
                const Tri* last=first+((~ref)&3)+1;
                for(const Tri* tri=first;tri!=last;++tri){
                    V p=cross(r.d,tri->ac);
                    float det=dot(tri->ab,p);
                    if(std::abs(det)<1.e-11f)continue;
                    float inv=1.f/det;
                    V s=r.o-tri->a;
                    float u=dot(s,p)*inv;
                    if(u<0||u>1)continue;
                    V q=cross(s,tri->ab);
                    float v=dot(r.d,q)*inv;
                    if(v<0||u+v>1)continue;
                    float dist=dot(tri->ac,q)*inv;
                    if(dist<=.00005f||dist>=t)continue;
                    if(shadow)return tri;
                    t=dist;hit=tri;
                }
            }else{
                const Node& n=nodes[ref];
                float entry[4];
                int mask=n.intersect(r,t,entry);
                if(mask){
                    int selected=__builtin_ctz(unsigned(mask));
                    mask&=mask-1;
                    while(mask){
                        int i=__builtin_ctz(unsigned(mask));mask&=mask-1;
                        if(entry[i]<entry[selected])std::swap(i,selected);
                        todo[count++]={n.child[i],entry[i]};
                    }
                    ref=n.child[selected];continue;
                }
            }
            while(count>0&&todo[count-1].entry>t)--count;
            if(!count)break;
            ref=todo[--count].index;
        }
        return hit;
    }
};

struct Receiver {
    V p,n;
    float score=-1;
};
struct Vertex { V p; float u,v; };
void raster(const Vertex (&a)[3],const Tri& t,int width,std::vector<Receiver>& atlas) {
    const auto &p=a[0],&q=a[1],&r=a[2];
    float dx=q.u-p.u,dy=q.v-p.v,ex=r.u-p.u,ey=r.v-p.v;
    float det=dx*ey-dy*ex;
    if(std::abs(det)<1.e-12f)throw std::runtime_error("zero-area mapped UV triangle");
    int x0=std::max(0,int(width*std::min({p.u,q.u,r.u})));
    int y0=std::max(0,int(width*std::min({p.v,q.v,r.v})));
    int x1=std::min(width-1,int(width*std::max({p.u,q.u,r.u})));
    int y1=std::min(width-1,int(width*std::max({p.v,q.v,r.v})));
    for(int y=y0;y<=y1;++y)for(int x=x0;x<=x1;++x){
        auto& receiver=atlas[y*width+x];
        float a=(x+.5f)/width-p.u,b=(y+.5f)/width-p.v;
        float s=(a*ey-b*ex)/det,h=(dx*b-dy*a)/det;
        float margin=std::min({s,h,1-s-h});
        if(margin<-.00003f||margin<=receiver.score)continue;
        receiver={t.a+t.ab*s+t.ac*h,t.n,margin};
    }
}
bool valid(V v,float min,float max) {
    return v.x>=min&&v.x<=max&&v.y>=min&&v.y<=max&&v.z>=min&&v.z<=max;
}
void read3(std::istream& f,V& v){f>>v.x>>v.y>>v.z;}
std::vector<Tri> readScene(std::istream& f,int count,int width,std::vector<Receiver>& atlas) {
    std::vector<Tri> tris;
    tris.reserve(count);
    for(int i=0;i<count;++i){
        Vertex v[3];
        for(auto& w:v){read3(f,w.p);f>>w.u>>w.v;}
        V kd,le;
        int bake;
        read3(f,kd);read3(f,le);f>>bake;
        if(!f||(bake!=0&&bake!=1)||!valid(kd,0,4)||!valid(le,0,1.e6f))
            throw std::runtime_error("bad material or truncated input at triangle "+std::to_string(i));
        for(auto& w:v){
            if(!valid(w.p,-1.e5f,1.e5f)||(bake&&(w.u<0||w.v<0||w.u>1||w.v>1)))
                throw std::runtime_error("coordinate out of range at triangle "+std::to_string(i));
        }
        V a=v[0].p,ab=v[1].p-a,ac=v[2].p-a,normal=cross(ab,ac);
        if(dot(normal,normal)<1.e-18f)continue;
        Tri t{a,ab,ac,unit(normal),lo(kd,{.98f,.98f,.98f}),lo(le,{12,12,12})};
        if(bake)raster(v,t,width,atlas);
        tris.push_back(t);
    }
    std::string extra;
    if(f>>extra)throw std::runtime_error("trailing data after declared triangle count");
    if(tris.empty())throw std::runtime_error("no non-degenerate triangles");
    return tris;
}

// Two dimensions per segment. A per-receiver Cranley-Patterson rotation
// decorrelates adjacent texels without making results depend on scheduling.
struct Pair { float u,v; };
using Sample = std::array<Pair,MAX_BOUNCES+1>;
uint32_t mixBits(uint32_t x){
    x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);
}
Sample scramble(uint32_t seed,int depth){
    Sample s{};
    for(int i=0;i<=depth;i++){
        s[i]={float(mixBits(seed+2*i)>>8)*0x1p-24f,float(mixBits(seed+2*i+1)>>8)*0x1p-24f};
    }
    return s;
}
float radical(int index,int base){
    float w=1.f/base,v=0;
    for(int i=index;i>0;i/=base,w/=base)v+=w*(i%base);
    return v;
}
std::vector<Sample> sequence(int spp,int depth) {
    constexpr int bases[]={2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97,101};
    std::vector<Sample> seq(spp);
    for(int i=0;i<spp;i++)for(int k=0;k<=depth;k++)
        seq[i][k]={radical(i+1,bases[2*k]),radical(i+1,bases[2*k+1])};
    return seq;
}
float wrap(float x){return x-std::floor(x);}
V direction(V n,Pair s,Pair rot,bool sphere=false){
    float u=wrap(s.u+rot.u),phi=2*PI*wrap(s.v+rot.v);
    float z=sphere ? 1.f-2.f*u : std::sqrt(1-u);
    float r=sphere ? std::sqrt(std::max(0.f,1-z*z)) : std::sqrt(u);
    float a=r*std::cos(phi),b=r*std::sin(phi);
    if(sphere)return {a,z,b};
    // Orthonormal basis from Duff et al., JCGT 2017.
    float sign=std::copysign(1.f,n.z),f=-1/(sign+n.z),g=n.x*n.y*f;
    V x{1+sign*n.x*n.x*f,sign*g,-sign*n.x},y{g,sign+n.y*n.y*f,-n.y};
    return x*a+y*b+n*z;
}
V incident(const BVH& tree,V p,V d,const Sample& sample,const Sample& rot,int depth){
    V weight{1,1,1},radiance{};
    for(int k=0;k<=depth;k++){
        float distance=FAR;
        auto* h=tree.trace<false>(Ray(p,d),distance);
        if(!h)return radiance+weight*sky(d);
        radiance=radiance+weight*h->le;
        if(k==depth)break;
        V n=dot(h->n,d)<0?h->n:h->n*(-1);
        p=p+d*distance+n*eps;
        weight=weight*h->kd;
        float cosine=dot(n,env.sun);
        // The receiver's direct sun is deliberately left for the realtime
        // shadow pass. Only subsequent diffuse surfaces sample the sun here.
        if(cosine>0){
            float limit=FAR;
            if(!tree.trace<true>(Ray(p,env.sun),limit))
                radiance=radiance+weight*env.sunRadiance*cosine;
        }
        d=direction(n,sample[k+1],rot[k+1]);
    }
    return radiance;
}
void padCharts(int width,std::vector<V>& rgb,const std::vector<Receiver>& points) {
    // Never feed copied border texels back into the nearest-source search.
    for(int y=0;y<width;y++)for(int x=0;x<width;x++){
        int p=y*width+x;
        if(points[p].score>-.5f)continue;
        int score=10;
        for(int j=std::max(0,y-2);j<=std::min(width-1,y+2);++j)
            for(int i=std::max(0,x-2);i<=std::min(width-1,x+2);++i){
                int index=j*width+i,dist=(i-x)*(i-x)+(j-y)*(j-y);
                if(points[index].score>-.5f&&dist<score){score=dist;rgb[p]=rgb[index];}
            }
    }
}
void save(const char *path,const std::vector<V>& data){
    uint32_t check=1;
    if(*reinterpret_cast<uint8_t*>(&check)!=1)throw std::runtime_error("little-endian host required");
    for(auto v:data)if(!valid(v,-1.e6f,1.e6f))throw std::runtime_error("nonfinite output");
    std::ofstream out(path,std::ios::binary);
    out.write(reinterpret_cast<const char*>(data.data()),std::streamsize(data.size()*sizeof(V)));
    out.close();
    if(!out)throw std::runtime_error(std::string("failed to write ")+path);
}
int integer(const char* token,int min,int max){
    char* end=nullptr;
    long n=std::strtol(token,&end,10);
    if(end==token||*end||n<min||n>max)throw std::runtime_error("invalid integer option");
    return int(n);
}
Environment loadEnvironment(const char* file){
    std::ifstream in(file);
    Environment e;
    V zenith;
    in>>e.nx>>e.ny>>e.nz;
    read3(in,e.origin);read3(in,e.step);
    read3(in,e.sun);read3(in,e.sunRadiance);
    read3(in,e.horizon);read3(in,zenith);
    std::string extra;
    if(!in || e.nx<1 || e.nx>128 || e.ny<1 || e.ny>32 || e.nz<1 || e.nz>128 ||
       !valid(e.origin,-10000,10000) || !valid(e.step,.001f,1000) ||
       !valid(e.sun,-1,1) || dot(e.sun,e.sun)<1.e-10f || e.sun.y<=0 ||
       !valid(e.sunRadiance,0,100) || !valid(e.horizon,0,100) ||
       !valid(zenith,0,100) || in>>extra)
        throw std::runtime_error("invalid probe lattice or environment lighting");
    e.sun=unit(e.sun);
    e.sunRadiance=e.sunRadiance*(1.f/PI);
    e.falloff=e.horizon-zenith;
    return e;
}
} // namespace

int main(int argc,char** argv) try {
    if(argc<4||argc>8){
        std::cerr<<"usage: bake SCENE.txt LIGHTMAP.bin PROBES.bin [samples=768] [bounces=5] [threads=4] [environment.txt]\n";
        return 2;
    }
    int spp=argc>4?integer(argv[4],1,65536):768;
    int depth=argc>5?integer(argv[5],0,MAX_BOUNCES):5;
    int threads=argc>6?integer(argv[6],1,128):4;
    if(argc==8)env=loadEnvironment(argv[7]);
    const int NX=env.nx,NY=env.ny,NZ=env.nz;
    const auto start=std::chrono::steady_clock::now();
    std::ifstream scene(argv[1]);
    int width,count;
    if(!(scene>>width>>count)||width<1||width>4096||count<1||count>4000000)
        throw std::runtime_error("expected atlas width [1,4096], triangle count [1,4000000]");
    std::vector<Receiver> atlas(width*width);
    BVH tree(readScene(scene,count,width,atlas));
    std::vector<int> validPixels;
    for(int i=0;i<width*width;i++)if(atlas[i].score>-.5f)validPixels.push_back(i);
    int texels=int(validPixels.size()), jobs=texels+NX*NY*NZ;
    std::vector<V> rgb(width*width),coefficients(NX*NY*NZ*4);
    auto seq=sequence(spp,depth);
    std::cerr<<texels<<" mapped texels, "<<jobs-texels<<" probes, "<<tree.size()<<" BVH nodes\n";
    std::atomic<int> next{0};
    auto worker=[&]{
        constexpr int chunk=16;
        for(;;){
            int first=next.fetch_add(chunk,std::memory_order_relaxed);
            if(first>=jobs)return;
            if(first && (10*first)/jobs!=(10*(first-chunk))/jobs)
                std::cerr<<first*100/jobs<<"%\n";
            for(int j=first;j<std::min(jobs,first+chunk);j++){
                if(j<texels){
                    int i=validPixels[j];
                    Sample rot=scramble(mixBits(i),depth);
                    const Receiver& a=atlas[i];
                    V p=a.p+a.n*eps,irradiance{};
                    for(const auto& s:seq){
                        V d=direction(a.n,s[0],rot[0]);
                        irradiance=irradiance+incident(tree,p,d,s,rot,depth);
                    }
                    rgb[i]=irradiance*(PI/spp);
                }else{
                    int i=j-texels;
                    Sample rot=scramble(mixBits(i+0x13450000u),depth);
                    V p=env.origin+env.step*V{float(i%NX),float(i/NX%NY),float(i/(NX*NY))};
                    V* c=coefficients.data()+i*4;
                    for(const auto& s:seq){
                        V d=direction({},s[0],rot[0],true);
                        V l=incident(tree,p,d,s,rot,depth);
                        c[0]=c[0]+l;
                        for(int k=0;k<3;k++)c[k+1]=c[k+1]+l*(2*d[k]);
                    }
                    // Real SH, bands zero and one, convolved with the Lambert
                    // kernel and folded into Cartesian form for shader lookup.
                    for(int k=0;k<4;k++)c[k]=c[k]*(PI/spp);
                }
            }
        }
    };
    std::vector<std::thread> pool;
    for(int i=1;i<threads;i++)pool.emplace_back(worker);
    worker();for(auto& w:pool)w.join();
    padCharts(width,rgb,atlas);
    save(argv[2],rgb);save(argv[3],coefficients);
    double elapsed=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
    std::cout<<"{\"atlas\":"<<width<<",\"triangles\":"<<count<<",\"bvhNodes\":"<<tree.size()
             <<",\"texels\":"<<texels<<",\"probes\":"<<jobs-texels<<",\"samples\":"<<spp
             <<",\"bounces\":"<<depth<<",\"paths\":"<<static_cast<int64_t>(jobs)*spp
             <<",\"seconds\":"<<elapsed<<"}\n";
    return 0;
}catch(const std::exception& e){
    std::cerr<<"bake: "<<e.what()<<"\n";return 1;
}
