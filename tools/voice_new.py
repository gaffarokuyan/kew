"""Kaydı olmayan Almanca/İngilizce metinleri seslendirir (ElevenLabs eleven_v4, metin başına bir istek) ve audioMap_<kurs>.ts'ye EKLER.
Mevcut kayıtlara dokunmaz. [KURS=eng] EL_KEY=~/.secrets/eleven2 python3 tools/voice_new.py [en fazla karakter]
Anlatıcı Lea Brandt (kullanıcı seçti); hikâyede mcp/chunks.py ile aynı karakter sesleri. Scribe ile geri dinler, zayıfsa 3 kez dener."""
import json, os, re, sys, time, hashlib, difflib, subprocess, threading, concurrent.futures as cf, urllib.request, urllib.error
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EN = os.environ.get("KURS") == "eng"; C3, C2, CU = ("eng", "en", "EN") if EN else ("deu", "de", "DE")
KEY = open(os.path.expanduser(os.environ["EL_KEY"])).read().strip()
MAP, OUT = f"{R}/src/content/audioMap_{C3}.ts", f"{R}/assets/audio_{C2}"
LEA = "pMrwpTuGOma7Nubxs5jo"
CAST = {"Lena": LEA, "Max": "aTTiK3YzK3dXETpuDE2h", "Azad": "IWm8DnJ4NGjFI7QAM5lM", "Herr Weber": "gGjaVIGkCSfKUIBYtNT2", "Kellner": "FTNCalFNG5bRnkkaP5Ug",
        "Frau Schmidt": "rKiu7lQ4c5P3az3745s3", "Ärztin": "lzvBSKYbNWDD0a6BaJSK", "Rojda": "5XpnZmJA35ZNSAZfsjaz"}
if EN:
    LEA = "EXAVITQu4vr4xnSDxMaL"  # Sarah, İngilizce anlatıcı
    CAST = {"Emma": "cgSgspJ2msm6clMCkdW9", "Tom": "bIHbv24MWmeRgasZH58o", "Azad": "TX3LPaxmHKxFdv7VOQHJ", "Rojda": "FGY2WhTYpPnrIDTdsKH5", "Sara": "hpp4J3VqNfWAUOO0d1Us",
            "Mr Brown": "JBFqnCBsd6RMkjVDRZzb", "Mum": "XrExE9yKIg1WjnnlVkGX", "Waiter": "cjVigY5qzO86Huf0OWal", "Doctor": "Xb7hH8MSUJpSbSDYk0k2", "Avesta": "Xb7hH8MSUJpSbSDYk0k2"}
W = r"[A-Za-z']+" if EN else r"[A-Za-zÄÖÜäöüßé]+"
src = open(MAP).read(); ROW = re.compile(r'^\s*("(?:[^"\\]|\\.)*"): require\("\.\./\.\./assets/audio_\w\w/([^"]+)"\)', re.M)
pa, pb = src.split("export const AUDIO_%s_STORY" % CU); A = {json.loads(k): v for k, v in ROW.findall(pa)}; B = {json.loads(k): v for k, v in ROW.findall(pb)}
plain, story = set(), set()
for s in json.load(open(f"{R}/src/content/course_{C3}.json"))["SECTIONS"]:
    for u in s["units"]:
        base = {w[0] for w in u["words"]} | {x[0] for x in u["sents"]}
        plain |= base | {w for x in base for w in re.findall(W, x) if len(w) > 1}
        for l in (u.get("story") or {}).get("lines", []):
            story.add((l[0], l[1]))
            if len(l) > 3 and isinstance(l[3], dict): plain |= set(l[3]["options"])
jobs = [(LEA, t, None) for t in sorted(plain - set(A))] + [(CAST.get(c, LEA), t, c) for c, t in sorted(story) if f"{c}|{t}" not in B]
CAP = int(sys.argv[1]) if len(sys.argv) > 1 else 20000; used = 0; lock = threading.Lock()
norm = lambda s: re.sub(r"[^a-z0-9äöüß ]", "", s.lower()).split()
sim = lambda a, b: difflib.SequenceMatcher(None, " ".join(norm(a)), " ".join(norm(b))).ratio()
say = lambda t: t if re.search(r"[.!?…]$", t) else t + "."
def tts(v, t, seed):
    global used
    with lock:
        if used + len(t) > CAP: raise SystemExit("üst sınır")
        used += len(t)
    body = json.dumps({"text": say(t), "model_id": "eleven_v4", "language_code": C2, "seed": seed}).encode()
    for a in range(5):
        try: return urllib.request.urlopen(urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{v}?output_format=mp3_44100_64", body, {"xi-api-key": KEY, "Content-Type": "application/json"}), timeout=120).read()
        except urllib.error.HTTPError as e:
            m = e.read().decode()[:200]
            if e.code not in (429, 500, 502, 503): raise RuntimeError(f"{e.code} {m}")
            time.sleep(3 + a * 5)
    raise RuntimeError("tekrar tükendi")
def stt(p):
    o = subprocess.run(["curl", "-sS", "-m", "120", "https://api.elevenlabs.io/v1/speech-to-text", "-H", f"xi-api-key: {KEY}", "-F", "model_id=scribe_v1", "-F", f"language_code={C3}", "-F", f"file=@{p}"], capture_output=True, text=True).stdout
    try: return json.loads(o).get("text", "")
    except Exception: return ""
def dur(p): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout or 0)
def work(j):
    v, t, c = j; f = hashlib.md5(f"{v}|{t}".encode()).hexdigest()[:12] + ".mp3"; p = f"{OUT}/{f}"
    if os.path.exists(p): return j, f, 1, t, dur(p)
    best = None
    try:
        for k in range(3):
            q = f"/tmp/vn_{f}.{k}.mp3"; open(q, "wb").write(tts(v, t, 11 + 7 * k)); h = stt(q); s = sim(t, h); d = dur(q)
            if d > 1.5 + len(t) * 0.14: s -= 0.3  # uzun sessizlik ya da fazladan söz
            if best is None or s > best[0]: best = (s, q, h, d)
            if s >= 0.9: break
    except (RuntimeError, SystemExit) as e: print("HATA", t[:40], e, flush=True)
    if not best: return j, None, 0, "", 0
    subprocess.run(["cp", best[1], p]); return j, f, best[0], best[2], best[3]
if __name__ == "__main__":
    print(len(jobs), "metin", sum(len(t) for _, t, _ in jobs), "karakter", flush=True)
    if os.environ.get("N"): jobs = jobs[:int(os.environ["N"])]
    weak = []
    with cf.ThreadPoolExecutor(4) as ex:
        for (v, t, c), f, s, h, d in ex.map(work, jobs):
            if not f: continue
            if c: B[f"{c}|{t}"] = f
            else: A[t] = f
            if s < 0.9: weak.append((round(s, 2), c or "-", t, h, round(d, 1), f))
    row = lambda D: [f'  {json.dumps(k, ensure_ascii=False)}: require("../../assets/audio_{C2}/{x}"),' for k, x in sorted(D.items())]
    open(MAP, "w").write("\n".join(pa.split(f"export const AUDIO_{CU}:")[0].rstrip().split("\n") + [f"export const AUDIO_{CU}: Record<string, number> = {{"] + row(A) + ["};", f"export const AUDIO_{CU}_STORY: Record<string, number> = {{"] + row(B) + ["};"]) + "\n")
    print("kullanılan", used, "plain", len(A), "story", len(B), "zayıf", len(weak)); [print(w) for w in sorted(weak)]
