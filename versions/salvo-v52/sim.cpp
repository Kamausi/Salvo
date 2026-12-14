// Salvo — simulation core.
// Freestanding C++ (no standard library) compiled straight to WebAssembly with clang.
// Everything that isn't drawing lives here: map generation, movement and collision,
// A* pathfinding, bot AI, weapons, hitscan and damage, respawns and scoring.
// JavaScript only reads the shared memory buffers below and renders them with three.js.

typedef unsigned int u32;
#define EXPORT extern "C" __attribute__((visibility("default")))

#ifndef NATIVE
// clang can emit calls to these for struct copies and zeroing; there is no libc, so define them.
// (the native match server builds this same file with -DNATIVE and links the system libc instead)
extern "C" void* memset(void* d, int c, unsigned long n) {
  volatile unsigned char* p = (volatile unsigned char*)d;
  while (n--) *p++ = (unsigned char)c;
  return d;
}
extern "C" void* memcpy(void* d, const void* s, unsigned long n) {
  volatile unsigned char* a = (volatile unsigned char*)d;
  const unsigned char* b = (const unsigned char*)s;
  while (n--) *a++ = *b++;
  return d;
}
#else
#include <string.h>
#endif

// ---------- math ----------
static inline float sqrtf_(float x) { return __builtin_sqrtf(x); }
static inline float absf(float x) { return __builtin_fabsf(x); }
static inline float minf(float a, float b) { return a < b ? a : b; }
static inline float maxf(float a, float b) { return a > b ? a : b; }
static inline float clampf(float v, float a, float b) { return v < a ? a : (v > b ? b : v); }
static inline int mini(int a, int b) { return a < b ? a : b; }
// sin/cos/atan2 without libm: range-reduced polynomials, accurate to ~1e-4, plenty for flight paths
static float sinf_(float x) {
  const float PI = 3.14159265f, TAU = 6.28318531f;
  x -= TAU * (float)(int)(x / TAU);
  if (x > PI) x -= TAU; else if (x < -PI) x += TAU;
  if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
  float x2 = x * x;
  return x * (1.f - x2 / 6.f * (1.f - x2 / 20.f * (1.f - x2 / 42.f * (1.f - x2 / 72.f))));
}
static float cosf_(float x) { return sinf_(x + 1.57079633f); }
static float atan2f_(float y, float x) {
  float ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  if (ax < 1e-9f && ay < 1e-9f) return 0;
  float a = ax > ay ? ay / ax : ax / ay, s = a * a;
  float r = ((-0.0464964749f * s + 0.15931422f) * s - 0.327622764f) * s * a + a;
  if (ay > ax) r = 1.57079637f - r;
  if (x < 0) r = 3.14159274f - r;
  return y < 0 ? -r : r;
}
static inline int absi(int a) { return a < 0 ? -a : a; }

static u32 rs = 1;
static inline u32 rnd() { rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5; return rs; }
static inline float frand() { return (float)(rnd() >> 8) * (1.0f / 16777216.0f); }
static inline float frange(float a, float b) { return a + (b - a) * frand(); }

// ---------- constants ----------
static float HALF = 30.f;             // arena spans -HALF..HALF on x and z; 30 on the close-quarters maps, 100 on the valley
static const int GWMAX = 240;          // the largest arena the grid can hold, in 1 m cells
static const int GNMAX = GWMAX * GWMAX;
static int GW = 60;                    // 1 m navigation cells across this map
#define GN (GW * GW)
static const float GRAV = 17.f, JUMPV = 5.7f;
static const float RAD = 0.32f, HEIGHT = 1.8f, STEP = 0.42f;
static const int MAXB = 700, MAXE = 32, MAXEV = 512, MAXP = 320;
// ---------- weapons ----------
// Damage falls linearly from dmgN at rN metres to dmgF at rF metres. Spread is the radius of the aim cone (radians).
struct Wpn {
  float rpm, dmgN, dmgF, rN, rF, head, reload, hip, ads, move, botSpread, recoil, engageFar, engageNear, botAim;
  int mag, pellets, semi;
};
enum { W_CARBINE = 0, W_SMG = 1, W_SHOTGUN = 2, W_SNIPER = 3, W_PISTOL = 4, W_LMG = 5, W_DMR = 6, W_LAUNCHER = 7, W_BURST = 8, W_REVOLVER = 9, W_CROSSBOW = 10, NWPN = 11 };
// a burst weapon fires this many rounds per trigger pull (the rest come without another pull)
static inline int burstOf(int wid) { return wid == W_BURST ? 3 : 1; }
// handling, in seconds: sprint-to-fire and aim-down-sights, per weapon (balanced against current CoD patch values)
// LMG: slowest to fire out of a sprint and to aim, as in every current shooter; marksman between rifle and sniper
static const float STF[NWPN] = { 0.18f, 0.13f, 0.22f, 0.30f, 0.10f, 0.36f, 0.24f, 0.32f, 0.20f, 0.12f, 0.34f };
static const float ADS_T[NWPN] = { 0.25f, 0.20f, 0.27f, 0.40f, 0.15f, 0.42f, 0.32f, 0.38f, 0.26f, 0.18f, 0.40f };
static const Wpn W[NWPN] = {
  //  rpm   dmgN dmgF  rN   rF  head  reload hip     ads     move   botSp   recoil  far  near botAim  mag pel semi
  { 720.f, 30.f, 20.f, 14.f, 42.f, 1.35f, 2.1f, 0.026f, 0.004f, 1.00f, 0.012f, 0.012f, 26.f, 7.f, 1.0f,  30, 1, 0 }, // K-7 carbine
  { 900.f, 24.f, 14.f,  8.f, 24.f, 1.3f, 1.8f, 0.022f, 0.008f, 1.08f, 0.018f, 0.009f, 15.f, 4.f, 1.0f,  32, 1, 0 }, // V-9 SMG
  {  70.f, 19.f,  4.f,  5.f, 16.f, 1.2f, 2.6f, 0.065f, 0.050f, 1.00f, 0.055f, 0.050f,  8.f, 2.f, 1.0f,   6, 8, 1 }, // B-12 shotgun
  {  44.f,120.f,100.f, 40.f, 90.f, 2.2f, 2.8f, 0.090f, 0.000f, 0.90f, 0.010f, 0.070f, 50.f,16.f, 1.25f,  5, 1, 1 }, // L-40 sniper
  { 420.f, 34.f, 18.f, 10.f, 28.f, 1.4f, 1.4f, 0.020f, 0.007f, 1.10f, 0.016f, 0.020f, 18.f, 5.f, 1.0f,  12, 1, 1 }, // P-2 pistol
  { 650.f, 32.f, 25.f, 20.f, 48.f, 1.3f, 5.6f, 0.034f, 0.006f, 0.86f, 0.016f, 0.010f, 30.f, 9.f, 1.0f, 100, 1, 0 }, // H-50 light machine gun
  { 300.f, 56.f, 45.f, 30.f, 70.f, 1.75f, 2.6f, 0.050f, 0.002f, 0.95f, 0.012f, 0.032f, 40.f, 12.f, 1.1f, 15, 1, 1 }, // R-7 marksman rifle
  {  50.f,  0.f,  0.f,  0.f,  0.f, 1.0f, 3.4f, 0.030f, 0.004f, 0.90f, 0.012f, 0.090f, 30.f, 8.f, 1.0f,   1, 1, 1 }, // T-3 launcher (rockets, below)
  { 780.f, 27.f, 17.f, 12.f, 38.f, 1.35f, 2.3f, 0.024f, 0.005f, 1.02f, 0.014f, 0.016f, 22.f, 6.f, 1.0f, 24, 1, 1 }, // K-9 burst rifle: three rounds per pull
  { 210.f, 72.f, 58.f, 14.f, 50.f, 1.6f, 2.9f, 0.030f, 0.004f, 1.00f, 0.012f, 0.040f, 30.f, 9.f, 1.0f,  6, 1, 1 }, // R-4 revolver: heavy, deliberate, semi
  {  40.f,130.f,120.f, 60.f,110.f, 2.2f, 3.0f, 0.030f, 0.003f, 0.92f, 0.010f, 0.060f, 60.f,20.f, 1.25f,  1, 1, 1 }, // X-1 crossbow: one bolt, silent, long range
};
static int playerPrimary = W_CARBINE;

enum { M_PATROL = 0, M_HUNT = 1, M_ENGAGE = 2 };
enum { EV_SHOT = 1, EV_DAMAGE = 2, EV_KILL = 3, EV_SPAWN = 4, EV_THROW = 5, EV_EXPLODE = 6, EV_BOUNCE = 7 };
// damage source codes carried in the 'head' slot of damage/kill events
enum { SRC_BODY = 0, SRC_HEAD = 1, SRC_FRAG = 2 };

// ---------- world ----------
struct Box { float x0, y0, z0, x1, y1, z1; int kind; };
static Box boxes[MAXB];
static int nb = 0;
static int nConc = 0; static float CONC[8][4];
static void conceal(float x0, float x1, float z0, float z1) { if (nConc < 8) { CONC[nConc][0] = x0; CONC[nConc][1] = x1; CONC[nConc][2] = z0; CONC[nConc][3] = z1; nConc++; } }
static unsigned char blocked[GNMAX];
static unsigned char vblocked[GNMAX];          // the same grid with every obstacle widened by a cell: where a tank can drive
static const unsigned char* NAVG = blocked;    // the grid the path search reads (soldiers' by default)

static float boxOut[MAXB * 7];

static void addBox(float cx, float cz, float hx, float hz, float y0, float y1, int kind) {
  if (nb >= MAXB) return;
  Box& b = boxes[nb++];
  b.x0 = cx - hx; b.x1 = cx + hx; b.z0 = cz - hz; b.z1 = cz + hz; b.y0 = y0; b.y1 = y1; b.kind = kind;
}

static float SPAWN_Z[6] = { -24.f, -14.f, -4.f, 4.f, 14.f, 24.f };
static float SPAWN_X = 27.f;

// Place a box and its point-mirror (x,z) -> (-x,-z) so both teams get the same layout.
static void addPair(float cx, float cz, float hx, float hz, float y0, float y1, int kind) {
  addBox(cx, cz, hx, hz, y0, y1, kind);
  addBox(-cx, -cz, hx, hz, y0, y1, kind);
}

// Rectangle helper for the authored map: x0..x1, z0..z1, top height, kind. Always placed as a mirrored pair.
static void R(float x0, float x1, float z0, float z1, float y1, int kind, float y0 = 0.f) {
  addPair((x0 + x1) * 0.5f, (z0 + z1) * 0.5f, (x1 - x0) * 0.5f, (z1 - z0) * 0.5f, y0, y1, kind);
}
static void C(float cx, float cz, float hx, float hz, float y1, int kind, float y0 = 0.f) {
  addPair(cx, cz, hx, hz, y0, y1, kind);
}

static int mapId = 0;
// capture points (Domination: three, Conquest: five), declared early so spawning can use them
struct Flag { float x, z, prog; int owner; };
static const int MAXF = 5;
static Flag FL[MAXF];
static int nFL = 3;
static float flagOut[MAXF * 4], domTick = 0;
static float FLAG_R = 3.6f;
// Breakthrough: the five points fall into three sectors from west to east; only the active one can be taken
static const int BT_SEC[5] = { 0, 1, 2, 3, 3 };
static int btSector = 1;
// wooden barricades (kind 20) shred under fire, grenades, a knife or a sprinting body
static const int K_BARRICADE = 20;
// large-map set pieces: sandbag walls, log piles, ruined walls, the windmill (valley) and burnt-out wrecks
static const int K_SANDBAG = 21, K_WOODPILE = 22, K_RUIN = 23, K_WINDMILL = 24, K_WRECK = 25, K_ARMOUR = 26; // 26: an abandoned armoured truck
static const int K_WATER = 27; // deep river: blocks feet and wheels, but bullets, shells and sight pass over it
static const int K_SCRIPT = 28; // solid props that rule scripts place and take away between ticks
static float scriptMax[MAXB];   // their health when the script made them breakable (0: indestructible)
static int scriptTeam[MAXB];    // a team whose own fire can't hurt the prop (-1: anyone's can)
static int dmgTeam = -1;        // the team behind the damage being dealt right now (bullets, blasts, shells), -1 unknown
// a U of sandbags, its long side facing f (+1 east, -1 west); open behind so defenders can step in
static void sandbagU(float cx, float cz, float f) {
  const float fx0 = f > 0 ? cx : cx - 0.6f, fx1 = f > 0 ? cx + 0.6f : cx, bx0 = f > 0 ? cx - 2.2f : cx, bx1 = f > 0 ? cx : cx + 2.2f;
  R(fx0, fx1, cz - 2.f, cz + 2.f, 1.15f, K_SANDBAG);
  R(bx0, bx1, cz - 2.f, cz - 1.4f, 1.15f, K_SANDBAG); R(bx0, bx1, cz + 1.4f, cz + 2.f, 1.15f, K_SANDBAG);
}
// a roofless shell of walls: a broken doorway at the front, the back corner fallen in
static void ruin(float cx, float cz, float w, float d) {
  const float hw = w * 0.5f, hd = d * 0.5f, t = 0.5f;
  R(cx - hw, cx + hw, cz + hd - t, cz + hd, 3.1f, K_RUIN);                      // back wall, full height
  R(cx - hw, cx - hw + t, cz - hd, cz + hd - t, 2.5f, K_RUIN);                  // west wall
  R(cx + hw - t, cx + hw, cz - hd, cz - hd + d * 0.45f, 1.7f, K_RUIN);          // east wall, half fallen
  R(cx - hw + t, cx - 0.9f, cz - hd, cz - hd + t, 2.2f, K_RUIN);                // front wall left of the gap
  R(cx + 0.9f, cx + hw - t, cz - hd, cz - hd + t, 1.4f, K_RUIN);                // and the broken right side
}
static float bhp[MAXB];
// destructible cover: barricades everywhere; on the large maps hay, crates, hedges, log piles, sandbags, field walls and ruins
static float boxMaxHp(int kind);
// ladders: a foot position against a wall, the wall's outward normal, and the height of the top
struct Ladder { float x, z, nx, nz, top; int kind; };
static Ladder LD[12]; static int nld = 0;
static const int LDW = 6; // floats per ladder in the output: x, z, nx, nz, top, kind
static float ldOut[12 * LDW];
static void ladderPair(float x, float z, float nx, float nz, float top, int kind = 0) {
  if (nld > 10) return;
  LD[nld++] = { x, z, nx, nz, top, kind }; LD[nld++] = { -x, -z, -nx, -nz, top, kind };
}
// drainpipes: climbable like a ladder, a little slower
static void pipePair(float x, float z, float nx, float nz, float top) { ladderPair(x, z, nx, nz, top, 1); }

// Map "Vellara": an old town. Kinds: 0 perimeter, 1 crate, 2 building, 3 low stone wall, 4 pillar,
// 5 arcade roof (overhead), 6 market stall, 7 fountain basin, 8 cart, 9 barrel, 10 planter, 11 fountain column.
// Team 0 spawns on the west edge (x = -27); every piece is point-mirrored for team 1 on the east edge.
static void perimeter() {
  addBox(0, -HALF - 0.25f, HALF + 1, 0.25f, 0, 8, 0);
  addBox(0, HALF + 0.25f, HALF + 1, 0.25f, 0, 8, 0);
  addBox(-HALF - 0.25f, 0, 0.25f, HALF + 1, 0, 8, 0);
  addBox(HALF + 0.25f, 0, 0.25f, HALF + 1, 0, 8, 0);
}

// Map "Ferro Yard": a rail and container yard. Extra kinds: 12 shipping container, 13 fuel tank, 14 boxcar.
// Kind 4 is a crane leg and kind 5 a crane beam on this map; kind 3 is a concrete barrier.
static void buildYard() {
  perimeter();
  R(-25, -14, 18, 30, 8.5f, 2);        // warehouse, north-west
  R(-25, -16, -14, -3, 7.5f, 2);       // warehouse, west
  R(-12, -6, 23, 30, 9.0f, 2);         // office block
  R(-25, -20, -30, -23, 4.5f, 2);      // pump shed
  // shipping containers, 6.1 m x 2.44 m x 2.6 m; some stacked two high
  R(-12, -5.9f, 9, 11.44f, 2.6f, 12); R(-12, -5.9f, 9, 11.44f, 5.2f, 12, 2.6f);
  R(-12, -5.9f, 12.2f, 14.64f, 2.6f, 12);
  R(-20, -17.56f, 2, 8.1f, 2.6f, 12);
  R(-14, -11.56f, -8, -1.9f, 2.6f, 12); R(-14, -11.56f, -8, -1.9f, 5.2f, 12, 2.6f);
  R(-10, -3.9f, -18, -15.56f, 2.6f, 12);
  R(-22, -15.9f, -22, -19.56f, 2.6f, 12);
  R(-6, -3.56f, 2.3f, 8.4f, 2.6f, 12);
  // freight train on the line through the middle, with a crossing left open at the centre
  R(-14.5f, -8.7f, -1.45f, 1.45f, 3.9f, 14);
  R(-8.3f, -2.5f, -1.45f, 1.45f, 3.9f, 14);
  // fuel tank
  C(-20.f, 13.f, 1.8f, 1.8f, 5.5f, 13);
  // gantry crane straddling the line: four legs, two side beams, two cross beams
  C(-4.f, -9.f, 0.3f, 0.3f, 9.f, 4); C(-4.f, 9.f, 0.3f, 0.3f, 9.f, 4);
  R(-4.4f, -3.6f, -9.3f, 9.3f, 9.8f, 5, 9.f);
  R(-4.4f, 4.4f, 8.7f, 9.3f, 10.4f, 5, 9.8f);
  // concrete barriers
  R(-9.5f, -6.5f, -5.9f, -5.5f, 0.9f, 3);
  R(-23, -21, 0.6f, 1.0f, 0.9f, 3);
  R(-10.5f, -10.1f, 17.f, 20.f, 0.9f, 3);
  // crates and drums
  C(-15.5f, 8.f, 0.6f, 0.6f, 1.2f, 1); C(-15.5f, 6.8f, 0.5f, 0.5f, 0.9f, 1);
  C(-8.f, -12.f, 0.6f, 0.6f, 1.2f, 1);
  C(-22.5f, -17.f, 0.6f, 0.6f, 1.2f, 1);
  C(-3.f, 15.f, 0.6f, 0.6f, 1.2f, 1); C(-3.f, 15.f, 0.4f, 0.4f, 1.85f, 1, 1.2f);
  C(-18.f, 16.f, 0.32f, 0.32f, 1.0f, 9); C(-17.3f, 16.5f, 0.32f, 0.32f, 1.0f, 9);
  C(-6.5f, -20.5f, 0.32f, 0.32f, 1.0f, 9); C(-24.f, 1.5f, 0.32f, 0.32f, 1.0f, 9);
  // wooden barricades: shreddable cover
  C(-8.f, 4.6f, 1.2f, 0.1f, 1.15f, K_BARRICADE); C(-14.5f, -12.f, 0.1f, 1.2f, 1.15f, K_BARRICADE);
  // ladders up the double-stacked containers
  ladderPair(-5.9f + 0.18f, 10.2f, 1, 0, 5.2f);
  ladderPair(-11.56f + 0.18f, -5.f, 1, 0, 5.2f);
  pipePair(-9.f, 9.f - 0.12f, 0, -1, 5.2f); // drainpipe up the far face of the double stack
}

// Map "Kessa Ridge": a snowbound mountain outpost. Extra kinds: 15 radio mast base, 16 boulder, 17 log pile,
// 18 pine trunk. Kind 3 is a sandbag wall, 4 a watchtower post, 5 the watchtower deck (overhead), 8 a snowcat.
static void buildRidge() {
  perimeter();
  R(-25, -18, 19, 28, 5.0f, 2);        // lodge, north-west
  R(-13, -7, 22, 30, 5.6f, 2);         // barracks
  R(-24, -19, -12, -5, 4.4f, 2);       // cabin, west
  R(-25, -17, -30, -22, 4.8f, 2);      // storehouse
  R(-14, -9.5f, -4, 1, 3.6f, 2);       // radio hut near the middle
  addBox(0, 0, 0.9f, 0.9f, 0, 2.2f, 15); // radio mast footing at the centre, placed once
  // watchtower: four posts and a deck overhead
  C(-13.2f, 9.3f, 0.18f, 0.18f, 4.2f, 4); C(-10.8f, 9.3f, 0.18f, 0.18f, 4.2f, 4);
  C(-13.2f, 11.7f, 0.18f, 0.18f, 4.2f, 4); C(-10.8f, 11.7f, 0.18f, 0.18f, 4.2f, 4);
  R(-13.6f, -10.4f, 8.9f, 12.1f, 4.5f, 5, 4.2f);
  // boulders
  C(-15.f, 4.f, 1.6f, 1.2f, 2.2f, 16); C(-5.f, 13.f, 1.3f, 1.4f, 1.8f, 16);
  C(-18.f, -16.f, 1.4f, 1.0f, 2.0f, 16); C(-4.f, -7.f, 1.0f, 0.9f, 1.4f, 16);
  C(-21.f, 10.f, 1.0f, 1.2f, 1.6f, 16);
  // log piles
  C(-15.f, 15.5f, 1.5f, 0.55f, 1.1f, 17); C(-9.f, -17.f, 0.55f, 1.5f, 1.1f, 17);
  // sandbag walls
  R(-21, -17, 0.4f, 1.0f, 1.0f, 3); R(-12, -8, -11.6f, -11.f, 1.0f, 3); R(-6.3f, -5.7f, 4, 8, 1.0f, 3);
  // snowcat
  C(-3.5f, 20.5f, 1.1f, 2.0f, 2.3f, 8);
  // pine trunks
  C(-20.f, 5.f, 0.3f, 0.3f, 8.f, 18); C(-9.f, 16.f, 0.3f, 0.3f, 8.f, 18);
  C(-2.f, -15.f, 0.3f, 0.3f, 8.f, 18); C(-23.f, -2.5f, 0.3f, 0.3f, 8.f, 18);
  C(-12.f, -24.f, 0.3f, 0.3f, 8.f, 18);
  // crates and drums
  C(-20.f, 15.5f, 0.6f, 0.6f, 1.2f, 1); C(-8.f, 4.f, 0.6f, 0.6f, 1.2f, 1); C(-8.f, 4.f, 0.4f, 0.4f, 1.85f, 1, 1.2f);
  C(-22.f, -19.f, 0.6f, 0.6f, 1.2f, 1);
  C(-16.5f, -8.f, 0.32f, 0.32f, 1.0f, 9); C(-15.8f, -8.6f, 0.32f, 0.32f, 1.0f, 9); C(-14.f, -20.f, 0.32f, 0.32f, 1.0f, 9);
  C(-16.f, -1.5f, 1.2f, 0.1f, 1.15f, K_BARRICADE); C(-6.5f, -1.5f, 0.1f, 1.2f, 1.15f, K_BARRICADE);
  ladderPair(-12.f, 8.9f - 0.18f, 0, -1, 4.5f); // up to the watchtower deck
}

// Map "Harra Wells": a desert water station, flat-roofed adobe houses round a water tower. Extra kinds: 19 palm trunk,
// 21 water tower leg, 22 water tower tank (overhead). Kind 3 is a low adobe wall, 4 a souk awning post, 5 the awning
// (overhead), 6 a market stall, 7 a well, 8 a pickup truck, 16 a sandstone rock.
static void buildWells() {
  perimeter();
  R(-24, -17, 20, 29, 5.0f, 2);        // A  courtyard house, north-west
  R(-24, -18, 7, 13, 4.2f, 2);         // B
  R(-24, -17, -13, -5, 5.6f, 2);       // C  drainpipe on its east face
  R(-23, -15, -29, -22, 4.0f, 2);      // D
  R(-12, -5, 21, 29, 6.4f, 2);         // E  two storeys, ladder to the roof
  R(-12, -7, 8, 14, 4.0f, 2);          // F  the souk, awning on its south face
  R(-13, -7, -12, -6, 4.8f, 2);        // G
  R(-10, -4, -29, -23, 4.6f, 2);       // H
  R(-2.5f, 2.5f, 22, 27, 4.4f, 2);     // pump house on the north road (its twin on the south road)
  // water tower in the middle: four legs and the tank overhead, placed once
  C(2.1f, 2.1f, 0.22f, 0.22f, 4.8f, 21); C(2.1f, -2.1f, 0.22f, 0.22f, 4.8f, 21);
  addBox(0, 0, 2.6f, 2.6f, 4.8f, 7.4f, 22);
  // souk awning and its posts
  R(-12, -7, 6.2f, 8, 3.0f, 5, 2.75f);
  C(-11.7f, 6.45f, 0.12f, 0.12f, 2.75f, 4); C(-7.3f, 6.45f, 0.12f, 0.12f, 2.75f, 4);
  C(-9.5f, 7.1f, 1.2f, 0.45f, 0.95f, 6);
  C(-3.6f, -9.f, 0.6f, 1.3f, 0.95f, 6);
  // well
  C(-15.f, -1.f, 0.9f, 0.9f, 0.85f, 7);
  // low adobe walls
  R(-22, -18, -1.2f, -0.7f, 1.1f, 3);
  R(-11, -7, 17.5f, 18.f, 1.1f, 3);
  R(-12, -8, -17.6f, -17.1f, 1.1f, 3);
  R(-6.f, -5.5f, -6, -2, 1.1f, 3);
  // palms
  C(-15.f, 4.f, 0.22f, 0.22f, 7.f, 19); C(-5.f, 17.f, 0.22f, 0.22f, 7.f, 19); C(-21.f, -19.f, 0.22f, 0.22f, 7.f, 19);
  C(-3.5f, -14.f, 0.22f, 0.22f, 7.f, 19); C(-14.f, -20.5f, 0.22f, 0.22f, 7.f, 19); C(-20.f, 16.5f, 0.22f, 0.22f, 7.f, 19);
  // pickup truck, rock
  C(-15.f, 16.f, 1.0f, 2.3f, 2.0f, 8);
  C(-17.f, -17.f, 1.4f, 1.1f, 1.8f, 16);
  // crates and drums
  C(-21.5f, 17.5f, 0.6f, 0.6f, 1.2f, 1); C(-21.5f, 17.5f, 0.4f, 0.4f, 1.85f, 1, 1.2f);
  C(-9.f, 2.5f, 0.55f, 0.55f, 1.0f, 1); C(-15.f, -15.f, 0.6f, 0.6f, 1.2f, 1); C(-3.f, -20.f, 0.6f, 0.6f, 1.2f, 1);
  C(-18.5f, -20.f, 0.32f, 0.32f, 1.0f, 9); C(-5.5f, 10.5f, 0.32f, 0.32f, 1.0f, 9); C(-13.f, -3.5f, 0.32f, 0.32f, 1.0f, 9);
  C(-8.f, -1.5f, 1.2f, 0.1f, 1.15f, K_BARRICADE); C(-16.f, 9.5f, 0.1f, 1.2f, 1.15f, K_BARRICADE);
  ladderPair(-8.5f, 21.f - 0.18f, 0, -1, 6.4f);    // up the front of E to its roof
  ladderPair(2.32f + 0.18f, 2.1f, 1, 0, 7.4f);      // up a water tower leg to the top of the tank
  pipePair(-17.f + 0.12f, -9.f, 1, 0, 5.6f);        // drainpipe up the east face of C
}

static void buildTown() {
  perimeter();
  if (0) addBox(0, -HALF - 0.25f, HALF + 1, 0.25f, 0, 8, 0);

  // building blocks
  R(-24, -17, 20, 30, 6.2f, 2);    // A  north-west block
  R(-17, -15.5f, 24, 30, 4.2f, 2); // J  annex narrowing the alley
  R(-24, -18, 8, 16, 5.0f, 2);     // B
  R(-24, -17, -16, -7, 6.8f, 2);   // C
  R(-24, -15, -30, -22, 5.4f, 2);  // D
  R(-13, -6, 22, 30, 7.4f, 2);     // E
  R(-13, -7, 9, 16, 5.8f, 2);      // F
  R(-12, -6, -3, 3, 5.2f, 2);      // G  faces the square, arcade in front
  R(-13, -6, -15, -9, 6.0f, 2);    // H
  R(-11, -6, -30, -25, 6.6f, 2);   // I
  R(-2, 2, 18, 22, 9.6f, 2);       // K  bell tower

  // arcade in front of G
  for (int k = 0; k < 4; k++) C(-4.85f, -2.7f + 1.8f * k, 0.25f, 0.25f, 3.2f, 4);
  R(-6, -4.6f, -3, 3, 3.55f, 5, 3.2f);

  // fountain at the centre (self-symmetric, placed once)
  addBox(0, 0, 1.9f, 1.9f, 0, 0.7f, 7);
  addBox(0, 0, 0.35f, 0.35f, 0, 2.4f, 11);

  // planters round the fountain
  C(-3.6f, 4.2f, 0.6f, 0.6f, 0.85f, 10);
  C(-3.6f, -4.2f, 0.6f, 0.6f, 0.85f, 10);

  // market stalls
  C(-4.2f, 8.f, 1.3f, 0.6f, 0.95f, 6);
  C(-4.f, -10.f, 0.6f, 1.3f, 0.95f, 6);

  // low stone walls
  R(-23, -19, -1.2f, -0.7f, 1.05f, 3);
  R(-19.6f, -19.1f, -0.7f, 2.5f, 1.05f, 3);
  R(-12, -8, -20.3f, -19.8f, 1.05f, 3);
  R(-12, -9, 18.8f, 19.3f, 1.05f, 3);

  // crates
  C(-21.5f, 18.f, 0.6f, 0.6f, 1.2f, 1);
  C(-21.5f, 18.f, 0.4f, 0.4f, 1.85f, 1, 1.2f);
  C(-20.3f, 17.6f, 0.5f, 0.5f, 0.8f, 1);
  C(-15.f, -10.f, 0.6f, 0.6f, 1.2f, 1);
  C(-22.5f, 4.5f, 0.6f, 0.6f, 1.2f, 1);
  C(-21.4f, 5.4f, 0.45f, 0.45f, 0.8f, 1);
  C(-9.f, 6.f, 0.55f, 0.55f, 1.0f, 1);

  // carts
  C(-15.f, 12.f, 0.75f, 1.3f, 1.25f, 8);
  C(-9.f, -21.5f, 1.3f, 0.75f, 1.25f, 8);

  // barrels
  C(-18.5f, -19.f, 0.32f, 0.32f, 1.0f, 9);
  C(-17.7f, -18.4f, 0.32f, 0.32f, 1.0f, 9);
  C(-5.4f, -12.5f, 0.32f, 0.32f, 1.0f, 9);
  C(-12.6f, 20.6f, 0.32f, 0.32f, 1.0f, 9);
  C(-8.f, -6.f, 1.2f, 0.1f, 1.15f, K_BARRICADE); C(-15.f, -4.5f, 1.2f, 0.1f, 1.15f, K_BARRICADE);
  ladderPair(-5.3f, 3.0f + 0.18f, 0, 1, 3.55f); // onto the arcade roof
  pipePair(-12.f - 0.12f, 1.5f, -1, 0, 5.2f);   // drainpipe up the back of building G
}

