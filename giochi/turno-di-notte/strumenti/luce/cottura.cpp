// Calcolo della luce con Embree. Lo usa cottura.py; si compila con attrezzi.sh.
//
// Ogni punto delle carte riceve la luce diretta (parte esatta della lampada come poligono × quota visibile misurata coi raggi) e quella
// rimbalzata (raggi sull'emisfero che leggono, dove arrivano, la luce gia' calcolata in quel posto: un giro per rimbalzo).
// Le parti minute (tubi, smussi, stoffe) non hanno carta: la luce sta nei vertici, e per i rimbalzi in «grappoli» di triangoli vicini.
// Tutti i valori sono «irradianza / pi», cioe' il colore che avrebbe li' una superficie bianca: come la cottura DIFFUSE senza colore di Cycles.
// Quattro strati per punto: 0 = L0 (sempre accese), 1 = La (neon fermi), 2 = Lb (gruppo 1), 3 = Lc (gruppo 2). Coordinate di Blender.
#include <embree4/rtcore.h>
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <string>
#include <thread>
#include <vector>

namespace {
constexpr int STRATI = 4, CAN = STRATI * 3, B = 4;  // B = lato dei blocchi (carte allineate a 4 punti): la luce per i rimbalzi sta li'
constexpr float PI = 3.14159265358979f, LONTANO = 1e6f;

struct V { float x, y, z; };
inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; }
inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline float lung(V a) { return std::sqrt(dot(a, a)); }
inline V unita(V a) { float l = lung(a); return l > 1e-20f ? a * (1 / l) : a; }
inline V vec(const float* p) { return {p[0], p[1], p[2]}; }
inline void base(V n, V& t, V& b) { float s = std::copysign(1.f, n.z), a = -1 / (s + n.z), c = n.x * n.y * a; t = {1 + s * n.x * n.x * a, s * c, -s * n.x}; b = {c, s + n.y * n.y * a, -n.y}; }

struct Caso {  // numeri casuali (PCG)
  uint32_t s;
  explicit Caso(uint64_t a) { s = uint32_t(a ^ (a >> 32)) * 747796405u + 2891336453u; (*this)(); (*this)(); }
  float operator()() { s = s * 747796405u + 2891336453u; uint32_t w = ((s >> ((s >> 28) + 4)) ^ s) * 277803737u; return float(((w >> 22) ^ w) >> 8) * (1.f / 16777216.f); }
};

template <class F> void insieme(int fili, int64_t n, int64_t passo, F f) {
  std::atomic<int64_t> k(0); std::vector<std::thread> t;
  for (int i = 0; i < fili; i++) t.emplace_back([&] { for (int64_t a; (a = k.fetch_add(passo)) < n;) f(a, std::min(n, a + passo)); });
  for (auto& x : t) x.join();
}

// tipo: 0 rettangolo, 1 disco, 2 sfera, 3 faro, 4 sole, 5 finestra sul cielo. L: radianza (0, 1), intensita' (2, 3), irradianza (4)
struct Luce { int tipo, stanza, gruppo; float p[3], u[3], v[3], d[3], L[3], r, tanS, cosE, cosI; };

struct Mondo {
  int T, S, nl, fili; const float *P, *N, *uv, *alb, *em, *op; const int *stanza, *lati; const uint8_t *doppio, *classe; const Luce* luci; const int8_t *canale, *passa; const float* cielo; int cw, ch;
  RTCDevice dev = nullptr; RTCScene sc = nullptr; std::vector<int> qui[3]; std::vector<V> Ng, dU, dV;  // qui: triangoli opachi, trasparenti, luminosi
  std::vector<int64_t> ini, iniB; std::vector<V> pos, nor, posB, norB; std::vector<int> tri; std::vector<uint8_t> val; std::vector<float> lib, dirB, radio; std::vector<int64_t> rap; std::vector<float> vede;
  const int* grap; int nG; std::vector<int> iniG, triG; std::vector<float> sommaG;  // grappolo di ogni triangolo senza carta (-1 = nessuno), triangoli di ogni grappolo e loro superficie sommata
  int W(int r) const { return lati[2 * r]; } int H(int r) const { return lati[2 * r + 1]; }
  int triangolo(const RTCHit& h) const { return qui[h.geomID][h.primID]; }
};

// i materiali trasparenti lasciano passare una parte dei raggi, a caso
void setaccio(const RTCFilterFunctionNArguments* a) {
  const Mondo* M = static_cast<const Mondo*>(a->geometryUserPtr); RTCHit* h = reinterpret_cast<RTCHit*>(a->hit); RTCRay* r = reinterpret_cast<RTCRay*>(a->ray);
  uint32_t k; float s = r->tfar + r->dir_x * 3.1f + r->dir_y * 7.7f + r->org_x; std::memcpy(&k, &s, 4); Caso c((uint64_t(k) << 32) ^ (uint64_t(h->primID) * 2654435761u)); if (c() > M->op[M->qui[1][h->primID]]) a->valid[0] = 0;
}

inline bool libera(const Mondo& M, V x, V d, float fine) {
  RTCRay r; r.org_x = x.x; r.org_y = x.y; r.org_z = x.z; r.dir_x = d.x; r.dir_y = d.y; r.dir_z = d.z; r.tnear = 0; r.tfar = fine; r.time = 0; r.mask = 1; r.id = 0; r.flags = 0; rtcOccluded1(M.sc, &r); return r.tfar >= 0;
}
inline RTCRayHit guarda(const Mondo& M, V x, V d, unsigned maschera) {
  RTCRayHit h; RTCRay& r = h.ray; r.org_x = x.x; r.org_y = x.y; r.org_z = x.z; r.dir_x = d.x; r.dir_y = d.y; r.dir_z = d.z; r.tnear = 0; r.tfar = LONTANO; r.time = 0; r.mask = maschera; r.id = 0; r.flags = 0; h.hit.geomID = h.hit.primID = h.hit.instID[0] = RTC_INVALID_GEOMETRY_ID; rtcIntersect1(M.sc, &h); return h;
}
inline const float* cielo(const Mondo& M, V d) {  // mappa rettangolare: colonna 0 = direzione -x, verso crescente di atan2(y, x)
  int x = int((std::atan2(d.y, d.x) / (2 * PI) + .5f) * M.cw), y = int(std::acos(std::clamp(d.z, -1.f, 1.f)) / PI * M.ch); return M.cielo + 3 * (std::clamp(y, 0, M.ch - 1) * M.cw + std::clamp(x, 0, M.cw - 1));
}

