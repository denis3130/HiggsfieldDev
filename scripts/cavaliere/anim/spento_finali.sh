cd ../cav
banco/turno.sh timeout 280 ../umano/v/bin/python anim/mosse_spento.py
anim/spento_giro.sh E_Idle:0,1,2,2.4,2.55,2.7,3.2,4 E_Guardia:0,.75,1.5,2.25,3 E_Walk E_Run E_Atk1:0,.3,.56,.72,.79,.85,.9,.98,1.1,1.36,1.62,1.95,2.4 E_Atk2:0,.3,.55,.62,.68,.77,.95,1.02,1.08,1.17,1.33,1.7,2.4 E_Atk3:0,.24,.48,.62,.74,.9,1.03,1.16,1.27,1.4,1.95,2.2,2.45,2.8 E_Hit:0,.05,.1,.16,.25,.35,.5,.8
anim/spento_giro.sh E_Stagger:0,.05,.1,.2,.34,.5,.65,.95,1.4,1.65,1.85,2.2 E_Dead:0,.12,.34,.62,1.2,1.6,1.75,1.88,1.97,2.07,2.3,3.2 E_Riposte:0,.45,.55,.62,.74,1.02,1.12,1.25,1.42,1.9 E_Rialza:0,.24,.47,.7,.95,1.3 E_StrafeL E_StrafeR E_WalkBack
echo FINITO
