"""Le musiche di Niumon Origini, scritte nota per nota. Un tema solo torna ovunque: nel titolo, di notte, nella lotta col Guardiano e nel finale.
   python musica.py uscita/ [nomi...]"""
import sys, os, json, subprocess, numpy as np, soundfile as sf
from banda import Brano, maestro, SR
BR = {}
def brano(f): BR[f.__name__] = f; return f

# il tema, in re maggiore
TEMA_A = "A4:1 D5 E5 F#5 | E5:1.5 D5:.5 A4:2 | B4:1 D5:1 G5:1.5 F#5:.5 | E5:3 A4:1 | D5:1 E5 F#5 A5 | G5:1.5 F#5:.5 E5:1 D5:1 | E5:1 G5 F#5 E5 | C#5:1 E5:1 D5:2"
TEMA_A2 = "A4:1 D5 E5 F#5 | E5:1.5 D5:.5 C#5:1 A4:1 | B4:1 D5 F#5 B5 | A5:3 F#5:1 | G5:1.5 F#5:.5 E5:1 D5:1 | F#5:1.5 E5:.5 D5:1 A4:1 | B4:1 E5:1 G5:.5 F#5:.5 E5:.5 C#5:.5 | D5:4"
TEMA_B = "D5:1 F5:1 Bb5:2 | A5:1 G5:1 E5:2 | F#5:3 A5:1 | D6:2 A5:1 F#5:1 | B5:1.5 A5:.5 G5:1 D5:1 | Bb5:1.5 A5:.5 G5:1 D5:1 | F#5:2 A5:1 D5:1 | E5:4"
AC_A, AC_A2, AC_B = "D A/C# G Asus4,A Bm7 G Em7 A7,D", "D A/C# Bm7 F#m7 G D/F# Em7,A7 D", "Bb C D D/F# G Gm D/A Asus4,A"

@brano
def titolo():
    B = Brano('titolo', 86, giro=96, lufs=-17)
    ar = B.parte('arpa', 46, -25, pan=-.25, rev=70, vel=78); ar.arpeggio(0, AC_A, 50, '0 1 2 3 4 3 2 1').arpeggio(32, AC_A2, 50, '0 2 1 3 2 4 3 5').arpeggio(64, AC_B, 50, '0 1 2 3 4 5 4 3')
    pf = B.parte('piano', 0, -26, pan=.15, rev=60, vel=70); pf.accordata(0, AC_A, 50, '2 2', 3).accordata(32, AC_A2, 50, '1.5 1.5 1', 4).accordata(64, AC_B, 50, '4', 4)
    fl = B.parte('flauto', 73, -19.5, pan=.05, rev=65, vel=88); fl.melodia(0, TEMA_A).melodia(64, TEMA_B, v=84)
    co = B.parte('corno', 60, -20.5, pan=-.15, rev=70, vel=92); co.melodia(32, TEMA_A2, ott=-1)
    vi = B.parte('violini', 48, -20.5, pan=.2, rev=65, vel=86); vi.melodia(32, TEMA_A2).melodia(64, "r:4 | r | A5:4 | r | D5:4 | D5 | A5:3 F#5:1 | C#5:4", v=70)
    ta = B.parte('archi', 49, -25.5, rev=70, vel=70); ta.tappeto(0, AC_A, 50, 3).tappeto(32, AC_A2, 48, 4, v=82).tappeto(64, AC_B, 50, 4, v=80)
    ba = B.parte('bassi', 43, -24, rev=40, vel=84); ba.basso(16, "Bm7 G Em7 A7,D", 36, '0:4').basso(32, AC_A2, 36, '0:3 0:1').basso(64, AC_B, 36, '0:4')
    gl = B.parte('campanelli', 9, -29, pan=.35, rev=75, vel=64); gl.melodia(28, "r:1 A5:.5 D6 E6 F#6 A6 r:.5").melodia(48, "r:4 | r | r:2 B5:.5 E6 G6 F#6 | D6:4").melodia(64, "r:4 | r:2 G6:.5 E6 C6 E6 | F#6:4 | r:1 A6:.5 F#6 D6:2 | r:4 | r:2 D6:.5 Bb5 G5 Bb5 | A5:4 | r:4")
    ti = B.parte('timpani', 47, -27, rev=60, vel=80); ti.melodia(30, "A2:.25 A2 A2 A2 A2 A2 A2 A2 | D3:1 r:1", batt=2).melodia(40, "D3:1 r:3 | A2:1 r:3 | r:4 | r:4 | r:2 A2:.5 A2 A2 A2 | D3:2 r:2").melodia(64, "Bb2:2 r:2 | C3:2 r:2 | D3:2 r:2 | r:4 | r | r | A2:2 r:2 | A2:.5 A2 A2 A2 r:2", v=70)
    pi = B.parte('piatti', 0, -33, batteria=True, kit=48, rev=70); pi.tamburi(32, 1, {49: 'x...............'}).tamburi(64, 1, {49: 'x...............'}).tamburi(80, 1, {51: 'o...............'})
    return B

@brano
def campo():
    B = Brano('campo', 98, giro=96, lufs=-19)
    A = "F Dm7 Gm7 C7 F Am7 Bb,C F"; Bb = "Bb C7 Am7 Dm7 Gm7 C7 F C7"
    m = "C5:1 F5:.5 G5:.5 A5:1 F5:1 | A5:.5 G5:.5 F5:1 D5:2 | Bb5:1 A5:.5 G5:.5 D5:1 F5:1 | E5:1.5 F5:.5 G5:2 | C5:1 F5:.5 G5:.5 A5:1 C6:1 | C6:1 A5:.5 G5:.5 E5:1 G5:1 | D5:.5 F5:.5 Bb5:1 G5:.5 A5:.5 G5:.5 E5:.5 | F5:3 r:1"
    b = "D6:1.5 C6:.5 Bb5:1 F5:1 | E5:1 G5 Bb5 C6 | A5:2 C6:1 A5:1 | F5:3 D5:1 | G5:1 Bb5:.5 A5:.5 G5:1 D5:1 | E5:1 F5:.5 G5:.5 Bb5:2 | A5:1 F5 C5 F5 | G5:2 E5:2"
    ch = B.parte('chitarra', 24, -23.5, pan=-.3, rev=45, vel=78)
    for t, a in ((0, A), (32, Bb), (64, A)): ch.arpeggio(t, a, 48, '0 2 3 2 1 3 2 3')
    oc = B.parte('ocarina', 79, -20.5, pan=.1, rev=55, vel=84); oc.melodia(0, m, ott=0).melodia(64, m)
    cl = B.parte('clarinetto', 71, -21, pan=.2, rev=55, vel=82); cl.melodia(32, b, ott=-1).melodia(64, "A4:2 C5:2 | F4:2 A4:2 | Bb4:2 G4:2 | G4:2 E4:2 | A4:2 C5:2 | E4:2 G4:2 | F4:1 D4:1 E4:2 | F4:3 r:1", v=62)
    ki = B.parte('kalimba', 108, -25.5, pan=.35, rev=55, vel=74); ki.arpeggio(32, Bb, 60, '. 2 . 3 . 1 . 2', .5).arpeggio(64, A, 60, '. 2 . 3 . 1 . 2', .5)
    ba = B.parte('basso', 32, -23, rev=25, vel=84)
    for t, a in ((0, A), (32, Bb), (64, A)): ba.basso(t, a, 33, '0:1.5 q:.5 0:1 q:1')
    dr = B.parte('spazzole', 0, -28, batteria=True, kit=40, rev=40); dr.tamburi(0, 24, {36: 'x.......o.x.....', 38: '....o.......o..-', 42: 'o.-.o.-.o.-.o.-.', 70: '-.o.-.o.-.o.-.o.'})
    ta = B.parte('archi', 49, -28, rev=60, vel=62); ta.tappeto(32, Bb, 53, 3).tappeto(64, A, 53, 3)
    return B

@brano
def prato():
    B = Brano('prato', 112, giro=128, lufs=-18.5)
    A, A2, Bb, C = "G D/F# Em7 Cmaj7 G/B C Am7 D7sus4,D7", "G D/F# Em7 Cmaj7 G/B C D7 G", "Em Bm C G Am7 Bm7 C D", "G D/F# Em7 Cmaj7 G/B C Am7,D7 Dsus4,D"
    m1 = "D5:.5 G5:1 A5:.5 B5:1 A5:.5 G5:.5 | A5:1.5 F#5:.5 D5:2 | E5:.5 G5:1 F#5:.5 G5:1 B5:1 | B5:1.5 A5:.5 G5:1 E5:1 | D5:.5 G5:1 A5:.5 B5:1 D6:1 | C6:1 B5:.5 A5:.5 G5:1 E5:1 |"
    a = m1 + " A5:1 C6:.5 B5:.5 A5:1 G5:.5 E5:.5 | F#5:1 E5:.5 F#5:.5 A5:2"; a2 = m1 + " A5:.5 B5:.5 C6:.5 A5:.5 F#5:1 D5:1 | G5:3 r:1"; c = m1 + " A5:.5 G5:.5 E5:1 F#5:.5 A5:.5 C6:1 | A5:2 F#5:2"
    b = "G5:2 F#5:1 E5:1 | F#5:1.5 D5:.5 B4:2 | E5:2 G5:1 C6:1 | B5:3 G5:1 | C6:1.5 B5:.5 A5:1 E5:1 | D6:1.5 B5:.5 F#5:2 | E5:1 G5 C6 E6 | D6:3 r:1"
    fl = B.parte('flauto', 73, -20, pan=.05, rev=50, vel=86); fl.melodia(0, a).melodia(32, a2).melodia(96, c)
    vi = B.parte('violino', 48, -21, pan=.2, rev=55, vel=84); vi.melodia(64, b).melodia(96, "B4:4 | A4 | G4 | E5 | D5 | E5 | C5:2 A4:2 | D5:4", v=62)
    gl = B.parte('campanelli', 9, -27.5, pan=.4, rev=55, vel=70); gl.melodia(32, a2, ott=0).melodia(92, "r:.5 D6 E6 F#6 A6 F#6 E6 D6").melodia(96, c)
    ch = B.parte('chitarra', 25, -24, pan=-.35, rev=35, vel=76)
    for t, x in ((0, A), (32, A2), (64, Bb), (96, C)): ch.accordata(t, x, 52, '1 .5 .5 -.5 .5 .5 .5', 4, strappo=.018)
    pz = B.parte('pizzicato', 45, -25.5, pan=-.15, rev=45, vel=78); pz.arpeggio(32, A2, 55, '0 . 2 . 1 . 3 .', .5, .3).arpeggio(64, Bb, 55, '0 1 2 1 3 2 1 2', .5, .3).arpeggio(96, C, 55, '0 . 2 1 3 . 2 1', .5, .3)
    ba = B.parte('basso', 33, -22.5, rev=20, vel=88)
    for t, x in ((0, A), (32, A2), (64, Bb), (96, C)): ba.basso(t, x, 31, '0:1 .:.5 0:.5 q:1 12:.5 q:.5')
    ta = B.parte('archi', 49, -28, rev=60, vel=60); ta.tappeto(0, A, 55, 3).tappeto(32, A2, 55, 3).tappeto(64, Bb, 55, 3)
    dr = B.parte('batteria', 0, -25.5, batteria=True, rev=30)
    dr.tamburi(0, 8, {70: 'o-x-o-x-o-x-o-x-', 36: 'x.......x.o.....'}).tamburi(32, 23, {36: 'x.....o.x.o.....', 37: '....x.......x..o', 42: 'o.x.o.x.o.x.o.x.', 70: '-o-o-o-o-o-o-o-o'}).tamburi(124, 1, {36: 'x.....x.x.......', 38: '....x...o.x.xxxx', 42: 'x.x.x.x.x.......'}).tamburi(64, 1, {49: 'o...............'}).tamburi(96, 1, {49: 'o...............'})
    return B

