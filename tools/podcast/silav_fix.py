"""Rojda radyo bölümlerinin ilk cümlesini ("Silav û rêz guhdarên ...") virgülsüz, tek nefeste yeniden okutur.
Yalnız ilk satır üretilir (eleven_v4, ckb, Arap harfi); kaydın geri kalanı aynen kalır. "rêz" ile "guhdarên" arasındaki
boşluk with-timestamps ile ölçülür, en kısa olan tutulur.
python3 silav_fix.py gen   → /home/claude/kew_pod/silav/<id>.<seed>.mp3 + .json
Anahtar: ~/.secrets/elevenlabs"""
import json, sys, os, base64, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from kuar import kuar
KEY = open(os.path.expanduser("~/.secrets/elevenlabs")).read().strip()
VOICE = "YfuUMLPNh4PiwLxNOlJZ"
W = "/home/claude/kew_pod/silav/"; os.makedirs(W, exist_ok=True)
POD = json.load(open(os.path.join(os.path.dirname(__file__), "../../src/content/podcasts.json")))
IDS = ["kmr-b2-03", "kmr-b2-04", "kmr-c1-01", "kmr-c1-02", "kmr-c1-03"]


def first(i):
    e = next(x for x in POD["episodes"] if x["id"] == i)
    return e["lines"][0]["t"].replace("Silav û rêz,", "Silav û rêz")


def gen(i, seed):
    text = kuar(first(i))
    body = {"text": text, "model_id": "eleven_v4", "language_code": "ckb", "seed": seed,
            "voice_settings": {"stability": 0.5, "similarity_boost": 0.85}}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128",
                                 data=json.dumps(body).encode(), headers={"xi-api-key": KEY, "Content-Type": "application/json"})
    r = json.load(urllib.request.urlopen(req, timeout=300))
    open(f"{W}{i}.{seed}.mp3", "wb").write(base64.b64decode(r["audio_base64"]))
    al = r["alignment"]; ch = "".join(al["characters"]); st, en = al["character_start_times_seconds"], al["character_end_times_seconds"]
    a = ch.index("رێز") + 2; b = ch.index("گوهدار")
    gap = round(st[b] - en[a], 3)
    json.dump({"text": text, "gap": gap, "end": en[-1]}, open(f"{W}{i}.{seed}.json", "w"), ensure_ascii=False)
    return gap


if __name__ == "__main__":
    for i in IDS:
        for seed in (11, 23, 37):
            g = gen(i, seed); print(i, seed, "boşluk", g, flush=True)
            if g <= 0.12: break
