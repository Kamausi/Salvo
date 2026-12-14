// Small, dependency-free SHA-1 (WebSocket handshake), SHA-256 / HMAC-SHA256 (session tokens) and base64.
#pragma once
#include <cstdint>
#include <cstring>
#include <string>

namespace crypto {

inline uint32_t rol(uint32_t x, int n) { return (x << n) | (x >> (32 - n)); }
inline uint32_t ror(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

inline std::string sha1(const std::string& msg) {
  uint32_t h[5] = { 0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0 };
  std::string m = msg; uint64_t bits = (uint64_t)msg.size() * 8;
  m += (char)0x80; while (m.size() % 64 != 56) m += (char)0;
  for (int i = 7; i >= 0; i--) m += (char)((bits >> (i * 8)) & 0xff);
  for (size_t c = 0; c < m.size(); c += 64) {
    uint32_t w[80];
    for (int i = 0; i < 16; i++) w[i] = ((uint8_t)m[c + i * 4] << 24) | ((uint8_t)m[c + i * 4 + 1] << 16) | ((uint8_t)m[c + i * 4 + 2] << 8) | (uint8_t)m[c + i * 4 + 3];
    for (int i = 16; i < 80; i++) w[i] = rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    uint32_t a = h[0], b = h[1], cc = h[2], d = h[3], e = h[4];
    for (int i = 0; i < 80; i++) {
      uint32_t f, k;
      if (i < 20) { f = (b & cc) | (~b & d); k = 0x5A827999; }
      else if (i < 40) { f = b ^ cc ^ d; k = 0x6ED9EBA1; }
      else if (i < 60) { f = (b & cc) | (b & d) | (cc & d); k = 0x8F1BBCDC; }
      else { f = b ^ cc ^ d; k = 0xCA62C1D6; }
      uint32_t t = rol(a, 5) + f + e + k + w[i]; e = d; d = cc; cc = rol(b, 30); b = a; a = t;
    }
    h[0] += a; h[1] += b; h[2] += cc; h[3] += d; h[4] += e;
  }
  std::string out;
  for (int i = 0; i < 5; i++) for (int j = 3; j >= 0; j--) out += (char)((h[i] >> (j * 8)) & 0xff);
  return out;
}

inline std::string sha256(const std::string& msg) {
  static const uint32_t K[64] = {
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2 };
  uint32_t h[8] = { 0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19 };
  std::string m = msg; uint64_t bits = (uint64_t)msg.size() * 8;
  m += (char)0x80; while (m.size() % 64 != 56) m += (char)0;
  for (int i = 7; i >= 0; i--) m += (char)((bits >> (i * 8)) & 0xff);
  for (size_t c = 0; c < m.size(); c += 64) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) w[i] = ((uint8_t)m[c + i * 4] << 24) | ((uint8_t)m[c + i * 4 + 1] << 16) | ((uint8_t)m[c + i * 4 + 2] << 8) | (uint8_t)m[c + i * 4 + 3];
    for (int i = 16; i < 64; i++) { uint32_t s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >> 3), s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >> 10); w[i] = w[i - 16] + s0 + w[i - 7] + s1; }
    uint32_t a = h[0], b = h[1], cc = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (int i = 0; i < 64; i++) {
      uint32_t S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25), ch = (e & f) ^ (~e & g), t1 = hh + S1 + ch + K[i] + w[i];
      uint32_t S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22), mj = (a & b) ^ (a & cc) ^ (b & cc), t2 = S0 + mj;
      hh = g; g = f; f = e; e = d + t1; d = cc; cc = b; b = a; a = t1 + t2;
    }
    h[0] += a; h[1] += b; h[2] += cc; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  std::string out;
  for (int i = 0; i < 8; i++) for (int j = 3; j >= 0; j--) out += (char)((h[i] >> (j * 8)) & 0xff);
  return out;
}

inline std::string hmac256(const std::string& key, const std::string& msg) {
  std::string k = key.size() > 64 ? sha256(key) : key; k.resize(64, '\0');
  std::string ip(64, 0), op(64, 0);
  for (int i = 0; i < 64; i++) { ip[i] = k[i] ^ 0x36; op[i] = k[i] ^ 0x5c; }
  return sha256(op + sha256(ip + msg));
}

inline std::string hex(const std::string& b) {
  static const char* H = "0123456789abcdef"; std::string o;
  for (unsigned char c : b) { o += H[c >> 4]; o += H[c & 15]; }
  return o;
}

inline std::string b64(const std::string& in, bool url = false) {
  const char* T = url ? "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_" : "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  std::string o; int val = 0, bits = -6;
  for (unsigned char c : in) { val = (val << 8) + c; bits += 8; while (bits >= 0) { o += T[(val >> bits) & 63]; bits -= 6; } }
  if (bits > -6) o += T[((val << 8) >> (bits + 8)) & 63];
  if (!url) while (o.size() % 4) o += '=';
  return o;
}

inline std::string b64urlDecode(const std::string& in) {
  std::string o; int val = 0, bits = -8;
  for (char ch : in) {
    int c;
    if (ch >= 'A' && ch <= 'Z') c = ch - 'A'; else if (ch >= 'a' && ch <= 'z') c = ch - 'a' + 26; else if (ch >= '0' && ch <= '9') c = ch - '0' + 52;
    else if (ch == '-' || ch == '+') c = 62; else if (ch == '_' || ch == '/') c = 63; else if (ch == '=') break; else return "";
    val = (val << 6) + c; bits += 6;
    if (bits >= 0) { o += (char)((val >> bits) & 0xff); bits -= 8; }
  }
  return o;
}

// constant-time compare for MACs
inline bool same(const std::string& a, const std::string& b) {
  if (a.size() != b.size()) return false;
  unsigned char d = 0; for (size_t i = 0; i < a.size(); i++) d |= a[i] ^ b[i];
  return d == 0;
}

}  // namespace crypto