@brano
def bosco():
    B = Brano('bosco', 90, giro=96, lufs=-19.5)
    A, Bb, C = "Em9 Em9 Cmaj7#11 Cmaj7 Am9 Am9 B7sus4 B7", "Am7 D9 Gmaj7 Cmaj7 F#m7b5 B7 Em Em", "Em9 Em9 Cmaj7#11 Cmaj7 Am9 F#m7b5 B7sus4 B7"
    a = "r:1 B4 E5 F#5 | G5:2 F#5:.5 E5:.5 B4:1 | r:1 E5 F#5 G5 | B5:2.5 A5:.5 G5:1 | A5:2 G5:.5 E5:.5 C5:1 | B4:1 C5:1 E5:2 | F#5:2 E5:1 B4:1 | D#5:3 r:1"
    b = "C5:1 E5:1 G5:1.5 E5:.5 | F#5:2 A5:1 E5:1 | D5:1 F#5:1 B5:1.5 A5:.5 | G5:3 E5:1 | A5:1.5 G5:.5 E5:1 C5:1 | D#5:1 F#5 A5 B5 | G5:2 F#5:1 E5:1 | E5:4"
    ma = B.parte('marimba', 12, -23, pan=-.25, rev=55, vel=72)
    for t, x in ((0, A), (32, Bb), (64, C)): ma.arpeggio(t, x, 52, '0 2 3 1 4 2 3 1', .5, .4)
    cl = B.parte('clarinetto', 71, -20.5, pan=.1, rev=65, vel=82); cl.melodia(0, a, ott=-1).melodia(64, a, ott=-1, v=74)
    ob = B.parte('oboe', 68, -21, pan=.2, rev=65, vel=80); ob.melodia(32, b)
    ce = B.parte('celesta', 8, -26, pan=.4, rev=75, vel=66); ce.melodia(12, "r:1 F#6:.5 E6 B5 r:1.5").melodia(24, "r:2 E6:.5 D6 B5 A5").melodia(32, "r:4 | r:2 A6:.5 F#6 E6 C6 | r:4 | r:1 E6:.5 G6 B6:2 | r:4 | r:4 | r:1 B5:.5 E6 F#6 G6 B6 r:.5 | r:4").melodia(64, a, v=52)
    vo = B.parte('voci', 53, -28, rev=80, vel=62); vo.tappeto(0, A, 55, 3).tappeto(32, Bb, 55, 3).tappeto(64, C, 55, 4)
    ba = B.parte('basso', 45, -23.5, rev=45, vel=86)
    for t, x in ((0, A), (32, Bb), (64, C)): ba.basso(t, x, 28, '0:1.5 0:.5 q:1 .:1')
    ar = B.parte('archi', 44, -31, pan=-.1, rev=75, vel=56); ar.tappeto(32, Bb, 64, 2).tappeto(88, "B7sus4 B7", 64, 3)
    pe = B.parte('legnetti', 0, -30, batteria=True, rev=70); pe.tamburi(0, 24, {76: 'x.......o.......', 77: '......o.......x.', 70: '..-...-...-...-.', 41: 'o...............'})
    return B

@brano
def lago():
    B = Brano('lago', 98, batt=3, giro=96, lufs=-19.5)
    A, A2, Bb = "Amaj7 F#m7 Dmaj7 E C#m7 F#m7 Bm7 E7", "Amaj7 F#m7 Dmaj7 Dm6 A/E F#m7 Bm7 A", "F#m C#m D A F#m C#m Dmaj7 E7sus4"
    a = "E5:2 C#5:1 | A4:1 B4 C#5 | F#5:2 E5:1 | E5:1.5 D5:.5 B4:1 | E5:1 G#5 B5 | A5:2 F#5:1 | D5:1 F#5:1 E5:.5 D5:.5 | B4:3"
    a2 = "E5:2 C#5:1 | A4:1 C#5 E5 | A5:2 F#5:1 | F5:1 A5 B5 | C#6:2 B5:1 | A5:1 G#5 F#5 | E5:1 D5 B4 | A4:3"
    b = "F#5:1 G#5 A5 | G#5:2 E5:1 | F#5:1 E5 D5 | C#5:3 | A5:1 B5 C#6 | B5:2 G#5:1 | A5:1 F#5 D5 | E5:3"
    ar = B.parte('arpa', 46, -22.5, pan=-.25, rev=70, vel=74)
    for t, x in ((0, A), (24, A2), (48, Bb), (72, A2)): ar.arpeggio(t, x, 45, '0 1 2 3 2 1')
    ob = B.parte('oboe', 68, -20.5, pan=.1, rev=70, vel=80); ob.melodia(0, a).melodia(24, a2)
    vi = B.parte('violini', 49, -21, pan=.2, rev=70, vel=80); vi.melodia(48, b).melodia(72, a2, ott=-1, v=66)
    fl = B.parte('flauto', 73, -21.5, pan=.15, rev=75, vel=78); fl.melodia(72, a2)
    ce = B.parte('celesta', 8, -26, pan=.4, rev=80, vel=66); ce.melodia(24, a2, ott=1, v=54).melodia(48, "r:3 | r:1 B5:.5 E6 G#6 E6 | r:3 | r:1 A5:.5 C#6 E6 A6 | r:3 | r:1 G#6:.5 E6 B5 G#5 | r:3 | r:1.5 B5:.5 D6 E6").arpeggio(72, A2, 69, '. 2 . 3 . 1')
    ta = B.parte('archi', 49, -27.5, rev=75, vel=62)
    for t, x in ((0, A), (24, A2), (48, Bb), (72, A2)): ta.tappeto(t, x, 54, 4 if t else 3)
    ba = B.parte('basso', 43, -24.5, rev=45, vel=78)
    for t, x in ((0, A), (24, A2), (48, Bb), (72, A2)): ba.basso(t, x, 33, '0:2 q:1')
    tr = B.parte('triangolo', 0, -35, batteria=True, rev=70); tr.tamburi(24, 24, {81: 'o...........', 70: '....-...-...'}, 12)
    return B

@brano
def balze():
    B = Brano('balze', 104, giro=96, lufs=-18.5)
    A, Bb = "Am Am F G Am Am Dm E", "F G Em Am F G C E"
    a = "A4:.5 C5:.5 E5:1 D5:.5 C5 B4 G4 | A4:2 r:1 E4:1 | F4:.5 A4:.5 C5:1 B4:.5 A4 G4 F4 | G4:2 B4:1 D5:1 | E5:.5 D5:.5 C5:1 B4:.5 C5 D5 E5 | A5:1.5 G5:.5 E5:2 | F5:.5 E5:.5 D5:1 A4:.5 D5 F5 A5 | G#5:2 E5:2"
    b = "A4:1.5 C5:.5 F5:2 | G5:1.5 F5:.5 D5:2 | E5:1.5 D5:.5 B4:2 | C5:1 B4:1 A4:2 | A4:1.5 C5:.5 F5:1 A5:1 | B5:1.5 A5:.5 G5:2 | C6:1 G5:1 E5:2 | E5:1 G#5:1 B5:2"
    ko = B.parte('koto', 107, -20.5, pan=.1, rev=45, vel=90); ko.melodia(0, a).melodia(64, a)
    fa = B.parte('fagotto', 70, -24, pan=-.2, rev=45, vel=80); fa.melodia(64, a, ott=-1, v=76)
    co = B.parte('corno', 60, -20.5, pan=-.1, rev=60, vel=92); co.melodia(32, b, ott=-1)
    tr = B.parte('tromba', 59, -24.5, pan=.25, rev=55, vel=84); tr.melodia(48, "A4:1.5 C5:.5 F5:1 A5:1 | B5:1.5 A5:.5 G5:2 | C6:1 G5:1 E5:2 | E5:1 G#5:1 B5:2").melodia(64, "r:2 E5:.5 E5 r:1 | r:4 | r:2 F5:.5 F5 r:1 | r:4 | r:2 E5:.5 E5 r:1 | r:4 | r:2 D5:.5 F5 r:1 | E5:1 r:1 G#5:1 r:1", v=76, corto=.6)
    ch = B.parte('chitarra', 24, -24, pan=-.35, rev=35, vel=84)
    for t, x in ((0, A), (32, Bb), (64, A)): ch.accordata(t, x, 52, '.75 .75 .5 .5 .5 1', 4, strappo=.012, corto=.6)
    vc = B.parte('violoncelli', 42, -24, pan=.15, rev=40, vel=88)
    for t, x in ((0, A), (32, Bb), (64, A)): vc.basso(t, x, 45, '0:.5 0:.25 0:.25 q:.5 0:.5 12:.5 q:.5 0:.5 Q:.5')
    ba = B.parte('basso', 32, -23, rev=25, vel=92)
    for t, x in ((0, A), (32, Bb), (64, A)): ba.basso(t, x, 28, '0:1.5 0:.5 q:1 0:1')
    ta = B.parte('tamburi', 0, -22.5, batteria=True, kit=0, rev=45)
    ta.tamburi(0, 24, {41: 'X..x..x.x..x..o.', 45: '......o.....o.xo', 70: 'o-x-o-x-o-x-o-x-', 39: '....o.......o...'}).tamburi(28, 1, {45: '........xxx.....', 43: '...........xxx..', 41: '..............xx'}).tamburi(32, 1, {49: 'o...............'}).tamburi(64, 1, {49: 'o...............'})
    return B

