// Linear RGB8 modulation of diffuse light at prop vertices. Build from repo root
// with -std=c++17 -pthread -I. Reuse the Pier tracer without changing its CLI.
#define main pier07_bake_main
#include "modes/pier-07/tools/bake.cpp"
#undef main
#include <sstream>

namespace {
constexpr int bounces = 5;
constexpr float radius = .100f, offset = .00025f;

struct Point { V p,n; };
using RGB = std::array<uint8_t,3>;

template<class T, class Parse>
std::vector<T> records(const char* file, Parse parse) {
    std::ifstream input(file);
    if (!input) throw std::runtime_error(std::string("cannot open ")+file);
    std::string line;
    int count;
    std::getline(input,line);
    std::istringstream row(line);
    if (!(row>>count) || count<0 || count>4000000 || !(row>>std::ws).eof())
        throw std::runtime_error(std::string("invalid count in ")+file);
    std::vector<T> data;
    for (int i=0;i<count;++i) {
        T record{};
        if (!std::getline(input,line))
            throw std::runtime_error(std::string("truncated ")+file);
        row.clear();
        row.str(line);
        bool validRow=parse(row,record);
        if (!validRow || !row || !(row>>std::ws).eof())
            throw std::runtime_error(std::string(file)+":"+std::to_string(i+2)+": invalid record");
        data.push_back(record);
    }
    if (!(input>>std::ws).eof() || input.bad())
        throw std::runtime_error(std::string("extra data or read error in ")+file);
    return data;
}

bool readPoint(std::istream& f,Point& a) {
    read3(f,a.p); read3(f,a.n);
    if (!valid(a.p,-1.e5f,1.e5f) || !valid(a.n,-1.e5f,1.e5f) || dot(a.n,a.n)<1.e-18f)
        return false;
    a.n=unit(a.n)+V{}; // Canonicalize -0, including the sign used by direction().
    return true;
}

bool readTriangle(std::istream& f,Tri& t) {
    V b,c;
    read3(f,t.a); read3(f,b); read3(f,c); read3(f,t.kd);
    for (V p:{t.a,b,c}) if (!valid(p,-1.e5f,1.e5f)) return false;
    t.ab=b-t.a; t.ac=c-t.a;
    V n=cross(t.ab,t.ac);
    if (dot(n,n)>=1.e-18f) t.n=unit(n);
    return valid(t.kd,0,1);
}

V response(const BVH& tree,Point a,const Sample& s,const Sample& rot) {
    V throughput{1,1,1}, result{};
    for (int k=0;k<bounces;++k) {
        V p=a.p+a.n*offset;
        V d=direction(a.n,s[k],rot[k]);
        float distance=radius;
        const Tri* h=tree.trace<false>(Ray(p,d),distance);
        if (!h) break;
        // Out-of-range illumination is neutral. At each bounce, blend toward
        // it with smoothstep, attenuating only the remaining local transport.
        float u=distance/radius;
        float ambient=u*u*(3.f-2.f*u);
        result=result+throughput*ambient;
        throughput=throughput*h->kd*(1.f-ambient);
        a.p=p+d*distance;
        a.n=dot(h->n,d)<0 ? h->n : h->n*(-1.f);
    }
    return result+throughput; // Unit incident light at escape or depth limit.
}

RGB shade(const BVH& tree,Point a,const std::vector<Sample>& samples) {
    // Use local geometry, never array index or thread, to seed UV seam copies.
    uint32_t seed=0;
    for (V v:{a.p,a.n}) for (int c=0;c<3;++c)
        seed=mixBits(seed^uint32_t(std::llround(v[c]*1.e6)));
    Sample rot=scramble(seed,bounces-1);
    V sum{};
    for (const Sample& s:samples) sum=sum+response(tree,a,s,rot);
    RGB rgb;
    for (int c=0;c<3;++c)
        rgb[c]=uint8_t(std::lround(255*std::clamp(sum[c]/samples.size(),0.f,1.f)));
    return rgb;
}
} // namespace

int main(int argc,char** argv) try {
    if (argc<4 || argc>6) {
        std::cerr<<"usage: nearfield points.txt triangles.txt out.rgb [samples=768] [threads=1]\n";
        return 2;
    }
    const int spp=argc>4 ? integer(argv[4],1,65536) : 768;
    const int threads=argc>5 ? integer(argv[5],1,128) : 1;
    const auto start=std::chrono::steady_clock::now();
    auto points=records<Point>(argv[1],readPoint);
    auto triangles=records<Tri>(argv[2],readTriangle);
    // As in Pier, drop degenerate faces. An empty scene is a valid white bake.
    triangles.erase(std::remove_if(triangles.begin(),triangles.end(),
        [](const Tri& t){return dot(t.n,t.n)==0;}),triangles.end());
    const size_t faces=triangles.size();
    std::vector<RGB> rgb(points.size(),RGB{255,255,255});
    if (faces && !points.empty()) {
        const BVH tree(std::move(triangles));
        const auto samples=sequence(spp,bounces-1);
        std::atomic<size_t> next{0};
        auto worker=[&] {
            for (;;) {
                size_t i=next.fetch_add(1,std::memory_order_relaxed);
                if (i>=points.size()) break;
                rgb[i]=shade(tree,points[i],samples);
            }
        };
        std::vector<std::thread> pool;
        pool.reserve(threads-1);
        try {
            for (int i=1;i<threads && i<int(points.size());++i) pool.emplace_back(worker);
        } catch (...) {
            for (auto& t:pool) t.join();
            throw;
        }
        worker();
        for (auto& t:pool) t.join();
    }
    static_assert(sizeof(RGB)==3);
    std::ofstream out(argv[3],std::ios::binary);
    out.write(reinterpret_cast<const char*>(rgb.data()),rgb.size()*sizeof(RGB));
    out.close();
    if (!out) throw std::runtime_error(std::string("cannot write ")+argv[3]);
    double elapsed=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
    std::cout<<"{\"points\":"<<points.size()<<",\"triangles\":"<<faces<<",\"samples\":"<<spp
             <<",\"bounces\":"<<bounces<<",\"radius\":"<<radius<<",\"seconds\":"<<elapsed<<"}\n";
    return 0;
} catch (const std::exception& e) {
    std::cerr<<"nearfield: "<<e.what()<<'\n'; return 1;
}
