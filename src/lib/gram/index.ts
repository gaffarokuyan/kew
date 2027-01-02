/**
 * Grammar lessons ("Konu"): the voiced film, typed exercises that explain the mistake, and rule memory.
 * A unit gets these stops when it is listed in GRAM_PLAN (course.ts); units without a plan work as before.
 */
import { courseId, UNITS } from "@/lib/course";
import { recorded } from "@/lib/audio";
import { day, dayAdd, getS, type State } from "@/lib/store";
import { QE as ENGINE } from "./engine";
import * as RAW from "./past";
import { checkGap, isUnitRule, unitDrill, unitRuleEx, unitRuleName, unitRuleText, type Shown } from "./unit";
import type { SentRow } from "@/lib/course";

export type Grade = { ok: boolean; note?: string; msg?: string; tag?: string };
type Made = { tr: string; acc: string[]; kind: string; b: string; p: string; o: string; w: string; show: string };
type Engine = {
  grade: (a: string, acc: string[]) => Grade; why: (a: string, t: string) => Grade; words: (s: string) => string[];
  random: (kind: string, rnd?: () => number, used?: Set<string>, allow?: string[] | null) => Made;
  free: (text: string) => { s: string; ok: boolean; msg: string }[];
};
export const QE = ENGINE as unknown as Engine;
export type Beat = { a?: string; say?: string; ask?: string; o?: string[]; ok?: number; c: string; b: string[]; m?: [number, string[]][] };
type Ders = { s: string; t: string; lead: string; btn: string; kind: "+" | "-" | "?"; notes: string[]; say: [string, string][]; no: string; yes: string; why: string };
type Trap = { n: string; wrong: string; right: string; alt?: string; tr: string; why: string; bad?: RegExp; items: [string, string][] };
type ExRow = { s: string; k: "gap" | "order" | "err" | "write"; t?: string; cue?: string; hear?: number; at?: number; ask?: string; a?: string[]; full: string; tr: string; rule: string };
export const FILM = RAW.FILM as unknown as Beat[][];
export const DERS = RAW.DERS as unknown as Ders[];
export const BOARD = RAW.BOARD as unknown as [string, string, string, string, string[]][];
export const ASK = RAW.ASK as unknown as Record<string, string>;
export const IRREG = RAW.IRREG as unknown as [string, string, string][];
export const TRAPS = RAW.TRAPS as unknown as Record<string, Trap>;
const EXS = RAW.EX as unknown as Record<string, ExRow>;
const FIND = RAW.FIND as unknown as [string, number, string][];
const expand = RAW.expand as (p: string) => string[];

/** One typed grammar exercise. `rule` is the pattern it trains; the memory follows rules, not words. */
export type Gr = {
  t: "gr"; k: "gap" | "err" | "write" | "build" | "fix" | "find" | "rule"; rule?: string; head?: string; test?: boolean; again?: boolean;
  ask?: string; text?: string; tr?: string; acc?: string[]; gaps?: string[]; cue?: string; hear?: boolean; at?: number;
  full: string; after?: string; help?: string; id?: string; show?: string;
};
export type GramEx = Gr | { t: "film" | "board"; n: number; intro?: boolean } | { t: "warm"; text: string; at: number; why: string; first: boolean } | { t: "rule"; k: string; ex: Shown | null } | { t: "guess"; s: SentRow; hot: number[]; opts: string[]; ans: string } | { t: "fill"; s: SentRow; j: number; opts: string[]; ans: string; rule?: string } | { t: "own" } | { t: "build"; prompt: string; ans: string; toks: string[]; say: string; rev?: boolean; rule?: string };

/* ---------- which rules and exercises belong to which unit ---------- */
type Plan = { verbs: string[] | null; write: string[]; traps: string[]; sent: string[]; rules: string[] };
const PLAN: Record<string, Plan> = {
  en_past: { verbs: ["watch", "cook", "stay", "call", "visit", "play", "clean", "finish", "wash", "walk", "go", "buy", "eat"], write: ["film", "hw", "fin", "study", "mum", "phone"], traps: ["third", "art", "plural"], sent: ["heshe"], rules: ["past", "base", "ask"] },
  en_irr: { verbs: null, write: ["ist", "gave", "sea", "sand", "said"], traps: ["agree", "there", "listen"], sent: ["very", "open"], rules: [] },
};
export const hasGram = (unit: string) => courseId() === "eng" && !!PLAN[unit];
export const topicTitle = (n: number) => DERS[n].t;
export const CORE = ["past", "base", "ask"];
const KIND: Record<string, string> = { past: "+", base: "-", ask: "?" };
const CORE_NAME: Record<string, [string, string]> = { past: ["Olumlu geçmiş", "I went home."], base: ["Olumsuz geçmiş", "I didn’t go home."], ask: ["Geçmişte soru", "Did you go home?"] };
export const ruleName = (k: string) => isUnitRule(k) ? unitRuleName(k) : CORE_NAME[k]?.[0] ?? TRAPS[k]?.n ?? k;
export const ruleEx = (k: string) => isUnitRule(k) ? unitRuleEx(k) : courseId() !== "eng" ? "" : CORE_NAME[k]?.[1] ?? TRAPS[k]?.right ?? "";
/** Short rule text for the «Kuralı göster» box. */
export const ruleText = (k: string) => { if (isUnitRule(k)) return unitRuleText(k); const i = CORE.indexOf(k); return i >= 0 ? DERS[i].lead : TRAPS[k]?.why ?? ""; };
/** Every rule taught so far in the course, in path order. */
export const ALL_RULES = Object.values(PLAN).flatMap((p) => [...p.rules, ...p.traps, ...p.sent]);
const UNIT_OF: Record<string, string> = Object.fromEntries(Object.entries(PLAN).flatMap(([u, p]) => [...p.rules, ...p.traps, ...p.sent].map((k) => [k, u])));

