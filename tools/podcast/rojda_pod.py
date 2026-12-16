"""Rojda (YfuUMLPNh4PiwLxNOlJZ) ile tek kişilik podcast seslendirme: bütün metin TEK istek, eleven_v4, ckb, Arap harfi.
python3 rojda_pod.py kmr-b2-03 ...  → kew_pod/audio_dlg/<id>.mp3 + .json (at, dur). Anahtar: ~/.secrets/elevenlabs3"""
import json, sys, os, base64, urllib.request, subprocess
from kuar import kuar
D = "/home/claude/kew_pod/"; KEY = open(os.path.expanduser("~/.secrets/elevenlabs3")).read().strip()
eps = {e["id"]: e for e in json.load(open(D + "kmr3.json"))["episodes"]}
for i in sys.argv[1:]:
    e = eps[i]; out = f"{D}audio_dlg/{i}"
    if os.path.exists(out + ".mp3"): print("skip", i); continue
    parts = [kuar(l["t"]) for l in e["lines"]]
    text = ""; offs = []
    for p in parts:
        if text: text += "\n\n"
        offs.append(len(text)); text += p
    body = {"text": text, "model_id": "eleven_v4", "language_code": "ckb", "voice_settings": {"stability": 0.5, "similarity_boost": 0.85}}
    req = urllib.request.Request("https://api.elevenlabs.io/v1/text-to-speech/YfuUMLPNh4PiwLxNOlJZ/with-timestamps?output_format=mp3_44100_128",
                                 data=json.dumps(body).encode(), headers={"xi-api-key": KEY, "Content-Type": "application/json"})
    r = json.load(urllib.request.urlopen(req, timeout=600))
    raw = base64.b64decode(r["audio_base64"]); open(out + ".raw.mp3", "wb").write(raw)
    al = r["alignment"]; chars = "".join(al["characters"]); st = al["character_start_times_seconds"]
    assert chars == text, (len(chars), len(text))
    lead = 0.5
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out + ".raw.mp3", "-af", f"adelay={int(lead*1000)}:all=1,apad=pad_dur=1", "-c:a", "libmp3lame", "-b:a", "128k", out + ".mp3"], check=True)
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out + ".mp3"]))
    at = [round(st[o] + lead - 0.05 if k else 0.5, 2) for k, o in enumerate(offs)]
    json.dump({"at": at, "dur": round(dur, 1), "text": text}, open(out + ".json", "w"), ensure_ascii=False)
    os.remove(out + ".raw.mp3"); print(i, round(dur, 1), at)
