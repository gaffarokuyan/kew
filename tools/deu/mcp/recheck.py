import json,sys,glob,re,difflib,subprocess,numpy as np
from faster_whisper import WhisperModel
m=WhisperModel('medium',device='cpu',compute_type='int8')
def norm(s): return re.sub(r"[^a-zäöüß0-9 ]","",s.lower()).split()
for f in sys.argv[1:]:
    rep=json.load(open(f)); ch=0
    for r in rep:
        if r['score']>=0.7: continue
        wav='/tmp/rc.wav'; subprocess.run(['ffmpeg','-v','error','-y','-i','/home/claude/kew_kt/assets/audio_de/'+r['file'],'-ar','16000','-ac','1',wav])
        a=np.frombuffer(open(wav,'rb').read()[44:],dtype='int16').astype('float32')/32768
        h=' '.join(x.text for x in m.transcribe(np.pad(a,8000),language='de',beam_size=5,initial_prompt='Deutsche Wörter.')[0]).strip()
        sc=difflib.SequenceMatcher(None,norm(r['text']),norm(h)).ratio()
        if sc>r['score']: r['score']=round(sc,2); r['heard2']=h; ch+=1
    json.dump(rep,open(f,'w'),ensure_ascii=False,indent=0)
    w=[r for r in rep if r['score']<0.7]
    print(f,'improved',ch,'still weak',len(w),[ (r['text'],r.get('heard2',r['heard'])) for r in w][:12])
