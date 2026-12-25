# controlli finali di tutte le mosse -> tabella e gioco/elenco.json    python tutto.py parte/di   |   python tutto.py unisci
import sys; from fine import *; from lama_c import lama_corpo
ARM=('guardia','combo','affondo','colpo_','montante','giudizio','para','estrae','schiva','capriola','colpito','magia','rialzo')
if __name__=='__main__':
    import glob
    if sys.argv[1]=='unisci':
        o={}
        for f in sorted(glob.glob('parte_*.json')): o.update(json.load(open(f)))
        json.dump(dict(sorted(o.items())),open(G+'elenco.json','w'),ensure_ascii=False,indent=0); print(len(o))
        for k,x in sorted(o.items()): print(f"{k:17s}{x['fotogrammi']:4d}f {x['secondi']:.2f}s {'giro' if x['giro'] else '    '} v{x['vel']:.2f} fine{x['radice_fine']} | scivola {x['scivola_cm']} avamp {x['avamp_cm']} sotto {x['sotto_mm']} sopra {x['sopra_mm']} | scatto {x['guizzo']} | cuc {x.get('cucitura','-')} {x.get('cuc_bacino_mm','')} | braccia {x['braccia_mm']} | ginocchio {x['ginocchio']} | lama {x.get('lama_mm','-')} | {x['eventi']}")
    else:
        i,n=map(int,sys.argv[1].split('/')); L=sorted(os.path.basename(f)[:-4] for f in glob.glob(G+'*.npz'))[i::n]; o={}
        for k in L:
            c,r,d=apriF(k); x=controlla(k); z=dict(fotogrammi=x['T'],secondi=x['s'],giro=x['giro'],vel=x['vel'],radice_fine=[round(float(v),2) for v in r[-1]],scivola_cm=x['scivola_cm'],avamp_cm=x['avamp_cm'],sotto_mm=float(x['sotto_mm']),sopra_mm=float(x['sopra_mm']),guizzo=[float(x['guizzo'][0]),x['guizzo'][1],x['guizzo'][2]],braccia_mm=list(x['braccia_mm']),ginocchio=list(x['ginocchio']),eventi=json.loads(str(d['eventi'])))
            if 'cucitura' in x: z['cucitura']=[float(v) for v in x['cucitura']]; z['cuc_bacino_mm']=float(x['cuc_bacino_mm'])
            if k.startswith(ARM): dd,t,l=lama_corpo(c); z['lama_mm']=int(1000*dd.min())
            o[k]=z
        json.dump(o,open(f'parte_{i}.json','w')); print(i,len(o))
