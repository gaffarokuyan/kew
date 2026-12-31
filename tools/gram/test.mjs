// Cümle motorunun testi: node tools/gram/test.mjs (Kotlin'e taşınınca aynı cümleler orada da geçmeli)
import A from "node:assert"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
const d = fs.mkdtempSync(path.join(os.tmpdir(), "gram-")); const load = async (f) => { const o = path.join(d, f + ".mjs"); fs.copyFileSync(new URL(`../../src/lib/gram/${f}.js`, import.meta.url), o); return import(pathToFileURL(o).href); };
const { QE: Q } = await load("engine"), C = await load("past"); let g = 0, n = 0;
const t = (a, acc, ok, re) => { const r = Q.grade(a, acc); n++; A.equal(r.ok, ok, a); if (re) A.match((r.msg || "") + (r.note || ""), re); };
t("I didn't finish my homework", ["I did not finish my homework."], true); t("I didn’t finished my homework", ["I did not finish my homework."], false, /finished → finish/); t("Did you called your mother", ["Did you call your mother?"], false, /called → call/);
t("i go to istanbul last summer", ["I went to Istanbul last summer."], false, /go → went/); t("i goed to istanbul last summer", ["I went to Istanbul last summer."], false, /düzensiz/); t("We visted our grandmother on sunday", ["We visited our grandmother on Sunday."], true, /visited/);
t("You call your mother?", ["Did you call your mother?"], false, /Did/); t("bougth", ["bought"], true); t("saws", ["saw"], false);
for (let w = 0; w < 6; w++) for (let i = 0; i < Q.DO.length; i++) for (let k = 0; k < 3; k++) for (const kind of "+-?") { const s = Q.make(w, i, k, kind); g++; for (const a of [...s.acc, s.show]) A(Q.grade(a, s.acc).ok, a); const bad = kind === "+" ? s.acc[0].replace(s.p, s.b) : s.acc[0].replace(new RegExp("\\b" + s.b + "\\b"), s.p); A(!Q.grade(bad, s.acc).ok, bad); }
for (const k in C.TRAPS) { const T = C.TRAPS[k], acc = T.alt ? [T.right, ...C.expand(T.alt)] : [T.right]; A(Q.grade(T.right, acc).ok, k); A(!Q.grade(T.wrong, acc).ok, "yanlış kabul edildi " + k); for (const [, p] of T.items) { const a = C.expand(p); for (const x of a) { n++; A(Q.grade(x, a).ok, x); if (T.bad) A(!T.bad.test(Q.words(x).join(" ")), x); } } }
for (const k in C.EX) { const e = C.EX[k]; if (e.k === "write") for (const x of e.a) A(Q.grade(x, e.a).ok, x); if (e.k === "err" && e.at >= 0) A(e.t.split(" ")[e.at] !== e.a[0], k); }
for (const i of [16, 17, 18, 19, 20, 21]) console.log(["+", "-", "?"].map((q) => Q.make(i % 6, i, 0, q)).map((x) => `${x.tr} = ${x.show}`).join(" | "));
console.log("tamam: üretilen", g, "denetlenen", n);