const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((x) => x[1]);

/* ---------- memory: a rule comes back after 1, 3, 7 and 21 days, always with a new sentence ---------- */
export type RuleMem = { lv: number; due: string; hit: number; all: number };
export type GramState = { mem: Record<string, RuleMem>; tests: { d: string; s: number; late?: boolean }[]; used: Record<string, number> };
const GAPS = [1, 3, 7, 21, 45];
export function rateRule(s: State, k: string, ok: boolean) {
  const g = (s.gram ??= { mem: {}, tests: [], used: {} }), td = day(), c = g.mem[k];
  if (!c) { g.mem[k] = { lv: 0, due: dayAdd(td, 1), hit: +ok, all: 1 }; return; }
  c.all++; c.hit += +ok;
  if (!ok) { c.lv = 0; c.due = dayAdd(td, 1); }
  else if (td >= c.due) { c.lv = Math.min(4, c.lv + 1); c.due = dayAdd(td, GAPS[c.lv]); }
}
export const dueRules = (s: State = getS()) => Object.keys(s.gram?.mem ?? {}).filter((k) => ruleEx(k) && s.gram!.mem[k].due <= day());
/** One exercise for a rule of any kind. */
export const anyDrill = (k: string, head?: string, o: Parameters<typeof drill>[2] = {}): GramEx => (isUnitRule(k) ? unitDrill(k, head)! : drill(k, head, o));
/** The delayed test is offered 14 days after the first one. */
export function test14Due(s: State = getS()) {
  const t = s.gram?.tests ?? []; const first = t.find((x) => !x.late);
  return courseId() === "eng" && !!first && !t.some((x) => x.late) && day() >= dayAdd(first.d, 14);
}

