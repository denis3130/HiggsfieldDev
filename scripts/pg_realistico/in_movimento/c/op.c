// passaggi elementari fusi in un giro solo (evitano decine di letture/scritture in memoria per strato)
#include <immintrin.h>
#include <stdint.h>
#include <math.h>
#include <omp.h>
static inline __m512 b2f(__m256i x){ return _mm512_castsi512_ps(_mm512_slli_epi32(_mm512_cvtepu16_epi32(x),16)); }
static inline __m256i f2b(__m512 x){ return (__m256i)_mm512_cvtneps_pbh(x); }
#define LU(p) _mm256_loadu_si256((const __m256i*)(p))
#define SU(p,v) _mm256_storeu_si256((__m256i*)(p),v)
// out = rms(x)*(1+sc)+sh ; sh,sc [2][D]: riga 0 per i primi n0 gettoni
void norm_mod(const float*x,int64_t T,int64_t D,const float*sh,const float*sc,int64_t n0,uint16_t*out){
  #pragma omp parallel for schedule(static)
  for(int64_t t=0;t<T;t++){ const float*a=x+t*D; uint16_t*o=out+t*D; const float*h=sh+(t<n0?0:D),*c=sc+(t<n0?0:D);
    __m512 s=_mm512_setzero_ps(); for(int64_t i=0;i<D;i+=16){ __m512 v=_mm512_loadu_ps(a+i); s=_mm512_fmadd_ps(v,v,s);} 
    __m512 r=_mm512_set1_ps(1.f/sqrtf(_mm512_reduce_add_ps(s)/D+1e-6f));
    for(int64_t i=0;i<D;i+=16){ __m512 v=_mm512_mul_ps(_mm512_loadu_ps(a+i),r); v=_mm512_add_ps(_mm512_fmadd_ps(v,_mm512_loadu_ps(c+i),v),_mm512_loadu_ps(h+i)); SU(o+i,f2b(v)); } } }
// x += o*g ; g [2][D]
void agg(float*x,const uint16_t*o,int64_t T,int64_t D,const float*g,int64_t n0){
  #pragma omp parallel for schedule(static)
  for(int64_t t=0;t<T;t++){ float*a=x+t*D; const uint16_t*b=o+t*D; const float*c=g+(t<n0?0:D);
    for(int64_t i=0;i<D;i+=16) _mm512_storeu_ps(a+i,_mm512_fmadd_ps(b2f(LU(b+i)),_mm512_loadu_ps(c+i),_mm512_loadu_ps(a+i))); } }
// norma su tutte le teste, peso, rotazione e trasposizione: q [T,H*d] -> out [H,T,d]
void qk(const uint16_t*q,int64_t T,int64_t H,int64_t d,const float*w,const float*co,const float*si,uint16_t*out){
  int64_t D=H*d,r=d/2;
  #pragma omp parallel
  { float b[8192] __attribute__((aligned(64)));
    #pragma omp for schedule(static)
    for(int64_t t=0;t<T;t++){ const uint16_t*a=q+t*D; __m512 s=_mm512_setzero_ps();
      for(int64_t i=0;i<D;i+=16){ __m512 v=b2f(LU(a+i)); _mm512_store_ps(b+i,v); s=_mm512_fmadd_ps(v,v,s);} 
      __m512 k=_mm512_set1_ps(1.f/sqrtf(_mm512_reduce_add_ps(s)/D+1e-6f));
      for(int64_t i=0;i<D;i+=16) _mm512_store_ps(b+i,_mm512_mul_ps(_mm512_mul_ps(_mm512_load_ps(b+i),k),_mm512_loadu_ps(w+i)));
      for(int64_t h=0;h<H;h++){ uint16_t*o=out+(h*T+t)*d; const float*p=b+h*d;
        if(co){ const float*c=co+(h*T+t)*r,*z=si+(h*T+t)*r;
          for(int64_t i=0;i<r;i+=16){ __m512 A=_mm512_load_ps(p+i),B=_mm512_load_ps(p+r+i),C=_mm512_loadu_ps(c+i),S=_mm512_loadu_ps(z+i);
            SU(o+i,f2b(_mm512_fmsub_ps(A,C,_mm512_mul_ps(B,S)))); SU(o+r+i,f2b(_mm512_fmadd_ps(B,C,_mm512_mul_ps(A,S)))); } }
        else for(int64_t i=0;i<d;i+=16) SU(o+i,f2b(_mm512_load_ps(p+i))); } } } }
void trasp(const uint16_t*v,int64_t T,int64_t H,int64_t d,uint16_t*out){
  #pragma omp parallel for schedule(static)
  for(int64_t t=0;t<T;t++) for(int64_t h=0;h<H;h++) __builtin_memcpy(out+(h*T+t)*d,v+(t*H+h)*d,2*d); }
// o [H,T,d] per le porte g [T,H] -> [T,H*d]
void unisci(const uint16_t*o,const float*g,int64_t T,int64_t H,int64_t d,uint16_t*out){
  #pragma omp parallel for schedule(static)
  for(int64_t t=0;t<T;t++) for(int64_t h=0;h<H;h++){ __m512 k=_mm512_set1_ps(g[t*H+h]); const uint16_t*a=o+(h*T+t)*d; uint16_t*b=out+(t*H+h)*d;
    for(int64_t i=0;i<d;i+=16) SU(b+i,f2b(_mm512_mul_ps(b2f(LU(a+i)),k))); } }
