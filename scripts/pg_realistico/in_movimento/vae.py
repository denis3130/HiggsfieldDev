import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import torch,time,re
from safetensors.torch import load_file
from diffusers import AutoencoderKLLTX2Video
from diffusers.loaders.single_file_utils import convert_ltx2_vae_to_diffusers
BF=torch.bfloat16
CV=dict(block_out_channels=(256,512,1024,1024),decoder_block_out_channels=(256,512,512,1024),layers_per_block=(4,6,4,2,2),decoder_layers_per_block=(4,6,4,2,2),spatio_temporal_scaling=(True,)*4,decoder_spatio_temporal_scaling=(True,)*4,decoder_inject_noise=(False,)*5,downsample_type=('spatial','temporal','spatiotemporal','spatiotemporal'),upsample_type=('spatiotemporal','spatiotemporal','temporal','spatial'),upsample_residual=(False,)*4,upsample_factor=(2,2,1,2),timestep_conditioning=False,patch_size=4,patch_size_t=1,encoder_causal=True,decoder_causal=False,encoder_spatial_padding_mode='zeros',decoder_spatial_padding_mode='zeros',spatial_compression_ratio=32,temporal_compression_ratio=8)
def carica(dt=BF):
    with torch.device('meta'): v=AutoencoderKLLTX2Video(**CV)
    sd=load_file(V+'/pesi/vae.safetensors'); sd=convert_ltx2_vae_to_diffusers(sd)
    # il decodificatore 2.5 ha un blocco in piu' di quello previsto dal convertitore
    extra={k:k for k in sd}
    for k in list(sd):
        m=re.match(r'decoder\.up_blocks\.(7|8)\.(.*)',k)
        if m: sd[('decoder.up_blocks.3.upsamplers.0.' if m[1]=='7' else 'decoder.up_blocks.3.')+m[2]]=sd.pop(k)
    return v,sd
if __name__=='__main__':
    v,sd=carica(); mine=v.state_dict(); 
    print('mancano',[k for k in mine if k not in sd][:20]); print('in piu',[k for k in sd if k not in mine][:20])
    print('forme diverse',[(k,tuple(sd[k].shape),tuple(mine[k].shape)) for k in mine if k in sd and sd[k].shape!=mine[k].shape][:20])
