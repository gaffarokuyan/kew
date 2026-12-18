"""Avesta (İngilizce podcast sunucusu) seslendirme: her bölüm TEK istek, with-timestamps ile satır başları.
  python3 emma_pod.py Xb7hH8MSUJpSbSDYk0k2 eng-a1-01 ...   (Avesta = Alice sesi, İngiliz aksanı; kullanıcı onayladı)
    → kew_pod/audio_dlg/<id>.mp3 + .json (at, dur)
  python3 emma_pod.py --sample <voice_id> ...     → kew_pod/samples/<voice_id>.mp3 (aynı kısa cümle, ses seçmek için)
Anahtar: ~/.secrets/elevenlabs (depoya yazılmaz). Sonra: python3 add.py eng"""
import json, sys, os, base64, urllib.request, subprocess
D = "/home/claude/kew_pod/"; KEY = open(os.path.expanduser("~/.secrets/elevenlabs")).read().strip()
MODEL = os.environ.get("EL_MODEL", "eleven_v4")
SET = {"stability": 0.5, "similarity_boost": 0.8, "style": 0.15}

SPEED = {"A1": 0.9, "A2": 0.95, "B1": 1.0, "B2": 1.0, "C1": 1.0}  # yavaş başla, B1'de doğal hız

def tts(voice, text, ts=True, speed=1.0):
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice}{'/with-timestamps' if ts else ''}?output_format=mp3_44100_128"
    body = {"text": text, "model_id": MODEL, "language_code": "en", "voice_settings": {**SET, "speed": speed}, "seed": 11}
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"xi-api-key": KEY, "Content-Type": "application/json"})
    r = urllib.request.urlopen(req, timeout=600)
    return json.load(r) if ts else r.read()

if sys.argv[1] == "--sample":
    os.makedirs(D + "samples", exist_ok=True)
    line = "Hello and welcome to Avesta's Corner! My name is Avesta. Today I want to tell you about my weekend in Istanbul. It was so beautiful!"
    for v in sys.argv[2:]:
        open(f"{D}samples/{v}.mp3", "wb").write(tts(v, line, ts=False)); print("sample", v)
    sys.exit()

voice = sys.argv[1]
eps = {e["id"]: e for e in json.load(open(D + "eng.json"))["episodes"]}
for i in sys.argv[2:]:
    e = eps[i]; out = f"{D}audio_dlg/{i}"
    if os.path.exists(out + ".mp3"): print("skip", i); continue
    text = ""; offs = []
    for l in e["lines"]:
        if text: text += "\n\n"
        offs.append(len(text)); text += l["t"]
    r = tts(voice, text, speed=SPEED.get(e["lvl"], 1.0))
    raw = base64.b64decode(r["audio_base64"]); open(out + ".raw.mp3", "wb").write(raw)
    al = r["alignment"]; chars = "".join(al["characters"]); st = al["character_start_times_seconds"]
    assert chars == text, (len(chars), len(text))
    lead = 0.5
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out + ".raw.mp3", "-af", f"adelay={int(lead*1000)}:all=1,apad=pad_dur=1", "-c:a", "libmp3lame", "-b:a", "128k", out + ".mp3"], check=True)
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out + ".mp3"]))
    at = [round(st[o] + lead - 0.05 if k else 0.5, 2) for k, o in enumerate(offs)]
    json.dump({"at": at, "dur": round(dur, 1), "text": text}, open(out + ".json", "w"), ensure_ascii=False)
    os.remove(out + ".raw.mp3"); print(i, round(dur, 1))
