"""Add/replace episodes WITHOUT audio (read mode) from kew_pod/<src>.json into src/content/podcasts.json; bumps version.
Episodes that already have audio in the manifest keep it. Later, add.py <src> attaches the audio.
  python3 add_text.py deu eng2"""
import json, sys
D = "/home/claude/kew_pod/"; P = "/home/claude/kew/src/content/podcasts.json"
man = json.load(open(P)); have = {e["id"]: i for i, e in enumerate(man["episodes"])}
for src in sys.argv[1:]:
    for e in json.load(open(D + src + ".json"))["episodes"]:
        if e["id"] in have:
            old = man["episodes"][have[e["id"]]]
            if old.get("audio"):
                e["audio"], e["dur"] = old["audio"], old.get("dur")
                for l, o in zip(e["lines"], old["lines"]):
                    if "at" in o: l["at"] = o["at"]
            man["episodes"][have[e["id"]]] = e
        else:
            man["episodes"].append(e)
order = {"kmr": 0, "ckb": 1, "eng": 2, "deu": 3}; lv = {"A1": 0, "A2": 1, "B1": 2, "B2": 3, "C1": 4, "C2": 5}
man["episodes"].sort(key=lambda e: (order.get(e["course"], 9), lv[e["lvl"]], e["n"]))
man["version"] += 1
json.dump(man, open(P, "w"), ensure_ascii=False, indent=1)
print(len(man["episodes"]), "episodes, version", man["version"])
