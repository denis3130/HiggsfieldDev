#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef void *P; typedef int I; typedef unsigned U; static HMODULE D; static P (*gpa)(const char *);
static P g(const char *n) { P p = gpa ? gpa(n) : 0; return p ? p : (P)GetProcAddress(D, n); }
static FILE *f; static I ri() { I v = 0; fread(&v, 4, 1, f); return v; } static char *rs() { I n = ri(); char *s = malloc(n + 1); fread(s, 1, n, f); s[n] = 0; return s; }
static double ora() { LARGE_INTEGER a, b; QueryPerformanceCounter(&a); QueryPerformanceFrequency(&b); return a.QuadPart * 1000.0 / b.QuadPart; }
int main(int c, char **v) {
  setvbuf(stdout, 0, _IONBF, 0); int da = c > 3 ? atoi(v[3]) : 0, passo = c > 4 ? atoi(v[4]) : 1; D = LoadLibraryA("av_libglesv2.dll"); if (!D) { printf("niente dll %lu\n", GetLastError()); return 1; }
  P (*disp)(U, P, const I *) = (P)GetProcAddress(D, "EGL_GetPlatformDisplayEXT"); gpa = (P)GetProcAddress(D, "EGL_GetProcAddress"); U (*ini)(P, I *, I *) = (P)GetProcAddress(D, "EGL_Initialize"); U (*cho)(P, const I *, P *, I, I *) = (P)GetProcAddress(D, "EGL_ChooseConfig"); P (*ctx)(P, P, P, const I *) = (P)GetProcAddress(D, "EGL_CreateContext"); P (*pbu)(P, P, const I *) = (P)GetProcAddress(D, "EGL_CreatePbufferSurface"); U (*mak)(P, P, P, P) = (P)GetProcAddress(D, "EGL_MakeCurrent"); I (*err)() = (P)GetProcAddress(D, "EGL_GetError");
  I pa[] = {0x3203, 0x3208, 0x3038}; P d = disp(0x3202, 0, pa); I a = 0, b = 0; if (!ini(d, &a, &b)) { printf("init %x\n", err()); return 2; }
  I ca[] = {0x3040, 0x40, 0x3033, 1, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3021, 8, 0x3038}; P cf = 0; I n = 0; cho(d, ca, &cf, 1, &n); I xa[] = {0x3098, 3, 0x3038}; P x = ctx(d, cf, 0, xa); I sa[] = {0x3057, 16, 0x3056, 16, 0x3038}; P s = pbu(d, cf, sa); if (!mak(d, s, s, x)) { printf("current %x\n", err()); return 3; }
  const char *(*gs)(U) = g("glGetString"); if (da == 0) printf("# %s | %s\n", gs(0x1F01), gs(0x1F02));
  U (*cs)(U) = g("glCreateShader"); void (*ss)(U, I, const char **, const I *) = g("glShaderSource"); void (*co)(U) = g("glCompileShader"); U (*cp)() = g("glCreateProgram"); void (*at)(U, U) = g("glAttachShader"); void (*ba)(U, U, const char *) = g("glBindAttribLocation"); void (*lk)(U) = g("glLinkProgram"); void (*pi)(U, U, I *) = g("glGetProgramiv"); void (*pl)(U, I, I *, char *) = g("glGetProgramInfoLog"); void (*si)(U, U, I *) = g("glGetShaderiv"); void (*sl)(U, I, I *, char *) = g("glGetShaderInfoLog"); void (*tr)(U, I, I *, char *) = g("glGetTranslatedShaderSourceANGLE");
  f = fopen(v[1], "rb"); I N = ri(); for (I k = 0; k < N; k++) {
    char *nm = rs(), *vs = rs(), *fs = rs(); I na = ri(); U p = 0, S[2]; int mio = k % passo == da; if (mio) { p = cp(); } for (I j = 0; j < na; j++) { I l = ri(); char *q = rs(); if (mio) ba(p, l, q); free(q); } if (!mio) { free(nm); free(vs); free(fs); continue; }
    double t0 = ora(); const char *z[2] = {vs, fs}; for (int j = 0; j < 2; j++) { S[j] = cs(j ? 0x8B30 : 0x8B31); ss(S[j], 1, &z[j], 0); co(S[j]); I ok = 0; si(S[j], 0x8B81, &ok); if (!ok) { char L[900] = ""; sl(S[j], 899, 0, L); printf("NOCOMP %s %d %s\n", nm, j, L); } at(p, S[j]); }
    double t1 = ora(); lk(p); I ok = 0; pi(p, 0x8B82, &ok); double t2 = ora(); I hl[2] = {0, 0}; for (int j = 0; j < 2; j++) { I n2 = 0; si(S[j], 0x93A0, &n2); hl[j] = n2; if (tr && n2 > 0) { char *h = malloc(n2 + 1), pth[300]; tr(S[j], n2, 0, h); sprintf(pth, "%s/%02d_%s_%s.hlsl", v[2], k, nm[0] == '?' ? "passo" : nm, j ? "ps" : "vs"); FILE *o = fopen(pth, "wb"); if (o) { fwrite(h, 1, strlen(h), o); fclose(o); } free(h); } }
    printf("%8.0f ms %-12s #%02d traduzione %.0f ms, hlsl %d/%d%s\n", t2 - t1, nm, k, t1 - t0, hl[0], hl[1], ok ? "" : " ROTTO"); if (!ok) { char L[1500] = ""; pl(p, 1499, 0, L); printf("   %s\n", L); }
  } printf("fine\n"); return 0; }
