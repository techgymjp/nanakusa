# 葉の写真（CC0）から、七草の葉の絵を組み立てる。根もとが左、先が右
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
S='src/'; O='out/'; rng=np.random.default_rng(5); W,H=768,384
def largest(m):
    m=nd.binary_opening(m,iterations=1); l,n=nd.label(m); 
    return l==1+np.argmax(nd.sum(m,l,range(1,n+1))) if n else m
def acg(n,box,rot):
    import glob; c=Image.open(glob.glob(S+f'z_{n}/*_Color.png')[0]).convert('RGB'); a=Image.open(glob.glob(S+f'z_{n}/*_Opacity.png')[0]); a=a.convert('L') if a.mode!='I;16' else Image.fromarray((np.array(a)/257).astype('uint8')); w,h=c.size; b=tuple(int(v) for v in(box[0]*w,box[1]*h,box[2]*w,box[3]*h)); return fin(np.array(c.crop(b)),np.array(a.crop(b).resize((b[2]-b[0],b[3]-b[1])))>128,rot)
def ph(n,box,rot,thr=34):
    c=Image.open(S+f'{n}__{n}_diff_1k.jpg').convert('RGB'); w,h=c.size; c=c.crop((int(box[0]*w),int(box[1]*h),int(box[2]*w),int(box[3]*h))); q=np.array(c); return fin(q,nd.gaussian_filter(q.max(2).astype(float),1)>thr,rot)
def fin(q,m,rot):
    m=nd.binary_fill_holes(largest(m)); idx=nd.distance_transform_edt(~nd.binary_erosion(m,iterations=2),return_indices=True)[1]; q=q[idx[0],idx[1]]; im=Image.fromarray(np.dstack([q,(np.clip((nd.gaussian_filter(m.astype(float),1.5)-.3)/.4,0,1)*255).astype('uint8')]),'RGBA'); im=im.rotate(rot,expand=True,resample=Image.BICUBIC); return im.crop(im.getchannel('A').point(lambda v:255*(v>90)).getbbox())
def grade(im,rgb,sat=1.,con=1.):
    q=np.array(im).astype(float); a=q[...,3]>128; L=q[...,:3]@[.3,.59,.11]; m=q[...,:3][a].mean(0); ml=L[a].mean(); r=np.array(rgb,float); hue=(q[...,:3]-L[...,None])-(m-ml); q[...,:3]=np.clip(r*(1+(L-ml)/ml*con)[...,None]+hue*.5*sat,0,255); return Image.fromarray(q.astype('uint8'),'RGBA')
