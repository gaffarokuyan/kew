"""Bölüm başına kapak (1 Ocak 2027): ElevenLabs seedream-4.5 4K tabakalardan (3x3, 4x3, 2x2) kesildi; sunucunun yüzü mevcut kapaktan referansla aynı tutuldu."""
"""Tabakaları beyaz çizgilerden keser."""
import numpy as np
from PIL import Image
def spans(v):
    out=[];s=None
    for i,x in enumerate(v):
        if not x and s is None: s=i
        if x and s is not None: out.append((s,i)); s=None
    if s is not None: out.append((s,len(v)))
    return [a for a in out if a[1]-a[0]>150]
def cells(f):
    im=Image.open(f).convert('RGB'); a=np.asarray(im).min(2)
    r=[]
    for y0,y1 in spans((a>238).mean(1)>.97):
        for x0,x1 in spans((a[y0:y1]>238).mean(0)>.97): r.append(im.crop((x0+5,y0+5,x1-5,y1-5)))
    return r
if __name__=='__main__':
    for i in range(1,8): c=cells(f'/tmp/cov/s{i}.jpg'); print(i,len(c),[x.size for x in c])
C={i:cells(f'/tmp/cov/s{i}.jpg') for i in range(1,10)}; C[10]=[Image.open('/tmp/cov/s10.jpg').convert('RGB')]
print({k:len(v) for k,v in C.items()})
# bölüm: (tabaka, sıra, öznenin yatay yeri 0-1)
M={'eng-a1-02':(1,0,.46),'eng-a1-03':(1,1,.7),'eng-a1-04':(1,2,.75),'eng-a2-01':(1,3,.6),'eng-a2-02':(1,4,.72),'eng-a2-03':(1,5,.65),'eng-a2-04':(1,6,.7),
'eng-b1-02':(1,8,.72),'eng-b1-01':(1,7,.72),'eng-b1-03':(2,0,.4),'eng-b1-04':(2,1,.4),'eng-b2-01':(2,2,.45),'eng-b2-02':(2,3,.58),'eng-b2-03':(2,4,.5),
'eng-c1-01':(2,5,.5),'eng-c1-02':(2,6,.68),'eng-c1-03':(2,7,.5),'eng-c2-01':(2,8,.45),'eng-c2-02':(2,9,.35),'eng-c2-03':(2,10,.55),'eng-c2-04':(2,11,.6),
'deu-a1-02':(3,0,.68),'deu-a1-03':(3,1,.7),'deu-a1-04':(8,3,.58),'deu-a2-01':(3,3,.3),'deu-a2-02':(3,4,.7),'deu-a2-03':(8,0,.5),'deu-a2-04':(3,6,.5),'deu-b1-01':(3,7,.6),'deu-b1-02':(8,2,.55),'deu-b1-03':(8,1,.4),'deu-b1-04':(3,11,.5),
'kmr-b2-04':(10,0,.5),'kmr-c1-01':(4,1,.6),'kmr-c1-02':(4,2,.5),'kmr-c1-03':(4,3,.5),
'kmr-a2-02':(5,0,.6),'ckb-a1-02':(5,1,.6),'ckb-a2-02':(5,2,.5),'ckb-b2-01':(9,0,.5),
'ckb-a1-01':(9,1,.5),'ckb-b1-01':(6,1,.5),'kmr-a2-04':(6,2,.55),'ckb-a2-01':(6,3,.5),'ckb-a1-03':(6,4,.5),'kmr-a2-05':(9,2,.5),
'ckb-a2-03':(7,0,.5),'kmr-b2-01':(7,1,.5),'kmr-b2-02':(9,3,.5),'ckb-a1-04':(7,3,.5),'ckb-b2-02':(7,4,.5),'ckb-b1-02':(7,5,.5)}
os.makedirs('/tmp/cov/out',exist_ok=True)
for e,(s,i,x) in M.items():
    im=C[s][i]; w,h=im.size; cw=min(w,int(h*1.2)); l=int(min(max(0,x*w-cw/2),w-cw)); im=im.crop((l,0,l+cw,h)); im.thumbnail((1000,1000)); im.save(f'/tmp/cov/out/{e}.jpg',quality=84,optimize=True,progressive=True)