/* ---------- exercises ---------- */
/** First try at a new rule: the app's own word tiles, with the form learners wrongly reach for among them. */
function tilesEx(k: string, verbs: string[] | null, used: Set<string>): GramEx {
  const x = QE.random(KIND[k], Math.random, used, verbs), ans = x.acc[0], extra = k === "past" ? [x.b, "did"] : k === "base" ? [x.p, "was"] : [x.p, "Was"];
  return { t: "build", rule: k, prompt: x.tr, ans, toks: shuffle([...ans.split(" "), ...extra]), say: recorded(ans) ? ans : "" };
}
/** A sentence the learner has not seen for this rule. */
export function drill(k: string, head?: string, o: { help?: boolean; verbs?: string[] | null; used?: Set<string>; test?: boolean } = {}): Gr {
  if (KIND[k]) {
    const x = QE.random(KIND[k], Math.random, o.used ?? new Set(), o.verbs ?? null);
    return { t: "gr", k: "build", rule: k, head, tr: x.tr, acc: x.acc, full: x.show, test: o.test, show: `${x.o} ${x.w}`, help: o.help ? `<b>${x.b}</b>${k === "past" && !x.p.endsWith("ed") ? ` (${x.p})` : ""} · <b>${x.o}</b> · <b>${x.w}</b>` : undefined };
  }
  const T = TRAPS[k];
  // written straight to the state (like markWord): lessons are built while rendering, so nobody may be notified here
  const S = getS(), g = (S.gram ??= { mem: {}, tests: [], used: {} }); const n = g.used[k] ?? 0; g.used[k] = n + 1;
  const [tr, p] = T.items[n % T.items.length], acc = expand(p);
  return { t: "gr", k: "build", rule: k, head, tr, acc, full: /[.?!]$/.test(acc[0]) ? acc[0] : acc[0] + ".", test: o.test };
}
const fix = (k: string): Gr => { const T = TRAPS[k]; return { t: "gr", k: "fix", rule: k, head: `Türkçe tuzağı: ${T.n}`, text: T.wrong, tr: T.tr, acc: T.alt ? [T.right, ...expand(T.alt)] : [T.right], full: T.right, after: T.why }; };
const trapSteps = (k: string): Gr[] => [fix(k), drill(k, "Aynı kural, yeni cümle")];
const fromRow = (id: string): Gr => {
  const x = EXS[id];
  return { t: "gr", id, k: x.k as Gr["k"], rule: x.s, text: x.t, tr: x.tr, full: x.full, ask: x.ask, cue: x.cue, hear: !!x.hear, at: x.at, after: x.rule, ...(x.k === "gap" ? { gaps: x.a } : { acc: x.a ?? [x.full] }) };
};
/** Typed gap from any course sentence: replaces the old three-option «Boşluğu doldur» in grammar units. */
export function gapOf(sent: string, tr: string, word: string): Gr {
  return { t: "gr", k: "gap", text: sent.split(" ").map((w) => (w.replace(/[.,!?]/g, "") === word ? "___" + (/[.,!?]$/.test(w) ? w.slice(-1) : "") : w)).join(" "), tr, gaps: [word], full: sent };
}
export const warmRules = (n: number) => dueRules().slice(0, n).map((k) => anyDrill(k, "Isınma: önceki günlerden"));
export function genTopic(unit: string, n: number): GramEx[] {
  const verbs = PLAN[unit].verbs, used = new Set<string>(), k = CORE[n], d = (r: string, head: string, help = false) => drill(r, head, { verbs, used, help });
  const show: GramEx[] = [{ t: "film", n }, { t: "board", n }, tilesEx(k, verbs, used), d(k, "Şimdi yaz", true)];
  if (n === 0) return [...[0, 2].map((i): GramEx => ({ t: "warm", text: FIND[i][0], at: FIND[i][1], why: FIND[i][2], first: i === 0 })), { t: "film", n, intro: true }, ...show.slice(1), d(k, "İpucu yok")];
  if (n === 1) return [...show, d(k, "İpucu yok"), d("past", "Bir de olumlusu")];
  return [...show, ...shuffle(["past", "base", "ask"]).map((r) => d(r, "Üçü karışık")), { t: "gr", k: "rule", full: "Geçmiş, cümlede yalnızca bir kez işaretlenir." }];
}
export function genWrite(unit: string): GramEx[] {
  const p = PLAN[unit];
  return [...warmRules(2), ...p.write.map(fromRow), ...(unit === "en_irr" ? [{ t: "own" } as GramEx] : []), ...p.traps.flatMap(trapSteps)];
}
/** Extra typed steps for the «Cümleler» stop of a grammar unit. */
export const sentTraps = (unit: string) => (PLAN[unit]?.sent ?? []).flatMap(trapSteps);
export const genRules = (n = 10, only?: string) => { if (only && ruleEx(only)) { const used = new Set<string>(); return [1, 2, 3, 4].map(() => anyDrill(only, ruleName(only), { used })); } const due = shuffle(dueRules()); return (due.length ? due : shuffle(Object.keys(getS().gram?.mem ?? {}).filter((k) => ruleEx(k)))).slice(0, n).map((k) => anyDrill(k, isUnitRule(k) ? ruleName(k) : `Tekrar: ${ruleName(k)}`)); };
export const genTest = (): Gr[] => { const used = new Set<string>(); return shuffle(["past", "past", "past", "base", "base", "base", "base", "ask", "ask", "ask"]).map((k, i) => drill(k, `${i + 1} / 10`, { used, test: true })); };
/** After a miss the same rule returns later in the lesson with a different sentence. */
export const another = (e: Gr): Gr => (e.k === "build" && e.rule ? { ...drill(e.rule, "Bir kez daha, yeni cümleyle"), again: true } : { ...e, again: true });