@brano
def altopiano():
    B = Brano('altopiano', 156, batt=3, giro=144, lufs=-18)
    A, Bb, C = "D C G D G D C D", "Bm A G D Em G A A", "D C Bb C G D Em A"
    a = "D5:.5 E5 F#5 A5:1 F#5:.5 | G5:.5 F#5 E5 C5:1 E5:.5 | D5:.5 E5 F#5 G5 A5 B5 | A5:1.5 F#5:1 D5:.5 | B5:1 A5:.5 G5:1 F#5:.5 | A5:1 F#5:.5 D5:1 F#5:.5 | E5:.5 F#5 G5 E5 C5 E5 | D5:3"
    b = "F#5:1 B5:.5 D6:1 B5:.5 | C#6:1 A5:.5 E5:1.5 | D6:1 B5:.5 G5:1 B5:.5 | A5:3 | G5:1 F#5:.5 E5:1 B5:.5 | D6:1 B5:.5 G5:1 B5:.5 | A5:1 B5:.5 C#6:1 D6:.5 | E6:3"
    c = "D5:1 E5:.5 F#5:1 A5:.5 | G5:1.5 E5:1.5 | F5:1 G5:.5 A5:1 D6:.5 | C6:1.5 G5:1.5 | D6:1 C6:.5 B5:1 A5:.5 | F#5:1.5 A5:1.5 | E5:1 F#5:.5 G5:1 A5:.5 | A5:3"
    S = [(0, A), (24, A), (48, Bb), (72, A), (96, C), (120, A)]
    vi = B.parte('violino', 110, -20, pan=.1, rev=50, vel=90); vi.melodia(24, a).melodia(72, a).melodia(120, a)
    fi = B.parte('fischietto', 75, -20.5, pan=-.05, rev=60, vel=88); fi.melodia(0, a).melodia(48, b).melodia(120, a, v=74)
    co = B.parte('corno', 60, -21, pan=-.2, rev=65, vel=92); co.melodia(96, c, ott=-1)
    ar = B.parte('archi', 48, -23.5, pan=.2, rev=60, vel=78); ar.melodia(96, c, v=84); [ar.tappeto(t, x, 55, 3, v=66) for t, x in S if t in (48, 72, 120)]
    ch = B.parte('chitarra', 25, -23.5, pan=-.35, rev=35, vel=80); [ch.accordata(t, x, 50, '1 .5 1 .5', 4, strappo=.015) for t, x in S]
    ap = B.parte('arpa', 46, -26, pan=.35, rev=60, vel=70); [ap.arpeggio(t, x, 57, '0 1 2 3 2 1') for t, x in S if t >= 48]
    ba = B.parte('basso', 32, -23, rev=25, vel=88); [ba.basso(t, x, 31, '0:1.5 q:1 0:.5') for t, x in S]
    dr = B.parte('tamburo', 0, -23.5, batteria=True, kit=0, rev=45); dr.tamburi(0, 48, {41: 'X.....x...o.', 45: '....o.....x.', 54: '..o...o...o.', 70: 'o.-.o.o.-.o.'}, 12).tamburi(93, 1, {41: '......x.x.x.', 45: 'x.x.x.......', 38: 'o.o.x.x.x.x.'}, 12).tamburi(96, 1, {49: 'x...........'}, 12).tamburi(120, 1, {49: 'o...........'}, 12)
    return B

@brano
def notte():
    B = Brano('notte', 66, giro=64, lufs=-20.5)
    A, Bb = "Cmaj9 G/B Fmaj9 Gsus4 Am9 Fmaj7 Dm9 Gsus4", "Ab,Bb C Cmaj9 C/E Fmaj7 Fm6 C/G Gsus4"
    A = "Cmaj9 G/B Fmaj9 Gsus4 Am9 Fmaj7 Dm9 Gsus4,G"; Bb = "Ab Bb Cmaj9 C/E Fmaj7 Fm6 C/G Gsus4"
    a = "G4:1 C5 D5 E5 | D5:1.5 C5:.5 G4:2 | A4:1 C5:1 F5:1.5 E5:.5 | D5:3 G4:1 | C5:1 D5 E5 G5 | F5:1.5 E5:.5 D5:1 C5:1 | D5:1 F5 E5 D5 | D5:4"
    b = "C5:1 Eb5:1 Ab5:2 | G5:1 F5:1 D5:2 | E5:3 G5:1 | C6:2 G5:1 E5:1 | A5:1.5 G5:.5 F5:1 C5:1 | Ab5:1.5 G5:.5 F5:1 C5:1 | E5:2 G5:1 C5:1 | D5:4"
    cr = B.parte('carillon', 10, -21, pan=.15, rev=75, vel=76); cr.melodia(0, a, ott=1)
    fl = B.parte('flauto', 73, -21.5, pan=.05, rev=80, vel=70); fl.melodia(32, b)
    pe = B.parte('piano elettrico', 4, -22.5, pan=-.15, rev=60, cho=40, vel=64); pe.accordata(0, A, 52, '2.5 1.5', 4, strappo=.03).accordata(32, Bb, 52, '2.5 1.5', 4, strappo=.03)
    ta = B.parte('nuvola', 89, -27, rev=80, vel=60); ta.tappeto(0, A, 52, 3).tappeto(32, Bb, 52, 3)
    ba = B.parte('basso', 32, -25, rev=40, vel=72); ba.basso(0, A, 31, '0:3 q:1').basso(32, Bb, 31, '0:3 q:1')
    ce = B.parte('celesta', 8, -28, pan=.4, rev=85, vel=54); ce.melodia(12, "r:2 D6:.5 G6 A6 D7").melodia(28, "r:2 G6:.5 D6 C6 G5").melodia(32, "r:2 C6:.5 Eb6 Ab6 C7 | r:4 | r:2 E6:.5 G6 B6 D7 | r:4 | r:2 A6:.5 E6 C6 A5 | r:4 | r:2 G5:.5 C6 E6 G6 | r:4")
    return B

