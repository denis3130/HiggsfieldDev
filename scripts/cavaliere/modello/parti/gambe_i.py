import sys; sys.path[:0]=['.','parti']
import parti_io as IO, vedi
r=vedi.incastri(IO.leggi('gambe'),(None,'cammina','corsa','scatto','affondo','accovacciato','capriola','capriola2','morte','a_terra'))
print(r if r is not None else '')