/* ---------- hints the learner can ask for ---------- */
const PRO: Record<string, string> = { i: "ben", you: "sen, siz", he: "o (erkek)", she: "o (kadın)", we: "biz", they: "onlar" };
const low = (s: string) => s.toLowerCase().replace(/[.,!?]/g, "");
/** The subject pronoun of a sentence: first word, or the second one in a question. */
const subj = (s: string) => s.split(" ").slice(0, 2).map(low).find((w) => PRO[w]);
const dots = (w: string) => w.replace(/^([“"']?\p{L})([^.,!?]*)/u, (_, a: string, b: string) => a + "·".repeat(Math.max(1, Math.min(8, b.length))));
/** «Tüyo»: first the thought, then the sentence with first letters. The answer itself comes only after these. */
export function helpOf(e: Gr): { s: string; big?: boolean }[] {
  if (e.k === "rule") return [{ s: "Örneğe bak: did gelince went yine <b>go</b> oldu. Ek almamış fiile ne denir?" }];
  const rule = e.rule && ruleText(e.rule) ? [{ s: ruleText(e.rule) }] : e.after ? [{ s: e.after }] : [];
  if (e.k === "gap") return [...rule, { s: (e.gaps ?? []).map(dots).join("   "), big: true }];
  if (e.k === "err") return [...rule, { s: e.at === -1 ? "Fiili ve did’i say. Belki de yanlış yoktur." : `Şu kelimeye bak: <b>${e.text!.split(" ")[e.at!]}</b>` }];
  const open = new Set(`${e.show ?? ""} ${e.text ?? ""}`.split(" ").map(low)), who = subj(e.full);
  const s = e.full.split(" ").map((w) => (low(w) === who || open.has(low(w)) ? w : dots(w))).join(" ");
  const first = who && e.k === "build" && CORE.includes(e.rule ?? "") ? [{ s: `Kim yaptı? <b>${PRO[who]}</b> = <b>${who === "i" ? "I" : who[0].toUpperCase() + who.slice(1)}</b>. ${ruleText(e.rule!)}` }] : rule;
  return [...first, { s, big: true }];
}

/* ---------- checking ---------- */
/** What the learner wrote → right or not, and the first useful reason in Turkish. */
export function check(e: Gr, val: string): Grade {
  if (e.k === "find") return +val === e.at ? { ok: true } : { ok: false, msg: "Bu kelime bugün için de aynı kalırdı. Zamanı değiştiren kelimeyi ara." };
  if (e.k === "rule") return /yal[ıi]n|birinci|ilk|1\.?|normal|k[oö]k|eks[iı]z|mastar|asl|asıl|temel|sade|de[ğg]i[şs]memi[şs]/.test(val.toLocaleLowerCase("tr")) ? { ok: true } : { ok: false, msg: "Yaklaş: finish, call… Bunlara ek gelmiş mi?" };
  if (e.k === "gap" && isUnitRule(e.rule)) return checkGap(e, val);
  if (e.k === "gap") {
    const v = val.split("\u0001"), parts = e.text!.split("___"); let note: string | undefined;
    for (let i = 0; i < e.gaps!.length; i++) {
      const g = QE.grade(v[i] ?? "", [e.gaps![i]]);
      if (!g.ok) return { ...QE.why(parts.reduce((s, p, j) => s + p + (v[j] ?? ""), ""), e.full), ok: false };
      note = g.note ?? note;
    }
    return { ok: true, note };
  }
  if (e.k === "err") {
    const [i, w] = val.split("\u0001");
    if (e.at === -1) return i === "-1" ? { ok: true } : { ok: false, msg: "Bu cümlede fiile bir daha bak: geçmiş yalnızca bir kez mi işaretli?" };
    if (i === "-1") return { ok: false, msg: "Bu cümlede bir hata var. Geçmiş kaç kez işaretlenmiş?" };
    if (+i !== e.at) return { ok: false, msg: "Hata başka bir kelimede. Geçmişi gösteren kelimeleri say." };
    const g = QE.grade(w ?? "", [e.acc![0]]); return g.ok ? g : { ok: false, msg: "Doğru kelimeyi buldun, şimdi yalın hâlini yaz." };
  }
  const g = QE.grade(val, e.acc ?? [e.full]), T = e.rule ? TRAPS[e.rule] : undefined;
  const want = subj(e.full), got = subj(val);
  if (!g.ok && e.k === "build" && want && got && want !== got && !(e.acc ?? []).some((a) => subj(a) === got)) return { ...g, msg: `Kim yaptı, bir daha bak: <b>${PRO[want]}</b> = <b>${want === "i" ? "I" : want[0].toUpperCase() + want.slice(1)}</b>.` };
  if (!g.ok && T && (e.k === "fix" || T.bad?.test(QE.words(val).join(" ")))) return { ...g, msg: T.bad?.test(QE.words(val).join(" ")) || g.tag === "kelime" ? T.why : g.msg };
  return g;
}

/** Path stop that teaches a rule, for "open the lesson" links. */
export const unitOfRule = (k: string) => UNITS.find((u) => u.id === UNIT_OF[k]);

/** Plain-text result a tester can paste into a message: no name, no typed text. */
export function summary(s: State = getS()) {
  const g = s.gram, a = g?.tests.find((x) => !x.late), b = g?.tests.find((x) => x.late);
  const rows = Object.entries(g?.mem ?? {}).filter(([, c]) => c.hit < c.all).sort((x, y) => x[1].hit / x[1].all - y[1].hit / y[1].all).slice(0, 6);
  return ["Quling: geçmiş zaman sonucu", `İlk test: ${a ? a.s : "-"}/10`, `14 gün sonra: ${b ? b.s : "-"}/10`, ...(rows.length ? ["Zorlayan kurallar:", ...rows.map(([k, c]) => `- ${ruleName(k)} (${c.hit}/${c.all})`)] : [])].join("\n");
}
