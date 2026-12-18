"""Rojda radyo bölümlerinin girişini değiştirir (kullanıcının seçtiği "Silav_deneme_1": eleven_v4, ckb, seed 23, stability 0.5,
yalnız "Silav û rêz guhdarên hêja/delal." okunur, tek nefeste). Ardından silav_fix.py ile üretilen ilk satırın devamı ("Ez Rojda me…")
ve eski kaydın ikinci satırdan sonrası gelir. Eski sesler /home/claude/kew_pod/silav/orig/, temel podcasts.json 3aac657.
python3 silav_splice.py"""
import json, os, re, subprocess
W = "/home/claude/kew_pod/silav/"
PJ = os.path.join(os.path.dirname(__file__), "../../src/content/podcasts.json")
IDS = ["kmr-b2-03", "kmr-b2-04", "kmr-c1-01", "kmr-c1-02", "kmr-c1-03"]
GREET = {"hêja": W + "dene/Silav_deneme_1.mp3", "delal": W + "greet_delal_raw.mp3"}
TRIM = "silenceremove=start_periods=1:start_threshold=-40dB,areverse,silenceremove=start_periods=1:start_threshold=-40dB,areverse"


def sh(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)
def dur(f): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
def sil(f, d=0.08):
    o = subprocess.run(["ffmpeg", "-i", f, "-af", f"silencedetect=n=-35dB:d={d}", "-f", "null", "-"], capture_output=True, text=True).stderr
    return [(k, float(v)) for k, v in re.findall(r"silence_(start|end): ([0-9.]+)", o)]
def vol(f):
    o = subprocess.run(["ffmpeg", "-i", f, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.search(r"mean_volume: (-?[0-9.]+)", o).group(1))
def silence(t, f): sh("-f", "lavfi", "-t", str(t), "-i", "anullsrc=r=44100:cl=mono", f)


d = json.load(open(PJ))
silence(0.5, W + "s05.wav"); silence(0.4, W + "s04.wav"); silence(0.55, W + "s055.wav")
for i in IDS:
    e = next(x for x in d["episodes"] if x["id"] == i)
    l0 = e["lines"][0]
    word = "delal" if "guhdarên delal" in l0["t"] else "hêja"
    sh("-i", GREET[word], "-af", TRIM, "-ar", "44100", "-ac", "1", W + "greet.wav")
    take = f"{W}{i}.11.mp3"
    tail_at = next(v for k, v in sil(take) if k == "end" and v > 1.5)  # "Ez Rojda…" başlangıcı
    sh("-ss", str(tail_at), "-i", take, "-af", TRIM, "-ar", "44100", "-ac", "1", W + "rest.wav")
    g = vol(W + "rest.wav") - vol(W + "greet.wav")
    sh("-i", W + "greet.wav", "-af", f"volume={g:.2f}dB", W + "greet_m.wav")
    at1 = e["lines"][1]["at"]
    sh("-ss", str(at1), "-i", f"{W}orig/{i}.mp3", "-ar", "44100", "-ac", "1", W + "oldtail.wav")
    parts = [W + "s05.wav", W + "greet_m.wav", W + "s04.wav", W + "rest.wav", W + "s055.wav", W + "oldtail.wav"]
    new_at1 = sum(dur(p) for p in parts[:5])
    sh(*sum([["-i", p] for p in parts], []), "-filter_complex", "".join(f"[{k}:a]" for k in range(len(parts))) + f"concat=n={len(parts)}:v=0:a=1",
       "-c:a", "libmp3lame", "-b:a", "128k", f"{W}{i}.final.mp3")
    delta = round(new_at1 - at1, 2)
    for l in e["lines"][1:]:
        if "at" in l: l["at"] = round(l["at"] + delta, 2)
    e["dur"] = round(dur(f"{W}{i}.final.mp3"), 1)
    l0["t"] = l0["t"].replace("Silav û rêz,", "Silav û rêz")
    print(i, word, "kayma", delta, "süre", e["dur"], "ses farkı", round(g, 1))
d["version"] = 22  # canlıdaki 21'i geçsin
json.dump(d, open(PJ, "w"), ensure_ascii=False, indent=1)
print("version", d["version"])