float fattore(V x, V n, const V* q, int k) {  // quota della vista di x (pesata col coseno) coperta da un poligono, tagliato sull'orizzonte
  V a[24]; int m = 0;
  for (int i = 0; i < k; i++) { V p = q[i] - x, r = q[(i + 1) % k] - x; float hp = dot(n, p), hr = dot(n, r); if (hp >= 0) a[m++] = p; if ((hp < 0) != (hr < 0)) a[m++] = p + (r - p) * (hp / (hp - hr)); }
  if (m < 3) return 0; float s = 0; for (int i = 0; i < m; i++) a[i] = unita(a[i]);
  for (int i = 0; i < m; i++) { V c = cross(a[i], a[(i + 1) % m]); float l = lung(c); if (l > 1e-8f) s += std::atan2(l, dot(a[i], a[(i + 1) % m])) * dot(c, n) / l; }
  return std::fabs(s) / (2 * PI);
}

struct Punto { V x, n, du, dv; bool libero; };
inline V scossa(const Mondo& M, const Punto& p, Caso& g) {  // un posto a caso dentro il punto di texture, senza finire dentro un muro vicino
  V d = p.du * (g() - .5f) + p.dv * (g() - .5f); if (p.libero) return p.x + d; float l = lung(d); return l > 1e-6f && libera(M, p.x, d * (1 / l), l + .002f) ? p.x + d : p.x;
}

V sulla_luce(const Luce& l, float s, float t) {
  if (l.tipo != 1) return vec(l.p) + vec(l.u) * (2 * s - 1) + vec(l.v) * (2 * t - 1);
  float r = std::sqrt(s), f = 2 * PI * t; return vec(l.p) + vec(l.u) * (r * std::cos(f)) + vec(l.v) * (r * std::sin(f));
}
int bordo(const Luce& l, V* q) {
  V p = vec(l.p), u = vec(l.u), v = vec(l.v);
  if (l.tipo == 1) { for (int i = 0; i < 16; i++) q[i] = p + u * std::cos(PI * i / 8) + v * std::sin(PI * i / 8); return 16; }
  q[0] = p - u - v; q[1] = p + u - v; q[2] = p + u + v; q[3] = p - u + v; return 4;
}

// luce diretta su un punto, sommata agli strati della stanza R. `stato` di ogni luce: 0 coperta, 1 tutta visibile (niente raggi d'ombra), 2 da misurare
void diretta(const Mondo& M, int R, const Punto& p, Caso& g, int nmax, const uint8_t* stato, float* out) {
  for (int i = 0; i < M.nl; i++) {
    if (!stato[i]) continue; const bool certa = stato[i] == 1; const Luce& l = M.luci[i]; float* o = out + 3 * M.canale[R * M.nl + i]; auto passa = [&](V x, V d, float fine) { return certa || libera(M, x, d, fine); };
    if (l.tipo == 4) {
      V d = vec(l.d) * -1.f; float k = dot(p.n, d); if (k <= 0) continue; V t, b; base(d, t, b); int n = 0, si = 0;
      for (int fine = 4;; fine = nmax) { for (; n < fine; n++) { float r = l.r * std::sqrt(g()), f = 2 * PI * g(); si += passa(scossa(M, p, g), unita(d + t * (r * std::cos(f)) + b * (r * std::sin(f))), LONTANO); } if (n >= nmax || si == 0 || si == n) break; }
      for (int j = 0; j < 3; j++) o[j] += l.L[j] * k * si / (n * PI); continue;
    }
    if (l.tipo == 2 || l.tipo == 3) {
      V q = vec(l.p), w = q - p.x; float d = lung(w), k = dot(p.n, w) / std::max(d, 1e-4f); if (k <= 0) continue; w = w * (1 / d); float a = 1;
      if (l.tipo == 3) { float z = std::clamp((-dot(w, vec(l.d)) - l.cosE) / std::max(l.cosI - l.cosE, 1e-4f), 0.f, 1.f); a = z * z * (3 - 2 * z); if (a <= 0) continue; }
      V t, b; base(w, t, b); int n = 0, si = 0;
      for (int fine = 4;; fine = nmax) { for (; n < fine; n++) { float r = l.r * std::sqrt(g()), f = 2 * PI * g(); V x = scossa(M, p, g), h = q + t * (r * std::cos(f)) + b * (r * std::sin(f)) - x; float e = lung(h); si += passa(x, h * (1 / e), e - .004f); } if (n >= nmax || si == 0 || si == n) break; }
      for (int j = 0; j < 3; j++) o[j] += l.L[j] * a * k * si / (n * PI * std::max(d * d, .0004f)); continue;
    }
    V ld = vec(l.d), q[16]; if (dot(ld, p.x - vec(l.p)) <= 1e-4f) continue; int nq = bordo(l, q); bool sotto = true; for (int j = 0; j < nq; j++) sotto &= dot(p.n, q[j] - p.x) <= 0; if (sotto) continue;
    float F = fattore(p.x, p.n, q, nq); if (F * std::max({l.L[0], l.L[1], l.L[2]}) < 2e-6f) continue;
    double sw = 0, sv[3] = {0, 0, 0}; int n = 0, si = 0, k = 2;
    for (int giro = 0;; giro++) {  // due giri da 4 raggi a strati; se la lampada si vede solo in parte se ne aggiungono molti altri
      for (int a = 0; a < k; a++) for (int b = 0; b < k; b++) {
        V y = sulla_luce(l, (a + g()) / k, (b + g()) / k), x = scossa(M, p, g), h = y - x; float e2 = dot(h, h), e = std::sqrt(e2); h = h * (1 / e); float cl = -dot(ld, h), w = std::max(dot(p.n, h), 0.f) * std::max(cl, 0.f) / e2; n++; if (w <= 0) continue;
        if (l.tanS > 0) { float ta = std::sqrt(std::max(0.f, 1 - cl * cl)) / cl; w *= std::max(l.tanS - ta, 0.f) / (l.tanS - std::atan(l.tanS)); }
        sw += w; if (!passa(x, h, l.tipo == 5 ? LONTANO : e - .004f)) continue; si++; const float* L = l.tipo == 5 ? cielo(M, h) : l.L; for (int j = 0; j < 3; j++) sv[j] += w * L[j];
      }
      if (certa) break; if (giro == 0) continue; if (si == 0 || si == n || giro > 1) break; k = std::max(2, int(std::sqrt(float(nmax)) + .5f));
    }
    if (sw <= 0) continue; double f = l.tanS > 0 ? 4 * lung(cross(vec(l.u), vec(l.v))) * (l.tipo == 1 ? PI / 4 : 1) / (PI * n) : F / sw; for (int j = 0; j < 3; j++) o[j] += float(f * sv[j]);
  }
}