// navigation grid over a window of cells (the whole map at load; just round a box when one is destroyed)
static void buildNavCells(int i0, int i1, int j0, int j1) {
  if (i0 < 0) i0 = 0; if (j0 < 0) j0 = 0; if (i1 >= GW) i1 = GW - 1; if (j1 >= GW) j1 = GW - 1;
  for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) {
    const int c = j * GW + i;
    float x = -HALF + i + 0.5f, z = -HALF + j + 0.5f;
    unsigned char bl = 0;
    for (int i = 0; i < nb && !bl; i++) {
      const Box& b = boxes[i];
      if (b.y0 > 1.7f || b.y1 < STEP) continue;
      const float m = RAD + 0.2f;
      if (x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m) bl = 1;
    }
    blocked[c] = bl;
  }
  // tanks: widen every obstacle by one more cell (with the soldier margin, about 1.6 m of clearance for a 1.25 m half-hull)
  for (int j = (j0 > 0 ? j0 - 1 : 0); j <= (j1 + 1 < GW ? j1 + 1 : GW - 1); j++) for (int i = (i0 > 0 ? i0 - 1 : 0); i <= (i1 + 1 < GW ? i1 + 1 : GW - 1); i++) {
    const int c = j * GW + i, cx = i, cz = j; unsigned char v = 0;
    for (int dz = -1; dz <= 1 && !v; dz++) for (int dx = -1; dx <= 1 && !v; dx++) {
      const int x = cx + dx, z = cz + dz;
      if (x < 0 || z < 0 || x >= GW || z >= GW || blocked[z * GW + x]) v = 1;
    }
    vblocked[c] = v;
  }
}
static void buildNav() { buildNavCells(0, GW - 1, 0, GW - 1); }
// Map "Kestrel Valley": 200 m of farmland for Conquest and the tanks. Five capture sites: A and E are the hamlets nearest
// each side, B and D walled farms, C a crossroads village round a ruined church. Fields between are cut by chest-high
// hedgerows (kind 16), stone field walls (3), rock outcrops (17), lone trees (14, the trunk) and hay bales (15).
// Everything is placed as a mirrored pair, so team 0 (west) and team 1 (east) get the same ground.
static void buildValley() {
  perimeter();
  conceal(-37.5f, -14.f, 22.5f, 48.f); conceal(14.f, 37.5f, -48.f, -22.5f); conceal(-77.5f, -42.f, 22.f, 70.f); conceal(42.f, 77.5f, -70.f, -22.f); // wheat
  // A (-60, 0): five houses and a barn round a green, garden walls facing the valley
  R(-68, -62, 6, 13, 5.6f, 2);  R(-56, -50, 7, 12, 6.2f, 2);
  R(-69, -63, -14, -7, 5.2f, 2); R(-56, -49, -13, -6, 5.8f, 2);
  R(-76, -69, -3, 4, 6.8f, 2);
  R(-47, -46.5f, -16, -6, 1.05f, 3); R(-47, -46.5f, 6, 16, 1.05f, 3);
  C(-72.5f, 8.f, 0.8f, 0.8f, 1.5f, 15); C(-70.5f, 8.5f, 0.8f, 0.8f, 1.5f, 15);
  C(-58.f, 2.5f, 0.6f, 0.6f, 1.2f, 1); C(-61.f, -2.f, 0.5f, 0.5f, 1.0f, 9);
  C(-52.f, 0.f, 1.6f, 0.4f, 1.0f, K_BARRICADE);
  // B (-25, -45): walled farm with a farmhouse, a barn and a yard
  R(-32, -25, -53, -47, 6.0f, 2);  R(-20, -12, -52, -43, 7.2f, 2);
  R(-37, -9, -59, -58.5f, 1.1f, 3); R(-37, -36.5f, -58.5f, -40, 1.1f, 3); R(-37, -28, -36.5f, -36, 1.1f, 3); R(-20, -9, -36.5f, -36, 1.1f, 3);
  C(-24.f, -40.f, 0.8f, 0.8f, 1.5f, 15); C(-22.f, -40.5f, 0.8f, 0.8f, 1.5f, 15); C(-30.f, -42.f, 0.6f, 0.6f, 1.2f, 1);
  C(-16.f, -39.f, 1.6f, 0.4f, 1.0f, K_BARRICADE);
  // C (0, 0): crossroads village; the church nave sits on the centre, so it is placed once
  addBox(0, 0, 3.f, 5.f, 0, 9.5f, 2);
  R(-15, -8, 5, 12, 6.4f, 2); R(-15, -8, -14, -8, 5.6f, 2); R(-5, 2, 14, 20, 6.0f, 2);
  R(-22, -18, -3, 3, 1.4f, 3);
  C(-9.f, 0.f, 1.6f, 0.4f, 1.0f, K_BARRICADE); C(-6.f, 10.f, 0.6f, 0.6f, 1.2f, 1); C(5.f, -9.f, 0.5f, 0.5f, 1.f, 9);
  // fields: hedgerows with gaps to run through, field walls, rocks
  R(-46, -30, 20, 21.2f, 1.8f, 16); R(-26, -12, 20, 21.2f, 1.8f, 16);
  R(-40, -38.8f, 26, 44, 1.8f, 16); R(-40, -38.8f, 50, 66, 1.8f, 16);
  R(-80, -78.8f, 20, 36, 1.8f, 16); R(-80, -78.8f, 44, 62, 1.8f, 16);
  R(-72, -56, -30, -28.8f, 1.8f, 16); R(-50, -34, -30, -28.8f, 1.8f, 16);
  R(-14, -12.8f, -34, -18, 1.8f, 16); R(-60, -44, 72, 73.2f, 1.8f, 16);
  R(-90, -76, -48, -47, 1.1f, 3); R(-62, -48, -70, -69, 1.1f, 3); R(-20, -6, 60, 61, 1.1f, 3);
  C(-40.f, -15.f, 2.2f, 1.8f, 2.4f, 17); C(-15.f, 32.f, 1.6f, 1.4f, 1.8f, 17); C(-52.f, 38.f, 2.6f, 2.f, 3.f, 17);
  C(-84.f, -62.f, 3.f, 2.4f, 3.2f, 17); C(-30.f, 76.f, 2.f, 2.f, 2.2f, 17); C(-66.f, -60.f, 2.4f, 2.f, 2.6f, 17);
  C(-4.f, -32.f, 1.8f, 1.5f, 2.f, 17);
  // lone trees and short tree lines: the trunk blocks, the crown is drawn by the client
  static const float T[15][2] = { { -44, 17 }, { -36, 17.5f }, { -28, 24 }, { -42, 48 }, { -43, 58 }, { -76, 40 }, { -75, 52 }, { -62, -26 }, { -48, -26 }, { -10, -24 }, { -58, 76 }, { -90, 10 }, { -34, -66 }, { -8, 40 }, { -24, 8 } };
  for (int k = 0; k < 15; k++) C(T[k][0], T[k][1], 0.3f, 0.3f, 4.f, 14);
  // hay bales out in the fields
  C(-30.f, 34.f, 0.8f, 0.8f, 1.5f, 15); C(-58.f, -40.f, 0.8f, 0.8f, 1.5f, 15); C(-20.f, 70.f, 0.8f, 0.8f, 1.5f, 15);
  // set pieces: dug-in positions by the points, ruined cottages and burnt-out jeeps out in the open, log piles at the farms
  sandbagU(-42.f, -10.f, 1.f); sandbagU(-36.f, -25.f, 1.f); sandbagU(-24.f, 12.f, 1.f); sandbagU(-56.f, 26.f, 1.f);
  ruin(-34.f, -9.f, 7.f, 6.f); ruin(-62.f, 46.f, 7.f, 6.f); ruin(-18.f, -66.f, 6.f, 5.f);
  C(-50.f, 84.f, 2.4f, 2.4f, 9.f, K_WINDMILL); // a windmill on the north ridge: a landmark seen from anywhere
  C(-48.f, -34.f, 1.15f, 2.55f, 2.6f, K_ARMOUR); C(-20.f, 32.f, 1.15f, 2.55f, 2.6f, K_ARMOUR);
  C(-30.f, 10.f, 1.1f, 2.f, 1.6f, K_WRECK); C(-64.f, -54.f, 2.f, 1.1f, 1.6f, K_WRECK); C(-8.f, 52.f, 1.1f, 2.f, 1.6f, K_WRECK);
  C(-64.f, 16.f, 1.6f, 0.8f, 1.2f, K_WOODPILE); C(-33.f, -33.f, 1.6f, 0.8f, 1.2f, K_WOODPILE); C(-48.f, 46.f, 0.8f, 1.6f, 1.2f, K_WOODPILE); C(-10.f, -48.f, 1.6f, 0.8f, 1.2f, K_WOODPILE);
  C(-88.f, -82.f, 2.6f, 2.2f, 2.8f, 17); C(-62.f, 90.f, 2.2f, 1.8f, 2.4f, 17); C(-28.f, -88.f, 2.f, 1.8f, 2.2f, 17); C(-44.f, 62.f, 1.6f, 1.4f, 1.8f, 17);
  C(-20.f, -80.f, 0.3f, 0.3f, 4.f, 14); C(-50.f, -86.f, 0.3f, 0.3f, 4.f, 14); C(-80.f, 72.f, 0.3f, 0.3f, 4.f, 14); C(-36.f, 88.f, 0.3f, 0.3f, 4.f, 14);
}
// Map "Qarat Basin": 200 m of desert for Conquest and the tanks. A walled caravan stop on each side (A, E), an oasis
// palm grove on each flank (B, D), and the old town in the middle (C): a mud-brick maze round a well and a souk.
// Kinds as on Harra Wells: 2 house, 3 mud wall, 5 souk awning, 6 stall, 7 well, 8 pickup, 9 drum, 16 sand rock, 19 palm.
static void buildBasin() {
  perimeter();
  // A (-60, 0): caravan stop, a walled yard with gates east and west, two buildings and a well inside
  R(-71, -49, -11, -10.4f, 2.4f, 3); R(-71, -49, 10.4f, 11, 2.4f, 3);
  R(-71, -70.4f, -11, -3, 2.4f, 3); R(-71, -70.4f, 3, 11, 2.4f, 3);
  R(-49.6f, -49, -11, -3, 2.4f, 3); R(-49.6f, -49, 3, 11, 2.4f, 3);
  R(-68, -62, -9, -4, 5.2f, 2); R(-59, -53, 4, 9, 4.8f, 2);
  C(-62.f, 3.f, 1.1f, 1.1f, 0.9f, 7);
  C(-56.f, -6.f, 1.3f, 0.6f, 0.95f, 6); C(-66.f, 7.f, 0.5f, 0.5f, 1.f, 9); C(-45.f, 0.f, 1.6f, 0.4f, 1.0f, K_BARRICADE);
  // B (-25, -45): oasis, palms round a garden, a pump house and mud walls
  static const float P[10][2] = { { -31, -50 }, { -28, -53 }, { -23, -54 }, { -19, -50 }, { -18, -44 }, { -21, -39 }, { -27, -37 }, { -32, -41 }, { -34, -46 }, { -25, -45.5f } };
  for (int k = 0; k < 10; k++) C(P[k][0], P[k][1], 0.25f, 0.25f, 6.f, 19);
  R(-14, -9, -50, -44, 4.6f, 2);
  R(-40, -36, -36, -35.4f, 1.3f, 3); R(-40, -39.4f, -55, -36, 1.3f, 3); R(-13, -12.4f, -40, -30, 1.3f, 3);
  C(-30.f, -30.f, 2.2f, 1.f, 1.9f, 8); C(-16.f, -56.f, 1.6f, 0.4f, 1.0f, K_BARRICADE);
  // C (0, 0): the old town, a ring of houses round the well square, alleys between, a souk arcade
  addBox(0, 0, 1.2f, 1.2f, 0, 0.9f, 7);
  R(-22, -13, 3, 11, 6.8f, 2); R(-22, -13, -12, -4, 5.6f, 2); R(-9, -2, 13, 21, 6.2f, 2); R(3, 10, 13, 20, 7.4f, 2);
  R(-26, -18, 15, 24, 5.4f, 2); R(-8, -1, 25, 32, 6.0f, 2); R(-32, -26, -3, 6, 4.8f, 2); R(-30, -24, -20, -12, 5.0f, 2);
  R(-12, -10, -4, 4, 3.4f, 5, 3.0f); C(-6.f, 7.f, 1.3f, 0.6f, 0.95f, 6); C(-15.f, -17.f, 2.2f, 1.f, 1.9f, 8); C(-4.f, -9.f, 0.5f, 0.5f, 1.f, 9);
  C(-8.f, 0.f, 1.6f, 0.4f, 1.0f, K_BARRICADE);
  // open ground: sand rocks, ruined walls, burnt-out pickups, lone palms
  static const float RK[9][4] = { { -40, -15, 2.4f, 2.6f }, { -45, 30, 2.f, 2.2f }, { -78, -40, 3.f, 3.f }, { -80, 45, 2.6f, 2.8f }, { -20, 60, 2.2f, 2.4f }, { -55, 70, 3.f, 3.2f }, { -8, -38, 1.8f, 2.f }, { -60, -72, 2.6f, 2.6f }, { -35, 50, 1.6f, 1.8f } };
  for (int k = 0; k < 9; k++) C(RK[k][0], RK[k][1], RK[k][2], RK[k][2] * 0.8f, RK[k][3], 16);
  R(-50, -38, 24, 24.6f, 1.5f, 3); R(-38, -37.4f, 24, 34, 1.5f, 3); R(-74, -64, -30, -29.4f, 1.5f, 3); R(-16, -4, 44, 44.6f, 1.5f, 3);
  C(-30.f, 18.f, 2.2f, 1.f, 1.9f, 8); C(-70.f, 28.f, 2.2f, 1.f, 1.9f, 8);
  C(-86.f, 12.f, 0.25f, 0.25f, 6.f, 19); C(-48.f, 52.f, 0.25f, 0.25f, 6.f, 19); C(-12.f, 70.f, 0.25f, 0.25f, 6.f, 19);
  // set pieces: sandbag positions by the points, two ruined forts, a watchtower, more wrecks and crates
  sandbagU(-44.f, 14.f, 1.f); sandbagU(-6.f, -62.f, 1.f); sandbagU(-36.f, -8.f, 1.f); sandbagU(-46.f, -40.f, 1.f);
  ruin(-38.f, -78.f, 8.f, 8.f); ruin(-60.f, 42.f, 8.f, 7.f);
  R(-72.f, -68.f, 58.f, 62.f, 13.f, 2); // a mud-brick watchtower on the north flank
  C(-42.f, -26.f, 1.15f, 2.55f, 2.6f, K_ARMOUR); C(-62.f, -22.f, 1.15f, 2.55f, 2.6f, K_ARMOUR); C(-30.f, 58.f, 1.15f, 2.55f, 2.6f, K_ARMOUR);
  C(-24.f, -24.f, 2.2f, 1.f, 1.9f, 8); C(-80.f, -60.f, 2.2f, 1.f, 1.9f, 8); C(-26.f, 74.f, 1.f, 2.2f, 1.9f, 8);
  C(-52.f, -22.f, 0.7f, 0.7f, 1.4f, 1); C(-50.6f, -22.f, 0.6f, 0.6f, 1.2f, 1); C(-20.f, 40.f, 0.7f, 0.7f, 1.4f, 1); C(-66.f, -86.f, 0.7f, 0.7f, 1.4f, 1);
  C(-90.f, -85.f, 2.8f, 2.4f, 3.f, 16); C(-30.f, 88.f, 2.4f, 2.f, 2.6f, 16); C(-58.f, -50.f, 1.8f, 1.6f, 2.2f, 16);
}
// Map "Varn Crossing": 200 m of river farmland. A deep river runs north to south through the middle and can only be
// crossed on three bridges: a stone bridge in the centre (C) and two timber bridges on the flanks, each with a point
// on its near bank (B west of the south bridge, D east of the north one). Farms at A and E, reeds along the banks.
static void buildCrossing() {
  perimeter();
  // the river: x -7..7, open at the three bridges (z -44..-36, -4..4 and 36..44)
  R(-7, 7, -100, -44, 4.f, K_WATER); R(-7, 7, -36, -4, 4.f, K_WATER);
  // bridges: parapets along both sides
  R(-9, 9, -4.5f, -4, 1.1f, 3); R(-8, 8, -44.5f, -44, 1.0f, 3); R(-8, 8, -36, -35.5f, 1.0f, 3);
  // reeds along both banks, and wheat in the fields
  conceal(-14.f, -7.f, -34.f, -6.f); conceal(7.f, 14.f, 6.f, 34.f); conceal(-14.f, -7.f, 6.f, 34.f); conceal(7.f, 14.f, -34.f, -6.f);
  conceal(-14.f, -7.f, 46.f, 96.f); conceal(7.f, 14.f, -96.f, -46.f);
  conceal(-60.f, -34.f, 26.f, 50.f); conceal(34.f, 60.f, -50.f, -26.f);
  // A (-60, 0): a farm round a yard: the farmhouse, a long barn, a dairy and a cart shed, stone yard walls
  R(-70, -63, 5, 12, 5.8f, 2); R(-56, -50, 6, 12, 6.0f, 2); R(-82, -72, -6, 4, 7.4f, 2); R(-56, -49, -13, -7, 5.2f, 2);
  R(-69, -68.4f, -14, -4, 1.1f, 3); R(-47, -46.4f, -16, -5, 1.1f, 3); R(-47, -46.4f, 5, 16, 1.1f, 3);
  C(-61.f, -1.f, 0.6f, 0.6f, 1.2f, 1); C(-58.f, 3.f, 0.5f, 0.5f, 1.f, 9); C(-66.f, -10.f, 0.8f, 0.8f, 1.5f, 15); C(-64.f, -10.5f, 0.8f, 0.8f, 1.5f, 15);
  C(-50.f, 0.f, 1.6f, 0.4f, 1.0f, K_BARRICADE); C(-74.f, 10.f, 1.6f, 0.8f, 1.2f, K_WOODPILE);
  // B (-22, -40): the west bridgehead of the south bridge: a boathouse, a lock-keeper's cottage, a dug-in position
  R(-30, -19, -54, -47, 6.2f, 2); R(-29, -22, -33, -27, 5.4f, 2);
  sandbagU(-14.f, -40.f, 1.f); C(-24.f, -43.f, 0.6f, 0.6f, 1.2f, 1); C(-25.4f, -43.f, 0.6f, 0.6f, 1.2f, 1); C(-18.f, -31.f, 0.5f, 0.5f, 1.f, 9);
  R(-36, -35.4f, -50, -34, 1.1f, 3); C(-30.f, -40.f, 1.6f, 0.4f, 1.0f, K_BARRICADE);
  // C: the stone bridge; a toll house and an inn at its west end, sandbags across the approach
  R(-19, -13, -12, -6, 5.0f, 2); R(-21, -13, 7, 14, 6.4f, 2);
  sandbagU(-12.f, 0.f, 1.f); C(-22.f, -2.f, 1.1f, 2.f, 1.6f, K_WRECK); C(-16.f, 3.5f, 0.6f, 0.6f, 1.2f, 1);
  // the banks: field walls, boats pulled up into the reeds, a ruined mill on the north bank
  R(-15, -14.4f, 16, 32, 1.1f, 3); R(-15, -14.4f, -30, -16, 1.1f, 3); R(-15, -14.4f, 52, 70, 1.1f, 3);
  ruin(-22.f, 58.f, 8.f, 7.f); ruin(-40.f, -66.f, 7.f, 6.f);
  C(-10.f, 24.f, 1.f, 2.f, 0.8f, 1); C(-10.f, -20.f, 1.f, 2.f, 0.8f, 1);
  // fields: hedgerows with gaps, rocks, lone trees, hay
  R(-62, -46, 22, 23.2f, 1.8f, 16); R(-42, -28, 22, 23.2f, 1.8f, 16); R(-62, -60.8f, 30, 48, 1.8f, 16);
  R(-80, -64, -24, -22.8f, 1.8f, 16); R(-56, -40, -24, -22.8f, 1.8f, 16); R(-34, -32.8f, -20, -6, 1.8f, 16);
  R(-90, -76, 40, 41, 1.1f, 3); R(-70, -54, -72, -71, 1.1f, 3);
  C(-38.f, -14.f, 2.2f, 1.8f, 2.4f, 17); C(-28.f, 40.f, 1.8f, 1.5f, 2.f, 17); C(-84.f, -60.f, 3.f, 2.4f, 3.2f, 17); C(-66.f, 64.f, 2.4f, 2.f, 2.6f, 17); C(-44.f, 80.f, 2.f, 1.8f, 2.2f, 17);
  static const float T[14][2] = { { -26, 20 }, { -18, 46 }, { -30, 72 }, { -44, -30 }, { -60, -30 }, { -76, 30 }, { -86, 52 }, { -20, -64 }, { -52, 60 }, { -36, 4 }, { -24, -14 }, { -70, -84 }, { -16, 86 }, { -90, -20 } };
  for (int k = 0; k < 14; k++) C(T[k][0], T[k][1], 0.3f, 0.3f, 4.f, 14);
  C(-48.f, 36.f, 0.8f, 0.8f, 1.5f, 15); C(-74.f, -40.f, 0.8f, 0.8f, 1.5f, 15);
  // set pieces
  sandbagU(-40.f, 8.f, 1.f); sandbagU(-50.f, -46.f, 1.f); sandbagU(-30.f, 28.f, 1.f);
  C(-74.f, 84.f, 2.4f, 2.4f, 9.f, K_WINDMILL);
  C(-46.f, -56.f, 1.15f, 2.55f, 2.6f, K_ARMOUR); C(-32.f, 52.f, 2.55f, 1.15f, 2.6f, K_ARMOUR);
  C(-60.f, -50.f, 2.f, 1.1f, 1.6f, K_WRECK); C(-36.f, 62.f, 1.1f, 2.f, 1.6f, K_WRECK);
  C(-26.f, -60.f, 1.6f, 0.8f, 1.2f, K_WOODPILE); C(-58.f, 30.f, 0.8f, 1.6f, 1.2f, K_WOODPILE);
}
static void buildMap() {
  nb = 0; nld = 0; nConc = 0;
  // the arena size, its grid and the spawn lines depend on the map
  static const float SZ_SMALL[6] = { -24.f, -14.f, -4.f, 4.f, 14.f, 24.f }, SZ_BIG[6] = { -30.f, -18.f, -6.f, 6.f, 18.f, 30.f };
  const bool big = mapId >= 4;
  HALF = big ? 100.f : 30.f; GW = big ? 200 : 60; SPAWN_X = big ? 92.f : 27.f;
  for (int k = 0; k < 6; k++) SPAWN_Z[k] = big ? SZ_BIG[k] : SZ_SMALL[k];
  if (mapId == 1) buildYard(); else if (mapId == 2) buildRidge(); else if (mapId == 3) buildWells(); else if (mapId == 4) buildValley(); else if (mapId == 5) buildBasin(); else if (mapId == 6) buildCrossing(); else buildTown();
  for (int i = 0; i < nb; i++) {
    float* o = boxOut + i * 7;
    o[0] = boxes[i].x0; o[1] = boxes[i].y0; o[2] = boxes[i].z0;
    o[3] = boxes[i].x1; o[4] = boxes[i].y1; o[5] = boxes[i].z1; o[6] = (float)boxes[i].kind;
  }

  for (int i = 0; i < nb; i++) bhp[i] = boxMaxHp(boxes[i].kind);
  for (int k = 0; k < nld; k++) { float* o = ldOut + k * LDW; o[0] = LD[k].x; o[1] = LD[k].z; o[2] = LD[k].nx; o[3] = LD[k].nz; o[4] = LD[k].top; o[5] = (float)LD[k].kind; }
  buildNav();
}

static inline int cellOf(float x, float z) {
  int i = (int)(x + HALF), j = (int)(z + HALF);
  if (i < 0) i = 0; if (i >= GW) i = GW - 1; if (j < 0) j = 0; if (j >= GW) j = GW - 1;
  return j * GW + i;
}
static inline float cellX(int c) { return -HALF + (c % GW) + 0.5f; }
static inline float cellZ(int c) { return -HALF + (c / GW) + 0.5f; }

// ---------- raycasts ----------
static float rayBox(float ox, float oy, float oz, float dx, float dy, float dz,
                    float x0, float y0, float z0, float x1, float y1, float z1, float maxT) {
  float tmin = 0.f, tmax = maxT;
  float o[3] = { ox, oy, oz }, d[3] = { dx, dy, dz }, lo[3] = { x0, y0, z0 }, hi[3] = { x1, y1, z1 };
  for (int a = 0; a < 3; a++) {
    if (absf(d[a]) < 1e-7f) {
      if (o[a] < lo[a] || o[a] > hi[a]) return -1.f;
    } else {
      float inv = 1.f / d[a];
      float t0 = (lo[a] - o[a]) * inv, t1 = (hi[a] - o[a]) * inv;
      if (t0 > t1) { float t = t0; t0 = t1; t1 = t; }
      tmin = maxf(tmin, t0); tmax = minf(tmax, t1);
      if (tmin > tmax) return -1.f;
    }
  }
  return tmin;
}

static inline bool penetrable(int kind) { return kind == 1 || kind == 6 || kind == 9 || kind == K_BARRICADE; }
// entry and exit of a ray through a box
static bool raySpan(float ox, float oy, float oz, float dx, float dy, float dz, const Box& b, float maxT, float* t0o, float* t1o) {
  if (b.kind == K_WATER) return false;
  float tmin = 0.f, tmax = maxT;
  float o[3] = { ox, oy, oz }, d[3] = { dx, dy, dz }, lo[3] = { b.x0, b.y0, b.z0 }, hi[3] = { b.x1, b.y1, b.z1 };
  for (int a = 0; a < 3; a++) {
    if (absf(d[a]) < 1e-7f) { if (o[a] < lo[a] || o[a] > hi[a]) return false; }
    else { float inv = 1.f / d[a], t0 = (lo[a] - o[a]) * inv, t1 = (hi[a] - o[a]) * inv; if (t0 > t1) { float t = t0; t0 = t1; t1 = t; } tmin = maxf(tmin, t0); tmax = minf(tmax, t1); if (tmin > tmax) return false; }
  }
  *t0o = tmin; *t1o = tmax; return true;
}
// like rayWorld, but thin penetrable boxes are passed through; their entries are listed nearest first
static int penHit[4]; static float penT[4]; static int nPen = 0;
static float rayWorldPen(float ox, float oy, float oz, float dx, float dy, float dz, float maxT) {
  float best = maxT; nPen = 0;
  if (dy < -1e-6f) { float t = -oy / dy; if (t >= 0 && t < best) best = t; }
  for (int i = 0; i < nb; i++) {
    const Box& b = boxes[i]; float t0, t1;
    if (!raySpan(ox, oy, oz, dx, dy, dz, b, best, &t0, &t1)) continue;
    if (penetrable(b.kind) && t1 - t0 < 1.3f) { if (nPen < 4) { penHit[nPen] = i; penT[nPen] = t0; nPen++; } continue; }
    if (t0 < best) best = t0;
  }
  // keep only the ones in front of the solid hit, nearest first
  int k = 0; for (int j = 0; j < nPen; j++) if (penT[j] < best) { penHit[k] = penHit[j]; penT[k] = penT[j]; k++; }
  nPen = k;
  for (int a = 0; a < nPen; a++) for (int c = a + 1; c < nPen; c++) if (penT[c] < penT[a]) { float t = penT[a]; penT[a] = penT[c]; penT[c] = t; int h = penHit[a]; penHit[a] = penHit[c]; penHit[c] = h; }
  return best;
}
static void damageBox(int i, float dmg, float x, float y, float z);
static void structDamage(float x, float z, float radius, float dmg);
static inline bool softCover(int kind);
// distance to the first wall, box or floor along the ray (maxT when nothing is hit)
static float rayWorld(float ox, float oy, float oz, float dx, float dy, float dz, float maxT) {
  float best = maxT;
  if (dy < -1e-6f) { float t = -oy / dy; if (t >= 0 && t < best) best = t; }
  for (int i = 0; i < nb; i++) {
    const Box& b = boxes[i]; if (b.kind == K_WATER) continue;
    float t = rayBox(ox, oy, oz, dx, dy, dz, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, best);
    if (t >= 0 && t < best) best = t;
  }
  return best;
}

// ---------- entities ----------
struct Ent {
  float x, y, z, vx, vy, vz; int ground;
  int team, bot, alive; float health, respawnT, regenT, hitT;
  float wx, wz; int jump, sprint, fire, reload, ads; float dx, dy, dz;
  int mag, shotsLeft; float reloadT, fireCD, heat, flash;
  int kills, deaths, streak;
  int vehP1, vehUse; // in a vehicle: index + 1 (0 on foot); last frame's use key, for edge-triggered boarding
  float crankT; // Cranked: seconds left before you blow, refilled by every kill
  int benched; // Holdout: a hostile slot not in the current wave (hidden, never respawns on its own)
  int vehSeat; float rideT; // 0 drives, 1+ passenger; bots riding: seconds the ride has been standing still
  int progN; float progT, progX, progZ, sideT, sideX, sideZ; // bots: progress watchdog and sidestep
  float walk;
  // bot brain
  int mode, target; float thinkT, reactT, seeT, replanT, strafeT, strafeDir, burstT, aimErr, jx, jy, stuckT;
  int burstN, hasLast, aimHead; float lastX, lastZ;
  int nades, throwReq; float nadeCD;
  int wpn[2], slot, magOther, wantSlot, lastFire, queued; float switchT;
  int ksHave[3], ksReq, heliAim, caps;
  int pkg, basePerks; // streak package: 0 Assault, 1 Support, 2 Specialist; perks before any Specialist bonus
  int path[MAXP]; int pathLen, pathI;
  // stance and movement: 0 stand, 1 crouch, 2 prone; slide / dive / mantle timers
  int perch, perchL; float perchT, perchX, perchZ; // bots: rooftop perch phase (0 none, 1 to the ladder, 2 climbing, 3 to the spot, 4 holding, 5 to the edge, 6 climbing down)
  int hang; float hangNX, hangNZ, hangTop, hangT; // hanging from a ledge: box index + 1, wall normal, ledge height
  int climb, stance, crouchReq, proneReq, lastCrouch, lastProne, botCrouch, cropLow; float sqx, sqz; float ordX, ordZ, ordT; int ordK; float hgt, slideT, slideCD, diveT, recoverT, mantleT, mantleY0, mantleY1, mantlePeak, mantleX0, mantleZ0, mantleX1, mantleZ1;
  // class: perks, attachments, derived weapon numbers per slot
  int perks, att[2], lethal, stims; float mcapF; int mcap[2]; float mrel[2], mhip[2], mads[2], mrec[2], mrange[2]; int supp[2];
  // score, scorestreak points, mode state
  float recP, recY; int stimReq, rewind;
  int lethalType, tactType, tacts, tactMax, fuType, tactReq, fuReq, muniUsed; float fuCD, flashT, stunT, silentT, revT;
  int score, ss, lives, gunTier, gunKills, carry, use, meleeReq; float useT, meleeCD, stfT, adsK, spawnT, dmgFrom[MAXE];
};
static Ent E[MAXE];
static int ne = 0;
static int teamScore[2];
static int scoreLimit = 30;
static int matchOver = 0;
enum { GM_TDM = 0, GM_DOM = 1, GM_FFA = 2, GM_KC = 3, GM_HP = 4, GM_SND = 5, GM_CTF = 6, GM_GUN = 7, GM_OITC = 8, GM_SHARP = 9, GM_CONQ = 10, GM_BT = 11, GM_INF = 12, GM_STAND = 13, GM_SIEGE = 14, GM_HOLD = 15, NGM = 16 };
static int gameMode = 0;
static int rules = 0; // match modifiers: 1 Hardcore, 2 Cranked, 4 Headshots only
static inline float hpCap() { return (rules & 1) ? 30.f : 100.f; }
static int roundFreeze = 0; // Search & Destroy between rounds
static inline bool ffaMode() { return gameMode == GM_FFA || gameMode == GM_GUN || gameMode == GM_OITC || gameMode == GM_SHARP; }
static int spectator = 0; // menu backdrop: the human slot sits out and bots fight on their own
static float diffReact = 1.f, diffAim = 1.f;

// two soldiers are enemies when they are on different teams, or always in the free-for-all modes
static inline bool foe(int a, int b) { return a != b && (ffaMode() || E[a].team != E[b].team); }
// perks (bit numbers) and attachments
enum { PK_LIGHT = 0, PK_FLAK = 1, PK_GHOST = 2, PK_FAST = 3, PK_HARD = 4, PK_STEADY = 5, PK_SCAV = 6, PK_QUICK = 7, PK_COLD = 8, PK_DANGER = 12 };
enum { AT_DOT = 0, AT_EXT = 1, AT_SUPP = 2, AT_GRIP = 3, AT_LASER = 4, AT_FASTMAG = 5, AT_BARREL = 6 };
static inline bool hasPerk(const Ent& e, int k) { return (e.perks >> k) & 1; }
static const float STAND_H = 1.8f, CROUCH_H = 1.2f, PRONE_H = 0.55f;
static inline float eyeY(const Ent& e) { return e.y + e.hgt - 0.18f; }
// player class, set from the menu before sim_init
static int pcPrimary = 0, pcSecondary = 4, pcAtt0 = 0, pcAtt1 = 0, pcPerks = 0, pcLethal = 2, pcStims = 0;
static int pcLethalType = 0, pcTactType = 0, pcFu = -1; // tactical 0 = stim, 1 flash, 2 stun, 3 smoke, 4 decoy; field upgrade -1 none, 0 trophy, 1 munitions, 2 dead silence, 3 radar
static const float FU_CD = 40.f;
enum { EV_TACT = 24, EV_TANK = 25 };
// scorestreak costs in points; kills by streaks never count toward the next one
static const int SS_COST[3] = { 500, 900, 1300 };
// what each package puts in its three slots, and what they cost. Support keeps its score through death; Specialist
// earns perks at 2, 4 and 6 kills in a life instead of streaks.
static const int PKG_TYPE[2][3] = { { 0, 1, 2 }, { 3, 0, 4 } };
static const int PKG_COST[2][3] = { { 500, 900, 1300 }, { 600, 750, 1150 } };
static const int SPEC_KILLS[3] = { 2, 4, 6 };
static inline int ssCost(const Ent& e, int k) { const int c = e.pkg == 1 ? PKG_COST[1][k] : e.pkg == 2 ? SPEC_KILLS[k] : SS_COST[k]; return hasPerk(e, PK_HARD) && e.pkg != 2 ? c * 4 / 5 : c; }
static inline int slotType(const Ent& e, int k) { return PKG_TYPE[e.pkg == 1 ? 1 : 0][k]; }
enum { EV_SCORE = 13, EV_SHARP = 14, EV_TAG = 15, EV_ROUND = 16, EV_BOMB = 17, EV_CTF = 18, EV_HP = 19, EV_GUN = 20, EV_ELIM = 21, EV_MELEE = 22, EV_BREAK = 23 };
static const int EV_MODE = 26; // Standoff / Siege / Holdout announcements: kind, a, b, c
static const int W_MELEE = 15; // weapon id carried in kill events for a knife kill (past the real weapons)
enum { SR_KILL = 1, SR_ASSIST = 2, SR_CONFIRM = 3, SR_DENY = 4, SR_HOLD = 5, SR_PLANT = 6, SR_DEFUSE = 7, SR_FLAGCAP = 8, SR_FLAGRET = 9, SR_CAPTURE = 10, SR_ROUND = 11, SR_HEAD = 12 };
static float modeOut[32];

static const int ES = 24; // floats per entity in the output buffer
static float entOut[MAXE * ES];
static float ev[MAXEV * 8];
static int nev = 0;
static float stateOut[40];

// ---------- grenades ----------
// thrown and placed equipment. Lethals: frag, semtex, claymore, molotov, throwing knife. Tacticals: flash, stun, smoke, decoy.
// Field upgrades that leave a device: trophy system, munitions box, portable radar.
enum { EQ_FRAG = 0, EQ_SEMTEX = 1, EQ_CLAYMORE = 2, EQ_MOLOTOV = 3, EQ_KNIFE = 4, EQ_FLASH = 5, EQ_STUN = 6, EQ_SMOKE = 7, EQ_DECOY = 8, EQ_TROPHY = 9, EQ_MUNI = 10, EQ_RADAR = 11, EQ_ROCKET = 12 };
struct Nade { float x, y, z, vx, vy, vz, fuse, age, ax, az; int owner, on, type, stuck, attach, charges; };
static const int MAXN = 24;
static const float NADE_R = 0.08f, BLAST_R = 6.5f;
static Nade NA[MAXN];
static float nadeOut[MAXN * 6];
// lingering areas: fire, smoke, decoy noise
enum { Z_FIRE = 0, Z_SMOKE = 1, Z_DECOY = 2 };
struct Zone { float x, y, z, r, t; int type, owner, on; };
static const int MAXZ = 12;
static Zone ZN[MAXZ];
static float zoneOut[MAXZ * 6];
static void addZone(float x, float y, float z, float r, float t, int type, int owner) {
  int k = 0; while (k < MAXZ && ZN[k].on) k++;
  if (k == MAXZ) k = 0;
  ZN[k] = { x, y, z, r, t, type, owner, 1 };
}
// does the segment pass through smoke?
static bool smokeBlocks(float ax, float ay, float az, float bx, float by, float bz) {
  for (int k = 0; k < MAXZ; k++) {
    const Zone& z = ZN[k]; if (!z.on || z.type != Z_SMOKE) continue;
    float r = z.r * minf(1.f, (11.f - z.t) * 1.5f + 0.2f) * minf(1.f, z.t / 1.5f + 0.3f); // grows in, thins out
    float dx = bx - ax, dy = by - ay, dz = bz - az, L2 = dx * dx + dy * dy + dz * dz + 1e-6f;
    float t = clampf(((z.x - ax) * dx + (z.y + 1.2f - ay) * dy + (z.z - az) * dz) / L2, 0.f, 1.f);
    float px = ax + dx * t - z.x, py = ay + dy * t - (z.y + 1.2f), pz = az + dz * t - z.z;
    if (px * px + py * py * 2.f + pz * pz < r * r) return true;
  }
  return false;
}
static float matchTime = 0, timeLimit = 600;

// ---------- killstreaks ----------
enum { KS_UAV = 0, KS_AIR = 1, KS_HELI = 2, KS_CUAV = 3, KS_SUPPLY = 4 };
static float cuavT[2]; // a team's counter-UAV: the other side's radar is jammed
static const int SRC_STREAK = 3;               // 'head' slot: 3 | (kind << 2) for streak kills
enum { EV_KS_EARN = 8, EV_STREAK = 9, EV_HELI_SHOT = 10, EV_HELI_DOWN = 11, EV_FLAG = 12 };
static float uavT[2];
struct Strike { float x, z, dx, dz, t; int owner, team, on, dropped; };
struct Heli { float x, y, z, yaw, vx, vz, life, hp, fireCD, burst, ang, thinkT, dieT; int owner, team, on, target, dying, killer; };
static Strike ST[4];
static Heli HL[2];
static float ksOut[24];
static unsigned tickCount = 0;
// lag compensation: where everyone stood on each of the last 64 ticks
static const int HN = 64;
struct Hist { float x, y, z, hgt, dx, dz; int stance, alive; };
static Hist HIS[HN][MAXE];

static void emit(float t, float a, float b, float c, float d, float e, float f, float g) {
  if (nev >= MAXEV) return;
  float* p = ev + nev * 8;
  p[0] = t; p[1] = a; p[2] = b; p[3] = c; p[4] = d; p[5] = e; p[6] = f; p[7] = g;
  nev++;
}

static float rayEnt(int j, float ox, float oy, float oz, float dx, float dy, float dz, float maxT, int* head) {
  const Ent& e = E[j];
  const float H = e.hgt, hb = e.stance == 2 ? 0.25f : 0.38f, r = e.stance == 2 ? 0.55f : 0.3f;
  float hx = e.stance == 2 ? e.dx * 0.6f : 0.f, hz = e.stance == 2 ? e.dz * 0.6f : 0.f; // a prone soldier's head is out in front
  float th = rayBox(ox, oy, oz, dx, dy, dz, e.x + hx - 0.17f, e.y + H - hb, e.z + hz - 0.17f, e.x + hx + 0.17f, e.y + H, e.z + hz + 0.17f, maxT);
  float tb = rayBox(ox, oy, oz, dx, dy, dz, e.x - r, e.y, e.z - r, e.x + r, e.y + H - hb, e.z + r, maxT);
  if (th >= 0 && (tb < 0 || th <= tb)) { *head = 1; return th; }
  *head = 0;
  return tb;
}

// standing crops: a soldier crouched or prone in a field can't be picked out from range until they fire
static bool inCrop(float x, float z) { for (int k = 0; k < nConc; k++) if (x > CONC[k][0] && x < CONC[k][1] && z > CONC[k][2] && z < CONC[k][3]) return true; return false; }
static bool hiddenInCrop(const Ent& b, float d) {
  if (!nConc || b.revT > 0.f || b.stance == 0 || b.vehP1 || !inCrop(b.x, b.z)) return false;
  return d > (b.stance == 2 ? 4.f : 14.f);
}
static bool canSee(const Ent& a, const Ent& b) {
  float ex = a.x, ey = eyeY(a), ez = a.z;
  float dx = b.x - ex, dy = b.y + b.hgt * 0.7f - ey, dz = b.z - ez;
  float d = sqrtf_(dx * dx + dy * dy + dz * dz);
  if (d < 0.01f) return true;
  if (a.bot && hiddenInCrop(b, d)) return false;
  if (smokeBlocks(ex, ey, ez, b.x, b.y + b.hgt * 0.7f, b.z)) return false;
  dx /= d; dy /= d; dz /= d;
  return rayWorld(ex, ey, ez, dx, dy, dz, d) >= d - 0.05f;
}

static float surfaceAt(float x, float z);
static int sharpW = 0;
static const int GUN_TIERS = 7;
static const int GUN_LADDER[GUN_TIERS] = { W_SMG, W_CARBINE, W_LMG, W_SHOTGUN, W_DMR, W_SNIPER, W_PISTOL };
static const int SHARP_POOL[6] = { W_CARBINE, W_SMG, W_SHOTGUN, W_SNIPER, W_LMG, W_DMR };
static const int GUN_PER_TIER = 3;
static int standW = W_CARBINE, standAtt = 0; // Standoff: the loadout everyone gets this round
// weapon numbers for each slot after attachments and perks
static void derive(Ent& e) {
  for (int s = 0; s < 2; s++) {
    const Wpn& w = W[e.wpn[s]]; int a = e.att[s];
    e.mcap[s] = w.mag + (((a >> AT_EXT) & 1) ? (w.mag > 6 ? w.mag / 2 : 2) : 0);
    e.mrel[s] = w.reload * (((a >> AT_FASTMAG) & 1) ? 0.65f : 1.f) * (hasPerk(e, PK_FAST) ? 0.7f : 1.f);
    e.mhip[s] = w.hip * (((a >> AT_LASER) & 1) ? 0.65f : 1.f) * (hasPerk(e, PK_STEADY) ? 0.65f : 1.f);
    e.mads[s] = w.ads * (((a >> AT_DOT) & 1) ? 0.7f : 1.f);
    e.mrec[s] = w.recoil * (((a >> AT_GRIP) & 1) ? 0.65f : 1.f);
    e.mrange[s] = (((a >> AT_BARREL) & 1) ? 1.3f : 1.f) * (((a >> AT_SUPP) & 1) ? 0.85f : 1.f);
    e.supp[s] = (a >> AT_SUPP) & 1;
  }
  if (gameMode == GM_OITC) e.mcap[0] = e.mcap[1] = 1;
}
// party modes hand out their own weapons
static void modeWeapons(Ent& e) {
  if (gameMode == GM_GUN) { int w = GUN_LADDER[e.gunTier < GUN_TIERS ? e.gunTier : GUN_TIERS - 1]; e.wpn[0] = e.wpn[1] = w; e.att[0] = e.att[1] = 0; }
  else if (gameMode == GM_OITC) { e.wpn[0] = e.wpn[1] = W_PISTOL; e.att[0] = e.att[1] = 0; }
  else if (gameMode == GM_SHARP) { e.wpn[0] = sharpW; e.wpn[1] = W_PISTOL; e.att[0] = e.att[1] = 0; }
  else if (gameMode == GM_STAND) { e.wpn[0] = standW; e.wpn[1] = W_PISTOL; e.att[0] = standAtt; e.att[1] = 0; }
  else if (gameMode == GM_INF && e.team == 1) { e.wpn[0] = W_SHOTGUN; e.wpn[1] = W_PISTOL; e.att[0] = 1 << AT_LASER; e.att[1] = 0; } // the turned carry close-range guns
}
static void spawnPoint(int i, float* ox, float* oz) {
  Ent& e = E[i];
  if (ffaMode()) { // anywhere open, as far from everyone as possible
    float best = -1.f; *ox = 0; *oz = 0;
    for (int t = 0; t < 30; t++) {
      float x = frange(-HALF + 2.f, HALF - 2.f), z = frange(-HALF + 2.f, HALF - 2.f);
      int c = cellOf(x, z); if (blocked[c]) continue;
      x = cellX(c); z = cellZ(c); if (surfaceAt(x, z) > 0.3f) continue;
      float md = 1e9f;
      for (int j = 0; j < ne; j++) { if (j == i || !E[j].alive) continue; float d = (E[j].x - x) * (E[j].x - x) + (E[j].z - z) * (E[j].z - z); if (d < md) md = d; }
      float sc = minf(md, 900.f) + frange(0.f, 60.f);
      if (sc > best) { best = sc; *ox = x; *oz = z; }
    }
    if (best >= 0) return;
  }
  // Conquest: usually spawn on a point we hold, as long as no enemy is close to it
  if ((gameMode == GM_CONQ || gameMode == GM_BT) && frand() < 0.65f) {
    int opts[MAXF], no = 0;
    for (int k = 0; k < nFL; k++) {
      if (FL[k].owner != e.team) continue;
      bool hot = false;
      for (int j = 0; j < ne && !hot; j++) { if (!E[j].alive || !foe(i, j)) continue; float dx = E[j].x - FL[k].x, dz = E[j].z - FL[k].z; hot = dx * dx + dz * dz < 18.f * 18.f; }
      if (!hot) opts[no++] = k;
    }
    if (no) {
      int k = opts[rnd() % (unsigned)no];
      for (int t = 0; t < 20; t++) { int c = cellOf(FL[k].x + frange(-6.f, 6.f), FL[k].z + frange(-6.f, 6.f)); if (!blocked[c]) { *ox = cellX(c); *oz = cellZ(c); return; } }
    }
  }
  // pick the spawn on our side that is furthest from the nearest living enemy
  float sx = e.team == 0 ? -SPAWN_X : SPAWN_X;
  float bestScore = -1.f, bz = 0;
  for (int s = 0; s < 6; s++) {
    float sz = SPAWN_Z[s], md = 1e9f;
    for (int j = 0; j < ne; j++) {
      if (!E[j].alive || !foe(i, j)) continue;
      float d = (E[j].x - sx) * (E[j].x - sx) + (E[j].z - sz) * (E[j].z - sz);
      if (d < md) md = d;
    }
    float score = md + frange(0.f, 40.f);
    if (score > bestScore) { bestScore = score; bz = sz; }
  }
  *ox = sx + frange(-0.8f, 0.8f); *oz = bz + frange(-0.8f, 0.8f);
}
static bool squadSpawn(int i, float* sx, float* sz);
static void respawn(int i) {
  Ent& e = E[i];
  float sx, sz; spawnPoint(i, &sx, &sz);
  squadSpawn(i, &sx, &sz); // large maps: bots deploy on their squad leader when it is safe
  e.x = sx; e.z = sz; e.y = 0;
  e.vx = e.vy = e.vz = 0; e.ground = 1;
  e.alive = 1; e.health = hpCap(); e.crankT = 0; e.respawnT = 0; e.regenT = 0; e.hitT = 0;
  if (e.pkg == 2) e.perks = e.basePerks; // Specialist bonuses last one life
  modeWeapons(e); derive(e);
  e.slot = 0; e.mag = e.mcap[0]; e.magOther = gameMode == GM_OITC ? 0 : e.mcap[1]; e.switchT = 0; e.wantSlot = -1; e.queued = 0; e.shotsLeft = 0;
  e.reloadT = 0; e.fireCD = 0; e.heat = 0; e.flash = 0; e.streak = 0; if (e.pkg != 1) e.ss = 0;
  float fx = e.team == 0 ? 1.f : -1.f;
  if (ffaMode()) { float a = frand() * 6.2832f; e.dx = cosf_(a); e.dz = sinf_(a); } else { e.dx = fx; e.dz = 0; }
  e.dy = 0;
  e.mode = M_PATROL; e.target = -1; e.thinkT = frange(0, 0.2f); e.reactT = 0; e.seeT = 99; e.replanT = 0;
  e.strafeT = 0; e.strafeDir = 1; e.burstT = 0; e.burstN = 0; e.aimErr = 1; e.hasLast = 0; e.pathLen = 0; e.pathI = 0;
  e.stuckT = 0; e.fire = 0; e.jump = 0; e.reload = 0;
  if (e.pkg != 1) e.ksHave[0] = e.ksHave[1] = e.ksHave[2] = 0; e.ksReq = 0;
  bool party = gameMode == GM_GUN || gameMode == GM_OITC || gameMode == GM_SHARP;
  e.nades = party ? 0 : gameMode == GM_STAND ? 1 : e.lethal; e.nadeCD = e.bot ? 1.5f : 0.3f; e.throwReq = 0;
  e.stims = e.bot ? 0 : (pcTactType == 0 ? pcStims : 0);
  e.tacts = party ? 0 : e.tactMax; e.flashT = e.stunT = e.silentT = 0; e.muniUsed = 0; e.tactReq = e.fuReq = 0;
  e.stance = 0; e.hgt = STAND_H; e.slideT = e.slideCD = e.diveT = e.recoverT = e.mantleT = 0; e.botCrouch = 0; e.cropLow = 0;
  e.carry = 0; e.use = 0; e.useT = 0; e.climb = 0; e.hang = 0; e.stfT = 0; e.adsK = 0; e.spawnT = 1.2f; e.perch = 0;
  for (int j = 0; j < MAXE; j++) e.dmgFrom[j] = 0;
  emit(EV_SPAWN, (float)i, e.x, e.y, e.z, 0, 0, 0);
}

