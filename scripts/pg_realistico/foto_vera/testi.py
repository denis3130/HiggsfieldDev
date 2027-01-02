# testi.py : le descrizioni date al modello. testo(posa, luce, foto, lato) -> una descrizione in inglese, a frasi normali.
# Punto di partenza per foto nuove; i testi esatti della foto consegnata sono in scatti/mani_in_tasca/. Solo caratteristiche generali, mai nomi o foto di persone vere.
POSE={
'tasche':"is standing still for a second with her weight on one hip, both hands tucked in her front jeans pockets with the thumbs out, looking at the camera with a soft, warm, closed-mouth smile",
'passo':"is walking slowly along the path in the middle of a step, one hand trailing over the tops of the wheat beside her, the other arm hanging relaxed, smiling softly with her lips closed",
'vento':"has just stopped and turned towards the camera, her head tilted a little, one raised hand holding back a lock of her own hair because of the breeze, the other arm hanging relaxed, with a small, amused, closed-mouth smile",
'spiga':"is strolling along the path and glances at the camera while she twirls a single ear of wheat between the fingers of both hands in front of her waist, with a faint private smile"}
LUCE={
'dopo':"The sun is very low, just out of frame: it draws a thin warm edge on her hair, shoulders and sleeves and lights up the wheat, while her face stays in soft open shade with a warm bounce from the field. Pale peach evening sky.",
'oro':"Golden hour: the sun is very low on the left, just out of frame. Warm light touches the left side of her face, her hair, her sweater and the wheat, the other side falls into soft cool shade, and her lower legs are in the shade of the wheat. Pale evening sky.",
'velato':"A cloudy evening: plain, soft, even daylight from a big pale grey-blue sky, no direct sun, gentle shadows under the chin and under the boots."}
FOTO={
'film':"Shot on 35mm film, Kodak Portra 400, 50mm lens at f/2.8, from chest height about five metres away, slightly off-centre, soft natural contrast, fine visible grain. An honest, unposed, everyday snapshot by a friend.",
'telefono':"An ordinary iPhone photo taken by a friend from about four metres away: everything from the boots to the field is fairly sharp, natural unfiltered colours, a bit of sensor noise, the horizon is not perfectly level. An honest, unposed, casual snapshot."}
def testo(posa='tasche',luce='dopo',foto='film'):
    return ("A candid vertical full-length photograph. A beautiful 27-year-old woman "+POSE[posa]+", on a narrow dirt path between tall ripe wheat in late July, just before sunset. "
     "Wide full-length shot: she takes up about three quarters of the height of the picture, with plenty of sky above her head, and both boots are fully visible, standing on the path, with a stretch of empty dirt path below them.\n"
     "She has very long, straight, glossy jet-black hair falling over her chest, and a thick, full, straight-cut fringe that completely covers her forehead and just touches her eyebrows; a few loose strands move in the breeze. Delicate oval face, high cheekbones, full lips, large dark eyes with smudged black eyeliner and mascara. Clear natural skin with fine pores, a few very faint freckles and one tiny mole.\n"
     "She wears a thick oatmeal-beige wool turtleneck sweater with ribbed cuffs, creased at the elbows and slightly fuzzy, clean loose wide-leg mid-blue jeans with frayed hems and soft natural fading, and brown leather ankle boots with a little dust on the toes.\n"
     +LUCE[luce]+"\n"+FOTO[foto])
if __name__=='__main__': import sys; print(testo(*sys.argv[1:]))
