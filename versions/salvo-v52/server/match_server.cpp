// Salvo dedicated match server.
// Runs the same C++ simulation as the browser build (sim.cpp compiled natively) at a fixed 60 Hz tick,
// owns the match state, and talks to browser clients over WebSocket.
//
//   client -> server   text  {"t":"hello", ...}   join (name, class, session token, private code, resume key)
//                      bin   [1][u32 seq][7 x i16] one input tick, same record the replay system uses
//                      text  {"t":"ping","c":ms,"rtt":ms}
//   server -> client   text  {"t":"welcome", ...} slot, team, match header, resume key
//                      bin   [2] snapshot at 20 Hz: ack, recoil, player state, changed world blocks,
//                                changed / relevant soldiers, and this player's view of the events
//                      text  {"t":"roster"}, {"t":"end"}, {"t":"pong"}, {"t":"kick"}
//
// Every buffer is written from the receiving player's point of view by the sim itself (sim_set_view),
// so the browser renderer works unchanged: you are always soldier 0 on team 0.
//
// Optional: --services http://host:port --secret KEY connects to the Rust services (accounts, matchmaking,
// progression, telemetry, moderation) through their versioned /v1 HTTP interface.

#include <arpa/inet.h>
#include <fcntl.h>
#include <netdb.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <poll.h>
#include <signal.h>
#include <sys/prctl.h>
#include <sys/socket.h>
#include <time.h>
#include <unistd.h>

#include <array>
#include <cerrno>
#include <cmath>
#include <cstdarg>
#include <mutex>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <map>
#include <set>
#include <memory>
#include <string>
#include <thread>
#include <vector>

#include "crypto.h"
#include "vendor/quickjs/quickjs.h"
#include "script_bundle.h"

// ---------- the simulation (sim.cpp, built with -DNATIVE) ----------
extern "C" {
void sim_init(unsigned seed, int allies, int enemies, int difficulty, int limit);
void sim_tick();
void sim_clear_events();
unsigned sim_tick_count();
unsigned sim_checksum();
void sim_input_e(int i, float wx, float wz, int jump, int sprint, int fire, int reload, int ads, float dx, float dy, float dz);
void sim_input2_e(int i, int crouch, int prone, int use, int stim, int melee);
void sim_request_e(int i, int kind, int arg);
void sim_set_rewind(int i, int ticks);
void sim_set_human(int i, int on, int primary, int secondary, int att0, int att1, int perks, int lethal, int tacts, int lethalType, int tactType, int fu);
void sim_write_state(int i);
int sim_team(int i);
int sim_is_bot(int i);
int sim_match_over();
float* sim_move_buf();
void sim_get_move(int i);
void sim_set_view(int slot);
float* sim_events_view();
int sim_view_events(int slot);
void sim_spectate(int on);
void sim_set_map(int id);
void sim_set_mode(int m);
void sim_set_loadout(int primary);
void sim_set_class(int primary, int secondary, int att0, int att1, int perks, int lethal, int stims);
void sim_set_gear(int lethalType, int tactType, int fu);
void sim_set_time_limit(float seconds);
void sim_set_rules(int r);
float* sim_ents();
int sim_ent_count();
float* sim_events();
int sim_event_count();
float sim_sc_get(int i, int f);
int sim_sc_team_score(int t);
int sim_sc_point_count();
int sim_map_id();
int sim_sc_box_add(float cx, float cz, float hx, float hz, float y0, float y1, float hp);
void sim_sc_box_remove(int i);
void sim_sc_box_damage(int i, float dmg);
void sim_sc_box_team(int i, int team);
float sim_sc_open(float x, float z, int axis);
void sim_sc_bot_goal(int team, int slot, float x, float z, float r, float w, int kind, int box);
float sim_box_hp(int i);
float sim_sc_point(int k, int axis);
void sim_sc_heal(int i, float amt);
void sim_sc_damage(int i, float amt);
void sim_sc_score(int team, int n);
void sim_sc_end();
void sim_sc_weapon(int i, int wid);
int sim_event_count();
float* sim_state();
float* sim_ks();
float* sim_flags();
float* sim_mode();
float* sim_tags();
float* sim_nades();
float* sim_zones();
int sim_tag_max();
int sim_nade_max();
int sim_zone_max();
}

static const int PROTO = 2;          // bump on any wire change; clients with another version are refused
static const int ES = 24, RECW = 7, MOVEN = 33;
static const int SNAP_EVERY = 3;     // 60 Hz sim, 20 Hz snapshots
static const int MAXE = 32;

static double nowSec() { timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec * 1e-9; }
static long wallSec() { return (long)time(nullptr); }
static void logf(const char* fmt, ...) __attribute__((format(printf, 1, 2)));
static void logf(const char* fmt, ...) {
  char b[1024]; va_list ap; va_start(ap, fmt); vsnprintf(b, sizeof b, fmt, ap); va_end(ap);
  time_t t = time(nullptr); char ts[32]; strftime(ts, sizeof ts, "%H:%M:%S", localtime(&t));
  fprintf(stderr, "[%s] %s\n", ts, b); fflush(stderr);
}

// ---------- tiny JSON helpers (flat objects from our own clients and services only) ----------
static std::string jstr(const std::string& j, const char* key, size_t maxLen = 64) {
  std::string k = std::string("\"") + key + "\""; size_t p = j.find(k); if (p == std::string::npos) return "";
  p = j.find(':', p + k.size()); if (p == std::string::npos) return "";
  p = j.find_first_not_of(" \t\r\n", p + 1); if (p == std::string::npos || j[p] != '"') return "";
  std::string o; for (size_t i = p + 1; i < j.size() && o.size() < maxLen; i++) { char c = j[i]; if (c == '\\' && i + 1 < j.size()) { o += j[++i]; continue; } if (c == '"') break; o += c; }
  return o;
}
static double jnum(const std::string& j, const char* key, double d) {
  std::string k = std::string("\"") + key + "\""; size_t p = j.find(k); if (p == std::string::npos) return d;
  p = j.find(':', p + k.size()); if (p == std::string::npos) return d;
  char* end; double v = strtod(j.c_str() + p + 1, &end); if (end == j.c_str() + p + 1 || !std::isfinite(v)) return d; return v;
}
static std::string esc(const std::string& s) {
  std::string o; for (char c : s) { if (c == '"' || c == '\\') { o += '\\'; o += c; } else if ((unsigned char)c < 0x20) o += ' '; else o += c; } return o;
}
// full JSON string escaping (esc() above flattens control characters, which a script's newlines can't survive)
static std::string escJson(const std::string& s) {
  std::string o; char u[8];
  for (unsigned char c : s) { if (c == '"' || c == '\\') { o += '\\'; o += (char)c; } else if (c == '\n') o += "\\n"; else if (c == '\t') o += "\\t"; else if (c == '\r') o += "\\r";
    else if (c < 0x20) { snprintf(u, sizeof u, "\\u%04x", c); o += u; } else o += (char)c; }
  return o;
}
// names: printable, trimmed, 2-16 characters
static std::string cleanName(std::string n) {
  std::string o; for (unsigned char c : n) if (c >= 0x20 && c != 0x7f && c != '<' && c != '>' && c != '&') o += (char)c;
  while (!o.empty() && o.back() == ' ') o.pop_back(); while (!o.empty() && o[0] == ' ') o.erase(0, 1);
  if (o.size() > 16) o.resize(16); if (o.size() < 2) o = "Player";
  return o;
}

// ---------- configuration ----------
struct Config {
  int port = 7777, mode = 0, map = 0, team = 6, diff = 1, lim = 30, timeMin = 10, maxHumans = 12, rules = 0; // rules: 1 Hardcore, 2 Cranked, 4 Headshots only
  std::string code;             // private match: clients must send this code
  std::string services, secret; // Rust services base URL and the shared HMAC secret
  std::string id = "local", publicUrl;
  std::vector<int> playlist;    // modes to rotate through after each match
  bool requireAuth = false;
  bool ranked = false;          // competitive rules: Hardpoint / S&D / Domination in rotation, 4v4, arenas only, results move ranked SR
  int sumEvery = 60;            // replay checkpoints (ticks)
  std::string script;           // Salvo Script source run by this server every match (--script FILE), empty for none
  std::string params = "{}";    // the script's @editable settings, a JSON object (--param Name=Value, repeatable)
};
static Config C;