static void addScore(int i, int pts, int reason, int fromStreak) {
  Ent& e = E[i]; e.score += pts;
  bool party = gameMode == GM_GUN || gameMode == GM_OITC || gameMode == GM_SHARP || gameMode == GM_STAND;
  if (!fromStreak && e.alive && !party && e.pkg != 2) {
    int before = e.ss; e.ss += pts;
    for (int k = 0; k < 3; k++) { int c = ssCost(e, k); if (before < c && e.ss >= c && !e.ksHave[k]) { e.ksHave[k] = 1; emit(EV_KS_EARN, (float)i, (float)k, 0, 0, 0, 0, 0); } }
    if (e.pkg == 1 && e.ss >= ssCost(e, 2)) e.ss -= ssCost(e, 2); // Support rolls over after its top streak and starts the cycle again
  }
  emit(EV_SCORE, (float)i, (float)pts, (float)reason, 0, 0, 0, 0);
}

// ---------- Kill Confirmed tags ----------
struct Tag { float x, y, z, t; int team, on; };
static const int MAXT = 32;
static Tag TG[MAXT];
static float tagOut[MAXT * 4];
static void dropTag(const Ent& v) {
  int k = 0; float oldest = 1e9f; int ok = 0;
  for (int j = 0; j < MAXT; j++) { if (!TG[j].on) { k = j; ok = 1; break; } if (TG[j].t < oldest) { oldest = TG[j].t; k = j; } }
  (void)ok;
  TG[k] = { v.x, v.y, v.z, 30.f, v.team, 1 };
}
// ---------- forward declarations for the objective modes ----------
static void ctfDrop(int i);
static void bombDrop(int i);
static int oitcLeft();
static void siegeDeath(int v);

static void gunAdvance(int i) {
  Ent& a = E[i];
  a.gunKills++;
  if (a.gunKills % GUN_PER_TIER) return;
  a.gunTier++;
  emit(EV_GUN, (float)i, (float)a.gunTier, 0, 0, 0, 0, 0);
  if (a.gunTier >= GUN_TIERS) { matchOver = 1; return; }
  modeWeapons(a); derive(a);
  a.slot = 0; a.mag = a.mcap[0]; a.magOther = a.mcap[1]; a.reloadT = 0; a.switchT = 0.45f; a.queued = 0;
}

static int holdBossIdx(); static int holdWaveNo();
static void applyDamage(int v, float dmg, int att, int head) {
  Ent& e = E[v];
  if (!e.alive || matchOver || roundFreeze) return;
  if ((rules & 4) && (head & 3) == SRC_BODY && (head >> 2) != W_MELEE && att != v) return; // Headshots only: body shots do nothing (knives still count)
  if (e.spawnT > 0 && (head & 3) != SRC_STREAK) dmg *= 0.5f; // spawn protection
  if (gameMode == GM_HOLD && e.team == 1 && v != holdBossIdx()) dmg *= maxf(1.f, 1.7f - 0.1f * holdWaveNo()); // early waves are softer
  e.health -= dmg; e.regenT = hasPerk(e, PK_QUICK) ? 2.f : 4.5f; e.hitT = 0.3f;
  if (att != v && att >= 0 && att < MAXE) e.dmgFrom[att] += dmg;
  emit(EV_DAMAGE, (float)v, (float)att, E[att].x, E[att].z, dmg, (float)head, 0);
  if (e.bot && e.mode != M_ENGAGE && foe(v, att)) {
    // turn toward whoever shot us and go looking
    float dx = E[att].x - e.x, dz = E[att].z - e.z, d = sqrtf_(dx * dx + dz * dz) + 1e-5f;
    e.dx = dx / d; e.dz = dz / d; e.dy = 0;
    e.hasLast = 1; e.lastX = E[att].x; e.lastZ = E[att].z; e.mode = M_HUNT; e.seeT = 0; e.replanT = 0; e.thinkT = 0;
  }
  if (e.health <= 0) {
    e.health = 0; e.alive = 0; e.respawnT = e.bot ? 3.5f : 3.0f; e.deaths++;
    e.stance = 0; e.slideT = e.diveT = e.mantleT = 0; e.hang = 0; e.climb = 0; e.perch = 0;
    if (e.carry == 1) ctfDrop(v);
    if (e.carry == 2) bombDrop(v);
    bool streakKill = (head & 3) == SRC_STREAK;
    if (att != v) {
      Ent& a = E[att];
      a.kills++;
      if (!streakKill && a.alive) a.streak++;
      if ((rules & 2) && a.alive) a.crankT = 30.f;
      if (a.pkg == 2 && a.alive && !streakKill) for (int k = 0; k < 3; k++) if (a.streak == SPEC_KILLS[k]) { // Specialist: a perk for every second kill
        static const int SPEC[6] = { PK_FAST, PK_STEADY, PK_QUICK, PK_SCAV, PK_LIGHT, PK_COLD };
        for (int q = 0; q < 6; q++) if (!hasPerk(a, SPEC[q])) { a.perks |= 1 << SPEC[q]; derive(a); emit(EV_KS_EARN, (float)att, (float)k, (float)SPEC[q], 0, 0, 0, 0); break; }
      }
      addScore(att, 100, SR_KILL, streakKill);
      if ((head & 3) == SRC_HEAD) addScore(att, 50, SR_HEAD, streakKill);
      for (int j = 0; j < ne; j++) if (j != att && j != v && e.dmgFrom[j] > 0 && foe(j, v)) addScore(j, 50, SR_ASSIST, 0);
      if (hasPerk(a, PK_SCAV) && a.alive && a.nades < a.lethal) a.nades = a.lethal;
      if (gameMode == GM_TDM) teamScore[a.team]++;
      if (gameMode == GM_GUN && !streakKill) gunAdvance(att);
      if (gameMode == GM_OITC && a.alive) { if (a.slot == 0) a.mag++; else a.magOther++; }
    }
    if (gameMode == GM_KC) dropTag(e);
    if ((gameMode == GM_CONQ || (gameMode == GM_BT && e.team == 0)) && !matchOver) { teamScore[e.team]--; if (teamScore[e.team] <= 0) { teamScore[e.team] = 0; matchOver = 1; } }
    if (gameMode == GM_SND || gameMode == GM_STAND) e.respawnT = 1e9f;
    if (gameMode == GM_SIEGE) siegeDeath(v);
    if (gameMode == GM_HOLD) e.respawnT = e.team == 0 ? 8.f : 1e9f; // the squad is reinforced while anyone holds on; hostiles only come with a wave
    if (gameMode == GM_OITC) { e.lives--; if (e.lives <= 0) { e.respawnT = 1e9f; emit(EV_ELIM, (float)v, 0, 0, 0, 0, 0, 0); } }
    if (gameMode == GM_INF && e.team == 0) { e.team = 1; e.respawnT = 2.f; emit(EV_ELIM, (float)v, 1, 0, 0, 0, 0, 0); } // Contagion: the fallen get up on the other side
    emit(EV_KILL, (float)v, (float)att, (float)head, e.x, e.y, e.z, (float)E[att].streak);
    if ((gameMode == GM_TDM || gameMode == GM_KC) && teamScore[E[att].team] >= scoreLimit) matchOver = 1;
    if ((gameMode == GM_FFA || gameMode == GM_SHARP) && E[att].kills >= scoreLimit) matchOver = 1;
    if (gameMode == GM_OITC && oitcLeft() <= 1) matchOver = 1;
  }
}

