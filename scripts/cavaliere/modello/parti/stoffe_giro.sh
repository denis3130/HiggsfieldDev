#!/bin/bash
# stoffe_giro.sh <prefisso> [foto|film|tutto] [lato]: ricostruisce la bozza, la monta e scatta
cd ../cav/modello; set -e
../banco/turno.sh ../../umano/v/bin/python parti/stoffe_nuove.py 2>&1 | tail -4 | cut -c1-600
../banco/turno.sh ../../umano/v/bin/python parti/stoffe_monta.py lato=${3:-1024} 2>&1 | grep -v "mosse\|errore\|gioco/assets\|immagini" | tail -9 | cut -c1-500
[ "$2" = niente ] || { bash parti/stoffe_banco.sh $1 bozza_sarto ${2:-foto} 2>&1 | grep -v "^errori 0" | grep -i err || true; }
true