// quello che si vede lungo un raggio, strato per strato (radianza), sommato a out
inline bool raggio(const Mondo& M, int R, V x, V d, Caso& g, float peso, bool viste, bool col_cielo, float* out) {  // vero se si vede il rovescio di qualcosa
  RTCRayHit h = guarda(M, x, d, viste ? 3 : 1);
  if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) { if (col_cielo) { const float* c = cielo(M, d); for (int j = 0; j < 3; j++) out[j] += peso * c[j]; } return false; }
  int t = M.triangolo(h.hit); const int8_t* via = nullptr; int S = M.stanza[t]; if (S >= 0) via = M.passa + (R * M.S + S) * STRATI; const float* e = M.em + 3 * t;
  if (e[0] + e[1] + e[2] > 0 && dot(M.Ng[t], d) < 0) { int c = M.classe[t]; c = c == 255 ? 0 : (via ? via[c] : c); if (c >= 0) for (int j = 0; j < 3; j++) out[3 * c + j] += peso * e[j]; }
  if (dot(M.Ng[t], d) > 0 && !M.doppio[t]) return true; if (!via || h.hit.geomID == 2) return false; int64_t k;
  if (M.grap[t] >= 0) k = M.iniB[M.S] + M.grap[t]; else {
  const float* q = M.uv + 6 * t; if (q[0] != q[0]) return false; float a = h.hit.u, b = h.hit.v, c = 1 - a - b, px = q[0] * c + q[2] * a + q[4] * b, py = q[1] * c + q[3] * a + q[5] * b; int wb = M.W(S) / B, hb = M.H(S) / B, bx = std::clamp(int(px / B), 0, wb - 1), by = std::clamp(int(py / B), 0, hb - 1); k = M.iniB[S] + int64_t(by) * wb + bx;
  // interpolazione fra blocchi fatta a caso: si legge un vicino, purche' sia della stessa superficie
  int jx = std::clamp(int(std::floor(px / B - .5f + g())), 0, wb - 1), jy = std::clamp(int(std::floor(py / B - .5f + g())), 0, hb - 1); int64_t v = M.iniB[S] + int64_t(jy) * wb + jx;
  if (v != k && M.rap[v] >= 0 && M.rap[k] >= 0 && dot(M.norB[v], M.norB[k]) > .7f) { V y = x + d * h.ray.tfar - M.posB[v]; if (dot(y, y) < .09f) k = v; }
  if (M.rap[k] < 0) return false; }
  const float *l = &M.radio[k * CAN], *al = M.alb + 3 * t; for (int s = 0; s < STRATI; s++) if (via[s] >= 0) for (int j = 0; j < 3; j++) out[3 * via[s] + j] += peso * al[j] * l[3 * s + j];
  return false;
}

inline V emisfero(V t, V b, V n, float u, float v) { float r = std::sqrt(u), f = 2 * PI * v; return t * (r * std::cos(f)) + b * (r * std::sin(f)) + n * std::sqrt(std::max(0.f, 1 - u)); }
inline float frazione(float x) { return x - std::floor(x); }
inline Punto punto(const Mondo& M, int64_t i) { int t = M.tri[i]; return {M.pos[i], M.nor[i], M.dU[t], M.dV[t], M.lib[i] > .75f * (lung(M.dU[t]) + lung(M.dV[t]))}; }

inline Punto nel_grappolo(const Mondo& M, int k, Caso& g) {
  int i = M.iniG[k], f = M.iniG[k + 1]; int t = M.triG[std::min<int>(f - 1, std::upper_bound(M.sommaG.begin() + i, M.sommaG.begin() + f, g() * M.sommaG[f - 1]) - M.sommaG.begin())]; float a = std::sqrt(g()), b = g(), w[3] = {1 - a, a * (1 - b), a * b}; V x = {0, 0, 0}, n = x; for (int j = 0; j < 3; j++) x = x + vec(M.P + 9 * t + 3 * j) * w[j], n = n + vec(M.N + 9 * t + 3 * j) * w[j];
  n = unita(n); return {x + M.Ng[t] * .0015f, dot(n, M.Ng[t]) < .15f ? M.Ng[t] : n, {0, 0, 0}, {0, 0, 0}, true};
}