static float rayHeli(int s, float ox, float oy, float oz, float dx, float dy, float dz, float maxT);
static const int NV = 8;  // slots; NVA are in play: two tanks on the close-quarters maps; four tanks and four jeeps on the large maps
// per type: hit cylinder radius and height
static const float VT_R[2] = { 2.4f, 1.7f }, VT_H[2] = { 2.6f, 1.9f };
static int NVA = 2;
struct Veh { float x, z, yaw, tYaw, gPitch, spd, reloadT, hp, deadT, sx, sz, syaw; int team, driver, type, pas[3]; }; // type 0 tank, 1 jeep; pas: passenger seats
static Veh VH[NV];
static inline bool tanker(int i) { return E[i].bot && (i % 4) == 1; } // a quarter of the bots will crew a tank
static void fireShotNow(int i);
static float rayTank(int v, float ox, float oy, float oz, float dx, float dy, float dz, float tmax);
static void tankDamage(int v, float dmg, int att, bool raw = false);
static void fireShot(int i) {
  Ent& s = E[i];
  int back = s.bot ? 0 : (s.rewind < 0 ? 0 : (s.rewind >= HN ? HN - 1 : s.rewind));
  if (back == 0 || (int)tickCount < back) { fireShotNow(i); return; }
  const Hist* H = HIS[(tickCount - back) % HN];
  float sx[MAXE], sy[MAXE], sz[MAXE], sh[MAXE]; int sst[MAXE];
  for (int j = 0; j < ne; j++) {
    sx[j] = E[j].x; sy[j] = E[j].y; sz[j] = E[j].z; sh[j] = E[j].hgt; sst[j] = E[j].stance;
    if (j != i && H[j].alive && E[j].alive) { E[j].x = H[j].x; E[j].y = H[j].y; E[j].z = H[j].z; E[j].hgt = H[j].hgt; E[j].stance = H[j].stance; }
  }
  fireShotNow(i);
  for (int j = 0; j < ne; j++) { E[j].x = sx[j]; E[j].y = sy[j]; E[j].z = sz[j]; E[j].hgt = sh[j]; E[j].stance = sst[j]; }
}
static bool throwEquip(int i, int type, float dx, float dy, float dz, float speed);
static void fireShotNow(int i) {
  Ent& s = E[i];
  const int wid = s.wpn[s.slot];
  const Wpn& w = W[wid];
  if (wid == W_LAUNCHER) { // a rocket: straight, fast, explodes on whatever it meets
    float sp = (s.mhip[s.slot] + (s.mads[s.slot] - s.mhip[s.slot]) * s.adsK) * 0.6f;
    float rx = -s.dz, rz = s.dx, rl = sqrtf_(rx * rx + rz * rz) + 1e-6f, u = frand() * 2 - 1, v = frand() * 2 - 1;
    float dx = s.dx + rx / rl * u * sp, dy = s.dy + v * sp, dz = s.dz + rz / rl * u * sp, l = sqrtf_(dx * dx + dy * dy + dz * dz);
    float save = s.nadeCD; s.nadeCD = 0;
    throwEquip(i, EQ_ROCKET, dx / l, dy / l, dz / l, 44.f);
    s.nadeCD = save;
    return;
  }
  float ox = s.x, oy = eyeY(s), oz = s.z;
  float hs = sqrtf_(s.vx * s.vx + s.vz * s.vz);
  float sp;
  const float stMul = s.slideT > 0 ? 1.3f : (s.stance == 1 ? 0.8f : (s.stance == 2 ? 0.6f : 1.f));
  if (s.bot) sp = (w.botSpread * (s.mhip[s.slot] / w.hip) + hs * 0.002f + s.heat) * stMul;
  else sp = ((s.mhip[s.slot] + (s.mads[s.slot] - s.mhip[s.slot]) * s.adsK) * stMul + hs * (s.ads ? 0.0015f : 0.004f) * (wid == W_SNIPER && s.ads ? 3.f : 1.f) * (s.slideT > 0 ? 0.3f : 1.f) + (s.ground ? 0.f : 0.05f) + s.heat);
  for (int pel = 0; pel < w.pellets; pel++) {
    float dx = s.dx, dy = s.dy, dz = s.dz;
    // random point in a disc, mapped onto the plane perpendicular to the aim
    float u, v;
    do { u = frand() * 2 - 1; v = frand() * 2 - 1; } while (u * u + v * v > 1.f);
    float rx = -dz, rz = dx, rl = sqrtf_(rx * rx + rz * rz);
    if (rl < 1e-4f) { rx = 1; rz = 0; rl = 1; }
    rx /= rl; rz /= rl;
    float ux = -rz * dy, uy = rz * dx - rx * dz, uz = rx * dy;
    dx += (rx * u + ux * v) * sp; dy += (uy * v) * sp; dz += (rz * u + uz * v) * sp;
    float l = sqrtf_(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;

    const float range = 140.f;
    float t = rayWorldPen(ox, oy, oz, dx, dy, dz, range);
    int np = nPen; int ph[4]; float pt[4]; for (int k = 0; k < np; k++) { ph[k] = penHit[k]; pt[k] = penT[k]; }
    int hitE = -1, head = 0;
    for (int j = 0; j < ne; j++) {
      if (j == i || !E[j].alive || (E[j].vehP1 && !E[j].vehSeat)) continue; // drivers are inside the hull; passengers ride in the open
      int h;
      float te = rayEnt(j, ox, oy, oz, dx, dy, dz, t, &h);
      if (te >= 0 && te < t) { t = te; hitE = j; head = h; }
    }
    int heliHit = -1;
    for (int hs = 0; hs < 2; hs++) {
      if (!HL[hs].on || !foe(HL[hs].owner, i)) continue;
      float th = rayHeli(hs, ox, oy, oz, dx, dy, dz, t);
      if (th >= 0 && th < t) { t = th; heliHit = hs; hitE = -1; }
    }
    int code = t >= range - 0.1f ? 4 : 0;
    if (heliHit >= 0) {
      Heli& hh = HL[heliHit];
      hh.hp -= w.dmgN;
      code = 1;
      if (hh.hp <= 0 && !hh.dying) {
        hh.dying = 1; hh.killer = i; hh.dieT = 0;
        emit(EV_HELI_DOWN, (float)heliHit, (float)i, hh.x, hh.y, hh.z, 0, 0);
      }
    }
    // a tank on the enemy side stops the round too: the hull is a cylinder 2.4 m across and 2.6 m tall
    int tankHit = -1;
    for (int v = 0; v < NVA; v++) {
      if (VH[v].hp <= 0 || (!ffaMode() && VH[v].team == s.team)) continue;
      float tt = rayTank(v, ox, oy, oz, dx, dy, dz, t);
      if (tt >= 0 && tt < t) { t = tt; tankHit = v; hitE = -1; heliHit = -1; }
    }
    if (tankHit >= 0) tankDamage(tankHit, VH[tankHit].type ? w.dmgN * 0.25f : 0.25f, i, true); // small arms scratch armour, chip a jeep
    // anything thin the bullet went through on the way, and how much it was slowed
    int crossed = 0;
    for (int k = 0; k < np; k++) if (pt[k] < t) { crossed++; if (boxes[ph[k]].kind == K_BARRICADE) damageBox(ph[k], w.dmgN * 0.8f, ox + dx * pt[k], oy + dy * pt[k], oz + dz * pt[k]); }
    if (hitE < 0 && heliHit < 0 && tankHit < 0) { // a round that ends in a breakable script prop wears it down
      const float hx = ox + dx * t, hy = oy + dy * t, hz = oz + dz * t;
      for (int k = 0; k < nb; k++) { const Box& b = boxes[k]; if (b.kind != K_SCRIPT || bhp[k] <= 0) continue;
        if (hx > b.x0 - 0.06f && hx < b.x1 + 0.06f && hz > b.z0 - 0.06f && hz < b.z1 + 0.06f && hy > b.y0 - 0.06f && hy < b.y1 + 0.06f) { dmgTeam = E[i].team; damageBox(k, w.dmgN * 0.5f, hx, hy, hz); dmgTeam = -1; break; } }
    }
    if (hitE < 0 && heliHit < 0 && tankHit < 0 && mapId >= 4) { // a round that ends in light cover chips it
      const float hx = ox + dx * t, hy = oy + dy * t, hz = oz + dz * t;
      for (int k = 0; k < nb; k++) { const Box& b = boxes[k]; if (bhp[k] <= 0 || !softCover(b.kind) || b.kind == K_BARRICADE) continue;
        if (hx > b.x0 - 0.06f && hx < b.x1 + 0.06f && hz > b.z0 - 0.06f && hz < b.z1 + 0.06f && hy > b.y0 - 0.06f && hy < b.y1 + 0.06f) { damageBox(k, w.dmgN * 0.15f, hx, hy, hz); break; } }
    }
    if (hitE >= 0 && foe(i, hitE)) {
      const float rm = s.mrange[s.slot];
      float f = clampf((t - w.rN * rm) / ((w.rF - w.rN) * rm), 0.f, 1.f);
      float dmg = w.dmgN + (w.dmgF - w.dmgN) * f;
      if (head) dmg *= w.head;
      if (gameMode == GM_OITC) dmg = 500.f;
      for (int k = 0; k < crossed; k++) dmg *= wid == W_SNIPER || wid == W_DMR ? 0.75f : wid == W_LMG ? 0.7f : 0.6f; // wall-bang: heavier rounds keep more
      int before = E[hitE].alive;
      applyDamage(hitE, dmg, i, (head ? SRC_HEAD : SRC_BODY) | (wid << 2));
      code = head ? 2 : 1;
      if (before && !E[hitE].alive) code = 3;
    }
    // shot code: hit kind (0-4) + 8 * shooter + 256 * weapon (4 bits), +65536 for extra pellets (no sound or flash), +131072 suppressed
    emit(EV_SHOT, ox, oy, oz, ox + dx * t, oy + dy * t, oz + dz * t, (float)(code + 8 * i + 256 * wid + (pel ? 65536 : 0) + (s.supp[s.slot] ? 131072 : 0)));
  }
  s.flash = 0.05f; s.revT = s.supp[s.slot] ? 0.6f : 2.5f; // muzzle flash and noise give away a hidden shooter
  s.heat = minf(s.heat + (s.bot ? 0.002f : 0.0035f), 0.025f);
  if (!s.bot) {
    float k = s.ads ? 0.65f : 1.f;
    k *= s.stance == 1 ? 0.8f : (s.stance == 2 ? 0.6f : 1.f);
    s.recP += frange(0.85f, 1.25f) * s.mrec[s.slot] * k;
    s.recY += frange(-1.f, 1.f) * s.mrec[s.slot] * 0.45f * k;
  }
}

// ---------- A* on the 1 m grid ----------
static float gS[GNMAX];
static int par[GNMAX], stampA[GNMAX], stampC[GNMAX], rev[GNMAX];
static int curStamp = 0;
static const int HCAP = GNMAX * 6;
static int heapA[HCAP]; static float heapF[HCAP]; static int hN = 0;
static const int DXN[8] = { 1, -1, 0, 0, 1, 1, -1, -1 };
static const int DZN[8] = { 0, 0, 1, -1, 1, -1, 1, -1 };

static void hpush(int n, float f) {
  int i = hN++;
  while (i > 0) { int p = (i - 1) >> 1; if (heapF[p] <= f) break; heapA[i] = heapA[p]; heapF[i] = heapF[p]; i = p; }
  heapA[i] = n; heapF[i] = f;
}
static int hpop() {
  int top = heapA[0];
  hN--;
  if (hN == 0) return top;
  int n = heapA[hN]; float f = heapF[hN];
  int i = 0;
  for (;;) {
    int l = 2 * i + 1; if (l >= hN) break;
    int r = l + 1, m = (r < hN && heapF[r] < heapF[l]) ? r : l;
    if (heapF[m] >= f) break;
    heapA[i] = heapA[m]; heapF[i] = heapF[m]; i = m;
  }
  heapA[i] = n; heapF[i] = f;
  return top;
}
static inline float heur(int a, int b) {
  int dx = absi(a % GW - b % GW), dz = absi(a / GW - b / GW);
  return (float)(dx + dz) - 0.5858f * (float)mini(dx, dz);
}
static int nearestFree(int c) {
  if (!NAVG[c]) return c;
  int cx = c % GW, cz = c / GW;
  for (int r = 1; r < 8; r++)
    for (int dz = -r; dz <= r; dz++)
      for (int dx = -r; dx <= r; dx++) {
        if (absi(dx) != r && absi(dz) != r) continue;
        int x = cx + dx, z = cz + dz;
        if (x < 0 || z < 0 || x >= GW || z >= GW) continue;
        if (!NAVG[z * GW + x]) return z * GW + x;
      }
  return -1;
}
static int findPath(int s, int g, int* out, int maxOut, int maxExp = 5000) {
  g = nearestFree(g);
  if (g < 0 || s == g) return 0;
  curStamp++; hN = 0;
  stampA[s] = curStamp; gS[s] = 0; par[s] = -1; hpush(s, heur(s, g));
  bool found = false; int expanded = 0;
  while (hN > 0 && expanded < maxExp) {
    int c = hpop();
    if (stampC[c] == curStamp) continue;
    stampC[c] = curStamp; expanded++;
    if (c == g) { found = true; break; }
    int cx = c % GW, cz = c / GW;
    for (int k = 0; k < 8; k++) {
      int nx = cx + DXN[k], nz = cz + DZN[k];
      if (nx < 0 || nz < 0 || nx >= GW || nz >= GW) continue;
      int n = nz * GW + nx;
      if (NAVG[n] || stampC[n] == curStamp) continue;
      if (k >= 4 && (NAVG[cz * GW + nx] || NAVG[nz * GW + cx])) continue; // no corner cutting
      float ng = gS[c] + (k < 4 ? 1.f : 1.41421f);
      if (stampA[n] != curStamp || ng < gS[n]) {
        stampA[n] = curStamp; gS[n] = ng; par[n] = c;
        if (hN < HCAP) hpush(n, ng + heur(n, g));
      }
    }
  }
  if (!found) return 0;
  int L = 0;
  for (int c = g; c != s && c >= 0 && L < GN; c = par[c]) rev[L++] = c;
  int n = L < maxOut ? L : maxOut;
  for (int k = 0; k < n; k++) out[k] = rev[L - 1 - k];
  return n;
}
static bool lineWalk(float x0, float z0, float x1, float z1) {
  float dx = x1 - x0, dz = z1 - z0, d = sqrtf_(dx * dx + dz * dz);
  int steps = (int)(d / 0.3f) + 1;
  for (int k = 0; k <= steps; k++) {
    float t = (float)k / (float)steps;
    if (blocked[cellOf(x0 + dx * t, z0 + dz * t)]) return false;
  }
  return true;
}

// ---------- movement ----------
static void switchSlot(Ent& e, int slot) {
  if (slot == e.slot || slot < 0 || slot > 1 || !e.alive) return;
  int t = e.mag; e.mag = e.magOther; e.magOther = t;
  e.slot = slot; e.switchT = hasPerk(e, PK_FAST) ? 0.27f : 0.45f; e.reloadT = 0; e.queued = 0;
}

static bool throwEquip(int i, int type, float dx, float dy, float dz, float speed) {
  Ent& e = E[i];
  if (!e.alive || e.nadeCD > 0 || matchOver || roundFreeze) return false;
  int k = 0;
  while (k < MAXN && NA[k].on) k++;
  if (k == MAXN) return false;
  Nade& n = NA[k];
  float hl = sqrtf_(dx * dx + dz * dz) + 1e-5f;
  n = {};
  n.x = e.x + dx / hl * 0.35f; n.y = eyeY(e) - 0.15f; n.z = e.z + dz / hl * 0.35f;
  n.vx = dx * speed + e.vx * 0.4f; n.vy = dy * speed; n.vz = dz * speed + e.vz * 0.4f;
  static const float FUSE[13] = { 2.4f, 1.8f, 60.f, 4.f, 3.f, 1.3f, 1.3f, 1.0f, 1.0f, 40.f, 45.f, 22.f, 4.f };
  n.fuse = FUSE[type]; n.owner = i; n.on = 1; n.type = type; n.attach = -1; n.charges = 3;
  if (type == EQ_ROCKET) { n.x = e.x + dx * 0.6f; n.y = eyeY(e) - 0.08f + dy * 0.6f; n.z = e.z + dz * 0.6f; n.vx = dx * speed; n.vy = dy * speed; n.vz = dz * speed; }
  if ((type >= EQ_TROPHY && type != EQ_ROCKET) || type == EQ_CLAYMORE) { n.x = e.x + dx / hl * 0.7f; n.z = e.z + dz / hl * 0.7f; n.y = e.y + 0.2f; n.vx = n.vz = 0; n.vy = 0; n.ax = dx / hl; n.az = dz / hl; }
  e.nadeCD = type == EQ_KNIFE ? 0.6f : 1.0f;
  emit(EV_THROW, (float)i, n.x, n.y, n.z, (float)type, 0, 0);
  return true;
}
static void throwNade(int i, float dx, float dy, float dz, float speed) {
  Ent& e = E[i];
  if (e.nades <= 0 || e.nadeCD > 0) return;
  int t = e.lethalType;
  if (t == EQ_KNIFE) speed = 30.f;
  if (throwEquip(i, t, dx, dy, dz, speed)) e.nades--;
}
static void throwTactical(int i, float dx, float dy, float dz) {
  Ent& e = E[i];
  if (e.tacts <= 0 || e.nadeCD > 0 || e.tactType <= 0) return;
  if (throwEquip(i, EQ_FLASH + e.tactType - 1, dx, dy, dz, 14.f)) e.tacts--;
}
static void useField(int i) {
  Ent& e = E[i];
  if (!e.alive || e.fuType < 0 || e.fuCD > 0 || matchOver || roundFreeze) return;
  e.fuCD = FU_CD;
  if (e.fuType == 2) { e.silentT = 12.f; emit(EV_TACT, 12.f, (float)i, e.x, e.y, e.z, 0, 0); return; }
  float fl = sqrtf_(e.dx * e.dx + e.dz * e.dz) + 1e-5f;
  float save = e.nadeCD; e.nadeCD = 0;
  throwEquip(i, e.fuType == 0 ? EQ_TROPHY : e.fuType == 1 ? EQ_MUNI : EQ_RADAR, e.dx / fl, 0, e.dz / fl, 0);
  e.nadeCD = save;
}
static void blast(float x, float y, float z, int owner, float radius, float maxDmg, int src, float size) {
  emit(EV_EXPLODE, x, y, z, (float)owner, size, 0, 0);
  struct TeamScope { TeamScope(int t) { dmgTeam = t; } ~TeamScope() { dmgTeam = -1; } } ts(owner >= 0 && owner < ne ? E[owner].team : -1);
  structDamage(x, z, radius, maxDmg);
  for (int v = 0; v < NVA; v++) { // armour: a rocket takes about a third of a tank, a grenade a few per cent
    if (VH[v].hp <= 0 || (!ffaMode() && owner >= 0 && owner < ne && VH[v].team == E[owner].team)) continue;
    float dx = VH[v].x - x, dz = VH[v].z - z, dy = 1.2f - y, d = sqrtf_(dx * dx + dy * dy + dz * dz) - 2.2f; if (d < 0.f) d = 0.f;
    if (d >= radius) continue;
    tankDamage(v, ((src >> 2) == W_LAUNCHER ? 34.f : 7.f) * (1.f - 0.6f * d / radius), owner);
  }
  for (int j = 0; j < ne; j++) {
    Ent& t = E[j];
    if (!t.alive || (t.vehP1 && !t.vehSeat) || (!foe(owner, j) && (j != owner || (src & 3) == 3))) continue; // streaks never hurt their own side
    float best = 1e9f;
    // the blast must reach the body or the head through open air
    for (int k = 0; k < 2; k++) {
      float tx = t.x - x, ty = t.y + (k ? 1.55f : 0.9f) - (y + 0.15f), tz = t.z - z;
      float d = sqrtf_(tx * tx + ty * ty + tz * tz);
      if (d > radius) continue;
      if (d < 0.05f || rayWorld(x, y + 0.15f, z, tx / d, ty / d, tz / d, d) >= d - 0.05f) best = minf(best, d);
    }
    if (best > radius) continue;
    float f = 1.f - best / radius;
    float dm = maxDmg * f * sqrtf_(f);
    if (hasPerk(t, PK_FLAK)) dm *= 0.5f;
    if ((src & 3) == SRC_FRAG && hasPerk(E[owner], PK_DANGER)) dm *= 1.3f;
    applyDamage(j, dm, owner, src);
  }
}
static void explode(Nade& n) {
  n.on = 0;
  if (n.type == EQ_ROCKET) { blast(n.x, n.y, n.z, n.owner, 4.4f, 165.f, SRC_FRAG | (W_LAUNCHER << 2), 0.95f); return; }
  if (n.type == EQ_FRAG || n.type == EQ_SEMTEX) { blast(n.x, n.y, n.z, n.owner, n.type == EQ_SEMTEX ? 5.2f : BLAST_R, n.type == EQ_SEMTEX ? 140.f : 150.f, SRC_FRAG, n.type == EQ_SEMTEX ? 0.85f : 1.f); return; }
  if (n.type == EQ_CLAYMORE) { blast(n.x, n.y, n.z, n.owner, 3.6f, 170.f, SRC_FRAG, 0.8f); return; }
  if (n.type == EQ_MOLOTOV) { addZone(n.x, n.y, n.z, 2.8f, 6.f, Z_FIRE, n.owner); emit(EV_TACT, 3.f, (float)n.owner, n.x, n.y, n.z, 0, 0); return; }
  if (n.type == EQ_SMOKE) { addZone(n.x, n.y, n.z, 4.6f, 11.f, Z_SMOKE, n.owner); emit(EV_TACT, 7.f, (float)n.owner, n.x, n.y, n.z, 0, 0); return; }
  if (n.type == EQ_DECOY) { addZone(n.x, n.y, n.z, 1.f, 9.f, Z_DECOY, n.owner); emit(EV_TACT, 8.f, (float)n.owner, n.x, n.y, n.z, 0, 0); return; }
  if (n.type == EQ_FLASH || n.type == EQ_STUN) {
    const float R = n.type == EQ_FLASH ? 11.f : 8.f;
    emit(EV_TACT, (float)n.type, (float)n.owner, n.x, n.y, n.z, 0, 0);
    for (int j = 0; j < ne; j++) {
      Ent& t = E[j]; if (!t.alive || (!foe(n.owner, j) && j != n.owner)) continue;
      float dx = n.x - t.x, dy = n.y - eyeY(t), dz = n.z - t.z, d = sqrtf_(dx * dx + dy * dy + dz * dz);
      if (d > R || rayWorld(t.x, eyeY(t), t.z, dx / (d + 1e-5f), dy / (d + 1e-5f), dz / (d + 1e-5f), d) < d - 0.15f) continue;
      float fl = sqrtf_(t.dx * t.dx + t.dz * t.dz) + 1e-5f, face = (dx * t.dx + dz * t.dz) / (fl * (sqrtf_(dx * dx + dz * dz) + 1e-5f));
      float k = 1.f - d / R;
      if (n.type == EQ_FLASH) t.flashT = maxf(t.flashT, (0.6f + 2.4f * k) * (0.35f + 0.65f * maxf(0.f, face)));
      else t.stunT = maxf(t.stunT, 1.f + 3.f * k);
    }
  }
}

// height of whatever stands at (x, z): ground or the top of a roof
static float surfaceAt(float x, float z) {
  float y = 0;
  for (int i = 0; i < nb; i++) { const Box& b = boxes[i]; if (b.kind != 0 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 > y && b.y0 < 0.5f) y = b.y1; }
  return y;
}

// pick the enemy standing among the most of his team-mates: best value for a bomb run
static int clusterTarget(int i) {
  int best = -1; float bs = -1;
  for (int j = 0; j < ne; j++) {
    if (!E[j].alive || !foe(i, j)) continue;
    float sc = frand() * 0.5f;
    for (int k = 0; k < ne; k++) if (k != j && E[k].alive && foe(i, k)) {
      float dx = E[k].x - E[j].x, dz = E[k].z - E[j].z;
      if (dx * dx + dz * dz < 64.f) sc += 1.f;
    }
    if (sc > bs) { bs = sc; best = j; }
  }
  return best;
}

static void useStreak(int i, int slot) {
  Ent& e = E[i];
  if (slot < 0 || slot > 2 || !e.ksHave[slot] || matchOver || e.pkg == 2) return;
  const int k = slotType(e, slot);
  if (k == KS_UAV) {
    e.ksHave[slot] = 0; uavT[e.team] = 25.f;
    emit(EV_STREAK, (float)k, (float)i, (float)e.team, 0, 0, 0, 0);
  } else if (k == KS_CUAV) { // jams the other side's radar and blinds their UAV
    e.ksHave[slot] = 0; cuavT[e.team] = 20.f;
    emit(EV_STREAK, (float)k, (float)i, (float)e.team, 0, 0, 0, 0);
  } else if (k == KS_SUPPLY) { // every living team-mate restocks: full health, magazines, grenades and tacticals
    e.ksHave[slot] = 0;
    for (int j = 0; j < ne; j++) { Ent& m = E[j]; if (!m.alive || foe(i, j)) continue; m.health = maxf(m.health, hpCap()); m.mag = m.mcap[m.slot]; m.magOther = m.mcap[1 - m.slot]; m.nades = m.lethal; m.tacts = m.tactMax; m.regenT = 0; }
    emit(EV_STREAK, (float)k, (float)i, (float)e.team, e.x, e.z, 0, 0);
  } else if (k == KS_AIR) {
    float tx, tz;
    if (!e.bot) { // the strike lands where the player is aiming
      float ox = e.x, oy = eyeY(e), oz = e.z;
      float t = rayWorld(ox, oy, oz, e.dx, e.dy, e.dz, 120.f);
      tx = ox + e.dx * t; tz = oz + e.dz * t;
    } else {
      int j = clusterTarget(i);
      if (j < 0) return;
      tx = E[j].x; tz = E[j].z;
    }
    tx = clampf(tx, -HALF + 1, HALF - 1); tz = clampf(tz, -HALF + 1, HALF - 1);
    int s = 0; while (s < 4 && ST[s].on) s++;
    if (s == 4) return;
    float a = frand() * 6.2832f;
    ST[s] = { tx, tz, cosf_(a), sinf_(a), 2.6f, i, e.team, 1, 0 };
    e.ksHave[slot] = 0;
    emit(EV_STREAK, (float)k, (float)i, (float)e.team, tx, tz, ST[s].dx, ST[s].dz);
  } else {
    int s = 0; while (s < 2 && HL[s].on) s++;
    if (s == 2) return;
    Heli& h = HL[s];
    float side = e.team == 0 ? -1.f : 1.f;
    h = {};
    h.x = side * (HALF + 20); h.y = 22; h.z = frange(-10, 10); h.yaw = 0; h.life = 32; h.hp = 650; h.ang = side > 0 ? 0 : 3.1416f;
    h.owner = i; h.team = e.team; h.on = 1; h.target = -1; h.killer = -1;
    e.ksHave[slot] = 0;
    emit(EV_STREAK, (float)k, (float)i, (float)e.team, h.x, h.z, 0, 0);
  }
}

static void updateStrikes(float dt) {
  for (int k = 0; k < 2; k++) { uavT[k] = maxf(0.f, uavT[k] - dt); cuavT[k] = maxf(0.f, cuavT[k] - dt); }
  for (int s = 0; s < 4; s++) {
    Strike& st = ST[s];
    if (!st.on) continue;
    st.t -= dt;
    // six bombs walked along a line through the target, 2.4 m apart, 0.12 s apart
    while (st.on && st.t <= -0.12f * st.dropped) {
      float off = -6.f + st.dropped * 2.4f, bx = st.x + st.dx * off, bz = st.z + st.dz * off;
      bx = clampf(bx, -HALF + 0.5f, HALF - 0.5f); bz = clampf(bz, -HALF + 0.5f, HALF - 0.5f);
      blast(bx, surfaceAt(bx, bz) + 0.1f, bz, st.owner, 5.6f, 190.f, SRC_STREAK | (KS_AIR << 2), 1.7f);
      if (++st.dropped >= 6) st.on = 0;
    }
  }
}

static void heliFire(Heli& h) {
  const Ent& t = E[h.target];
  float ox = h.x, oy = h.y - 1.1f, oz = h.z;
  float dx = t.x - ox, dy = t.y + 1.1f - oy, dz = t.z - oz, d = sqrtf_(dx * dx + dy * dy + dz * dz);
  dx /= d; dy /= d; dz /= d;
  const float sp = 0.045f;
  dx += frange(-sp, sp); dy += frange(-sp, sp); dz += frange(-sp, sp);
  float l = sqrtf_(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
  float tt = rayWorld(ox, oy, oz, dx, dy, dz, 90.f);
  int hitE = -1, head = 0;
  for (int j = 0; j < ne; j++) {
    if (!E[j].alive || !foe(h.owner, j)) continue;
    int hh; float te = rayEnt(j, ox, oy, oz, dx, dy, dz, tt, &hh);
    if (te >= 0 && te < tt) { tt = te; hitE = j; head = hh; }
  }
  int code = 0;
  if (hitE >= 0) { applyDamage(hitE, head ? 26.f : 17.f, h.owner, SRC_STREAK | (KS_HELI << 2)); code = 1; }
  emit(EV_HELI_SHOT, ox, oy, oz, ox + dx * tt, oy + dy * tt, oz + dz * tt, (float)code);
}

static void updateHelis(float dt) {
  for (int s = 0; s < 2; s++) {
    Heli& h = HL[s];
    if (!h.on) continue;
    if (h.dying) { // spin down and crash
      h.dieT += dt; h.yaw += dt * 6.f; h.y -= dt * (3.f + h.dieT * 6.f);
      h.x += h.vx * dt; h.z += h.vz * dt;
      if (h.y <= surfaceAt(h.x, h.z) + 0.5f || h.dieT > 3.f) {
        blast(h.x, maxf(0.3f, h.y), h.z, h.killer >= 0 ? h.killer : h.owner, 7.f, 160.f, SRC_STREAK | (KS_HELI << 2), 2.f);
        h.on = 0;
      }
      continue;
    }
    h.life -= dt;
    float tx, ty, tz;
    if (h.life <= 0) { // leave the area
      float side = h.team == 0 ? -1.f : 1.f;
      tx = side * (HALF + 40); ty = 30; tz = h.z;
      if (absf(h.x) > HALF + 35) { h.on = 0; continue; }
    } else {
      h.ang += dt * 0.22f;
      float r = 15.f;
      tx = cosf_(h.ang) * r; tz = sinf_(h.ang) * r; ty = 15.f + sinf_(h.ang * 3.f) * 1.5f;
      if (h.target >= 0 && E[h.target].alive) { tx = tx * 0.6f + E[h.target].x * 0.4f; tz = tz * 0.6f + E[h.target].z * 0.4f; }
    }
    float ax = tx - h.x, az = tz - h.z, al = sqrtf_(ax * ax + az * az) + 1e-4f;
    float want = minf(10.f, al * 0.8f);
    h.vx += (ax / al * want - h.vx) * minf(1.f, dt * 1.5f);
    h.vz += (az / al * want - h.vz) * minf(1.f, dt * 1.5f);
    h.x += h.vx * dt; h.z += h.vz * dt; h.y += (ty - h.y) * minf(1.f, dt * 1.2f);
    // pick a visible enemy every so often
    h.thinkT -= dt;
    if (h.thinkT <= 0) {
      h.thinkT = 0.35f;
      if (h.target >= 0 && !E[h.target].alive) h.target = -1;
      int best = -1; float bd = 50.f;
      for (int j = 0; j < ne; j++) {
        const Ent& t = E[j];
        if (!t.alive || !foe(h.owner, j) || hasPerk(t, PK_COLD)) continue;
        float dx = t.x - h.x, dy = t.y + 1.2f - (h.y - 1.1f), dz = t.z - h.z, d = sqrtf_(dx * dx + dy * dy + dz * dz);
        if (d > bd) continue;
        if (rayWorld(h.x, h.y - 1.1f, h.z, dx / d, dy / d, dz / d, d) < d - 0.1f) continue;
        bd = d; best = j;
      }
      if (best != h.target) { h.target = best; h.fireCD = 0.6f; h.burst = 0; }
    }
    // face the target, or the direction of travel
    float fx = h.vx, fz = h.vz;
    if (h.target >= 0) { fx = E[h.target].x - h.x; fz = E[h.target].z - h.z; }
    float wantYaw = atan2f_(fx, fz), dyaw = wantYaw - h.yaw;
    while (dyaw > 3.1416f) dyaw -= 6.2832f; while (dyaw < -3.1416f) dyaw += 6.2832f;
    h.yaw += dyaw * minf(1.f, dt * 2.5f);
    h.fireCD -= dt;
    if (h.target >= 0 && h.life > 0 && h.fireCD <= 0 && !matchOver) {
      heliFire(h);
      h.burst += 1; h.fireCD = 0.1f;
      if (h.burst >= 14) { h.burst = 0; h.fireCD = 1.1f; }
    }
  }
}

// bullets can hit a gunship: a 3 m box around its centre
static float rayHeli(int s, float ox, float oy, float oz, float dx, float dy, float dz, float maxT) {
  const Heli& h = HL[s];
  if (!h.on || h.dying) return -1;
  return rayBox(ox, oy, oz, dx, dy, dz, h.x - 1.5f, h.y - 1.2f, h.z - 1.5f, h.x + 1.5f, h.y + 0.6f, h.z + 1.5f, maxT);
}

static void updateNades(float h) {
  for (int k = 0; k < MAXN; k++) {
    Nade& n = NA[k];
    if (!n.on) continue;
    n.age += h;
    if (n.type == EQ_ROCKET) { // flies straight with a slight drop; contact with anything sets it off
      n.fuse -= h; n.vy -= 1.2f * h;
      float px = n.x, py = n.y, pz = n.z;
      n.x += n.vx * h; n.y += n.vy * h; n.z += n.vz * h;
      bool boom = n.fuse <= 0 || n.y < 0.05f || absf(n.x) > HALF + 5 || absf(n.z) > HALF + 5;
      for (int v = 0; v < NVA && !boom; v++) if (VH[v].hp > 0) { float ex = n.x - VH[v].x, ez = n.z - VH[v].z; if (ex * ex + ez * ez < (VT_R[VH[v].type] - 0.1f) * (VT_R[VH[v].type] - 0.1f) && n.y < VT_H[VH[v].type] && n.age > 0.08f) boom = true; }
      if (!boom) { // swept against walls so a fast rocket can't skip through thin cover
        float mx = n.x - px, my = n.y - py, mz = n.z - pz, ml = sqrtf_(mx * mx + my * my + mz * mz) + 1e-6f;
        float t = rayWorld(px, py, pz, mx / ml, my / ml, mz / ml, ml);
        if (t < ml) { n.x = px + mx / ml * maxf(0.f, t - 0.05f); n.y = py + my / ml * maxf(0.f, t - 0.05f); n.z = pz + mz / ml * maxf(0.f, t - 0.05f); boom = true; }
      }
      if (!boom && n.age > 0.05f) for (int j = 0; j < ne; j++) {
        const Ent& t = E[j]; if (!t.alive || j == n.owner) continue;
        float dx = t.x - n.x, dz = t.z - n.z;
        if (dx * dx + dz * dz < 0.5f * 0.5f && n.y > t.y - 0.1f && n.y < t.y + t.hgt + 0.1f) { boom = true; break; }
      }
      if (!boom) for (int hs = 0; hs < 2; hs++) { // rockets are the answer to a gunship
        Heli& hh = HL[hs]; if (!hh.on || hh.dying || !foe(hh.owner, n.owner)) continue;
        float dx = hh.x - n.x, dy = hh.y - n.y, dz = hh.z - n.z;
        if (dx * dx + dy * dy + dz * dz < 3.2f * 3.2f) {
          hh.hp -= 450.f; boom = true;
          if (hh.hp <= 0) { hh.dying = 1; hh.killer = n.owner; hh.dieT = 0; emit(EV_HELI_DOWN, (float)hs, (float)n.owner, hh.x, hh.y, hh.z, 0, 0); }
        }
      }
      if (boom) explode(n);
      continue;
    }
    // placed devices sit where they were put
    if (n.type == EQ_CLAYMORE || n.type >= EQ_TROPHY) {
      n.fuse -= h;
      if (n.fuse <= 0) { n.on = 0; continue; }
      if (n.type == EQ_CLAYMORE && n.age > 1.f) {
        for (int j = 0; j < ne; j++) {
          const Ent& t = E[j]; if (!t.alive || !foe(n.owner, j)) continue;
          float dx = t.x - n.x, dz = t.z - n.z, d = sqrtf_(dx * dx + dz * dz);
          if (d < 2.4f && absf(t.y - n.y) < 1.5f && (dx * n.ax + dz * n.az) / (d + 1e-5f) > 0.2f) { explode(n); break; }
        }
      } else if (n.type == EQ_TROPHY) { // zaps incoming enemy throwables
        for (int m = 0; m < MAXN && n.charges > 0; m++) {
          Nade& q = NA[m];
          if (!q.on || m == k || !foe(n.owner, q.owner) || (q.type >= EQ_TROPHY && q.type != EQ_ROCKET)) continue;
          float dx = q.x - n.x, dy = q.y - n.y, dz = q.z - n.z;
          if (dx * dx + dy * dy + dz * dz < 6.f * 6.f) { q.on = 0; n.charges--; emit(EV_TACT, 9.f, (float)n.owner, q.x, q.y, q.z, n.x, n.z); }
        }
        if (n.charges <= 0) n.on = 0;
      } else if (n.type == EQ_MUNI) { // restocks team-mates once per life
        for (int j = 0; j < ne; j++) {
          Ent& t = E[j]; if (!t.alive || foe(n.owner, j) || t.muniUsed) continue;
          float dx = t.x - n.x, dz = t.z - n.z;
          if (dx * dx + dz * dz < 1.7f * 1.7f) { t.muniUsed = 1; t.nades = maxf(t.nades, t.lethal); t.tacts = t.tactMax; t.mag = t.mcap[t.slot]; emit(EV_TACT, 10.f, (float)j, n.x, n.y, n.z, 0, 0); }
        }
      }
      continue;
    }
    if (n.stuck) { // semtex riding a target, or stuck to a wall
      if (n.attach >= 0) { const Ent& t = E[n.attach]; n.x = t.x; n.y = t.y + 1.1f; n.z = t.z; }
      n.fuse -= h; if (n.fuse <= 0) explode(n);
      continue;
    }
    if (n.type == EQ_KNIFE || n.type == EQ_SEMTEX) { // these hit bodies
      for (int j = 0; j < ne; j++) {
        const Ent& t = E[j]; if (!t.alive || j == n.owner || (!foe(n.owner, j))) continue;
        float dx = t.x - n.x, dz = t.z - n.z;
        if (dx * dx + dz * dz < 0.42f * 0.42f && n.y > t.y && n.y < t.y + t.hgt) {
          if (n.type == EQ_KNIFE) { applyDamage(j, 150.f, n.owner, SRC_BODY | (W_MELEE << 2)); n.on = 0; }
          else { n.stuck = 1; n.attach = j; emit(EV_TACT, 11.f, (float)n.owner, n.x, n.y, n.z, (float)j, 0); }
          break;
        }
      }
      if (!n.on || n.stuck) continue;
    }
    n.vy -= GRAV * h * (n.type == EQ_KNIFE ? 0.25f : 1.f);
    n.x += n.vx * h; n.y += n.vy * h; n.z += n.vz * h;
    bool sticky = n.type == EQ_SEMTEX || n.type == EQ_KNIFE || n.type == EQ_MOLOTOV;
    if (n.y < NADE_R && sticky) { n.y = NADE_R; if (n.type == EQ_MOLOTOV) { explode(n); continue; } n.stuck = 1; if (n.type == EQ_KNIFE) n.fuse = 0.5f; continue; }
    if (n.y < NADE_R) {
      n.y = NADE_R;
      if (n.vy < 0) {
        if (n.vy < -2.f) emit(EV_BOUNCE, n.x, n.y, n.z, -n.vy, 0, 0, 0);
        n.vy = -n.vy * 0.32f; n.vx *= 0.68f; n.vz *= 0.68f;
      }
      n.vx *= 1.f - 2.5f * h; n.vz *= 1.f - 2.5f * h; // rolling friction
    }
    for (int i = 0; i < nb; i++) {
      const Box& b = boxes[i]; if (b.kind == K_WATER) continue; // a grenade over the river drops in
      float qx = clampf(n.x, b.x0, b.x1), qy = clampf(n.y, b.y0, b.y1), qz = clampf(n.z, b.z0, b.z1);
      float dx = n.x - qx, dy = n.y - qy, dz = n.z - qz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= NADE_R * NADE_R) continue;
      float nx, ny, nz, pen;
      if (d2 > 1e-10f) { float d = sqrtf_(d2); nx = dx / d; ny = dy / d; nz = dz / d; pen = NADE_R - d; }
      else {
        float c[6] = { n.x - b.x0, b.x1 - n.x, n.y - b.y0, b.y1 - n.y, n.z - b.z0, b.z1 - n.z };
        int m = 0; for (int a = 1; a < 6; a++) if (c[a] < c[m]) m = a;
        nx = ny = nz = 0; if (m == 0) nx = -1; else if (m == 1) nx = 1; else if (m == 2) ny = -1; else if (m == 3) ny = 1; else if (m == 4) nz = -1; else nz = 1;
        pen = c[m] + NADE_R;
      }
      n.x += nx * pen; n.y += ny * pen; n.z += nz * pen;
      if (sticky) { n.stuck = 1; if (n.type == EQ_KNIFE) n.fuse = 0.5f; break; }
      float vn = n.vx * nx + n.vy * ny + n.vz * nz;
      if (vn < 0) {
        if (vn < -2.f) emit(EV_BOUNCE, n.x, n.y, n.z, -vn, 0, 0, 0);
        n.vx -= 1.32f * vn * nx; n.vy -= 1.32f * vn * ny; n.vz -= 1.32f * vn * nz;
        n.vx *= 0.75f; n.vz *= 0.75f;
      }
    }
    if (n.stuck) { if (n.type == EQ_MOLOTOV) explode(n); continue; }
    n.fuse -= h;
    if (n.fuse <= 0) { if (n.type == EQ_KNIFE) n.on = 0; else explode(n); }
  }
}
static void updateZones(float h) {
  for (int k = 0; k < MAXZ; k++) {
    Zone& z = ZN[k]; if (!z.on) continue;
    z.t -= h; if (z.t <= 0) { z.on = 0; continue; }
    if (z.type == Z_FIRE) {
      for (int j = 0; j < ne; j++) {
        const Ent& t = E[j]; if (!t.alive || (!foe(z.owner, j) && j != z.owner)) continue;
        float dx = t.x - z.x, dz = t.z - z.z;
        if (dx * dx + dz * dz < z.r * z.r && absf(t.y - z.y) < 1.2f) applyDamage(j, (hasPerk(t, PK_FLAK) ? 20.f : 40.f) * h, z.owner, SRC_FRAG);
      }
    } else if (z.type == Z_DECOY) { // bots nearby go and look
      for (int j = 0; j < ne; j++) {
        Ent& t = E[j]; if (!t.alive || !t.bot || !foe(z.owner, j) || t.mode != M_PATROL) continue;
        float dx = t.x - z.x, dz = t.z - z.z;
        if (dx * dx + dz * dz < 28.f * 28.f && frand() < 0.01f) { t.mode = M_HUNT; t.hasLast = 1; t.lastX = z.x; t.lastZ = z.z; t.seeT = 0; t.replanT = 0; }
      }
    }
  }
}

// Lob a grenade so it lands near (tx, tz): solve the launch angle for a fixed throw speed, low arc.
static bool botThrowAt(int i, float tx, float ty, float tz, bool tactical = false) {
  Ent& b = E[i];
  const float v = 14.f;
  float dx = tx - b.x, dz = tz - b.z, d = sqrtf_(dx * dx + dz * dz);
  if (d < 6.f) return false;
  float aim = d * 0.82f, h = ty - (eyeY(b) - 0.15f);
  float disc = v * v * v * v - GRAV * (GRAV * aim * aim + 2.f * h * v * v);
  if (disc < 0) return false;
  float t = (v * v - sqrtf_(disc)) / (GRAV * aim);
  float c = 1.f / sqrtf_(1.f + t * t), sn = t * c;
  float ux = dx / d, uz = dz / d;
  // make sure the first couple of metres are clear
  float ex = b.x, ey = eyeY(b), ez = b.z;
  if (rayWorld(ex, ey, ez, ux * c, sn, uz * c, 2.5f) < 2.4f) return false;
  if (tactical) throwTactical(i, ux * c, sn, uz * c); else throwNade(i, ux * c, sn, uz * c, v);
  return true;
}

// is there room over this soldier to grow to height h?
static bool roomAbove(const Ent& e, float h) {
  for (int i = 0; i < nb; i++) {
    const Box& b = boxes[i];
    if (b.y0 >= e.y + h || b.y1 <= e.y + e.hgt - 0.02f) continue;
    float qx = clampf(e.x, b.x0, b.x1), qz = clampf(e.z, b.z0, b.z1);
    if ((e.x - qx) * (e.x - qx) + (e.z - qz) * (e.z - qz) < (RAD - 0.05f) * (RAD - 0.05f)) return false;
  }
  return true;
}
static void startSlide(Ent& e, float dx, float dz, float speed) {
  float l = sqrtf_(dx * dx + dz * dz); if (l < 1e-4f) return;
  e.vx = dx / l * speed; e.vz = dz / l * speed; e.slideT = 0.8f; e.stance = 1; e.slideCD = 0.6f;
}
static void startDive(Ent& e, float dx, float dz) {
  float l = sqrtf_(dx * dx + dz * dz); if (l < 1e-4f) return;
  e.vx = dx / l * 7.6f; e.vz = dz / l * 7.6f; e.vy = 3.1f; e.ground = 0; e.diveT = 1.f; e.slideT = 0; e.stance = 2; e.slideCD = 1.3f;
}
// climb onto a ledge between knee and chest height, or vault over a thin wall
// in the air against a wall too tall to mantle: catch the edge with both hands
static bool tryHang(Ent& e, float dx, float dz) {
  float l = sqrtf_(dx * dx + dz * dz); if (l < 1e-4f) return false;
  dx /= l; dz /= l;
  float px = e.x + dx * (RAD + 0.3f), pz = e.z + dz * (RAD + 0.3f);
  int best = -1; float rise = 0;
  for (int i = 0; i < nb; i++) {
    const Box& b = boxes[i];
    if (b.kind == 0 || b.kind == K_BARRICADE) continue;
    if (px < b.x0 - 0.05f || px > b.x1 + 0.05f || pz < b.z0 - 0.05f || pz > b.z1 + 0.05f) continue;
    float r = b.y1 - e.y;
    if (r <= 1.1f || r > 2.3f || b.y0 > e.y + 0.4f) continue;
    if (best < 0 || b.y1 > boxes[best].y1) { best = i; rise = r; }
  }
  if (best < 0) return false;
  const Box& b = boxes[best];
  // nothing standing on the ledge right where the hands go
  for (int i = 0; i < nb; i++) { const Box& c = boxes[i]; if (i == best || c.y0 > b.y1 + 1.6f || c.y1 <= b.y1 + 0.05f) continue; if (px > c.x0 && px < c.x1 && pz > c.z0 && pz < c.z1) return false; }
  float nx = 0, nz = 0;
  if (absf(dx) > absf(dz)) nx = dx > 0 ? -1.f : 1.f; else nz = dz > 0 ? -1.f : 1.f;
  if (nx != 0) e.x = (nx < 0 ? b.x0 : b.x1) + nx * (RAD + 0.04f); else e.z = (nz < 0 ? b.z0 : b.z1) + nz * (RAD + 0.04f);
  e.hang = best + 1; e.hangNX = nx; e.hangNZ = nz; e.hangTop = b.y1; e.hangT = 0;
  e.y = b.y1 - 1.72f; e.vx = e.vy = e.vz = 0; e.ground = 0; e.slideT = 0; e.diveT = 0; e.stance = 0; e.hgt = STAND_H;
  (void)rise;
  return true;
}
static bool tryMantle(Ent& e, float dx, float dz, bool air) {
  float l = sqrtf_(dx * dx + dz * dz); if (l < 1e-4f) return false;
  dx /= l; dz /= l;
  float px = e.x + dx * (RAD + 0.3f), pz = e.z + dz * (RAD + 0.3f);
  int best = -1; float top = 0;
  for (int i = 0; i < nb; i++) {
    const Box& b = boxes[i];
    if (b.kind == 0) continue;
    if (px < b.x0 - 0.05f || px > b.x1 + 0.05f || pz < b.z0 - 0.05f || pz > b.z1 + 0.05f) continue;
    float rise = b.y1 - e.y;
    if (rise <= STEP || rise > (air ? 1.1f : 1.45f) || b.y0 > e.y + 0.4f) continue;
    if (rise > top) { top = rise; best = i; }
  }
  if (best < 0) return false;
  const Box& b = boxes[best];
  // the depth of the obstacle along the direction of travel
  float t0 = -1e9f, t1 = 1e9f;
  if (absf(dx) > 1e-5f) { float a = (b.x0 - e.x) / dx, c = (b.x1 - e.x) / dx; t0 = maxf(t0, minf(a, c)); t1 = minf(t1, maxf(a, c)); }
  else if (e.x < b.x0 || e.x > b.x1) return false;
  if (absf(dz) > 1e-5f) { float a = (b.z0 - e.z) / dz, c = (b.z1 - e.z) / dz; t0 = maxf(t0, minf(a, c)); t1 = minf(t1, maxf(a, c)); }
  else if (e.z < b.z0 || e.z > b.z1) return false;
  if (t1 <= t0) return false;
  float depth = t1 - t0;
  float tx, tz, ty;
  if (depth < 0.9f) { tx = e.x + dx * (t1 + RAD + 0.15f); tz = e.z + dz * (t1 + RAD + 0.15f); ty = surfaceAt(tx, tz); if (ty > b.y1) return false; }
  else { tx = e.x + dx * (t0 + RAD + 0.12f); tz = e.z + dz * (t0 + RAD + 0.12f); ty = b.y1; }
  if (blocked[cellOf(tx, tz)] && ty < 0.5f) return false;
  // clear headroom over the top and at the landing
  for (int i = 0; i < nb; i++) {
    const Box& c = boxes[i];
    if (i == best) continue;
    if (c.y1 <= b.y1 + 0.02f || c.y0 >= b.y1 + 1.0f) continue;
    float cx = (px + tx) * 0.5f, cz = (pz + tz) * 0.5f;
    if (cx > c.x0 - RAD && cx < c.x1 + RAD && cz > c.z0 - RAD && cz < c.z1 + RAD) return false;
  }
  e.mantleT = depth < 0.9f ? 0.45f : 0.34f; e.mantleY0 = e.y; e.mantleY1 = ty; e.mantlePeak = b.y1;
  e.mantleX0 = e.x; e.mantleZ0 = e.z; e.mantleX1 = tx; e.mantleZ1 = tz;
  e.vx = e.vy = e.vz = 0; e.slideT = 0; e.diveT = 0; e.recoverT = 0; e.stance = 0; e.hgt = STAND_H; e.slideCD = 0.3f;
  return true;
}
static void moveEnt(Ent& e, float dt) {
  const Wpn& w = W[e.wpn[e.slot]];
  int cPress = e.crouchReq && !e.lastCrouch, pPress = e.proneReq && !e.lastProne;
  e.lastCrouch = e.crouchReq; e.lastProne = e.proneReq;
  e.slideCD = maxf(0.f, e.slideCD - dt);
  if (e.mantleT > 0) { // climbing: follow an arc over the top
    e.mantleT -= dt;
    float total = absf(e.mantleY1 - e.mantlePeak) > 0.3f ? 0.45f : 0.34f, u = clampf(1.f - e.mantleT / total, 0.f, 1.f);
    float peak = e.mantlePeak + 0.05f, up = clampf(u / 0.55f, 0.f, 1.f), dn = clampf((u - 0.55f) / 0.45f, 0.f, 1.f);
    e.y = u < 0.55f ? e.mantleY0 + (peak - e.mantleY0) * (1.f - (1.f - up) * (1.f - up)) : peak + (e.mantleY1 - peak) * dn * dn;
    float hu = clampf((u - 0.25f) / 0.75f, 0.f, 1.f);
    e.x = e.mantleX0 + (e.mantleX1 - e.mantleX0) * hu; e.z = e.mantleZ0 + (e.mantleZ1 - e.mantleZ0) * hu;
    e.vx = e.vz = 0; e.vy = 0;
    if (e.mantleT <= 0) { e.mantleT = 0; e.y = e.mantleY1; e.ground = 1; }
    e.jump = 0; e.walk += dt * 2.f;
    return;
  }
  if (e.recoverT > 0) e.recoverT = maxf(0.f, e.recoverT - dt);
  if (e.hang) { // hanging: push in or jump to climb up, pull away or crouch to drop, move sideways to shimmy
    const Box& b = boxes[e.hang - 1];
    e.hangT += dt;
    float in = e.wx * -e.hangNX + e.wz * -e.hangNZ, tx = -e.hangNZ, tz = e.hangNX, side = e.wx * tx + e.wz * tz;
    if (cPress || in < -0.5f) { e.hang = 0; e.x += e.hangNX * 0.08f; e.z += e.hangNZ * 0.08f; e.vy = 0; e.ground = 0; e.jump = 0; return; }
    if (e.jump || (in > 0.4f && e.hangT > 0.3f)) { // jump climbs at once; holding toward the wall climbs after a beat
      float lx = e.x - e.hangNX * (RAD + 0.5f), lz = e.z - e.hangNZ * (RAD + 0.5f), ty = surfaceAt(lx, lz);
      if (ty <= e.hangTop + 0.05f) {
        e.hang = 0; e.mantleT = 0.45f; e.mantleY0 = e.y; e.mantleY1 = e.hangTop; e.mantlePeak = e.hangTop - 0.4f;
        e.mantleX0 = e.x; e.mantleZ0 = e.z; e.mantleX1 = lx; e.mantleZ1 = lz; e.jump = 0; return;
      }
    }
    if (absf(side) > 0.3f) { // shimmy, staying on this edge
      float s = (side > 0 ? 1.f : -1.f) * 1.1f * dt, nx2 = e.x + tx * s, nz2 = e.z + tz * s;
      bool onEdge = e.hangNX != 0 ? (nz2 > b.z0 + 0.15f && nz2 < b.z1 - 0.15f) : (nx2 > b.x0 + 0.15f && nx2 < b.x1 - 0.15f);
      if (onEdge) { e.x = nx2; e.z = nz2; e.walk += dt * 3.f; }
    }
    e.vx = e.vy = e.vz = 0; e.ground = 0; e.jump = 0; return;
  }
  // ladders: walk into one while facing it to climb; push off with jump
  if (!e.bot && !e.climb && e.stance == 0 && e.diveT <= 0 && e.slideT <= 0) {
    for (int k = 0; k < nld; k++) {
      const Ladder& L = LD[k];
      float fx = L.x + L.nx * 0.42f, fz = L.z + L.nz * 0.42f, ddx = e.x - fx, ddz = e.z - fz;
      if (ddx * ddx + ddz * ddz > 0.5f * 0.5f || e.y > L.top - 0.2f) continue;
      float fl = sqrtf_(e.dx * e.dx + e.dz * e.dz) + 1e-5f;
      if ((e.dx * -L.nx + e.dz * -L.nz) / fl < 0.35f || (e.wx * -L.nx + e.wz * -L.nz) < 0.3f) continue;
      e.climb = k + 1; e.vx = e.vy = e.vz = 0; break;
    }
  }
  if (e.climb) {
    const Ladder& L = LD[e.climb - 1];
    e.x += (L.x + L.nx * 0.42f - e.x) * minf(1.f, dt * 12.f); e.z += (L.z + L.nz * 0.42f - e.z) * minf(1.f, dt * 12.f);
    float up = e.wx * -L.nx + e.wz * -L.nz;
    e.vx = e.vz = 0; e.vy = up > 0.2f ? (L.kind ? 2.0f : 2.7f) : (up < -0.2f ? (L.kind ? -2.6f : -3.2f) : 0.f);
    e.y += e.vy * dt; e.walk += absf(e.vy) * dt * 1.4f;
    if (e.jump) { e.climb = 0; e.jump = 0; e.vx = L.nx * 3.f; e.vz = L.nz * 3.f; e.vy = 2.f; e.ground = 0; return; }
    if (e.y <= 0.f && up < 0) { e.y = 0; e.climb = 0; e.ground = 1; return; }
    if (e.y >= L.top - 1.05f && up > 0.2f) { // over the top
      e.climb = 0; e.mantleT = 0.34f; e.mantleY0 = e.y; e.mantleY1 = L.top; e.mantlePeak = L.top;
      e.mantleX0 = e.x; e.mantleZ0 = e.z; e.mantleX1 = L.x - L.nx * 0.7f; e.mantleZ1 = L.z - L.nz * 0.7f;
      return;
    }
    e.ground = 0; e.jump = 0; return;
  }
  float hsp = sqrtf_(e.vx * e.vx + e.vz * e.vz);
  const bool sprinting = !e.bot && e.sprint && hsp > 5.4f && e.stance == 0 && !e.ads;
  // stance changes, slides and dives (the player presses crouch or prone; bots set their stance directly)
  if (!e.bot) {
    if (e.ground && e.diveT <= 0) {
      if (pPress && (sprinting || e.slideT > 0) && e.slideCD <= 0.3f) startDive(e, e.vx, e.vz);
      else if (cPress && sprinting && e.slideCD <= 0) startSlide(e, e.vx, e.vz, 8.6f);
      else if (cPress && e.slideT <= 0) { if (e.stance == 1) { if (roomAbove(e, STAND_H)) e.stance = 0; } else if (e.stance == 2) { if (roomAbove(e, CROUCH_H)) e.stance = 1; } else e.stance = 1; }
      else if (pPress && e.slideT <= 0) { if (e.stance == 2) { if (roomAbove(e, STAND_H)) e.stance = 0; else if (roomAbove(e, CROUCH_H)) e.stance = 1; } else e.stance = 2; }
    }
    if (e.jump && e.ground && e.stance != 0 && e.slideT <= 0 && e.recoverT <= 0) { if (roomAbove(e, STAND_H)) e.stance = 0; else if (e.stance == 2 && roomAbove(e, CROUCH_H)) e.stance = 1; e.jump = 0; }
    if (e.sprint && e.stance != 0 && e.ground && e.slideT <= 0 && e.diveT <= 0 && e.recoverT <= 0 && (e.wx != 0 || e.wz != 0) && roomAbove(e, STAND_H)) e.stance = 0;
  } else if (e.slideT <= 0 && e.diveT <= 0) {
    int want = e.botCrouch;
    if (want < e.stance && !roomAbove(e, want == 0 ? STAND_H : CROUCH_H)) want = e.stance;
    e.stance = want;
  }
  // height follows stance
  float th = e.stance == 2 ? PRONE_H : (e.stance == 1 ? CROUCH_H : STAND_H);
  if (th > e.hgt) { if (roomAbove(e, minf(th, e.hgt + 0.1f))) e.hgt = minf(th, e.hgt + dt * 5.f); }
  else e.hgt = maxf(th, e.hgt - dt * 6.f);

  float spd = (e.bot ? 4.4f : 5.0f) * w.move * (hasPerk(e, PK_LIGHT) ? 1.08f : 1.f);
  if (!e.bot) {
    if (e.ads) spd = (e.wpn[e.slot] == W_SNIPER ? 2.4f : e.wpn[e.slot] == W_LMG ? 2.2f : e.wpn[e.slot] == W_LAUNCHER ? 2.4f : 3.1f) * w.move;
    else if (e.sprint && !e.fire && e.reloadT <= 0 && e.stance == 0) {
      // sprint any direction; backward and sideways are a little slower
      float fl = sqrtf_(e.dx * e.dx + e.dz * e.dz) + 1e-5f, dot = (e.wx * e.dx + e.wz * e.dz) / fl;
      spd = 7.2f * w.move * (hasPerk(e, PK_LIGHT) ? 1.05f : 1.f) * (dot > 0.5f ? 1.f : (dot > -0.3f ? 0.92f : 0.85f));
      if (sqrtf_(e.vx * e.vx + e.vz * e.vz) > 5.6f) e.stfT = STF[e.wpn[e.slot]] * (hasPerk(e, PK_LIGHT) ? 0.85f : 1.f);
    }
  }
  if (e.stance == 1) spd *= 0.55f; else if (e.stance == 2) spd *= 0.22f;
  if (e.stunT > 0) spd *= 0.55f;
  if (e.silentT > 0) spd *= 1.05f;
  if (e.crankT > 0) spd *= 1.12f; // Cranked: the clock puts a spring in your step
  if (e.recoverT > 0 || e.useT > 0) spd = 0;
  float twx = e.wx * spd, twz = e.wz * spd;
  if (e.slideT > 0) {
    // sliding: keep the momentum, bleed speed, steer a little
    e.slideT -= dt;
    float sp = sqrtf_(e.vx * e.vx + e.vz * e.vz), ns = maxf(0.f, sp - 8.5f * dt);
    if (sp > 1e-4f) { e.vx *= ns / sp; e.vz *= ns / sp; }
    if (e.wx != 0 || e.wz != 0) { e.vx += (e.wx * ns - e.vx) * minf(1.f, dt * 1.5f); e.vz += (e.wz * ns - e.vz) * minf(1.f, dt * 1.5f); }
    if (e.slideT <= 0 || ns < 3.f || !e.ground) e.slideT = 0;
  } else if (e.diveT > 0) {
    e.vx *= 1.f - 0.4f * dt; e.vz *= 1.f - 0.4f * dt; // committed to the dive in the air
  } else {
    float acc = e.ground ? (e.recoverT > 0 ? 30.f : 18.f) : 4.f;
    float ddx = twx - e.vx, ddz = twz - e.vz, dl = sqrtf_(ddx * ddx + ddz * ddz), md = acc * dt;
    if (dl > md) { ddx *= md / dl; ddz *= md / dl; }
    e.vx += ddx; e.vz += ddz;
  }
  if (e.jump && e.ground && e.stance == 0 && e.slideT <= 0) {
    float mx = e.wx, mz = e.wz; if (mx == 0 && mz == 0) { mx = e.dx; mz = e.dz; }
    if (!tryMantle(e, mx, mz, false)) { e.vy = JUMPV; e.ground = 0; }
    else { e.jump = 0; return; }
  }
  // in the air and pushing into a ledge: pull up onto it
  if (!e.ground && e.diveT <= 0 && e.vy < 2.5f && (e.wx != 0 || e.wz != 0) && !e.bot) {
    if (tryMantle(e, e.wx, e.wz, true)) { e.jump = 0; return; }
    float fl = sqrtf_(e.dx * e.dx + e.dz * e.dz) + 1e-5f, wl = sqrtf_(e.wx * e.wx + e.wz * e.wz) + 1e-5f;
    if (e.vy < 1.5f && (e.dx * e.wx + e.dz * e.wz) / (fl * wl) > 0.5f && tryHang(e, e.wx, e.wz)) { e.jump = 0; return; }
  }
  e.jump = 0;
  e.vy -= GRAV * dt;

  // vertical: floor, landing on tops, bumping heads
  float py = e.y;
  e.y += e.vy * dt;
  int was = e.ground;
  e.ground = 0;
  if (e.y <= 0) { e.y = 0; if (e.vy < 0) e.vy = 0; e.ground = 1; }
  for (int i = 0; i < nb; i++) {
    const Box& b = boxes[i];
    float qx = clampf(e.x, b.x0, b.x1), qz = clampf(e.z, b.z0, b.z1);
    float d2 = (e.x - qx) * (e.x - qx) + (e.z - qz) * (e.z - qz);
    if (d2 >= (RAD - 0.03f) * (RAD - 0.03f)) continue;
    if (e.vy <= 0 && py >= b.y1 - 0.02f && e.y < b.y1) { e.y = b.y1; e.vy = 0; e.ground = 1; }
    else if (e.vy > 0 && py + e.hgt <= b.y0 + 0.02f && e.y + e.hgt > b.y0) { e.y = b.y0 - e.hgt; e.vy = 0; }
  }
  if (e.diveT > 0 && e.ground && !was) { e.diveT = 0; e.recoverT = 0.5f; e.vx *= 0.45f; e.vz *= 0.45f; } // belly landing: a moment to recover

  // horizontal: slide along walls, step up onto low ledges
  e.x += e.vx * dt; e.z += e.vz * dt;
  for (int pass = 0; pass < 2; pass++) {
    for (int i = 0; i < nb; i++) {
      const Box& b = boxes[i];
      if (b.y1 <= e.y + 0.01f || b.y0 >= e.y + e.hgt) continue;
      float qx = clampf(e.x, b.x0, b.x1), qz = clampf(e.z, b.z0, b.z1);
      float ddx2 = e.x - qx, ddz2 = e.z - qz, d2 = ddx2 * ddx2 + ddz2 * ddz2;
      if (d2 >= RAD * RAD) continue;
      if (b.y1 - e.y <= STEP && e.ground) { e.y = b.y1; continue; }
      if (b.kind == K_BARRICADE && !e.bot && e.sprint && sqrtf_(e.vx * e.vx + e.vz * e.vz) > 5.5f) { damageBox(i, 999.f, e.x, e.y + 0.8f, e.z); continue; }
      float nx, nz, pen;
      if (d2 > 1e-8f) {
        float d = sqrtf_(d2); nx = ddx2 / d; nz = ddz2 / d; pen = RAD - d;
      } else {
        // centre is inside the box: leave by the nearest face
        float l = e.x - b.x0, r = b.x1 - e.x, f = e.z - b.z0, k = b.z1 - e.z;
        float m = minf(minf(l, r), minf(f, k));
        nx = nz = 0;
        if (m == l) nx = -1; else if (m == r) nx = 1; else if (m == f) nz = -1; else nz = 1;
        pen = m + RAD;
      }
      e.x += nx * pen; e.z += nz * pen;
      float vn = e.vx * nx + e.vz * nz;
      if (vn < 0) { e.vx -= vn * nx; e.vz -= vn * nz; }
    }
  }
  float hs = sqrtf_(e.vx * e.vx + e.vz * e.vz);
  e.walk += hs * dt * 1.7f;
}

// ---------- bot brain ----------
// ---------- Domination: three capture points ----------

static void initFlags() {
  if (gameMode == GM_CONQ || gameMode == GM_BT) {
    // Conquest and Breakthrough: five points. On the valley they are the village sites; elsewhere two outer, two flank and one centre,
    // scaled to the arena. The outer two start with the side nearest them; the rest start neutral.
    nFL = 5; FLAG_R = mapId >= 4 ? 9.f : 4.5f;
    const float ax = mapId >= 4 ? -60.f : -HALF * 0.55f, az = 0.f, bx = mapId >= 4 ? -25.f : -HALF * 0.25f, bz = mapId >= 4 ? -45.f : -HALF * 0.55f;
    int c = nearestFree(cellOf(ax, az)); FL[0].x = cellX(c); FL[0].z = cellZ(c);
    c = nearestFree(cellOf(mapId == 6 ? -22.f : bx, mapId == 6 ? -40.f : bz)); FL[1].x = cellX(c); FL[1].z = cellZ(c);
    c = nearestFree(cellOf(0.f, mapId == 4 ? 8.f : mapId == 5 ? 4.f : 0.f)); FL[2].x = cellX(c); FL[2].z = cellZ(c);
    FL[3].x = -FL[1].x; FL[3].z = -FL[1].z; FL[4].x = -FL[0].x; FL[4].z = -FL[0].z;
    for (int k = 0; k < 5; k++) { FL[k].prog = 0; FL[k].owner = -1; }
    FL[0].owner = 0; FL[0].prog = -1.f; FL[4].owner = 1; FL[4].prog = 1.f;
    if (gameMode == GM_BT) { for (int k = 1; k < 5; k++) { FL[k].owner = 1; FL[k].prog = 1.f; } btSector = 1; }
    domTick = 0;
    return;
  }
  nFL = 3; FLAG_R = 3.6f;
  // A sits on the west side, B in the middle, C mirrors A; each snapped to the nearest open cell
  float ax = -15.f, az = mapId == 1 ? 5.f : 1.f;
  int c = nearestFree(cellOf(ax, az));
  FL[0].x = cellX(c); FL[0].z = cellZ(c);
  FL[1].x = 0; FL[1].z = 0;
  FL[2].x = -FL[0].x; FL[2].z = -FL[0].z;
  for (int k = 0; k < 3; k++) { FL[k].prog = 0; FL[k].owner = -1; }
  // the outer points start with the side they are nearest to
  FL[0].owner = 0; FL[0].prog = -1.f; FL[2].owner = 1; FL[2].prog = 1.f;
  domTick = 0;
}
static int inFlag(const Ent& e, int k) {
  float dx = e.x - FL[k].x, dz = e.z - FL[k].z;
  return e.alive && e.y < 2.5f && dx * dx + dz * dz < FLAG_R * FLAG_R;
}
static void updateFlags(float h) {
  if ((gameMode != GM_DOM && gameMode != GM_CONQ && gameMode != GM_BT) || matchOver) return;
  const bool bt = gameMode == GM_BT, cq = gameMode == GM_CONQ || bt;
  for (int k = 0; k < nFL; k++) {
    Flag& f = FL[k];
    if (bt && BT_SEC[k] != btSector) continue; // locked: behind the front or not yet in play
    int n[2] = { 0, 0 }, who = -1;
    for (int i = 0; i < ne; i++) if (inFlag(E[i], k)) { n[E[i].team]++; if (who < 0 || i == 0) who = i; }
    if ((n[0] > 0) == (n[1] > 0)) continue; // empty or contested: nothing moves
    int t = n[0] ? 0 : 1, cnt = n[t] > 3 ? 3 : n[t];
    float dir = t ? 1.f : -1.f, rate = cq ? 0.11f + 0.045f * (float)(cnt - 1) : 0.2f + 0.07f * (float)(cnt - 1);
    float before = f.prog;
    f.prog += dir * rate * h;
    if (f.prog > 1.f) f.prog = 1.f; if (f.prog < -1.f) f.prog = -1.f;
    // crossing zero takes the point from its owner; reaching the end captures it
    if (f.owner >= 0 && f.owner != t && ((before < 0) != (f.prog < 0) || f.prog == 0)) {
      f.owner = -1; emit(EV_FLAG, (float)k, -1.f, (float)t, (float)who, 0, 0, 0);
      for (int i = 0; i < ne; i++) if (inFlag(E[i], k) && E[i].team == t) addScore(i, 75, 13, 0);
    }
    if (f.owner != t && f.prog * dir >= 1.f) {
      f.owner = t; emit(EV_FLAG, (float)k, (float)t, (float)t, (float)who, 0, 0, 0);
      for (int i = 0; i < ne; i++) if (inFlag(E[i], k) && E[i].team == t) { E[i].caps++; addScore(i, 150, SR_CAPTURE, 0); }
    }
  }
  domTick += h;
  if (bt) { // the attackers (team 0) take a sector by holding every point in it; the front moves east
    bool all = true;
    for (int k = 0; k < nFL; k++) if (BT_SEC[k] == btSector && !(FL[k].owner == 0 && FL[k].prog <= -1.f)) all = false;
    if (all) {
      btSector++; teamScore[0] += scoreLimit / 3; // reinforcements for the next push
      emit(EV_FLAG, -1.f, 0.f, 0.f, -1.f, (float)btSector, 0, 0);
      if (btSector > 3) { teamScore[1] = 0; matchOver = 1; }
    }
    if (!matchOver) teamScore[1] = 4 - btSector; // the defenders' score shows the sectors still standing
    return;
  }
  if (cq) { // tickets bleed from the side holding fewer points: one per point of difference, every four seconds
    if (domTick >= 4.f) {
      domTick -= 4.f;
      int held[2] = { 0, 0 };
      for (int k = 0; k < nFL; k++) if (FL[k].owner >= 0) held[FL[k].owner]++;
      for (int t = 0; t < 2; t++) { int diff = held[1 - t] - held[t]; if (diff > 0) teamScore[t] -= diff; }
      for (int t = 0; t < 2; t++) if (teamScore[t] <= 0) { teamScore[t] = 0; matchOver = 1; }
    }
    return;
  }
  if (domTick >= 3.f) { // each held point scores once every three seconds
    domTick -= 3.f;
    for (int k = 0; k < 3; k++) if (FL[k].owner >= 0) teamScore[FL[k].owner]++;
    if (teamScore[0] >= scoreLimit || teamScore[1] >= scoreLimit) matchOver = 1;
  }
}
// a bot's choice of point: take what we don't hold, nearest first; sometimes guard one we do
static int botFlag(const Ent& b) {
  int best = -1; float bd = 1e9f;
  for (int k = 0; k < nFL; k++) {
    if (gameMode == GM_BT) { if (BT_SEC[k] != btSector) continue; } // attack or defend the active sector, held or not
    else if (FL[k].owner == b.team && FL[k].prog * (b.team ? 1.f : -1.f) >= 1.f) continue;
    float d = (FL[k].x - b.x) * (FL[k].x - b.x) + (FL[k].z - b.z) * (FL[k].z - b.z) + frand() * 120.f;
    if (d < bd) { bd = d; best = k; }
  }
  if (best < 0 || (gameMode != GM_BT && frand() < 0.2f)) best = (int)(rnd() % (unsigned)nFL);
  return best;
}


// ---------- objective modes: Kill Confirmed, Hardpoint, Search & Destroy, Capture the Flag, Sharpshooter, One in the Chamber ----------
static void snap(float x, float z, float* ox, float* oz) { int c = nearestFree(cellOf(x, z)); if (c < 0) { *ox = x; *oz = z; return; } *ox = cellX(c); *oz = cellZ(c); }
static void updateTags(float h) {
  if (gameMode != GM_KC || matchOver) return;
  for (int k = 0; k < MAXT; k++) {
    Tag& t = TG[k]; if (!t.on) continue;
    t.t -= h; if (t.t <= 0) { t.on = 0; continue; }
    for (int i = 0; i < ne; i++) {
      const Ent& e = E[i]; if (!e.alive) continue;
      float dx = e.x - t.x, dz = e.z - t.z, dy = e.y - t.y;
      if (dx * dx + dz * dz > 1.3f * 1.3f || absf(dy) > 1.6f) continue;
      t.on = 0;
      if (e.team != t.team) { teamScore[e.team]++; addScore(i, 100, SR_CONFIRM, 0); emit(EV_TAG, (float)i, 1, (float)t.team, t.x, t.y, t.z, 0); }
      else { addScore(i, 50, SR_DENY, 0); emit(EV_TAG, (float)i, 0, (float)t.team, t.x, t.y, t.z, 0); }
      if (teamScore[e.team] >= scoreLimit) matchOver = 1;
      break;
    }
  }
}
// Hardpoint: one zone at a time, moving every minute
static float hpX[5], hpZ[5], hpT = 0, hpTick = 0; static int hpN = 0, hpI = 0, hpState = -1;
static const float HP_R = 4.f;
static void initHP() {
  float x, z;
  hpN = 0;
  hpX[hpN] = FL[1].x; hpZ[hpN++] = FL[1].z;
  snap(0, 14, &x, &z); hpX[hpN] = x; hpZ[hpN++] = z;
  hpX[hpN] = FL[0].x; hpZ[hpN++] = FL[0].z;
  snap(0, -14, &x, &z); hpX[hpN] = x; hpZ[hpN++] = z;
  hpX[hpN] = FL[2].x; hpZ[hpN++] = FL[2].z;
  hpI = 0; hpT = 60.f; hpTick = 0; hpState = -1;
}
static int inHP(const Ent& e) { float dx = e.x - hpX[hpI], dz = e.z - hpZ[hpI]; return e.alive && e.y < 3.f && dx * dx + dz * dz < HP_R * HP_R; }
static void updateHP(float h) {
  if (gameMode != GM_HP || matchOver) return;
  hpT -= h;
  if (hpT <= 0) { hpI = (hpI + 1) % hpN; hpT = 60.f; hpTick = 0; emit(EV_HP, (float)hpI, hpX[hpI], hpZ[hpI], 0, 0, 0, 0); }
  int n[2] = { 0, 0 };
  for (int i = 0; i < ne; i++) if (inHP(E[i])) n[E[i].team]++;
  hpState = n[0] && n[1] ? 2 : (n[0] ? 0 : (n[1] ? 1 : -1));
  hpTick += h;
  if (hpTick >= 1.f) {
    hpTick -= 1.f;
    if (hpState == 0 || hpState == 1) {
      teamScore[hpState]++;
      for (int i = 0; i < ne; i++) if (inHP(E[i]) && E[i].team == hpState) addScore(i, 10, SR_HOLD, 0);
      if (teamScore[hpState] >= scoreLimit) matchOver = 1;
    }
  }
}
// Search & Destroy: rounds without respawns; attackers plant at A or B, defenders defuse
static struct { float sx[2], sz[2], bx, bz, timer, roundT, pause; int atk, round, state, carrier, site, planter, target; } SD;
static void startRound() {
  SD.atk = SD.round % 2 == 0 ? 0 : 1;
  int def = 1 - SD.atk; float sg = def == 0 ? -1.f : 1.f;
  float zA = mapId == 1 ? 9.f : 8.f;
  snap(sg * 14.f, zA, &SD.sx[0], &SD.sz[0]);
  snap(sg * 10.f, -13.f, &SD.sx[1], &SD.sz[1]);
  SD.state = 0; SD.timer = 0; SD.roundT = 120.f; SD.pause = 0; SD.site = -1; SD.planter = -1; SD.target = (int)(rnd() % 2);
  roundFreeze = 0;
  for (int k = 0; k < MAXN; k++) NA[k].on = 0;
  for (int k = 0; k < MAXZ; k++) ZN[k].on = 0;
  for (int k = 0; k < 4; k++) ST[k].on = 0;
  for (int k = 0; k < 2; k++) HL[k].on = 0;
  uavT[0] = uavT[1] = 0; cuavT[0] = cuavT[1] = 0;
  int cand[MAXE], nc = 0;
  for (int i = 0; i < ne; i++) {
    if (i == 0 && spectator) continue;
    respawn(i);
    if (E[i].team == SD.atk) cand[nc++] = i;
  }
  SD.carrier = nc ? cand[rnd() % nc] : -1;
  if (SD.carrier >= 0) { E[SD.carrier].carry = 2; SD.bx = E[SD.carrier].x; SD.bz = E[SD.carrier].z; }
  emit(EV_ROUND, (float)SD.round, (float)SD.atk, (float)SD.carrier, -1.f, 0, 0, 0);
}
static void endRound(int winner, int reason) {
  if (SD.state == 2) return;
  teamScore[winner]++;
  emit(EV_ROUND, (float)SD.round, (float)SD.atk, (float)SD.carrier, (float)winner, (float)reason, 0, 0);
  if (teamScore[winner] >= scoreLimit) { matchOver = 1; return; }
  SD.state = 2; SD.pause = 4.f; roundFreeze = 1;
}
static void bombDrop(int i) {
  if (gameMode != GM_SND || SD.carrier != i) return;
  SD.carrier = -1; SD.bx = E[i].x; SD.bz = E[i].z; E[i].carry = 0;
  emit(EV_BOMB, 3.f, (float)i, -1.f, SD.bx, SD.bz, 0, 0);
}
static void updateSnd(float h) {
  if (gameMode != GM_SND || matchOver) return;
  if (SD.state == 2) { SD.pause -= h; if (SD.pause <= 0) { SD.round++; startRound(); } return; }
  int alive[2] = { 0, 0 };
  for (int i = 0; i < ne; i++) if (E[i].alive) alive[E[i].team]++;
  if (SD.carrier >= 0) { SD.bx = E[SD.carrier].x; SD.bz = E[SD.carrier].z; }
  else if (SD.state == 0) { // a dropped bomb is picked up by any attacker who walks over it
    for (int i = 0; i < ne; i++) { const Ent& e = E[i]; if (!e.alive || e.team != SD.atk) continue; float dx = e.x - SD.bx, dz = e.z - SD.bz; if (dx * dx + dz * dz < 1.2f * 1.2f) { SD.carrier = i; E[i].carry = 2; emit(EV_BOMB, 4.f, (float)i, -1.f, SD.bx, SD.bz, 0, 0); break; } }
  }
  // planting and defusing are held actions
  for (int i = 0; i < ne; i++) {
    Ent& e = E[i];
    if (!e.alive || !e.use) { e.useT = 0; continue; }
    if (SD.state == 0 && i == SD.carrier) {
      int site = -1;
      for (int k = 0; k < 2; k++) { float dx = e.x - SD.sx[k], dz = e.z - SD.sz[k]; if (dx * dx + dz * dz < 2.4f * 2.4f) site = k; }
      if (site < 0) { e.useT = 0; continue; }
      e.useT += h;
      if (e.useT >= 4.f) {
        e.useT = 0; e.carry = 0; SD.carrier = -1; SD.state = 1; SD.site = site; SD.planter = i; SD.timer = 40.f; SD.bx = e.x; SD.bz = e.z;
        addScore(i, 300, SR_PLANT, 0); emit(EV_BOMB, 1.f, (float)i, (float)site, SD.bx, SD.bz, 0, 0);
      }
    } else if (SD.state == 1 && e.team != SD.atk) {
      float dx = e.x - SD.bx, dz = e.z - SD.bz;
      if (dx * dx + dz * dz > 1.8f * 1.8f) { e.useT = 0; continue; }
      e.useT += h;
      if (e.useT >= 6.f) { e.useT = 0; addScore(i, 300, SR_DEFUSE, 0); emit(EV_BOMB, 2.f, (float)i, (float)SD.site, SD.bx, SD.bz, 0, 0); SD.state = 3; endRound(1 - SD.atk, 2); return; }
    } else e.useT = 0;
  }
  if (SD.state == 1) {
    SD.timer -= h;
    if (SD.timer <= 0) {
      SD.state = 3;
      blast(SD.bx, 0.4f, SD.bz, SD.planter >= 0 ? SD.planter : 0, 11.f, 600.f, SRC_STREAK | (KS_AIR << 2), 3.f);
      emit(EV_BOMB, 5.f, (float)SD.planter, (float)SD.site, SD.bx, SD.bz, 0, 0);
      endRound(SD.atk, 1); return;
    }
  } else {
    SD.roundT -= h;
    if (SD.roundT <= 0) { endRound(1 - SD.atk, 3); return; }
  }
  if (alive[SD.atk] == 0 && SD.state != 1 && !(spectator && SD.atk == 0 && alive[0] == 0 && ne <= 1)) { endRound(1 - SD.atk, 0); return; }
  if (alive[1 - SD.atk] == 0) { endRound(SD.atk, 0); return; }
}
// Capture the Flag
static struct { float hx, hz, x, z, dropT, retT; int state, carrier; } CF[2];
static float ctfStall = 0.f; // seconds both flags have been out at once (reset every match)
static void initCtf() {
  ctfStall = 0.f;
  for (int t = 0; t < 2; t++) { snap(t == 0 ? -17.f : 17.f, 0.f, &CF[t].hx, &CF[t].hz); CF[t].x = CF[t].hx; CF[t].z = CF[t].hz; CF[t].state = 0; CF[t].carrier = -1; CF[t].dropT = 0; }
}
static void ctfDrop(int i) {
  for (int t = 0; t < 2; t++) if (CF[t].state == 1 && CF[t].carrier == i) {
    CF[t].state = 2; CF[t].carrier = -1; CF[t].dropT = 20.f; CF[t].x = E[i].x; CF[t].z = E[i].z; E[i].carry = 0;
    emit(EV_CTF, (float)t, 4.f, (float)i, 0, 0, 0, 0);
  }
}
static void updateCtf(float h) {
  if (gameMode != GM_CTF || matchOver) return;
  for (int t = 0; t < 2; t++) {
    auto& f = CF[t];
    if (f.state == 1) { f.x = E[f.carrier].x; f.z = E[f.carrier].z; }
    if (f.state == 2) { f.dropT -= h; if (f.dropT <= 0) { f.state = 0; f.x = f.hx; f.z = f.hz; emit(EV_CTF, (float)t, 2.f, -1.f, 0, 0, 0, 0); } }
    int guard = 0;
    for (int i = 0; i < ne; i++) {
      Ent& e = E[i]; if (!e.alive || f.state == 1) continue;
      float dx = e.x - f.x, dz = e.z - f.z;
      if (dx * dx + dz * dz > 1.4f * 1.4f || e.y > 2.5f) continue;
      if (e.team != t && e.carry == 0) { f.state = 1; f.carrier = i; e.carry = 1; emit(EV_CTF, (float)t, 1.f, (float)i, 0, 0, 0, 0); break; }
      if (e.team == t && f.state == 2) { // returning a dropped flag takes a moment on top of it
        guard = 1; f.retT += h;
        if (f.retT >= 1.5f) { f.state = 0; f.x = f.hx; f.z = f.hz; f.retT = 0; addScore(i, 100, SR_FLAGRET, 0); emit(EV_CTF, (float)t, 2.f, (float)i, 0, 0, 0, 0); break; }
      }
    }
    if (!guard) f.retT = 0;
  }
  // both flags out for a while is a stalemate: after 25 s either carrier may score at home anyway
  if (CF[0].state == 1 && CF[1].state == 1) ctfStall += h; else ctfStall = 0.f;
  for (int T = 0; T < 2; T++) {
    auto& en = CF[1 - T];
    if (en.state != 1 || (CF[T].state == 1 && ctfStall < 25.f)) continue; // can score unless our own flag is being carried off
    Ent& c = E[en.carrier];
    float dx = c.x - CF[T].hx, dz = c.z - CF[T].hz;
    if (dx * dx + dz * dz > 2.2f * 2.2f) continue;
    teamScore[T]++; addScore(en.carrier, 300, SR_FLAGCAP, 0); emit(EV_CTF, (float)(1 - T), 3.f, (float)en.carrier, 0, 0, 0, 0);
    c.carry = 0; en.state = 0; en.carrier = -1; en.x = en.hx; en.z = en.hz;
    if (CF[T].state == 1) { E[CF[T].carrier].carry = 0; CF[T].state = 0; CF[T].carrier = -1; CF[T].x = CF[T].hx; CF[T].z = CF[T].hz; emit(EV_CTF, (float)T, 2.f, -1.f, 0, 0, 0, 0); } // ours goes home too
    ctfStall = 0.f;
    if (teamScore[T] >= scoreLimit) matchOver = 1;
  }
}
// Sharpshooter: everyone carries the same weapon, which changes every 45 seconds
static float sharpT = 45.f;
static void updateSharp(float h) {
  if (gameMode != GM_SHARP || matchOver) return;
  sharpT -= h;
  if (sharpT > 0) return;
  sharpT = 45.f;
  int cur = 0; for (int k = 0; k < 6; k++) if (SHARP_POOL[k] == sharpW) cur = k;
  int nw = (int)(rnd() % 5); if (nw >= cur) nw++;
  sharpW = SHARP_POOL[nw];
  for (int i = 0; i < ne; i++) {
    Ent& e = E[i]; if (!e.alive) continue;
    modeWeapons(e); derive(e); e.slot = 0; e.mag = e.mcap[0]; e.magOther = e.mcap[1]; e.reloadT = 0; e.switchT = 0.45f;
  }
  emit(EV_SHARP, (float)sharpW, 0, 0, 0, 0, 0, 0);
}
static int oitcLeft() { int n = 0; for (int i = 0; i < ne; i++) { if (i == 0 && spectator) continue; if (E[i].lives > 0) n++; } return n; }

// where a bot should go for the objective; returns false to roam

// ---------- Standoff, Siege and Holdout ----------
static inline int vi(int i);
static inline bool roundMode() { return gameMode == GM_SND || gameMode == GM_STAND || gameMode == GM_SIEGE || gameMode == GM_HOLD; }
static void clearField() {
  for (int k = 0; k < MAXN; k++) NA[k].on = 0;
  for (int k = 0; k < MAXZ; k++) ZN[k].on = 0;
  for (int k = 0; k < 4; k++) ST[k].on = 0;
  for (int k = 0; k < 2; k++) HL[k].on = 0;
  uavT[0] = uavT[1] = 0; cuavT[0] = cuavT[1] = 0;
}
// Standoff: two on two, one life a round, everyone carries the same random kit. After 40 s a zone opens in the middle;
// holding it alone for 3 s takes the round. At 60 s the side with more health left wins it.
static const int STAND_POOL[8] = { W_CARBINE, W_SMG, W_SHOTGUN, W_DMR, W_BURST, W_LMG, W_REVOLVER, W_SNIPER };
static struct { float zx, zz, t, pause, cap; int round, state, capTeam; } RD; // state 0 fighting, 1 zone open, 2 between rounds
static void standStart() {
  standW = STAND_POOL[rnd() % 8]; standAtt = (1 << (rnd() % 7)) | (1 << (rnd() % 7));
  snap(0.f, 0.f, &RD.zx, &RD.zz); RD.t = 0; RD.state = 0; RD.cap = 0; RD.capTeam = -1; roundFreeze = 0;
  clearField();
  for (int i = 0; i < ne; i++) { if (i == 0 && spectator) continue; respawn(i); }
  emit(EV_MODE, 1.f, (float)RD.round, (float)standW, 0, 0, 0, 0);
}
static void standEnd(int winner, int reason) {
  if (RD.state == 2) return;
  if (winner >= 0) { teamScore[winner]++; for (int i = 0; i < ne; i++) if (E[i].alive && E[i].team == winner) addScore(i, 100, SR_ROUND, 1); }
  emit(EV_MODE, 3.f, (float)winner, (float)reason, (float)RD.round, 0, 0, 0);
  if (winner >= 0 && teamScore[winner] >= scoreLimit) { matchOver = 1; return; }
  RD.state = 2; RD.pause = 4.f; roundFreeze = 1;
}
static void updateStand(float h) {
  if (gameMode != GM_STAND || matchOver) return;
  if (RD.state == 2) { RD.pause -= h; if (RD.pause <= 0) { RD.round++; standStart(); } return; }
  int alive[2] = { 0, 0 }; float hp[2] = { 0, 0 };
  for (int i = 0; i < ne; i++) if (E[i].alive) { alive[E[i].team]++; hp[E[i].team] += E[i].health; }
  if (!alive[0] && !alive[1]) { standEnd(-1, 0); return; }
  if (!alive[0]) { standEnd(1, 0); return; }
  if (!alive[1]) { standEnd(0, 0); return; }
  RD.t += h;
  if (RD.state == 0 && RD.t >= 40.f) { RD.state = 1; emit(EV_MODE, 2.f, RD.zx, RD.zz, 0, 0, 0, 0); }
  if (RD.state == 1) {
    int in[2] = { 0, 0 };
    for (int i = 0; i < ne; i++) { const Ent& e = E[i]; if (!e.alive) continue; float dx = e.x - RD.zx, dz = e.z - RD.zz; if (dx * dx + dz * dz < 3.2f * 3.2f) in[e.team]++; }
    int t = in[0] && !in[1] ? 0 : in[1] && !in[0] ? 1 : -1;
    if (t >= 0) { if (RD.capTeam != t) { RD.capTeam = t; RD.cap = 0; } RD.cap += h; if (RD.cap >= 3.f) { standEnd(t, 1); return; } }
    else if (!in[0] && !in[1]) RD.cap = maxf(0.f, RD.cap - h);
  }
  if (RD.t >= 60.f) standEnd(hp[0] > hp[1] + 0.5f ? 0 : hp[1] > hp[0] + 0.5f ? 1 : -1, 2);
}
// Siege: the attackers take two zones in order on a shared pool of lives; the defenders hold until the clock runs out.
// Taking the first zone adds a minute. Sides swap each round.
static struct { float zx[2], zz[2], cap[2], t, pause; int round, atk, zone, state, lives[2]; } SG;
static int siegeLives() { return ne <= 8 ? 12 : ne <= 16 ? 25 : 40; }
static float siegeR() { return HALF > 40.f ? 7.f : 3.6f; }
static float siegeTime() { return HALF > 40.f ? 210.f : 120.f; }
static void siegeStart() {
  SG.atk = SG.round % 2; int def = 1 - SG.atk; float sg = def == 0 ? -1.f : 1.f;
  snap(sg * HALF * 0.30f, HALF * 0.22f, &SG.zx[0], &SG.zz[0]);
  snap(sg * HALF * 0.62f, -HALF * 0.25f, &SG.zx[1], &SG.zz[1]);
  SG.cap[0] = SG.cap[1] = 0; SG.zone = 0; SG.t = 0; SG.state = 0; SG.lives[0] = SG.lives[1] = siegeLives(); roundFreeze = 0;
  clearField();
  for (int i = 0; i < ne; i++) { if (i == 0 && spectator) continue; respawn(i); }
  emit(EV_MODE, 4.f, (float)SG.round, (float)SG.atk, 0, 0, 0, 0);
}
static void siegeEnd(int winner, int reason) {
  if (SG.state == 2) return;
  teamScore[winner]++;
  emit(EV_MODE, 6.f, (float)winner, (float)reason, (float)SG.round, (float)SG.atk, 0, 0);
  if (teamScore[winner] >= scoreLimit) { matchOver = 1; return; }
  SG.state = 2; SG.pause = 5.f; roundFreeze = 1;
}
static void siegeDeath(int v) {
  Ent& e = E[v]; if (SG.state == 2) return;
  if (SG.lives[e.team] > 0) { SG.lives[e.team]--; if (SG.lives[e.team] == 0) emit(EV_MODE, 7.f, (float)e.team, 0, 0, 0, 0, 0); }
  else e.respawnT = 1e9f;
}
static void updateSiege(float h) {
  if (gameMode != GM_SIEGE || matchOver) return;
  if (SG.state == 2) { SG.pause -= h; if (SG.pause <= 0) { SG.round++; siegeStart(); } return; }
  const int atk = SG.atk, def = 1 - atk;
  int alive[2] = { 0, 0 }; for (int i = 0; i < ne; i++) if (E[i].alive) alive[E[i].team]++;
  if (SG.lives[atk] == 0 && alive[atk] == 0) { siegeEnd(def, 0); return; }
  if (SG.lives[def] == 0 && alive[def] == 0) { siegeEnd(atk, 0); return; }
  SG.t += h;
  if (SG.t >= siegeTime()) { siegeEnd(def, 2); return; }
  const int k = SG.zone; const float R = siegeR();
  int inA = 0, inD = 0;
  for (int i = 0; i < ne; i++) { const Ent& e = E[i]; if (!e.alive) continue; float dx = e.x - SG.zx[k], dz = e.z - SG.zz[k]; if (dx * dx + dz * dz < R * R) (e.team == atk ? inA : inD)++; }
  if (inA && !inD) SG.cap[k] += h * minf(1.5f, 0.75f + 0.25f * inA) / 10.f;
  else if (!inA) SG.cap[k] = maxf(0.f, SG.cap[k] - h / 20.f);
  if (SG.cap[k] >= 1.f) {
    SG.cap[k] = 1.f;
    for (int i = 0; i < ne; i++) { const Ent& e = E[i]; if (!e.alive || e.team != atk) continue; float dx = e.x - SG.zx[k], dz = e.z - SG.zz[k]; if (dx * dx + dz * dz < R * R) addScore(i, 200, SR_CAPTURE, 0); }
    emit(EV_MODE, 5.f, (float)k, (float)atk, SG.zx[k], SG.zz[k], 0, 0);
    SG.zone++; SG.t -= 60.f;
    if (SG.zone >= 2) siegeEnd(atk, 1);
  }
}
// Holdout: your squad against ten waves. Each wave is bigger; heavies, marksmen and rushers mix in, and every fifth
// wave brings a boss. Between waves the fallen come back and everyone restocks. Lose the whole squad and it's over.
static const int HOLD_WAVES = 10;
static struct { int wave, state, boss, total; float t; } HO; // state 0 break, 1 fighting
static int holdBossIdx() { return HO.boss; }
static int holdWaveNo() { return HO.wave; }
static void holdInit() {
  HO.wave = 0; HO.state = 0; HO.t = 0; HO.boss = -1; HO.total = 0;
  for (int i = 0; i < ne; i++) if (E[i].team == 1) { E[i].alive = 0; E[i].benched = 1; E[i].respawnT = 1e9f; }
}
static void holdArm(Ent& e, int w, float hp) { e.wpn[0] = w; e.att[0] = 0; derive(e); e.slot = 0; e.mag = e.mcap[0]; e.health = hp * hpCap() / 100.f; }
static void holdWave() {
  HO.wave++; HO.state = 1; HO.t = 0; HO.boss = -1;
  int slots[MAXE], n = 0; for (int i = 0; i < ne; i++) if (E[i].team == 1) slots[n++] = i;
  int want = 2 + HO.wave + HO.wave / 3; if (want > n) want = n; // 3, 4, 6, 7, 8, 10 … 15 by wave ten
  for (int k = 0; k < want; k++) {
    Ent& e = E[slots[k]]; e.benched = 0; respawn(slots[k]);
    int r = (k + HO.wave) % 6;
    if (HO.wave % 5 == 0 && k == 0) { holdArm(e, W_LMG, 900.f + 100.f * HO.wave); HO.boss = slots[k]; }
    else if (r == 2 && HO.wave >= 2) holdArm(e, W_LMG, 220.f);
    else if (r == 3 && HO.wave >= 3) holdArm(e, W_DMR, 100.f);
    else if (r == 4) holdArm(e, W_SHOTGUN, 130.f);
    else if (r == 5) holdArm(e, W_SMG, 100.f);
  }
  HO.total = want;
  for (int i = 0; i < ne; i++) { // the squad: the fallen come back, the standing restock
    Ent& e = E[i]; if (e.team != 0 || (i == 0 && spectator)) continue;
    if (!e.alive) respawn(i);
    else { e.mag = e.mcap[e.slot]; e.magOther = e.mcap[1 - e.slot]; e.nades = e.lethal; e.health = hpCap(); }
  }
  emit(EV_MODE, 8.f, (float)HO.wave, (float)want, (float)(HO.boss >= 0 ? vi(HO.boss) : -1), 0, 0, 0);
}
static void updateHold(float h) {
  if (gameMode != GM_HOLD || matchOver) return;
  int a0 = 0, a1 = 0; for (int i = 0; i < ne; i++) if (E[i].alive) (E[i].team ? a1 : a0)++;
  if (a0 == 0 && !(spectator && ne > 1 && HO.wave == 0)) { teamScore[0] = HO.wave > 0 ? HO.wave - 1 : 0; teamScore[1] = 99; matchOver = 1; emit(EV_MODE, 11.f, (float)HO.wave, 0, 0, 0, 0, 0); return; }
  if (HO.state == 0) { HO.t += h; if (HO.t >= (HO.wave == 0 ? 6.f : 10.f)) holdWave(); teamScore[1] = 0; return; }
  teamScore[1] = a1;
  if (a1 == 0) {
    teamScore[0] = HO.wave;
    for (int i = 0; i < ne; i++) if (E[i].alive && E[i].team == 0) addScore(i, 100 + 25 * HO.wave, SR_ROUND, 1);
    emit(EV_MODE, 9.f, (float)HO.wave, 0, 0, 0, 0, 0);
    if (HO.wave >= HOLD_WAVES) { teamScore[1] = 0; matchOver = 1; return; }
    HO.state = 0; HO.t = 0;
  }
}
// objectives that rule scripts give each team's bots: walk to (attack) or hold near (defend) a spot, and an attack goal
// may name a breakable script prop to shoot at when no enemy is in sight
struct ScriptGoal { float x, z, r, w; int kind, box; bool on; };
static ScriptGoal SGL[2][4];
static bool scriptGoal(const Ent& b, float* gx, float* gz) {
  if (b.team < 0 || b.team > 1) return false;
  float tw = 0; for (int k = 0; k < 4; k++) if (SGL[b.team][k].on) tw += SGL[b.team][k].w;
  if (tw <= 0) return false;                       // no draw from the random stream unless the script set goals
  float r = frand(); if (r >= minf(0.95f, tw)) return false;
  float pick = frand() * tw;
  for (int k = 0; k < 4; k++) { const ScriptGoal& g = SGL[b.team][k]; if (!g.on) continue; pick -= g.w; if (pick > 0 && k < 3) continue;
    *gx = g.x + frange(-g.r, g.r); *gz = g.z + frange(-g.r, g.r); return true; }
  return false;
}
static bool modeGoal(int i, float* gx, float* gz) {
  Ent& b = E[i];
  if (scriptGoal(b, gx, gz)) return true;
  float r = frand();
  if (gameMode == GM_KC && r < 0.7f) {
    int best = -1; float bd = 30.f * 30.f;
    for (int k = 0; k < MAXT; k++) { if (!TG[k].on) continue; float d = (TG[k].x - b.x) * (TG[k].x - b.x) + (TG[k].z - b.z) * (TG[k].z - b.z); if (d < bd) { bd = d; best = k; } }
    if (best >= 0) { *gx = TG[best].x; *gz = TG[best].z; return true; }
  }
  if (gameMode == GM_STAND && RD.state == 1 && r < 0.7f) { *gx = RD.zx + frange(-2.f, 2.f); *gz = RD.zz + frange(-2.f, 2.f); return true; }
  if (gameMode == GM_SIEGE && SG.state < 2 && SG.zone < 2) {
    const int k = SG.zone; const float sp = siegeR() * (b.team == SG.atk ? 0.6f : 1.4f);
    if (r < (b.team == SG.atk ? 0.85f : 0.8f)) { *gx = SG.zx[k] + frange(-sp, sp); *gz = SG.zz[k] + frange(-sp, sp); return true; }
  }
  if (gameMode == GM_HOLD) {
    if (b.team == 1) { int best = -1; float bd = 1e18f; for (int j = 0; j < ne; j++) { if (!E[j].alive || E[j].team != 0) continue; float d = (E[j].x - b.x) * (E[j].x - b.x) + (E[j].z - b.z) * (E[j].z - b.z); if (d < bd) { bd = d; best = j; } }
      if (best >= 0) { *gx = E[best].x + frange(-3.f, 3.f); *gz = E[best].z + frange(-3.f, 3.f); return true; } }
    else if (E[0].alive && r < 0.6f) { *gx = E[0].x + frange(-5.f, 5.f); *gz = E[0].z + frange(-5.f, 5.f); return true; } // the squad sticks with you
  }
  if (gameMode == GM_HP && r < 0.78f) { *gx = hpX[hpI] + frange(-2.5f, 2.5f); *gz = hpZ[hpI] + frange(-2.5f, 2.5f); return true; }
  if (gameMode == GM_SND && SD.state < 2) {
    bool atk = b.team == SD.atk;
    if (SD.state == 1) { *gx = SD.bx + frange(-3.5f, 3.5f) * (atk ? 1.f : 0.3f); *gz = SD.bz + frange(-3.5f, 3.5f) * (atk ? 1.f : 0.3f); return true; }
    if (atk) {
      if (SD.carrier == i) { *gx = SD.sx[SD.target]; *gz = SD.sz[SD.target]; return true; }
      if (SD.carrier < 0 && r < 0.85f) { *gx = SD.bx; *gz = SD.bz; return true; }
      if (r < 0.75f) { *gx = SD.sx[SD.target] + frange(-5, 5); *gz = SD.sz[SD.target] + frange(-5, 5); return true; }
    } else if (r < 0.8f) { int k = i % 2; *gx = SD.sx[k] + frange(-6, 6); *gz = SD.sz[k] + frange(-6, 6); return true; }
  }
  if (gameMode == GM_CTF) {
    int own = b.team, en = 1 - own;
    if (b.carry == 1) { *gx = CF[own].hx; *gz = CF[own].hz; return true; }
    bool attacker = (i % 3) != 0;
    if (attacker) {
      if (CF[en].state == 1 && r < 0.85f) { const Ent& c = E[CF[en].carrier]; *gx = c.x + frange(-3, 3); *gz = c.z + frange(-3, 3); return true; } // escort our carrier
      *gx = CF[en].x; *gz = CF[en].z; return true;
    }
    if (CF[own].state == 1) { const Ent& c = E[CF[own].carrier]; *gx = c.x; *gz = c.z; return true; } // chase the thief
    *gx = CF[own].x + frange(-4, 4); *gz = CF[own].z + frange(-4, 4); return true;
  }
  return false;
}
static bool objectiveMode() { return gameMode == GM_KC || gameMode == GM_HP || gameMode == GM_SND || gameMode == GM_CTF; }

// ---------- squads on the large maps: bots move in fours behind a leader and ride in behind friendly armour ----------
// Squad 0 on your team is you and the first three infantry bots; they follow you while you live.
static int sqFollow = 0;
static bool squadMode() { return (gameMode == GM_CONQ || gameMode == GM_BT) && mapId >= 4; }
static int squadOf(int i, int* slot) {
  const int team = E[i].team; int rank = 0;
  for (int j = 0; j < i; j++) if (E[j].team == team && !(E[j].bot && tanker(j))) rank++;
  *slot = rank % 4; return rank / 4;
}
static int squadLeader(int i) {
  int sl; const int team = E[i].team, sq = squadOf(i, &sl); int rank = 0;
  for (int j = 0; j < ne; j++) {
    if (E[j].team != team || (E[j].bot && tanker(j))) continue;
    if (rank / 4 == sq && E[j].alive && !E[j].benched) return j;
    if (rank / 4 > sq) break;
    rank++;
  }
  return -1;
}
static bool squadGoal(Ent& b, float* gx, float* gz) {
  const int me = (int)(&b - E);
  if (!squadMode() || !b.bot || tanker(me) || b.vehP1) return false;
  int slot; squadOf(me, &slot);
  const int L = squadLeader(me); const Ent* l = L >= 0 ? &E[L] : nullptr;
  if (l && L != me && l->ordT > 0.f) { // the leader pinged a spot: go there and spread round it
    const float a = (float)slot * 2.1f, r = l->ordK ? 3.5f : 2.5f;
    *gx = l->ordX + cosf_(a) * r + frange(-1.f, 1.f); *gz = l->ordZ + sinf_(a) * r + frange(-1.f, 1.f); return true;
  }
  const float ax = l ? l->x : b.x, az = l ? l->z : b.z;
  // armour nearby: fall in behind it, spread across its back
  int tv = -1; float td = 32.f * 32.f;
  for (int v = 0; v < NVA; v++) {
    const Veh& t = VH[v]; if (t.type != 0 || t.driver < 0 || t.hp <= 0 || t.team != b.team) continue;
    float d2 = (t.x - ax) * (t.x - ax) + (t.z - az) * (t.z - az); if (d2 < td) { td = d2; tv = v; }
  }
  if (tv >= 0 && frand() < 0.75f) {
    const Veh& t = VH[tv]; const float fx = sinf_(t.yaw), fz = cosf_(t.yaw), off = ((float)slot - 1.5f) * 2.6f;
    *gx = t.x - fx * 7.5f + fz * off; *gz = t.z - fz * 7.5f - fx * off; return true;
  }
  if (!l || L == me) return false; // the leader plays the objective
  const float dx = l->x - b.x, dz = l->z - b.z;
  if (dx * dx + dz * dz > 10.f * 10.f || !l->bot) { // catch up: a loose wedge behind the leader
    float fl = sqrtf_(l->dx * l->dx + l->dz * l->dz) + 1e-4f, fx = l->dx / fl, fz = l->dz / fl, side = (slot & 1) ? 1.f : -1.f, back = 2.5f + 1.5f * (float)((slot + 1) / 2);
    *gx = l->x - fx * back + fz * side * 2.5f + frange(-1.f, 1.f); *gz = l->z - fz * back - fx * side * 2.5f + frange(-1.f, 1.f); return true;
  }
  if (l->sqx != 0.f || l->sqz != 0.f) { *gx = l->sqx + frange(-5.f, 5.f); *gz = l->sqz + frange(-5.f, 5.f); return true; } // same objective as the leader
  return false;
}
static bool squadSpawn(int i, float* sx, float* sz) {
  if (!squadMode() || !E[i].bot || tanker(i)) return false;
  const int L = squadLeader(i); if (L < 0 || L == i) return false;
  const Ent& l = E[L];
  if (l.vehP1 || l.climb || l.health < hpCap() * 0.8f || (l.bot && l.mode == M_ENGAGE)) return false;
  for (int j = 0; j < ne; j++) if (E[j].alive && foe(i, j) && (E[j].x - l.x) * (E[j].x - l.x) + (E[j].z - l.z) * (E[j].z - l.z) < 28.f * 28.f) return false;
  if (gameMode == GM_BT) { // attackers never deploy past the line they are fighting for
    for (int k = 0; k < nFL; k++) if (BT_SEC[k] == btSector && (FL[k].x - l.x) * (FL[k].x - l.x) + (FL[k].z - l.z) * (FL[k].z - l.z) < (FLAG_R + 6.f) * (FLAG_R + 6.f)) return false;
  }
  float fl = sqrtf_(l.dx * l.dx + l.dz * l.dz) + 1e-4f;
  int c = nearestFree(cellOf(l.x - l.dx / fl * 2.5f + frange(-1.5f, 1.5f), l.z - l.dz / fl * 2.5f + frange(-1.5f, 1.5f)));
  if (c < 0) return false;
  *sx = cellX(c); *sz = cellZ(c); return true;
}
static bool squadStray(const Ent& b) { // a hunting squadmate who has drifted far from the leader gives up the chase and regroups
  const int me = (int)(&b - E); if (!squadMode() || !b.bot || tanker(me)) return false;
  const int L = squadLeader(me); if (L < 0 || L == me) return false;
  const float dx = E[L].x - b.x, dz = E[L].z - b.z; return dx * dx + dz * dz > (E[L].bot ? 30.f : 22.f) * (E[L].bot ? 30.f : 22.f);
}
static void pickPatrolGoal0(Ent& b, float* gx, float* gz);
static void pickPatrolGoal(Ent& b, float* gx, float* gz) {
  sqFollow = 0;
  if (!squadMode() && b.bot && E[0].alive && !E[0].bot && E[0].ordT > 0.f && b.team == E[0].team && (int)(&b - E) != 0) {
    const float dx = b.x - E[0].x, dz = b.z - E[0].z;
    if (dx * dx + dz * dz < 30.f * 30.f || (dx * dx + dz * dz < 60.f * 60.f && (b.x - E[0].ordX) * (b.x - E[0].ordX) + (b.z - E[0].ordZ) * (b.z - E[0].ordZ) < 12.f * 12.f)) {
      sqFollow = 1; int c = nearestFree(cellOf(E[0].ordX + frange(-3.f, 3.f), E[0].ordZ + frange(-3.f, 3.f))); if (c >= 0) { *gx = cellX(c); *gz = cellZ(c); return; }
    }
  }
  if (squadGoal(b, gx, gz)) { sqFollow = 1; int c = nearestFree(cellOf(*gx, *gz)); if (c >= 0) { *gx = cellX(c); *gz = cellZ(c); } return; }
  pickPatrolGoal0(b, gx, gz); b.sqx = *gx; b.sqz = *gz;
}
static void pickPatrolGoal0(Ent& b, float* gx, float* gz) {
  { // tankers walk to the nearest empty, intact friendly tank
    const int me = (int)(&b - E);
    if (tanker(me) && !b.vehP1) {
      int best = -1; float bd = 150.f * 150.f;
      for (int v = 0; v < NVA; v++) {
        if (VH[v].type != 0 || VH[v].driver >= 0 || VH[v].hp <= 0 || (!ffaMode() && VH[v].team != b.team)) continue;
        float dx = VH[v].x - b.x, dz = VH[v].z - b.z, d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = v; }
      }
      if (best >= 0) { int c = nearestFree(cellOf(VH[best].x, VH[best].z)); if (c >= 0) { *gx = cellX(c); *gz = cellZ(c); return; } }
    }
  }
  if (modeGoal((int)(&b - E), gx, gz)) { int c = nearestFree(cellOf(*gx, *gz)); if (c >= 0) { *gx = cellX(c); *gz = cellZ(c); } return; }
  if ((gameMode == GM_DOM || gameMode == GM_CONQ || gameMode == GM_BT) && frand() < 0.8f) {
    int k = botFlag(b); const float jr = gameMode == GM_DOM ? 2.6f : FLAG_R * 0.8f;
    for (int t = 0; t < 12; t++) {
      float x = FL[k].x + frange(-jr, jr), z = FL[k].z + frange(-jr, jr);
      if (!blocked[cellOf(x, z)]) { *gx = x; *gz = z; return; }
    }
  }
  for (int k = 0; k < 40; k++) {
    float x = frange(-HALF + 1.5f, HALF - 1.5f), z = frange(-HALF + 1.5f, HALF - 1.5f);
    // lean toward the enemy half so fights happen
    if (!ffaMode() && frand() < 0.55f) x = (b.team == 0 ? 1.f : -1.f) * frange(-4.f, HALF - 3.f);
    if (!blocked[cellOf(x, z)]) { *gx = x; *gz = z; return; }
  }
  *gx = 0; *gz = 0;
}

