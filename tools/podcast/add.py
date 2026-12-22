"""Append/replace voiced episodes from kew_pod/<src>.json into src/content/podcasts.json and bump its version.
  python3 add.py kmr2 ckb3"""
import json, sys
D = "/home/claude/kew_pod/"; URL = "https://gaffarokuyan.github.io/kew/pod/"; P = "/home/claude/kew/src/content/podcasts.json"
man = json.load(open(P)); have = {e["id"]: i for i, e in enumerate(man["episodes"])}
for src in sys.argv[1:]:
    for e in json.load(open(D + src + ".json"))["episodes"]:
        a = json.load(open(f"{D}audio_dlg/{e['id']}.json")); assert len(a["at"]) == len(e["lines"]), (e["id"], len(a["at"]), len(e["lines"]))
        e["audio"] = URL + e["id"] + ".mp3"; e["dur"] = a["dur"]
        for l, t in zip(e["lines"], a["at"]): l["at"] = t
        if e["id"] in have: man["episodes"][have[e["id"]]] = e
        else: man["episodes"].append(e)
order = {"kmr": 0, "ckb": 1, "eng": 2, "deu": 3}; lv = {"A1": 0, "A2": 1, "B1": 2, "B2": 3, "C1": 4, "C2": 5}
man["episodes"].sort(key=lambda e: (order.get(e["course"], 9), lv[e["lvl"]], e["n"]))
man["version"] += 1
json.dump(man, open(P, "w"), ensure_ascii=False, indent=1)
print(len(man["episodes"]), "episodes, version", man["version"])
