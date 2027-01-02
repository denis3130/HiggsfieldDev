# Personaggio realistico (donna col mantello rosso), 31/12/2026
Base anatomica MakeHuman/MPFB2 (CC0), tutto il resto procedurale; render con Cycles sul processore, 0 crediti.
Da lanciare dentro questa cartella:
```
uv venv -p 3.13 v && uv pip install -p v/bin/python bpy numpy scipy pillow
pip download anny==0.6.2 --no-deps -d giu && unzip -q giu/anny-*.whl 'anny/data/mpfb2/*' -d anny_x
curl -o base.obj https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/3dobjs/base.obj
v/bin/python posa.py 50 330                                            # posa e stoffa -> stoffa.npz (circa 3 min)
v/bin/python intero.py 1600 32 $PWD/ritratto.png 4 24 .5 ritratto       # larghezza, campioni, file, suddivisione, angolo, esposizione, vista
v/bin/python intero.py 1400 32 $PWD/intera.png 3 14 .3 intera
```
Prove veloci: larghezza 640, 10 campioni, suddivisione 2 (30-40 s). Il ritaglio x0,x1,y0,y1 (0-1) come ultimo argomento controlla un dettaglio a grandezza piena.
- `forma.py`: lineamenti (RIC); RIC0 e' il volto di riferimento su cui sono disegnate le maschere (labbra, sopracciglia, capelli): non toccarlo.
- `pg.py`: pelle, occhi, ciglia, capelli. `posa.py`: braccia e simulazione. `intero.py`: tunica, cintura, fermagli, luci.
Da migliorare: chiazza rosa davanti all'orecchio, colletto rigido, mani coperte dal mantello, niente unghie ai piedi.

## Seconda versione: `capelli_lunghi/`
Stessa procedura, da lanciare dentro quella cartella (con `anny_x`, `base.obj` e `stoffa.npz` accanto): lineamenti nuovi, occhi castani, trucco, capelli lunghi a ciocche guida (`capelli.py`). Volto inventato. Ritratto: `intero.py 1600 36 $PWD/r.png 4 18 .6 ritratto` (circa 13 min). Prima bozza giudicata «non ci siamo bro» il 31/12.

## Terza versione: `come_in_foto/` (31/12/2026 – 1/1/2027)
Rifatta da capo dopo «non ci siamo bro» e «migliora in 3d», poi «falla come questa mia amica» con una foto: volto inventato, capelli neri con la frangia, trucco, luce e inquadratura presi dalla foto. Ritratto e figura intera nel campo di grano, maglione fatto di filo vero, jeans simulati, mani e stivaletti veri. 0 crediti. Comandi, lezioni e **autori da citare** in `come_in_foto/LEGGIMI.md`. La foto è privata: lì dentro non c'è, e non ci va.

## Quarta versione: `foto_vera/` (2/1/2027)
La figura intera in 3D è stata giudicata «sembra fake»: cambiato metodo. L'immagine la disegna un modello fotografico libero (Z-Image-Turbo, Apache 2.0) che gira in locale sul processore, 0 crediti, poi si rifà a zone fino a 3072×4608. Volto inventato, descritto solo a parole; la foto privata non si dà mai al modello. Ricetta completa e lezioni in `foto_vera/LEGGIMI.md`. Il 3D delle versioni prima resta la strada per un personaggio che si deve muovere nei video.