// ---------- rooftop perches: a bot climbs a ladder or drainpipe, holds a spot on the roof, then climbs back down ----------
static float topUnder(float x, float z) { // the highest surface under a point
  float t = 0.f;
  for (int i = 0; i < nb; i++) { const Box& b = boxes[i]; if (x > b.x0 + 0.15f && x < b.x1 - 0.15f && z > b.z0 + 0.15f && z < b.z1 - 0.15f && b.y1 > t && b.y1 < 30.f) t = b.y1; }
  return t;
}
static bool perchMode() { return gameMode == GM_TDM || gameMode == GM_FFA || gameMode == GM_SHARP; }
static void maybePerch(Ent& b) {
  if (!perchMode() || b.perch || nld == 0) return;
  int wid = b.wpn[0];
  float p = wid == W_SNIPER || wid == W_DMR ? 0.3f : wid == W_LMG ? 0.12f : 0.04f;
  if (frand() >= p) return;
  int k = (int)(rnd() % (unsigned)nld);
  const Ladder& L = LD[k];
  float fx = L.x + L.nx * 0.6f, fz = L.z + L.nz * 0.6f;
  if ((fx - b.x) * (fx - b.x) + (fz - b.z) * (fz - b.z) > 34.f * 34.f) return;
  for (int j = 0; j < ne; j++) if (&E[j] != &b && E[j].alive && E[j].perch && E[j].perchL == k) return; // one bot per ladder
  // the spot: as far onto the roof as the roof goes, up to 2 m in
  float px = 0, pz = 0; bool ok = false;
  for (float d = 2.0f; d >= 0.69f; d -= 0.4f) {
    px = L.x - L.nx * d; pz = L.z - L.nz * d;
    if (absf(topUnder(px, pz) - L.top) < 0.15f) { ok = true; break; }
  }
  if (!ok) return;
  b.perch = 1; b.perchL = k; b.perchX = px; b.perchZ = pz; b.perchT = 22.f; b.replanT = 0;
}
// overrides the wish direction while perching; returns true while the perch owns movement
static bool perchMove(Ent& b, float dt, float* wx, float* wz) {
  if (!b.perch) return false;
  const Ladder& L = LD[b.perchL];
  b.perchT -= dt;
  switch (b.perch) {
  case 1: { // walking to the foot (followPath steers; see pickPatrolGoal)
    float fx = L.x + L.nx * 0.42f, fz = L.z + L.nz * 0.42f, d2 = (fx - b.x) * (fx - b.x) + (fz - b.z) * (fz - b.z);
    if (b.perchT <= 0) { b.perch = 0; return false; }
    if (d2 < 0.7f * 0.7f && b.ground && b.mantleT <= 0 && b.stance == 0 && b.slideT <= 0) {
      b.climb = b.perchL + 1; b.vx = b.vy = b.vz = 0; b.perch = 2; b.perchT = 12.f; b.botCrouch = 0;
    } else return false;
  } // fall through: start climbing this tick
  case 2:
    if (b.climb) { *wx = -L.nx; *wz = -L.nz; return true; }
    if (b.mantleT > 0) { *wx = *wz = 0; return true; }
    if (b.y > L.top - 0.3f) { b.perch = 3; b.perchT = 4.f; }
    else { b.perch = 0; return false; }
    // fall through
  case 3: {
    float dx = b.perchX - b.x, dz = b.perchZ - b.z, d = sqrtf_(dx * dx + dz * dz);
    if (d < 0.3f || b.perchT <= 0) { b.perch = 4; b.perchT = frange(8.f, 16.f); *wx = *wz = 0; return true; }
    *wx = dx / d; *wz = dz / d; return true;
  }
  case 4:
    *wx = *wz = 0;
    if (b.y < L.top - 0.5f) { b.perch = 0; return false; } // knocked off
    if ((b.perchT <= 0 && (b.mode != M_ENGAGE || b.perchT < -6.f)) || b.health < 55.f) { b.perch = 5; b.perchT = 5.f; b.botCrouch = 0; }
    return true;
  case 5: {
    if (b.y < L.top - 0.5f) { b.perch = 0; return false; }
    float ex = L.x - L.nx * 0.35f, ez = L.z - L.nz * 0.35f, dx = ex - b.x, dz = ez - b.z, d = sqrtf_(dx * dx + dz * dz);
    if (d < 0.35f || b.perchT <= 0) { b.climb = b.perchL + 1; b.vx = b.vy = b.vz = 0; b.stance = 0; b.perch = 6; b.perchT = 10.f; *wx = L.nx; *wz = L.nz; return true; }
    *wx = dx / d; *wz = dz / d; return true;
  }
  case 6:
    if (b.climb) { *wx = L.nx; *wz = L.nz; return true; }
    b.perch = 0; b.replanT = 0; return false;
  }
  return false;
}

