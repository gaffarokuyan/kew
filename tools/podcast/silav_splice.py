"""Rojda radyo bölümlerinin girişini değiştirir: silav_fix.py ile Rojda'nın sesiyle tek nefeste (virgülsüz) okunan ilk satır
+ eski kaydın ikinci satırdan sonrası. Eski sesler /home/claude/kew_pod/silav/orig/ içinde. podcasts.json'da at/dur/metin güncellenir.
python3 silav_splice.py"""
import json, os, subprocess
W = "/home/claude/kew_pod/silav/"
PJ = os.path.join(os.path.dirname(__file__), "../../src/content/podcasts.json")
IDS = ["kmr-b2-03", "kmr-b2-04", "kmr-c1-01", "kmr-c1-02", "kmr-c1-03"]
TRIM = "silenceremove=start_periods=1:start_threshold=-40dB,areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse"


def sh(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)
def dur(f): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))


d = json.load(open(PJ))
sh("-f", "lavfi", "-t", "0.5", "-i", "anullsrc=r=44100:cl=mono", W + "s05.wav")
sh("-f", "lavfi", "-t", "0.55", "-i", "anullsrc=r=44100:cl=mono", W + "s055.wav")
for i in IDS:
    e = next(x for x in d["episodes"] if x["id"] == i)
    sh("-i", f"{W}{i}.11.mp3", "-af", TRIM, "-ar", "44100", "-ac", "1", W + "line0.wav")
    at1 = e["lines"][1]["at"]
    sh("-ss", str(at1), "-i", f"{W}orig/{i}.mp3", "-ar", "44100", "-ac", "1", W + "oldtail.wav")
    parts = [W + "s05.wav", W + "line0.wav", W + "s055.wav", W + "oldtail.wav"]
    new_at1 = sum(dur(p) for p in parts[:3])
    sh(*sum([["-i", p] for p in parts], []), "-filter_complex", "".join(f"[{k}:a]" for k in range(len(parts))) + f"concat=n={len(parts)}:v=0:a=1",
       "-c:a", "libmp3lame", "-b:a", "128k", f"{W}{i}.final.mp3")
    delta = round(new_at1 - at1, 2)
    for l in e["lines"][1:]:
        if "at" in l: l["at"] = round(l["at"] + delta, 2)
    e["dur"] = round(dur(f"{W}{i}.final.mp3"), 1)
    e["lines"][0]["t"] = e["lines"][0]["t"].replace("Silav û rêz,", "Silav û rêz")
    print(i, "kayma", delta, "süre", e["dur"])
d["version"] = d.get("version", 0) + 2  # canlıdaki 20'yi geçsin
json.dump(d, open(PJ, "w"), ensure_ascii=False, indent=1)
print("version", d["version"])