void rasterizza(Mondo& M, int R) {
  int W = M.W(R), H = M.H(R); int64_t o = M.ini[R]; std::vector<float> lont(size_t(W) * H, 9.f);
  for (int t = 0; t < M.T; t++) {
    if (M.stanza[t] != R) continue; const float* q = M.uv + 6 * t; if (q[0] != q[0]) continue; float ax = q[0], ay = q[1], bx = q[2] - ax, by = q[3] - ay, cx = q[4] - ax, cy = q[5] - ay, D = bx * cy - by * cx;
    V A = vec(M.P + 9 * t), E = vec(M.P + 9 * t + 3) - A, G = vec(M.P + 9 * t + 6) - A, n[3] = {vec(M.N + 9 * t), vec(M.N + 9 * t + 3), vec(M.N + 9 * t + 6)}; if (std::fabs(D) < 1e-7f) continue;
    M.dU[t] = (E * cy - G * by) * (1 / D); M.dV[t] = (G * bx - E * cx) * (1 / D); float lx[3] = {ax, q[2], q[4]}, ly[3] = {ay, q[3], q[5]};
    int x0 = std::max(0, int(std::floor(*std::min_element(lx, lx + 3) - .75f))), x1 = std::min(W - 1, int(std::floor(*std::max_element(lx, lx + 3) + .75f))), y0 = std::max(0, int(std::floor(*std::min_element(ly, ly + 3) - .75f))), y1 = std::min(H - 1, int(std::floor(*std::max_element(ly, ly + 3) + .75f)));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      float px = x + .5f - ax, py = y + .5f - ay, u = (px * cy - py * cx) / D, v = (bx * py - by * px) / D, d = 0;
      if (u < 0 || v < 0 || u + v > 1) {  // fuori: il punto piu' vicino del triangolo
        d = 9; float uu = u, vv = v; auto prova = [&](float sx, float sy, float ex, float ey, float su, float sv, float eu, float ev) { float k = std::clamp(((px - sx) * (ex - sx) + (py - sy) * (ey - sy)) / std::max((ex - sx) * (ex - sx) + (ey - sy) * (ey - sy), 1e-12f), 0.f, 1.f), dx = sx + k * (ex - sx) - px, dy = sy + k * (ey - sy) - py, e = std::sqrt(dx * dx + dy * dy); if (e < d) d = e, uu = su + k * (eu - su), vv = sv + k * (ev - sv); };
        prova(0, 0, bx, by, 0, 0, 1, 0); prova(bx, by, cx, cy, 1, 0, 0, 1); prova(cx, cy, 0, 0, 0, 1, 0, 0); if (d > .72f) continue; u = uu; v = vv;
      }
      float& k = lont[size_t(y) * W + x]; if (d >= k) continue; k = d; int64_t i = o + int64_t(y) * W + x; float w = 1 - u - v; V X = A + E * u + G * v, z = {0, 0, 0}; const V vt[3] = {A, A + E, A + G}; const float ww[3] = {w, u, v};
      for (int j = 0; j < 3; j++) z = z + n[j] * (-std::min(0.f, dot(X - vt[j], n[j])) * ww[j]);  // sulle forme lisce il punto sta sulla superficie curva, non sulla faccetta: niente ombre a scalini
      V s = unita(n[0] * w + n[1] * u + n[2] * v); if (dot(s, M.Ng[t]) < .15f) s = M.Ng[t]; M.pos[i] = X + z + M.Ng[t] * .0015f; M.nor[i] = s; M.tri[i] = t; M.val[i] = 1;
    }
  }
}
}  // namespace