@brano
def lotta():
    B = Brano('lotta', 172, intro=16, giro=128, lufs=-16.5); I = 16
    A, Bv, C, D = "Em Em C D Em Em Am B7", "G D Am Em C G/B A B", "Em F Em F Em G F#dim B7", "Em Em C D Em Em Am B7"
    a = "E5:.5 r E5 G5 F#5 E5 D5 E5 | B4:1.5 D5:.5 E5:2 | E5:.5 r E5 G5 A5 G5 F#5 E5 | F#5:1.5 A5:.5 D5:2 | E5:.5 r E5 G5 B5 A5 G5 F#5 | G5:1.5 F#5:.5 E5:1 B5:1 | C6:1 B5:.5 A5:.5 G5:1 E5:1 | D#5:1 F#5 B5 A5"
    b = "B5:3 D6:1 | A5:3 F#5:1 | C6:2 B5:1 A5:1 | G5:2 F#5:1 E5:1 | E5:1 G5 C6 E6 | D6:2 B5:1 G5:1 | C#6:2 E6:1 A5:1 | B5:4"
    c = "E4:.75 E4:.75 G4:.5 F4:1 E4:1 | r:.5 F4:.5 A4:.5 F4:.5 C5:1 A4:1 | E4:.75 E4:.75 G4:.5 F4:1 E4:1 | r:.5 C5:.5 A4:.5 F4:.5 A4:2 | E4:.75 G4:.75 B4:.5 E5:1 B4:1 | D5:.75 B4:.75 G4:.5 D5:2 | C5:.5 A4 F#4 A4 C5 E5 F#5 A5 | B5:1 A5 F#5 D#5"
    ld = B.parte('tromba', 56, -20.5, pan=.05, rev=40, vel=96); ld.melodia(I, a, corto=.8).melodia(I + 96, a, corto=.8)
    sq = B.parte('onda quadra', 80, -24.5, pan=.2, rev=30, vel=84); sq.melodia(I, a, corto=.7).melodia(I + 64, c, ott=1, corto=.7).melodia(I + 96, a, corto=.7)
    vi = B.parte('violini', 48, -20.5, pan=.2, rev=50, vel=92)
    vi.melodia(0, "E5:.25 F5 E5 D#5 E5 F5 E5 D#5 G5 G#5 G5 F#5 G5 G#5 G5 F#5 | Bb5:.25 B5 Bb5 A5 Bb5 B5 Bb5 A5 C#6 D6 C#6 C6 C#6 D6 E6 F6 | E6:.5 r:1.5 r:2 | r:2 B5:.25 A5 G5 F#5 E5 D5 C5 B4", corto=.9)
    vi.melodia(I + 32, b).melodia(I + 64, "B5:4 | C6:4 | B5:4 | C6:2 A5:2 | B5:4 | D6:4 | C6:4 | B5:2 A5:2", v=74).melodia(I + 96, "G5:4 | E5 | G5 | A5 | B5 | G5 | E5:2 C6:2 | B5:4", ott=0, v=76)
    co = B.parte('corno', 60, -22, pan=-.15, rev=50, vel=94); co.melodia(I + 32, b, ott=-1)
    ot = B.parte('ottoni', 61, -22.5, pan=-.1, rev=40, vel=98); ot.melodia(8, "E4+G4+B4:.5 r:1 E4+G4+B4:.5 r:1 F4+A4+C5:1 | D#4+F#4+B4:.5 r D#4+F#4+B4 r r:2", corto=.7).melodia(I + 64, c, corto=.75)
    for t, x in ((I, A), (I + 96, D)): ot.accordata(t, x, 52, '-1.5 .5 -1 .5 -.5', 3, corto=.5, v=86)
    ar = B.parte('archi stretti', 48, -24.5, pan=-.25, rev=35, vel=84); [ar.arpeggio(t, x, 52, d, .5, .32) for t, x, d in ((I, A, '0 2 1 2 0 2 1 2'), (I + 32, Bv, '0 1 2 1 3 2 1 2'), (I + 96, D, '0 2 1 2 3 2 1 2'))]
    ba = B.parte('basso', 34, -20.5, rev=12, vel=100); ba.melodia(0, "E2:.5 E2 E2 E2 E2 E2 E2 E2 | G2:.5 G2 G2 G2 Bb2 Bb2 Bb2 Bb2 | E2:.5 r:1 E2:.5 r:1 F2:1 | B1:.5 r B1 r B1 C2 C#2 D#2")
    for t, x in ((I, A), (I + 32, Bv), (I + 64, C), (I + 96, D)): ba.basso(t, x, 28, '0:.5 0:.5 12:.5 0:.5 q:.5 0:.5 12:.5 q:.5')
    ti = B.parte('timpani', 47, -25, rev=40, vel=96); ti.melodia(12, "B2:.5 r B2 r B2:.25 B2 B2 B2 B2 B2 B2 B2").melodia(I + 64, "E2:1.5 E2:.5 F2:1 E2:1 | F2:2 F2:2 | E2:1.5 E2:.5 F2:1 E2:1 | F2:2 F2:2 | E2:2 E2:2 | G2:2 G2:2 | F#2:2 F#2:2 | B2:.5 B2 B2 B2 B2:.25 B2 B2 B2 B2 B2 B2 B2")
    dr = B.parte('batteria', 0, -19.5, batteria=True, kit=16, rev=18)
    dr.tamburi(0, 2, {36: 'x...x...x...x...', 42: 'x.x.x.x.x.x.x.x.', 38: '............x.xx'}).tamburi(8, 1, {49: 'X.....x.....x...', 36: 'X.....X.....X...'}).tamburi(12, 1, {36: 'X...X...........', 38: '..x...x.xxxxxxxx', 47: '........x.x.....', 43: '............x.x.'})
    dr.tamburi(I, 7, {36: 'X.....x.X.x.....', 38: '....X.......X...', 42: 'x.x.x.x.x.x.x.x.'}).tamburi(I + 28, 1, {36: 'X.....x.X.......', 38: '....X...x.x.xxxx', 42: 'x.x.x.x.........'}).tamburi(I, 1, {49: 'X...............'})
    dr.tamburi(I + 32, 7, {36: 'X...x...X.x.x...', 38: '....X.......X..o', 51: 'x.x.x.x.x.x.x.x.'}).tamburi(I + 60, 1, {36: 'X...X...X...X...', 38: 'x.x.x.x.xxxxxxxx'}).tamburi(I + 32, 1, {49: 'X...............'})
    dr.tamburi(I + 64, 7, {36: 'X..x..x.X...X...', 41: 'x..x..x.....x...', 38: '............X...', 42: '..x...x...x...x.'}).tamburi(I + 92, 1, {41: 'x.x.............', 45: '....x.x.........', 48: '........x.x.....', 38: 'o.o.o.o.x.x.xxxx'}).tamburi(I + 64, 1, {49: 'X...............'})
    dr.tamburi(I + 96, 7, {36: 'X.....x.X.x...x.', 38: '....X.......X...', 42: 'x.x.x.x.x.x.x.x.', 46: '..............x.'}).tamburi(I + 124, 1, {36: 'X.....x.X.......', 38: '....X...xxxxxxxx', 49: '........x.......'}).tamburi(I + 96, 1, {49: 'X...............'})
    return B

@brano
def grande():
    B = Brano('grande', 150, intro=8, giro=128, lufs=-16); I = 8
    A, Bb, C = "Dm Eb/D Dm Eb/D Bb Gm A A7", "Bb C Dm Dm Bb C Am A7", "Dm Dm Eb Eb Dm Dm Bdim A7"
    a = "D4:1.5 F4:.5 A4:1 G#4:1 | G4:1.5 Eb4:.5 Bb3:2 | D4:1.5 F4:.5 A4:1 D5:1 | Eb5:1.5 D5:.5 Bb4:2 | D5:1 F5 Bb4 D5 | G5:1.5 F5:.5 D5:1 Bb4:1 | C#5:1 E5 A5 G5 | E5:2 C#5:2"
    b = "F5:2 D5:1 F5:1 | G5:2 E5:1 G5:1 | A5:3 F5:1 | D5:1 E5 F5 A5 | Bb5:2 A5:1 F5:1 | C6:2 G5:1 E5:1 | A5:1 C6:1 E6:2 | C#6:2 A5:2"
    rf = "D3:.5 D3 r D3 Eb3 D3 C3 D3 | r:.5 D3 D3 r G#3 G3 F3 Eb3"
    co = B.parte('tromboni', 57, -20.5, pan=-.1, rev=50, vel=100); co.melodia(I, a).melodia(I + 96, a)
    vi = B.parte('violini', 48, -20, pan=.2, rev=55, vel=94); vi.melodia(I + 32, b).melodia(I + 96, a, ott=1, v=88)
    tr = B.parte('tromba', 56, -22.5, pan=.1, rev=50, vel=96); tr.melodia(I + 32, b, ott=0, v=84).melodia(I + 88, "r:2 B4:.5 D5 F5 G#5 | A5:1 r:1 A5:.5 G5 E5 C#5")
    ch = B.parte('coro', 52, -24, rev=75, vel=88); ch.tappeto(0, "Dm Eb/D", 57, 3)
    for t, x in ((I, A), (I + 32, Bb), (I + 64, C), (I + 96, A)): ch.tappeto(t, x, 57, 3, v=80)
    ce = B.parte('violoncelli', 42, -21.5, pan=.1, rev=35, vel=100); ce.melodia(0, rf, corto=.75)
    for t, x in ((I, A), (I + 32, Bb), (I + 96, A)): ce.basso(t, x, 38, '0:.5 0:.5 12:.5 0:.5 0:.5 q:.5 0:.5 12:.5')
    [ce.melodia(I + 64 + 8 * k, rf if k in (0, 2) else rf.replace('D3', 'Eb3').replace('C3', 'Bb2') if k == 1 else "B2:.5 B2 r B2 D3 B2 F3 B2 | A2:.5 A2 C#3 A2 E3 A2 G3 E3", corto=.75) for k in range(4)]
    tu = B.parte('tuba', 58, -23, rev=35, vel=96); [tu.basso(t, x, 26, '0:1.5 0:.5 0:1 0:1') for t, x in ((I, A), (I + 32, Bb), (I + 64, C), (I + 96, A))]
    sb = B.parte('basso', 38, -23, rev=10, vel=96); sb.melodia(0, rf, ott=-1); [sb.basso(t, x, 26, '0:.5 0:.5 0:.5 0:.5 0:.5 0:.5 0:.5 0:.5') for t, x in ((I, A), (I + 32, Bb), (I + 64, C), (I + 96, A))]
    ta = B.parte('taiko', 116, -21, rev=50, vel=110); ta.melodia(0, "D3:1.5 D3:.5 D3:1 D3:1 | D3:.5 D3 D3 D3 D3:.25 D3 D3 D3 D3 D3 D3 D3")
    for k in range(32): ta.melodia(I + 4 * k, "D3:1.5 D3:.5 A2:1 D3:.5 D3:.5" if k % 4 != 3 else "D3:1 D3:.5 D3:.5 A2:.5 D3 D3 D3")
    dr = B.parte('batteria', 0, -20.5, batteria=True, kit=16, rev=25); dr.tamburi(0, 1, {49: 'X...............', 36: 'X.....x.X...X...'}).tamburi(4, 1, {38: 'o.o.o.o.x.x.xxxx', 36: 'X...X...X...X...'})
    for t in (0, 32, 64, 96): dr.tamburi(I + t, 7, {36: 'X.....x.X.x.....' if t != 64 else 'X..x..x.X..x..x.', 38: '....X.......X...', 42: 'x.x.x.x.x.x.x.x.' if t != 32 else '................', 51: 'x...x.x.x...x.x.' if t == 32 else '................'}).tamburi(I + t, 1, {49: 'X...............'}).tamburi(I + t + 28, 1, {36: 'X...X...X...X...', 38: '....X...x.x.xxxx', 45: 'x.x.............', 41: '....x.x.........'})
    return B

