import json,re,os,hashlib
os.environ['EL_KEY']='/dev/null'; os.environ['NARR']='pMrwpTuGOma7Nubxs5jo'
g={'__file__':'/home/claude/kew_kt/tools/deu/voice.py','__name__':'x'}
src=open(g['__file__']).read().split('if __name__')[0]
src=re.sub(r'CAST = \{.*?\}', 'CAST = '+json.dumps({"Lena":"pMrwpTuGOma7Nubxs5jo","Max":"aTTiK3YzK3dXETpuDE2h","Azad":"IWm8DnJ4NGjFI7QAM5lM","Herr Weber":"gGjaVIGkCSfKUIBYtNT2","Kellner":"FTNCalFNG5bRnkkaP5Ug","Frau Schmidt":"rKiu7lQ4c5P3az3745s3","Ärztin":"lzvBSKYbNWDD0a6BaJSK","Rojda":"5XpnZmJA35ZNSAZfsjaz"},ensure_ascii=False), src, flags=re.S)
exec(src,g); jobs=g['jobs']
by={}
for v,t,c in jobs: by.setdefault(v,[]).append((t,c))
chunks=[]
for v,items in by.items():
    cur=[];n=0
    for t,c in items:
        cur.append((t,c)); n+=len(t)+3
        if n>1100: chunks.append({'voice':v,'items':cur}); cur=[];n=0
    if cur: chunks.append({'voice':v,'items':cur})
def say(t): return t if re.search(r'[.!?…]$',t) else t+'.'
for i,c in enumerate(chunks):
    c['id']=i; c['prompt']='\n\n'.join(say(t) for t,_ in c['items'])
json.dump(chunks,open('chunks.json','w'),ensure_ascii=False,indent=0)
print(len(jobs),'items',len(chunks),'chunks', sum(len(c['prompt']) for c in chunks),'chars')
from collections import Counter; print(Counter(c['voice'] for c in chunks))
