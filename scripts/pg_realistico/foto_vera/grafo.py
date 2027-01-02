# grafo.py : alleggerisce l'attenzione di un trasformatore OpenVINO. Di serie ogni strato tiene in memoria una tabella (parole x parole x teste):
# a 832x1248 sono piu' di 5 GB. Qui le domande si dividono in K gruppi fatti uno dopo l'altro: stesso risultato, memoria divisa per K.
# La maschera serve solo se ci sono posti vuoti: con misure a multipli di 32 pezzi non ce ne sono e si toglie.
import openvino as ov
from openvino import opset13 as op
def snello(m,K=8,via_maschera=True):
    n=c=0
    for o in list(m.get_ordered_ops()):
        if o.get_type_name()!='ScaledDotProductAttention': continue
        q,k,v=[o.input_value(i) for i in range(3)]; mk=o.input_value(3) if o.get_input_size()>3 and not via_maschera else None; c+=o.get_input_size()>3
        P=op.split(q,op.constant(2,ov.Type.i64),K).outputs(); R=[op.scaled_dot_product_attention(p,k,v,mk) if mk is not None else op.scaled_dot_product_attention(p,k,v) for p in P]
        y=op.concat([r.output(0) for r in R],2); o.output(0).replace(y.output(0)); y.output(0).set_names(o.output(0).get_names()); n+=1
    m.validate_nodes_and_infer_types(); return n,c
