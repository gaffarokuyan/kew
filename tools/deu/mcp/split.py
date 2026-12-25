"""split.py <chunk_id> <mp3>: cut a batch take into one clip per item.
Primary: silence gaps (blank-line pauses). Verify each clip with whisper (de)."""
import json,sys,os,re,subprocess,hashlib,difflib,numpy as np
cid=int(sys.argv[1]); src=sys.argv[2]
C=json.load(open('chunks.json'))[cid]; items=C['items']; v=C['voice']
OUT='/home/claude/kew_kt/assets/audio_de'; os.makedirs(OUT,exist_ok=True)
wav=f'/tmp/c{cid}.wav'
subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-ar','16000','-ac','1',wav],check=True)
a=np.frombuffer(open(wav,'rb').read()[44:],dtype='int16').astype('float32')/32768
sr=16000; hop=160
w44=wav+'.44.wav'; subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-ar','44100','-ac','1',w44],check=True)
A44=np.frombuffer(open(w44,'rb').read()[44:],dtype='int16')
e=np.sqrt(np.convolve(a*a,np.ones(400)/400,'same')[::hop]+1e-12); db=20*np.log10(e)
sil=db< max(-45, np.percentile(db,15)+6)
# gaps: runs of silence >= minlen frames
def gaps(minlen):
    g=[];i=0;n=len(sil)
    while i<n:
        if sil[i]:
            j=i
            while j<n and sil[j]: j+=1
            if j-i>=minlen and i>0 and j<n: g.append((i,j))
            i=j
        else: i+=1
    return g
need=len(items)-1
from faster_whisper import WhisperModel
m=WhisperModel('small',device='cpu',compute_type='int8')
def norm(s): return re.sub(r"[^a-zäöüß0-9 ]","",s.lower()).split()
hw=[]
for sg in m.transcribe(a,language='de',beam_size=5,word_timestamps=True,condition_on_previous_text=False)[0]:
    for w in sg.words:
        for tok in norm(w.word) or ['_']: hw.append((tok,w.start,w.end))
ex=[(tok,k) for k,(t,_) in enumerate(items) for tok in (norm(t) or ['_'])]
A_=[x[0] for x in ex]; B_=[x[0] for x in hw]
mp=[None]*len(ex)
for op,i1,i2,j1,j2 in difflib.SequenceMatcher(None,A_,B_,autojunk=False).get_opcodes():
    if op=='equal':
        for d in range(i2-i1): mp[i1+d]=(hw[j1+d][1],hw[j1+d][2])
    elif op=='replace':
        t0_,t1_=hw[j1][1],hw[j2-1][2]
        for d in range(i2-i1):
            f0=d/(i2-i1); f1=(d+1)/(i2-i1); mp[i1+d]=(t0_+f0*(t1_-t0_),t0_+f1*(t1_-t0_))
st=[None]*len(items); en=[None]*len(items)
for (tok,k),tm in zip(ex,mp):
    if tm is None: continue
    if st[k] is None: st[k]=tm[0]
    en[k]=tm[1]
cand=gaps(8); G=[((s_+e_)/2*hop/sr,s_*hop/sr,e_*hop/sr) for s_,e_ in cand]
best=[];last=0
for k in range(need):
    lo=en[k] if en[k] is not None else None; hi=st[k+1] if st[k+1] is not None else None
    if lo is None: lo=hi-1.5 if hi else last
    if hi is None: hi=lo+1.5
    if hi<lo: lo,hi=hi,lo
    opts=[g for g in G if g[0]>last and g[2]>=lo-0.25 and g[1]<=hi+0.25]
    if opts: g=max(opts,key=lambda g:g[2]-g[1]); c=g[0]
    else: c=max(last+0.05,(lo+hi)/2)
    best.append(c); last=c
cuts=[0]+[int(c*sr) for c in best]+[len(a)]
for k in range(1,len(cuts)-1):
    if (cuts[k+1]-cuts[k])<0.3*sr or (cuts[k]-cuts[k-1])<0.3*sr:
        lo,hi=cuts[k-1],cuts[k+1]
        inner=[g for g in cand if g[0]*hop>lo+0.25*sr and g[1]*hop<hi-0.25*sr]
        if inner:
            g=max(inner,key=lambda g:g[1]-g[0]); cuts[k]=((g[0]+g[1])//2)*hop
rep=[]
for k,(t,c) in enumerate(items):
    s0,s1=cuts[k],cuts[k+1]
    seg=a[s0:s1]
    # trim to speech +/- 80ms
    fr=np.where(~sil[s0//hop:s1//hop])[0]
    if len(fr): s0,s1=max(s0,s0+fr[0]*hop-1300),min(s1,s0+fr[-1]*hop+2200)
    seg=a[s0:s1]; seg44=A44[int(s0*44100/16000):int(s1*44100/16000)]
    t0s,t1s=s0/sr,s1/sr
    heard=' '.join(tok for tok,a_,b_ in hw if a_>=t0s-0.05 and b_<=t1s+0.05)
    sc=difflib.SequenceMatcher(None,norm(t),norm(heard)).ratio()
    fn=hashlib.md5(f"{v}|{t}".encode()).hexdigest()[:12]+'.mp3'
    tmp=f'/tmp/seg{cid}.raw'; seg44.tofile(tmp)
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar','44100','-ac','1','-i',tmp,'-af','afade=t=in:d=0.01,areverse,afade=t=in:d=0.03,areverse','-ar','44100','-b:a','64k',os.path.join(OUT,fn)],check=True)
    rep.append({'chunk':cid,'k':k,'text':t,'who':c,'heard':heard.strip(),'score':round(sc,2),'file':fn,'dur':round(len(seg)/sr,2)})
json.dump(rep,open(f'rep_{cid}.json','w'),ensure_ascii=False,indent=0)
bad=[r for r in rep if r['score']<0.7]
print(f'chunk {cid}: {len(rep)} clips, weak {len(bad)}')
for r in bad[:8]: print('  ',r['score'],r['text'],'=>',r['heard'])