static void followPath(Ent& b, float* owx, float* owz) {
  float wx = 0, wz = 0;
  if (b.replanT <= 0 || (b.pathI >= b.pathLen && b.mode == M_PATROL)) {
    float gx, gz;
    if (b.mode == M_PATROL && !b.perch) maybePerch(b);
    if (b.perch == 1) { const Ladder& L = LD[b.perchL]; gx = L.x + L.nx * 0.6f; gz = L.z + L.nz * 0.6f; }
    else if (b.mode == M_HUNT) { gx = b.lastX; gz = b.lastZ; }
    else pickPatrolGoal(b, &gx, &gz);
    // a bot pressed into a blocked cell (against a wall, on a prop's edge) plans from the nearest open one
    int sc = cellOf(b.x, b.z), gc = cellOf(gx, gz);
    if (blocked[sc]) { int f = nearestFree(sc); if (f >= 0) sc = f; }
    if (blocked[gc]) { int f = nearestFree(gc); if (f >= 0) gc = f; }
    b.pathLen = findPath(sc, gc, b.path, MAXP);
    b.pathI = 0;
    b.replanT = b.mode == M_HUNT ? 1.f : (b.pathLen ? (objectiveMode() ? frange(1.6f, 2.6f) : sqFollow ? frange(1.8f, 2.8f) : frange(5.f, 8.f)) : 0.3f);
    sqFollow = 0;
  }
  // skip waypoints we can already walk straight to
  for (int k = 0; k < 3 && b.pathI + 1 < b.pathLen; k++) {
    if (lineWalk(b.x, b.z, cellX(b.path[b.pathI + 1]), cellZ(b.path[b.pathI + 1]))) b.pathI++;
    else break;
  }
  if (b.pathI < b.pathLen) {
    float px = cellX(b.path[b.pathI]) - b.x, pz = cellZ(b.path[b.pathI]) - b.z, pl = sqrtf_(px * px + pz * pz);
    if (pl < 0.55f) b.pathI++;
    if (pl > 1e-4f) { wx = px / pl; wz = pz / pl; }
  }
  *owx = wx; *owz = wz;
}
static float boxMaxHp(int kind) {
  if (kind == K_BARRICADE) return 260.f;
  if (mapId < 4) return 0.f;
  switch (kind) { case 15: return 120.f; case 1: return 160.f; case 16: return 320.f; case K_WOODPILE: return 380.f; case K_SANDBAG: return 520.f; case 3: return 600.f; case K_RUIN: return 800.f; }
  return 0.f;
}
static inline bool softCover(int kind) { return kind == 15 || kind == 1 || kind == 16 || kind == K_WOODPILE || kind == K_BARRICADE; }
// staged damage: intact (0), damaged (1), wrecked (2), gone (3). Gone drops the box out of the world and reopens its cells.
static void damageBox(int i, float dmg, float x, float y, float z) {
  if (i < 0 || i >= nb || bhp[i] <= 0) return;
  const float mx = boxes[i].kind == K_SCRIPT ? scriptMax[i] : boxMaxHp(boxes[i].kind); if (mx <= 0) return;
  if (boxes[i].kind == K_SCRIPT && scriptTeam[i] >= 0 && dmgTeam == scriptTeam[i]) return; // a team doesn't wear down its own prop
  float before = bhp[i]; bhp[i] -= dmg;
  const float a = mx * 2.f / 3.f, b3 = mx / 3.f;
  int sb = before > a ? 0 : (before > b3 ? 1 : 2), sa = bhp[i] > a ? 0 : (bhp[i] > b3 ? 1 : (bhp[i] > 0 ? 2 : 3));
  if (sa != sb) emit(EV_BREAK, (float)i, (float)sa, x, y, z, (float)boxes[i].kind, 0);
  if (bhp[i] <= 0) {
    const Box bx = boxes[i];
    boxes[i].y0 = -60.f; boxes[i].y1 = -59.f;
    float* o = boxOut + i * 7; o[1] = -60.f; o[4] = -59.f;
    buildNavCells((int)(bx.x0 + HALF) - 3, (int)(bx.x1 + HALF) + 3, (int)(bx.z0 + HALF) - 3, (int)(bx.z1 + HALF) + 3);
  }
}
// explosions and shells: everything destructible in the radius, falling off with distance; light cover goes first
static void structDamage(float x, float z, float radius, float dmg) {
  for (int i = 0; i < nb; i++) {
    if (bhp[i] <= 0) continue;
    const Box& b = boxes[i]; float qx = clampf(x, b.x0, b.x1), qz = clampf(z, b.z0, b.z1), d = sqrtf_((x - qx) * (x - qx) + (z - qz) * (z - qz));
    if (d >= radius) continue;
    const float k = b.kind == K_BARRICADE ? 2.f : softCover(b.kind) ? 1.6f : 1.f;
    damageBox(i, dmg * k * (1.f - d / radius), qx, 0.6f, qz);
  }
}
// tanks roll through light cover; jeeps only through hay, crates and barricades
static void crushAhead(float x, float z, float yaw, int type) {
  const float fx = sinf_(yaw), fz = cosf_(yaw), reach = type ? 2.1f : 3.4f, half = type ? 0.9f : 1.3f;
  for (int i = 0; i < nb; i++) {
    if (bhp[i] <= 0) continue;
    const int k = boxes[i].kind;
    if (!(k == 15 || k == 1 || k == K_BARRICADE || (type == 0 && (k == 16 || k == K_WOODPILE || k == K_SANDBAG)))) continue;
    const Box& b = boxes[i];
    for (int p = 0; p < 3; p++) { // nose corners and centre
      const float s = (p - 1) * half, px = x + fx * reach + fz * s, pz = z + fz * reach - fx * s;
      if (px > b.x0 - 0.2f && px < b.x1 + 0.2f && pz > b.z0 - 0.2f && pz < b.z1 + 0.2f) { damageBox(i, 1e6f, px, 0.8f, pz); break; }
    }
  }
}
// knife: a lunge at whoever is right in front
static void doMelee(int i) {
  Ent& a = E[i];
  if (!a.alive || a.meleeCD > 0 || matchOver || roundFreeze || a.mantleT > 0 || a.hang) return;
  a.meleeCD = 0.9f;
  int best = -1; float bd = 2.1f;
  float fl = sqrtf_(a.dx * a.dx + a.dz * a.dz) + 1e-5f;
  for (int j = 0; j < ne; j++) {
    if (!E[j].alive || !foe(i, j)) continue;
    float dx = E[j].x - a.x, dz = E[j].z - a.z, d = sqrtf_(dx * dx + dz * dz);
    if (d > bd || absf(E[j].y - a.y) > 1.2f) continue;
    if ((dx * a.dx + dz * a.dz) / (fl * (d + 1e-5f)) < 0.45f && d > 0.8f) continue;
    best = j; bd = d;
  }
  emit(EV_MELEE, (float)i, (float)best, 0, 0, 0, 0, 0);
  if (best < 0) { // no one in reach: chop at a barricade in front
    float px = a.x + a.dx / fl * 0.8f, pz = a.z + a.dz / fl * 0.8f;
    for (int k = 0; k < nb; k++) { const Box& b = boxes[k]; if (b.kind == K_BARRICADE && bhp[k] > 0 && px > b.x0 - 0.4f && px < b.x1 + 0.4f && pz > b.z0 - 0.4f && pz < b.z1 + 0.4f) { damageBox(k, 130.f, px, eyeY(a) - 0.6f, pz); break; } }
  }
  if (best >= 0) {
    float dx = E[best].x - a.x, dz = E[best].z - a.z, d = sqrtf_(dx * dx + dz * dz) + 1e-5f;
    a.vx += dx / d * 3.f; a.vz += dz / d * 3.f; // lunge
    applyDamage(best, 200.f, i, SRC_BODY | (W_MELEE << 2));
  }
}
// a bot with a rocket launcher that sees an enemy tank within 75 m stops, switches to the launcher and fires until the
// tank is gone or out of sight; then it goes back to its rifle
static bool antiTank(int i, float dt) {
  Ent& b = E[i];
  if (b.wpn[1] != W_LAUNCHER) return false;
  const float ex = b.x, ey = eyeY(b), ez = b.z;
  int best = -1; float bd = 75.f * 75.f;
  for (int v = 0; v < NVA; v++) {
    if (VH[v].hp <= 0 || VH[v].driver < 0 || (!ffaMode() && VH[v].team == b.team)) continue;
    float dx = VH[v].x - ex, dz = VH[v].z - ez, d2 = dx * dx + dz * dz; if (d2 >= bd) continue;
    float dy = 1.2f - ey, d = sqrtf_(d2 + dy * dy) + 1e-4f;
    if (rayWorld(ex, ey, ez, dx / d, dy / d, dz / d, d) < d - 2.5f) continue;
    bd = d2; best = v;
  }
  if (best < 0) { if (b.slot == 1 && b.switchT <= 0) switchSlot(b, 0); return false; }
  const Veh& t = VH[best];
  float dx = t.x - ex, dy = 1.1f - ey, dz = t.z - ez, d = sqrtf_(dx * dx + dy * dy + dz * dz) + 1e-4f;
  dy += d * d * 0.0006f; // a little lift for the rocket's drop at range
  const float err = 0.025f * diffAim;
  dx += frange(-err, err) * d; dy += frange(-err, err) * d * 0.5f; dz += frange(-err, err) * d;
  float l = sqrtf_(dx * dx + dy * dy + dz * dz) + 1e-4f;
  b.dx = dx / l; b.dy = dy / l; b.dz = dz / l; b.wx = b.wz = 0; b.botCrouch = 1;
  if (b.slot != 1) { if (b.switchT <= 0) switchSlot(b, 1); b.reactT = 0.5f + frand() * 0.5f; return true; }
  if (b.mag <= 0) { b.reload = 1; return true; }
  if (b.switchT > 0 || b.reloadT > 0) return true;
  if (b.reactT <= 0) { b.fire = 1; b.reactT = 1.0f + frand() * 0.8f; }
  return true;
}
// the attack-goal prop a bot can see from where it stands (index into boxes, or -1), and how far it is
static int propInView(const Ent& b, float maxD, float* dist) {
  if (b.team < 0 || b.team > 1) return -1;
  for (int k = 0; k < 4; k++) {
    const ScriptGoal& g = SGL[b.team][k]; if (!g.on || g.kind != 0 || g.box < 0 || g.box >= nb || bhp[g.box] <= 0) continue;
    const Box& bx = boxes[g.box]; const float cx = (bx.x0 + bx.x1) * 0.5f, cy = (bx.y0 + bx.y1) * 0.5f, cz = (bx.z0 + bx.z1) * 0.5f, ey = eyeY(b);
    float ax = cx - b.x, ay = cy - ey, az = cz - b.z, al = sqrtf_(ax * ax + ay * ay + az * az); if (al > maxD || al < 0.5f) continue;
    ax /= al; ay /= al; az /= al; float t0, t1;
    if (!raySpan(b.x, ey, b.z, ax, ay, az, bx, al + 1.f, &t0, &t1) || rayWorld(b.x, ey, b.z, ax, ay, az, al + 1.f) < t0 - 0.05f) continue;
    *dist = al; return g.box;
  }
  return -1;
}
// while fighting, an attacker close to the objective may go for it instead: every third bot (the sappers) whenever it is
// in reach, the others only when their enemy is a good way further off than the prop
static bool preferProp(int i) {
  const Ent& b = E[i]; if (b.target < 0 || !E[b.target].alive) return false;
  float pd; if (propInView(b, 14.f, &pd) < 0) return false;
  if (i % 3 == 0) return true;
  const Ent& t = E[b.target]; const float td = sqrtf_((t.x - b.x) * (t.x - b.x) + (t.z - b.z) * (t.z - b.z));
  return td > pd + 10.f;
}
// a bot with nobody to fight shoots the script prop its team is told to attack, when it can see it and is near enough
static bool propAim(int i, float dt) {
  Ent& b = E[i]; if (b.team < 0 || b.team > 1 || matchOver) return false;
  for (int k = 0; k < 4; k++) {
    const ScriptGoal& g = SGL[b.team][k]; if (!g.on || g.kind != 0 || g.box < 0 || g.box >= nb || bhp[g.box] <= 0) continue;
    const Box& bx = boxes[g.box];
    const float cx = (bx.x0 + bx.x1) * 0.5f, cy = (bx.y0 + bx.y1) * 0.5f, cz = (bx.z0 + bx.z1) * 0.5f, ey = eyeY(b);
    float ax = cx - b.x, ay = cy - ey, az = cz - b.z, al = sqrtf_(ax * ax + ay * ay + az * az);
    if (al > 22.f || al < 0.5f) continue;
    ax /= al; ay /= al; az /= al;
    float t0, t1; if (!raySpan(b.x, ey, b.z, ax, ay, az, bx, al + 1.f, &t0, &t1)) continue;
    if (rayWorld(b.x, ey, b.z, ax, ay, az, al + 1.f) < t0 - 0.05f) continue; // something else is in the way
    const float kk = minf(1.f, dt * 6.f);
    b.dx += (ax - b.dx) * kk; b.dy += (ay - b.dy) * kk; b.dz += (az - b.dz) * kk;
    float dl = sqrtf_(b.dx * b.dx + b.dy * b.dy + b.dz * b.dz) + 1e-6f; b.dx /= dl; b.dy /= dl; b.dz /= dl;
    if (b.dx * ax + b.dy * ay + b.dz * az > 0.97f && b.reloadT <= 0 && b.mag > 0) {
      if (b.burstN <= 0 && b.burstT <= 0) b.burstN = 3 + (int)(rnd() % 5);
      if (b.burstN > 0) b.fire = 1;
    }
    return true;
  }
  return false;
}
static void updateBot(int i, float dt) {
  Ent& b = E[i];
  b.thinkT -= dt; b.reactT -= dt; b.replanT -= dt; b.strafeT -= dt; b.burstT -= dt;
  b.fire = 0; b.wx = 0; b.wz = 0;
  b.reload = 0;
  if (antiTank(i, dt)) return;

  if (b.thinkT <= 0 && b.flashT > 0.3f) { b.thinkT = 0.1f; b.fire = 0; b.mode = b.hasLast ? M_HUNT : M_PATROL; }
  if (b.thinkT <= 0) {
    b.thinkT = frange(0.10f, 0.16f);
    int best = -1; float bd = 1e9f;
    float fl = sqrtf_(b.dx * b.dx + b.dz * b.dz) + 1e-5f;
    for (int j = 0; j < ne; j++) {
      if (!E[j].alive || !foe(i, j)) continue;
      float dx = E[j].x - b.x, dz = E[j].z - b.z, d2 = dx * dx + dz * dz;
      if (d2 > 70.f * 70.f) continue;
      float d = sqrtf_(d2) + 1e-5f;
      float dot = (dx * b.dx + dz * b.dz) / (d * fl);
      bool aware = dot > 0.2f || d < (E[j].silentT > 0 ? 3.f : 8.f) || (j == b.target && b.seeT < 1.5f) || E[j].flash > 0.f;
      if (!aware) continue;
      if (d < bd && canSee(b, E[j])) { bd = d; best = j; }
    }
    if (best >= 0) {
      if (best != b.target || b.seeT > 0.8f) {
        b.reactT = frange(0.28f, 0.55f) * diffReact * (gameMode == GM_HOLD && b.team == 1 ? maxf(1.f, 1.8f - 0.08f * holdWaveNo()) : 1.f) * (b.wpn[b.slot] == W_SNIPER ? 1.6f : b.wpn[b.slot] == W_DMR ? 1.25f : b.wpn[b.slot] == W_LMG ? 1.15f : 1.f) + (hasPerk(E[best], PK_COLD) ? 0.25f : 0.f);
        b.aimErr = 1.f; b.aimHead = frand() < 0.18f;
        // take a knee for longer fights, or go prone with a rifle at range
        float dd = sqrtf_(bd);
        b.botCrouch = (b.wpn[b.slot] != W_SHOTGUN && dd > 14.f && frand() < 0.35f) ? ((b.wpn[b.slot] == W_SNIPER && dd > 24.f && frand() < 0.4f) ? 2 : 1) : 0;
      }
      b.target = best; b.seeT = 0; b.hasLast = 1; b.lastX = E[best].x; b.lastZ = E[best].z; b.mode = M_ENGAGE;
      b.jx = frange(-1, 1); b.jy = frange(-1, 1);
    } else if (b.mode == M_ENGAGE) {
      b.mode = b.hasLast ? M_HUNT : M_PATROL; b.replanT = 0; b.botCrouch = 0;
    }
    // nothing on the ground to shoot at: take aim at an enemy gunship in view
    b.heliAim = 0;
    if (best < 0) for (int hs = 0; hs < 2; hs++) {
      const Heli& h = HL[hs];
      if (!h.on || h.dying || !foe(h.owner, i)) continue;
      float dx = h.x - b.x, dy = h.y - (eyeY(b)), dz = h.z - b.z, d = sqrtf_(dx * dx + dy * dy + dz * dz);
      if (d > 48.f || rayWorld(b.x, eyeY(b), b.z, dx / d, dy / d, dz / d, d) < d - 1.6f) continue;
      b.heliAim = hs + 1; break;
    }
  }
  if (b.mode != M_ENGAGE) b.seeT += dt;
  b.nadeCD -= dt;
  if (b.thinkT > 0.09f && !matchOver) {
    for (int k = 0; k < 3; k++) if (b.ksHave[k] && (slotType(b, k) != KS_AIR || frand() < 0.2f)) useStreak(i, k);
    // a friendly UAV shows where the enemy is: go after the nearest one
    if (uavT[b.team] > 0 && cuavT[1 - b.team] <= 0 && b.mode == M_PATROL) {
      int best = -1; float bd = 1e9f;
      for (int j = 0; j < ne; j++) { if (!E[j].alive || !foe(i, j) || hasPerk(E[j], PK_GHOST)) continue; float d = (E[j].x - b.x) * (E[j].x - b.x) + (E[j].z - b.z) * (E[j].z - b.z); if (d < bd) { bd = d; best = j; } }
      if (best >= 0) { b.hasLast = 1; b.lastX = E[best].x; b.lastZ = E[best].z; b.mode = M_HUNT; b.seeT = 0; b.replanT = 0; }
    }
  }
  if (b.thinkT > 0.09f && b.nades > 0 && b.nadeCD <= 0 && !matchOver) {
    // flush an enemy out of cover, or lob one at a target that is holding a spot
    float hd = sqrtf_((b.lastX - b.x) * (b.lastX - b.x) + (b.lastZ - b.z) * (b.lastZ - b.z));
    if (b.tacts > 0 && b.mode == M_HUNT && b.hasLast && hd > 6.f && hd < 18.f && b.seeT > 0.4f && frand() < 0.04f) {
      botThrowAt(i, b.lastX, 0.f, b.lastZ, true);
    } else if (b.mode == M_HUNT && b.hasLast && b.seeT > 0.6f && b.seeT < 4.f && frand() < 0.05f) {
      float jx = frange(-1.5f, 1.5f) * diffAim, jz = frange(-1.5f, 1.5f) * diffAim;
      if (!botThrowAt(i, b.lastX + jx, 0.f, b.lastZ + jz)) b.nadeCD = 0.5f;
    } else if (b.mode == M_ENGAGE && b.target >= 0 && frand() < 0.012f) {
      const Ent& t = E[b.target];
      float d = sqrtf_((t.x - b.x) * (t.x - b.x) + (t.z - b.z) * (t.z - b.z));
      if (d > 9.f && d < 24.f) botThrowAt(i, t.x + frange(-1.f, 1.f) * diffAim, t.y, t.z + frange(-1.f, 1.f) * diffAim);
    }
  }

  const Wpn& bw = W[b.wpn[b.slot]];
  if (b.reloadT <= 0 && (b.mag == 0 || (b.mode != M_ENGAGE && b.mag < (int)(b.mcap[b.slot] * 0.45f)))) b.reload = 1; else b.reload = 0;

  float wx = 0, wz = 0;
  const bool sapping = b.mode == M_ENGAGE && preferProp(i); // goes to the prop branch below instead of trading shots
  if (b.mode == M_ENGAGE && b.target >= 0 && E[b.target].alive && !sapping) {
    const Ent& t = E[b.target];
    float ex = b.x, ey = eyeY(b), ez = b.z;
    float tx = t.x - ex, ty = t.y + t.hgt * (b.aimHead ? 0.9f : 0.66f) - ey, tz = t.z - ez;
    float d = sqrtf_(tx * tx + ty * ty + tz * tz) + 1e-5f;
    tx /= d; ty /= d; tz /= d;
    // aim error shrinks while tracking, grows with target speed
    b.aimErr = maxf(0.f, b.aimErr - dt * 1.4f / diffAim);
    float ts = sqrtf_(t.vx * t.vx + t.vz * t.vz);
    const float hk = gameMode == GM_HOLD && b.team == 1 ? maxf(1.f, 2.2f - 0.12f * holdWaveNo()) : 1.f; // early waves can't shoot straight
    float err = (0.006f + b.aimErr * 0.09f + ts * 0.004f) * diffAim * bw.botAim * (b.stunT > 0 ? 3.f : 1.f) * hk;
    float rx = -tz, rz = tx, rl = sqrtf_(rx * rx + rz * rz) + 1e-5f; rx /= rl; rz /= rl;
    float ax = tx + rx * b.jx * err, ay = ty + b.jy * err * 0.6f, az = tz + rz * b.jx * err;
    float al = sqrtf_(ax * ax + ay * ay + az * az); ax /= al; ay /= al; az /= al;
    float k = minf(1.f, dt * 9.f);
    b.dx += (ax - b.dx) * k; b.dy += (ay - b.dy) * k; b.dz += (az - b.dz) * k;
    float dl = sqrtf_(b.dx * b.dx + b.dy * b.dy + b.dz * b.dz) + 1e-6f; b.dx /= dl; b.dy /= dl; b.dz /= dl;
    float dot = b.dx * tx + b.dy * ty + b.dz * tz;

    if (b.reactT <= 0 && b.reloadT <= 0 && b.mag > 0 && dot > (bw.pellets > 1 ? 0.95f : 0.97f) && d < (bw.pellets > 1 ? 14.f : bw.rF * 1.6f) && !matchOver) {
      if (b.burstN <= 0 && b.burstT <= 0) b.burstN = 3 + (int)(rnd() % 6);
      if (b.burstN > 0) b.fire = 1;
    }
    // strafe, close distance when far, back off when too close
    if (b.strafeT <= 0) { b.strafeT = frange(0.5f, 1.4f); float r = frand(); b.strafeDir = r < 0.42f ? -1.f : (r < 0.84f ? 1.f : 0.f); }
    float hx = t.x - b.x, hz = t.z - b.z, hl = sqrtf_(hx * hx + hz * hz) + 1e-5f; hx /= hl; hz /= hl;
    float adv = hl > bw.engageFar ? 1.f : (hl < bw.engageNear ? -0.7f : 0.f);
    // close-range and long-range primaries fall back to the pistol when the fight is at the wrong distance
    if (b.switchT <= 0 && b.reloadT <= 0) {
      int want = b.slot;
      if (b.wpn[0] == W_SHOTGUN) want = hl > 15.f ? 1 : (hl < 10.f ? 0 : b.slot);
      else if (b.wpn[0] == W_SNIPER) want = hl < 8.f ? 1 : (hl > 14.f ? 0 : b.slot);
      if (want != b.slot) switchSlot(b, want);
    }
    wx = -hz * b.strafeDir * 0.85f + hx * adv;
    wz = hx * b.strafeDir * 0.85f + hz * adv;
    bool dry = gameMode == GM_OITC && b.mag <= 0 && b.magOther <= 0;
    if (dry) { wx = hx; wz = hz; }
    if (hl < 1.7f || (dry && hl < 2.0f)) doMelee(i);
    // flag or bomb carriers, and objective runners with a distant target, fight on the move
    bool rush = b.carry || ((gameMode == GM_CTF || gameMode == GM_HP || gameMode == GM_KC) && (i % 3) != 0 && hl > 9.f) || (gameMode == GM_SND && b.team == SD.atk && SD.state == 0 && hl > 12.f && (i % 2));
    if (rush) followPath(b, &wx, &wz);
    if (!rush && !b.perch && hl < 11.f && b.ground && b.slideCD <= 0 && b.slideT <= 0 && b.stance == 0 && frand() < 0.0025f) startSlide(b, wx, wz, 8.4f);
    if (!rush && !dry && blocked[cellOf(b.x + wx * 0.9f, b.z + wz * 0.9f)]) { b.strafeDir = -b.strafeDir; wx = hx * adv; wz = hz * adv; }
  } else {
    if (b.mode == M_ENGAGE && !sapping) b.mode = M_PATROL;
    if (b.slot != 0 && b.switchT <= 0 && b.reloadT <= 0) switchSlot(b, 0);
    if (b.mode == M_HUNT && (b.seeT > 7.f || ((b.x - b.lastX) * (b.x - b.lastX) + (b.z - b.lastZ) * (b.z - b.lastZ)) < 2.2f || (b.seeT > 2.f && squadStray(b)))) {
      b.mode = M_PATROL; b.hasLast = 0; b.replanT = 0;
    }
    followPath(b, &wx, &wz);
    if (b.heliAim && HL[b.heliAim - 1].on && !HL[b.heliAim - 1].dying) {
      // track the gunship and fire bursts at it while walking
      const Heli& h = HL[b.heliAim - 1];
      float ax = h.x - b.x, ay = h.y - 0.3f - (eyeY(b)), az = h.z - b.z, al = sqrtf_(ax * ax + ay * ay + az * az);
      ax /= al; ay /= al; az /= al;
      float k = minf(1.f, dt * 6.f);
      b.dx += (ax - b.dx) * k; b.dy += (ay - b.dy) * k; b.dz += (az - b.dz) * k;
      float dl = sqrtf_(b.dx * b.dx + b.dy * b.dy + b.dz * b.dz) + 1e-6f; b.dx /= dl; b.dy /= dl; b.dz /= dl;
      if (b.dx * ax + b.dy * ay + b.dz * az > 0.98f && b.reloadT <= 0 && b.mag > 0 && !matchOver) {
        if (b.burstN <= 0 && b.burstT <= 0) b.burstN = 4 + (int)(rnd() % 6);
        if (b.burstN > 0) b.fire = 1;
      }
    } else if (propAim(i, dt)) {
      // shooting the prop its team was told to attack, while still walking the path
    } else {
      // face where we walk, level the gun
      float k = minf(1.f, dt * 5.f);
      if (wx != 0 || wz != 0) { b.dx += (wx - b.dx) * k; b.dz += (wz - b.dz) * k; }
      b.dy += (0.f - b.dy) * k;
      float dl = sqrtf_(b.dx * b.dx + b.dy * b.dy + b.dz * b.dz) + 1e-6f; b.dx /= dl; b.dy /= dl; b.dz /= dl;
    }
  }

  // perched on a roof (or on the ladder): the perch decides where to move; off the fight, look out over the map
  { float pwx, pwz;
    if (perchMove(b, dt, &pwx, &pwz)) {
      wx = pwx; wz = pwz;
      if (b.perch == 4 && b.mode != M_ENGAGE && !b.heliAim) {
        float lx = -b.x, lz = -b.z, ll = sqrtf_(lx * lx + lz * lz);
        if (ll < 4.f) { lx = -LD[b.perchL].nx; lz = -LD[b.perchL].nz; ll = 1.f; }
        float k = minf(1.f, dt * 3.f);
        b.dx += (lx / ll - b.dx) * k; b.dz += (lz / ll - b.dz) * k; b.dy += (-0.08f - b.dy) * k;
        float dl = sqrtf_(b.dx * b.dx + b.dy * b.dy + b.dz * b.dz) + 1e-6f; b.dx /= dl; b.dy /= dl; b.dz /= dl;
        b.botCrouch = 1; // keep low while watching
      }
      if (b.perch == 4 || b.climb) { b.stuckT = 0; b.wx = wx; b.wz = wz; b.use = 0; return; }
    }
  }
  // run from any live grenade that is close
  for (int k = 0; k < MAXN; k++) {
    const Nade& n = NA[k];
    if (!n.on || n.fuse > 2.1f) continue;
    float ax = b.x - n.x, az = b.z - n.z, d = sqrtf_(ax * ax + az * az);
    if (d < 5.5f) { wx = ax / (d + 1e-4f) * 1.2f; wz = az / (d + 1e-4f) * 1.2f; break; }
  }
  // objective actions: plant at the site, defuse the bomb
  b.use = 0;
  if (gameMode == GM_SND && SD.state < 2 && b.mode != M_ENGAGE) {
    if (SD.state == 0 && SD.carrier == i) { for (int k = 0; k < 2; k++) { float dx = b.x - SD.sx[k], dz = b.z - SD.sz[k]; if (dx * dx + dz * dz < 2.0f * 2.0f) b.use = 1; } }
    if (SD.state == 1 && b.team != SD.atk) { float dx = b.x - SD.bx, dz = b.z - SD.bz; if (dx * dx + dz * dz < 1.6f * 1.6f) b.use = 1; }
    if (b.use) { wx = wz = 0; }
  }
  // standing crops: move through them low, and stay low in them while trading shots at range
  if (nConc && !b.perch && !b.vehP1) {
    bool inC = inCrop(b.x, b.z);
    if (inC && b.botCrouch == 0 && (b.mode != M_ENGAGE || (b.target >= 0 && (E[b.target].x - b.x) * (E[b.target].x - b.x) + (E[b.target].z - b.z) * (E[b.target].z - b.z) > 14.f * 14.f))) { b.botCrouch = 1; b.cropLow = 1; }
    else if (!inC && b.cropLow) { if (b.botCrouch == 1 && b.mode != M_ENGAGE) b.botCrouch = 0; b.cropLow = 0; }
  }
  float wl = sqrtf_(wx * wx + wz * wz);
  if (wl > 1.f) { wx /= wl; wz /= wl; wl = 1.f; }
  b.wx = wx; b.wz = wz;

  // unstick: if we want to move but aren't, hop and pick a new route
  float hs = sqrtf_(b.vx * b.vx + b.vz * b.vz);
  if (wl > 0.5f && hs < 0.7f) b.stuckT += dt; else b.stuckT = maxf(0.f, b.stuckT - dt);
  if (b.stuckT > 0.7f) { b.botCrouch = 0; b.jump = 1; b.stuckT = 0; b.replanT = 0; if (b.mode == M_HUNT) b.mode = M_PATROL; }
  // progress watchdog: a bot that means to move but has barely moved in 2.5 s sidesteps with a hop and takes a new
  // route; one still wedged after 15 s is quietly respawned. Holding a perch, shooting or using an objective is exempt.
  if (b.sideT > 0) { b.sideT -= dt; b.wx = b.sideX; b.wz = b.sideZ; }
  b.progT += dt;
  if (b.progT >= 2.5f) {
    float mx = b.x - b.progX, mz = b.z - b.progZ;
    bool wants = !b.vehP1 && (wl > 0.5f || (b.pathLen == 0 && b.mode == M_PATROL)) && b.mode != M_ENGAGE && b.perch != 4 && !b.use && !b.climb && !b.hang;
    if (wants && mx * mx + mz * mz < 0.8f * 0.8f) {
      b.progN++;
      float a = frand() * 6.2832f; b.sideX = cosf_(a); b.sideZ = sinf_(a); b.sideT = 0.7f; b.jump = 1;
      b.replanT = 0; b.perch = 0; if (b.mode == M_HUNT) b.mode = M_PATROL;
      if (b.progN >= 6) { b.progN = 0; b.progT = 0; respawn(i); return; }
    } else b.progN = 0;
    b.progT = 0; b.progX = b.x; b.progZ = b.z;
  }
}