// ---------- minimal blocking HTTP client for the services interface, run off the tick thread ----------
static bool parseUrl(const std::string& url, std::string& host, int& port, std::string& path) {
  if (url.rfind("http://", 0) != 0) return false;
  std::string r = url.substr(7); size_t sl = r.find('/'); std::string hp = r.substr(0, sl); path = sl == std::string::npos ? "" : r.substr(sl);
  size_t c = hp.find(':'); host = hp.substr(0, c); port = c == std::string::npos ? 80 : atoi(hp.c_str() + c + 1);
  return !host.empty();
}
static std::string httpPost(const std::string& base, const std::string& route, const std::string& body, int* status) {
  std::string host, path; int port; *status = 0;
  if (!parseUrl(base, host, port, path)) return "";
  addrinfo hints{}, *res = nullptr; hints.ai_socktype = SOCK_STREAM;
  if (getaddrinfo(host.c_str(), std::to_string(port).c_str(), &hints, &res) != 0) return "";
  int fd = socket(res->ai_family, SOCK_STREAM, 0);
  timeval tv{ 3, 0 }; setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv); setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof tv);
  if (connect(fd, res->ai_addr, res->ai_addrlen) != 0) { close(fd); freeaddrinfo(res); return ""; }
  freeaddrinfo(res);
  std::string req = "POST " + path + route + " HTTP/1.1\r\nHost: " + host + "\r\nContent-Type: application/json\r\nX-Salvo-Server: " + C.id +
                    "\r\nX-Salvo-Proto: " + std::to_string(PROTO) + "\r\nX-Salvo-Auth: " + crypto::hex(crypto::hmac256(C.secret, body)) +
                    "\r\nContent-Length: " + std::to_string(body.size()) + "\r\nConnection: close\r\n\r\n" + body;
  if (send(fd, req.data(), req.size(), MSG_NOSIGNAL) < 0) { close(fd); return ""; }
  std::string resp; char buf[4096]; ssize_t n;
  while ((n = recv(fd, buf, sizeof buf, 0)) > 0 && resp.size() < (1 << 20)) resp.append(buf, n);
  close(fd);
  if (resp.size() > 12) *status = atoi(resp.c_str() + 9);
  size_t b = resp.find("\r\n\r\n"); return b == std::string::npos ? "" : resp.substr(b + 4);
}
static void postAsync(const std::string& route, const std::string& body) {
  if (C.services.empty()) return;
  std::thread([route, body]() { int st; httpPost(C.services, route, body, &st); if (st != 200) logf("services %s -> %d", route.c_str(), st); }).detach();
}

// session tokens from the account service: base64url(payload) "." hex(HMAC-SHA256(secret, payload))
struct Identity { bool ok = false; std::string sub, name; };
static Identity verifyToken(const std::string& tok) {
  Identity id; if (C.secret.empty() || tok.empty()) return id;
  size_t d = tok.find('.'); if (d == std::string::npos) return id;
  std::string body = tok.substr(0, d), mac = tok.substr(d + 1);
  if (!crypto::same(crypto::hex(crypto::hmac256(C.secret, body)), mac)) return id;
  std::string pl = crypto::b64urlDecode(body);
  if (jnum(pl, "exp", 0) < wallSec()) return id;
  if ((int)jnum(pl, "v", 0) != 1) return id;
  id.sub = jstr(pl, "sub", 40); id.name = cleanName(jstr(pl, "name", 32)); id.ok = !id.sub.empty();
  return id;
}

// ---------- connections ----------
struct Client {
  int fd = -1; bool ws = false, closing = false;
  std::string in, out;
  std::string ip;
  // match
  int slot = -1; std::string name = "Player", account, resume;
  std::deque<std::array<int16_t, RECW>> inputs; uint32_t lastSeq = 0, recvSeq = 0;
  std::array<int16_t, RECW> last{};
  int starve = 0, rtt = 80, drops = 0;
  float recP = 0, recY = 0;
  std::vector<float> evq;            // this player's view of the events since the last snapshot
  std::vector<float> sentEnt, sentBlk[7];
  int snapN = 0;
  double lastHeard = 0, joined = 0;
  // anti-cheat signals
  float lastDx = 0, lastDy = 0, lastDz = 1; int snapFlags = 0; double flagWindow = 0; int burst = 0;
  int kills = 0, deaths = 0, score = 0, headshots = 0;
};
static std::vector<std::unique_ptr<Client>> clients;
struct Reserved { int slot; std::string name, account; double until; };
static std::map<std::string, Reserved> reserved; // resume key -> slot kept for a dropped player
static std::vector<std::string> bannedAccounts; static std::mutex banMu;

static void wsSend(Client& c, int op, const char* data, size_t n) {
  if (c.out.size() > (4u << 20)) { c.closing = true; return; } // a client that can't keep up is dropped rather than buffered forever
  unsigned char h[10]; size_t hl = 2; h[0] = 0x80 | op;
  if (n < 126) h[1] = (unsigned char)n;
  else if (n < 65536) { h[1] = 126; h[2] = n >> 8; h[3] = n & 255; hl = 4; }
  else { h[1] = 127; for (int i = 0; i < 8; i++) h[2 + i] = (n >> ((7 - i) * 8)) & 255; hl = 10; }
  c.out.append((char*)h, hl); c.out.append(data, n);
}
static void sendText(Client& c, const std::string& s) { wsSend(c, 1, s.data(), s.size()); }
static void kick(Client& c, const std::string& why) { sendText(c, "{\"t\":\"kick\",\"why\":\"" + esc(why) + "\"}"); wsSend(c, 8, "", 0); c.closing = true; logf("kick %s: %s", c.name.c_str(), why.c_str()); }

// ---------- the match ----------
struct Match { unsigned seed = 1; int mode = 0, map = 0, ne = 0; long started = 0; int overTicks = -1; int number = 0; std::set<std::string> left; } M;
static int humanAt[MAXE]; // client index+1 controlling each slot, 0 = bot

// ---------- server replays ----------
// Everything that changes the match from outside the sim is logged per tick: human inputs, seats taken and
// given back, lag-compensation windows. The native sim (built with clang) is bit-identical to the browser's
// WebAssembly build, so any client can rebuild the whole match exactly from the seed and this log.
struct Op { uint32_t tick; uint8_t kind, slot; int16_t v[10]; };
static std::vector<Op> recOps; static std::vector<uint32_t> recSums;
// who sits in each slot, over time: scripts see names, so the Theater must see the same ones at the same ticks.
// An entry made at tick t is visible to the script runs after the tick that ends at t + 1 and later.
struct NameEntry { uint32_t tick; int slot; std::string name; };
static std::vector<NameEntry> recNames;
// saved script data applied to a slot (a player's blob when they sit down; null when they leave), for the Theater
struct SaveEntry { uint32_t tick; int slot; std::string data; bool null_; };
static std::vector<SaveEntry> recSaves;
struct PendingLoad { int slot; std::string account, data; bool found; };
static std::vector<PendingLoad> pendingLoads; static std::mutex loadMu;
static std::map<std::string, std::string> savedCache; // what this server last saved per account, so a quick rejoin never reads a stale copy
static std::map<int, std::string> replays; // match number -> finished replay JSON (last few kept)
static void recOp(uint8_t kind, int slot, const int16_t* v, int n) {
  Op o{}; o.tick = sim_tick_count(); o.kind = kind; o.slot = (uint8_t)slot; for (int i = 0; i < n && i < 10; i++) o.v[i] = v[i];
  recOps.push_back(o);
}

static bool roundMode(int m) { return m == 5 || m == 13 || m == 14 || m == 15; }
static std::string headerJson() {
  char b[512];
  snprintf(b, sizeof b, "{\"v\":1,\"seed\":%u,\"team\":%d,\"diff\":%d,\"lim\":%d,\"map\":%d,\"mode\":%d,\"wpn\":0,\"spect\":0,\"time\":%d,\"rules\":%d,\"at\":%ld000}",
           M.seed, C.team, C.diff, C.lim, M.map, M.mode, roundMode(M.mode) ? 0 : C.timeMin * 60, C.rules, wallSec());
  std::string h = b;
  if (!C.script.empty()) h.insert(h.size() - 1, ",\"script\":\"" + escJson(C.script) + "\"" + (C.params == "{}" ? "" : ",\"params\":" + C.params));
  return h;
}
static std::string rosterJson() {
  std::string o = "{\"t\":\"roster\",\"names\":{";
  bool first = true;
  for (auto& cp : clients) { Client& c = *cp; if (c.slot < 0) continue; if (!first) o += ","; first = false; o += "\"" + std::to_string(c.slot) + "\":\"" + esc(c.name) + "\""; }
  for (auto& r : reserved) { if (!first) o += ","; first = false; o += "\"" + std::to_string(r.second.slot) + "\":\"" + esc(r.second.name) + " (away)\""; }
  return o + "}}";
}
static void broadcastRoster() { std::string r = rosterJson(); for (auto& c : clients) if (c->slot >= 0) sendText(*c, r); }

