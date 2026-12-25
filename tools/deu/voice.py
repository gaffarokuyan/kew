"""ElevenLabs eleven_v4 voices for the German course (language_code de).
Words/sentences: narrator (Sarah). Story lines: one voice per character.
Resumable: skips files that exist. Verifies with Scribe (deu); retries up to 2x when similarity < 0.88.
Writes src/content/audioMap_deu.ts and tools/deu/voice_report.txt."""
import json, os, re, sys, hashlib, difflib, subprocess, time, concurrent.futures as cf, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KEY = open(os.path.expanduser(os.environ.get("EL_KEY", "~/.secrets/elevenlabs"))).read().strip()
OUT = os.path.join(ROOT, "assets/audio_de")
NARR = os.environ.get("NARR", "I592VybgtSQDGgm2P1db")  # Emily (Dilan)
CAST = {"Lena": "cgSgspJ2msm6clMCkdW9", "Max": "iP95p4xoKVk53GoZ742B", "Azad": "TX3LPaxmHKxFdv7VOQHJ", "Rojda": "FGY2WhTYpPnrIDTdsKH5",
        "Frau Schmidt": "XrExE9yKIg1WjnnlVkGX", "Herr Weber": "JBFqnCBsd6RMkjVDRZzb", "Kellner": "cjVigY5qzO86Huf0OWal", "Ärztin": "Xb7hH8MSUJpSbSDYk0k2"}
d = json.load(open(os.path.join(ROOT, "src/content/course_deu.json")))
plain, story = set(), set()
for sec in d["SECTIONS"]:
    for u in sec["units"]:
        for w in u.get("words", []): plain.add(w[0])
        for s in u.get("sents", []): plain.add(s[0])
        for l in (u.get("story") or {}).get("lines", []):
            story.add((l[0], l[1]))
            if len(l) > 3 and isinstance(l[3], dict):
                for o in l[3].get("options", []): plain.add(o)
for s in d.get("SAYINGS", []): plain.add(s[0] if isinstance(s, list) else s)
for t in list(plain):
    for w in re.findall(r"[A-Za-zÄÖÜäöüßé]+", t):
        if len(w) > 1: plain.add(w)
plain.add("Hallo, wie geht es dir?")
jobs = [(NARR, t, None) for t in sorted(plain)] + [(CAST.get(c, NARR), t, c) for c, t in sorted(story)]
def fname(v, t): return hashlib.md5(f"{v}|{t}".encode()).hexdigest()[:12] + ".mp3"
def norm(s): return re.sub(r"[^a-z0-9äöüß ]", "", s.lower().replace("’", "'").replace("'", "")).split()
def sim(a, b): return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()
def tts(v, t, seed):
    body = json.dumps({"text": t, "model_id": "eleven_v4", "language_code": "de", "seed": seed}).encode()
    r = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{v}?output_format=mp3_44100_64", body, {"xi-api-key": KEY, "Content-Type": "application/json"})
    return urllib.request.urlopen(r, timeout=120).read()
def stt(path):
    out = subprocess.run(["curl", "-sS", "-m", "120", "-X", "POST", "https://api.elevenlabs.io/v1/speech-to-text", "-H", f"xi-api-key: {KEY}",
                          "-F", "model_id=scribe_v1", "-F", "language_code=deu", "-F", f"file=@{path}"], capture_output=True, text=True).stdout
    try: return json.loads(out).get("text", "")
    except Exception: return ""
def work(job):
    v, t, c = job
    p = os.path.join(OUT, fname(v, t))
    if os.path.exists(p): return (job, None, None)
    best = (-1, None, "")
    for k in range(3):
        for a in range(4):
            try: b = tts(v, t, 11 + k * 7); break
            except Exception as e:
                if "quota" in str(getattr(e, "read", lambda: b"")()).lower(): sys.exit("quota")
                time.sleep(3 + a * 5)
        else: continue
        tmp = p + f".{k}.mp3"; open(tmp, "wb").write(b)
        heard = stt(tmp); s = sim(t, heard) if len(norm(t)) > 1 else (1.0 if norm(t) and norm(t)[0] in norm(heard) else 0.0)
        if s > best[0]:
            if best[1]: os.remove(best[1])
            best = (s, tmp, heard)
        else: os.remove(tmp)
        if s >= 0.88: break
    if best[1]: os.rename(best[1], p)
    return (job, best[0], best[2])
if __name__ == "__main__":
    print("jobs", len(jobs), "chars", sum(len(t) for _, t, _ in jobs), flush=True)
    rep = []
    with cf.ThreadPoolExecutor(3) as ex:
        for i, (job, s, heard) in enumerate(ex.map(work, jobs)):
            if s is not None and s < 0.88: rep.append(f"{s:.2f}\t{job[2] or '-'}\t{job[1]}\t=> {heard}")
            if i % 50 == 0: print(i, flush=True)
    open(os.path.join(ROOT, "tools/deu/voice_report.txt"), "a").write("\n".join(rep) + "\n")
    lines = ["// ÜRETİLMİŞ: tools/deu/voice.py (ElevenLabs eleven_v4). Almanca kurs sesleri.", "/* eslint-disable */",
             "export const AUDIO_DE: Record<string, number> = {"]
    for v, t, c in jobs:
        if c is None and os.path.exists(os.path.join(OUT, fname(v, t))): lines.append(f"  {json.dumps(t)}: require(\"../../assets/audio_de/{fname(v, t)}\"),")
    lines += ["};", "export const AUDIO_DE_STORY: Record<string, number> = {"]
    for v, t, c in jobs:
        if c is not None and os.path.exists(os.path.join(OUT, fname(v, t))): lines.append(f"  {json.dumps(c + '|' + t)}: require(\"../../assets/audio_de/{fname(v, t)}\"),")
    lines.append("};")
    open(os.path.join(ROOT, "src/content/audioMap_deu.ts"), "w").write("\n".join(lines) + "\n")
    print("done", len(rep), "weak")
