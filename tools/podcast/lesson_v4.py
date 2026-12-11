"""Lesson clips (Ülgen) re-voiced with the Soranî-podcast v4 rule (dialog.py): eleven_v4, seed 11, NO emotion tags,
one take; if Scribe score < 0.8 a second take (seed 23), better one kept. The old clip is also scored; the new one
replaces it unless it is clearly worse (> 0.05 lower). The 81 clips fixed by hand in Nov 2026 (arsiv/ses-eski/i-duzeltme-oncesi)
are never touched. Replaced originals go to arsiv/ses-eski/v4-oncesi/.  python3 lesson_v4.py [limit]"""
import concurrent.futures as cf, json, os, re, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__))
REPO = "/home/claude/kew/"; A = REPO + "assets/audio/"; C = "/home/claude/kew_pod/cache_v4/"; BK = REPO + "arsiv/ses-eski/v4-oncesi/"
os.makedirs(C, exist_ok=True); os.makedirs(BK, exist_ok=True)
src = open(REPO + "tools/podcast/dialog.py").read().split("SRC = ")[0]
exec(src)  # KEY, norm, score, tts, stt, ff, dur
C = "/home/claude/kew_pod/cache_dlg/"  # dialog.py's cache; the Dec 2026 run wrote its .done files here
ULGEN = "9UoAU5im7Rl44J2IvBHU"
amap = open(REPO + "src/content/audioMap.ts").read()
pairs = re.findall(r'"((?:[^"\\]|\\.)*)":\s*require\("\.\./\.\./assets/audio/([^"]+)\.mp3"\)', amap)
name_of = {}
for t, f in pairs: name_of.setdefault(f, json.loads('"' + t + '"'))
KEEP = {f[:-4] for f in os.listdir(REPO + "arsiv/ses-eski/i-duzeltme-oncesi") if f.endswith(".mp3")}
items = sorted((f, t) for f, t in name_of.items() if f not in KEEP)
if len(sys.argv) > 1: items = items[: int(sys.argv[1])]
print(len(items), "clips,", sum(len(t) for _, t in items), "chars; kept by hand:", len(KEEP & set(name_of)), flush=True)
TRIM = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1,areverse"

def one(it):
    name, text = it; done = C + name + ".done"
    if os.path.exists(done): return json.load(open(done))
    spoken = text.strip(); spoken = spoken[0].upper() + spoken[1:]
    if not re.search(r"[.!?…]$", spoken): spoken += "."
    p = tts(spoken, ULGEN, 0.5, C + name + ".mp3"); said = stt(p); sc = score(said, text)
    if sc < 0.8:
        p2 = tts(spoken, ULGEN, 0.5, C + name + "b.mp3", seed=23); s2 = stt(p2); sc2 = score(s2, text)
        if sc2 > sc: p, said, sc = p2, s2, sc2
    old = C + name + "_old.mp3"; shutil.copy(A + name + ".mp3", old) if not os.path.exists(old) else None
    so = stt(old); sco = score(so, text)
    r = {"text": text, "new": round(sc, 2), "old": round(sco, 2), "heard": said, "heard_old": so, "used": "new" if sc >= sco - 0.05 else "old"}
    if r["used"] == "new":
        w = C + name + ".wav"; ff("-i", p, "-af", TRIM + ",adelay=60,apad=pad_dur=0.12,loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "44100", w)
        if not os.path.exists(BK + name + ".mp3"): shutil.copy(A + name + ".mp3", BK + name + ".mp3")
        ff("-i", w, "-ac", "1", "-ar", "44100", "-b:a", "56k", A + name + ".mp3"); os.remove(w)
    json.dump(r, open(done, "w"), ensure_ascii=False); return r

res = []
with cf.ThreadPoolExecutor(3) as ex:
    for k, r in enumerate(ex.map(one, items)):
        res.append(r)
        if k % 100 == 0: print(k, r["used"], r["new"], r["old"], r["text"][:40], flush=True)
new = [r for r in res if r["used"] == "new"]; old = [r for r in res if r["used"] == "old"]
weak = sorted((r for r in res if max(r["new"], r["old"]) < 0.8), key=lambda r: max(r["new"], r["old"]))
open("/home/claude/kew_pod/lesson_v4_report.txt", "w").write(
    f"yeni: {len(new)}  eski kaldı: {len(old)}  zayıf: {len(weak)}\n\n# eski kalanlar\n" +
    "\n".join(f"{r['old']:.2f}>{r['new']:.2f} | {r['text']}\n   yeni duyulan: {r['heard']}" for r in old) +
    "\n\n# zayıflar\n" + "\n".join(f"{r['new']:.2f}/{r['old']:.2f} | {r['text']}\n   duyulan: {r['heard']}" for r in weak))
print("done new", len(new), "old", len(old), "weak", len(weak), flush=True)