// ---------- map vote between matches ----------
// When the server rotates maps, the end of a match offers three maps that suit the next mode; every seated player
// gets one vote (changeable) during the 8 s intermission. Most votes wins; a tie goes to the earliest option.
static int voteOpt[3] = { -1, -1, -1 }, voteMode = -1;
static std::map<Client*, int> votes;
static int nextModeFor(int number) { return !C.playlist.empty() ? C.playlist[(number - 1) % C.playlist.size()] : C.mode; }
static bool mapFits(int mode, int map) { if (C.ranked) return map < 4; if (mode == 13) return map < 4; if (mode == 10 || mode == 11) return map >= 4; return map <= 6; }
static void voteCounts(int* n) { n[0] = n[1] = n[2] = 0; for (auto& v : votes) if (v.second >= 0 && v.second < 3) n[v.second]++; }
static void broadcastVotes() {
  int n[3]; voteCounts(n); char b[96]; snprintf(b, sizeof b, "{\"t\":\"votes\",\"n\":[%d,%d,%d]}", n[0], n[1], n[2]);
  for (auto& c : clients) if (c->slot >= 0) sendText(*c, b);
}
static int vetoBan[2] = { -1, -1 };
static void broadcastVeto() { // each player sees [their team's strike, the other team's]
  for (auto& c : clients) if (c->slot >= 0) {
    const int tm = sim_team(c->slot) ? 1 : 0; char b[128];
    snprintf(b, sizeof b, "{\"t\":\"veto\",\"maps\":[%d,%d,%d],\"banned\":[%d,%d],\"mode\":%d}", voteOpt[0], voteOpt[1], voteOpt[2], vetoBan[tm], vetoBan[1 - tm], voteMode);
    sendText(*c, b);
  }
}
static void openVote() {
  votes.clear(); voteOpt[0] = voteOpt[1] = voteOpt[2] = -1;
  if (C.map >= 0) return; // a fixed map: nothing to vote on
  voteMode = nextModeFor(M.number + 1);
  int pool[7], np = 0; for (int m = 0; m <= 6; m++) if (mapFits(voteMode, m) && m != M.map) pool[np++] = m;
  if (np == 0) for (int m = 0; m <= 6; m++) if (mapFits(voteMode, m)) pool[np++] = m;
  for (int k = 0; k < 3 && np > 0; k++) { int i = rand() % np; voteOpt[k] = pool[i]; pool[i] = pool[--np]; }
  vetoBan[0] = vetoBan[1] = -1;
  if (C.ranked) { broadcastVeto(); return; }
  char b[160]; snprintf(b, sizeof b, "{\"t\":\"vote\",\"mode\":%d,\"maps\":[%d,%d,%d],\"secs\":8}", voteMode, voteOpt[0], voteOpt[1], voteOpt[2]);
  for (auto& c : clients) if (c->slot >= 0) sendText(*c, b);
}
static int voteWinner() {
  if (voteOpt[0] < 0) return -1;
  if (C.ranked) { // pick the remaining map; a team that didn't strike leaves the choice to chance
    int left[3], n = 0; for (int k = 0; k < 3; k++) if (k != vetoBan[0] && k != vetoBan[1]) left[n++] = k;
    return voteOpt[left[n > 1 ? rand() % n : 0]];
  }
  int n[3]; voteCounts(n); int best = 0; for (int k = 1; k < 3; k++) if (voteOpt[k] >= 0 && n[k] > n[best]) best = k;
  return voteOpt[best];
}
// ---------- Salvo Script on the server ----------
// The same language the browser runs offline (salvoscript.js), embedded through QuickJS. The script reads and acts
// on the sim between ticks only, through the sim_sc_* calls, and its random numbers come from the match seed, so the
// match stays deterministic: the replay header carries the script and the Theater runs it again to the same result.
// What it shows (Print, Announce, the HUD lines) goes to every seated player as {"t":"script"} messages.
namespace sc {
static JSRuntime* rt = nullptr; static JSContext* ctx = nullptr; static bool on = false;
static std::string hud, zones, props; static int evFrom = 0; static double windowT = 0; static int sentInWindow = 0; static double deadline = 0;
static std::string humanName(int slot) {
  std::string n; uint32_t now = sim_tick_count();
  for (auto& e : recNames) if (e.slot == slot && e.tick < now) n = e.name;
  return n;
}
static void out(const std::string& kind, const std::string& json) {
  std::string m = "{\"t\":\"script\",\"k\":\"" + kind + "\"," + json.substr(1);
  if (kind == "hud") { if (m == hud) return; hud = m; }
  else if (kind == "zones") { if (m == zones) return; zones = m; }
  else if (kind == "props") { if (m == props) return; props = m; }
  else {
    logf("script %s: %s", kind.c_str(), json.c_str());
    double t = nowSec(); if (t - windowT > 1) { windowT = t; sentInWindow = 0; }
    if (++sentInWindow > 20) return; // a script printing every tick floods nobody: at most 20 lines a second go out
  }
  for (auto& c : clients) if (c->slot >= 0 && !c->closing) sendText(*c, m);
}
static int argI(JSContext* x, JSValueConst v) { int32_t i = 0; JS_ToInt32(x, &i, v); return i; }
static double argF(JSContext* x, JSValueConst v) { double d = 0; JS_ToFloat64(x, &d, v); return d; }
#define SCF(name) static JSValue name(JSContext* x, JSValueConst, int argc, JSValueConst* a)
#define A(k) (k < argc ? a[k] : JS_UNDEFINED)
SCF(f_tick) { (void)argc; (void)a; return JS_NewInt64(x, sim_tick_count()); }
SCF(f_count) { (void)argc; (void)a; return JS_NewInt32(x, sim_ent_count()); }
SCF(f_get) { return JS_NewFloat64(x, (double)sim_sc_get(argI(x, A(0)), argI(x, A(1)))); }
SCF(f_tscore) { return JS_NewInt32(x, sim_sc_team_score(argI(x, A(0)))); }
SCF(f_heal) { sim_sc_heal(argI(x, A(0)), (float)argF(x, A(1))); return JS_UNDEFINED; }
SCF(f_damage) { sim_sc_damage(argI(x, A(0)), (float)argF(x, A(1))); return JS_UNDEFINED; }
SCF(f_score) { sim_sc_score(argI(x, A(0)), argI(x, A(1))); return JS_UNDEFINED; }
SCF(f_end) { (void)argc; (void)a; sim_sc_end(); return JS_UNDEFINED; }
SCF(f_weapon) { sim_sc_weapon(argI(x, A(0)), argI(x, A(1))); return JS_UNDEFINED; }
SCF(f_pcount) { (void)argc; (void)a; return JS_NewInt32(x, sim_sc_point_count()); }
SCF(f_mapid) { (void)argc; (void)a; return JS_NewInt32(x, sim_map_id()); }
SCF(f_point) { return JS_NewFloat64(x, (double)sim_sc_point(argI(x, A(0)), argI(x, A(1)))); }
SCF(f_boxadd) { return JS_NewInt32(x, sim_sc_box_add((float)argF(x, A(0)), (float)argF(x, A(1)), (float)argF(x, A(2)), (float)argF(x, A(3)), (float)argF(x, A(4)), (float)argF(x, A(5)), (float)argF(x, A(6)))); }
SCF(f_boxdmg) { sim_sc_box_damage(argI(x, A(0)), (float)argF(x, A(1))); return JS_UNDEFINED; }
SCF(f_botgoal) { sim_sc_bot_goal(argI(x, A(0)), argI(x, A(1)), (float)argF(x, A(2)), (float)argF(x, A(3)), (float)argF(x, A(4)), (float)argF(x, A(5)), argI(x, A(6)), argI(x, A(7))); return JS_UNDEFINED; }
SCF(f_open) { return JS_NewFloat64(x, (double)sim_sc_open((float)argF(x, A(0)), (float)argF(x, A(1)), argI(x, A(2)))); }
SCF(f_boxteam) { sim_sc_box_team(argI(x, A(0)), argI(x, A(1))); return JS_UNDEFINED; }
SCF(f_boxhp) { return JS_NewFloat64(x, (double)sim_box_hp(argI(x, A(0)))); }
SCF(f_boxrem) { sim_sc_box_remove(argI(x, A(0))); return JS_UNDEFINED; }
SCF(f_name) { return JS_NewString(x, humanName(argI(x, A(0))).c_str()); }
SCF(f_events) { (void)argc; (void)a; // this tick's events, raw
  int n = sim_event_count(); const float* ev = sim_events(); JSValue arr = JS_NewArray(x);
  for (int k = evFrom * 8; k < n * 8; k++) JS_SetPropertyUint32(x, arr, (uint32_t)(k - evFrom * 8), JS_NewFloat64(x, (double)ev[k]));
  return arr;
}
SCF(f_out) {
  const char* k = JS_ToCString(x, A(0)); const char* j = JS_ToCString(x, A(1));
  if (k && j && j[0] == '{') out(k, j);
  if (k) JS_FreeCString(x, k); if (j) JS_FreeCString(x, j);
  return JS_UNDEFINED;
}
#undef SCF
#undef A
// a runaway script (an engine-level hang the step budget can't see) is stopped after 50 ms of one call
static int interrupt(JSRuntime*, void*) { return deadline > 0 && nowSec() > deadline; }
static std::string exception() {
  JSValue e = JS_GetException(ctx); const char* m = JS_ToCString(ctx, e); std::string r = m ? m : "error"; if (m) JS_FreeCString(ctx, m); JS_FreeValue(ctx, e); return r;
}
static bool init() {
  rt = JS_NewRuntime(); JS_SetMemoryLimit(rt, 64 << 20); JS_SetMaxStackSize(rt, 1 << 20); JS_SetInterruptHandler(rt, interrupt, nullptr);
  ctx = JS_NewContext(rt);
  JSValue g = JS_GetGlobalObject(ctx), S = JS_NewObject(ctx);
  struct { const char* n; JSCFunction* f; int len; } fns[] = { { "tick", f_tick, 0 }, { "count", f_count, 0 }, { "get", f_get, 2 }, { "teamScore", f_tscore, 1 },
    { "heal", f_heal, 2 }, { "damage", f_damage, 2 }, { "score", f_score, 2 }, { "end", f_end, 0 }, { "weapon", f_weapon, 2 }, { "name", f_name, 1 }, { "pointCount", f_pcount, 0 }, { "mapId", f_mapid, 0 }, { "boxAdd", f_boxadd, 7 }, { "boxRemove", f_boxrem, 1 }, { "boxDamage", f_boxdmg, 2 }, { "boxHp", f_boxhp, 1 }, { "botGoal", f_botgoal, 8 }, { "open", f_open, 3 }, { "boxTeam", f_boxteam, 2 }, { "point", f_point, 2 }, { "events", f_events, 0 }, { "out", f_out, 2 } };
  for (auto& f : fns) JS_SetPropertyStr(ctx, S, f.n, JS_NewCFunction(ctx, f.f, f.n, f.len));
  JS_SetPropertyStr(ctx, g, "__sim", S); JS_FreeValue(ctx, g);
  JSValue r = JS_Eval(ctx, (const char*)SCRIPT_JS, SCRIPT_JS_LEN, "salvoscript.js", JS_EVAL_TYPE_GLOBAL);
  if (JS_IsException(r)) { logf("script engine failed to load: %s", exception().c_str()); return false; }
  JS_FreeValue(ctx, r); return true;
}
// call a global function with string/number arguments; returns its string result ("" when it returns nothing)
static std::string call(const char* fn, std::vector<JSValue> args) {
  JSValue g = JS_GetGlobalObject(ctx), f = JS_GetPropertyStr(ctx, g, fn);
  deadline = nowSec() + 0.05;
  JSValue r = JS_Call(ctx, f, JS_UNDEFINED, (int)args.size(), args.data());
  deadline = 0;
  std::string o;
  if (JS_IsException(r)) { o = "!" + exception(); }
  else if (JS_IsString(r)) { const char* c = JS_ToCString(ctx, r); o = c ? c : ""; if (c) JS_FreeCString(ctx, c); }
  JS_FreeValue(ctx, r); JS_FreeValue(ctx, f); JS_FreeValue(ctx, g); for (auto& a : args) JS_FreeValue(ctx, a);
  return o;
}
static std::string check(const std::string& src) { return call("__check", { JS_NewStringLen(ctx, src.data(), src.size()), JS_NewString(ctx, C.params.c_str()) }); }
// right after the sim is set up for a match, before slot 0 is handed to the bots (the Theater starts it there too)
static void start() {
  hud.clear(); zones.clear(); props.clear(); on = false; if (C.script.empty() || !ctx) return;
  std::string e = call("__start", { JS_NewStringLen(ctx, C.script.data(), C.script.size()), JS_NewInt64(ctx, M.seed), JS_NewString(ctx, C.params.c_str()) });
  if (!e.empty()) { logf("script not run: %s", e.c_str()); return; }
  on = true; JS_RunGC(rt);
}
static void afterTick() {
  if (!on) return;
  std::string e = call("__after", {});
  if (!e.empty() && e[0] == '!') { logf("script engine stopped: %s", e.c_str() + 1); on = false; out("err", "{\"s\":\"Script stopped by the server\"}"); }
}
static std::string store; // the services store: the script's name from its first comment line
static bool persists() { return on && call("__persists", {}) == "1"; }
static void load(int slot, const std::string* data) {
  if (!on) return;
  call("__load", { JS_NewInt32(ctx, slot), data ? JS_NewStringLen(ctx, data->data(), data->size()) : JS_NULL });
  recSaves.push_back({ sim_tick_count(), slot, data ? *data : std::string(), data == nullptr });
}
static std::string save(int slot) { return on ? call("__save", { JS_NewInt32(ctx, slot) }) : std::string(); }
static void welcome(Client& c) { if (!hud.empty()) sendText(c, hud); if (!zones.empty()) sendText(c, zones); if (!props.empty()) sendText(c, props); }
} // namespace sc

