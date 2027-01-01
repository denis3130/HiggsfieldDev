# La frangia tracciata a mano sulla foto ingrandita 7 volte (px): dove finisce la parte piena, le ciocche appuntite una per una, i capelli lucidi in cima.
import tracce_locali as TL                                               # ricalchi della foto: solo sulla macchina, vedi LEGGIMI
import numpy as np
# bordo di sotto della parte piena ai due lati (x, y); in mezzo (558-690) la frangia e' rada e la densita' si legge dalla foto
ORLO=TL.frangia_mano__ORLO
# ciocche: punti, capelli, mezza larghezza (mm) dalla radice alla punta
PUNTE=TL.frangia_mano__PUNTE
# capelli che luccicano, letti a uno a uno sulla foto ingrandita
LUCIDI=TL.frangia_mano__LUCIDI
# ciocca sulla guancia (a sinistra nell'immagine): scende lungo il viso, attraversa la guancia e si sfila in capelli sottili sul mento
GUANCIA=TL.frangia_mano__GUANCIA
LUCIDI+=[[(459,626),(478,646),(500,671)],[(366,440),(372,480),(380,520),(392,565),(404,598)],[(378,500),(386,540),(398,585),(412,612)],[(720,776),(742,766),(764,757)],[(712,783),(720,762),(727,746)],[(742,748),(756,743),(770,738)],[(722,800),(740,786),(756,770)],[(690,828),(712,812),(734,796)],[(858,786),(857,800),(857,812)],[(904,796),(905,815),(906,832)],[(845,812),(846,820)],[(330,752),(346,764),(362,772),(374,780)]]

# riempimenti: dove la direzione letta dalla foto si divide (tra la frangia e la ciocca di lato) restavano fili di pelle in vista
PUNTE+=[([(452,140),(456,190),(459,240),(461,290),(463,336)],46,(2.4,2.3,2.1,1.8,1.)),([(464,140),(469,190),(473,240),(476,290),(478,336)],50,(2.6,2.5,2.3,1.9,1.)),([(476,140),(482,190),(487,240),(490,290),(491,340)],44,(2.4,2.3,2.1,1.8,1.)),([(440,150),(443,200),(446,250),(449,300),(450,345)],34,(2.2,2.1,1.9,1.6,.9))]
