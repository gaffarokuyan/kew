"""Juji'nin konuklu bölümlerine kapak bağlar (Aralık 2026, Canva: maskot Quling + konuk, Quling renkli stüdyo; önce Juji vardı).
Görseller gh-pages'te pod/quling2-<konuk>.jpg (Aralık 2026: önden bakan, gagası ortada turna; eski hâl quling-<konuk>.jpg). Yeniden çalıştırılabilir; podcasts.json version'ını artırır.
  python3 covers.py"""
import json
P = "/home/claude/kew/src/content/podcasts.json"; URL = "https://gaffarokuyan.github.io/kew/pod/quling2-{}.jpg"
MAP = {
 "kmr-a1-01": "rojda", "kmr-a1-02": "azad", "kmr-a1-03": "firoskar", "kmr-a1-04": "dayik", "kmr-a1-05": "berfin",
 "kmr-a2-01": "bapir", "kmr-a2-02": "azad", "kmr-a2-03": "bijisk", "kmr-a2-04": "bapir", "kmr-a2-05": "berfin", "kmr-a2-06": "serhed",
 "kmr-b1-01": "dapir", "kmr-b1-02": "hevi", "kmr-b2-01": "serhed", "kmr-b2-02": "dapir",
 "ckb-a1-01": "rojda", "ckb-a1-02": "azad", "ckb-a1-03": "firoskar", "ckb-a1-04": "serko", "ckb-a2-01": "bapir", "ckb-a2-02": "azad",
 "ckb-a2-03": "bijisk", "ckb-a2-04": "nazdar", "ckb-b1-01": "rojda", "ckb-b1-02": "nazdar", "ckb-b2-01": "azad", "ckb-b2-02": "serko",
}
m = json.load(open(P)); n = 0
for e in m["episodes"]:
    if e["id"] in MAP: e["cover"] = URL.format(MAP[e["id"]]); n += 1
m["version"] += 1
json.dump(m, open(P, "w"), ensure_ascii=False, indent=1)
print(n, "covers, version", m["version"], "| without cover:", [e["id"] for e in m["episodes"] if not e.get("cover")])