static void startMatch() {
  const int voted = voteWinner(); voteOpt[0] = -1; votes.clear();
  M.number++;
  if (!C.playlist.empty()) M.mode = C.playlist[(M.number - 1) % C.playlist.size()]; else M.mode = C.mode;
  M.map = C.map >= 0 ? C.map : voted >= 0 ? voted : (M.number - 1) % 4;
  if (C.ranked && M.map >= 4) M.map = (M.number - 1) % 4;
  if (M.mode == 13 && M.map >= 4) M.map = 0;              // Standoff is two on two: arenas only
  if (M.map > 6) M.map = 0;
  if ((M.mode == 10 || M.mode == 11) && M.map < 4) M.map = 4 + (M.number - 1) % 3; // Conquest and Breakthrough: the large maps, in rotation
  M.seed = (unsigned)(nowSec() * 1000003.0) ^ (unsigned)rand();
  sim_set_loadout(0); sim_set_class(0, 4, 0, 0, 0, 1, 0); sim_set_gear(0, 0, -1);
  sim_set_map(M.map); sim_set_mode(M.mode);
  sim_spectate(0); sim_set_rules(C.rules);
  sim_init(M.seed, C.team - 1, C.team, C.diff, C.lim);
  sim_spectate(0);
  sim_set_time_limit(roundMode(M.mode) ? 0 : C.timeMin * 60.f);
  recNames.clear(); recSaves.clear(); { std::lock_guard<std::mutex> g(loadMu); pendingLoads.clear(); }
  sc::start();
  M.ne = sim_ent_count(); M.started = wallSec(); M.overTicks = -1; M.left.clear();
  for (int i = 0; i < MAXE; i++) humanAt[i] = 0;
  sim_set_human(0, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1); // slot 0 starts as a bot like the rest
  reserved.clear();
  recOps.clear(); recSums.clear();
  logf("match %d: mode %d map %d seed %u, %d soldiers", M.number, M.mode, M.map, M.seed, M.ne);
}

// pick a bot slot for a joining player: the team with fewer humans in team modes
static bool ffa() { return M.mode == 2 || M.mode == 7 || M.mode == 8 || M.mode == 9; }
static int pickSlot() {
  int h[2] = { 0, 0 };
  for (int i = 0; i < M.ne; i++) if (humanAt[i]) h[sim_team(i) & 1]++;
  for (auto& r : reserved) h[sim_team(r.second.slot) & 1]++;
  auto taken = [&](int i) { if (humanAt[i]) return true; for (auto& r : reserved) if (r.second.slot == i) return true; return false; };
  int want = ffa() ? -1 : (h[0] <= h[1] ? 0 : 1);
  for (int pass = 0; pass < 2; pass++)
    for (int i = 0; i < M.ne; i++) if (!taken(i) && (want < 0 || pass == 1 || sim_team(i) == want)) return i;
  return -1;
}

static void sendWelcome(Client& c, int ci) {
  char b[256];
  snprintf(b, sizeof b, "{\"t\":\"welcome\",\"proto\":%d,\"slot\":%d,\"ne\":%d,\"tick\":%u,\"resume\":\"%s\",\"match\":%d,\"private\":%s,\"ranked\":%s,\"hdr\":",
           PROTO, c.slot, M.ne, sim_tick_count(), c.resume.c_str(), M.number, C.code.empty() ? "false" : "true", C.ranked ? "true" : "false");
  sendText(c, std::string(b) + headerJson() + "}");
  sc::welcome(c);
  c.sentEnt.assign(M.ne * ES, 1e30f); for (auto& v : c.sentBlk) v.clear();
  c.inputs.clear(); c.evq.clear(); c.recP = c.recY = 0; c.last = {};
  (void)ci;
}

