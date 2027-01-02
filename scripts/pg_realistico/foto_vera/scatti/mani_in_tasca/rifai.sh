#!/bin/bash
# rifai.sh [CARTELLA] : rifa' dall'inizio la foto «mani in tasca» (3072x4608) in CARTELLA. Prima serve ../../prepara.sh. Circa tre ore su 4 processori; se si ferma, riparte da dov'era.
# I semi sono fissi: sulla stessa macchina viene la stessa foto. Su un processore diverso puo' cambiare di poco, e allora i ritocchi a mano (coordinate fisse) vanno ricontrollati.
set -e
QUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; A="$QUI/../.."; export FOTO_VERA="${FOTO_VERA:-$HOME/foto_vera}"; py(){ "$FOTO_VERA/v/bin/python" -I "$@"; }
D="${1:-$FOTO_VERA/mani_in_tasca}"; mkdir -p "$D"; cd "$D"
fa(){ [ -f "$1" ] || { echo "== $1"; shift; "$@"; }; }
fa scatto.png  py "$A/zimage.py" "$QUI/1_scatto.json"          # prova piccola 512x768: qui si sceglie posa, luce, inquadratura
fa base.png    py "$A/zimage.py" "$QUI/2_base.json"            # stesso scatto a 1024x1536
fa base1.png   py "$QUI/ritocca_1.py" base.png base1.png
fa corpo.png   py "$A/rifinisci.py" "$QUI/3_corpo.json"        # grano, sentiero, maglia, jeans, poi frangia, mani, stivali
ln -sfn corpo_pezzi grande_pezzi
fa grande.png  py "$A/rifinisci.py" "$QUI/4_corpo_grande.json" # gli stessi pezzi montati a 3072x4608 (non ridisegna niente)
fa grande1.png py "$QUI/ritocca_2.py" grande.png grande1.png
fa testa.png   py "$A/rifinisci.py" "$QUI/5_testa.json"        # cima dei capelli, testa e spalle, volto
fa testa1.png  py "$QUI/ritocca_3.py" testa.png testa1.png
fa occhi.png   py "$A/rifinisci.py" "$QUI/6_occhi.json"        # frangia di nuovo, occhi
fa occhi1.png  py "$QUI/ritocca_4.py" occhi.png occhi1.png
fa occhi2.png  py "$QUI/ritocca_5.py" occhi1.png occhi2.png
fa ciocche.png py "$QUI/ciocche.py" occhi2.png ciocche.png viso_masc.png punte_masc.png   # disegno guida dei capelli e maschere (viso protetto)
fa capelli.png py "$A/rifinisci.py" "$QUI/7_capelli.json"      # cima, lati del viso, punte: capelli veri sopra il disegno guida
fa capelli1.png py "$QUI/ritocca_6.py" capelli.png capelli1.png viso_masc.png fine_masc.png
fa punte.png   py "$A/rifinisci.py" "$QUI/8_punte.json"        # fine delle punte a sinistra, bordo contro il cielo a destra
fa punte1.png  py "$QUI/ritocca_7.py" punte.png punte1.png
fa pettine.png py "$QUI/pettine.py" punte1.png pettine.png destra_masc.png   # via l'effetto parrucca: cima, frangia, bordo destro, riflesso caldo (traccia)
fa parrucca.png py "$A/rifinisci.py" "$QUI/9_parrucca.json"    # cima e ciocca destra
fa lana.png    py "$QUI/lana.py" parrucca.png lana.png interno_masc.png        # maglia di una tinta sola, dettagli piccoli, traccia del bordo interno a sinistra
fa interno.png py "$A/rifinisci.py" "$QUI/10_interno.json"
fa interno1.png py "$QUI/ritocca_8.py" interno.png interno1.png
fa luce.png    py "$QUI/luce.py" interno1.png luce.png         # sole basso sulla ciocca sinistra, contorni puliti, spalla, punte, jeans
fa cima.png    py "$QUI/cima.py" luce.png cima.png             # traccia della parte alta: forma vera della testa, capelli che arrivano da dietro
fa chioma.png  py "$A/rifinisci.py" "$QUI/11_chioma.json"      # cima e i due lati diventano capelli veri
fa chioma1.png py "$QUI/toni_cima.py" chioma.png chioma1.png viso_masc.png
fa intreccio.png py "$QUI/intreccio.py" chioma1.png interno1.png viso_masc.png intreccio.png frangia_masc.png   # cima a ventaglio della versione di prima + contorno nitido di quella nuova, frangia, guance, punte (traccia)
fa ultimo0.png py "$A/rifinisci.py" "$QUI/12_ultimo.json"      # cima, guance e punte diventano capelli veri
ln -sfn ultimo0_pezzi ultimo_pezzi
fa guance_masc.png py "$QUI/maschere_ciocche.py" intreccio.png ultimo0_pezzi punte_ultime_masc.png guance_masc.png
fa ultimo.png  py "$A/rifinisci.py" "$QUI/13_ultimo_montaggio.json"   # gli stessi pezzi, incollati solo dove ci sono capelli (non ridisegna niente)
fa ultimo1.png py "$QUI/toni_cima.py" ultimo.png ultimo1.png viso_masc.png fine   # puntini, sole sul bordo sinistro, via il verdino
fa ultimo2.png py "$QUI/rifiniture.py" ultimo1.png ultimo2.png
# --- da qui la testa definitiva: capelli naturali dello scatto piccolo al posto di quelli pettinati dal codice (vedi «Capelli» nel LEGGIMI)
fa capelli_veri.png py "$A/zimage.py" "$QUI/14_capelli_veri.json"    # lo scatto di partenza a 832x1248: da qui il disegno dei capelli
fa nat0.png    py "$QUI/testa_base.py" ultimo2.png capelli_veri.png nat0.png nat0_masc.png
fa nat_prove.png py "$A/rifinisci.py" "$QUI/15_testa_naturale.json"  # due passate sulla testa intera: b per i capelli, a per il viso
fa nat_unita.png py "$QUI/unisci_viso.py" nat_prove_pezzi/testa_b_f0.56_s202.png nat_prove_pezzi/testa_a_f0.46_s201.png nat_unita.png
fa nat1.png    py "$QUI/monta_testa.py" ultimo2.png nat_unita.png nat1.png
fa nat2.png    py "$QUI/testa_guida.py" nat1.png nat2.png
fa nat3.png    py "$QUI/testa_guida2.py" nat2.png nat3.png
fa nat4.png    py "$QUI/castano.py" nat3.png nat4.png                # il sole sui capelli neri: castano, non arancio
fa nat_cima_masc.png py "$QUI/testa_maschere.py" nat4.png nat_capelli_masc.png nat_cima_masc.png
fa nat5.png    py "$QUI/testa_contrasto.py" nat4.png nat5.png nat_capelli_masc.png
fa nat6.png    py "$A/rifinisci.py" "$QUI/16_testa_dettaglio.json"   # cima e le due ciocche lunghe
fa nat7.png    py "$QUI/luccichii.py" nat6.png nat7.png
fa nat8.png    py "$QUI/viso_dolce.py" nat7.png ultimo2.png nat8.png .7
fa nat9.png    py "$QUI/capelli_tinta.py" nat8.png nat9.png nat_capelli_masc.png .006 .10
fa nat10.png   py "$A/rifinisci.py" "$QUI/17_viso_e_punte.json"
ln -sfn nat10_pezzi nat11_pezzi
fa nat_punte_masc.png py "$QUI/maschere_punte.py" "$QUI/17_viso_e_punte.json" nat_punte_masc.png
fa nat11.png   py "$A/rifinisci.py" "$QUI/18_viso_e_punte_montaggio.json"   # gli stessi pezzi, le punte incollate solo dove ci sono capelli
fa nat12.png   py "$A/rifinisci.py" "$QUI/19_collo.json"
ln -sfn nat12_pezzi nat13_pezzi
fa nat13.png   py "$A/rifinisci.py" "$QUI/20_collo_montaggio.json"
fa nat14.png   py "$QUI/luccichii.py" nat13.png nat14.png
fa nat15.png   py "$QUI/rifiniture_testa.py" nat14.png nat15.png nat_capelli_masc.png
fa nat16.png   py "$QUI/castano.py" nat15.png nat16.png .55
fa nat17.png   py "$QUI/capelli_tinta.py" nat16.png nat17.png nat_capelli_masc.png .004 .10
fa nat18.png   py "$QUI/testa_guida3.py" nat17.png ultimo2.png nat18.png     # la ciocca al sole era venuta a paglia: traccia di fili continui; lana del petto, cima
fa nat19.png   py "$A/rifinisci.py" "$QUI/21_sole_e_cima.json"
ln -sfn nat19_pezzi nat20_pezzi
fa nat_sole_masc.png py "$QUI/maschera_ciocca.py" nat18.png nat19_pezzi/sin11_f0.42_s331.png 1112 672 1512 1399 nat_capelli_masc.png nat_sole_masc.png nat_cima_masc.png nat_rosa_masc.png
fa nat20.png   py "$A/rifinisci.py" "$QUI/22_sole_e_cima_montaggio.json"
fa nat21.png   py "$QUI/testa_guida4.py" nat20.png nat21.png                 # lo stesso sopra l'orecchio sinistro; bordo destro contro il cielo
fa nat22.png   py "$A/rifinisci.py" "$QUI/23_lati_del_viso.json"
ln -sfn nat22_pezzi nat23_pezzi
fa nat_tempia_masc.png py "$QUI/maschera_tempia.py" nat_capelli_masc.png nat_tempia_masc.png
fa nat23.png   py "$A/rifinisci.py" "$QUI/24_lati_del_viso_montaggio.json"
fa nat24.png   py "$QUI/luccichii.py" nat23.png nat24.png
fa nat25.png   py "$QUI/capelli_tinta.py" nat24.png nat25.png nat_capelli_masc.png .004 .10
fa nat26.png   py "$QUI/testa_fine.py" nat25.png nat26.png
fa nat27.png   py "$QUI/occhi_cielo.py" nat26.png nat27.png .7
fa nat28.png   py "$QUI/ritocchi_testa.py" nat27.png nat28.png nat_capelli_masc.png      # quello che hanno indicato i giudici
fa nat29.png   py "$QUI/cima_guida.py" nat28.png nat29.png                               # cima: capelli a raggiera dal contorno (traccia)
fa nat30.png   py "$A/rifinisci.py" "$QUI/25_cima.json"                                  # il modello ne fa una vertigine vera
ln -sfn nat30_pezzi nat31_pezzi
fa nat_alto_masc.png py "$QUI/maschera_alto.py" nat_cima_masc.png nat_alto_masc.png 400 452
fa nat31.png   py "$A/rifinisci.py" "$QUI/26_cima_montaggio.json"                        # incollata solo sopra la frangia
fa nat32.png   py "$QUI/luccichii.py" nat31.png nat32.png
fa nat33.png   py "$QUI/cima_chiudi.py" nat32.png nat33.png
fa nat34.png   py "$QUI/ultimi_ritocchi.py" nat33.png nat34.png nat_capelli_masc.png     # riga, occhi, jeans, lana, bocca, cielo
fa foto.png    py "$A/sviluppo.py" nat34.png foto.png grana=1.4 finezza=.7 nitidezza=.6
echo "fatta: $D/foto.png"
