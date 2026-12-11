"""(Superseded: the user chose Rojda, Soranî setting, Arabic script; files from /tmp/slav/rojda were put in place.) Kurmancî short i is nearly silent: "Silav" must sound like "Slav". Re-voice every lesson clip with silav in it,
giving Ülgen the spelling "Slav" (the app still shows "Silav"). eleven_v4, seed 11, no tags (v4 rule)."""
import json, os, re, shutil, subprocess, sys
sys.argv = [sys.argv[0]]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "dialog.py")).read().split("SRC = ")[0])
A = "/home/claude/kew/assets/audio/"; BK = "/home/claude/kew/arsiv/ses-eski/slav-oncesi/"; T = "/tmp/slav/"
os.makedirs(BK, exist_ok=True)
ULGEN = "9UoAU5im7Rl44J2IvBHU"
TRIM = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1,areverse"
amap = open("/home/claude/kew/src/content/audioMap.ts").read()
items = {}
for t, f in re.findall(r'"((?:[^"\\]|\\.)*)":\s*require\("\.\./\.\./assets/audio/([^"]+)\.mp3"\)', amap):
    if re.search(r"\bsilav", t, re.I): items.setdefault(f, t)
for f, t in items.items():
    spoken = re.sub(r"\b([Ss])ilav", lambda m: m.group(1) + "lav", t.strip()); spoken = spoken[0].upper() + spoken[1:]
    if not re.search(r"[.!?…]$", spoken): spoken += "."
    p = tts(spoken, ULGEN, 0.5, T + f + ".mp3"); said = stt(p)
    if not os.path.exists(BK + f + ".mp3"): shutil.copy(A + f + ".mp3", BK + f + ".mp3")
    w = T + f + ".wav"; ff("-i", p, "-af", TRIM + ",adelay=60,apad=pad_dur=0.12,loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "44100", w)
    ff("-i", w, "-ac", "1", "-ar", "44100", "-b:a", "56k", A + f + ".mp3")
    print(f, "|", spoken, "| duyulan:", said, flush=True)