static void updateWeapon(int i, float dt) {
  Ent& e = E[i];
  const Wpn& w = W[e.wpn[e.slot]];
  const int cap = e.mcap[e.slot];
  e.fireCD -= dt; e.flash = maxf(0.f, e.flash - dt);
  e.heat = maxf(0.f, e.heat - dt * (e.fire ? 0.02f : 0.12f));
  int pressed = e.fire && !e.lastFire; e.lastFire = e.fire;
  if (pressed) e.queued = 1;
  if (e.switchT > 0) { e.switchT -= dt; e.shotsLeft = 0; return; }
  if (e.reloadT > 0) {
    e.reloadT -= dt;
    if (e.reloadT <= 0) { e.reloadT = 0; e.mag = cap; }
    return;
  }
  const bool oitc = gameMode == GM_OITC;
  if (e.reload && e.mag < cap && !oitc) { e.reloadT = e.mrel[e.slot]; e.shotsLeft = 0; return; }
  if (e.mantleT > 0 || e.diveT > 0 || e.recoverT > 0 || e.useT > 0 || e.climb || e.hang) { e.queued = 0; return; } // hands are busy
  if (e.stfT > 0) { e.stfT -= dt; if (e.fire || e.queued) return; } // bringing the gun up out of a sprint
  if (e.shotsLeft > 0) {                          // the rest of a burst: no new trigger pull needed
    if (e.fireCD > 0) return;
    if (e.mag <= 0) { e.shotsLeft = 0; return; }
    fireShot(i);
    e.mag--; e.shotsLeft--;
    if (e.fireCD < -0.02f) e.fireCD = -0.02f;
    e.fireCD += 60.f / w.rpm;
    return;
  }
  if (!e.fire && !(w.semi && e.queued && !e.bot)) { if (e.fireCD < 0) e.fireCD = 0; return; }
  if (e.fireCD > 0) return;
  if (!e.bot && w.semi && !e.queued) return;      // semi-automatic: one shot per trigger pull
  if (e.mag <= 0) { if (!oitc) e.reloadT = e.mrel[e.slot]; e.queued = 0; return; }
  fireShot(i);
  e.mag--; e.queued = 0; e.shotsLeft = e.bot ? 0 : burstOf(e.wpn[e.slot]) - 1;
  if (e.fireCD < -0.02f) e.fireCD = -0.02f;
  e.fireCD += 60.f / w.rpm;
  if (e.bot && e.burstN > 0) { e.burstN--; if (e.burstN == 0) e.burstT = frange(0.22f, 0.55f) * diffReact; }
}

static void separate() {
  for (int i = 0; i < ne; i++) {
    if (!E[i].alive) continue;
    for (int j = i + 1; j < ne; j++) {
      if (!E[j].alive) continue;
      if (absf(E[i].y - E[j].y) > HEIGHT || E[i].mantleT > 0 || E[j].mantleT > 0) continue;
      float dx = E[j].x - E[i].x, dz = E[j].z - E[i].z, d2 = dx * dx + dz * dz, m = RAD * 2.f;
      if (d2 >= m * m || d2 < 1e-8f) continue;
      float d = sqrtf_(d2), p = (m - d) * 0.5f / d;
      E[i].x -= dx * p; E[i].z -= dz * p; E[j].x += dx * p; E[j].z += dz * p;
    }
  }
}

static int VS = 0; // the soldier whose point of view the output buffers are written from
static inline int vi(int i) { return i == VS ? 0 : (i == 0 ? VS : i); }
static inline int vTeamOf(int i) { return ffaMode() ? (i == VS ? 0 : 1) : (E[i].team ^ E[VS].team); }
static inline int vt(int t) { return t < 0 || ffaMode() ? t : (t ^ E[VS].team); }
static void writeState(int pi) {
  const Ent& p = E[pi];
  stateOut[0] = p.recP; stateOut[1] = p.recY; stateOut[2] = (float)p.ground; stateOut[3] = p.respawnT;
  float hs = sqrtf_(p.vx * p.vx + p.vz * p.vz);
  const Wpn& pw = W[p.wpn[p.slot]];
  stateOut[4] = (p.mhip[p.slot] + (p.mads[p.slot] - p.mhip[p.slot]) * p.adsK) + hs * (p.ads ? 0.0015f : 0.004f) + (p.ground ? 0.f : 0.05f) + p.heat; (void)pw;
  stateOut[32] = p.adsK; stateOut[33] = p.spawnT;
  { int mt = ffaMode() ? 0 : E[pi].team; stateOut[5] = (float)teamScore[mt]; stateOut[6] = (float)teamScore[1 - mt]; } stateOut[7] = (float)matchOver;
  stateOut[8] = (float)scoreLimit; stateOut[9] = p.vy; stateOut[10] = p.hitT; stateOut[11] = (float)ne;
  stateOut[12] = (float)nb; stateOut[13] = (float)p.streak;
  stateOut[14] = gameMode == GM_SND ? (SD.state == 1 ? SD.timer : SD.roundT) : gameMode == GM_STAND ? maxf(0.f, (RD.state == 0 ? 40.f : 60.f) - RD.t) : gameMode == GM_SIEGE ? maxf(0.f, siegeTime() - SG.t) : gameMode == GM_HOLD ? (HO.state == 0 ? maxf(0.f, (HO.wave == 0 ? 6.f : 10.f) - HO.t) : -1.f) : (timeLimit > 0 ? maxf(0.f, timeLimit - matchTime) : -1.f); stateOut[15] = (float)p.nades;
  stateOut[16] = (float)p.ss; stateOut[17] = (float)ssCost(p, 0); stateOut[18] = (float)ssCost(p, 1); stateOut[19] = (float)ssCost(p, 2);
  stateOut[20] = (float)p.stance; stateOut[21] = p.hgt;
  stateOut[22] = (float)(p.hang ? 7 : p.climb ? 6 : p.slideT > 0 ? 1 : (p.diveT > 0 ? 2 : (p.mantleT > 0 ? 3 : (p.recoverT > 0 ? 4 : 0))));
  stateOut[23] = (float)p.score;
  stateOut[24] = gameMode == GM_SND ? p.useT / (SD.state == 1 ? 6.f : 4.f) : 0.f; stateOut[25] = (float)p.stims; stateOut[26] = (float)p.carry;
  { int lead = 0; for (int i = 0; i < ne; i++) { if (i == pi) continue; int v = gameMode == GM_GUN ? E[i].gunTier : E[i].kills; if (v > lead) lead = v; } stateOut[27] = (float)lead; }
  stateOut[28] = (float)(gameMode == GM_GUN ? p.gunTier : (gameMode == GM_OITC ? p.lives : 0)); stateOut[29] = sharpT;
  stateOut[30] = (float)p.mcap[p.slot]; stateOut[31] = (float)gameMode;
  ksOut[2] = (float)p.ksHave[0]; ksOut[3] = (float)p.ksHave[1]; ksOut[4] = (float)p.ksHave[2];
  stateOut[34] = p.flashT; stateOut[35] = p.stunT; stateOut[36] = p.fuType >= 0 ? 1.f - p.fuCD / FU_CD : -1.f; stateOut[37] = (float)p.tacts;
  stateOut[38] = (float)p.lethalType; stateOut[39] = (float)(p.tactType + 8 * (p.fuType + 1));
}
// ---------- vehicles: one T-34-85 per side. Wz drives the hull and wx steers it, the aim direction turns the turret and sets
// the gun elevation, and the fire button shoots the main gun. Use boards or leaves. Model units are scaled to metres on the client.
static float vehOut[NV * 8];
static const float VH_ACC = 5.5f, VH_MAXV = 9.f, VH_REV = 3.5f, VH_TURN = 1.25f, VH_TSPD = 0.9f, VH_GSPD = 0.8f;
static const float VH_GMIN = -0.09f, VH_GMAX = 0.33f, VH_RELOAD = 4.5f, VH_RANGE = 360.f, VH_SPLASH = 3.6f, VH_DMG = 140.f;
static const float VH_PIVH = 1.61f, VH_PIVZ = -0.125f, VH_BARREL = 3.2f; // turret ring height, ring offset along the hull, barrel length
static float wrapA(float a) { while (a > 3.14159265f) a -= 6.2831853f; while (a < -3.14159265f) a += 6.2831853f; return a; }
// arctangent from plain arithmetic, so WASM and native give the same bits
static float atan2_(float y, float x) {
  float ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  float mx = ax > ay ? ax : ay, mn = ax > ay ? ay : ax;
  if (mx < 1e-12f) return 0.f;
  float a = mn / mx, s = a * a;
  float r = a * (0.99997726f + s * (-0.33262347f + s * (0.19354346f + s * (-0.11643287f + s * (0.05265332f + s * (-0.01172120f))))));
  if (ay > ax) r = 1.57079633f - r;
  if (x < 0) r = 3.14159265f - r;
  if (y < 0) r = -r;
  return r;
}
static float asin_(float s) { if (s > 1.f) s = 1.f; if (s < -1.f) s = -1.f; return atan2_(s, __builtin_sqrtf(1.f - s * s)); }
static float approach(float v, float target, float maxd) { float d = target - v; if (d > maxd) d = maxd; if (d < -maxd) d = -maxd; return v + d; }
// the hull as a rectangle: front about 1.7 m, back 3.0 m, half width 1.25 m, all from the model origin
static bool vehClear(float x, float z, float yaw, int type = 0) {
  float fx = sinf_(yaw), fz = cosf_(yaw), rx = cosf_(yaw), rz = -sinf_(yaw);
  static const float P[2][5][2] = { { { 1.7f, 0.f }, { -3.0f, 0.f }, { 0.f, 0.f }, { 0.f, 1.25f }, { 0.f, -1.25f } },
                                    { { 1.8f, 0.f }, { -1.8f, 0.f }, { 0.f, 0.f }, { 0.f, 0.9f }, { 0.f, -0.9f } } };
  for (int k = 0; k < 5; k++) {
    float px = x + fx * P[type][k][0] + rx * P[type][k][1], pz = z + fz * P[type][k][0] + rz * P[type][k][1];
    if (blocked[cellOf(px, pz)]) return false;
  }
  return true;
}
static void initVehicles() {
  // each tank starts just inside its team's spawn line, on the nearest clear ground, nose toward the middle.
  // Slots alternate sides (even: team 0 in the west, odd: team 1 in the east); the valley has two per side.
  NVA = (gameMode == GM_INF || gameMode == GM_STAND || gameMode == GM_HOLD || (gameMode == GM_SIEGE && mapId < 4)) ? 0 : mapId >= 4 ? 8 : 2;
  for (int v = 0; v < NVA; v++) {
    Veh& t = VH[v]; int team = v & 1, slot = (v >> 1) & 1, type = v >= 4 ? 1 : 0; float sg = team == 0 ? -1.f : 1.f;
    t.type = type;
    float yaw = team == 0 ? 1.5707963f : -1.5707963f;
    float zo = type ? (slot ? 38.f : -38.f) : NVA > 2 ? (slot ? 16.f : -16.f) : SPAWN_Z[2];
    float x0 = sg * (SPAWN_X - (type ? 3.f : 7.f)), z0 = team == 0 ? zo : -zo;
    float bx = x0, bz = z0, found = 0.f;
    for (int r = 0; r <= 10 && found == 0.f; r++)
      for (int dx = -r; dx <= r && found == 0.f; dx++)
        for (int dz = -r; dz <= r && found == 0.f; dz++) {
          if ((dx < 0 ? -dx : dx) != r && (dz < 0 ? -dz : dz) != r) continue;
          float px = x0 + dx, pz = z0 + dz;
          if (vehClear(px, pz, yaw, type)) { bx = px; bz = pz; found = 1.f; }
        }
    t.x = bx; t.z = bz; t.yaw = yaw; t.tYaw = yaw; t.gPitch = 0;
    t.sx = bx; t.sz = bz; t.syaw = yaw; t.hp = 100; t.deadT = 0;
    t.spd = 0; t.reloadT = 0; t.team = team; t.driver = -1; t.pas[0] = t.pas[1] = t.pas[2] = -1;
  }
}
// passenger seats, in the hull frame: x right, z forward, feet height. Jeep: a front passenger and a rear bench of two.
// Tank: two riders on the rear deck. Seat 0 is the driver, at the vehicle's origin.
static const int VT_SEATS[2] = { 3, 4 };
static const float SEAT[2][3][3] = { { { -0.9f, -1.8f, 1.05f }, { 0.9f, -1.8f, 1.05f }, { 0.f, 0.f, 0.f } },
                                     { { 0.35f, 0.05f, 0.35f }, { -0.4f, -0.95f, 0.35f }, { 0.4f, -0.95f, 0.35f } } };
static void seatPos(const Veh& t, int seat, float* x, float* y, float* z) {
  const float* q = SEAT[t.type][seat - 1]; const float fx = sinf_(t.yaw), fz = cosf_(t.yaw), rx = fz, rz = -fx;
  *x = t.x + rx * q[0] + fx * q[1]; *z = t.z + rz * q[0] + fz * q[1]; *y = q[2];
}
static int freeSeat(const Veh& t) { if (t.driver < 0) return 0; for (int k = 0; k < VT_SEATS[t.type] - 1; k++) if (t.pas[k] < 0) return k + 1; return -1; }
static void takeSeat(int i, int v, int st) {
  Ent& e = E[i]; Veh& t = VH[v];
  if (st == 0) t.driver = i; else t.pas[st - 1] = i;
  e.vehP1 = v + 1; e.vehSeat = st; e.rideT = 0; e.fire = 0; e.wx = e.wz = 0; e.sprint = 0; e.jump = 0;
  if (st == 0) { e.ads = 0; e.thinkT = 0; e.stuckT = 0; e.strafeT = 0; }
}
// out beside the hull, on the side of the seat; the far side if that cell is blocked
static void leaveSeat(int i) {
  Ent& e = E[i]; if (!e.vehP1) return;
  Veh& t = VH[e.vehP1 - 1]; const int st = e.vehSeat;
  if (st == 0) { t.driver = -1; t.spd = 0; } else t.pas[st - 1] = -1;
  const float side = st == 0 ? 1.f : (SEAT[t.type][st - 1][0] < 0 ? -1.f : 1.f), off = t.type ? 1.9f : 2.6f, along = st == 0 ? 0.f : SEAT[t.type][st - 1][1];
  const float fx = sinf_(t.yaw), fz = cosf_(t.yaw), rx = fz, rz = -fx;
  float px = t.x + rx * side * off + fx * along, pz = t.z + rz * side * off + fz * along;
  if (blocked[cellOf(px, pz)]) { px = t.x - rx * side * off; pz = t.z - rz * side * off; }
  e.vehP1 = 0; e.vehSeat = 0; e.x = px; e.z = pz; e.y = 0; e.vx = e.vy = e.vz = 0;
  e.rideT = st ? -8.f : 0.f; // a dismounted rider won't hop straight back in
}
static void boardVehicles(float h) {
  for (int i = 0; i < ne; i++) {
    Ent& e = E[i];
    int pressed = e.use && !e.vehUse; e.vehUse = e.use;
    if (e.bot) {
      if (!e.alive || matchOver || roundFreeze) continue;
      if (e.vehP1) { // a riding bot gets out once the ride has stood still a moment, or its driver has gone
        if (e.vehSeat == 0) continue;
        const Veh& t = VH[e.vehP1 - 1];
        if ((t.spd < 0 ? -t.spd : t.spd) < 0.6f) e.rideT += h; else e.rideT = 0;
        if (e.rideT > 2.5f || t.driver < 0) leaveSeat(i);
        continue;
      }
      if (tanker(i)) { // a tanker climbs in as soon as it reaches an empty friendly tank
        for (int v = 0; v < NVA; v++) {
          if (VH[v].type != 0 || VH[v].driver >= 0 || VH[v].hp <= 0 || (!ffaMode() && VH[v].team != e.team)) continue;
          float dx = VH[v].x - e.x, dz = VH[v].z - e.z;
          if (dx * dx + dz * dz < 4.5f * 4.5f) { takeSeat(i, v, 0); break; }
        }
      } else if (e.rideT < 0) e.rideT += h;
      else if (e.mode != M_ENGAGE) { // squad: hop into a friendly jeep a player is driving
        for (int v = 0; v < NVA; v++) {
          const Veh& t = VH[v];
          if (t.type != 1 || t.hp <= 0 || t.driver < 0 || E[t.driver].bot || (!ffaMode() && t.team != e.team)) continue;
          float dx = t.x - e.x, dz = t.z - e.z;
          if (dx * dx + dz * dz < 6.f * 6.f) { int st = freeSeat(t); if (st > 0) { takeSeat(i, v, st); break; } }
        }
      }
      continue;
    }
    if (!pressed || !e.alive || matchOver || roundFreeze) continue;
    if (e.vehP1) { leaveSeat(i); continue; }
    int best = -1, bestSeat = -1; float bd = 4.5f * 4.5f;
    for (int v = 0; v < NVA; v++) {
      if (VH[v].hp <= 0 || (!ffaMode() && VH[v].team != e.team)) continue;
      int st = freeSeat(VH[v]); if (st < 0) continue;
      float dx = VH[v].x - e.x, dz = VH[v].z - e.z, d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = v; bestSeat = st; }
    }
    if (best >= 0) takeSeat(i, best, bestSeat);
  }
}
static void fireTankGun(int v) {
  Veh& t = VH[v]; int d = t.driver;
  t.reloadT = VH_RELOAD;
  float cp = cosf_(t.gPitch), sp = sinf_(t.gPitch), sy = sinf_(t.tYaw), cy = cosf_(t.tYaw);
  float dx = sy * cp, dy = sp, dz = cy * cp;
  // the pivot sits a little behind the model origin; the barrel runs from there
  float fx = sinf_(t.yaw), fz = cosf_(t.yaw);
  float mx = t.x + fx * VH_PIVZ, my = VH_PIVH, mz = t.z + fz * VH_PIVZ;
  float ox = mx + dx * VH_BARREL, oy = my + dy * VH_BARREL, oz = mz + dz * VH_BARREL; // muzzle
  // march the shell along the aim line: a soldier close to it takes the direct hit, a wall or the ground stops it
  float dist = 0.f; int hit = 0, kind = 0; float ix = ox, iy = oy, iz = oz;
  for (dist = 0.f; dist < VH_RANGE; dist += 0.4f) {
    float px = ox + dx * dist, py = oy + dy * dist, pz = oz + dz * dist;
    if (py < 0.f) { kind = 0; break; }
    if (blocked[cellOf(px, pz)]) { kind = 0; break; }
    bool stop = false;
    for (int i = 0; i < ne && !stop; i++) {
      if (i == d || !E[i].alive || (E[i].vehP1 && !E[i].vehSeat) || !foe(i, d)) continue;
      float ex = px - E[i].x, ez = pz - E[i].z;
      if (ex * ex + ez * ez < 1.1f * 1.1f && py > 0.f && py < 2.0f) { applyDamage(i, VH_DMG, d, 0); hit++; kind = 1; ix = px; iy = py; iz = pz; stop = true; }
    }
    for (int w2 = 0; w2 < NVA && !stop; w2++) {
      if (w2 == v || VH[w2].hp <= 0 || (!ffaMode() && VH[w2].team == t.team)) continue;
      float ex = px - VH[w2].x, ez = pz - VH[w2].z;
      if (ex * ex + ez * ez < VT_R[VH[w2].type] * VT_R[VH[w2].type] && py > 0.f && py < VT_H[VH[w2].type]) { tankDamage(w2, 40.f, d); stop = true; ix = px; iy = py; iz = pz; }
    }
    if (stop) break;
    ix = px; iy = py; iz = pz;
  }
  // splash around the point of impact
  for (int i = 0; i < ne; i++) {
    if (i == d || !E[i].alive || (E[i].vehP1 && !E[i].vehSeat) || !foe(i, d)) continue;
    float ex = ix - E[i].x, ez = iz - E[i].z, ey = iy - 0.9f;
    float r2 = ex * ex + ez * ez + ey * ey;
    if (r2 < VH_SPLASH * VH_SPLASH) { float r = __builtin_sqrtf(r2); applyDamage(i, VH_DMG * 0.7f * (1.f - r / VH_SPLASH), d, 0); hit++; }
  }
  dmgTeam = t.team; structDamage(ix, iz, 3.4f, 300.f); dmgTeam = -1; // the shell takes cover apart too
  emit(EV_TANK, (float)d, (float)v, dist, (float)kind, (float)hit, 0, 0);
}
static void stepVehicles(float h) {
  for (int v = 0; v < NVA; v++) {
    Veh& t = VH[v]; int d = t.driver;
    if (t.hp <= 0) {
      t.deadT -= h;
      if (t.deadT <= 0 && !matchOver) { t.hp = 100; t.x = t.sx; t.z = t.sz; t.yaw = t.syaw; t.tYaw = t.syaw; t.gPitch = 0; t.spd = 0; t.reloadT = 0; }
      continue;
    }
    bool live = d >= 0 && E[d].alive && !matchOver && !roundFreeze;
    if (d >= 0 && !E[d].alive) { E[d].vehP1 = 0; E[d].vehSeat = 0; t.driver = -1; d = -1; }
    if (live) {
      const Ent& p = E[d];
      // the wish vector (world axes, as for soldiers) is split into throttle along the hull and steer toward its right side
      float fx = sinf_(t.yaw), fz = cosf_(t.yaw);
      float thr = p.wx * fx + p.wz * fz, lat = p.wx * fz - p.wz * fx;
      const float MAXV = t.type ? 17.f : VH_MAXV, REV = t.type ? 6.f : VH_REV, ACC = t.type ? 9.f : VH_ACC, TURN = t.type ? 1.9f : VH_TURN;
      float target = thr >= 0 ? thr * MAXV : thr * REV;
      t.spd = approach(t.spd, target, ACC * h);
      float sp = t.spd / MAXV; sp = sp < 0 ? -sp : sp; if (sp > 1.f) sp = 1.f;
      float rate = TURN * (0.35f + 0.65f * sp) * (t.spd < -0.2f ? -1.f : 1.f);
      t.yaw = wrapA(t.yaw + lat * rate * h);
      if (t.type == 1) { t.tYaw = t.yaw; t.gPitch = 0; } else {
      // turret follows the aim direction at a limited rate, all the way round; the gun elevation follows the aim pitch
      float dt = wrapA(atan2_(p.dx, p.dz) - t.tYaw), step = VH_TSPD * h;
      t.tYaw = wrapA(t.tYaw + approach(0.f, dt, step));
      float gw = asin_(p.dy); gw = gw < VH_GMIN ? VH_GMIN : (gw > VH_GMAX ? VH_GMAX : gw);
      t.gPitch = approach(t.gPitch, gw, VH_GSPD * h);
      }
      if (t.type == 0 && p.fire && t.reloadT <= 0.f) fireTankGun(v);
    } else {
      t.spd = approach(t.spd, 0.f, VH_ACC * h);
    }
    if (t.reloadT > 0.f) t.reloadT = maxf(0.f, t.reloadT - h);
    float nx = t.x + sinf_(t.yaw) * t.spd * h, nz = t.z + cosf_(t.yaw) * t.spd * h;
    if ((t.spd > 0.8f || t.spd < -0.8f) && mapId >= 4) crushAhead(nx, nz, t.spd > 0 ? t.yaw : t.yaw + 3.14159265f, t.type);
    if (vehClear(nx, nz, t.yaw, t.type)) { t.x = nx; t.z = nz; } else t.spd = 0.f;
    if (t.driver >= 0) { Ent& p = E[t.driver]; p.x = t.x; p.z = t.z; p.y = 0; p.vx = p.vz = 0; }
    for (int k = 0; k < 3; k++) { // passengers sit crouched in their seats and move with the hull
      const int q = t.pas[k]; if (q < 0) continue;
      Ent& p = E[q];
      if (!p.alive) { t.pas[k] = -1; p.vehP1 = 0; p.vehSeat = 0; continue; }
      float sx, sy, sz; seatPos(t, k + 1, &sx, &sy, &sz);
      p.x = sx; p.y = sy; p.z = sz; p.vx = p.vy = p.vz = 0; p.stance = 1; p.hgt = CROUCH_H; p.ground = 1;
    }
  }
}
static float rayTank(int v, float ox, float oy, float oz, float dx, float dy, float dz, float tmax) {
  const float R = VT_R[VH[v].type]; float ex = ox - VH[v].x, ez = oz - VH[v].z;
  float a = dx * dx + dz * dz; if (a < 1e-8f) return -1.f;
  float b = 2.f * (ex * dx + ez * dz), c = ex * ex + ez * ez - R * R;
  float disc = b * b - 4.f * a * c; if (disc < 0.f) return -1.f;
  float t = (-b - __builtin_sqrtf(disc)) / (2.f * a);
  if (t < 0.f || t > tmax) return -1.f;
  float y = oy + t * dy; if (y < 0.f || y > VT_H[VH[v].type]) return -1.f;
  return t;
}
// kind 2: the hull was hit; kind 3: it blew up and its crew is thrown out
static void tankDamage(int v, float dmg, int att, bool raw) {
  Veh& t = VH[v]; if (t.hp <= 0 || matchOver || roundFreeze) return;
  if (t.type == 1 && !raw) dmg *= 2.6f; // a jeep has no armour: a rocket or a shell wrecks it
  t.hp -= dmg;
  if (t.hp <= 0) {
    t.hp = 0; t.deadT = 25.f; t.spd = 0.f;
    if (t.driver >= 0) leaveSeat(t.driver);
    for (int k = 0; k < 3; k++) if (t.pas[k] >= 0) leaveSeat(t.pas[k]);
    emit(EV_TANK, (float)att, (float)v, 0.f, 3.f, 0.f, 0.f, 0.f);
  } else if (dmg >= 5.f) emit(EV_TANK, (float)att, (float)v, 0.f, 2.f, 0.f, 0.f, 0.f);
}

// a bot driving a tank: head for a point it does not hold (or the enemy half), back out when stuck; the turret takes
// the nearest enemy tank in sight first, else the nearest soldier, and fires once the gun is laid on
static void tankBrain(int i, float h) {
  Ent& e = E[i]; Veh& t = VH[e.vehP1 - 1];
  e.thinkT -= h;
  if (e.thinkT <= 0) {
    e.thinkT = 6.f + frand() * 4.f;
    if (gameMode == GM_DOM || gameMode == GM_CONQ || gameMode == GM_BT) { int k = botFlag(e); e.lastX = FL[k].x; e.lastZ = FL[k].z; }
    else { e.lastX = (e.team == 0 ? 1.f : -1.f) * HALF * 0.45f; e.lastZ = frange(-HALF * 0.5f, HALF * 0.5f); }
    e.replanT = 0;
  }
  // route on the widened grid every few seconds; steer at the next waypoint more than 3.5 m ahead
  e.replanT -= h;
  if (e.replanT <= 0) {
    e.replanT = 3.f;
    NAVG = vblocked;
    int sc = cellOf(t.x, t.z), gc = cellOf(e.lastX, e.lastZ);
    if (vblocked[sc]) { int f = nearestFree(sc); if (f >= 0) sc = f; }
    if (vblocked[gc]) { int f = nearestFree(gc); if (f >= 0) gc = f; }
    e.pathLen = findPath(sc, gc, e.path, MAXP, 20000); e.pathI = 0;
    NAVG = blocked;
  }
  float wpx = e.lastX, wpz = e.lastZ;
  while (e.pathI < e.pathLen) {
    const int c = e.path[e.pathI]; const float cx = cellX(c), cz = cellZ(c), ddx = cx - t.x, ddz = cz - t.z;
    if (ddx * ddx + ddz * ddz < 3.5f * 3.5f && e.pathI < e.pathLen - 1) { e.pathI++; continue; }
    wpx = cx; wpz = cz; break;
  }
  const float fx = sinf_(t.yaw), fz = cosf_(t.yaw), rx = fz, rz = -fx;
  float gd = sqrtf_((e.lastX - t.x) * (e.lastX - t.x) + (e.lastZ - t.z) * (e.lastZ - t.z));
  float diff = wrapA(atan2_(wpx - t.x, wpz - t.z) - t.yaw);
  float thr = gd > 9.f ? (absf(diff) < 1.1f ? 1.f : 0.25f) : 0.f, str = clampf(diff * 1.6f, -1.f, 1.f);
  if (e.strafeT > 0) { e.strafeT -= h; thr = -0.8f; str = e.strafeDir; }
  else if (thr > 0.5f && absf(t.spd) < 0.4f) { e.stuckT += h; if (e.stuckT > 1.2f) { e.stuckT = 0; e.strafeT = 1.6f; e.strafeDir = frand() < 0.5f ? 1.f : -1.f; } }
  else e.stuckT = 0;
  float wx = fx * thr + rx * str, wz = fz * thr + rz * str, wl = sqrtf_(wx * wx + wz * wz); if (wl > 1.f) { wx /= wl; wz /= wl; }
  e.wx = wx; e.wz = wz;
  const float px = t.x + fx * VH_PIVZ, pz = t.z + fz * VH_PIVZ, py = VH_PIVH;
  float best = 160.f * 160.f, tx = 0, ty = 0, tz = 0; bool have = false;
  for (int v = 0; v < NVA; v++) {
    if (&VH[v] == &t || VH[v].hp <= 0 || (!ffaMode() && VH[v].team == e.team)) continue;
    float dx = VH[v].x - px, dz = VH[v].z - pz, d2 = dx * dx + dz * dz; if (d2 >= best) continue;
    float ddy = 1.2f - py, d = sqrtf_(d2 + ddy * ddy) + 1e-4f;
    if (rayWorld(px, py, pz, dx / d, ddy / d, dz / d, d) < d - 2.5f) continue;
    best = d2 * 0.5f; tx = VH[v].x; ty = 1.2f; tz = VH[v].z; have = true; // armour first
  }
  for (int j = 0; j < ne; j++) {
    if (!E[j].alive || (E[j].vehP1 && !E[j].vehSeat) || !foe(i, j)) continue;
    float dx = E[j].x - px, dz = E[j].z - pz, d2 = dx * dx + dz * dz; if (d2 >= best) continue;
    float ddy = E[j].y + 1.f - py, d = sqrtf_(d2 + ddy * ddy) + 1e-4f;
    if (rayWorld(px, py, pz, dx / d, ddy / d, dz / d, d) < d - 0.3f) continue;
    best = d2; tx = E[j].x; ty = E[j].y + 1.f; tz = E[j].z; have = true;
  }
  if (have) {
    float dx = tx - px, dy = ty - py, dz = tz - pz, l = sqrtf_(dx * dx + dy * dy + dz * dz) + 1e-4f;
    e.dx = dx / l; e.dy = dy / l; e.dz = dz / l;
    float yawErr = absf(wrapA(atan2_(dx, dz) - t.tYaw)), gp = clampf(asin_(dy / l), VH_GMIN, VH_GMAX), pitErr = absf(gp - t.gPitch);
    e.reactT -= h;
    e.fire = yawErr < 0.035f && pitErr < 0.03f && e.reactT <= 0 ? 1 : 0;
  } else { e.dx = fx; e.dy = 0; e.dz = fz; e.fire = 0; e.reactT = 0.6f + frand() * 0.6f; }
}
static void writeOut() {
  if (VS < 0 || VS >= ne) VS = 0;
  for (int k = 0; k < nFL; k++) { flagOut[k * 4] = FL[k].x; flagOut[k * 4 + 1] = FL[k].z; flagOut[k * 4 + 2] = FL[k].prog; flagOut[k * 4 + 3] = (float)vt(FL[k].owner); }
  for (int i = 0; i < ne; i++) {
    const Ent& e = E[i];
    float* o = entOut + vi(i) * ES;
    o[0] = e.x; o[1] = e.y; o[2] = e.z; o[3] = e.dx; o[4] = e.dy; o[5] = e.dz;
    o[6] = e.health; o[7] = (float)e.alive; o[8] = (float)vTeamOf(i); o[9] = e.flash;
    o[10] = e.walk; o[11] = sqrtf_(e.vx * e.vx + e.vz * e.vz); o[12] = (float)e.mag; o[13] = e.reloadT;
    o[14] = (float)e.kills; o[15] = (float)e.deaths;
    o[16] = (float)e.wpn[e.slot]; o[17] = e.switchT; o[18] = (float)e.wpn[1 - e.slot]; o[19] = (float)e.magOther;
    int ms = e.hang ? 7 : e.climb ? 6 : e.slideT > 0 ? 1 : (e.diveT > 0 ? 2 : (e.mantleT > 0 ? 3 : (e.recoverT > 0 ? 4 : (e.useT > 0 ? 5 : 0))));
    o[20] = (float)(e.stance + 4 * ms); o[21] = e.hgt; o[22] = (float)e.score;
    o[23] = (float)(e.carry | (hasPerk(e, PK_GHOST) << 2) | (e.supp[e.slot] << 3) | ((e.lives & 3) << 4) | ((e.gunTier & 7) << 8) | (e.vehP1 && !e.vehSeat ? 4096 : 0) | (e.vehP1 && e.vehSeat ? 8192 : 0) | (e.benched ? 16384 : 0));
  }
  writeState(VS);
  for (int v = 0; v < NVA; v++) { const Veh& t = VH[v]; float* o = vehOut + v * 8; o[0] = t.x; o[1] = t.hp; o[2] = t.z; o[3] = t.yaw; o[4] = t.tYaw; o[5] = t.gPitch; o[6] = t.driver >= 0 ? (float)vi(t.driver) : -1.f; o[7] = t.reloadT; }
  for (int k = 0; k < 32; k++) modeOut[k] = 0;
  if (gameMode == GM_HP) { modeOut[0] = hpX[hpI]; modeOut[1] = hpZ[hpI]; modeOut[2] = hpT; modeOut[3] = (float)(hpState == 0 || hpState == 1 ? vt(hpState) : hpState); modeOut[4] = (float)hpI; modeOut[5] = (float)hpN; int nx = (hpI + 1) % (hpN ? hpN : 1); modeOut[6] = hpX[nx]; modeOut[7] = hpZ[nx]; }
  if (gameMode == GM_SND) { modeOut[0] = SD.sx[0]; modeOut[1] = SD.sz[0]; modeOut[2] = SD.sx[1]; modeOut[3] = SD.sz[1]; modeOut[4] = (float)SD.state; modeOut[5] = SD.bx; modeOut[6] = SD.bz; modeOut[7] = (float)(SD.carrier >= 0 ? vi(SD.carrier) : -1); modeOut[8] = SD.timer; modeOut[9] = (float)vt(SD.atk); modeOut[10] = (float)SD.round; modeOut[11] = SD.roundT; modeOut[12] = (float)SD.site; modeOut[13] = SD.pause; }
  if (gameMode == GM_CTF) for (int t = 0; t < 2; t++) { float* o = modeOut + vt(t) * 6; o[0] = CF[t].x; o[1] = CF[t].z; o[2] = (float)CF[t].state; o[3] = (float)(CF[t].carrier >= 0 ? vi(CF[t].carrier) : CF[t].carrier); o[4] = CF[t].hx; o[5] = CF[t].hz; }
  if (gameMode == GM_SHARP) { modeOut[0] = (float)sharpW; modeOut[1] = sharpT; }
  modeOut[30] = E[VS].crankT; modeOut[31] = (float)rules;
  if (gameMode == GM_STAND) { modeOut[0] = RD.zx; modeOut[1] = RD.zz; modeOut[2] = (float)RD.state; modeOut[3] = RD.t; modeOut[4] = (float)RD.round; modeOut[5] = (float)standW; modeOut[6] = RD.cap / 3.f; modeOut[7] = (float)vt(RD.capTeam); }
  if (gameMode == GM_SIEGE) { int mt = E[VS].team; modeOut[0] = SG.zx[0]; modeOut[1] = SG.zz[0]; modeOut[2] = SG.zx[1]; modeOut[3] = SG.zz[1]; modeOut[4] = SG.cap[0]; modeOut[5] = SG.cap[1]; modeOut[6] = (float)SG.zone; modeOut[7] = (float)vt(SG.atk); modeOut[8] = (float)SG.lives[mt]; modeOut[9] = (float)SG.lives[1 - mt]; modeOut[10] = (float)SG.round; modeOut[11] = (float)SG.state; modeOut[12] = siegeR(); modeOut[13] = (float)siegeLives(); }
  if (gameMode == GM_HOLD) { modeOut[0] = (float)HO.wave; modeOut[1] = (float)HO.state; modeOut[2] = (float)teamScore[1]; modeOut[3] = (float)HO.total; modeOut[4] = (float)(HO.boss >= 0 && E[HO.boss].alive ? vi(HO.boss) : -1); modeOut[5] = (float)HOLD_WAVES; }
  if (gameMode == GM_INF) { modeOut[0] = (float)E[VS].team; modeOut[1] = (float)teamScore[0]; modeOut[2] = (float)teamScore[1]; } // our side (1 = turned), survivors, turned
  for (int k = 0; k < MAXT; k++) { float* o = tagOut + k * 4; o[0] = TG[k].x; o[1] = TG[k].y; o[2] = TG[k].z; o[3] = TG[k].on ? (float)(vt(TG[k].team) + 1) : 0.f; }
  { int mt = E[VS].team; ksOut[0] = cuavT[1 - mt] > 0 ? 0.f : uavT[mt]; ksOut[1] = cuavT[mt] > 0 ? 0.f : uavT[1 - mt]; ksOut[5] = cuavT[1 - mt]; ksOut[6] = (float)E[VS].pkg; ksOut[7] = cuavT[mt]; } // a jammed side's UAV shows nothing
  for (int s = 0; s < 2; s++) { // gunships: x, y, z, yaw, team, state (0 off, 1 flying, 2 going down), hp fraction, unused
    const Heli& h = HL[s]; float* o = ksOut + 8 + s * 8;
    o[0] = h.x; o[1] = h.y; o[2] = h.z; o[3] = h.yaw; o[4] = (float)vt(h.team); o[5] = h.on ? (h.dying ? 2.f : 1.f) : 0.f; o[6] = h.hp / 650.f; o[7] = 0;
  }
  for (int k = 0; k < MAXN; k++) { float* o = nadeOut + k * 6; const Nade& n = NA[k]; o[0] = n.x; o[1] = n.y; o[2] = n.z; o[3] = n.on ? n.fuse : -1.f; o[4] = (float)n.type; o[5] = n.on ? (float)(vTeamOf(n.owner) + 2 * (n.owner == VS) + 4 * n.stuck) : 0.f; }
  for (int k = 0; k < MAXZ; k++) { float* o = zoneOut + k * 6; const Zone& z = ZN[k]; o[0] = z.x; o[1] = z.y; o[2] = z.z; o[3] = z.on ? z.r : 0.f; o[4] = z.t; o[5] = (float)(z.type + 4 * (z.owner >= 0 ? vTeamOf(z.owner) : 0) + 8 * (z.owner == VS)); }
}