@brano
def guardiano():
    B = Brano('guardiano', 138, intro=16, giro=160, lufs=-15.8); I = 16
    A, Bb, C = "Cm G/B Fm/Ab G Cm Ab Ddim/F G", "Eb Bb/D Cm Gm Ab Eb/G Fm7 G", "Cm Db/C Cm Db/C Cm Eb Ddim G7"
    a = "G4:1 C5 D5 Eb5 | D5:1.5 C5:.5 G4:2 | Ab4:1 C5:1 F5:1.5 Eb5:.5 | D5:3 G4:1 | C5:1 D5 Eb5 G5 | F5:1.5 Eb5:.5 D5:1 C5:1 | D5:1 F5 Eb5 D5 | B4:1 D5:1 G5:2"
    b = "Bb5:3 G5:1 | F5:2 D5:1 F5:1 | Eb5:1 F5 G5 C6 | Bb5:3 G5:1 | Ab5:1.5 G5:.5 F5:1 Eb5:1 | G5:2 Eb5:1 Bb4:1 | Ab4:1 C5 F5 Ab5 | G5:4"
    ct = "C6:4 | B5 | C6 | B5 | G5:2 Eb6:2 | C6:4 | D6:2 C6:2 | B5:2 D6:2"
    S = [(I, A), (I + 32, Bb), (I + 64, C), (I + 96, A), (I + 128, Bb)]
    co = B.parte('coro', 52, -21, rev=80, vel=94); co.melodia(0, "C4+Eb4+G4:4 | Db4+F4+Ab4:4 | C4+Eb4+G4:4 | B3+D4+G4:4", v=80).melodia(I, a, v=96); [co.tappeto(t, x, 55, 3, v=78) for t, x in S[1:]]
    ot = B.parte('ottoni', 61, -20.5, pan=-.1, rev=50, vel=100); ot.melodia(I + 96, a).melodia(I + 64, "C4+G4:.5 r:1 C4+G4:.5 r:2 | Db4+Ab4:.5 r:1 Db4+Ab4:.5 r:1 Db4+Ab4:1 | C4+G4:.5 r:1 C4+G4:.5 r:2 | Db4+Ab4:.5 r:1 Db4+Ab4:.5 r:1 F4+Ab4:1 | G4+C5:1.5 Eb4+G4:.5 r:2 | G4+Bb4:1.5 Bb4+Eb5:.5 r:2 | Ab4+D5:1 F4+Ab4 D4+F4 Ab4+D5 | G4+B4:.5 G4+B4 r G4+B4 G4+D5:1 G4+F5:1", corto=.7)
    tr = B.parte('tromba', 56, -21, pan=.1, rev=55, vel=98); tr.melodia(I + 32, b).melodia(I + 128, b)
    cr = B.parte('corno', 60, -21.5, pan=-.2, rev=60, vel=98); cr.melodia(I, a, ott=-1, v=88).melodia(I + 32, b, ott=-1).melodia(I + 96, a, ott=0, v=90).melodia(I + 128, b, ott=-1)
    vi = B.parte('violini', 48, -20.8, pan=.2, rev=55, vel=94); vi.melodia(I + 32, b, v=88).melodia(I + 64, "C5:.25 D5 Eb5 D5 C5 D5 Eb5 D5 C5 D5 Eb5 D5 C5 D5 Eb5 G5 | Db5:.25 Eb5 F5 Eb5 Db5 Eb5 F5 Eb5 Db5 Eb5 F5 Eb5 Db5 Eb5 F5 Ab5 | C5:.25 D5 Eb5 D5 C5 D5 Eb5 D5 C5 D5 Eb5 G5 C6 G5 Eb5 D5 | Db5:.25 Eb5 F5 Eb5 Db5 Eb5 F5 Ab5 Db6 Ab5 F5 Eb5 Db5 Eb5 F5 Ab5 | G5:.25 Eb5 C5 Eb5 G5 Eb5 C5 Eb5 G5 Eb5 C5 Eb5 G5 Ab5 G5 F5 | Eb5:.25 G5 Bb5 G5 Eb5 G5 Bb5 G5 Eb6 Bb5 G5 Bb5 Eb5 G5 Bb5 Eb6 | D6:.25 C6 Ab5 F5 D5 F5 Ab5 C6 D6 C6 Ab5 F5 D5 F5 Ab5 B5 | D6:.5 B5 G5 F5 G5:.25 A5 B5 C6 D6 Eb6 F6 F#6", v=84, corto=.85).melodia(I + 96, ct).melodia(I + 128, b, v=92)
    sp = B.parte('archi stretti', 48, -23, pan=-.3, rev=35, vel=92); sp.arpeggio(8, "Cm G", 48, '0 0 1 0 2 0 1 0', .5, .3); [sp.arpeggio(t, x, 48, '0 0 2 0 1 0 2 1' if x != Bb else '0 1 2 1 3 1 2 1', .5, .3) for t, x in S if x != C]
    og = B.parte('organo', 19, -26.5, rev=75, vel=80); og.tappeto(0, "Cm Db Cm G", 48, 3); [og.tappeto(t, x, 48, 3) for t, x in S[2:]]
    ce = B.parte('contrabbassi', 43, -21.5, rev=35, vel=100); ce.basso(0, "Cm Db/C Cm G", 36, '0:4'); [ce.basso(t, x, 36, '0:.5 0:.5 0:.5 0:.5 0:.5 0:.5 12:.5 0:.5') for t, x in S]
    sb = B.parte('basso', 38, -24, rev=8, vel=96); [sb.basso(t, x, 24, '0:1 0:.5 0:.5 0:1 q:.5 0:.5') for t, x in S]
    ca = B.parte('campane', 14, -26, pan=.3, rev=80, vel=92); ca.melodia(0, "C5:4 | Db5 | C5 | G4").melodia(I + 32, "Eb5:4 | r | r | r | Ab4:4 | r | r | G4").melodia(I + 96, "C5:4 | r | r | G4 | C5 | r | r | G4").melodia(I + 128, "Eb5:4 | r | r | r | Ab4:4 | r | r | G4")
    ti = B.parte('timpani', 47, -23, rev=45, vel=108); ti.melodia(12, "G2:.25 G2 G2 G2 G2 G2 G2 G2 G2 G2 G2 G2 G2 G2 G2 G2", v=92)
    for t, x in S:
        for k, a in enumerate(x.split()): ti.basso(t + 4 * k, a, 43, '0:1.5 0:.5 q:1 0:1' if k in (0, 2, 4) else '0:2 0:1 0:.5 0:.5' if k < 7 else '0:.5 0:.5 0:.5 0:.5 0:.25 0:.25 0:.25 0:.25 0:.25 0:.25 0:.25 0:.25')
    ta = B.parte('taiko', 116, -21, rev=50, vel=112); ta.melodia(0, "C3:4 | C3 | C3:2 C3:2 | C3:1 C3 C3:.5 C3 C3 C3")
    for k in range(40): ta.melodia(I + 4 * k, "C3:1 C3:.5 C3:.5 C3:1.5 C3:.5" if k % 2 == 0 else "C3:1.5 C3:.5 C3:1 C3:.5 C3:.5")
    dr = B.parte('batteria', 0, -20.5, batteria=True, kit=16, rev=25); dr.tamburi(0, 4, {52: 'o...............'}).tamburi(12, 1, {38: '--------ooooxxxX'})
    for t, x in S: dr.tamburi(t, 7, {36: 'X...x.x.X...x...' if x == Bb else 'X.....x.X.x.....', 38: '....X.......X...', 42: 'x.x.x.x.x.x.x.x.' if x != Bb else '................', 51: 'x.x.x.x.x.x.x.x.' if x == Bb else '................'}).tamburi(t, 1, {49: 'X...............'}).tamburi(t + 16, 1, {57: 'x...............'}).tamburi(t + 28, 1, {36: 'X...X...X...X...', 38: 'x...X...x.x.xxxx', 47: '..xx............', 43: '......xx........'})
    return B

@brano
def finale():
    B = Brano('finale', 76, giro=112, lufs=-17.5)
    pf = B.parte('piano', 0, -20, rev=60, vel=76); pf.melodia(0, TEMA_A, v=80).arpeggio(0, AC_A, 45, '0 1 2 3 2 1 2 1', v=54).arpeggio(32, AC_A2, 45, '0 1 2 3 4 3 2 1', v=62).arpeggio(64, AC_B, 45, '0 1 2 3 4 5 4 3', v=66).melodia(96, "A4:1 D5 E5 F#5 | E5:1.5 D5:.5 A4:2 | B4:1 D5:1 F#5:1.5 E5:.5 | D5:4", v=74).arpeggio(96, "D A/C# G D", 45, '0 1 2 3 2 1 2 1', v=50)
    vi = B.parte('violini', 48, -19.5, pan=.15, rev=65, vel=84); vi.melodia(32, TEMA_A2).melodia(64, TEMA_B, v=92)
    vc = B.parte('violoncello', 42, -22, pan=-.2, rev=60, vel=82); vc.melodia(16, "F#4:2 D4:2 | B3:2 D4:2 | G4:2 E4:2 | E4:2 D4:2").melodia(32, "D4:2 A4:2 | A4:2 E4:2 | D4:2 F#4:2 | C#5:3 A4:1 | B4:2 G4:2 | A4:2 F#4:2 | G4:2 G4:1 E4:1 | F#4:4").melodia(64, "Bb3:2 D4:2 | C4:2 E4:2 | A4:3 F#4:1 | F#4:2 A4:2 | B4:2 G4:2 | Bb4:2 G4:2 | A4:2 F#4:2 | D4:2 C#4:2")
    co = B.parte('corno', 60, -22.5, pan=-.1, rev=70, vel=88); co.melodia(64, TEMA_B, ott=-1)
    fl = B.parte('flauto', 73, -23.5, pan=.1, rev=75, vel=76); fl.melodia(48, "r:2 D6:1 B5:1 | A5:2 r:2 | r:2 G5:.5 A5 B5 C#6 | D6:4").melodia(64, "r:4 | r:4 | A5:3 D6:1 | F#6:3 D6:1 | D6:4 | D6:4 | A5:2 D6:2 | C#6:4").melodia(108, "D6:4", v=60)
    ta = B.parte('archi', 49, -25, rev=75, vel=66); ta.tappeto(16, "Bm7 G Em7 A7,D", 50, 3, v=52).tappeto(32, AC_A2, 50, 4).tappeto(64, AC_B, 50, 4, v=82).tappeto(96, "D A/C# G D", 50, 3, v=50)
    ar = B.parte('arpa', 46, -26, pan=.35, rev=75, vel=68); ar.arpeggio(32, AC_A2, 57, '. 1 . 2 . 3 . 2').arpeggio(64, AC_B, 57, '0 1 2 3 4 3 2 1', .5)
    ce = B.parte('celesta', 8, -28, pan=.4, rev=80, vel=60); ce.melodia(96, "r:4 | r:2 A5:.5 C#6 E6 A6 | r:4 | r:1 A6:.5 F#6 D6 A5 D5:1")
    ba = B.parte('bassi', 43, -23.5, rev=45, vel=80); ba.basso(32, AC_A2, 36, '0:3 0:1').basso(64, AC_B, 36, '0:4')
    ti = B.parte('timpani', 47, -28, rev=60, vel=76); ti.melodia(60, "D3:2 A2:.25 A2 A2 A2 A2 A2 A2 A2").melodia(64, "Bb2:2 r:2 | C3:2 r:2 | D3:2 r:2 | r:4 | G2:2 r:2 | G2:2 r:2 | A2:2 r:2 | A2:2 A2:2")
    pi = B.parte('piatti', 0, -33, batteria=True, kit=48, rev=70); pi.tamburi(64, 1, {49: 'x...............'}).tamburi(72, 1, {49: 'o...............'})
    return B

