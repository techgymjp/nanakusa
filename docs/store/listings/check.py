# python3 docs/store/listings/check.py : 文字数と決まりを確かめ、listings.json を作る
import json,re,glob,os
D=os.path.dirname(os.path.abspath(__file__)); out={}; bad=0
for f in sorted(glob.glob(D+'/*.txt')):
    l=os.path.basename(f)[:-4]; p=open(f,encoding='utf8').read().strip().split('\n---\n'); e=[]
    if len(p)!=3: print(l,'区切りが違う',len(p)); bad=1; continue
    t,s,b=[x.strip() for x in p]; n=[len(x.encode('utf-16-le'))//2 for x in(t,s,b)]
    if n[0]>30: e.append('題名')
    if n[1]>80: e.append('短い説明')
    if not 3300<=n[2]<=4000: e.append('詳しい説明')
    if re.search(r'[\U0001F000-\U0001FAFF]|No\.? ?1\b|無料|\bfree\b|gratis|gratuit|kostenlos|無料|免費|무료|бесплатн|miễn phí|ücretsiz|ฟรี|مجان|मुफ़्त|বিনামূল্যে|bure\b|இலவச',t+s+b,re.I): e.append('使えない言葉 '+re.search(r'[\U0001F000-\U0001FAFF]|No\.? ?1\b|無料|\bfree\b|gratis|gratuit|kostenlos|免費|무료|бесплатн|miễn phí|ücretsiz|ฟรี|مجان|मुफ़्त|বিনামূল্যে|bure\b|இலவச',t+s+b,re.I)[0])
    print(l,n,e or 'ok'); bad|=bool(e); out[l]={'title':t,'short':s,'full':b}
json.dump(out,open(D+'/listings.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