extern "C" {
Mondo* crea(int T, const float* P, const float* N, const float* uv, const int* stanza, const float* alb, const float* em, const float* op, const uint8_t* doppio, const uint8_t* classe, int S, const int* lati, int nl, const Luce* luci, const int8_t* canale, const int8_t* passa, const float* cie, int cw, int ch, int fili, const int* grap, int nG) {
  Mondo* M = new Mondo{T, S, nl, fili, P, N, uv, alb, em, op, stanza, lati, doppio, classe, luci, canale, passa, cie, cw, ch}; M->grap = grap; M->nG = nG; M->iniG.assign(nG + 1, 0); for (int t = 0; t < T; t++) if (grap[t] >= 0) M->iniG[grap[t] + 1]++; for (int k = 0; k < nG; k++) M->iniG[k + 1] += M->iniG[k]; M->triG.resize(M->iniG[nG]); { std::vector<int> q(M->iniG); for (int t = 0; t < T; t++) if (grap[t] >= 0) M->triG[q[grap[t]]++] = t; } M->sommaG.resize(M->triG.size());
  for (int k = 0; k < nG; k++) { float a = 0; for (int i = M->iniG[k]; i < M->iniG[k + 1]; i++) { V p = vec(P + 9 * size_t(M->triG[i])); M->sommaG[i] = a += lung(cross(vec(P + 9 * size_t(M->triG[i]) + 3) - p, vec(P + 9 * size_t(M->triG[i]) + 6) - p)); } } M->Ng.resize(T); M->dU.assign(T, {0, 0, 0}); M->dV.assign(T, {0, 0, 0});
  for (int t = 0; t < T; t++) { V a = vec(P + 9 * t); M->Ng[t] = unita(cross(vec(P + 9 * t + 3) - a, vec(P + 9 * t + 6) - a)); M->qui[classe[t] != 255 ? 2 : (op[t] < .97f ? 1 : 0)].push_back(t); }
  M->dev = rtcNewDevice(("threads=" + std::to_string(fili)).c_str()); M->sc = rtcNewScene(M->dev); rtcSetSceneFlags(M->sc, RTC_SCENE_FLAG_ROBUST); rtcSetSceneBuildQuality(M->sc, RTC_BUILD_QUALITY_HIGH);
  for (int g = 0; g < 3; g++) {
    size_t n = M->qui[g].size(); RTCGeometry a = rtcNewGeometry(M->dev, RTC_GEOMETRY_TYPE_TRIANGLE); float* v = (float*)rtcSetNewGeometryBuffer(a, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, 12, 3 * n + 3); unsigned* k = (unsigned*)rtcSetNewGeometryBuffer(a, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, 12, n + 1); std::memset(v, 0, 12 * (3 * n + 3));
    for (size_t i = 0; i < n; i++) std::memcpy(v + 9 * i, P + 9 * size_t(M->qui[g][i]), 36); for (unsigned i = 0; i < 3 * n + 3; i++) k[i] = i;
    rtcSetGeometryMask(a, g == 2 ? 2 : 1); if (g == 1) { rtcSetGeometryUserData(a, M); rtcSetGeometryIntersectFilterFunction(a, setaccio); rtcSetGeometryOccludedFilterFunction(a, setaccio); } rtcCommitGeometry(a); rtcAttachGeometryByID(M->sc, a, g); rtcReleaseGeometry(a);
  }
  rtcCommitScene(M->sc); M->ini.assign(S + 1, 0); M->iniB.assign(S + 1, 0); for (int r = 0; r < S; r++) M->ini[r + 1] = M->ini[r] + int64_t(M->W(r)) * M->H(r), M->iniB[r + 1] = M->iniB[r] + int64_t(M->W(r) / B) * (M->H(r) / B);
  int64_t n = M->ini[S], b = M->iniB[S]; M->pos.resize(n); M->nor.resize(n); M->tri.assign(n, -1); M->val.assign(n, 0); M->lib.assign(n, 0); M->rap.assign(b, -1); M->posB.resize(b); M->norB.resize(b); M->dirB.assign((b + nG) * CAN, 0); M->radio.assign((b + nG) * CAN, 0); M->vede.assign(S * nl, 1);
  insieme(fili, S, 1, [&](int64_t r, int64_t) { rasterizza(*M, int(r)); }); return M;
}
void butta(Mondo* M) { rtcReleaseScene(M->sc); rtcReleaseDevice(M->dev); delete M; }

// punti chiusi dentro muri e mobili (vedono il rovescio delle cose), distanza dalle cose vicine, punto che rappresenta ogni blocco, luci visibili da ogni stanza
void verifica(Mondo* M, int raggi) {
  auto guarda_attorno = [&](int64_t i, int n, float& vicino) { Caso g(i); V z = M->Ng[M->tri[i]], t, b; base(z, t, b); float s = g(), q = g(); int rov = 0; vicino = LONTANO;
    for (int k = 0; k < n; k++) { float c = frazione(s + k * .7548776662f) * .97f + .02f, r = std::sqrt(1 - c * c), f = 2 * PI * frazione(q + k * .5698402910f); V d = t * (r * std::cos(f)) + b * (r * std::sin(f)) + z * c; RTCRayHit h = guarda(*M, M->pos[i], d, 1); if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) continue; vicino = std::min(vicino, h.ray.tfar); int u = M->triangolo(h.hit); rov += dot(M->Ng[u], d) > 0 && !M->doppio[u]; }
    return rov; };
  for (int r = 0; r < M->S; r++) { int W = M->W(r), wb = W / B; insieme(M->fili, M->iniB[r + 1] - M->iniB[r], 64, [&](int64_t a, int64_t z) { for (int64_t kb = a; kb < z; kb++) {
    int64_t k = M->iniB[r] + kb, o = M->ini[r] + (kb / wb) * B * W + (kb % wb) * B; auto cerca = [&](int v) { float meglio = 1e9f; for (int j = 0; j < B * B; j++) { int64_t i = o + int64_t(j / B) * W + j % B; if (M->val[i] != v) continue; float dx = j % B - 1.5f, dy = j / B - 1.5f, d = dx * dx + dy * dy; if (d < meglio) meglio = d, M->rap[k] = i; } return meglio < 1e8f; };
    if (!cerca(1)) continue; int64_t c = M->rap[k]; float m, lato = B * std::max(lung(M->dU[M->tri[c]]), lung(M->dV[M->tri[c]])); bool chiaro = guarda_attorno(c, raggi, m) == 0 && m > lato * 1.6f;  // tutto libero attorno al blocco: non serve guardare punto per punto
    for (int j = 0; j < B * B; j++) { int64_t i = o + int64_t(j / B) * W + j % B; if (!M->val[i]) continue; if (chiaro) { M->lib[i] = m - lato; continue; } float v; if (guarda_attorno(i, raggi, v) > raggi * .3f) M->val[i] = 2; M->lib[i] = v; }
    if (!cerca(1)) cerca(2); M->posB[k] = M->pos[M->rap[k]]; M->norB[k] = M->nor[M->rap[k]]; } }); }
  insieme(M->fili, int64_t(M->S) * M->nl, 1, [&](int64_t a, int64_t) { int r = int(a / M->nl), l = int(a % M->nl); const Luce& q = M->luci[l]; Caso g(a + 77); int64_t n0 = M->iniB[r], n = M->iniB[r + 1] - n0; int si = 0, tot = 0;
    for (int k = 0; k < 60000 && tot < 6000 && n; k++) { int64_t b = M->rap[n0 + int64_t(g() * n)]; if (b < 0 || M->val[b] != 1) continue; V x = M->pos[b], y = q.tipo == 4 ? x - vec(q.d) * 100.f : (q.tipo == 2 || q.tipo == 3 ? vec(q.p) : sulla_luce(q, g(), g())), d = y - x; tot++; float e = lung(d); d = d * (1 / e); if (dot(d, M->nor[b]) <= 0 || (q.tipo != 2 && q.tipo != 3 && -dot(d, vec(q.d)) <= 0)) continue; si += libera(*M, x, d, q.tipo >= 4 ? LONTANO : e - .004f); }
    M->vede[a] = tot ? float(si) / tot : 0; });
}
// il lavoro di verifica() si puo' tenere da parte: stato e spazio libero dei punti, punto che rappresenta ogni blocco, luci viste dalle stanze
void verificato(Mondo* M, int metti, uint8_t* val, float* lib, int64_t* rap, float* vede) {
  auto copia = [&](auto& v, auto* p) { size_t n = v.size() * sizeof(*p); if (metti) std::memcpy(v.data(), p, n); else std::memcpy(p, v.data(), n); }; copia(M->val, val); copia(M->lib, lib); copia(M->rap, rap); copia(M->vede, vede);
  for (size_t k = 0; k < M->rap.size(); k++) if (metti && M->rap[k] >= 0) M->posB[k] = M->pos[M->rap[k]], M->norB[k] = M->nor[M->rap[k]];
}
void leggi_punti(const Mondo* M, int R, uint8_t* val, float* pos, float* nor) { int64_t a = M->ini[R], n = M->ini[R + 1] - a; std::memcpy(val, &M->val[a], n); if (pos) std::memcpy(pos, &M->pos[a], n * 12); if (nor) std::memcpy(nor, &M->nor[a], n * 12); }
void leggi_vede(const Mondo* M, float* v) { std::memcpy(v, M->vede.data(), M->vede.size() * 4); }

