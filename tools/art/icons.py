# 真上から見た椀の絵（src/icon-src.png）から、アプリのアイコンと起動画面を作る
from PIL import Image, ImageDraw, ImageOps, ImageFilter
import glob,re,os
S='src/icon-src.png'; A=__file__.rsplit('/tools/',1)[0]+'/'; R=A+'android/app/src/main/res/'
im=Image.open(S).convert('RGB'); W=im.width; P=500
big=Image.new('RGB',(W+2*P,W+2*P)); 
for i in(-1,0,1):
    for j in(-1,0,1):
        t=im
        if i: t=ImageOps.mirror(t)
        if j: t=ImageOps.flip(t)
        big.paste(t,(P+i*W,P+j*W))
cx,cy=P+W*.5,P+W*.457; D=W*.72
def crop(frac,out):  # 椀の直径が絵の frac になる切り出し
    h=D/frac/2; return big.crop((int(cx-h),int(cy-h),int(cx+h),int(cy+h))).resize((out,out),Image.LANCZOS)
# 鏡写しの継ぎ目（木の端や薪）を、机の暗さでなじませる
def vig(i,k=.86):
    n=i.width; m=Image.new('L',(n,n),0); ImageDraw.Draw(m).ellipse((n*.5-n*k/2,n*.5-n*k/2,n*.5+n*k/2,n*.5+n*k/2),fill=255); m=m.filter(ImageFilter.GaussianBlur(n*.07)); return Image.composite(i,Image.new('RGB',i.size,'#2a1710'),m)
os.makedirs(A+'docs/store/play',exist_ok=True)
store=vig(crop(.84,1024),1.2); store.resize((512,512),Image.LANCZOS).save(A+'docs/store/play/icon-512.png')
bg=vig(crop(.6,864),.78)
for f in glob.glob(R+'mipmap-*/*.png'):
    n=Image.open(f).width; b=os.path.basename(f)
    if 'foreground' in b: Image.new('RGBA',(n,n),(0,0,0,0)).save(f)
    elif 'background' in b: bg.resize((n,n),Image.LANCZOS).save(f)
    else:
        m=Image.new('L',(512,512),0); d=ImageDraw.Draw(m); d.ellipse((8,8,504,504),fill=255) if 'round' in b else d.rounded_rectangle((8,8,504,504),96,fill=255)
        q=store.resize((512,512),Image.LANCZOS).convert('RGBA'); q.putalpha(m); q.resize((n,n),Image.LANCZOS).save(f)
c=crop(.94,1024); m=Image.new('L',(1024,1024),0); k=1024*.925/2; ImageDraw.Draw(m).ellipse((512-k,512-k,512+k,512+k),fill=255); c=c.convert('RGBA'); c.putalpha(m)
for f in glob.glob(R+'drawable*/splash.png'):
    w,h=Image.open(f).size; o=Image.new('RGB',(w,h),'#17202b'); s=int(min(w,h)*.42); q=c.resize((s,s),Image.LANCZOS); o.paste(q,((w-s)//2,(h-s)//2),q); o.save(f,optimize=True)
