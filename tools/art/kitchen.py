# 窓の外の雪景色（写真）、薪の木肌（写真）、泡（大小の泡を詰めた計算の絵）
import numpy as np
from PIL import Image, ImageEnhance
S='src/'; T=__file__.rsplit('/tools/',1)[0]+'/assets/tex/'
im=Image.open(S+'st.png').convert('RGB'); W,H=im.size
im.crop((int(W*.655),int(H*.325),int(W*.655)+int(H*.36),int(H*.325)+int(H*.266))).resize((768,567),Image.LANCZOS).save(T+'window.webp',quality=78)
b=Image.open(S+'sakura_bark.jpg').convert('RGB').resize((384,384),Image.LANCZOS); b.save(T+'bark.webp',quality=70)
# 泡：小さいものほど多い。重なった所は、手前（高い方）が見える
N=768; rng=np.random.default_rng(4); z=np.zeros((N,N)); rim=np.zeros((N,N)); big=np.zeros((N,N)); Y,X=np.mgrid[0:N,0:N]
def put(x,y,r,top):
    R=int(r)+2; ix=np.arange(int(x)-R,int(x)+R+1); iy=np.arange(int(y)-R,int(y)+R+1); gx,gy=np.meshgrid(ix,iy); d=np.hypot(gx-x,gy-y)/r; h=np.where(d<1,np.sqrt(np.clip(1-d*d,0,1))*r*top,0); a=np.ix_(iy%N,ix%N); m=h>z[a]; z[a]=np.where(m,h,z[a]); rim[a]=np.where(m,np.clip(d,0,1)**6,rim[a]); big[a]=np.where(m,np.clip((r-5)/22,0,1),big[a])
for n,lo,hi in((26000,1.6,3.2),(5200,3,6),(700,6,11),(90,11,20),(16,20,32)):
    for _ in range(n): r=lo+(hi-lo)*rng.random()**2.2; put(rng.random()*N,rng.random()*N,r,.9 if r<11 else .62)
gx=(np.roll(z,-1,1)-np.roll(z,1,1))/2; gy=(np.roll(z,-1,0)-np.roll(z,1,0))/2; k=.75; n=np.dstack([-gx*k,gy*k,np.ones_like(z)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
Image.fromarray(((n*.5+.5)*255).astype('uint8')).resize((512,512),Image.LANCZOS).save(T+'foam-n.webp',quality=78)
base=np.array([250,246,236.]); deep=np.array([205,193,166.]); t=np.clip(rim*.5+big*.34*(1-rim)+(z<1.2)*.35,0,1)[...,None]
Image.fromarray((base*(1-t)+deep*t).clip(0,255).astype('uint8')).resize((512,512),Image.LANCZOS).save(T+'foam.webp',quality=74)
