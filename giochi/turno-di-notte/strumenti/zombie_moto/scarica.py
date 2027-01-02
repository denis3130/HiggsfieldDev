#!/usr/bin/env python3
"""Scarica le registrazioni usate da clip.py e vivi.py in $ZM_MATERIALI/glb (predefinito /opt/asset/zombie_moto/glb): solo scheletri, circa 30 MB. Quelle che ci sono gia' non si riscaricano.
  python scarica.py [nome …]"""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

DOVE = os.path.join(os.environ.get('ZM_MATERIALI', '/opt/asset/zombie_moto/'), 'glb')
SITO = 'https://huggingface.co/datasets/codepawl/'
STILI = ('Zombie_FR Zombie_ID Zombie_BW Drunk_FW Drunk_FR DragLeftLeg_FW LimpRight_FR BentForward_FR BentForward_ID Stiff_FR Angry_FR WildArms_FR Roadrunner_FR Dinosaur_FR Dinosaur_ID Depressed_ID '
         'Swat_ID Swat_FW Swat_BW Swat_SW Swat_FR Swat_BR Swat_SR LawnMower_ID LawnMower_FW LawnMower_FR LawnMower_BW Crouched_ID').split()  # 100STYLE, CC BY 4.0 (le ultime: le persone vive di «Codice rosso», vivi.py)
CMU = ['09_01-run', '09_08-run', '16_45-run-jog', '35_22-run-jog', '22_12-a-stumbles-into-b-2-subjects-subject-a', '30_22-tyrannosaurus-rex-human-subject', '32_14-bear-human-subject', '54_02-bear-human-subject', '104_13-stumblewalk',
       '105_15-clumsywalk', '105_26-hurtstomachwalk', '120_22-zombie', '127_07-run', '137_15-drunk-wait', '140_01-get-up-face-down',
       '82_05-sitting-on-ground-relaxing', '23_03-a-sits-holds-face-in-hands-b-kneels-comforts-a-2', '140_08-get-up-from-ground-laying-on-back', '76_11-quick-large-steps-backwards', '76_09-walking-backwards', '83_33-sidestep-to-right-then-back-to-left']  # mocap.cs.cmu.edu

FILE = {s: f'{SITO}100style-glb/resolve/main/skeleton/{s}/{s}_skeleton.glb' for s in STILI} | {'cmu_' + c.split('-')[0]: f'{SITO}cmu-mocap-glb/resolve/main/skeleton/{c}/{c}_skeleton.glb' for c in CMU}


def prendi(nome):
    f = os.path.join(DOVE, nome + '.glb')
    if os.path.exists(f): return f'{nome}: c\'e\' gia\''
    esito = subprocess.run(['curl', '-sSLf', '-m', '300', '--retry', '4', '--retry-delay', '20', '-o', f + '.parte', FILE[nome]], capture_output=True, text=True)
    if esito.returncode: return f'{nome}: NON scaricato, {esito.stderr.strip()}'
    os.rename(f + '.parte', f); return f'{nome}: {os.path.getsize(f) / 1e6:.1f} MB'


if __name__ == '__main__':
    os.makedirs(DOVE, exist_ok=True)
    with ThreadPoolExecutor(3) as gruppo: print('\n'.join(gruppo.map(prendi, sys.argv[1:] or FILE)))
