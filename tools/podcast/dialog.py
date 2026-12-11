"""Juji podcast voicing — DEVIR NOTU method (approved): eleven_v4, seed 11, no emotion tags (emotion only from
punctuation), each line voiced in one piece per speaker, trimmed at -50 dB, 0.35 s gaps, loudnorm I=-15. Checked with Scribe.
  python3 dialog.py kmr-b1-01   -> audio_dlg/<id>.mp3 + .json {dur, at[]} + report
Key: ~/.secrets/elevenlabs
"""
import concurrent.futures as cf, difflib, json, os, re, subprocess, sys, unicodedata
D = "/home/claude/kew_pod/"; OUT = D + "audio_dlg/"; C = D + "cache_dlg/"
KEY = open(os.path.expanduser("~/.secrets/elevenlabs2")).read().strip()  # second account (Dec 2026); voices re-cloned there
# speaker -> (voice_id, stability), per course
JUJI = ("FXS3fBVvI7yVKp6Mb7tt", 0.5)       # Abdulgaffar Kurmancî, re-cloned in account 2 from published episodes
GASPAR = ("nMvZRihyU408YNgNXHuX", 0.4)
VOICES = {
  "kmr": {"Juji": JUJI, "Bapîr": GASPAR,
          "Serhed": ("o6DjmHKOpp1EIXr9c1sX", 0.5),          # clone of Kurdish TTS kurmanji_236
          "Hêvî": ("Y0FL32HstFJujswqZkYq", 0.5),            # clone of Kurdish TTS kurmanji_233
          "Dapîr": ("UOxKeHS7lixzgw35mtAR", 0.5)},          # Grandma Titina (yaşlı kadın; eski: 0M3917teU4Y57BvDVCKx klon)
  "ckb": {"Juji": JUJI, "Bapîr": GASPAR, "Firoşkar": GASPAR,
          "Rojda": ("HH9ubp9uAYdLPBMO6n2q", 0.5),           # re-clone (account 2) of the sorani_986 clone
          "Azad": ("2G9E0UrnyPqgqTkliuZa", 0.5),            # re-clone (account 2) of the sorani_1 clone
          "Şêrko": ("fe4xdBYsCMesuM8vo8y9", 0.5),           # clone of Kurdish TTS sorani_85
          "Nazdar": ("jStyO6Z6ddGFDHfuzmdz", 0.5),          # clone of Kurdish TTS sorani_214
          "Bijîşk": ("9UoAU5im7Rl44J2IvBHU", 0.5)},   # Ülgen
}
GAP = 0.35
FIX = {("kmr-b1-01", 0): "Silav hevalno! Ez Jûjî me, û ev podkasta asta B1 ye. Îro du mêvanên me hene: Bapîr û Dapîr!",
       ("kmr-b1-01", 2): "ئاخ، lawo... Wê demê, em her havîn bi pez û dewarên xwe re derdiketin zozanan.",  # "Ax" Latin harfle "eks" okunuyor
       ("kmr-b1-01", 12): "Bapîr, her tim wisa dibêje... lê ew, ji xewa sibê jî pir hez dike!",
       ("ckb-a1-01", 5): "تۆ، خوێندکاریت؟", ("ckb-a2-01", 8): "ئەمڕۆش، نەورۆز هەر وایە؟"}
os.makedirs(OUT, exist_ok=True); os.makedirs(C, exist_ok=True)

def norm(s):
    s = unicodedata.normalize("NFC", s.lower())
    for a, b in (("ي", "ی"), ("ك", "ک"), ("ة", "ە"), ("\u200c", ""), ("ـ", ""), ("وو", "و")): s = s.replace(a, b)
    s = re.sub(r"[^\wçêîşû ]", " ", s); return " ".join(s.split())
def score(a, b): return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()
def dur(p): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout)
def ff(*a): subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *a], check=True, timeout=120)

