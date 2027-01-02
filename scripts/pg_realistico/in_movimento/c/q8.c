// lettura di un tensore Q8_0 (gguf) direttamente in bf16: blocchi da 34 byte = scala f16 + 32 int8
#define _GNU_SOURCE
#include <immintrin.h>
#include <unistd.h>
#include <fcntl.h>
#include <stdint.h>
#include <string.h>
#include <omp.h>
#include <stdlib.h>
#define NB 8192
int q8_bf16(int fd,int64_t off,int64_t nblk,uint16_t*dst,int nt){
  int err=0;
  #pragma omp parallel num_threads(nt) reduction(|:err)
  { uint8_t*b=(uint8_t*)aligned_alloc(64,NB*34+64);
    #pragma omp for schedule(dynamic,4)
    for(int64_t c=0;c<(nblk+NB-1)/NB;c++){
      int64_t i0=c*NB,n=nblk-i0<NB?nblk-i0:NB,want=n*34,got=0;
      while(got<want){ ssize_t r=pread(fd,b+got,want-got,off+i0*34+got); if(r<=0){err=1;break;} got+=r; }
      for(int64_t i=0;i<n;i++){ uint8_t*p=b+i*34; uint16_t h; memcpy(&h,p,2);
        __m512 s=_mm512_set1_ps(_cvtsh_ss(h));
        __m512 a=_mm512_mul_ps(_mm512_cvtepi32_ps(_mm512_cvtepi8_epi32(_mm_loadu_si128((__m128i*)(p+2)))),s);
        __m512 d=_mm512_mul_ps(_mm512_cvtepi32_ps(_mm512_cvtepi8_epi32(_mm_loadu_si128((__m128i*)(p+18)))),s);
        _mm512_storeu_si512((void*)(dst+(i0+i)*32),(__m512i)_mm512_cvtne2ps_pbh(d,a)); }
    }
    free(b); }
  return err; }
int leggi(int fd,int64_t off,int64_t n,uint8_t*dst){ int64_t g=0; while(g<n){ ssize_t r=pread(fd,dst+g,n-g,off+g); if(r<=0) return 1; g+=r; } return 0; }
void avanti(int fd,int64_t off,int64_t n){ posix_fadvise(fd,off,n,POSIX_FADV_WILLNEED); }
