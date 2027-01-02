#!/bin/bash
# prepara.sh [CARTELLA] : mette tutto il necessario per disegnare le foto in CARTELLA (di serie ~/foto_vera). Serve una volta sola: circa 11 GB da scaricare da Hugging Face.
# Tutto gratis e libero (Apache 2.0). Gira sul processore: servono circa 16 GB di memoria e 4 processori con AVX-512 (meglio se con AMX).
set -e
D="${1:-$HOME/foto_vera}"; mkdir -p "$D/modelli"; cd "$D"
[ -x v/bin/python ] || python3 -m venv v
v/bin/pip -q install "openvino==2026.5.1" openvino-tokenizers huggingface_hub numpy scipy pillow
v/bin/opt_in_out --opt_out >/dev/null 2>&1 || true   # niente statistiche d'uso inviate a Intel
h(){ v/bin/hf download "$@" >/dev/null; }
# testo (Qwen3-4B) e, volendo, il modello piccolo che sa partire da un'immagine di riferimento
h OpenVINO/FLUX.2-klein-4B-int4-ov --local-dir modelli/klein4-int4
# il modello che disegna: versione int8 (piu' fedele) con codificatore e decodificatore delle immagini
h kascade/z-image-turbo-int8-ov transformer/openvino_model.xml transformer/openvino_model.bin transformer/config.json vae_encoder/openvino_model.xml vae_encoder/openvino_model.bin vae_decoder/openvino_model.xml vae_decoder/openvino_model.bin LICENSE README.md --local-dir modelli/zimage-int8
# versione int4: meta' disco, un po' piu' veloce, quasi uguale (serve per le prove piccole)
h kascade/z-image-turbo-int4-ov transformer/openvino_model.xml transformer/openvino_model.bin transformer/config.json LICENSE --local-dir modelli/zimage-int4
for p in vae_encoder vae_decoder; do [ -e modelli/zimage-int4/$p ] || ln -s ../zimage-int8/$p modelli/zimage-int4/$p; done
echo "pronto in $D"