def tts(text, voice, stab, out, seed=11):
    if os.path.exists(out): return out
    body = json.dumps({"text": text, "model_id": "eleven_v4", "seed": seed, "voice_settings": {"stability": stab, "similarity_boost": 0.85}})
    for _ in range(3):
        r = subprocess.run(["curl", "-sS", "--max-time", "120", "-w", "%{http_code}", "-X", "POST",
                            f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128",
                            "-H", "xi-api-key: " + KEY, "-H", "Content-Type: application/json", "-d", body, "-o", out + ".tmp"], capture_output=True, text=True)
        if r.stdout.strip() == "200" and os.path.getsize(out + ".tmp") > 2000: os.rename(out + ".tmp", out); return out
        print("  TTS FAIL", r.stdout.strip(), open(out + ".tmp", "rb").read(200), flush=True)
    sys.exit("tts gave up")

def stt(p, lang="kmr"):
    js = p[:-4] + ".stt.json"
    if not os.path.exists(js):
        r = subprocess.run(["curl", "-sS", "--max-time", "120", "-X", "POST", "https://api.elevenlabs.io/v1/speech-to-text", "-H", "xi-api-key: " + KEY,
                            "-F", "model_id=scribe_v1", "-F", "language_code=" + lang, "-F", "file=@" + p], capture_output=True, text=True)
        open(js, "w").write(r.stdout)
    return json.load(open(js)).get("text", "")

SRC = [D + f + ".json" for f in ("kmr", "ckb", "ckb2", "kmr2", "ckb3") if os.path.exists(D + f + ".json")] or [os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/content/podcasts.json")]
eps = {e["id"]: e for f in SRC for e in json.load(open(f))["episodes"]}
for eid in sys.argv[1:]:
    e = eps[eid]
    def one(il):
        i, l = il; c = e["course"]; v, st = VOICES[c][l["s"]]; text = FIX.get((eid, i), l["t"]).replace("ژوژی", "ژووژی")
        p = tts(text, v, st, f"{C}{eid}_{i:02d}.mp3"); said = stt(p, c); sc = score(said, l["t"])
        if sc < 0.8:  # one more take with another seed, keep the better one
            p2 = tts(text, v, st, f"{C}{eid}_{i:02d}b.mp3", seed=23); said2 = stt(p2, c); sc2 = score(said2, l["t"])
            if sc2 > sc: os.replace(p2, p); os.replace(p2[:-4] + ".stt.json", p[:-4] + ".stt.json"); said, sc = said2, sc2
        return p, said, sc
    with cf.ThreadPoolExecutor(3) as ex: res = list(ex.map(one, enumerate(e["lines"])))
    parts, at, t, rep = [], [], 0.5, []
    for i, (l, (p, said, sc)) in enumerate(zip(e["lines"], res)):
        w = f"{C}{eid}_{i:02d}.wav"
        trim = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1,areverse"
        ff("-i", p, "-af", trim, "-ac", "1", "-ar", "44100", w)
        at.append(round(t, 2)); parts.append(w); t += dur(w) + GAP
        rep.append(f"{i+1:2d} {l['s']:6s} {sc:.2f} | {l['t']}\n{'':17s}duyulan: {said}")
    sil, lead, lst = C + "sil.wav", C + "lead.wav", C + "list.txt"
    ff("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", str(GAP), sil)
    ff("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", "0.5", lead)
    open(lst, "w").write(f"file '{lead}'\n" + "".join(f"file '{p}'\nfile '{sil}'\n" for p in parts))
    raw = C + eid + "_raw.wav"; ff("-f", "concat", "-safe", "0", "-i", lst, "-ac", "1", "-ar", "44100", raw)
    out = f"{OUT}{eid}.mp3"; ff("-i", raw, "-af", "loudnorm=I=-15:TP=-1.5", "-ac", "1", "-ar", "44100", "-b:a", "96k", out)
    json.dump({"dur": round(dur(out), 1), "at": at}, open(f"{OUT}{eid}.json", "w"))
    open(f"{OUT}{eid}_report.txt", "w").write("\n".join(rep) + "\n")
    print(eid, round(dur(out), 1), "s"); print("\n".join(rep))
