#!/usr/bin/env python3
# controlla_nome.py "testo di ricerca" handle1 handle2 ...
# Regola del 16/12: un nome (di canale, serie o prodotto) si controlla su YouTube PRIMA di proporlo.
# Cosa fa (solo pagine pubbliche, nessun account, nessun credito):
#  1. cerca i canali con quel nome (youtube.com/results?search_query=…&sp=EgIQAg%253D%253D, i canali stanno in ytInitialData) e li elenca con iscritti e descrizione;
#  2. per ogni handle prova youtube.com/@handle: 200 = esiste già (con titolo e descrizione), 404 = da fuori è libero.
# Un 404 non è una garanzia: l'ultima parola ce l'ha YouTube Studio quando l'utente scrive l'handle. Handle ammessi: lettere, numeri, _ - . (3–30 caratteri).
# Esempio: python3 scripts/youtube/controlla_nome.py "curious dud" curiousdud curious.dud curious_dud
import sys, re, json, subprocess, urllib.parse
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
def get(url):
    r = subprocess.run(["curl", "-s", "-L", "-A", UA, "-H", "Accept-Language: it-IT,it;q=0.9", "-H", "Cookie: SOCS=CAI; CONSENT=YES+1",
                        "-w", "\n__CODE__%{http_code}", url], capture_output=True, text=True, timeout=60)
    out = r.stdout
    code = out.rsplit("__CODE__", 1)[-1].strip()
    return code, out.rsplit("\n__CODE__", 1)[0]
def initial_data(html):
    m = re.search(r"var ytInitialData = (\{.*?\});</script>", html, re.S)
    return json.loads(m.group(1)) if m else None
def walk(o, key, out):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == key: out.append(v)
            else: walk(v, key, out)
    elif isinstance(o, list):
        for v in o: walk(v, key, out)
q = sys.argv[1]
print("== ricerca canali:", q)
code, html = get("https://www.youtube.com/results?search_query=" + urllib.parse.quote_plus(q) + "&sp=EgIQAg%253D%253D")
d = initial_data(html)
print("codice", code, "dati", bool(d))
if d:
    lst = []
    walk(d, "channelRenderer", lst)
    for c in lst[:12]:
        t = c.get("title", {}).get("simpleText", "?")
        h = c.get("navigationEndpoint", {}).get("browseEndpoint", {}).get("canonicalBaseUrl", "?")
        subs = c.get("videoCountText", {}).get("simpleText") or c.get("subscriberCountText", {}).get("simpleText") or "?"
        desc = "".join(r.get("text", "") for r in c.get("descriptionSnippet", {}).get("runs", []))
        print(f"  {t!r:34} {h:30} {subs:24} {desc[:90]!r}")
print("== handle")
for h in sys.argv[2:]:
    code, html = get("https://www.youtube.com/@" + h)
    extra = ""
    if code == "200":
        t = re.search(r'<meta property="og:title" content="([^"]*)"', html)
        ds = re.search(r'<meta property="og:description" content="([^"]*)"', html)
        extra = f"  titolo={t.group(1) if t else '?'!r}  desc={(ds.group(1)[:100] if ds else '')!r}"
        dd = initial_data(html)
        if dd:
            lst = []
            walk(dd, "metadataParts", lst)
            parts = []
            for p in lst[:1]:
                for x in p:
                    parts.append(x.get("text", {}).get("content", ""))
            if parts: extra += "  " + " | ".join(parts)
    print(f"  @{h:16} {code}{extra}")
