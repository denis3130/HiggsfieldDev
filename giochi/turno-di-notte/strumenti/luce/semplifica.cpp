// Meno triangoli per la stessa forma. Meshoptimizer lavora sulle sole posizioni (spigoli vivi e tagli delle texture non lo fermano), in uno spazio appena curvo: cosi' anche un tubo diritto non
// puo' restare con lati piu' lunghi di `largo`, e chi tiene la luce nei vertici ne ha abbastanza. Poi ogni angolo riprende normale e texture da un angolo di partenza che sta nello stesso posto, della stessa isola per tutti e tre;
// la luce anche, ma con le sue isole (carte della luce, oppure tutti e tre nei vertici). Si compila con cottura.cpp (attrezzi.sh).
#include "meshoptimizer.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <numeric>
#include <vector>

namespace {
constexpr int K = 3;
std::vector<int> uguali(const std::vector<int64_t>& k, int& quanti) {  // numero progressivo delle righe diverse di una tabella n x 3
  int n = int(k.size()) / K; std::vector<int> o(n), r(n); std::iota(o.begin(), o.end(), 0); auto meno = [&](int a, int b) { return std::lexicographical_compare(&k[a * K], &k[a * K] + K, &k[b * K], &k[b * K] + K); }; std::sort(o.begin(), o.end(), meno); quanti = 0;
  for (int i = 0; i < n; i++) { if (i && meno(o[i - 1], o[i])) quanti++; r[o[i]] = quanti; } quanti += n > 0; return r;
}
// isole: triangoli uniti dove combaciano posto e coordinate (U: due numeri per angolo, passo 4)
std::vector<int> isole(int T, const std::vector<int>& ip, const float* U) {
  std::vector<int64_t> k(T * 9); for (int i = 0; i < T * 3; i++) k[i * 3] = ip[i], k[i * 3 + 1] = llround(U[i * 4] * 8192.), k[i * 3 + 2] = llround(U[i * 4 + 1] * 8192.);
  int n; std::vector<int> iu = uguali(k, n), padre(n); std::iota(padre.begin(), padre.end(), 0); auto capo = [&](int a) { while (padre[a] != a) a = padre[a] = padre[padre[a]]; return a; };
  for (int t = 0; t < T; t++) for (int j = 1; j < 3; j++) padre[capo(iu[t * 3])] = capo(iu[t * 3 + j]); for (int& x : iu) x = capo(x); return iu;
}
}  // namespace

