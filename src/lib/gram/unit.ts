/**
 * «Kural» stop for every unit of every course: the unit's own notes, each shown on one of the unit's sentences
 * with the words that carry the rule in red, then practised. Examples are marked in tools/rules/*.txt (→ content/rules.json).
 * Units with their own voiced topics (GRAM_PLAN in course.ts) do not get this stop.
 */
import RULES from "@/content/rules.json";
import { recorded } from "@/lib/audio";
import { courseId, SECTIONS, UNIT, UNITS, type SentRow, type Unit } from "@/lib/course";
import { buildEx, lev, norm, pick, shuffle } from "@/lib/exercises";
import { M } from "@/lib/i18n";
import { isRtl } from "@/lib/script";
import { getS } from "@/lib/store";
import type { Grade, Gr, GramEx } from "./index";

const DATA = RULES as unknown as Record<string, Record<string, [number, number[]][]>>;
/** An example sentence of a rule; `hot` are the positions of the words that show it. */
export type Shown = { s: SentRow; hot: number[] };
/** Rule keys look like «unit#1»; the voiced topics use plain names («past»). */
export const isUnitRule = (k?: string) => !!k && k.includes("#");
const split = (k: string) => { const i = k.lastIndexOf("#"); return { u: UNIT[k.slice(0, i)] as Unit | undefined, i: +k.slice(i + 1) }; };
const bare = (w: string) => w.replace(/^[«"“]+|[.,!?;:…»"”؟،؛]+$/g, "");
const chunk = (x: Shown) => { const w = x.s[0].split(" "); return x.hot.map((i, n) => (n && x.hot[n - 1] !== i - 1 ? "… " : "") + bare(w[i])).join(" "); };

export function examples(k: string): Shown[] {
  const { u, i } = split(k); if (!u) return [];
  return (DATA[u.id]?.[i] ?? []).map(([si, hot]) => ({ s: u.sents[si], hot })).filter((x) => x.s && x.hot.every((h) => h < x.s[0].split(" ").length));
}
export const unitRuleName = (k: string) => { const { u, i } = split(k); return u?.tips?.[i] ? M(u.tips[i][0]) : ""; };
export const unitRuleText = (k: string) => { const { u, i } = split(k); return u?.tips?.[i] ? M(u.tips[i][1]) : ""; };
export const unitRuleEx = (k: string) => examples(k)[0]?.s[0] ?? "";

