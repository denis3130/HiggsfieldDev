# scarica.py: scarica da Freesound i campioni delle basi rap (colpi singoli di batteria, 808, note di strumenti veri,
# scratch, vinile) e ne ricontrolla la licenza sulla pagina di ognuno: si tengono solo i CC0 1.0 (pubblico dominio).
# I file (anteprime OGG di Freesound) stanno nella cartella di lavoro, non nel repository; autori e pagine in campioni.json.
import os, re, sys, json, time, html, subprocess
B = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/user/lavoro3d/campioni_rap'
C = {  # nome: (utente, id suono)
    'kick_a': ('Sorinious_Genious', 561280), 'kick_b': ('Sorinious_Genious', 561277), 'kick_c': ('Sorinious_Genious', 561274), 'kick_d': ('Sorinious_Genious', 561278),
    'snare_a': ('Sorinious_Genious', 561529), 'snare_b': ('Sorinious_Genious', 561526), 'snare_c': ('Sorinious_Genious', 561523), 'snare_d': ('Sorinious_Genious', 561518),
    'hat_a': ('Sorinious_Genious', 561244), 'hat_b': ('Sorinious_Genious', 561241), 'hat_c': ('Sorinious_Genious', 561236), 'ohat_a': ('Sorinious_Genious', 561258),
    'clap_a': ('Sorinious_Genious', 561093), 'clap_b': ('Sorinious_Genious', 561089), 'clap_c': ('Sorinious_Genious', 561086),
    '808_a': ('infestedpasta', 376206), '808_b': ('EKVelika', 208447), '808_c': ('breo2012', 269100),
    'crash': ('JoMungus', 538194), 'crash_b': ('ankealtd', 696211), 'rev': ('genocidalguitar', 110218), 'rev_b': ('John Rayson', 23127),
    'piano_C3': ('sgossner', 374687), 'piano_C4': ('sgossner', 374688), 'piano_C5': ('sgossner', 374689), 'piano_C6': ('sgossner', 374690),
    'piano_F#2': ('sgossner', 374693), 'piano_F#3': ('sgossner', 374694), 'piano_F#4': ('sgossner', 374695), 'piano_F#5': ('sgossner', 374696),
    'vln_A3': ('sgossner', 374588), 'vln_D4': ('sgossner', 374593), 'vln_F4': ('sgossner', 374596), 'vln_A4': ('sgossner', 374589), 'vln_C5': ('sgossner', 374592), 'vln_E5': ('sgossner', 374595),
    'vln_B3': ('sgossner', 374590), 'vln_F#3': ('sgossner', 374597),
    'cello': ('sgossner', 372840), 'glock': ('sgossner', 373368), 'glock_b': ('hollandm', 693357),
    'flute': ('yano1', 257363), 'choir': ('majoranman', 240745), 'choir_b': ('elektrokult', 150413), 'bass': ('SirBagel', 736935),
    'scratch_a': ('templeofhades', 151822), 'scratch_b': ('wwwaran', 211560), 'scratch_c': ('primoferal', 607040), 'scratch_d': ('SaschaRettberg', 661407),
    'vinyl': ('scottyhigh20', 493122),
}
os.makedirs(OUT, exist_ok=True)
info = {}
for nome, (u, sid) in C.items():
    pag = os.path.join(OUT, f'_pagina_{sid}.html')
    if not os.path.exists(pag) or os.path.getsize(pag) < 3000:
        subprocess.run(['curl', '-s', '-m', '30', '-L', f'https://freesound.org/s/{sid}/', '-o', pag]); time.sleep(0.6)
    h = open(pag, encoding='utf-8', errors='replace').read()
    lic = re.findall(r'creativecommons\.org/(publicdomain/zero/1\.0|licenses/[a-z-]+/[0-9.]+)', h)
    mp3 = re.findall(r'data-mp3="(https://cdn\.freesound\.org/previews/[^"]+-lq\.mp3)"', h)
    tit = re.findall(r'<meta property="og:title" content="([^"]*)"', h)
    ok = bool(lic) and lic[0] == 'publicdomain/zero/1.0' and mp3
    print(f'{nome:10} {sid:>7} {u:18} {lic[:1]} {"OK" if ok else "SCARTATO"} | {html.unescape(tit[0]) if tit else "?"}')
    if not ok: continue
    url = mp3[0].replace('-lq.mp3', '-hq.ogg'); f = os.path.join(OUT, nome + '.ogg')
    if not os.path.exists(f) or os.path.getsize(f) < 1000:
        subprocess.run(['curl', '-s', '-m', '60', url, '-o', f])
    info[nome] = {'titolo': html.unescape(tit[0]) if tit else '', 'autore': u, 'licenza': 'CC0 1.0', 'pagina': f'https://freesound.org/s/{sid}/', 'anteprima': url}
json.dump(info, open(os.path.join(B, 'campioni.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(info), 'campioni CC0 in', OUT)
