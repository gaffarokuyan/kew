"""Karşılıklı Kurmancî bölümler, Soranî kuralıyla (Ocak 2027): eleven_v4, language_code ckb, Arap harfli metin, etiket yok.
Bütün bölüm TEK istek (text-to-dialogue); olmazsa satır satır. Anahtar: ~/.secrets/eleven (depo dışında).
  python3 dialog_ckb.py <id…>  -> $POD_OUT/<id>.mp3 + .json {dur, at[]} + _rapor.txt (Scribe ile karşılaştırma)"""
import base64, difflib, json, os, re, subprocess, sys
from kuar import kuar
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get("POD_OUT", "/home/claude/pod_ckb/"); os.makedirs(OUT, exist_ok=True)
KEY = open(os.path.expanduser("~/.secrets/eleven")).read().strip()
VOICE = {"Quling": "oPC5I9GKjMReiaM29gjY",   # Gökçe Deniz
  "Rojda": "9UoAU5im7Rl44J2IvBHU", "Berfîn": "9UoAU5im7Rl44J2IvBHU",  # Ülgen
  "Bapîr": "nMvZRihyU408YNgNXHuX",   # Gaspar
  "Dapîr": "UOxKeHS7lixzgw35mtAR",   # Grandma Titina
  "Dayik": "KbaseEXyT9EE0CQLEfbB", "Bijîşk": "FDs1ZX5J4e4f2c2erxtW", "Firoşkar": "TqNc7APmsiuh2GbDHtCn",
  "Azad": "dDcfsSsiSzmphdMGCECb",    # Umit Dogan (Yunus C kütüphaneden kalktı)
  "Serhed": "qUGjOGoUuQBTUqwY8n0e",  # Arman Yılmazkurt
  "Hêvî": "NNn9dv8zq2kUo7d3JSGG"}    # Derya
def ar(t): return kuar(re.sub("Quling", "قولینگ", t))
def post(path, body):
    r = subprocess.run(["curl", "-sS", "--max-time", "400", "-X", "POST", "https://api.elevenlabs.io/v1/" + path, "-H", "xi-api-key: " + KEY,
                        "-H", "Content-Type: application/json", "-d", json.dumps(body)], capture_output=True, text=True)
    d = json.loads(r.stdout)
    if "audio_base64" not in d: raise SystemExit(str(d)[:500])
    return d
def norm(s):
    s = s.lower()
    for a, b in (("ي", "ی"), ("ك", "ک"), ("ة", "ە"), ("\u200c", ""), ("وو", "و"), ("ڕ", "ر"), ("ڵ", "ل"), ("ئ", "")): s = s.replace(a, b)
    return " ".join(re.sub(r"[^\w ]", " ", s).split())
def main(ids):
    eps = {e["id"]: e for e in json.load(open(os.path.join(HERE, "../../src/content/podcasts.json")))["episodes"]}
    for eid in ids:
        L = eps[eid]["lines"]; seed = int(os.environ.get("SEED", "11"))
        d = post("text-to-dialogue/with-timestamps?output_format=mp3_44100_128",
                 {"inputs": [{"text": ar(l["t"]), "voice_id": VOICE[l["s"]]} for l in L], "model_id": "eleven_v4", "language_code": "ckb", "seed": seed, "settings": {"stability": 0.5}})
        raw = f"{OUT}{eid}.raw.mp3"; open(raw, "wb").write(base64.b64decode(d.pop("audio_base64"))); json.dump(d, open(f"{OUT}{eid}.al.json", "w"))
        seg = {}
        for s in d["voice_segments"]: seg.setdefault(s["dialogue_input_index"], s["start_time_seconds"])
        assert len(seg) == len(L), (len(seg), len(L))
        out = f"{OUT}{eid}.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", "loudnorm=I=-15:TP=-1.5,adelay=500:all=1,apad=pad_dur=0.6", "-ac", "1", "-ar", "44100", "-b:a", "96k", out], check=True)
        dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]))
        at = [round(max(0.4, seg[i] + 0.45), 2) for i in range(len(L))]
        r = subprocess.run(["curl", "-sS", "--max-time", "300", "-X", "POST", "https://api.elevenlabs.io/v1/speech-to-text", "-H", "xi-api-key: " + KEY,
                            "-F", "model_id=scribe_v1", "-F", "language_code=ckb", "-F", "file=@" + out], capture_output=True, text=True)
        w = [x for x in json.loads(r.stdout).get("words", []) if x["type"] == "word"]; rep = []; sc = []
        for i, l in enumerate(L):
            a = at[i] - .15; b = (at[i + 1] - .15) if i + 1 < len(L) else 1e9
            said = " ".join(x["text"] for x in w if a <= (x["start"] + x["end"]) / 2 < b); s = max(difflib.SequenceMatcher(None, norm(x), norm(said)).ratio() for x in (ar(l["t"]), l["t"])); sc.append(s)  # Scribe bazen Latin yazar
            rep.append(f"{i+1:2d} {l['s']:8s} {s:.2f} {at[i]:6.2f} | {l['t']}\n      yazılan: {ar(l['t'])}\n      duyulan: {said}")
        json.dump({"dur": round(dur, 1), "at": at, "score": round(sum(sc) / len(sc), 3)}, open(f"{OUT}{eid}.json", "w")); open(f"{OUT}{eid}_rapor.txt", "w").write("\n".join(rep))
        print(eid, round(dur, 1), "sn, ort", round(sum(sc) / len(sc), 2), "en düşük", round(min(sc), 2), flush=True)
if __name__ == "__main__": main(sys.argv[1:])
