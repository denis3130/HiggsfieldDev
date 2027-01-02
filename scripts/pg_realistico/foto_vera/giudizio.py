# giudizio.py FOTO CARTELLA : prepara quello che guardano i giudici (foto intera, come si vede sul telefono, ritagli ingranditi)
import sys,os; from PIL import Image
f,d=sys.argv[1:3]; os.makedirs(d,exist_ok=True); I=Image.open(f).convert('RGB'); W,H=I.size
I.resize((720,1080),Image.LANCZOS).save(d+'/0_come_sul_telefono.png'); I.resize((1365,2048),Image.LANCZOS).save(d+'/foto.png')
for n,(x0,y0,x1,y1),L in (('1_testa_e_spalle',(.36,.03,.68,.32),1400),('2_cima_e_frangia',(.42,.045,.61,.125),1500),('3_viso',(.445,.095,.59,.20),1400),('4_punte_dei_capelli_e_maglia',(.38,.19,.66,.32),1400),('5_busto_e_maniche',(.27,.20,.76,.47),1500),('6_mani_e_cinta',(.33,.40,.69,.51),1500),('7_jeans',(.32,.45,.74,.90),1500),('8_stivali_e_terreno',(.38,.84,.80,1),1500),('9_grano_a_sinistra',(0,.42,.38,1),1500),('10_sentiero_a_destra',(.62,.22,1,.95),1500),('11_cielo_e_orizzonte',(0,0,1,.27),1500)):
    c=I.crop((int(x0*W),int(y0*H),int(x1*W),int(y1*H))); k=L/max(c.size); c.resize((round(c.width*k),round(c.height*k)),Image.LANCZOS).save(f'{d}/{n}.png')
print(sorted(os.listdir(d)))
