// Ünite kurallarının örnekleri: tools/rules/*.txt → src/content/rules.json. Satır: ünite|kural=cümle:kelimeler;…  ("+" araya başka kelime girdiğini gösterir)
//   node tools/rules/pack.mjs      (her işaret cümlede aranır; bulunamayan satır hata verir)
import fs from "node:fs";
const R = new URL("../../", import.meta.url), out = {}; let bad = 0;
const cl = (w) => w.replace(/[.,!?;:؟،"«»]/g, "").toLocaleLowerCase("en");
for (const [f, c] of [["kmr", "course"], ["zza", "course_zza"], ["ckb", "course_ckb"], ["eng", "course_eng"], ["deu", "course_deu"]]) {
  const d = JSON.parse(fs.readFileSync(new URL(`src/content/${c}.json`, R))), U = Object.fromEntries(d.SECTIONS.flatMap((s) => s.units.map((u) => [u.id, u]))); let n = 0, tips = 0;
  for (const line of fs.readFileSync(new URL(`tools/rules/${f}.txt`, R), "utf8").trim().split("\n")) {
    const [id, ...rs] = line.split("|"), u = U[id]; if (!u) { console.log("ünite yok", id); bad++; continue; }
    const o = {}; for (const r of rs) {
      const [i, x] = [r.slice(0, r.indexOf("=")), r.slice(r.indexOf("=") + 1)]; if (!u.tips?.[+i]) { console.log("kural yok", id, i); bad++; continue; } n++;
      o[i] = x.split(";").map((e) => {
        const si = +e.slice(0, e.indexOf(":")), s = u.sents[si]?.[0]; if (!s) { console.log("cümle yok", id, e); bad++; return [0, []]; }
        const tk = s.split(" ").map(cl), hot = []; let from = 0;
        for (const part of e.slice(e.indexOf(":") + 1).split("+")) { const p = part.split(" ").map(cl); let k = -1; for (let j = from; j + p.length <= tk.length; j++) if (p.every((w, q) => w === tk[j + q])) { k = j; break; }
          if (k < 0) { console.log("bulunamadı", id, part, "|", s); bad++; } else { p.forEach((_, q) => hot.push(k + q)); from = k + p.length; } }
        const l = d.LAT?.[s]; if (l && l.split(" ").length !== tk.length) console.log("latin kelime sayısı farklı", id, s, l);
        return [si, hot]; });
    }
    out[id] = o;
  }
  const all = Object.values(U); tips = all.reduce((a, u) => a + (u.tips?.length ?? 0), 0);
  console.log(f, "ünite", all.length, "işaretli", all.filter((u) => out[u.id]).length, "kural", n + "/" + tips, "yok:", all.filter((u) => !out[u.id]).map((u) => u.id).join(" "));
}
if (bad) { console.log("HATA", bad); process.exit(1); }
fs.writeFileSync(new URL("src/content/rules.json", R), JSON.stringify(out));