// P, N: (T, 3, 3); U: (T, 3, 4), texture e carta della luce (negativa = la luce sta nei vertici). In `esce` (T, 3) gli angoli scelti (3 * triangolo + angolo), in `lume` quelli da cui prendere
// la luce; un angolo di `esce` scritto come -1 - k prende la texture dal primo del suo triangolo (nessuna isola in comune). Ritorna quanti triangoli restano. `errore` e `largo` in metri.
extern "C" int semplifica(int T, const float* P, const float* N, const float* U, float quota, float errore, float largo, int bordo_fermo, int* esce, int* lume) {
  int n = T * 3, np; std::vector<int64_t> kp(n * 3); for (int i = 0; i < n * 3; i++) kp[i] = llround(P[i] * 2e4);
  std::vector<int> ip = uguali(kp, np), it = isole(T, ip, U), il = isole(T, ip, U + 2), soli; for (int i = 0; i < n; i++) if (U[i * 4 + 2] < 0) il[i] = -1, soli.push_back(i);
  std::vector<float> pos(np * 3), curvo(np * 3); for (int i = 0; i < n; i++) std::copy(P + i * 3, P + i * 3 + 3, &pos[ip[i] * 3]);
  float giu[3], su[3], forza[3] = {1.f, 1.3f, .8f}, piega = .8f * errore / (largo * largo); for (int j = 0; j < 3; j++) { giu[j] = 1e9f; su[j] = -1e9f; for (int i = 0; i < np; i++) giu[j] = std::min(giu[j], pos[i * 3 + j]), su[j] = std::max(su[j], pos[i * 3 + j]); }
  for (int i = 0; i < np; i++) { float q[3]; for (int j = 0; j < 3; j++) q[j] = pos[i * 3 + j] - (giu[j] + su[j]) / 2; for (int j = 0; j < 3; j++) curvo[i * 3 + j] = q[j] + piega * forza[j] * (q[(j + 1) % 3] * q[(j + 1) % 3] + q[(j + 2) % 3] * q[(j + 2) % 3]); }
  std::vector<unsigned> I, S; for (int t = 0; t < T; t++) { int a = ip[t * 3], b = ip[t * 3 + 1], c = ip[t * 3 + 2]; if (a != b && b != c && a != c) I.insert(I.end(), {unsigned(a), unsigned(b), unsigned(c)}); }
  float e; S.resize(I.size()); S.resize(meshopt_simplify(S.data(), I.data(), I.size(), curvo.data(), np, 12, size_t(I.size() * quota) / 3 * 3, errore, meshopt_SimplifyErrorAbsolute | (bordo_fermo ? meshopt_SimplifyLockBorder : 0), &e));
  std::vector<int> ini(np + 1, 0), chi(n); for (int i = 0; i < n; i++) ini[ip[i] + 1]++; for (int i = 0; i < np; i++) ini[i + 1] += ini[i]; { std::vector<int> q(ini); for (int i = 0; i < n; i++) chi[q[ip[i]]++] = i; }
  for (size_t t = 0; t < S.size() / 3; t++) {
    const unsigned* s = &S[t * 3]; const float *a = &pos[s[0] * 3], *b = &pos[s[1] * 3], *c = &pos[s[2] * 3]; float u[3], v[3], g[3]; for (int j = 0; j < 3; j++) u[j] = b[j] - a[j], v[j] = c[j] - a[j]; for (int j = 0; j < 3; j++) g[j] = u[(j + 1) % 3] * v[(j + 2) % 3] - u[(j + 2) % 3] * v[(j + 1) % 3]; float l = std::max(std::sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]), 1e-12f);
    auto verso = [&](int k) { return (N[k * 3] * g[0] + N[k * 3 + 1] * g[1] + N[k * 3 + 2] * g[2]) / l; };
    auto scegli = [&](int j, const std::vector<int>* isola, int quale, float& x) { int m = -1; x = -9; for (int i = ini[s[j]]; i < ini[s[j] + 1]; i++) { int k = chi[i]; if (isola && (*isola)[k] != quale) continue; float y = verso(k); if (y > x) x = y, m = k; } return m; };
    auto insieme = [&](const std::vector<int>& isola, int* r) { float meglio = -99; for (int i = ini[s[0]]; i < ini[s[0] + 1]; i++) { int q[3]; float somma = 0, x; bool ok = true; for (int j = 0; j < 3 && ok; j++) q[j] = scegli(j, &isola, isola[chi[i]], x), ok = q[j] >= 0, somma += x; if (ok && somma > meglio) meglio = somma, std::copy(q, q + 3, r); } return meglio > -99; };
    float x; int *r = esce + t * 3, *z = lume + t * 3; if (!insieme(it, r)) { for (int j = 0; j < 3; j++) r[j] = scegli(j, nullptr, 0, x); r[1] = -1 - r[1]; r[2] = -1 - r[2]; }
    if (!insieme(il, z)) for (int j = 0; j < 3; j++) {  // carte diverse: la luce del vertice piu' vicino rivolto dalla stessa parte
      z[j] = scegli(j, &il, -1, x); if (z[j] >= 0 && x > .3f) continue;
      float meglio = 1e9; const float* p = &pos[s[j] * 3]; z[j] = r[0]; for (int k : soli) { float d = 0; for (int q = 0; q < 3; q++) d += (P[k * 3 + q] - p[q]) * (P[k * 3 + q] - p[q]); d += .02f * (1 - verso(k)); if (d < meglio) meglio = d, z[j] = k; }
    }
  }
  return int(S.size() / 3);
}