# ---- secondo atto ----
@brano
def volo():   # in groppa all'Aliseo: archi che corrono, il tema largo sopra
    B = Brano('volo', 132, giro=160, lufs=-17)
    A, A2, Bb, C = "D D/F# G A Bm7 G Em7 A", "D D/F# G A Bm7 G A D", "Bb F/A Gm D/F# Eb Bb/D C A", AC_A
    a = "A4:2 D5:1 E5:1 | F#5:3 A5:1 | B5:2 A5:1 D5:1 | E5:4 | F#5:2 D6:1.5 C#6:.5 | B5:3 A5:1 | G5:1 B5:1 A5:1 F#5:1 | E5:4"
    a2 = "A4:2 D5:1 E5:1 | F#5:3 A5:1 | B5:2 D6:1 B5:1 | A5:4 | B5:1 D6:1 F#6:2 | E6:1.5 D6:.5 B5:2 | A5:1 C#6:1 E6:1 C#6:1 | D6:4"
    b = "D5:1 F5:1 Bb5:2 | A5:3 C6:1 | Bb5:1.5 A5:.5 G5:1 D5:1 | F#5:4 | G5:1 Bb5:1 Eb6:2 | D6:3 Bb5:1 | C6:1 E6:1 G6:1 E6:1 | C#6:2 E6:2"
    S = [(0, A), (32, A2), (64, Bb), (96, C), (128, A2)]
    co = B.parte('corno', 60, -20, pan=-.15, rev=65, vel=98); co.melodia(0, a, ott=-1).melodia(32, a2, ott=-1).melodia(64, b, ott=-1, v=86).melodia(128, a2, ott=-1)
    vi = B.parte('violini', 48, -19.8, pan=.2, rev=60, vel=90); vi.melodia(32, a2).melodia(64, b, v=96).melodia(128, a2, v=98).melodia(16, "D6:4 | B5:3 D6:1 | B5:4 | C#6:4", v=62)
    fl = B.parte('flauto', 73, -20.5, pan=.05, rev=70, vel=88); fl.melodia(96, TEMA_A).melodia(0, "r:4 | r:2 A5:.5 B5 C#6 D6 | r:4 | r:1 E6:.5 C#6 A5:2 | r:4 | r:2 D6:.5 C#6 B5 A5 | r:4 | r:1 A5:.5 B5 C#6 D6 E6 G6", v=70).melodia(128, "r:4 | r:2 A5:.5 B5 C#6 D6 | r:4 | E6:1 C#6 A5:2 | r:4 | r:2 G6:.5 F#6 E6 D6 | r:4 | F#6:4", v=74)
    sp = B.parte('archi stretti', 48, -23.5, pan=-.3, rev=35, vel=86); [sp.arpeggio(t, x, 50, '0 2 1 2 3 2 1 2' if x != Bb else '0 1 2 3 4 3 2 1', .5, .32, v=62 if x == C else None) for t, x in S]
    ta = B.parte('archi', 49, -25, rev=70, vel=74); [ta.tappeto(t, x, 50, 4) for t, x in S[1:]]
    ch = B.parte('coro', 52, -25.5, rev=80, vel=78); ch.tappeto(64, Bb, 57, 3).tappeto(128, A2, 57, 3, v=86)
    ar = B.parte('arpa', 46, -25.5, pan=.35, rev=65, vel=74); [ar.arpeggio(t, x, 57, '0 1 2 3 4 3 2 1', .5) for t, x in S if x in (A, C)]; ar.arpeggio(64, Bb, 57, '0 1 2 3 4 5 4 3', .5)
    ba = B.parte('bassi', 43, -22.5, rev=35, vel=90); [ba.basso(t, x, 36, '0:1.5 0:.5 q:1 0:1' if x != C else '0:4') for t, x in S]
    ti = B.parte('timpani', 47, -26, rev=55, vel=88); [ti.basso(t, "D D/F# G A Bm G A D" if x != Bb else x, 38, '0:2 0:1 q:1') for t, x in S if x not in (A, C)]; ti.melodia(28, "A2:.25 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2", v=78).melodia(124, "A2:.25 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2", v=84)
    gl = B.parte('campanelli', 9, -29, pan=.4, rev=75, vel=66); gl.melodia(96, "r:4 | r:2 C#6:.5 E6 A6 E6 | r:4 | r:2 E6:.5 A6 C#7 A6 | r:4 | r:2 D6:.5 G6 B6 G6 | r:4 | D7:4").melodia(32, "D6:4 | r | r | r | F#6:4 | r | r | r").melodia(128, "D6:4 | r | r | A6 | F#6:4 | r | r | D7")
    dr = B.parte('tamburi', 0, -24, batteria=True, kit=0, rev=50)
    for t, x in S: dr.tamburi(t, 8, {41: 'X..x..x.X..x..x.', 45: '....x.......x.o.', 70: 'o.x.o.x.o.x.o.x.', 54: '....o.......o...'} if x != C else {70: 'o...o...o...o...', 54: '............o...'})
    pi = B.parte('piatti', 0, -30, batteria=True, kit=48, rev=70); [pi.tamburi(t, 1, {49: 'x...............'}) for t in (32, 64, 128)]
    return B

@brano
def titano():   # il gigante dentro l'incubo: il tema del titolo in minore, tamburi larghi, il coro
    B = Brano('titano', 150, intro=16, giro=160, lufs=-15.8); I = 16
    A, Bb, C = "Dm Bb Gm A Dm Bb Eb A7", "F C/E Dm Bb Gm Dm/F Eb A7", "Dm Eb/D Dm Eb/D Bdim Bb Gm A7"
    a = "A4:2 D5:1 E5:1 | F5:3 D5:1 | Bb4:1.5 D5:.5 G5:2 | E5:3 C#5:1 | D5:1 E5:1 F5:1 A5:1 | G5:1.5 F5:.5 D5:2 | Eb5:1 G5:1 Bb5:1 G5:1 | A5:4"
    b = "A5:3 F5:1 | G5:2 E5:1 G5:1 | F5:1 A5:1 D6:2 | D6:3 Bb5:1 | Bb5:1.5 A5:.5 G5:1 D5:1 | F5:2 A5:2 | G5:1 Bb5:1 Eb6:1 Bb5:1 | A5:2 C#6:2"
    S = [(I, A), (I + 32, Bb), (I + 64, C), (I + 96, A), (I + 128, Bb)]
    co = B.parte('coro', 52, -20.8, rev=80, vel=96); co.melodia(0, "D4+F4+A4:4 | Eb4+G4+Bb4 | D4+F4+A4 | C#4+E4+A4", v=84).melodia(I, a, v=98); [co.tappeto(t, x, 57, 3, v=82) for t, x in S[1:]]
    cr = B.parte('corno', 60, -20.8, pan=-.2, rev=60, vel=100); cr.melodia(I, a, ott=-1).melodia(I + 32, b, ott=-1).melodia(I + 96, a, ott=-1).melodia(I + 128, b, ott=-1)
    tr = B.parte('tromba', 56, -21.5, pan=.1, rev=55, vel=98); tr.melodia(I + 32, b).melodia(I + 128, b)
    ot = B.parte('tromboni', 57, -20.8, pan=-.1, rev=50, vel=102); ot.melodia(I + 64, "D3+A3:.5 r:1 D3+A3:.5 r:2 | Eb3+Bb3:.5 r:1 Eb3+Bb3:.5 r:1 Eb3+Bb3:1 | D3+A3:.5 r:1 D3+A3:.5 r:2 | Eb3+Bb3:.5 r:1 Eb3+Bb3:.5 r:1 G3+Bb3:1 | F3+B3:1.5 D3+F3:.5 r:2 | F3+Bb3:1.5 D3+F3:.5 r:2 | G3+D4:1 G3+Bb3:1 D3+G3:1 G3+D4:1 | A3+C#4:.5 A3+C#4 r A3+C#4 A3+E4:1 A3+G4:1", corto=.7).melodia(I + 96, a, ott=-1, v=92)
    vi = B.parte('violini', 48, -20.5, pan=.2, rev=55, vel=94); vi.melodia(I + 32, b, v=90).melodia(I + 128, b, v=96).melodia(I + 64, "D5:.25 E5 F5 E5 D5 E5 F5 E5 D5 E5 F5 E5 D5 F5 A5 F5 | Eb5:.25 F5 G5 F5 Eb5 F5 G5 F5 Eb5 F5 G5 F5 Eb5 G5 Bb5 G5 | D5:.25 E5 F5 E5 D5 E5 F5 A5 D6 A5 F5 E5 D5 F5 A5 F5 | Eb5:.25 G5 Bb5 G5 Eb5 G5 Bb5 Eb6 G6 Eb6 Bb5 G5 Eb5 G5 Bb5 G5 | F5:.25 B5 D6 B5 F5 B5 D6 B5 F6 D6 B5 F5 B5 D6 F6 D6 | F5:.25 Bb5 D6 Bb5 F5 Bb5 D6 Bb5 F6 D6 Bb5 F5 Bb5 D6 F6 D6 | G5:.25 Bb5 D6 Bb5 G5 Bb5 D6 G6 D6 Bb5 G5 Bb5 D6 G6 D6 Bb5 | A5:.5 C#6 E6 G6 A5:.25 B5 C#6 D6 E6 F6 G6 A6", v=84, corto=.85).melodia(I + 96, "D6:4 | F6 | D6 | E6 | A6:2 F6:2 | D6:4 | Eb6:2 G6:2 | C#6:2 E6:2", v=88)
    sp = B.parte('archi stretti', 48, -23, pan=-.3, rev=35, vel=94); sp.arpeggio(8, "Dm A7", 50, '0 0 1 0 2 0 1 0', .5, .3); [sp.arpeggio(t, x, 50, '0 0 2 0 1 0 2 1' if x != Bb else '0 1 2 1 3 1 2 1', .5, .3) for t, x in S if x != C]
    ce = B.parte('contrabbassi', 43, -21.5, rev=35, vel=102); ce.basso(0, "Dm Eb/D Dm A", 36, '0:4'); [ce.basso(t, x, 36, '0:.5 0:.5 0:.5 0:.5 0:.5 0:.5 12:.5 0:.5') for t, x in S]
    tu = B.parte('tuba', 58, -23, rev=35, vel=96); [tu.basso(t, x, 26, '0:2 0:1 q:1') for t, x in S]
    ca = B.parte('campane', 14, -26, pan=.3, rev=80, vel=92); ca.melodia(0, "D5:4 | Eb5 | D5 | A4").melodia(I + 32, "F5:4 | r | r | Bb4 | r | r | r | A4").melodia(I + 128, "F5:4 | r | r | Bb4 | r | r | r | A4")
    ti = B.parte('timpani', 47, -23, rev=45, vel=108); ti.melodia(12, "A2:.25 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2", v=94)
    for t, x in S:
        for k, q in enumerate(x.split()): ti.basso(t + 4 * k, q, 38, '0:1.5 0:.5 q:1 0:1' if k < 7 else '0:.5 0:.5 0:.5 0:.5 0:.25 0:.25 0:.25 0:.25 0:.25 0:.25 0:.25 0:.25')
    ta = B.parte('taiko', 116, -20.5, rev=55, vel=114); ta.melodia(0, "D3:4 | D3 | D3:2 D3:2 | D3:1 D3 D3:.5 D3 D3 D3")
    for k in range(40): ta.melodia(I + 4 * k, "D3:1 D3:.5 D3:.5 D3:1.5 D3:.5" if k % 2 == 0 else "D3:1.5 D3:.5 D3:.5 D3:.5 D3:1")
    dr = B.parte('batteria', 0, -21, batteria=True, kit=16, rev=30); dr.tamburi(0, 3, {52: 'o...............'}).tamburi(12, 1, {38: '--------ooooxxxX'})
    for t, x in S: dr.tamburi(t, 7, {36: 'X.....x.X.x.....' if x != Bb else 'X...x.x.X...x...', 38: '....X.......X...', 42: 'x.x.x.x.x.x.x.x.' if x != Bb else '................', 51: 'x.x.x.x.x.x.x.x.' if x == Bb else '................'}).tamburi(t, 1, {49: 'X...............'}).tamburi(t + 28, 1, {36: 'X...X...X...X...', 38: 'x...X...x.x.xxxx', 47: '..xx............', 43: '......xx........'})
    return B