static void takeSlot(Client& c, int ci, int slot, const std::string& clsJson) {
  c.slot = slot; humanAt[slot] = ci + 1;
  recNames.push_back({ sim_tick_count(), slot, c.name });
  bool cached = false;
  if (!c.account.empty() && sc::persists()) { std::lock_guard<std::mutex> g(loadMu); auto it = savedCache.find(c.account); if (it != savedCache.end()) { pendingLoads.push_back({ slot, c.account, it->second, true }); cached = true; } }
  if (!cached && !c.account.empty() && !C.services.empty() && sc::persists()) { // their saved values arrive a moment later and apply between ticks
    std::string body = "{\"v\":1,\"store\":\"" + escJson(sc::store) + "\",\"accounts\":[\"" + escJson(c.account) + "\"]}", acc = c.account;
    std::thread([body, acc, slot]() {
      int st; std::string r = httpPost(C.services, "/v1/scriptdata/get", body, &st);
      PendingLoad pl{ slot, acc, "", false };
      if (st == 200) { std::string key = "\"" + acc + "\":\""; size_t p = r.find(key); if (p != std::string::npos) { // the blob is a JSON string: unescape it
          std::string o; for (size_t i = p + key.size(); i < r.size(); i++) { char ch = r[i]; if (ch == '\\' && i + 1 < r.size()) { char n = r[++i]; o += n == 'n' ? '\n' : n == 't' ? '\t' : n; continue; } if (ch == '"') break; o += ch; }
          pl.data = o; pl.found = true; } }
      std::lock_guard<std::mutex> g(loadMu); pendingLoads.push_back(pl);
    }).detach();
  }
  int primary = (int)jnum(clsJson, "primary", 0), secondary = (int)jnum(clsJson, "secondary", 4);
  sim_set_human(slot, 1, primary, secondary, (int)jnum(clsJson, "att0", 0), (int)jnum(clsJson, "att1", 0), (int)jnum(clsJson, "perks", 0),
                (int)jnum(clsJson, "lethal", 1), (int)jnum(clsJson, "stims", 0), (int)jnum(clsJson, "lethalType", 0), (int)jnum(clsJson, "tactType", 0), (int)jnum(clsJson, "fu", -1));
  sim_set_rewind(slot, 6);
  { int16_t v[10] = { (int16_t)primary, (int16_t)secondary, (int16_t)jnum(clsJson, "att0", 0), (int16_t)jnum(clsJson, "att1", 0), (int16_t)jnum(clsJson, "perks", 0),
                      (int16_t)jnum(clsJson, "lethal", 1), (int16_t)jnum(clsJson, "stims", 0), (int16_t)jnum(clsJson, "lethalType", 0), (int16_t)jnum(clsJson, "tactType", 0), (int16_t)jnum(clsJson, "fu", -1) };
    recOp(2, slot, v, 10); int16_t r = 6; recOp(4, slot, &r, 1); }
  c.joined = nowSec();
}

static void saveSlot(Client& c) { // a signed-in player's saved values go to the services
  if (c.account.empty() || C.services.empty() || c.slot < 0) return;
  std::string d = sc::save(c.slot); if (d.empty()) return;
  { std::lock_guard<std::mutex> g(loadMu); savedCache[c.account] = d; }
  postAsync("/v1/scriptdata/put", "{\"v\":1,\"store\":\"" + escJson(sc::store) + "\",\"items\":[{\"account\":\"" + escJson(c.account) + "\",\"data\":\"" + escJson(d) + "\"}]}");
}
static void releaseSlot(Client& c, bool keep) {
  votes.erase(&c);
  if (c.slot < 0) return;
  if (C.ranked && M.overTicks < 0 && !c.account.empty()) M.left.insert(c.account); // ranked: leaving before the end is an abandon unless they come back
  humanAt[c.slot] = 0;
  recNames.push_back({ sim_tick_count(), c.slot, "" });
  if (sc::persists()) { saveSlot(c); sc::load(c.slot, nullptr); }
  sim_set_human(c.slot, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, -1); // a bot carries on in their place
  recOp(3, c.slot, nullptr, 0);
  if (keep && !c.resume.empty()) reserved[c.resume] = { c.slot, c.name, c.account, nowSec() + 60 };
  c.slot = -1;
}

static std::string clsOf(const std::string& j) { size_t p = j.find("\"cls\""); return p == std::string::npos ? j : j.substr(p); }

static void onHello(Client& c, int ci, const std::string& j) {
  if ((int)jnum(j, "proto", 0) != PROTO) { kick(c, "This server runs a different game version. Reload the page."); return; }
  if (!C.code.empty() && jstr(j, "code", 32) != C.code) { kick(c, "That private match code is wrong."); return; }
  Identity id = verifyToken(jstr(j, "token", 2048));
  if (C.requireAuth && !id.ok) { kick(c, "Sign in to play on this server."); return; }
  { std::lock_guard<std::mutex> g(banMu); for (auto& b : bannedAccounts) if (id.ok && b == id.sub) { kick(c, "This account is suspended."); return; } }
  c.name = id.ok ? id.name : cleanName(jstr(j, "name", 32));
  c.account = id.ok ? id.sub : "";
  std::string rk = jstr(j, "resume", 40);
  int slot = -1;
  auto it = reserved.find(rk);
  if (!rk.empty() && it != reserved.end()) { slot = it->second.slot; c.resume = rk; reserved.erase(it); logf("%s reconnected to slot %d", c.name.c_str(), slot); }
  else {
    int humans = 0; for (auto& o : clients) if (o->slot >= 0) humans++;
    if (humans >= C.maxHumans) { kick(c, "The server is full."); return; }
    slot = pickSlot();
    if (slot < 0) { kick(c, "No free slot in this match."); return; }
    c.resume = crypto::hex(crypto::sha256(std::to_string(nowSec()) + std::to_string(rand()) + c.ip)).substr(0, 24);
  }
  takeSlot(c, ci, slot, clsOf(j));
  sendWelcome(c, ci);
  broadcastRoster();
  logf("%s joined slot %d (team %d)%s", c.name.c_str(), slot, sim_team(slot), id.ok ? " signed in" : "");
}

// one input tick from a client, checked before the sim sees it
static void onInput(Client& c, const unsigned char* p, size_t n) {
  if (c.slot < 0 || n < 5 + RECW * 2) return;
  uint32_t seq; memcpy(&seq, p + 1, 4);
  if (seq <= c.recvSeq) return; // duplicate or out of order
  c.recvSeq = seq;
  std::array<int16_t, RECW> t; memcpy(t.data(), p + 5, RECW * 2);
  // movement and look vectors are unit-range by construction; bits and requests are masked to known values
  t[5] &= 1023;
  int rk = t[6] & 7, ra = (t[6] >> 3) - 1;
  if (rk == 6 || rk == 7) { if (ra < -1 || ra >= 63 * 63) t[6] = 0; } // squad orders from pings
  else if (rk > 5 || ra < -1 || ra > 2) t[6] = 0;
  if (c.inputs.size() >= 12) { c.inputs.pop_front(); c.drops++; } // a client running fast (or a speed hack) can't bank extra ticks
  c.inputs.push_back(t);
}

static void onText(Client& c, int ci, const std::string& j) {
  std::string t = jstr(j, "t", 16);
  if (t == "hello") { if (c.slot < 0) onHello(c, ci, j); }
  else if (t == "ping") {
    int rtt = (int)jnum(j, "rtt", -1);
    if (rtt >= 0 && rtt < 2000) { c.rtt = rtt; if (c.slot >= 0) { int k = (int)lround(rtt * 0.5 / 16.667) + 6; k = k < 0 ? 0 : (k > 24 ? 24 : k); sim_set_rewind(c.slot, k); int16_t r = (int16_t)k; recOp(4, c.slot, &r, 1); } }
    char b[96]; snprintf(b, sizeof b, "{\"t\":\"pong\",\"c\":%.0f,\"tick\":%u}", jnum(j, "c", 0), sim_tick_count()); sendText(c, b);
  } else if (t == "report") {
    std::string body = "{\"v\":1,\"reporter\":\"" + esc(c.account) + "\",\"target\":\"" + esc(jstr(j, "target", 40)) + "\",\"reason\":\"" + esc(jstr(j, "reason", 200)) + "\",\"server\":\"" + esc(C.id) + "\"}";
    postAsync("/v1/reports", body);
  } else if (t == "bye") { releaseSlot(c, false); c.closing = true; }
  else if (t == "ban") { // ranked veto: the first strike from each team counts, and the two teams can't strike the same map
    int k = (int)jnum(j, "k", -1); if (!C.ranked || c.slot < 0 || voteOpt[0] < 0 || k < 0 || k > 2) return;
    int tm = sim_team(c.slot) ? 1 : 0; if (vetoBan[tm] >= 0 || vetoBan[1 - tm] == k) return;
    vetoBan[tm] = k; broadcastVeto(); }
  else if (t == "vote") { int k = (int)jnum(j, "k", -1); if (c.slot >= 0 && voteOpt[0] >= 0 && k >= 0 && k < 3 && voteOpt[k] >= 0) { votes[&c] = k; broadcastVotes(); } }
}

