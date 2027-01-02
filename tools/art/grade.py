# 描いた米の明るさをそろえ、webp にする
import sys, numpy as np
from PIL import Image
T=__file__.rsplit('/tools/',1)[0]+'/assets/tex/'; O='out/'
def go(pre,k,res):
    c=np.array(Image.open(f'{O}{pre}{k}_c.png').convert('RGB')).astype(float); n=Image.open(f'{O}{pre}{k}_n.png').convert('RGB'); L=c.mean(2); lo,hi=np.percentile(L,[8,99.3]); t=((L-lo)/(hi-lo)).clip(-.25,1.05)
    A,B=(np.array([210,198,168.]),np.array([255,253,247.])) if k else (np.array([196,182,146.]),np.array([250,246,234.]))
    q=A+(B-A)*t[...,None]+(c-L[...,None]-(c-L[...,None]).mean((0,1)))*.5; Image.fromarray(q.clip(0,255).astype('uint8')).resize((res,res),Image.LANCZOS).save(f'{T}rice{k}.webp',quality=80); n.resize((res,res),Image.LANCZOS).save(f'{T}rice{k}-n.webp',quality=84)
pre=sys.argv[1]; go(pre,1,1024); go(pre,0,768)
for a,q in(('leaf',80),('leaf-a',60),('leaf-n',76),('bits',82)): Image.open(O+a+'.jpg').save(T+a+'.webp',quality=q)
S='src/'; Image.open(S+'withered_grass__withered_grass_diff_1k.jpg').resize((512,512),Image.LANCZOS).save(T+'grass.webp',quality=72); Image.open(S+'withered_grass__withered_grass_nor_gl_1k.jpg').resize((512,512),Image.LANCZOS).save(T+'grass-n.webp',quality=70); Image.open(S+'snow_02__snow_02_nor_gl_1k.jpg').resize((512,512),Image.LANCZOS).save(T+'snow-n.webp',quality=76)
