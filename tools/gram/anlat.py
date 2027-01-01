"""Konu anlatımının Türkçe sesi: ElevenLabs v4, Piko (kullanıcı seçti, 1 Ocak 2027). Metinler past.js FILM'den. Anahtar: ~/.secrets/eleven.
  python3 tools/gram/anlat.py [tr00 …]"""
import difflib, json, os, re, subprocess, sys
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../"); K = open(os.path.expanduser("~/.secrets/eleven")).read().strip()
V = "TA7RCSTD5b2z14h1TDTX"; T = "/tmp/anlat/"; os.makedirs(T, exist_ok=True)
S = open(R + "src/lib/gram/past.js").read()
L = re.findall(r"a:'(tr\d+)',c:'((?:[^'\\]|\\.)*)'", S) + re.findall(r"(q\d\d):'([^']*)'", S)  # anlatım + sorular
n = lambda s: " ".join(re.sub(r"[^\w ]", " ", s.replace("İ", "i").replace("’", "").replace("'", "").lower()).split())
for i, t in L:
    if sys.argv[1:] and i not in sys.argv[1:]: continue
    best = None
    for seed in (11, 23, 37):
        r = f"{T}{i}_{seed}.mp3"
        c = subprocess.run(["curl", "-sS", "--max-time", "90", "-w", "%{http_code}", "-X", "POST", f"https://api.elevenlabs.io/v1/text-to-speech/{V}?output_format=mp3_44100_128", "-H", "xi-api-key: " + K, "-H", "Content-Type: application/json",
            "-d", json.dumps({"text": t, "model_id": "eleven_v4", "language_code": "tr", "seed": seed, "voice_settings": {"stability": .5, "similarity_boost": .85}}), "-o", r], capture_output=True, text=True).stdout
        assert c == "200", open(r, "rb").read(300)
        s = json.loads(subprocess.run(["curl", "-sS", "--max-time", "90", "-X", "POST", "https://api.elevenlabs.io/v1/speech-to-text", "-H", "xi-api-key: " + K, "-F", "model_id=scribe_v1", "-F", "language_code=tr", "-F", "file=@" + r], capture_output=True, text=True).stdout).get("text", "")
        q = difflib.SequenceMatcher(None, n(t), n(s)).ratio()
        if best is None or q > best[0]: best = (q, r, s)
        if q > .97: break
    o = R + f"assets/konu/{i}.mp3"
    # baş ve sondaki sessizlik sayılarak kırpılır (ffmpeg silenceremove+areverse takılıyor)
    x = np.frombuffer(subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", best[1], "-f", "s16le", "-ac", "1", "-ar", "44100", "-"], capture_output=True, timeout=60).stdout, np.int16)
    w = np.flatnonzero(np.abs(x.astype(int)) > 130); y = x[max(0, w[0] - 2600):w[-1] + 6600]
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "s16le", "-ac", "1", "-ar", "44100", "-i", "-", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-b:a", "64k", o], input=y.tobytes(), check=True, timeout=60)
    d = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", o], text=True).strip()
    print(i, d[:5], round(best[0], 2), "|", t, "|", best[2], flush=True)
