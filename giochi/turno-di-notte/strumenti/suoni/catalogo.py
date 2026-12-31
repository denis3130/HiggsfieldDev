# Costruisce il catalogo che usa cerca.py, da due elenchi pubblici su Hugging Face: titoli, etichette, descrizioni, autori e licenze dei suoni di
# Freesound fino a meta' 2022. Cosi' le ricerche si fanno in locale e al sito si chiedono solo le schede dei suoni scelti.
# Uso: python catalogo.py     (scarica circa 160 MB in /opt/asset/suoni/catalogo; servono duckdb e pandas)
import csv, os, subprocess
import duckdb, pandas

DOVE = '/opt/asset/suoni/catalogo'
FILE = {'titoli.parquet': 'Chr0my/freesound.org/resolve/main/freesound_parquet.parquet', 'licenze.csv': 'Meranti/CLAP_freesound/resolve/main/freesound_meta.csv'}

if __name__ == '__main__':
    os.makedirs(DOVE, exist_ok=True)
    for f, da in FILE.items():
        if not os.path.exists(f'{DOVE}/{f}'): subprocess.run(['curl', '-fsSL', '-o', f'{DOVE}/{f}', f'https://huggingface.co/datasets/{da}'], check=True)
    csv.field_size_limit(10 ** 9)
    with open(f'{DOVE}/licenze.csv', newline='', encoding='utf-8', errors='replace') as f:
        L = pandas.DataFrame([(int(r[3]), r[-1], r[2][:3000]) for r in csv.reader(f) if len(r) > 6 and r[3].isdigit()], columns=['id', 'lic', 'cap']).drop_duplicates('id')
    nuovo = f'{DOVE}/fs.nuovo.duckdb'
    if os.path.exists(nuovo): os.remove(nuovo)
    c = duckdb.connect(nuovo); c.register('L', L)
    c.execute(f'''create table fs as select coalesce(m.id, l.id) id, m.title titolo, lower(coalesce(m."tags:", '')) tag, coalesce(m.description, l.cap, '') descr, m.username utente, l.lic lic
                  from '{DOVE}/titoli.parquet' m full outer join L l on l.id = m.id''')
    print(*c.execute('select count(*), count(lic), count(titolo) from fs').fetchone(), 'suoni, con licenza, con titolo'); c.close(); os.replace(nuovo, f'{DOVE}/fs.duckdb')
