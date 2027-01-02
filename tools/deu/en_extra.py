"""Almanca podcast ve sahnelerin (fun.json) İngilizce anlamlarını ekler; kaynak tools/deu/en.json. Yeniden çalıştırmak zararsız."""
import json, pathlib
R = pathlib.Path(__file__).resolve().parents[2]; EN = json.loads((R / "tools/deu/en.json").read_text()); miss = []
def m(k, tr):
    if "|" in tr: return tr
    e = EN.get(f"{k}\t{tr}")
    if e is None: miss.append((k, tr)); return tr
    return f"{tr}|{e}"
p = R / "src/content/podcasts.json"; raw = p.read_text(); d = json.loads(raw)
for e in d["episodes"]:
    if e["course"] != "deu": continue
    e["name"] = m(e["title"], e["name"]); e["sub"] = m("#sub", e["sub"])
    for l in e["lines"]: l["m"] = m(l["t"], l["m"])
    for w in e["words"]: w[1] = m(w[0], w[1])
    for q in e["quiz"]: q["q"] = m("#Q", q["q"]); q["o"] = [m("#O", o) for o in q["o"]]
    for g in e.get("gram") or []: g["m"] = m(g["s"], g["m"])
def dump(path, raw, x):
    for kw in ({"separators": (",", ":")}, {}, {"indent": 1}, {"indent": 2}):
        if json.dumps(json.loads(raw), ensure_ascii=False, **kw) == raw.rstrip("\n"): break
    path.write_text(json.dumps(x, ensure_ascii=False, **kw) + ("\n" if raw.endswith("\n") else ""))
dump(p, raw, d)
p = R / "src/content/fun.json"; raw = p.read_text(); f = json.loads(raw)
def walk(o):
    if isinstance(o, list):
        for x in o: walk(x)
    elif isinstance(o, dict):
        for a, b in (("t", "m"), ("q", "m"), ("r", "rm"), ("tx", "m")):
            if a in o and b in o and isinstance(o[b], str): o[b] = m(o[a], o[b])
        if "title" in o: o["title"] = m("#title " + str(o.get("npc", "")), o["title"])
        for k, v in o.items():
            if k != "ch": walk(v)
        for c in o.get("ch", []): c[1] = m(c[0], c[1])
walk(f["deu"]); dump(p, raw, f); print("eksik", miss)