// ---------- exported API ----------
EXPORT void sim_init(u32 seed, int allies, int enemies, int difficulty, int limit) {
  rs = seed ? seed : 0x9e3779b9u;
  for (int k = 0; k < 8; k++) rnd();
  buildMap();
  allies = allies < 0 ? 0 : allies; enemies = enemies < 1 ? 1 : enemies;
  if (gameMode == GM_STAND) { allies = 1; enemies = 2; } // always two on two
  if (gameMode == GM_HOLD) { allies = mini(allies, 3); enemies = 16; } // a squad of up to four; sixteen hostile slots fill the waves
  if (1 + allies + enemies > MAXE) { enemies = mini(enemies, MAXE / 2); allies = MAXE - 1 - enemies; }
  ne = 1 + allies + enemies;
  static const float REACT[3] = { 1.6f, 1.0f, 0.65f }, AIM[3] = { 1.7f, 1.0f, 0.6f };
  int dfi = difficulty < 0 ? 0 : (difficulty > 2 ? 2 : difficulty);
  diffReact = REACT[dfi]; diffAim = AIM[dfi];
  int lim = limit > 0 ? limit : 30;
  scoreLimit = gameMode == GM_CONQ ? lim * 12 : gameMode == GM_BT ? (mapId == 4 ? lim * 7 : mapId == 5 ? lim * 5 : lim * 6) : gameMode == GM_DOM || gameMode == GM_HP ? lim * 5 : (gameMode == GM_SND ? (lim <= 20 ? 3 : (lim <= 30 ? 4 : 6)) : (gameMode == GM_CTF ? (lim <= 20 ? 1 : (lim <= 30 ? 2 : 3)) : gameMode == GM_STAND ? (lim <= 20 ? 4 : lim <= 30 ? 6 : 8) : gameMode == GM_SIEGE ? (lim <= 20 ? 2 : lim <= 30 ? 3 : 4) : gameMode == GM_HOLD ? HOLD_WAVES : lim));
  roundFreeze = 0; sharpT = 45.f; sharpW = SHARP_POOL[rnd() % 6];
  for (int k = 0; k < MAXT; k++) TG[k].on = 0;
  teamScore[0] = teamScore[1] = gameMode == GM_CONQ ? scoreLimit : 0;
  if (gameMode == GM_BT) { teamScore[0] = scoreLimit; teamScore[1] = 3; } matchOver = 0; matchTime = 0; tickCount = 0;
  uavT[0] = uavT[1] = 0; cuavT[0] = cuavT[1] = 0;
  for (int k = 0; k < 4; k++) ST[k].on = 0;
  for (int k = 0; k < 2; k++) HL[k].on = 0;
  for (int k = 0; k < MAXN; k++) NA[k].on = 0;
  for (int k = 0; k < MAXZ; k++) ZN[k].on = 0;
  for (int i = 0; i < ne; i++) {
    memset(&E[i], 0, sizeof(Ent));
    Ent& e = E[i];
    e.bot = i != 0;
    e.team = ffaMode() ? (i == 0 ? 0 : 1) : gameMode == GM_INF ? 0 : ((i == 0 || i <= allies) ? 0 : 1);
    if (i == 0) {
      e.wpn[0] = pcPrimary; e.wpn[1] = pcSecondary; e.att[0] = pcAtt0; e.att[1] = pcAtt1; e.perks = pcPerks & 0x1fff; e.pkg = mini((pcPerks >> 13) & 3, 2);
      e.lethal = pcLethal + (hasPerk(e, PK_DANGER) ? 1 : 0);
      e.lethalType = pcLethalType; e.tactType = pcTactType; e.tactMax = pcTactType > 0 ? pcStims : 0; e.fuType = pcFu; e.fuCD = 20.f;
    } else {
      float r = frand(); e.wpn[0] = r < 0.36f ? W_CARBINE : r < 0.62f ? W_SMG : r < 0.75f ? W_SHOTGUN : r < 0.86f ? W_SNIPER : r < 0.94f ? W_LMG : W_DMR;
      e.wpn[1] = (i % 4) == 3 ? W_LAUNCHER : W_PISTOL; // a quarter of the bots carry a rocket launcher for armour
      static const int T1[3] = { PK_LIGHT, PK_FLAK, PK_GHOST }, T2[3] = { PK_FAST, PK_HARD, PK_STEADY }, T3[3] = { PK_SCAV, PK_QUICK, PK_COLD };
      e.perks = (1 << T1[rnd() % 3]) | (1 << T2[rnd() % 3]) | (1 << T3[rnd() % 3]);
      e.pkg = (i % 5) == 2 ? 1 : (i % 7) == 3 ? 2 : 0; // most bots run Assault; some Support, a few Specialist
      e.att[0] = (1 << (rnd() % 7)) | (frand() < 0.5f ? (1 << (rnd() % 7)) : 0); e.att[1] = 0;
      e.lethal = 1;
      { float r = frand(); e.lethalType = r < 0.55f ? EQ_FRAG : r < 0.8f ? EQ_SEMTEX : EQ_MOLOTOV; }
      { float r = frand(); e.tactType = r < 0.5f ? 0 : r < 0.7f ? 1 : r < 0.85f ? 2 : 3; e.tactMax = e.tactType ? 1 : 0; }
      { float r = frand(); e.fuType = r < 0.7f ? -1 : r < 0.8f ? 0 : r < 0.9f ? 3 : 2; e.fuCD = 25.f; }
    }
    e.lives = 3; e.gunTier = 0; e.gunKills = 0; e.score = 0; e.basePerks = e.perks;
  }
  initFlags(); initHP(); initCtf(); SD.round = 0;
  for (int t = 0; t < 2; t++) for (int k = 0; k < 4; k++) SGL[t][k].on = false;
  nev = 0;
  for (int i = 0; i < ne; i++) respawn(i);
  if (gameMode == GM_SND) startRound();
  if (gameMode == GM_STAND) { RD.round = 0; standStart(); }
  if (gameMode == GM_SIEGE) { SG.round = 0; siegeStart(); }
  if (gameMode == GM_HOLD) holdInit();
  nev = 0;
  initVehicles();
  writeOut(); // after the vehicles, so the first frame already shows them parked rather than as zeroed wrecks
}

EXPORT void sim_input(float wx, float wz, int jump, int sprint, int fire, int reload, int ads, float dx, float dy, float dz) {
  Ent& p = E[0];
  p.wx = wx; p.wz = wz; if (jump) p.jump = 1;
  p.sprint = sprint; p.fire = fire; p.reload = reload; p.ads = ads;
  float l = sqrtf_(dx * dx + dy * dy + dz * dz);
  if (l > 1e-6f) { p.dx = dx / l; p.dy = dy / l; p.dz = dz / l; }
}

static const float TICK = 1.f / 60.f;
static void handleRequests(int i) {
  Ent& p = E[i];
  if (p.throwReq) { p.throwReq = 0; float tx = p.dx, ty = p.dy + 0.2f, tz = p.dz, tl = sqrtf_(tx * tx + ty * ty + tz * tz); throwNade(i, tx / tl, ty / tl, tz / tl, 15.f); }
  if (p.wantSlot >= 0) { switchSlot(p, p.wantSlot); p.wantSlot = -1; }
  if (p.meleeReq) { p.meleeReq = 0; doMelee(i); }
  for (int k = 0; k < 3; k++) if (p.ksReq & (1 << k)) useStreak(i, k);
  p.ksReq = 0;
  if (p.tactReq) { p.tactReq = 0; float tx = p.dx, ty = p.dy + 0.2f, tz = p.dz, tl = sqrtf_(tx * tx + ty * ty + tz * tz); throwTactical(i, tx / tl, ty / tl, tz / tl); }
  if (p.fuReq) { p.fuReq = 0; useField(i); }
  if (p.stimReq) { p.stimReq = 0; if (p.alive && p.stims > 0 && p.health < hpCap()) { p.stims--; p.health = hpCap(); p.regenT = 0; emit(EV_SCORE, (float)i, 0, 99.f, 0, 0, 0, 0); } }
}

// Contagion: after a short calm one survivor turns; the scores are the head counts. Survivors win if any are left at the horn.
static void updateInfect(float h) {
  if (gameMode != GM_INF || matchOver) return;
  int n0 = 0, n1 = 0; for (int i = 0; i < ne; i++) (E[i].team ? n1 : n0)++;
  if (n1 == 0 && matchTime >= 6.f) {
    int c[MAXE], nc = 0; for (int i = 1; i < ne; i++) if (E[i].alive) c[nc++] = i;
    if (!nc) c[nc++] = 0;
    Ent& z = E[c[rnd() % (unsigned)nc]]; z.team = 1; modeWeapons(z); derive(z);
    z.slot = 0; z.mag = z.mcap[0]; z.magOther = z.mcap[1]; z.reloadT = 0; z.switchT = 0.5f; z.health = 1.5f * hpCap(); z.mode = M_PATROL; z.target = -1;
    emit(EV_ELIM, (float)(&z - E), 2, 0, 0, 0, 0, 0); n0--; n1++;
  }
  teamScore[0] = n0; teamScore[1] = n1;
  if (n1 > 0 && n0 == 0) { matchOver = 1; return; }
  if (timeLimit > 0 && matchTime + h >= timeLimit) teamScore[1] = 0; // the horn: whoever is still standing has held out
}
static void substep(float h) {
  updateInfect(h);
  if (!matchOver) { matchTime += h; if (timeLimit > 0 && matchTime >= timeLimit && !roundMode()) matchOver = 1; }
  for (int i = 0; i < ne; i++) if (!E[i].bot) handleRequests(i);
  updateNades(h); updateZones(h);
  updateStrikes(h);
  updateHelis(h);
  updateFlags(h); updateTags(h); updateHP(h); updateSnd(h); updateCtf(h); updateSharp(h); updateStand(h); updateSiege(h); updateHold(h);
  boardVehicles(h);
  stepVehicles(h);
  for (int i = 0; i < ne; i++) {
    Ent& e = E[i];
    if (i == 0 && spectator) { e.alive = 0; e.respawnT = 1; continue; }
    if (!e.alive) {
      if (e.vehP1) { Veh& t = VH[e.vehP1 - 1]; if (e.vehSeat == 0) t.driver = -1; else t.pas[e.vehSeat - 1] = -1; e.vehP1 = 0; e.vehSeat = 0; }
      e.respawnT -= h;
      if (e.respawnT <= 0 && !matchOver) respawn(i);
      continue;
    }
    if (e.bot) { if (e.vehP1 && e.vehSeat == 0) tankBrain(i, h); else updateBot(i, h);
      if (rules & 8) { e.fire = 0; e.throwReq = 0; e.tactReq = 0; e.fuReq = 0; e.ksReq = 0; e.meleeReq = 0; } } // practice: bots never attack
    if (matchOver || roundFreeze) { e.fire = 0; e.wx = e.wz = 0; e.use = 0; }
    if (!e.vehP1) { moveEnt(e, h); updateWeapon(i, h); }
    else if (e.vehSeat > 0) updateWeapon(i, h); // passengers shoot from their seats
    e.regenT -= h; e.hitT = maxf(0.f, e.hitT - h);
    if (!e.bot) e.nadeCD -= h;
    e.meleeCD = maxf(0.f, e.meleeCD - h); e.spawnT = maxf(0.f, e.spawnT - h);
    e.flashT = maxf(0.f, e.flashT - h); e.stunT = maxf(0.f, e.stunT - h); e.silentT = maxf(0.f, e.silentT - h); e.revT = maxf(0.f, e.revT - h); e.ordT = maxf(0.f, e.ordT - h); e.fuCD = maxf(0.f, e.fuCD - h);
    if (e.bot && e.fuType >= 0 && e.fuCD <= 0 && e.mode == M_PATROL && frand() < 0.002f) useField(i);
    if (!e.bot) { float at = ADS_T[e.wpn[e.slot]]; e.adsK = clampf(e.adsK + (e.ads && e.reloadT <= 0 && !e.climb ? h : -h) / at, 0.f, 1.f); }
    if (e.regenT <= 0 && e.health < hpCap()) e.health = minf(hpCap(), e.health + (hasPerk(e, PK_QUICK) ? 50.f : 30.f) * h * ((rules & 1) ? 0.3f : 1.f));
    if (e.crankT > 0 && !matchOver && !roundFreeze) { e.crankT -= h; if (e.crankT <= 0) { e.crankT = 0; blast(e.x, e.y + 0.9f, e.z, i, 3.5f, 400.f, SRC_STREAK | (KS_AIR << 2), 1.6f); if (e.alive) applyDamage(i, 1000.f, i, SRC_STREAK | (KS_AIR << 2)); } } // Cranked: out of time
    if (e.y < -5.f) respawn(i);
  }
  separate();
}
// advance the match by exactly one 60 Hz tick. Events and recoil pile up until sim_clear_events, so a caller can run
// several ticks in one frame without losing any.
EXPORT void sim_tick() {
  substep(TICK * 0.5f); substep(TICK * 0.5f);
  tickCount++;
  Hist* H = HIS[tickCount % HN];
  for (int i = 0; i < ne; i++) { const Ent& e = E[i]; H[i] = { e.x, e.y, e.z, e.hgt, e.dx, e.dz, e.stance, e.alive }; }
  writeOut();
}
EXPORT void sim_clear_events() { nev = 0; for (int i = 0; i < ne; i++) { E[i].recP = 0; E[i].recY = 0; } }
// kept for old callers and tests: run as many whole ticks as fit
EXPORT void sim_step(float dt) {
  sim_clear_events();
  int n = (int)(dt / TICK + 0.5f); if (n < 1) n = 1; if (n > 6) n = 6;
  for (int k = 0; k < n; k++) sim_tick();
}
EXPORT unsigned sim_tick_count() { return tickCount; }
// a fingerprint of the match state: equal runs give equal numbers
EXPORT unsigned sim_checksum() {
  unsigned hsh = 2166136261u;
  auto mix = [&](unsigned v) { hsh ^= v; hsh *= 16777619u; };
  auto mixf = [&](float f) { unsigned u; memcpy(&u, &f, 4); mix(u); };
  mix(tickCount); mix(rs); for (int i = 0; i < nb; i++) if (bhp[i] > 0) mixf(bhp[i]); else if (boxes[i].kind == K_SCRIPT) { mixf(boxes[i].x0); mixf(boxes[i].z0); mixf(boxes[i].y1); } mix((unsigned)teamScore[0]); mix((unsigned)teamScore[1]); mix((unsigned)matchOver);
  for (int i = 0; i < ne; i++) { const Ent& e = E[i]; mixf(e.x); mixf(e.y); mixf(e.z); mixf(e.dx); mixf(e.dz); mixf(e.health); mix((unsigned)e.alive); mix((unsigned)e.kills); mix((unsigned)e.mag); }
  for (int k = 0; k < MAXN; k++) if (NA[k].on) { mixf(NA[k].x); mixf(NA[k].z); }
  if (gameMode == GM_STAND) { mixf(RD.t); mixf(RD.cap); mix((unsigned)RD.round); mix((unsigned)standW); }
  if (gameMode == GM_SIEGE) { mixf(SG.t); mixf(SG.cap[0]); mixf(SG.cap[1]); mix((unsigned)SG.lives[0]); mix((unsigned)SG.lives[1]); mix((unsigned)SG.zone); }
  mix((unsigned)rules); for (int i = 0; i < ne; i++) mixf(E[i].crankT);
  if (gameMode == GM_HOLD) { mix((unsigned)HO.wave); mixf(HO.t); for (int i = 0; i < ne; i++) mix((unsigned)E[i].benched); }
  for (int v = 0; v < NVA; v++) { mixf(VH[v].x); mixf(VH[v].z); mixf(VH[v].yaw); mixf(VH[v].tYaw); mixf(VH[v].gPitch); mixf(VH[v].spd); mixf(VH[v].hp); mixf(VH[v].deadT); mix((unsigned)(VH[v].driver + 1)); for (int k = 0; k < 3; k++) mix((unsigned)(VH[v].pas[k] + 1)); }
  return hsh;
}
// ---------- per-entity control, for the match server: any slot can be a human ----------
EXPORT void sim_input_e(int i, float wx, float wz, int jump, int sprint, int fire, int reload, int ads, float dx, float dy, float dz) {
  if (i < 0 || i >= ne) return;
  Ent& p = E[i];
  wx = clampf(wx, -1.f, 1.f); wz = clampf(wz, -1.f, 1.f);
  float wl = sqrtf_(wx * wx + wz * wz); if (wl > 1.f) { wx /= wl; wz /= wl; }
  p.wx = wx; p.wz = wz; if (jump) p.jump = 1;
  p.sprint = sprint ? 1 : 0; p.fire = fire ? 1 : 0; p.reload = reload ? 1 : 0; p.ads = ads ? 1 : 0;
  float l = sqrtf_(dx * dx + dy * dy + dz * dz);
  if (l > 1e-6f && l < 1e6f) { p.dx = dx / l; p.dy = dy / l; p.dz = dz / l; }
}
EXPORT void sim_input2_e(int i, int crouch, int prone, int use, int stim, int melee) {
  if (i < 0 || i >= ne) return;
  Ent& p = E[i];
  p.crouchReq = crouch ? 1 : 0; p.proneReq = prone ? 1 : 0; p.use = use ? 1 : 0; if (melee) p.meleeReq = 1; if (stim) p.stimReq = 1;
}
// one-shot requests: 1 throw lethal, 2 tactical, 3 field upgrade, 4 switch weapon (arg: slot or -1), 5 call streak (arg 0-2)
EXPORT void sim_request_e(int i, int kind, int arg) {
  if (i < 0 || i >= ne) return;
  Ent& p = E[i];
  if (kind == 1) p.throwReq = 1; else if (kind == 2) p.tactReq = 1; else if (kind == 3) p.fuReq = 1;
  else if (kind == 4) p.wantSlot = arg < 0 ? 1 - p.slot : (arg > 1 ? 1 : arg);
  else if (kind == 5 && arg >= 0 && arg < 3) p.ksReq |= 1 << arg;
  else if (kind == 6 || kind == 7) { // squad order from a ping: 6 move to / hold a spot, 7 attack a spot; arg is a cell on a 63 x 63 grid, -1 cancels
    if (arg < 0 || arg >= 63 * 63) { p.ordT = 0; return; }
    const float cs = 2.f * HALF / 63.f;
    p.ordX = -HALF + ((float)(arg / 63) + 0.5f) * cs; p.ordZ = -HALF + ((float)(arg % 63) + 0.5f) * cs; p.ordT = 45.f; p.ordK = kind - 6;
    for (int j = 0; j < ne; j++) { Ent& b = E[j]; if (!b.bot || !b.alive || b.team != p.team || j == i) continue; // the squad reacts now, not at its next replan
      if (squadMode() && squadLeader(j) != i) continue; if (!squadMode() && !b.alive) continue;
      if (!squadMode()) { const float dx = b.x - p.x, dz = b.z - p.z; if (dx * dx + dz * dz > 30.f * 30.f) continue; } // small maps: bots near you
      b.replanT = 0; if (p.ordK == 1 && b.mode != M_ENGAGE) { b.mode = M_HUNT; b.hasLast = 1; b.lastX = p.ordX; b.lastZ = p.ordZ; b.seeT = 0; }
    }
  }
}
EXPORT void sim_set_rewind(int i, int ticks) { if (i >= 0 && i < ne) E[i].rewind = ticks; }
// hand a slot to a human (with their class) or back to a bot
EXPORT void sim_set_human(int i, int on, int primary, int secondary, int att0, int att1, int perks, int lethal, int tacts, int lethalType, int tactType, int fu) {
  if (i < 0 || i >= ne) return;
  Ent& e = E[i];
  e.bot = on ? 0 : 1;
  if (!on) return;
  e.wpn[0] = primary >= 0 && primary < NWPN ? primary : 0; e.wpn[1] = secondary >= 0 && secondary < NWPN ? secondary : W_PISTOL;
  e.att[0] = att0 & 127; e.att[1] = att1 & 127; e.perks = perks & 0x11ff; e.pkg = mini((perks >> 13) & 3, 2); e.basePerks = e.perks;
  e.lethal = (lethal < 0 ? 0 : lethal > 2 ? 2 : lethal) + (hasPerk(e, PK_DANGER) ? 1 : 0);
  e.lethalType = lethalType >= 0 && lethalType <= 4 ? lethalType : 0; e.tactType = tactType >= 0 && tactType <= 4 ? tactType : 0;
  e.tactMax = e.tactType > 0 ? (tacts < 0 ? 0 : tacts > 2 ? 2 : tacts) : 0; e.stims = e.tactType == 0 && tacts > 0 ? 1 : 0;
  e.fuType = fu >= -1 && fu <= 3 ? fu : -1;
  e.mode = M_PATROL; e.fire = 0;
  if (e.alive) { derive(e); if (e.mag > e.mcap[e.slot]) e.mag = e.mcap[e.slot]; }
}
EXPORT void sim_write_state(int i) { if (i >= 0 && i < ne) writeState(i); }
EXPORT int sim_team(int i) { return i >= 0 && i < ne ? E[i].team : 0; }
EXPORT int sim_is_bot(int i) { return i >= 0 && i < ne ? E[i].bot : 1; }
EXPORT int sim_mode_id() { return gameMode; }
EXPORT int sim_match_over() { return matchOver; }
// movement state for client-side prediction and server reconciliation
static const int MOVEN = 33;
static float moveBuf[MOVEN];
EXPORT float* sim_move_buf() { return moveBuf; }
EXPORT void sim_get_move(int i) {
  const Ent& e = E[i]; float* o = moveBuf;
  float v[MOVEN] = { e.x, e.y, e.z, e.vx, e.vy, e.vz, (float)e.ground, (float)e.stance, e.hgt, e.slideT, e.slideCD, e.diveT, e.recoverT, e.mantleT,
    e.mantleY0, e.mantleY1, e.mantlePeak, e.mantleX0, e.mantleZ0, e.mantleX1, e.mantleZ1, (float)e.climb, e.stunT, e.silentT, (float)e.lastCrouch, (float)e.lastProne, (float)e.alive, e.walk, (float)e.hang, e.hangNX, e.hangNZ, e.hangTop, e.hangT };
  for (int k = 0; k < MOVEN; k++) o[k] = v[k];
}
EXPORT void sim_set_move(int i) {
  Ent& e = E[i]; const float* o = moveBuf;
  e.x = o[0]; e.y = o[1]; e.z = o[2]; e.vx = o[3]; e.vy = o[4]; e.vz = o[5]; e.ground = (int)o[6]; e.stance = (int)o[7]; e.hgt = o[8];
  e.slideT = o[9]; e.slideCD = o[10]; e.diveT = o[11]; e.recoverT = o[12]; e.mantleT = o[13]; e.mantleY0 = o[14]; e.mantleY1 = o[15]; e.mantlePeak = o[16];
  e.mantleX0 = o[17]; e.mantleZ0 = o[18]; e.mantleX1 = o[19]; e.mantleZ1 = o[20]; e.climb = (int)o[21]; e.stunT = o[22]; e.silentT = o[23];
  e.lastCrouch = (int)o[24]; e.lastProne = (int)o[25]; e.alive = (int)o[26]; e.walk = o[27];
  e.hang = (int)o[28]; e.hangNX = o[29]; e.hangNZ = o[30]; e.hangTop = o[31]; e.hangT = o[32];
}
// predict one tick of the player's own movement only (no weapons, no other soldiers)
EXPORT void sim_predict_tick(int i) {
  Ent& e = E[i]; if (!e.alive) return;
  int f = e.fire; e.fire = 0;
  moveEnt(e, TICK * 0.5f); moveEnt(e, TICK * 0.5f);
  e.fire = f;
  e.stunT = maxf(0.f, e.stunT - TICK); e.silentT = maxf(0.f, e.silentT - TICK);
}
// a remote client mirrors the server: it sets the soldier count and pushes events into its own buffer
EXPORT void sim_net_set_count(int n) { ne = n < 1 ? 1 : (n > MAXE ? MAXE : n); }
EXPORT void sim_net_set_events(int n) { nev = n < 0 ? 0 : (n > MAXEV ? MAXEV : n); }
EXPORT float* sim_flag_out() { return flagOut; }
EXPORT int sim_flag_count() { return nFL; }
EXPORT int sim_bt_sector() { return btSector; }
EXPORT int sim_dbg_vpath(float x0, float z0, float x1, float z1, int wide) { static int tmp[MAXP]; NAVG = wide ? vblocked : blocked; int sc = cellOf(x0, z0), gc = cellOf(x1, z1); if (NAVG[sc]) { int f = nearestFree(sc); if (f >= 0) sc = f; } int n = findPath(sc, gc, tmp, MAXP, wide ? 20000 : 5000); NAVG = blocked; return n; }
EXPORT int sim_dbg_vcount() { int n = 0; for (int c = 0; c < GN; c++) n += vblocked[c]; return n; }
// test hook: a bot's state, packed (mode, path length, perch phase, hanging, climbing, target)
EXPORT int sim_bot_dbg(int i) { if (i < 0 || i >= ne) return -1; const Ent& e = E[i]; return e.mode | (mini(e.pathLen, 255) << 2) | ((e.perch & 7) << 10) | ((e.hang ? 1 : 0) << 13) | ((e.climb ? 1 : 0) << 14) | ((e.target & 31) << 15) | ((e.pathI & 255) << 20); }
// match server: rewrite every output buffer from one soldier's point of view
EXPORT void sim_set_view(int slot) { VS = slot >= 0 && slot < ne ? slot : 0; writeOut(); }
// the same remap for this tick's events: entity indices and team numbers, field by field per event type
static float evView[MAXEV * 8];
EXPORT float* sim_events_view() { return evView; }
EXPORT int sim_view_events(int slot) {
  int keep = VS; VS = slot >= 0 && slot < ne ? slot : 0;
  auto I = [](float& f) { int i = (int)f; if (i >= 0 && i < ne) f = (float)vi(i); };
  auto T = [](float& f) { int t = (int)f; if (t == 0 || t == 1) f = (float)vt(t); };
  for (int k = 0; k < nev; k++) {
    float* o = evView + k * 8; const float* src = ev + k * 8;
    for (int j = 0; j < 8; j++) o[j] = src[j];
    switch ((int)o[0]) {
      case EV_SHOT: { int code = (int)o[7], who = (code >> 3) & 31; code = (code & ~(31 << 3)) | (vi(who) << 3); o[7] = (float)code; break; }
      case EV_DAMAGE: case EV_KILL: I(o[1]); I(o[2]); break;
      case EV_SPAWN: case EV_THROW: case EV_KS_EARN: case EV_SCORE: case EV_GUN: case EV_ELIM: I(o[1]); break; // EV_BREAK carries a box number, not a soldier
      case EV_EXPLODE: I(o[4]); break;
      case EV_STREAK: I(o[2]); T(o[3]); break;
      case EV_HELI_DOWN: I(o[2]); break;
      case EV_FLAG: T(o[2]); T(o[3]); I(o[4]); break;
      case EV_TAG: I(o[1]); T(o[3]); break;
      case EV_ROUND: T(o[2]); I(o[3]); T(o[4]); break;
      case EV_BOMB: I(o[2]); break;
      case EV_CTF: T(o[1]); I(o[3]); break;
      case EV_MELEE: I(o[1]); I(o[2]); break;
      case EV_TACT: I(o[2]); if ((int)o[1] == 11) I(o[6]); break;
      case EV_TANK: I(o[1]); break;
      default: break;
    }
  }
  VS = keep;
  return nev;
}
EXPORT void sim_spectate(int on) {
  spectator = on ? 1 : 0;
  if (spectator) { E[0].alive = 0; E[0].x = 0; E[0].z = -40; }
  else if (!E[0].alive) respawn(0);
}

EXPORT float sim_half() { return HALF; }
EXPORT void sim_throw() { E[0].throwReq = 1; }
EXPORT void sim_set_map(int id) { mapId = id >= 0 && id <= 6 ? id : 0; }
EXPORT int sim_map_id() { return mapId; }
EXPORT void sim_use_streak(int k) { if (k >= 0 && k < 3) E[0].ksReq |= 1 << k; }
EXPORT float* sim_ks() { return ksOut; }
EXPORT float* sim_flags() { return flagOut; }
EXPORT void sim_set_mode(int m) { gameMode = m >= 0 && m < NGM ? m : 0; }
EXPORT void sim_set_loadout(int primary) { playerPrimary = primary >= 0 && primary < NWPN && primary != W_PISTOL ? primary : W_CARBINE; pcPrimary = playerPrimary; }
// the player's class: weapons, attachment masks, perk mask, frags and stims
EXPORT void sim_set_class(int primary, int secondary, int att0, int att1, int perks, int lethal, int stims) {
  pcPrimary = primary >= 0 && primary < NWPN ? primary : 0; pcSecondary = secondary >= 0 && secondary < NWPN ? secondary : W_PISTOL;
  pcAtt0 = att0; pcAtt1 = att1; pcPerks = perks; pcLethal = lethal < 0 ? 0 : (lethal > 3 ? 3 : lethal); pcStims = stims ? 1 : 0;
}
// stance and action buttons, held state: crouch, prone, use (plant / defuse); stim is a press
EXPORT void sim_input2(int crouch, int prone, int use, int stim, int melee) {
  Ent& p = E[0];
  p.crouchReq = crouch; p.proneReq = prone; p.use = use; if (melee) p.meleeReq = 1; if (stim) p.stimReq = 1;
}
EXPORT float* sim_mode() { return modeOut; }
EXPORT float* sim_ladders() { return ldOut; }
EXPORT float* sim_zones() { return zoneOut; }
EXPORT int sim_zone_max() { return MAXZ; }
EXPORT void sim_tactical() { E[0].tactReq = 1; }
EXPORT void sim_field() { E[0].fuReq = 1; }
EXPORT void sim_set_gear(int lethalType, int tactType, int fu) { pcLethalType = lethalType >= 0 && lethalType <= 4 ? lethalType : 0; pcTactType = tactType >= 0 && tactType <= 4 ? tactType : 0; pcFu = fu >= -1 && fu <= 3 ? fu : -1; }
EXPORT int sim_ladder_count() { return nld; }
EXPORT float* sim_tags() { return tagOut; }
EXPORT int sim_tag_max() { return MAXT; }
EXPORT void sim_switch(int slot) { E[0].wantSlot = slot < 0 ? 1 - E[0].slot : slot; }
EXPORT int sim_ent_stride() { return ES; }
EXPORT void sim_set_time_limit(float seconds) { timeLimit = seconds; }
EXPORT void sim_set_rules(int r) { rules = r & 15; } // before sim_init; 8 = practice (bots never attack), offline only
EXPORT float* sim_nades() { return nadeOut; }
EXPORT int sim_nade_max() { return MAXN; }
EXPORT float* sim_boxes() { return boxOut; }
EXPORT float* sim_vehicles() { return vehOut; }
EXPORT int sim_vehicle_count() { return NVA; }
EXPORT int sim_vehicle_type(int v) { return v >= 0 && v < NVA ? VH[v].type : 0; }
// seats: total in bits 8 and up, occupied seats as a mask in the low bits (bit 0 the driver)
EXPORT int sim_vehicle_seats(int v) { if (v < 0 || v >= NVA) return 0; const Veh& t = VH[v]; int m = t.driver >= 0 ? 1 : 0; for (int k = 0; k < 3; k++) if (t.pas[k] >= 0) m |= 2 << k; return (VT_SEATS[t.type] << 8) | m; }
EXPORT int sim_box_count() { return nb; }
EXPORT float* sim_ents() { return entOut; }
EXPORT int sim_ent_count() { return ne; }
EXPORT float* sim_events() { return ev; }
EXPORT int sim_event_count() { return nev; }
EXPORT float* sim_state() { return stateOut; }
EXPORT unsigned char* sim_grid() { return blocked; }
EXPORT int sim_grid_size() { return GW; }
// test hooks for destructible cover (the game never calls these)
EXPORT void sim_dbg_blast(float x, float z, float r, float dmg) { structDamage(x, z, r, dmg); }
EXPORT void sim_dbg_blast_team(float x, float z, float r, float dmg, int team) { dmgTeam = team; structDamage(x, z, r, dmg); dmgTeam = -1; }
EXPORT float sim_box_hp(int i) { return i >= 0 && i < nb ? bhp[i] : 0.f; }
EXPORT int sim_dbg_blocked(float x, float z) { return blocked[cellOf(x, z)]; }
// online: the server says a box is gone; drop it from this client's predicting sim so it doesn't walk into thin air
EXPORT void sim_box_remove(int i) { if (i >= 0 && i < nb && bhp[i] > 0) damageBox(i, 1e9f, 0, 0, 0); }
// test hooks for crop concealment
EXPORT void sim_dbg_place(int i, float x, float z, int stance) { if (i < 0 || i >= ne) return; Ent& e = E[i]; e.x = x; e.z = z; e.y = surfaceAt(x, z); e.stance = stance; e.hgt = stance == 2 ? PRONE_H : stance == 1 ? CROUCH_H : STAND_H; e.revT = 0; }
EXPORT int sim_dbg_cansee(int a, int b) { return (a >= 0 && a < ne && b >= 0 && b < ne) ? (int)canSee(E[a], E[b]) : -1; }
EXPORT void sim_dbg_reveal(int i, float t) { if (i >= 0 && i < ne) E[i].revT = t; }
// Salvo Script actions: applied between ticks, so a scripted match replays exactly when the script runs again
EXPORT void sim_sc_heal(int i, float amt) { if (i < 0 || i >= ne || !E[i].alive || amt <= 0.f) return; E[i].health = minf(hpCap(), E[i].health + amt); }
EXPORT void sim_sc_damage(int i, float amt) { if (i < 0 || i >= ne || !E[i].alive || amt <= 0.f || matchOver) return; applyDamage(i, amt, i, SRC_BODY); }
EXPORT void sim_sc_score(int team, int n) { if (team < 0 || team > 1 || matchOver) return; teamScore[team] += n; if (teamScore[team] < 0) teamScore[team] = 0; if ((gameMode == GM_TDM || gameMode == GM_KC || gameMode == GM_DOM || gameMode == GM_HP) && teamScore[team] >= scoreLimit) matchOver = 1; }
EXPORT void sim_sc_end() { matchOver = 1; }
// raw reads for scripts: slot indices and team numbers as the sim stores them, never remapped for a viewer, so the
// browser (any view, any Theater seat) and the match server see the same values and a script decides the same way
EXPORT float sim_sc_get(int i, int f) {
  if (i < 0 || i >= ne) return 0.f; const Ent& e = E[i];
  switch (f) { case 0: return e.x; case 1: return e.y; case 2: return e.z; case 3: return e.health; case 4: return (float)e.alive; case 5: return (float)e.team;
    case 6: return (float)e.kills; case 7: return (float)e.deaths; case 8: return (float)e.score; case 9: return (float)e.wpn[e.slot]; case 10: return (float)e.bot; case 11: return (float)e.benched; }
  return 0.f;
}
// script collision: an axis-aligned box that blocks movement, bullets and sight like any wall, reusing freed slots
static void setBoxOut(int i) { float* o = boxOut + i * 7; o[0] = boxes[i].x0; o[1] = boxes[i].y0; o[2] = boxes[i].z0; o[3] = boxes[i].x1; o[4] = boxes[i].y1; o[5] = boxes[i].z1; o[6] = (float)boxes[i].kind; }
EXPORT int sim_sc_box_add(float cx, float cz, float hx, float hz, float y0, float y1, float hp) {
  if (!(hx > 0.05f) || !(hz > 0.05f) || !(y1 > y0) || hx > 20.f || hz > 20.f) return -1;
  int i = -1; for (int k = 0; k < nb; k++) if (boxes[k].kind == K_SCRIPT && boxes[k].y1 < -50.f) { i = k; break; }
  if (i < 0) { if (nb >= MAXB) return -1; i = nb++; }
  Box& b = boxes[i]; b.x0 = cx - hx; b.x1 = cx + hx; b.z0 = cz - hz; b.z1 = cz + hz; b.y0 = y0; b.y1 = y1; b.kind = K_SCRIPT; bhp[i] = hp > 0 ? hp : 0.f; scriptMax[i] = bhp[i]; scriptTeam[i] = -1;
  setBoxOut(i);
  buildNavCells((int)(b.x0 + HALF) - 3, (int)(b.x1 + HALF) + 3, (int)(b.z0 + HALF) - 3, (int)(b.z1 + HALF) + 3);
  return i;
}
EXPORT void sim_sc_box_team(int i, int team) { if (i >= 0 && i < nb && boxes[i].kind == K_SCRIPT) scriptTeam[i] = team >= 0 && team <= 1 ? team : -1; }
EXPORT void sim_sc_box_damage(int i, float dmg) { // a script wearing down its own breakable prop (sabotage and the like)
  if (i < 0 || i >= nb || boxes[i].kind != K_SCRIPT || bhp[i] <= 0 || !(dmg > 0)) return;
  const Box& b = boxes[i]; damageBox(i, dmg, (b.x0 + b.x1) * 0.5f, (b.y0 + b.y1) * 0.5f, (b.z0 + b.z1) * 0.5f);
}
EXPORT void sim_sc_box_remove(int i) {
  if (i < 0 || i >= nb || boxes[i].kind != K_SCRIPT || boxes[i].y1 < -50.f) return;
  const Box bx = boxes[i]; boxes[i].y0 = -60.f; boxes[i].y1 = -59.f; bhp[i] = 0; scriptMax[i] = 0; setBoxOut(i);
  buildNavCells((int)(bx.x0 + HALF) - 3, (int)(bx.x1 + HALF) + 3, (int)(bx.z0 + HALF) - 3, (int)(bx.z1 + HALF) + 3);
}
// a script's bot objectives: slot 0..3 per team; kind 0 attack (box: a script prop to shoot, -1 none), 1 defend; weight is
// the share of patrol decisions that go to it (all of a team's goals together are capped at 95%)
EXPORT void sim_sc_bot_goal(int team, int slot, float x, float z, float r, float w, int kind, int box) {
  if (team < 0 || team > 1 || slot < 0 || slot > 3) return;
  ScriptGoal& g = SGL[team][slot]; g.x = x; g.z = z; g.r = r > 0.5f ? r : 0.5f; g.w = w > 0 ? minf(w, 1.f) : 0.f; g.kind = kind; g.box = box; g.on = g.w > 0;
}
// the nearest open ground (a cell soldiers can stand in) to a spot, one axis at a time
EXPORT float sim_sc_open(float x, float z, int axis) { int c = nearestFree(cellOf(x, z)); if (c < 0) return axis ? z : x; return axis ? cellZ(c) : cellX(c); }
// the map's objective points (the Domination / Conquest flag sites, laid out for every mode), for script devices
EXPORT int sim_sc_point_count() { return nFL; }
EXPORT float sim_sc_point(int k, int axis) { if (k < 0 || k >= nFL) return 0.f; return axis ? FL[k].z : FL[k].x; }
EXPORT int sim_sc_team_score(int t) { return t >= 0 && t <= 1 ? teamScore[t] : 0; }
EXPORT void sim_sc_weapon(int i, int wid) { if (i < 0 || i >= ne || wid < 0 || wid >= NWPN) return; Ent& e = E[i]; e.wpn[e.slot] = wid; derive(e); e.mag = e.mcap[e.slot]; e.reloadT = 0; }
