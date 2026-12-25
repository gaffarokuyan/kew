import json,sys,subprocess,os
G={v:k for k,v in json.load(open('gens.json')).items()}
for f in sys.argv[1:]:
    for g in json.load(open(f))['generations']:
        if g['status']!='completed': continue
        cid=G.get(g['generation_id']); p=f'raw/{cid}.mp3'
        if cid is None or os.path.exists(p): continue
        subprocess.run(['curl','-s','-o',p,g['preview_url']],check=True); print('got',cid)