static std::string replayJson();
// ---------- WebSocket plumbing ----------
static void handshake(Client& c) {
  size_t e = c.in.find("\r\n\r\n"); if (e == std::string::npos) { if (c.in.size() > 8192) c.closing = true; return; }
  std::string req = c.in.substr(0, e); c.in.erase(0, e + 4);
  std::string lower = req; for (auto& ch : lower) ch = tolower(ch);
  if (lower.rfind("get /replay/", 0) == 0) { // finished matches, for the browser's Theater
    // /replay/<n> for a finished match, /replay/current for the match so far
    bool cur = lower.rfind("get /replay/current", 0) == 0;
    int n = atoi(req.c_str() + 12); auto it = replays.find(n);
    if (cur) { std::string body = replayJson(); c.out = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: " + std::to_string(body.size()) + "\r\nConnection: close\r\n\r\n" + body; c.closing = true; return; }
    std::string body = it == replays.end() ? "{\"error\":\"no replay for that match\"}" : it->second;
    c.out = std::string(it == replays.end() ? "HTTP/1.1 404 Not Found" : "HTTP/1.1 200 OK") + "\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: " + std::to_string(body.size()) + "\r\nConnection: close\r\n\r\n" + body;
    c.closing = true; return;
  }
  if (lower.rfind("get /status", 0) == 0) { // plain HTTP health check for orchestration
    int humans = 0; for (auto& o : clients) if (o->slot >= 0) humans++;
    char b[256]; int n = snprintf(b, sizeof b, "{\"v\":1,\"id\":\"%s\",\"proto\":%d,\"mode\":%d,\"map\":%d,\"players\":%d,\"max\":%d,\"tick\":%u,\"private\":%s}", esc(C.id).c_str(), PROTO, M.mode, M.map, humans, C.maxHumans, sim_tick_count(), C.code.empty() ? "false" : "true");
    c.out = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: " + std::to_string(n) + "\r\nConnection: close\r\n\r\n" + std::string(b, n);
    c.closing = true; return;
  }
  size_t k = lower.find("sec-websocket-key:");
  if (k == std::string::npos || lower.find("upgrade: websocket") == std::string::npos) { c.out = "HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n"; c.closing = true; return; }
  size_t ks = k + 18; while (ks < req.size() && req[ks] == ' ') ks++;
  size_t ke = req.find("\r\n", ks); std::string key = req.substr(ks, ke == std::string::npos ? std::string::npos : ke - ks);
  std::string acc = crypto::b64(crypto::sha1(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"));
  c.out += "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + acc + "\r\n\r\n";
  c.ws = true;
}

static void readFrames(Client& c, int ci) {
  while (!c.closing) {
    if (c.in.size() < 2) return;
    const unsigned char* b = (const unsigned char*)c.in.data();
    int op = b[0] & 15; bool masked = b[1] & 0x80; uint64_t len = b[1] & 127; size_t hl = 2;
    if (len == 126) { if (c.in.size() < 4) return; len = (b[2] << 8) | b[3]; hl = 4; }
    else if (len == 127) { kick(c, "Message too large."); return; }
    if (!masked) { c.closing = true; return; } // clients must mask (RFC 6455)
    if (len > 65536) { kick(c, "Message too large."); return; }
    if (c.in.size() < hl + 4 + len) return;
    unsigned char mk[4]; memcpy(mk, b + hl, 4);
    std::string pl = c.in.substr(hl + 4, len);
    for (size_t i = 0; i < pl.size(); i++) pl[i] ^= mk[i & 3];
    c.in.erase(0, hl + 4 + len);
    c.lastHeard = nowSec();
    if (op == 1) onText(c, ci, pl);
    else if (op == 2) { if (!pl.empty() && pl[0] == 1) onInput(c, (const unsigned char*)pl.data(), pl.size()); }
    else if (op == 8) { wsSend(c, 8, "", 0); c.closing = true; }
    else if (op == 9) wsSend(c, 10, pl.data(), pl.size());
  }
}

// ---------- per tick ----------
static void applyInputs() {
  for (size_t ci = 0; ci < clients.size(); ci++) {
    Client& c = *clients[ci]; if (c.slot < 0) continue;
    std::array<int16_t, RECW> t;
    if (!c.inputs.empty()) { t = c.inputs.front(); c.inputs.pop_front(); c.starve = 0; c.lastSeq++; }
    else { t = c.last; t[5] &= ~(1 | 8 | 256 | 512); t[6] = 0; c.starve++; } // no input this tick: keep moving and aiming, drop one-shots
    // catch up if the client has banked more than a few ticks (network bunching): take two this tick
    c.last = t;
    const float Q = 32767.f; int b = t[5];
    float dx = t[2] / Q, dy = t[3] / Q, dz = t[4] / Q; // division, not * (1/32767): matches the clients exactly
    // aim-snap signal: large instant flicks repeated many times a second are logged for review
    float dot = dx * c.lastDx + dy * c.lastDy + dz * c.lastDz; c.lastDx = dx; c.lastDy = dy; c.lastDz = dz; // full 3D: looking straight up or down isn't a flick
    if (dot < 0.2f && (b & 4)) { c.burst++; }
    sim_input2_e(c.slot, b & 32 ? 1 : 0, b & 64 ? 1 : 0, b & 128 ? 1 : 0, b & 256 ? 1 : 0, b & 512 ? 1 : 0);
    sim_input_e(c.slot, t[0] / Q, t[1] / Q, b & 1, b & 2 ? 1 : 0, b & 4 ? 1 : 0, b & 8 ? 1 : 0, b & 16 ? 1 : 0, dx, dy, dz);
    if (t[6]) sim_request_e(c.slot, t[6] & 7, (t[6] >> 3) - 1);
    recOp(1, c.slot, t.data(), RECW);
  }
}

static void collectAfterTick() {
  for (auto& cp : clients) {
    Client& c = *cp; if (c.slot < 0) continue;
    int n = sim_view_events(c.slot); const float* ev = sim_events_view();
    if (c.evq.size() + n * 8 <= 512 * 8) c.evq.insert(c.evq.end(), ev, ev + n * 8);
    for (int k = 0; k < n; k++) { const float* o = ev + k * 8; int ty = (int)o[0];
      if (ty == 3 && (int)o[2] == 0 && (int)o[1] != 0) { c.kills++; if ((int)o[3] == 1) c.headshots++; }
      if (ty == 3 && (int)o[1] == 0) c.deaths++; }
    sim_write_state(c.slot); const float* st = sim_state(); c.recP += st[0]; c.recY += st[1];
  }
  sim_clear_events();
}

static void putF(std::string& o, float v) { o.append((const char*)&v, 4); }
static void putU32(std::string& o, uint32_t v) { o.append((const char*)&v, 4); }
static void putU16(std::string& o, uint16_t v) { o.append((const char*)&v, 2); }

// world blocks, each sent only when it changed since the last snapshot this client got
static void snapshot(Client& c) {
  sim_set_view(c.slot);
  sim_get_move(c.slot);
  const float* blocks[7] = { sim_state(), sim_ks(), sim_flags(), sim_mode(), sim_tags(), sim_nades(), sim_zones() };
  const int sizes[7] = { 40, 24, 12, 32, sim_tag_max() * 4, sim_nade_max() * 6, sim_zone_max() * 6 };
  std::string o; o.reserve(4096);
  o += (char)2; putU32(o, sim_tick_count()); putU32(o, c.lastSeq);
  o += (char)M.ne;
  uint8_t blkMask = 0; size_t maskAt = o.size(); o += (char)0;
  putF(o, c.recP); putF(o, c.recY); c.recP = c.recY = 0;
  const float* mv = sim_move_buf(); for (int k = 0; k < MOVEN; k++) putF(o, mv[k]);
  for (int b = 0; b < 7; b++) {
    std::vector<float>& prev = c.sentBlk[b];
    bool changed = (int)prev.size() != sizes[b] || memcmp(prev.data(), blocks[b], sizes[b] * 4) != 0 || b == 0;
    if (!changed) continue;
    blkMask |= 1 << b; prev.assign(blocks[b], blocks[b] + sizes[b]);
    o.append((const char*)blocks[b], sizes[b] * 4);
  }
  o[maskAt] = (char)blkMask;
  // soldiers: send the ones that changed; far-away enemies that aren't shooting update at a quarter rate
  const float* ents = sim_ents(); uint32_t emask = 0; size_t emAt = o.size(); putU32(o, 0);
  float mx = ents[0], mz = ents[2];
  for (int i = 0; i < M.ne; i++) {
    const float* e = ents + i * ES; float* s = c.sentEnt.data() + i * ES;
    if (memcmp(e, s, ES * 4) == 0) continue;
    float dx = e[0] - mx, dz = e[2] - mz;
    bool far = i != 0 && e[8] != 0 && dx * dx + dz * dz > 45.f * 45.f && e[9] < 0.02f && e[7] == s[7];
    if (far && (c.snapN + i) % 4 != 0) continue;
    emask |= 1u << i; memcpy(s, e, ES * 4); o.append((const char*)e, ES * 4);
  }
  memcpy(&o[emAt], &emask, 4);
  int nev = (int)(c.evq.size() / 8); putU16(o, (uint16_t)nev);
  o.append((const char*)c.evq.data(), c.evq.size() * 4); c.evq.clear();
  wsSend(c, 2, o.data(), o.size());
  c.snapN++;
}

static std::string replayJson();
static void saveReplay() { replays[M.number] = replayJson(); while (replays.size() > 3) replays.erase(replays.begin()); logf("replay of match %d: %zu ops, %u ticks", M.number, recOps.size(), sim_tick_count()); }
static std::string replayJson() {
  std::string ops((const char*)recOps.data(), recOps.size() * sizeof(Op));
  std::string j = "{\"v\":1,\"kind\":\"server\",\"match\":" + std::to_string(M.number) + ",\"n\":" + std::to_string(sim_tick_count()) +
                  ",\"end\":" + std::to_string(sim_checksum()) + ",\"opSize\":" + std::to_string(sizeof(Op)) + ",\"sumEvery\":" + std::to_string(C.sumEvery) + ",\"sums\":[";
  for (size_t i = 0; i < recSums.size(); i++) j += (i ? "," : "") + std::to_string(recSums[i]);
  j += "],\"names\":{";
  bool f = true; for (auto& c : clients) if (c->slot >= 0) { j += (f ? "\"" : ",\"") + std::to_string(c->slot) + "\":\"" + esc(c->name) + "\""; f = false; }
  j += "},\"nameLog\":[";
  for (size_t i = 0; i < recNames.size(); i++) j += (i ? ",[" : "[") + std::to_string(recNames[i].tick) + "," + std::to_string(recNames[i].slot) + ",\"" + escJson(recNames[i].name) + "\"]";
  j += "],\"saveLog\":[";
  for (size_t i = 0; i < recSaves.size(); i++) j += (i ? ",[" : "[") + std::to_string(recSaves[i].tick) + "," + std::to_string(recSaves[i].slot) + "," + (recSaves[i].null_ ? std::string("null") : "\"" + escJson(recSaves[i].data) + "\"") + "]";
  j += "],\"hdr\":" + headerJson() + ",\"ops\":\"" + crypto::b64(ops) + "\"}";
  return j;
}

static void endMatch() {
  if (sc::persists()) for (auto& cp : clients) if (cp->slot >= 0) saveSlot(*cp);
  saveReplay();
  // results go to the progression service, which owns XP and stats
  std::string body = "{\"v\":1,\"server\":\"" + esc(C.id) + "\",\"match\":" + std::to_string(M.number) + ",\"mode\":" + std::to_string(M.mode) + ",\"map\":" + std::to_string(M.map) +
                     ",\"seed\":" + std::to_string(M.seed) + ",\"duration\":" + std::to_string(wallSec() - M.started) + ",\"players\":[";
  sim_write_state(0); const float* st = sim_state(); (void)st;
  bool first = true;
  for (auto& cp : clients) {
    Client& c = *cp; if (c.slot < 0) continue;
    sim_set_view(c.slot); const float* s = sim_state(); const float* e = sim_ents();
    bool won = ffa() ? (e[14] >= s[27]) : (s[5] > s[6]);
    char b[320]; snprintf(b, sizeof b, "%s{\"account\":\"%s\",\"name\":\"%s\",\"kills\":%d,\"deaths\":%d,\"score\":%d,\"heads\":%d,\"won\":%s,\"seconds\":%d}",
                          first ? "" : ",", esc(c.account).c_str(), esc(c.name).c_str(), (int)e[14], (int)e[15], (int)e[22], c.headshots, won ? "true" : "false", (int)(nowSec() - c.joined));
    body += b; first = false;
    char m[160]; snprintf(m, sizeof m, "{\"t\":\"end\",\"won\":%s,\"next\":8}", won ? "true" : "false"); sendText(c, m);
  }
  std::string ab;
  if (C.ranked) { for (auto& a : M.left) { bool back = false; for (auto& cp : clients) if (cp->slot >= 0 && cp->account == a) back = true; if (!back) ab += (ab.empty() ? "\"" : ",\"") + esc(a) + "\""; } }
  body += C.ranked ? "],\"ranked\":true,\"abandoned\":[" + ab + "]}" : "]}";
  postAsync("/v1/matches", body);
  openVote();
}

static void heartbeat() {
  int humans = 0; for (auto& o : clients) if (o->slot >= 0) humans++;
  char b[512];
  snprintf(b, sizeof b, "{\"v\":1,\"id\":\"%s\",\"url\":\"%s\",\"proto\":%d,\"mode\":%d,\"map\":%d,\"players\":%d,\"max\":%d,\"private\":%s,\"ranked\":%s,\"code\":\"%s\"}",
           esc(C.id).c_str(), esc(C.publicUrl).c_str(), PROTO, M.mode, M.map, humans, C.maxHumans, C.code.empty() ? "false" : "true", C.ranked ? "true" : "false", esc(C.code).c_str());
  std::string body = b;
  // who is playing, so matchmaking can place players by skill
  std::string acc = ",\"accounts\":["; bool f = true;
  for (auto& o : clients) if (o->slot >= 0 && !o->account.empty()) { acc += (f ? "\"" : ",\"") + esc(o->account) + "\""; f = false; }
  body.insert(body.size() - 1, acc + "]");
  if (C.services.empty()) return;
  std::thread([body]() {
    int st; std::string r = httpPost(C.services, "/v1/servers/heartbeat", body, &st);
    if (st == 200) { // the services return accounts suspended since the last beat; they are dropped next tick
      size_t p = r.find("\"banned\""); if (p == std::string::npos) return;
      size_t a = r.find('[', p), z = r.find(']', a); if (a == std::string::npos || z == std::string::npos) return;
      std::string list = r.substr(a + 1, z - a - 1); std::vector<std::string> ids; size_t q = 0;
      while ((q = list.find('"', q)) != std::string::npos) { size_t e = list.find('"', q + 1); if (e == std::string::npos) break; ids.push_back(list.substr(q + 1, e - q - 1)); q = e + 1; }
      std::lock_guard<std::mutex> g(banMu); bannedAccounts = ids;
    }
  }).detach();
}

static volatile sig_atomic_t running = 1;
static void onSig(int) { running = 0; }

int main(int argc, char** argv) {
  for (int i = 1; i < argc; i++) {
    std::string a = argv[i]; auto next = [&]() { return i + 1 < argc ? std::string(argv[++i]) : std::string(); };
    if (a == "--port") C.port = atoi(next().c_str());
    else if (a == "--mode") C.mode = atoi(next().c_str());
    else if (a == "--map") C.map = atoi(next().c_str());
    else if (a == "--team") C.team = atoi(next().c_str());
    else if (a == "--diff") C.diff = atoi(next().c_str());
    else if (a == "--lim") C.lim = atoi(next().c_str());
    else if (a == "--time") C.timeMin = atoi(next().c_str());
    else if (a == "--rules") C.rules = atoi(next().c_str()) & 7;
    else if (a == "--max") C.maxHumans = atoi(next().c_str());
    else if (a == "--code") C.code = next();
    else if (a == "--services") C.services = next();
    else if (a == "--secret") C.secret = next();
    else if (a == "--id") C.id = next();
    else if (a == "--public-url") C.publicUrl = next();
    else if (a == "--require-auth") C.requireAuth = true;
    else if (a == "--sum-every") { C.sumEvery = atoi(next().c_str()); if (C.sumEvery < 1) C.sumEvery = 1; }
    else if (a == "--die-with-parent") prctl(PR_SET_PDEATHSIG, SIGTERM); // started by the orchestrator: never outlive it
    else if (a == "--script") { std::string f = next(); FILE* fp = fopen(f.c_str(), "rb"); if (!fp) { fprintf(stderr, "can't read script %s\n", f.c_str()); return 2; }
      char buf[20001]; size_t n = fread(buf, 1, 20000, fp); fclose(fp); C.script.assign(buf, n); }
    else if (a == "--param") { // Name=Value or device.Name=Value: a number, true/false, or text
      std::string kv = next(); size_t eq = kv.find('='); std::string k = eq == std::string::npos ? "" : kv.substr(0, eq), v = eq == std::string::npos ? "" : kv.substr(eq + 1);
      bool okK = !k.empty() && k.size() <= 64; for (char ch : k) if (!isalnum((unsigned char)ch) && ch != '_' && ch != '.') okK = false;
      if (!okK || v.size() > 100) { fprintf(stderr, "--param takes Name=Value\n"); return 2; }
      char* end = nullptr; double d = strtod(v.c_str(), &end); bool isNum = !v.empty() && end && *end == 0 && std::isfinite(d);
      std::string jv = isNum ? v : (v == "true" || v == "false") ? v : "\"" + escJson(v) + "\"";
      if (isNum) { char nb[64]; snprintf(nb, sizeof nb, "%.17g", d); jv = nb; }
      C.params.insert(C.params.size() - 1, std::string(C.params.size() > 2 ? "," : "") + "\"" + k + "\":" + jv); }
    else if (a == "--check-script") { // used by the services before they start a private match with a player's script
      std::string f = next(); FILE* fp = fopen(f.c_str(), "rb"); if (!fp) { fprintf(stderr, "script: can't read it\n"); return 2; }
      char buf[20001]; size_t n = fread(buf, 1, 20000, fp); fclose(fp);
      if (!sc::init()) return 1;
      std::string e = sc::check(std::string(buf, n)); if (!e.empty()) { fprintf(stderr, "script: %s\n", e.c_str()); return 2; }
      printf("ok\n"); return 0; }
    else if (a == "--guests") C.requireAuth = false; // after --ranked: let unsigned players in (LAN games and tests; their results move nobody)
    else if (a == "--ranked") { C.ranked = true; C.playlist = { 4, 5, 1 }; C.team = 4; C.rules = 0; C.lim = 30; C.timeMin = 10; C.map = -1; C.requireAuth = true; }
    else if (a == "--playlist") { std::string l = next(); size_t p = 0; while (p < l.size()) { C.playlist.push_back(atoi(l.c_str() + p)); size_t c = l.find(',', p); if (c == std::string::npos) break; p = c + 1; } }
    else { fprintf(stderr, "usage: match_server [--port 7777] [--mode 0-15] [--map 0-6|-1 rotate] [--team 6] [--diff 0-2] [--lim 30] [--time 10] [--rules 0-7: 1 hardcore, 2 cranked, 4 headshots] [--max 12]\n"
                           "                    [--code PRIVATE] [--playlist 0,1,4] [--script rules.svs [--param Name=Value]] [--services http://host:8080 --secret KEY] [--id NAME] [--public-url ws://...] [--require-auth]\n"); return 2; }
  }
  if (C.team < 1) C.team = 1; if (C.team > 16) C.team = 16; if (C.mode < 0 || C.mode > 15) C.mode = 0;
  if (C.publicUrl.empty()) C.publicUrl = "ws://localhost:" + std::to_string(C.port);
  if (!C.script.empty()) { // a script that doesn't compile is a host mistake: say where, and don't start
    if (!sc::init()) return 1;
    std::string e = sc::check(C.script); if (!e.empty()) { fprintf(stderr, "script: %s\n", e.c_str()); return 2; }
    { size_t h = C.script.find('#'); std::string nm; if (h != std::string::npos) for (size_t i = h + 1; i < C.script.size() && C.script[i] != '\n' && C.script[i] != ':' && nm.size() < 40; i++) { char ch = C.script[i]; if (isalnum((unsigned char)ch) || ch == ' ' || ch == '-' || ch == '_' || ch == '\'') nm += ch; }
      while (!nm.empty() && nm[0] == ' ') nm.erase(0, 1); while (!nm.empty() && nm.back() == ' ') nm.pop_back(); sc::store = nm.empty() ? "custom" : nm; }
  }
  signal(SIGPIPE, SIG_IGN); signal(SIGINT, onSig); signal(SIGTERM, onSig);
  srand((unsigned)time(nullptr) ^ getpid());

  int ls = socket(AF_INET, SOCK_STREAM, 0); int one = 1; setsockopt(ls, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one);
  sockaddr_in ad{}; ad.sin_family = AF_INET; ad.sin_port = htons(C.port); ad.sin_addr.s_addr = INADDR_ANY;
  if (bind(ls, (sockaddr*)&ad, sizeof ad) != 0 || listen(ls, 64) != 0) { perror("listen"); return 1; }
  fcntl(ls, F_SETFL, O_NONBLOCK);
  logf("Salvo match server on port %d (protocol %d)%s%s", C.port, PROTO, C.code.empty() ? "" : ", private", C.services.empty() ? "" : ", services connected");

  startMatch();
  const double TICK = 1.0 / 60.0; double next = nowSec(), lastBeat = 0; int tickN = 0;
  while (running) {
    // network: accept, read, write
    std::vector<pollfd> pf; pf.push_back({ ls, POLLIN, 0 });
    for (auto& c : clients) pf.push_back({ c->fd, (short)(POLLIN | (c->out.empty() ? 0 : POLLOUT)), 0 });
    double wait = next - nowSec(); int ms = wait > 0 ? (int)(wait * 1000) : 0;
    poll(pf.data(), pf.size(), ms);
    if (pf[0].revents & POLLIN) {
      for (;;) {
        sockaddr_in ca{}; socklen_t cl = sizeof ca; int fd = accept(ls, (sockaddr*)&ca, &cl); if (fd < 0) break;
        if (clients.size() >= 64) { close(fd); continue; }
        fcntl(fd, F_SETFL, O_NONBLOCK); setsockopt(fd, IPPROTO_TCP, TCP_NODELAY, &one, sizeof one);
        auto c = std::make_unique<Client>(); c->fd = fd; c->ip = inet_ntoa(ca.sin_addr); c->lastHeard = nowSec();
        clients.push_back(std::move(c));
      }
    }
    for (size_t k = 0; k < clients.size(); k++) {
      Client& c = *clients[k]; short re = pf.size() > k + 1 && pf[k + 1].fd == c.fd ? pf[k + 1].revents : 0;
      if (re & (POLLIN | POLLHUP | POLLERR)) {
        char buf[16384]; ssize_t n = recv(c.fd, buf, sizeof buf, 0);
        if (n <= 0) { if (n == 0 || (errno != EAGAIN && errno != EWOULDBLOCK)) c.closing = true; }
        else { c.in.append(buf, n); if (!c.ws) handshake(c); if (c.ws) readFrames(c, (int)k); }
      }
      if (!c.out.empty()) { ssize_t n = send(c.fd, c.out.data(), c.out.size(), MSG_NOSIGNAL); if (n > 0) c.out.erase(0, n); else if (n < 0 && errno != EAGAIN && errno != EWOULDBLOCK) c.closing = true; }
      if (c.ws && nowSec() - c.lastHeard > 15) c.closing = true; // silent for 15 s: gone
      if (!c.account.empty() && !c.closing) { std::lock_guard<std::mutex> g(banMu); for (auto& b : bannedAccounts) if (b == c.account) { kick(c, "This account is suspended."); break; } }
    }
    // drop closed connections; a player who drops keeps their slot (as a bot) for 60 s to reconnect
    bool rosterChanged = false;
    for (size_t k = 0; k < clients.size();) {
      Client& c = *clients[k];
      if (c.closing && c.out.empty()) { if (c.slot >= 0) { logf("%s left", c.name.c_str()); releaseSlot(c, true); rosterChanged = true; } close(c.fd); clients.erase(clients.begin() + k); for (int i = 0; i < MAXE; i++) if (humanAt[i] > (int)k) humanAt[i]--; continue; }
      if (c.closing && !c.out.empty()) { send(c.fd, c.out.data(), c.out.size(), MSG_NOSIGNAL); c.out.clear(); }
      k++;
    }
    for (auto it = reserved.begin(); it != reserved.end();) { if (it->second.until < nowSec()) { it = reserved.erase(it); rosterChanged = true; } else ++it; }
    if (rosterChanged) broadcastRoster();

    { std::vector<PendingLoad> ls; { std::lock_guard<std::mutex> g(loadMu); ls.swap(pendingLoads); }
      for (auto& pl : ls) { bool still = false; for (auto& cp : clients) if (cp->slot == pl.slot && cp->account == pl.account && !cp->closing) still = true;
        if (still && pl.found) sc::load(pl.slot, &pl.data); } }
    // simulation: whole ticks only, never more than 5 behind (a stalled host drops time instead of spiralling)
    int ran = 0;
    while (nowSec() >= next && ran < 5) {
      applyInputs(); { int e0 = sim_event_count(); sim_tick(); sc::evFrom = e0; } sc::afterTick(); collectAfterTick(); next += TICK; ran++; tickN++;
      if (sim_tick_count() % C.sumEvery == 0) recSums.push_back(sim_checksum());
      if (tickN % SNAP_EVERY == 0) for (auto& c : clients) if (c->slot >= 0 && !c->closing) snapshot(*c);
      if (sim_match_over() && M.overTicks < 0) { M.overTicks = 0; endMatch(); }
      if (M.overTicks >= 0 && ++M.overTicks > 60 * 8) { // next match: everyone keeps their seat
        std::vector<std::pair<Client*, int>> seat; for (size_t k = 0; k < clients.size(); k++) if (clients[k]->slot >= 0) seat.push_back({ clients[k].get(), (int)k });
        startMatch();
        for (auto& s : seat) { s.first->slot = -1; int sl = pickSlot(); if (sl < 0) { kick(*s.first, "No free slot"); continue; } takeSlot(*s.first, s.second, sl, "{}"); sendWelcome(*s.first, s.second); }
        broadcastRoster();
      }
      // anti-cheat review signals: sustained instant flicks while firing
      for (auto& c : clients) if (c->slot >= 0 && tickN % 600 == 0) {
        if (c->burst > 60) { char b[256]; snprintf(b, sizeof b, "{\"v\":1,\"account\":\"%s\",\"name\":\"%s\",\"kind\":\"flick\",\"value\":%d,\"server\":\"%s\"}", esc(c->account).c_str(), esc(c->name).c_str(), c->burst, esc(C.id).c_str()); postAsync("/v1/anticheat", b); logf("review: %s flick rate %d / 10 s", c->name.c_str(), c->burst); }
        if (c->drops > 120) { char b[256]; snprintf(b, sizeof b, "{\"v\":1,\"account\":\"%s\",\"name\":\"%s\",\"kind\":\"input_flood\",\"value\":%d,\"server\":\"%s\"}", esc(c->account).c_str(), esc(c->name).c_str(), c->drops, esc(C.id).c_str()); postAsync("/v1/anticheat", b); }
        c->burst = 0; c->drops = 0;
      }
    }
    if (nowSec() > next + 0.25) next = nowSec(); // far behind: resync the clock
    if (nowSec() - lastBeat > 5) { lastBeat = nowSec(); heartbeat(); }
  }
  logf("shutting down");
  for (auto& c : clients) { sendText(*c, "{\"t\":\"kick\",\"why\":\"Server shutting down.\"}"); send(c->fd, c->out.data(), c->out.size(), MSG_NOSIGNAL); close(c->fd); }
  return 0;
}