void luce_diretta(Mondo* M, int R, int nmax, float* out) {
  int W = M->W(R), H = M->H(R), wb = W / B, hb = H / B, nl = M->nl; int64_t o = M->ini[R], ob = M->iniB[R], nb = int64_t(wb) * hb; std::memset(out, 0, size_t(W) * H * CAN * 4); std::vector<uint8_t> prova(nb * nl, 0);
  auto buoni = [&](int64_t kb, int64_t* q) { int n = 0; for (int j = 0; j < B * B; j++) { int64_t i = ((kb / wb) * B + j / B) * W + (kb % wb) * B + j % B; if (M->val[o + i] == 1) q[n++] = i; } return n; };
  // prima si prova ogni luce blocco per blocco (10 cm): dove e' tutta coperta o tutta visibile, anche nei blocchi accanto, non servono altri raggi
  insieme(M->fili, nb, 32, [&](int64_t a, int64_t z) { for (int64_t kb = a; kb < z; kb++) { int64_t q[B * B]; int n = buoni(kb, q); if (!n) continue; Caso g(uint64_t(ob + kb) * 8 + 5);
    for (int i = 0; i < nl; i++) { if (M->canale[R * nl + i] < 0 || M->vede[R * nl + i] <= 0) continue; const Luce& l = M->luci[i]; int si = 0, no = 0; for (int j = 0; j < 14; j++) { V x = M->pos[o + q[int(g() * n)]], y = l.tipo == 4 ? x - vec(l.d) * 100.f : (l.tipo == 2 || l.tipo == 3 ? vec(l.p) : sulla_luce(l, g(), g())), d = y - x; float e = lung(d); (libera(*M, x, d * (1 / e), l.tipo >= 4 ? LONTANO : e - .004f) ? si : no)++; } prova[kb * nl + i] = si && no ? 2 : (si ? 1 : 3); } } });
  insieme(M->fili, nb, 32, [&](int64_t a, int64_t z) { std::vector<uint8_t> stato(nl); for (int64_t kb = a; kb < z; kb++) { int64_t q[B * B]; int n = buoni(kb, q), x = int(kb % wb), y = int(kb / wb); if (!n) continue;
    for (int i = 0; i < nl; i++) stato[i] = prova[kb * nl + i];
    for (int j = 0; j < 9; j++) { int u = x + j % 3 - 1, v = y + j / 3 - 1; if (j == 4 || u < 0 || v < 0 || u >= wb || v >= hb) continue; int64_t e = int64_t(v) * wb + u; if (M->rap[ob + e] < 0 || M->val[M->rap[ob + e]] != 1) continue; V d = M->posB[ob + e] - M->posB[ob + kb]; if (dot(d, d) > .25f) continue; for (int i = 0; i < nl; i++) if (prova[e * nl + i] != stato[i]) stato[i] = stato[i] ? 2 : 0; }
    for (int i = 0; i < nl; i++) if (stato[i] == 3) stato[i] = 0;
    for (int j = 0; j < n; j++) { Caso g((uint64_t(o + q[j]) << 3) + 1); diretta(*M, R, punto(*M, o + q[j]), g, nmax, stato.data(), out + q[j] * CAN); } } });
  for (int y = 0; y < hb; y++) for (int x = 0; x < wb; x++) { float* d = &M->dirB[(M->iniB[R] + int64_t(y) * wb + x) * CAN]; int n = 0; std::fill(d, d + CAN, 0.f); for (int j = 0; j < B * B; j++) { int64_t i = int64_t(y * B + j / B) * W + x * B + j % B; if (M->val[o + i] != 1) continue; n++; for (int c = 0; c < CAN; c++) d[c] += out[i * CAN + c]; } for (int c = 0; n && c < CAN; c++) d[c] /= n; }
}
}  // extern "C"
namespace { std::vector<uint8_t> accese(const Mondo& M, int R) { std::vector<uint8_t> s(M.nl); for (int i = 0; i < M.nl; i++) s[i] = M.canale[R * M.nl + i] >= 0 && M.vede[R * M.nl + i] > 0 ? 2 : 0; return s; } }  // luci da provare in una stanza
extern "C" {
void metti_blocchi(Mondo* M, const float* r) { std::memcpy(M->radio.data(), r, M->radio.size() * 4); }
void leggi_blocchi(const Mondo* M, float* r) { std::memcpy(r, M->radio.data(), M->radio.size() * 4); }

// luce per i rimbalzi: a ogni giro la luce fa un salto in piu'. Ritorna in `quanto` la luce aggiunta da ogni giro (media)
void rimbalzi(Mondo* M, int giri, int raggi, int fuori, float* quanto) {
  int64_t nb = M->iniB[M->S], tutti = nb + M->nG; std::vector<float> nuovo(tutti * CAN);
  insieme(M->fili, M->nG, 64, [&](int64_t a, int64_t z) { for (int64_t k = a; k < z; k++) { float* o = &M->dirB[(nb + k) * CAN]; std::fill(o, o + CAN, 0.f); int R = M->stanza[M->triG[M->iniG[k]]]; Caso g(uint64_t(k) * 8 + 6); auto stato = accese(*M, R); for (int j = 0; j < 12; j++) diretta(*M, R, nel_grappolo(*M, int(k), g), g, 4, stato.data(), o); for (int c = 0; c < CAN; c++) o[c] /= 12; } });
  M->radio = M->dirB;
  for (int giro = 0; giro < giri; giro++) {
    insieme(M->fili, M->nG, 64, [&](int64_t a, int64_t z) { for (int64_t k = a; k < z; k++) { float* o = &nuovo[(nb + k) * CAN]; std::fill(o, o + CAN, 0.f); int R = M->stanza[M->triG[M->iniG[k]]]; Caso g(uint64_t(k) * 16 + giro + 7000000019ull); float s = g(), q = g(); int n = 0;
      for (int j = 0; j < raggi / 2; j++) { Punto p = nel_grappolo(*M, int(k), g); V t, b; base(p.n, t, b); n += !raggio(*M, R, p.x, emisfero(t, b, p.n, frazione(s + j * .7548776662f), frazione(q + j * .5698402910f)), g, 1, false, R == fuori, o); } for (int c = 0; c < CAN; c++) o[c] /= std::max(n, 1); } });
    insieme(M->fili, nb, 256, [&](int64_t a, int64_t z) { int R = int(std::upper_bound(M->iniB.begin(), M->iniB.end(), a) - M->iniB.begin()) - 1; for (int64_t k = a; k < z; k++) { while (k >= M->iniB[R + 1]) R++; float* o = &nuovo[k * CAN]; std::fill(o, o + CAN, 0.f); if (M->rap[k] < 0 || M->val[M->rap[k]] != 1) continue;
      int W = M->W(R), wb = W / B; int64_t kb = k - M->iniB[R]; int buoni[B * B], n = 0; for (int j = 0; j < B * B; j++) { int64_t i = M->ini[R] + ((kb / wb) * B + j / B) * W + (kb % wb) * B + j % B; if (M->val[i] == 1) buoni[n++] = int(i - M->ini[R]); }
      Caso g(uint64_t(k) * 16 + giro); float s = g(), q = g(); for (int j = 0; j < raggi; j++) { int64_t i = M->ini[R] + buoni[int(g() * n)]; V t, b; base(M->nor[i], t, b); raggio(*M, R, M->pos[i], emisfero(t, b, M->nor[i], frazione(s + j * .7548776662f), frazione(q + j * .5698402910f)), g, 1.f / raggi, false, R == fuori, o); } } });
    double d = 0, c = 0; for (int64_t i = 0; i < tutti * CAN; i++) { float v = M->dirB[i] + nuovo[i]; int64_t q = i < nb * CAN ? M->rap[i / CAN] : -1; if (q >= 0 && M->val[q] == 1) d += v - M->radio[i], c += v; M->radio[i] = v; } quanto[giro] = float(d / std::max(c, 1e-20));
    for (int r = 0; r < M->S; r++) { int wb = M->W(r) / B, hb = M->H(r) / B; for (int y = 0; y < hb; y++) for (int x = 0; x < wb; x++) { int64_t k = M->iniB[r] + int64_t(y) * wb + x; if (M->rap[k] < 0 || M->val[M->rap[k]] == 1) continue; float s[CAN] = {0}; int n = 0;  // blocchi chiusi nei muri: prendono la luce dei vicini della stessa superficie
        for (int j = 0; j < 9; j++) { int u = x + j % 3 - 1, v = y + j / 3 - 1; if (u < 0 || v < 0 || u >= wb || v >= hb) continue; int64_t e = M->iniB[r] + int64_t(v) * wb + u; if (M->rap[e] < 0 || M->val[M->rap[e]] != 1 || dot(M->norB[e], M->norB[k]) < .7f) continue; n++; for (int c2 = 0; c2 < CAN; c2++) s[c2] += M->radio[e * CAN + c2]; } for (int c2 = 0; c2 < CAN; c2++) M->radio[k * CAN + c2] = n ? s[c2] / n : 0; } }
  }
}
void luce_rimbalzata(Mondo* M, int R, int raggi, int raggi_fini, const uint8_t* fini, int fuori, float* out) {
  int W = M->W(R), H = M->H(R); int64_t o = M->ini[R]; std::memset(out, 0, size_t(W) * H * CAN * 4);
  insieme(M->fili, H, 4, [&](int64_t a, int64_t z) { for (int64_t i = a * W; i < z * W; i++) { if (M->val[o + i] != 1) continue; Caso g((uint64_t(o + i) << 3) + 2); Punto p = punto(*M, o + i); V t, b; base(p.n, t, b); float s = g(), q = g(); int n = fini && fini[i] ? raggi_fini : raggi;
    for (int j = 0; j < n; j++) raggio(*M, R, scossa(*M, p, g), emisfero(t, b, p.n, frazione(s + j * .7548776662f), frazione(q + j * .5698402910f)), g, 1.f / n, false, R == fuori, out + i * CAN); } });
}

// luce nei vertici delle parti senza carta. X: posti[n][quanti] vicino al vertice, uno per triangolo che lo tocca; quelli chiusi dentro altre cose non contano. val: 1 buono, 0 tutto chiuso
void luce_vertici(Mondo* M, int R, int n, int quanti, const float* X, const float* N, int raggi, int nmax, int fuori, uint8_t* val, float* out) {
  std::memset(out, 0, size_t(n) * CAN * 4); auto stato = accese(*M, R);
  insieme(M->fili, n, 64, [&](int64_t a, int64_t z) { for (int64_t i = a; i < z; i++) { Caso g(uint64_t(i) * 16 + R * 1000003 + 9); V m = vec(N + 3 * i), t, b; base(m, t, b); float s = .37f, q = .71f, *o = out + i * CAN;  // gli stessi raggi per tutti: l'errore che resta cambia piano da un vertice all'altro e non fa grana
    int buoni = 0, k = std::max(1, raggi / quanti);
    for (int c = 0; c < quanti; c++) { V x = vec(X + 3 * (i * quanti + c)); float l[CAN] = {0}; int n = 0; for (int j = 0; j < k; j++) { int e = j * quanti + c; n += !raggio(*M, R, x, emisfero(t, b, m, frazione(s + e * .7548776662f), frazione(q + e * .5698402910f)), g, 1, false, R == fuori, l); }
      if (n < k * .6f) continue; buoni++; for (int e = 0; e < CAN; e++) o[e] += l[e] / n; float d[CAN] = {0}; diretta(*M, R, {x, m, {0, 0, 0}, {0, 0, 0}, true}, g, nmax, stato.data(), d); for (int e = 0; e < CAN; e++) o[e] += d[e]; }
    val[i] = buoni > 0; for (int e = 0; buoni && e < CAN; e++) o[e] /= buoni; } });
}

// sonde: radianza media, vettore medio e momenti secondi (armoniche fino all'ordine 2) per strato e colore: out[n][strato][9][3], cioe' le medie di 1, x, y, z, xx - 1/3, yy - 1/3, xy, xz, yz
void sonde(Mondo* M, int R, int n, const float* X, int raggi, int fuori, float* out) {
  std::memset(out, 0, size_t(n) * STRATI * 108);
  insieme(M->fili, n, 1, [&](int64_t a, int64_t) { V x = vec(X + 3 * a); Caso g(a * 5 + R * 1000003 + 3); float* o = out + a * STRATI * 27; float s = g(), q = g(); auto somma = [&](int c, V d, const float* L, float k) { const float w[9] = {1, d.x, d.y, d.z, d.x * d.x - 1 / 3.f, d.y * d.y - 1 / 3.f, d.x * d.y, d.x * d.z, d.y * d.z}; for (int j = 0; j < 9; j++) for (int e = 0; e < 3; e++) o[c * 27 + j * 3 + e] += k * w[j] * L[e]; };
    for (int j = 0; j < raggi; j++) { float z = 1 - 2 * frazione(s + j * .7548776662f), r = std::sqrt(std::max(0.f, 1 - z * z)), f = 2 * PI * frazione(q + j * .5698402910f), L[CAN] = {0}; V d = {r * std::cos(f), r * std::sin(f), z}; raggio(*M, R, x, d, g, 1.f / raggi, false, R == fuori, L); for (int c = 0; c < STRATI; c++) somma(c, d, L + 3 * c, 1); }
    for (int i = 0; i < M->nl; i++) { int c = M->canale[R * M->nl + i]; if (c < 0 || M->vede[R * M->nl + i] <= 0) continue; const Luce& l = M->luci[i]; const int k = 8;
      for (int j = 0; j < k * k; j++) { float u = (j % k + g()) / k, v = (j / k + g()) / k; if (l.tipo == 4) { V d = vec(l.d) * -1.f, t, b; base(d, t, b); float r = l.r * std::sqrt(u), f = 2 * PI * v; if (libera(*M, x, unita(d + t * (r * std::cos(f)) + b * (r * std::sin(f))), LONTANO)) somma(c, d, l.L, 1 / (4 * PI * k * k)); continue; }
        bool p = l.tipo == 2 || l.tipo == 3; V h = (p ? vec(l.p) : sulla_luce(l, u, v)) - x; float e = lung(h); h = h * (1 / e); float w; if (p) { w = 1 / (4 * PI * k * k * std::max(e * e, .01f)); if (l.tipo == 3) { float z = std::clamp((-dot(h, vec(l.d)) - l.cosE) / std::max(l.cosI - l.cosE, 1e-4f), 0.f, 1.f); w *= z * z * (3 - 2 * z); } }
        else { float cl = -dot(vec(l.d), h); if (cl <= 0) continue; w = cl * 4 * lung(cross(vec(l.u), vec(l.v))) * (l.tipo == 1 ? PI / 4 : 1) / (4 * PI * k * k * std::max(e * e, .01f)); if (l.tanS > 0) w *= std::max(l.tanS - std::sqrt(std::max(0.f, 1 - cl * cl)) / cl, 0.f) / (l.tanS - std::atan(l.tanS)); }
        if (w > 0 && libera(*M, x, h, l.tipo == 5 ? LONTANO : e - .004f)) somma(c, h, l.tipo == 5 ? cielo(*M, h) : l.L, w); } } });
}
// quota di raggi (su tutta la sfera) che vede il rovescio delle cose, e distanza della cosa piu' vicina: serve a scartare le sonde nei muri
void dentro(Mondo* M, int n, const float* X, int raggi, float* rov, float* vicino) {
  insieme(M->fili, n, 16, [&](int64_t a, int64_t z) { for (int64_t i = a; i < z; i++) { V x = vec(X + 3 * i); int r = 0; float m = LONTANO; for (int j = 0; j < raggi; j++) { float c = 1 - 2 * (j + .5f) / raggi, q = std::sqrt(1 - c * c), f = PI * (1 + std::sqrt(5.f)) * j; V d = {q * std::cos(f), q * std::sin(f), c}; RTCRayHit h = guarda(*M, x, d, 1); if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) continue; int t = M->triangolo(h.hit); r += dot(M->Ng[t], d) > 0 && !M->doppio[t]; m = std::min(m, h.ray.tfar); } rov[i] = float(r) / raggi; vicino[i] = m; } });
}
// vista attorno a X gia' sfocata per una ruvidezza (GGX), in carta ottaedrica lato x lato (y in alto nel gioco = z di Blender): out[lato][lato][strato][3]
void vista(Mondo* M, int R, const float* X, int lato, float ruvido, int raggi, float* out) {
  std::memset(out, 0, size_t(lato) * lato * CAN * 4); float al = ruvido * ruvido;
  insieme(M->fili, lato, 1, [&](int64_t y, int64_t) { for (int x = 0; x < lato; x++) { Caso g(uint64_t(y) * lato + x + uint64_t(R) * 7919 + uint64_t(ruvido * 1000) * 104729); float s = g(), q = g(), somma = 0; float* o = out + (y * lato + x) * CAN;
    for (int j = 0; j < raggi; j++) {
      float u = (x + (ruvido < .05f ? g() : .5f)) / lato * 2 - 1, v = (y + (ruvido < .05f ? g() : .5f)) / lato * 2 - 1, w = 1 - std::fabs(u) - std::fabs(v); if (w < 0) { float a = (1 - std::fabs(v)) * (u < 0 ? -1 : 1), b = (1 - std::fabs(u)) * (v < 0 ? -1 : 1); u = a; v = b; }
      V r = unita({u, w, v}), n = {r.x, -r.z, r.y}, d = n; float peso = 1;  // dal gioco (x, y, z) a Blender (x, -z, y)
      if (ruvido >= .05f) { float a = frazione(s + j * .7548776662f), b = 2 * PI * frazione(q + j * .5698402910f), c = std::sqrt((1 - a) / (1 + (al * al - 1) * a)), e = std::sqrt(std::max(0.f, 1 - c * c)); V t, k; base(n, t, k); V h = t * (e * std::cos(b)) + k * (e * std::sin(b)) + n * c; d = h * (2 * dot(n, h)) - n; peso = dot(n, d); if (peso <= 0) continue; }
      somma += peso; raggio(*M, R, vec(X), d, g, peso, true, true, o);
    }
    for (int c = 0; c < CAN; c++) o[c] /= std::max(somma, 1e-6f); } });
}
// riempie i punti senza valore coi vicini, un anello per giro (margini delle carte e zone chiuse)
void riempi(int W, int H, int canali, int giri, uint8_t* val, float* im) {
  std::vector<int> bordo, dopo; std::vector<uint8_t> v2(val, val + size_t(W) * H); auto vicini = [&](int i, auto f) { int x = i % W, y = i / W; for (int j = 0; j < 9; j++) { int u = x + j % 3 - 1, v = y + j / 3 - 1; if (j != 4 && u >= 0 && v >= 0 && u < W && v < H) f(v * W + u); } };
  for (int i = 0; i < W * H; i++) if (!val[i]) { bool b = false; vicini(i, [&](int k) { b |= val[k]; }); if (b) bordo.push_back(i); }
  for (int g = 0; g < giri && !bordo.empty(); g++) { for (int i : bordo) { int n = 0; float* o = im + size_t(i) * canali; std::fill(o, o + canali, 0.f); vicini(i, [&](int k) { if (!val[k]) return; n++; for (int c = 0; c < canali; c++) o[c] += im[size_t(k) * canali + c]; }); for (int c = 0; c < canali; c++) o[c] /= std::max(n, 1); v2[i] = 1; }
    for (int i : bordo) val[i] = 1; dopo.clear(); for (int i : bordo) vicini(i, [&](int k) { if (!val[k] && v2[k] != 3) { v2[k] = 3; dopo.push_back(k); } }); bordo.swap(dopo); }
}
}