NINNA = ("A4:1 D5:1 F#5:1 | E5:2 C#5:1 | D5:1 B4:1 D5:1 | A4:3 | B4:1 D5:1 G5:1 | F#5:2 D5:1 | E5:1 G5:1 B4:1 | C#5:3 | A4:1 D5:1 F#5:1 | A5:2 E5:1 | F#5:1 D5:1 B4:1 | C#5:3 | D5:1 G5:1 B5:1 | A5:2 C#5:1 | D5:3 | D5:3",
         "D A/C# Bm F#m G D/F# Em7 A7 D A/C# Bm F#m G A7 D D")
@brano
def ninna():   # la ninna nanna di Nives: due strofe, la seconda col coro della valle. Il gioco ci mette gli anelli a tempo
    B = Brano('ninna', 76, batt=3, giro=96, lufs=-17.5); m, ac = NINNA
    cr = B.parte('carillon', 10, -20, pan=.05, rev=75, vel=84); cr.melodia(0, m, ott=1).melodia(48, m, ott=1, v=70)
    ce = B.parte('celesta', 8, -24.5, pan=.3, rev=80, vel=70); ce.arpeggio(0, ac, 62, '. 1 2', 1, v=58).arpeggio(48, ac, 62, '. 1 2 3 2 1', .5, v=60)
    ar = B.parte('arpa', 46, -23, pan=-.3, rev=70, vel=70); ar.arpeggio(0, ac, 50, '0 2 4', 1).arpeggio(48, ac, 50, '0 1 2 3 4 3', .5)
    oo = B.parte('voci', 53, -21, pan=-.05, rev=80, vel=84); oo.melodia(48, m)
    co = B.parte('coro', 52, -24.5, rev=85, vel=74); co.tappeto(48, ac, 57, 3)
    ta = B.parte('archi', 49, -25, rev=75, vel=64); ta.tappeto(24, "D A/C# Bm F#m G A7 D D", 50, 3, v=54).tappeto(48, ac, 50, 4)
    vc = B.parte('violoncello', 42, -23, pan=-.2, rev=60, vel=80); vc.melodia(48, "D4:3 | C#4 | B3 | A3 | G3 | F#3:2 A3:1 | G3:2 B3:1 | A3:3 | D4:3 | E4 | D4:2 B3:1 | A3:3 | G3:2 D4:1 | E4:2 A3:1 | F#4:3 | D4:3")
    fl = B.parte('flauto', 73, -24, pan=.15, rev=80, vel=74); fl.melodia(48, "r:3 | r:1 A5:1 G5:1 | F#5:3 | r:3 | r:1 B5:1 D6:1 | A5:3 | r:1 B5:1 G5:1 | E5:3 | r:3 | r:1 C#6:1 E6:1 | D6:3 | A5:3 | r:1 D6:1 G6:1 | E6:3 | F#6:3 | D6:3")
    ba = B.parte('bassi', 43, -24.5, rev=45, vel=78); ba.basso(48, ac, 36, '0:3')
    return B

# --- i brani del Sistema ---
@brano
def occhio():   # il titolo: un pianoforte solo, poi gli archi che si aprono come una palpebra
    B = Brano('occhio', 70, giro=96, lufs=-19)
    A, Bb = "Dm9 Bbmaj7 F/A Gm9 Dm9 Bbmaj7 Gm9 A7sus4,A7", "Bb C Dm F/A Bb C A7/C# Dm"
    a = "A4:1.5 D5:.5 F5:1 E5:1 | D5:3 A4:1 | C5:1.5 F5:.5 A5:1 G5:1 | D5:4 | A4:1.5 D5:.5 F5:1 E5:1 | D5:2 F5:1 A5:1 | G5:1.5 F5:.5 D5:2 | E5:2 C#5:2"
    b = "F5:2 D5:1 F5:1 | G5:2 E5:1 G5:1 | A5:3 F5:1 | C6:2 A5:2 | Bb5:2 A5:1 F5:1 | G5:1 A5:1 G5:1 E5:1 | C#5:2 E5:2 | D5:4"
    pi = B.parte('pianoforte', 0, -19.5, pan=-.05, rev=80, vel=66); pi.melodia(0, a, v=68).melodia(32, b, v=76).melodia(64, a, v=60)
    ar = B.parte('mano sinistra', 0, -24, pan=-.15, rev=75, vel=50); ar.arpeggio(0, A, 45, '0 1 2 3 2 1 2 1', .5, .9).arpeggio(32, Bb, 45, '0 1 2 3 4 3 2 1', .5, .9).arpeggio(64, A, 45, '0 1 2 3 2 1 2 1', .5, .9, v=44)
    vi = B.parte('archi', 49, -23, pan=.1, rev=85, vel=70); vi.tappeto(16, "Dm9 Bbmaj7 Gm9 A7sus4,A7", 50, 3, v=48).tappeto(32, Bb, 50, 4, v=74).tappeto(64, A, 50, 3, v=54)
    vs = B.parte('violino', 40, -23, pan=.2, rev=80, vel=74); vs.melodia(32, b, v=78)
    oo = B.parte('voci', 53, -24.5, pan=-.1, rev=95, vel=66); oo.melodia(48, "Bb4:2 A4:1 F4:1 | G4:2 E4:2 | E4:2 G4:2 | F4:4").tappeto(64, A, 57, 3, v=50)
    vc = B.parte('violoncello', 42, -23.5, pan=-.25, rev=70, vel=74); vc.basso(32, Bb, 38, '0:3 q:1').basso(64, A, 38, '0:4')
    ca = B.parte('campane', 14, -31, pan=.35, rev=95, vel=62); ca.melodia(0, "r:4 | r | r | r | D5:4 | r | r | r").melodia(32, "D5:4 | r | r | r | r | r | A4:4 | D5:4")
    ha = B.parte('alone', 94, -28.5, rev=95, vel=54); ha.tappeto(0, A, 57, 3).tappeto(64, A, 57, 3)
    return B

@brano
def cripta():   # dentro i varchi: un pedale che non si muove mai, un carillon che ricorda male una canzone, un cuore lontano
    B = Brano('cripta', 60, giro=64, lufs=-20.5)
    A, Bb = "Dm Eb/D Dm Bdim/D Dm Gm/D Eb/D Dm", "Bb Gm Dm/A A7 Bb Eb Em7b5 A7b9"
    cr = B.parte('carillon', 10, -22.5, pan=.2, rev=95, vel=66); cr.melodia(0, "r:1 A5:.5 D6:.5 F6:1 E6:1 | D6:3 r:1 | r:4 | r:1 Ab5:.5 B5:.5 D6:1 F6:1 | A5:3 r:1 | r:1 G5:.5 Bb5:.5 D6:1 G6:1 | Eb6:2 Bb5:2 | A5:4").melodia(32, "r:4 | r:1 G5:.5 Bb5:.5 D6:2 | r:4 | r:1 E6:.5 C#6:.5 A5:2 | r:4 | r:1 G5:.5 Bb5:.5 Eb6:2 | r:1 D6:.5 Bb5:.5 G5:1 E5:1 | C#6:4")
    oo = B.parte('voci', 53, -23, pan=-.15, rev=100, vel=58); oo.tappeto(8, "Dm Bdim/D Dm Gm/D Eb/D Dm", 57, 3, v=52).tappeto(32, Bb, 57, 3, v=60)
    co = B.parte('coro basso', 52, -26, pan=.1, rev=100, vel=60); co.melodia(0, "D3+A3:4 | D3+Bb3:4 | D3+A3:4 | D3+Ab3:4 | D3+A3:4 | D3+Bb3:4 | Eb3+Bb3:4 | D3+A3:4")
    ce = B.parte('contrabbassi', 43, -22, rev=60, vel=72); ce.basso(0, A, 26, '0:4').basso(32, Bb, 28, '0:4')
    vc = B.parte('violoncello', 42, -22.5, pan=-.2, rev=80, vel=74); vc.melodia(32, "F3:3 E3:1 | D3:4 | A3:2 G3:1 F3:1 | E3:4 | D3:2 F3:2 | G3:3 Bb3:1 | G3:1 Bb3:1 E3:2 | C#3:4")
    tr = B.parte('archi tremolo', 44, -27, pan=.3, rev=80, vel=52); tr.tappeto(12, "Bdim/D", 50, 3).tappeto(24, "Eb/D", 50, 3).tappeto(56, "Em7b5 A7b9", 50, 4, v=62)
    ti = B.parte('timpani', 47, -27, rev=80, vel=62)
    for k in range(0, 64, 8): ti.melodia(k, "D2:.5 D2:.5 r:3", v=60)
    ca = B.parte('campane', 14, -27.5, pan=-.35, rev=100, vel=64); ca.melodia(0, "D4:4 | r | r | r | D4 | r | r | r").melodia(32, "Bb3:4 | r | r | A3 | r | r | r | A3")
    ha = B.parte('cristalli', 98, -30, pan=.4, rev=100, vel=48); ha.melodia(4, "Eb6:4 | r | F6:4").melodia(28, "D6:4").melodia(44, "C#6:4 | r | G5:4")
    return B

