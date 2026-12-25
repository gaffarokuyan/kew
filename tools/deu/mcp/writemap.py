import json,os,hashlib
C=json.load(open('chunks.json')); OUT='/home/claude/kew_kt/assets/audio_de'
plain={};story={}
for c in C:
    for t,who in c['items']:
        fn=hashlib.md5(f"{c['voice']}|{t}".encode()).hexdigest()[:12]+'.mp3'
        if not os.path.exists(os.path.join(OUT,fn)): continue
        if who: story[f'{who}|{t}']=fn
        else: plain[t]=fn
L=["// ÜRETİLMİŞ: deu_voice (ElevenLabs eleven_v4, MCP; anlatıcı Lea Brandt). Almanca kurs sesleri.","/* eslint-disable */","export const AUDIO_DE: Record<string, number> = {"]
L+=[f'  {json.dumps(k,ensure_ascii=False)}: require("../../assets/audio_de/{v}"),' for k,v in sorted(plain.items())]
L+=["};","export const AUDIO_DE_STORY: Record<string, number> = {"]
L+=[f'  {json.dumps(k,ensure_ascii=False)}: require("../../assets/audio_de/{v}"),' for k,v in sorted(story.items())]
L+=["};"]
open('/home/claude/kew_kt/src/content/audioMap_deu.ts','w').write('\n'.join(L)+'\n')
print('plain',len(plain),'story',len(story))