cellimg=lambda:Image.new('RGBA',(W,H),(0,0,0,0))
def put(cv,im,x,y,l,w,ang,flip=False): # (x,y)=根もと、l=長さ、w=幅
    i=im.resize((max(2,int(l)),max(2,int(w))),Image.LANCZOS); i=i.transpose(Image.FLIP_TOP_BOTTOM) if flip else i; R=int(l+w)+4; t=Image.new('RGBA',(2*R,2*R),(0,0,0,0)); t.paste(i,(R,R-i.height//2)); t=t.rotate(-ang,resample=Image.BICUBIC); sh=Image.new('RGBA',t.size,(10,25,4,255)); sh.putalpha(t.getchannel('A').filter(ImageFilter.GaussianBlur(4)).point(lambda v:int(v*.35)))
    f=Image.new('RGBA',cv.size,(0,0,0,0)); f.paste(sh,(int(x-R)+3,int(y-R)+5)); base=cv.getchannel('A'); f.putalpha(Image.fromarray(np.minimum(np.array(f.getchannel('A')),np.array(base)))); cv.alpha_composite(f); g=Image.new('RGBA',cv.size,(0,0,0,0)); g.paste(t,(int(x-R),int(y-R))); cv.alpha_composite(g)
def stem(cv,pts,w0,w1,c):
    s=3; big=Image.new('RGBA',(W*s,H*s),(0,0,0,0)); d=ImageDraw.Draw(big); P=np.array(pts,float); t=np.linspace(0,1,len(P)); tt=np.linspace(0,1,260); X=np.interp(tt,t,P[:,0]); Y=np.interp(tt,t,P[:,1]); Y=nd.gaussian_filter1d(Y,14)
    for k in range(-5,6):
        v=1-.38*(k/5)**2+(.1 if k==-2 else 0); cc=tuple(int(min(255,q*v)) for q in c)+(255,)
        for i in range(259):
            w=np.interp(tt[i],[0,1],[w0,w1]); d.line([(X[i]*s,(Y[i]+k/5*w/2)*s),(X[i+1]*s,(Y[i+1]+k/5*w/2)*s)],fill=cc,width=max(2,int(w*s/5)+2))
    cv.alpha_composite(big.resize((W,H),Image.LANCZOS))
def straight(im,turn=0): # 曲がった葉を、中心の線でまっすぐに直す
    im=im.rotate(turn,expand=True,resample=Image.BICUBIC); q=np.array(im); a=q[...,3]>128; xs=np.where(a.sum(0)>2)[0]; q=q[:,xs[0]:xs[-1]+1]; a=a[:,xs[0]:xs[-1]+1]; Y=np.arange(a.shape[0])[:,None]; c=(a*Y).sum(0)/np.maximum(1,a.sum(0)); c=nd.gaussian_filter1d(c,a.shape[1]*.06,mode='nearest'); h=a.shape[0]; o=np.zeros_like(q)
    for x in range(q.shape[1]): o[:,x]=np.roll(q[:,x],int(round(h/2-c[x])),0)
    im=Image.fromarray(o,'RGBA'); return im.crop(im.getchannel('A').point(lambda v:255*(v>90)).getbbox())
def clean(im,lo=.74): # しみと影を明るくする
    q=np.array(im).astype(float); a=q[...,3]>128; L=q[...,:3].mean(2); ml=nd.gaussian_filter(np.where(a,L,L[a].mean()),18); k=np.maximum(1,lo*max(ml.mean(),1)/np.maximum(L,1)); q[...,:3]=np.clip(q[...,:3]*k[...,None],0,255); return Image.fromarray(q.astype('uint8'),'RGBA')
L26=[acg('LeafSet026',(i%3/3,i//3/2,(i%3+1)/3,(i//3+1)/2),0) for i in range(6)]; L20=[acg('LeafSet020',(i/5,0,(i+1)/5,1),-90) for i in range(5)]; L24=[acg('LeafSet024',(i%3/3,i//3/3,(i%3+1)/3,(i//3+1)/3),-90) for i in range(6)]; L22=[acg('LeafSet022',(i%3/3,i//3/2,(i%3+1)/3,(i//3+1)/2),-90) for i in (1,2,4,5)]
dan=clean(straight(ph('dandelion_01',(.2,.2,.4,.765),100),22)); dan=dan.crop((int(dan.width*.13),0,dan.width,dan.height)); dan=dan.crop(dan.getchannel('A').point(lambda v:255*(v>90)).getbbox()); net=ph('nettle_plant',(.36,.61,.6,.87),-90)
C=[]; c=cellimg(); gr=(108,160,58); sc=(150,186,98)   # せり
stem(c,[(0,192),(300,190),(620,192)],13,6,sc); nt=[grade(net,(92,150,48),1,1.1),grade(net,(104,164,56),1,1.1)]
for x,l in((190,190),(365,185),(520,140)):
    for s in(-1,1):
        a=s*58; ex=x+np.cos(np.radians(a))*l*.33; ey=192+np.sin(np.radians(a))*l*.33; stem(c,[(x,192),((x+ex)/2,(192+ey)/2),(ex,ey)],6,4,sc); put(c,nt[s>0],ex,ey,l*.72,l*.44,a*.9,s<0)
        if x<500: put(c,nt[s<0],ex,ey,l*.6,l*.36,a*.08,s>0)
put(c,nt[0],590,192,175,105,0); C.append(c)
c=cellimg(); put(c,grade(dan,(92,142,54),1,1.1),0,192,764,262,0); C.append(c)   # なずな
c=cellimg(); stem(c,[(0,192),(300,188),(700,192)],15,9,(178,188,146)); gg=[grade(q,(158,172,128),.3,.55) for q in(L20[0],L20[4],L22[1],L22[2])]   # ごぎょう
for i in range(15): put(c,gg[i%4],26+i*43,192+(4 if i%2 else -4),rng.uniform(165,205),rng.uniform(40,54),(1 if i%2 else -1)*rng.uniform(26,44),i%3==0)
fl=Image.open(S+'dandelion_01__dandelion_01_diff_1k.jpg').convert('RGB').crop((590,20,790,240)); q=np.array(fl)
for i in range(34):
    r=int(rng.uniform(11,19)); x,y=700+rng.normal(0,24),192+rng.normal(0,30); k=fl.crop((60,70,140,150)).resize((2*r,2*r)); k=Image.fromarray(np.clip(np.array(k)*.35+np.array([150,128,46.])*rng.uniform(.85,1.12),0,255).astype('uint8')); m=Image.new('L',(2*r,2*r),0); ImageDraw.Draw(m).ellipse((1,1,2*r-2,2*r-2),fill=255); k.putalpha(m.filter(ImageFilter.GaussianBlur(.8))); z=cellimg(); z.paste(k,(int(x-r),int(y-r))); c.alpha_composite(z)
C.append(c)
c=cellimg(); stem(c,[(0,192),(240,184),(500,200),(720,190)],10,6,(160,196,104)); hk=[grade(q,(104,166,58),.6,1.0) for q in L22]   # はこべら
for i in range(10):
    for s in(-1,1): put(c,hk[(i*2+(s>0))%4],50+i*66,192,rng.uniform(112,140)*(1-.03*i),rng.uniform(58,72)*(1-.03*i),s*rng.uniform(44,60),s>0)
put(c,hk[1],675,192,92,46,4)
for x,y in((585,128),(690,232),(420,262)):
    z=Image.new('RGBA',(W*2,H*2),(0,0,0,0)); d=ImageDraw.Draw(z)
    for i in range(10): a=i*.628; u=np.array([np.cos(a),np.sin(a)]); n=np.array([-u[1],u[0]]); p=np.array([x,y])*2.; d.polygon([tuple(p+u*6),tuple(p+u*26+n*8),tuple(p+u*36),tuple(p+u*26-n*8)],fill=(250,250,244,255) if i%2 else (232,235,226,255))
    d.ellipse((x*2-7,y*2-7,x*2+7,y*2+7),fill=(196,206,120,255)); c.alpha_composite(z.resize((W,H),Image.LANCZOS))
C.append(c)
c=cellimg(); put(c,grade(L26[4],(106,160,60),1,1.1),0,192,764,300,0); C.append(c)   # ほとけのざ
c=cellimg(); put(c,grade(clean(straight(L20[3],0),.8),(84,140,50),1,1.5),0,192,766,350,0); C.append(c)   # すずな
c=cellimg(); put(c,grade(clean(L26[3]),(72,126,44),1,1.2),0,192,766,330,0); C.append(c)   # すずしろ
n=rng.normal(0,1,(H,W)); k=nd.gaussian_filter(n,(1.2,26)); k/=k.std(); fine=nd.gaussian_filter(n,.8); fine/=fine.std(); q=np.zeros((H,W,4)); q[...,3]=255; root=np.array([246,242,229.]); q[...,:3]=root+k[...,None]*[2.4,3,4.4]+fine[...,None]*1.2   # 根の肌（横に細い筋と、ひげ根のあと）と茎
for _ in range(26): x,y=rng.uniform(8,372),rng.uniform(5,378); l=rng.uniform(6,26); q[int(y):int(y)+2,int(x):int(x+l),:3]*=[.9,.87,.78]
ks=nd.gaussian_filter(n,(1,60)); ks/=ks.std(); q[:,384:,:3]=np.array([165,200,112.])+ks[:,384:,None]*[13,10,14]+fine[:,384:,None]*2; C.append(Image.fromarray(np.clip(q,0,255).astype('uint8'),'RGBA'))
A=np.zeros((H*4,W*2,4),'uint8')
for i,c in enumerate(C):
    q=np.array(c); a=q[...,3]>200; idx=nd.distance_transform_edt(~a,return_indices=True)[1]; q[...,:3]=q[...,:3][idx[0],idx[1]]; A[i//2*H:(i//2+1)*H,i%2*W:(i%2+1)*W]=q
def normal(L,k,s): h=nd.gaussian_filter(L,.9)-nd.gaussian_filter(L,11)*.85; gx=nd.sobel(h,1)*k; gy=nd.sobel(h,0)*k; l=1/np.sqrt(gx*gx+gy*gy+1); return (-gx*l*.5+.5)*255,(-gy*l*.5+.5)*255
L=A[...,:3]@[.3,.59,.11]; nx,ny=normal(L,.018,1); Image.fromarray(A[...,:3]).save(O+'leaf.jpg',quality=80); Image.fromarray(np.dstack([nx,ny,ny*0+255]).clip(0,255).astype('uint8')).resize((W,H*2),Image.LANCZOS).save(O+'leaf-n.jpg',quality=78); Image.fromarray(A[...,3]).save(O+'leaf-a.jpg',quality=70)
v=Image.new('RGB',(W*2,H*4),(120,90,60)); v.paste(Image.fromarray(A[...,:3]),(0,0),Image.fromarray(A[...,3])); v.save(O+'leafview.jpg')
# 刻んだ葉：写真から切り出した8つのかけら。明るさだけ残し、色はゲーム側で掛ける
B=256; bits=np.zeros((B*2,B*4,3),'uint8'); src=[L26[3],L26[5],L20[3],L24[0],L22[2],L24[4],L26[1],L20[4]]
for i,s in enumerate(src):
    q=np.array(s).astype(float); a=q[...,3]>200; h,w=a.shape; z=min(h,w)*rng.uniform(.62,.85); cx,cy=w*rng.uniform(.5,.68),h*rng.uniform(.3,.7); im=s.crop((int(cx-z/2),int(cy-z/2),int(cx+z/2),int(cy+z/2))).resize((B,B),Image.LANCZOS); q=np.array(im).astype(float); L=q[...,:3]@[.3,.59,.11]; m=Image.new('L',(B*2,B*2),0); d=ImageDraw.Draw(m); P=[]
    for j in range(14):   # まっすぐな切り口と、ぎざぎざのふち
        t=j/14*6.283; r=B*(.93+rng.uniform(-.13,.05)); sx,sy=np.cos(t),np.sin(t); f=1/max(abs(sx)**1,abs(sy)*1.15) if j%7 in(0,1,2) else 1; P.append((B+sx*r*min(f,1.15)*.95,B+sy*r*min(f,1.15)*.95))
    d.polygon(P,fill=255); m=np.array(m.resize((B,B),Image.LANCZOS))*np.clip((nd.gaussian_filter(q[...,3],2)/255-.3)/.4,0,1); ml=L[m>128].mean(); L=np.clip(205*(L/ml)**1.25,60,255); 
    idx=nd.distance_transform_edt(m<160,return_indices=True)[1]; L=L[idx[0],idx[1]]; e=nd.distance_transform_edt(m>128); L=L*(1-.28*np.exp(-e/3.)); bits[i//4*B:(i//4+1)*B,i%4*B:(i%4+1)*B]=np.dstack([L,m,L]).astype('uint8')
Image.fromarray(bits).save(O+'bits.jpg',quality=82,subsampling=0); w=Image.new('RGB',(B*4,B*2),(240,235,215)); w.paste(Image.fromarray((bits[...,:1]/255.*[95,165,60]).clip(0,255).astype('uint8')),(0,0),Image.fromarray(bits[...,1])); w.save(O+'bitsview.jpg')
