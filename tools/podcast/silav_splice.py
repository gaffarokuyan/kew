"""Rojda radyo bölümlerinin girişini değiştirir: kullanıcının kendi okuyuşundan Rojda sesine çevrilmiş (STS) "Silav û rêz guhdarên hêja."
+ silav_fix.py ile üretilen ilk satırın devamı + eski kaydın ikinci satırdan sonrası. podcasts.json'da at/dur/metin güncellenir.
python3 silav_splice.py  (girdi /home/claude/kew_pod/silav/, ses /home/claude/ghp/site/pod/)"""
import json, os, re, subprocess
W = "/home/claude/kew_pod/silav/"; POD = "/home/claude/ghp/site/pod/"
PJ = os.path.join(os.path.dirname(__file__), "../../src/content/podcasts.json")
IDS = ["kmr-b2-03", "kmr-b2-04", "kmr-c1-01", "kmr-c1-02", "kmr-c1-03"]
STS = W + "sts.11.mp3"


def sh(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)
def dur(f): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
def sil(f, d=0.08):
    o = subprocess.run(["ffmpeg", "-i", f, "-af", f"silencedetect=n=-35dB:d={d}", "-f", "null", "-"], capture_output=True, text=True).stderr
    return [(k, float(v)) for k, v in re.findall(r"silence_(start|end): ([0-9.]+)", o)]
def vol(f):
    o = subprocess.run(["ffmpeg", "-i", f, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.search(r"mean_volume: (-?[0-9.]+)", o).group(1))


d = json.load(open(PJ))
# selam parçası: baştaki/sondaki sessizliği kırp
sh("-i", STS, "-af", "silenceremove=start_periods=1:start_threshold=-40dB,areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse", "-ar", "44100", "-ac", "1", W + "greet.wav")
for i in IDS:
    e = next(x for x in d["episodes"] if x["id"] == i)
    take = f"{W}{i}.11.mp3"; old = POD + i + ".mp3"
    # yeni denemede selamdan sonraki ilk sessizliğin sonu = "Ez Rojda…" başlangıcı
    tail_at = next(v for k, v in sil(take) if k == "end" and v > 1.5)
    sh("-ss", str(tail_at), "-i", take, "-af", "areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse", "-ar", "44100", "-ac", "1", W + "rest.wav")
    g = vol(W + "rest.wav") - vol(W + "greet.wav")
    sh("-i", W + "greet.wav", "-af", f"volume={g:.2f}dB", W + "greet_m.wav")
    at1 = e["lines"][1]["at"]
    sh("-ss", str(at1), "-i", old, "-ar", "44100", "-ac", "1", W + "oldtail.wav")
    sh("-f", "lavfi", "-t", "0.5", "-i", "anullsrc=r=44100:cl=mono", W + "s05.wav")
    sh("-f", "lavfi", "-t", "0.4", "-i", "anullsrc=r=44100:cl=mono", W + "s04.wav")
    sh("-f", "lavfi", "-t", "0.55", "-i", "anullsrc=r=44100:cl=mono", W + "s055.wav")
    parts = [W + "s05.wav", W + "greet_m.wav", W + "s04.wav", W + "rest.wav", W + "s055.wav", W + "oldtail.wav"]
    new_at1 = sum(dur(p) for p in parts[:5])
    sh(*sum([["-i", p] for p in parts], []), "-filter_complex", "".join(f"[{k}:a]" for k in range(len(parts))) + f"concat=n={len(parts)}:v=0:a=1",
       "-c:a", "libmp3lame", "-b:a", "128k", W + i + ".final.mp3")
    delta = round(new_at1 - at1, 2)
    for l in e["lines"][1:]:
        if "at" in l: l["at"] = round(l["at"] + delta, 2)
    e["dur"] = round(dur(W + i + ".final.mp3"), 1)
    l0 = e["lines"][0]
    l0["t"] = re.sub(r"^Silav û rêz, guhdarên (hêja|delal)\.", "Silav û rêz guhdarên hêja.", l0["t"])
    for k in ("tr", "m"):
        if isinstance(l0.get(k), str):
            l0[k] = l0[k].replace("sevgili dinleyiciler", "değerli dinleyiciler").replace("Sevgili dinleyiciler", "Değerli dinleyiciler")
    print(i, "kayma", delta, "süre", e["dur"], "ses farkı", round(g, 1))
d["version"] = d.get("version", 0) + 1
json.dump(d, open(PJ, "w"), ensure_ascii=False, indent=1)
print("version", d["version"])