@brano
def caccia():   # la lotta: archi che corrono, tamburi larghi, il coro che entra quando si mette male
    B = Brano('caccia', 164, intro=8, giro=128, lufs=-16); I = 8
    A, Bb, C = "Dm Dm Bb C Dm Dm Gm A7", "Bb C Am Dm Bb C Dm Dm", "Dm Eb/D Dm Eb/D Gm Dm Eb A7"
    a = "D5:1.5 E5:.5 F5:1 A5:1 | G5:1.5 F5:.5 E5:1 D5:1 | F5:1.5 E5:.5 D5:1 Bb4:1 | C5:1 E5:1 G5:2 | D5:1.5 E5:.5 F5:1 A5:1 | D6:2 C6:1 A5:1 | Bb5:1 A5:1 G5:1 D5:1 | E5:2 C#5:2"
    b = "F5:3 D5:1 | G5:3 E5:1 | A5:2 C6:2 | D6:3 A5:1 | Bb5:2 F5:2 | G5:2 E5:2 | F5:1 E5:1 D5:1 A4:1 | D5:4"
    c = "D3:.5 D3 r D3 D3 r F3 D3 | Eb3:.5 Eb3 r Eb3 Eb3 r D3 Eb3 | D3:.5 D3 r D3 D3 r A3 F3 | Eb3:.5 Eb3 r G3 Bb3 r G3 Eb3 | G3:.5 G3 r G3 Bb3 r A3 G3 | F3:.5 F3 r D3 A3 r F3 D3 | Eb3:.5 Eb3 r Eb3 G3 r Bb3 G3 | A3:.5 A3 A3 A3 C#4 C#4 E4 G4"
    S = [(I, A), (I + 32, Bb), (I + 64, C), (I + 96, A)]
    vi = B.parte('violini', 48, -20.5, pan=.2, rev=50, vel=92); vi.melodia(0, "D5:.25 E5 F5 E5 D5 E5 F5 E5 D5 E5 F5 E5 A5 F5 E5 D5 | E5:.25 F5 G5 F5 E5 F5 G5 F5 A5 G5 F5 E5 C#5 E5 G5 A5").melodia(I, a).melodia(I + 32, b, v=88).melodia(I + 96, a, ott=0, v=98)
    cr = B.parte('corno', 60, -21, pan=-.2, rev=55, vel=98); cr.melodia(I, a, ott=-1, v=84).melodia(I + 32, b, ott=-1).melodia(I + 96, a, ott=-1)
    tb = B.parte('tromba', 56, -23, pan=.1, rev=50, vel=92); tb.melodia(I + 48, "Bb5:2 F5:2 | G5:2 E5:2 | F5:1 E5:1 D5:1 A4:1 | D5:4").melodia(I + 112, "D5:1.5 E5:.5 F5:1 A5:1 | D6:2 C6:1 A5:1 | Bb5:1 A5:1 G5:1 D5:1 | E5:2 C#5:2")
    ot = B.parte('tromboni', 57, -21, pan=-.1, rev=45, vel=102); ot.melodia(I + 64, c, corto=.7).melodia(I + 60, "D3+A3:.5 r D3+A3 r D3+A3:.5 D3+A3 E3+A3 F3+A3", corto=.7)
    co = B.parte('coro', 52, -22.5, rev=85, vel=88); co.tappeto(I + 32, Bb, 57, 3, v=78).melodia(I + 64, "D4+F4+A4:4 | Eb4+G4+Bb4 | D4+F4+A4 | Eb4+G4+Bb4 | D4+G4+Bb4 | D4+F4+A4 | Eb4+G4+Bb4 | C#4+E4+A4", v=96).tappeto(I + 96, A, 57, 3, v=80)
    sp = B.parte('archi stretti', 48, -22.5, pan=-.3, rev=30, vel=92); [sp.arpeggio(t, x, 50, d, .5, .28) for t, x, d in ((I, A, '0 1 2 1 0 2 1 2'), (I + 32, Bb, '0 2 1 2 3 2 1 2'), (I + 64, C, '0 0 1 0 0 2 0 1'), (I + 96, A, '0 1 2 1 3 2 1 2'))]
    ch = B.parte('chitarra', 30, -26, pan=.3, rev=25, vel=88); [ch.basso(t, x, 38, '0:.5 0:.5 0:1 q:.5 0:.5 0:1') for t, x in ((I + 32, Bb), (I + 64, C), (I + 96, A))]
    ba = B.parte('basso', 38, -21, rev=10, vel=100); ba.melodia(0, "D2:.5 D2 D2 D2 D2 D2 D2 D2 | A1:.5 A1 A1 A1 A1 A1 C#2 E2"); [ba.basso(t, x, 26, '0:.5 0:.5 12:.5 0:.5 0:.5 0:.5 12:.5 0:.5') for t, x in S]
    cb = B.parte('contrabbassi', 43, -23.5, rev=35, vel=94); [cb.basso(t, x, 28, '0:2 0:2') for t, x in S]
    ta = B.parte('taiko', 116, -21, rev=55, vel=112); ta.melodia(0, "D3:1.5 D3:.5 D3:2 | D3:.5 D3 D3 D3 D3:.25 D3 D3 D3 D3 D3 D3 D3")
    for k in range(32): ta.melodia(I + 4 * k, "D3:1 D3:.5 D3:.5 D3:1.5 D3:.5" if k % 2 == 0 else "D3:1.5 D3:.5 D3:.5 D3:.5 D3:1")
    ti = B.parte('timpani', 47, -25, rev=45, vel=100); ti.melodia(I + 64, "D2:2 D2:2 | Eb2:2 Eb2:2 | D2:2 D2:2 | Eb2:2 Eb2:2 | G2:2 G2:2 | D2:2 D2:2 | Eb2:2 Eb2:2 | A2:.25 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2")
    dr = B.parte('batteria', 0, -19.8, batteria=True, kit=16, rev=20); dr.tamburi(0, 1, {42: 'x.x.x.x.x.x.x.x.', 36: 'X...X...X...X...'}).tamburi(4, 1, {38: 'o.o.x.x.xxxxXXXX', 49: '................'})
    dr.tamburi(I, 7, {36: 'X.....x.X.x.....', 38: '....X.......X...', 42: 'x.x.x.x.x.x.x.x.'}).tamburi(I + 28, 1, {36: 'X.....x.X.......', 38: '....X...x.x.xxxx', 42: 'x.x.x.x.........'}).tamburi(I, 1, {49: 'X...............'})
    dr.tamburi(I + 32, 7, {36: 'X...x...X.x.x...', 38: '....X.......X..o', 51: 'x.x.x.x.x.x.x.x.'}).tamburi(I + 60, 1, {36: 'X...X...X...X...', 38: 'x.x.x.x.xxxxxxxx'}).tamburi(I + 32, 1, {49: 'X...............'})
    dr.tamburi(I + 64, 7, {36: 'X..x..x.X...X...', 41: 'x..x..x.....x...', 38: '............X...', 42: '..x...x...x...x.'}).tamburi(I + 92, 1, {41: 'x.x.............', 45: '....x.x.........', 48: '........x.x.....', 38: 'o.o.o.o.x.x.xxxx'}).tamburi(I + 64, 1, {49: 'X...............'})
    dr.tamburi(I + 96, 7, {36: 'X.x...x.X.x...x.', 38: '....X.......X...', 51: 'x.x.x.x.x.x.x.x.'}).tamburi(I + 124, 1, {36: 'X.....x.X.......', 38: '....X...xxxxxxxx', 49: '........x.......'}).tamburi(I + 96, 1, {49: 'X...............'})
    return B

D, SF = 0.6, 0.06   # il giro ricomincia 0,6 s dopo la prima battuta; gli ultimi 60 ms sfumano gia' in quello che viene dopo il salto
def giri():
    o = {}
    for n, f in BR.items(): B = f(); sec = lambda b: b * 60 / B.bpm; o[n] = {'da': round(sec(B.intro) + D, 5), 'a': round(sec(B.intro + B.giro) + D, 5)}
    return o
def rendi(n, out):
    B = BR[n](); sec = lambda b: b * 60 / B.bpm; L, I = sec(B.giro), sec(B.intro); x = maestro(B.rendi(2 if B.intro else 3), B.lufs)
    a = 0 if B.intro else L; y = x[int(a * SR):int((a + I + L + 2 * D) * SR)].copy()   # senza preludio si parte dal secondo giro, che ha gia' la coda del primo
    i, j, k = int((I + D) * SR), int((I + D + L) * SR), int(SF * SR); f = np.linspace(0, 1, k)[:, None]; y[j - k:j] = y[j - k:j] * np.cos(f * np.pi / 2) ** 2 + y[i - k:i] * np.sin(f * np.pi / 2) ** 2; y[j:j + k * 4] = y[i:i + k * 4]
    k = int(0.012 * SR); y[:k] *= np.linspace(0, 1, k)[:, None]; w = f'{out}/{n}.wav'; sf.write(w, y, SR, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-codec:a', 'libmp3lame', '-b:a', '112k', '-joint_stereo', '1', f'{out}/{n}.mp3'], check=True); os.remove(w); print(n, f'giro {L:.1f}s preludio {I:.1f}s', os.path.getsize(f'{out}/{n}.mp3') // 1024, 'KB', flush=True)

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n in sys.argv[2:] or BR: rendi(n, out)
    json.dump(giri(), open(f'{out}/giri.json', 'w'))
