"""Dec 2026, user's choice: every Kurmancî lesson clip in Rojda's voice (Soranî clone HH9ubp9uAYdLPBMO6n2q), language_code ckb,
text in Arabic script (tools/icheck/arab.py to_arabic) — this reads Kurmancî short i right ("Silav" ≈ "Slav").
eleven_v4, seed 11, no tags; if Scribe score < 0.8 a second take (seed 23), better kept. Ülgen originals → arsiv/ses-eski/ulgen/.
  python3 lesson_rojda.py [limit]"""
import concurrent.futures as cf, json, os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); lim = sys.argv[1:]; sys.argv = [sys.argv[0]]
exec(open(HERE + "/dialog.py").read().split("SRC = ")[0])  # KEY, norm, score, tts (no language_code), stt, ff
sys.path.insert(0, HERE + "/../icheck"); from arab import to_arabic
import subprocess
REPO = "/home/claude/kew/"; A = REPO + "assets/audio/"; BK = REPO + "arsiv/ses-eski/ulgen/"; C = "/home/claude/kew_pod/cache_rojda/"
os.makedirs(BK, exist_ok=True); os.makedirs(C, exist_ok=True)
ROJDA = "HH9ubp9uAYdLPBMO6n2q"
DONE_SILAV = {"c9001b1a86", "670fca697a", "710c4215d8", "7cd393f67d", "b3f20ae93c", "6350c19fbd", "9aff9ce2f8", "a7b0f4a764", "92ca655efa"}
TRIM = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1,areverse"

def tts_ckb(text, out, seed):
    if os.path.exists(out): return out
    body = json.dumps({"text": text, "model_id": "eleven_v4", "seed": seed, "language_code": "ckb", "voice_settings": {"stability": 0.5, "similarity_boost": 0.85}})
    for _ in range(3):
        r = subprocess.run(["curl", "-sS", "--max-time", "120", "-w", "%{http_code}", "-X", "POST", f"https://api.elevenlabs.io/v1/text-to-speech/{ROJDA}?output_format=mp3_44100_128",
                            "-H", "xi-api-key: " + KEY, "-H", "Content-Type: application/json", "-d", body, "-o", out + ".tmp"], capture_output=True, text=True)
        if r.stdout.strip() == "200" and os.path.getsize(out + ".tmp") > 2000: os.rename(out + ".tmp", out); return out
        if not os.path.exists(out + ".tmp"): continue  # network error: retry
        if b"quota" in open(out + ".tmp", "rb").read(300): sys.exit("quota_exceeded")
    sys.exit("tts gave up")

def ar_text(t):
    a = to_arabic(t.replace("Juji", "Jûjî")).strip().replace("?", "؟").replace(",", "،")
    return a if re.search(r"[.!؟…]$", a) else a + "."
def sc(heard, t): return max(score(heard, t), score(heard, to_arabic(t)))

amap = open(REPO + "src/content/audioMap.ts").read()
name_of = {}
for t, f in re.findall(r'"((?:[^"\\]|\\.)*)":\s*require\("\.\./\.\./assets/audio/([^"]+)\.mp3"\)', amap): name_of.setdefault(f, json.loads('"' + t + '"'))
items = sorted((f, t) for f, t in name_of.items() if f not in DONE_SILAV)
if lim: items = items[: int(lim[0])]
print(len(items), "clips,", sum(len(t) for _, t in items), "chars", flush=True)

def one(it):
    name, text = it; done = C + name + ".done"
    if os.path.exists(done): return json.load(open(done))
    a = ar_text(text)
    p = tts_ckb(a, C + name + ".mp3", 11); h = stt(p); s = sc(h, text)
    if s < 0.8:
        p2 = tts_ckb(a, C + name + "b.mp3", 23); h2 = stt(p2); s2 = sc(h2, text)
        if s2 > s: p, h, s = p2, h2, s2
    if not os.path.exists(BK + name + ".mp3"): shutil.copy(A + name + ".mp3", BK + name + ".mp3")
    ff("-i", p, "-af", TRIM + ",adelay=60,apad=pad_dur=0.12,loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "44100", "-b:a", "56k", A + name + ".mp3")
    r = {"text": text, "ar": a, "score": round(s, 2), "heard": h}
    json.dump(r, open(done, "w"), ensure_ascii=False); return r

res = []
with cf.ThreadPoolExecutor(3) as ex:
    for k, r in enumerate(ex.map(one, items)):
        res.append(r)
        if k % 100 == 0: print(k, r["score"], r["text"][:40], flush=True)
weak = sorted((r for r in res if r["score"] < 0.8), key=lambda r: r["score"])
open("/home/claude/kew_pod/lesson_rojda_report.txt", "w").write(f"toplam {len(res)}, zayıf {len(weak)}\n\n" + "\n".join(f"{r['score']:.2f} | {r['text']}\n   duyulan: {r['heard']}" for r in weak))
print("done", len(res), "weak", len(weak), flush=True)