/** Typed in the learner's own hand when it is short; longer patterns and Arabic script are put together from tiles instead. */
const canType = (x: Shown, u: Unit) => !isRtl() && x.hot.length <= (SECTIONS[u.si]?.lvl === "A1" ? 2 : 3) && x.hot.length < x.s[0].split(" ").length;
function gap(k: string, x: Shown, head?: string, hear = false): Gr {
  const w = x.s[0].split(" ");
  return { t: "gr", k: "gap", rule: k, head, hear, tr: M(x.s[1]), full: x.s[0], after: unitRuleText(k), gaps: x.hot.map((i) => bare(w[i])), text: w.map((y, i) => (x.hot.includes(i) ? y.replace(bare(y), "___") : y)).join(" ") };
}
/** Other forms of the same kind from this unit and its neighbours: wrong here, but real words of the course. */
function others(x: Shown, u: Unit, n: number): string[] {
  const at = UNITS.indexOf(u), near = [u, UNITS[at - 1], UNITS[at + 1], UNITS[at - 2], UNITS[at + 2]].filter(Boolean);
  const all = near.flatMap((v) => shuffle(Object.keys(DATA[v.id] ?? {}).flatMap((i) => examples(`${v.id}#${i}`)))).filter((y) => y.hot.length === x.hot.length).map(chunk);
  const seen = new Set([norm(chunk(x))]), out: string[] = [];
  for (const c of all) { if (!seen.has(norm(c))) { seen.add(norm(c)); out.push(c); } if (out.length === n) break; }
  return out;
}
const build = (k: string, x: Shown, u: Unit): GramEx => ({ ...(buildEx(x.s, u) as Extract<GramEx, { t: "build" }>), rule: k });
function practise(k: string, x: Shown, u: Unit, head?: string): GramEx {
  if (canType(x, u)) return gap(k, x, head);
  if (x.hot.length === 1) { const o = others(x, u, 2); if (o.length === 2) { const ans = chunk(x); return { t: "fill", s: x.s, j: x.hot[0], opts: shuffle([ans, ...o]), ans, rule: k }; } }
  return build(k, x, u);
}
/** A rule that comes back another day, each time on the next of its sentences. */
export function unitDrill(k: string, head?: string): GramEx | null {
  const { u } = split(k), ex = examples(k); if (!u || !ex.length) return null;
  // written straight to the state (like markWord): lessons are built while rendering, so nobody may be notified here
  const S = getS(), g = (S.gram ??= { mem: {}, tests: [], used: {} }), n = g.used[k] ?? 0; g.used[k] = n + 1;
  return practise(k, ex[n % ex.length], u, head);
}
export const hasUnitRules = (id: string) => !!UNIT[id]?.tips?.length;
export function genUnitRules(id: string): GramEx[] {
  const u = UNIT[id], keys = (u.tips ?? []).map((_, i) => `${id}#${i}`), ex = keys.map(examples), out: GramEx[] = [], used = new Set<string>();
  const f = ex.findIndex((e) => e.length), first = f >= 0 ? ex[f][0] : null;
  if (first && first.hot.length < first.s[0].split(" ").length) { const o = others(first, u, 2); if (o.length === 2) out.push({ t: "guess", s: first.s, hot: first.hot, opts: shuffle([chunk(first), ...o]), ans: chunk(first) }); }
  const rest: [string, Shown][] = [];
  keys.forEach((k, i) => {
    const e = ex[i]; out.push({ t: "rule", k, ex: e[0] ?? null }); if (!e.length) return;
    // two sentences: build the one just shown, then fill the new one; a rule with a single sentence is practised once
    if (e[1]) out.push(build(k, e[0], u), practise(k, e[1], u)); else out.push(practise(k, e[0], u));
    e.slice(0, 2).forEach((x) => used.add(x.s[0]));
    e.slice(2).forEach((x) => rest.push([k, x]));
  });
  rest.slice(0, 3).forEach(([k, x]) => { out.push(practise(k, x, u)); used.add(x.s[0]); });
  const ear = shuffle(keys.flatMap((k, i) => ex[i].map((x) => [k, x] as const))).find(([, x]) => canType(x, u) && recorded(x.s[0]));
  if (ear && getS().set.voice) out.push(gap(ear[0], ear[1], undefined, true));
  // few examples of its own: the stop still ends with other sentences of the unit to build
  if (used.size < 3) pick(u.sents.filter((s) => !used.has(s[0])), 3 - used.size).forEach((s) => out.push(buildEx(s, u) as GramEx));
  return out;
}

/* Checking: the course's own spelling rules. A missing circumflex passes with a note; a wrong ending never does. */
const soft = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i");
const kurd = () => courseId() === "kmr" || courseId() === "zza";
function word(got: string, want: string): Grade {
  const a = norm(got), b = norm(want); if (a === b) return { ok: true };
  const note = M(`Kabul, ama yazımı <b>${want}</b> olmalı.|Accepted, but it is spelled <b>${want}</b>.|Gilt, aber man schreibt <b>${want}</b>.`);
  if (kurd() && soft(a) === soft(b)) return { ok: true, note };
  return b.length >= 6 && a.slice(0, 2) === b.slice(0, 2) && a.slice(-3) === b.slice(-3) && lev(a, b) === 1 ? { ok: true, note } : { ok: false };
}
export function checkGap(e: Gr, val: string): Grade {
  const v = val.split("\u0001"); let note: string | undefined;
  for (let i = 0; i < e.gaps!.length; i++) { const g = word(v[i] ?? "", e.gaps![i]); if (!g.ok) return { ok: false, msg: e.after }; note = g.note ?? note; }
  return { ok: true, note };
}
/** Rules of the active course the learner has met, due ones first. */
export const metRules = () => { const m = getS().gram?.mem ?? {}; return Object.keys(m).filter((k) => isUnitRule(k) && unitRuleEx(k)).sort((a, b) => m[a].due.localeCompare(m[b].due)); };
