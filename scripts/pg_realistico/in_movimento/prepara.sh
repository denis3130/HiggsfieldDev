#!/bin/bash
# prepara la cartella di lavoro: ambiente Python, pesi del modello, libreria veloce. Circa 30 GB, gratis, niente iscrizioni.
# uso: prepara.sh [CARTELLA]     (di serie ~/in_movimento; negli altri programmi: export MUOVI=CARTELLA)
set -e
QUI=$(cd "$(dirname "$0")" && pwd); D=${1:-${MUOVI:-$HOME/in_movimento}}; mkdir -p "$D"/{pesi,info,testo,lat,usc,img,volti,mm}; cd "$D"; D=$PWD
grep -q amx_bf16 /proc/cpuinfo || echo "ATTENZIONE: questo processore non ha AMX: la libreria in c/ non gira e il resto sarebbe lentissimo"

# 1) Python 3.12 con PyTorch per processore (da conda-forge, in una cartella sua)
if [ ! -x t/bin/python ]; then
  [ -x mm/bin/micromamba ] || { curl -sL https://conda.anaconda.org/conda-forge/linux-64/micromamba-2.3.2-0.tar.bz2 | tar -xj -C mm bin/micromamba; }
  mm/bin/micromamba create -y -q -p "$D/t" -c conda-forge --override-channels python=3.12 'pytorch=*=cpu_mkl*' numpy scipy pillow safetensors sentencepiece pip einops ftfy regex tqdm
  ./t/bin/python -m pip install -q diffusers==0.44.0 transformers==5.27.1 accelerate gguf opencv-python-headless imageio-ffmpeg
fi
ldconfig -p | grep -q libjemalloc.so.2 || echo "ATTENZIONE: manca libjemalloc2 (apt install libjemalloc2): senza, ogni passo dura molto di piu'"

# 2) libreria C: lettura dei pesi Q8_0 e passaggi fusi
CC="gcc -O3 -march=native -ffast-math -fopenmp -fPIC"; $CC -c "$QUI/c/q8.c" -o q8.o; $CC -c "$QUI/c/op.c" -o op.o
gcc -shared -o libq8.so q8.o op.o -Lt/lib -liomp5 -Wl,-rpath,"$D/t/lib" -lm; rm -f q8.o op.o

# 3) pesi: il modello (22,8 GB), chi trasforma in immagini (1,45 GB), chi raddoppia (1 GB). Il lettore del testo (26 GB) si legge dalla rete e non occupa disco
R=https://huggingface.co/unsloth/LTX-2.5-GGUF/resolve/main; export MUOVI="$D"; P="./t/bin/python -I $QUI/scarica.py"
[ -f pesi/ltx25-dist-q8.gguf.ok ] || { $P $R/distilled/ltx-2.5-22b-distilled-Q8_0.gguf pesi/ltx25-dist-q8.gguf; touch pesi/ltx25-dist-q8.gguf.ok; }
[ -f pesi/vae.safetensors.ok ] || { $P $R/vae/ltx-2.5-video-vae-conv-bf16.safetensors pesi/vae.safetensors; touch pesi/vae.safetensors.ok; }
[ -f pesi/ups.safetensors.ok ] || { $P $R/latent_upscale_models/ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors pesi/ups.safetensors; touch pesi/ups.safetensors.ok; }

# 4) due reti piccole per controllare che il viso resti lo stesso (OpenCV: YuNet MIT, SFace Apache 2.0)
for f in face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx face_recognition_sface/resolve/main/face_recognition_sface_2021dec.onnx; do
  [ -s "volti/$(basename $f)" ] || curl -sL -o "volti/$(basename $f)" "https://huggingface.co/opencv/$f"; done
echo "Pronto in $D"
