import { ALLWORDS, courseId, NODE, SECTIONS, UNIT, UNITS, WORD, type NodeT, type SentRow, type Unit, type Word } from "./course";
import { M, locale } from "./i18n";
import { hasAudio } from "./audio";
import { speakOn } from "./speech";
import { getS, learned, need } from "./store";
import { anyDrill, dueRules, gapOf, hasGram, sentTraps, type GramEx } from "./gram";

export type W = { ku: string; m: string; pic: string | null; unit?: string };
export type Ex =
  | { t: "new"; w: W }
  | { t: "mc" | "mcr" | "listen"; w: W; opts: string[] }
  | { t: "pic"; w: W; cards: W[] }
  | { t: "match"; pairs: W[] }
  | { t: "build"; prompt: string; ans: string; toks: string[]; say: string; rev?: boolean; rule?: string }
  | GramEx
  | { t: "fill"; s: SentRow; j: number; opts: string[]; ans: string; rule?: string }
  | { t: "type"; w: W }
  | { t: "speak"; w: W; sent?: boolean; recall?: boolean }
  | { t: "recall"; w: W }
  | { t: "tip"; unit: string }
  | { t: "sound"; w: W; opts: [string, string]; ans: string; letters: boolean }
  | { t: "tf"; s: SentRow; shown: string; ok: boolean };

export const shuffle = <T,>(a: T[]): T[] => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = <T,>(a: T[], n: number) => shuffle(a).slice(0, n);
/** English answers: one apostrophe, and contractions spelled out, so «I'm» and «I am» both pass. */
const CONTR: [RegExp, string][] = [[/\bcan't\b/g, "cannot"], [/\bwon't\b/g, "will not"], [/\bshan't\b/g, "shall not"], [/n't\b/g, " not"], [/'m\b/g, " am"], [/'re\b/g, " are"], [/'ve\b/g, " have"], [/'ll\b/g, " will"], [/'d\b/g, " would"], [/\bcan not\b/g, "cannot"], [/\b(it|that|he|she|what|where|who|there|here|how)'s\b/g, "$1 is"], [/\blet's\b/g, "let us"]];
const enNorm = (s: string) => { let x = s.toLowerCase().replace(/[’‘`]/g, "'"); for (const [a, b] of CONTR) x = x.replace(a, b); return x; };
/** German answers: umlauts may be typed as ae/oe/ue and ß as ss. */
const deNorm = (s: string) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[’‘`]/g, "'");
export const norm = (s: string) =>
  (courseId() === "eng" ? enNorm(String(s).normalize("NFC")) : courseId() === "deu" ? deNorm(String(s).normalize("NFC")) : String(s).normalize("NFC").toLocaleLowerCase(locale() === "tr" ? "tr" : "en"))
    // Arabic-script Kurdish: unify Arabic/Persian letter variants and drop marks
    .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ە").replace(/ه‍/g, "ە").replace(/[\u064B-\u0652\u200C\u200D\u0640]/g, "")
    .replace(/[.,!?¿;:'’"«»…\-،؟؛]/g, " ").replace(/\s+/g, " ").trim();
export function lev(a: string, b: string) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
const toW = (w: [string, string, string?]): W => ({ ku: w[0], m: w[1], pic: w[2] ?? null });
export const mean = (w: { m: string }) => M(w.m);

function distract(correct: W, field: "ku" | "m", pool: W[], n: number) {
  const val = (w: W) => (field === "ku" ? w.ku : mean(w));
  const seen = new Set([norm(val(correct))]); const out: string[] = [];
  for (const w of shuffle(pool).concat(shuffle(ALLWORDS as W[]))) {
    const v = val(w); if (!seen.has(norm(v))) { seen.add(norm(v)); out.push(v); }
    if (out.length >= n) break;
  }
  return out;
}
const mcEx = (w: W, pool: W[]): Ex => ({ t: "mc", w, opts: shuffle([w.ku, ...distract(w, "ku", pool, 2)]) });
const mcrEx = (w: W, pool: W[]): Ex => ({ t: "mcr", w, opts: shuffle([mean(w), ...distract(w, "m", pool, 2)]) });
const lsEx = (w: W, pool: W[]): Ex => ({ t: "listen", w, opts: shuffle([w.ku, ...distract(w, "ku", pool, 2)]) });

export function buildEx(s: SentRow, u: Unit, rev = false): Ex {
  const [ku, m] = s;
  if (!rev) {
    const toks = ku.split(" ");
    const extra = pick(u.words.map((w) => w[0].split(" ")[0].toLowerCase()).filter((x) => !toks.map(norm).includes(norm(x))), 2);
    return { t: "build", prompt: M(m), ans: ku, toks: shuffle([...toks, ...extra]), say: ku };
  }
  const base = M(m), toks = base.split(" ");
  const others = UNITS.flatMap((x) => x.sents.map((s) => M(s[1]))).join(" ").split(" ").filter((x) => x && !toks.map(norm).includes(norm(x)));
  return { t: "build", prompt: ku, ans: base, toks: shuffle([...toks, ...pick([...new Set(others)], 2)]), say: ku, rev: true };
}

/** Speaking exercises run on A1 for now (short words and sentences the recogniser handles well). */
const canSpeak = (u: Unit) => (courseId() === "kmr" || courseId() === "ckb") && ["A1", "A2"].includes(SECTIONS[u.si]?.lvl) && speakOn();
/** Recall: produce the word from its meaning (stronger memory than picking from options). */
const recallEx = (w: W): Ex => ({ t: "recall", w });

export function genLearn(n: NodeT, voice: boolean, known: Record<string, { seen: number }>): Ex[] {
  const u = UNIT[n.unit], [a, b] = n.range!, pool = u.words.map(toW), fresh = pool.slice(a, b), prev = pool.slice(0, a);
  const head: Ex[] = [], ex: Ex[] = [];
  fresh.forEach((w, i) => { if (!known[w.ku]?.seen) head.push({ t: "new", w }); head.push(i % 2 ? mcrEx(w, pool) : mcEx(w, pool)); });
  const picd = fresh.concat(prev).filter((w) => w.pic);
  if (picd.length) { const w = pick(picd, 1)[0], others = pick(pool.filter((x) => x.pic && x.ku !== w.ku), 3); if (others.length >= 2) ex.push({ t: "pic", w, cards: shuffle([w, ...others]) }); }
  const mixd = shuffle(fresh.concat(pick(prev, 2)));
  if (voice) mixd.filter((w) => hasAudio(w.ku)).slice(0, 2).forEach((w) => ex.push(lsEx(w, pool)));
  mixd.slice(2, 4).forEach((w) => ex.push(mcrEx(w, pool)));
  if (prev.length) pick(prev, Math.min(2, prev.length)).forEach((w) => ex.push(recallEx(w)));
  else if (fresh.length >= 3) ex.push(recallEx(pick(fresh, 1)[0]));
  const mp = fresh.concat(prev); if (mp.length >= 4) ex.push({ t: "match", pairs: pick(mp, Math.min(5, mp.length)) });
  if (a > 0 || u.words.length <= 5) ex.push(buildEx(pick(u.sents, 1)[0], u));
  const heard = fresh.filter((w) => hasAudio(w.ku));
  if (voice && heard.length) ex.push({ t: "type", w: pick(heard, 1)[0] });
  if (voice && canSpeak(u)) { const sw = pick(fresh.filter((w) => hasAudio(w.ku)), 1)[0]; if (sw) ex.push({ t: "speak", w: sw }); }
  return head.concat(shuffle(ex));
}
export function genSent(n: NodeT, voice: boolean): Ex[] {
  const u = UNIT[n.unit], pool = u.words.map(toW), ex: Ex[] = [];
  shuffle(u.sents).forEach((s, i) => {
    ex.push(buildEx(s, u, i % 2 === 1));
    const cand = s[0].split(" ").map((tk, j) => ({ tk, j, c: tk.replace(/[.,!?]/g, "") })).filter((x) => WORD[x.c] || WORD[x.c.toLowerCase()]);
    if (cand.length && i < 3) {
      const c = pick(cand, 1)[0], w = (WORD[c.c] || WORD[c.c.toLowerCase()]) as W;
      // grammar units: the word is typed from memory instead of picked from three options
      if (hasGram(u.id)) ex.push(gapOf(s[0], M(s[1]), c.c));
      else ex.push({ t: "fill", s, j: c.j, opts: shuffle([c.c, ...distract(w, "ku", pool, 2)]), ans: c.c });
    }
  });
  const hs = u.sents.filter((s) => hasAudio(s[0]));
  if (voice && hs.length) { const s = pick(hs, 1)[0]; ex.push({ t: "type", w: { ku: s[0], m: s[1], pic: null } }); }
  ex.push({ t: "match", pairs: pick(pool, Math.min(5, pool.length)) });
  // «Doğru mu, yanlış mı?»: a sentence with its own meaning, or with another sentence's meaning.
  if (u.sents.length >= 3) {
    const [s, o] = pick(u.sents, 2), right = Math.random() < 0.5;
    ex.push({ t: "tf", s, shown: right ? M(s[1]) : M(o[1]), ok: right });
  }
  const out = shuffle(ex).slice(0, hasGram(u.id) ? 9 : 12);
  if (hasGram(u.id)) out.push(...sentTraps(u.id));
  if (voice && canSpeak(u)) {
    const ss = u.sents.filter((s) => hasAudio(s[0]) && s[0].split(" ").length <= 6);
    if (ss.length) { const s = pick(ss, 1)[0]; out.splice(Math.min(out.length, 3 + Math.floor(Math.random() * 5)), 0, { t: "speak", w: { ku: s[0], m: s[1], pic: null }, sent: true }); }
  }
  return out;
}
/** «Söyle bakalım»: only the meaning is shown and the learner says it in Kurdish. For people who understand but do not dare to speak. */
export function genSpeak(keys: string[], n = 8): Ex[] {
  const ws = keys.map((k) => WORD[k]).filter((w) => w && hasAudio(w.ku) && ["A1", "A2"].includes(SECTIONS[UNIT[w.unit!]?.si]?.lvl)) as W[];
  const known = new Set(ws.map((w) => w.unit));
  const sents = UNITS.filter((u) => known.has(u.id)).flatMap((u) => u.sents).filter((s) => hasAudio(s[0]) && s[0].split(" ").length <= 5);
  const words = pick(ws, Math.min(ws.length, n - Math.min(3, sents.length)));
  return [...words.map((w): Ex => ({ t: "speak", w, recall: true })), ...pick(sents, n - words.length).map((s): Ex => ({ t: "speak", w: { ku: s[0], m: s[1], pic: null }, sent: true, recall: true }))];
}
export function genReview(keys: string[], voice: boolean, listenOnly = false, n = 99, strong: (k: string) => number = () => 0): Ex[] {
  const ex: Ex[] = []; const ws = keys.map((k) => WORD[k]).filter(Boolean) as Word[];
  ws.forEach((w, i) => {
    const pool = ALLWORDS.filter((x) => x.unit === w.unit) as W[];
    if (listenOnly) { if (!hasAudio(w.ku)) { ex.push(mcrEx(w, pool)); return; } ex.push(i % 2 && voice ? { t: "type", w } : lsEx(w, pool)); return; }
    if (strong(w.ku) >= 2 && i % 2 === 0) { ex.push(recallEx(w)); return; }
    const r = i % 4, pics = pool.filter((x) => x.pic && x.ku !== w.ku);
    ex.push(r === 0 ? mcEx(w, pool) : r === 2 && voice && hasAudio(w.ku) ? lsEx(w, pool) : r === 3 && w.pic && pics.length >= 2 ? { t: "pic", w, cards: shuffle([w, ...pick(pics, 3)]) } : mcrEx(w, pool));
  });
  if (!listenOnly && ws.length >= 4) ex.push({ t: "match", pairs: pick(ws, Math.min(5, ws.length)) });
  return shuffle(ex).slice(0, n);
}
export function genJump(uid: string, voice: boolean): Ex[] {
  const ui = UNITS.findIndex((u) => u.id === uid);
  const keys = [...new Set(UNITS.slice(0, ui).flatMap((x) => x.words.map((w) => w[0])))];
  const exs = genReview(pick(keys, 10), voice, false, 10);
  pick(UNITS.slice(Math.max(0, ui - 3), ui), 2).forEach((x) => exs.push(buildEx(pick(x.sents, 1)[0], x, Math.random() < 0.5)));
  return shuffle(exs);
}
/** «Efsane» (legendary) challenge for a finished unit: no multiple choice — recall, typing and both-way sentence building. */
export function genLegend(uid: string, voice: boolean): Ex[] {
  const u = UNIT[uid]; const ws = shuffle(u.words.map(toW));
  const ex: Ex[] = ws.slice(0, 6).map((w, i) => (voice && i % 3 === 2 && hasAudio(w.ku) ? { t: "type", w } : recallEx(w)) as Ex);
  pick(u.sents, 4).forEach((s, i) => ex.push(buildEx(s, u, i % 2 === 1)));
  ex.push({ t: "match", pairs: pick(ws, Math.min(5, ws.length)) });
  return shuffle(ex);
}
export const nodeOf = (id: string) => NODE[id];
/** Every Kurmancî string an exercise might speak — used to warm the audio player. */
export const exTexts = (e: Ex): string[] =>
  e.t === "tip" || e.t === "gr" || e.t === "film" || e.t === "board" || e.t === "own" || e.t === "warm" || e.t === "rule" || e.t === "guess" ? [] : "w" in e ? [e.w.ku] : e.t === "match" ? e.pairs.map((w) => w.ku) : e.t === "build" ? [e.say] : e.t === "fill" ? [e.s[0]] : [];

/** «My mistakes» mini lesson: grammar tip of each unit the learner stumbled in, then those sentences and words again. */
export function genMistakes(words: string[], sents: string[], voice: boolean): Ex[] {
  const ex: Ex[] = []; const seenU = new Set<string>();
  const found = sents.map((ku) => { const u = UNITS.find((x) => x.sents.some((s) => s[0] === ku)); return u ? { u, s: u.sents.find((s) => s[0] === ku)! } : null; }).filter(Boolean) as { u: Unit; s: SentRow }[];
  found.slice(-6).forEach(({ u, s }) => {
    if (u.tips?.length && !seenU.has(u.id)) { seenU.add(u.id); ex.push({ t: "tip", unit: u.id }); }
    ex.push(buildEx(s, u, false));
  });
  const wex = genReview(words.slice(-8), voice);
  return ex.concat(shuffle(wex)).slice(0, 14);
}

/** What today's review is made of: words first saved but never practised, then the most overdue, then missed sentences. */
export function dailyPlan() {
  const s = getS(), lw = learned(s);
  const fresh = lw.filter((k) => !s.words[k].seen).slice(0, 3);
  const old = lw.filter((k) => s.words[k].seen).sort((a, b) => need(b) - need(a) || s.words[a].s - s.words[b].s).slice(0, 6 - fresh.length);
  const row = (ku: string) => { for (const u of UNITS) { const x = u.sents.find((y) => y[0] === ku); if (x) return { u, s: x }; } return null; };
  const sents = [...s.msents].reverse().map(row).filter(Boolean).slice(0, 3) as { u: Unit; s: SentRow }[];
  return { fresh, old, sents };
}
/** «Günün tekrarı»: words about to be forgotten, sentences that went wrong and a little listening. About three minutes. */
export function genDaily(voice: boolean): Ex[] {
  const { fresh, old, sents } = dailyPlan(), s = getS(), lw = learned(s).map((k) => WORD[k] as W); const own = new Set([...fresh, ...old]);
  const head = fresh.flatMap((k): Ex[] => { const w = WORD[k] as W; return [{ t: "new", w }, mcrEx(w, lw.length > 5 ? lw : (ALLWORDS as W[]))]; });
  const ex: Ex[] = [...fresh.map((k) => recallEx(WORD[k] as W)), ...genReview(old, voice, false, 99, (k) => s.words[k]?.s ?? 0).filter((x) => x.t !== "match")];
  sents.forEach(({ u, s: r }) => ex.push(buildEx(r, u)));
  // sentences of units whose sentence stop is finished: one to build when nothing went wrong lately, one to write down by ear
  const done = UNITS.filter((u) => s.done[`${u.id}:s`]);
  if (!sents.length && done.length) { const u = pick(done, 1)[0]; if (u.sents.length) ex.push(buildEx(pick(u.sents, 1)[0], u)); }
  if (voice) {
    const say = pick(done, 6).flatMap((u) => u.sents).filter((x) => hasAudio(x[0]) && x[0].split(" ").length <= 5);
    if (say.length) { const x = pick(say, 1)[0]; ex.push({ t: "type", w: { ku: x[0], m: x[1], pic: null } }); }
    pick(learned(s).filter((k) => !own.has(k) && hasAudio(k)), 2).forEach((k) => { const w = WORD[k] as W; ex.push(lsEx(w, ALLWORDS.filter((x) => x.unit === w.unit) as W[])); });
  }
  dueRules(s).slice(0, 3).forEach((k) => ex.push(anyDrill(k, M("Kural tekrarı|Rule review|Regel wiederholen")) as Ex));
  return head.concat(shuffle(ex));
}

/* ---------- sound contrasts (letters Turkish speakers merge) ---------- */
const PAIRS: [string, string][] = [["x", "h"], ["q", "k"], ["ê", "î"], ["e", "ê"], ["i", "î"], ["u", "û"], ["ç", "c"], ["ş", "s"]];
/** Minimal pairs (berê/berî, sîr/şîr …) and «which sound did you hear?» drills, built from words that have audio. */
export function genSounds(n = 10): Ex[] {
  const ws = (ALLWORDS as W[]).filter((w) => !w.ku.includes(" ") && hasAudio(w.ku));
  const lower = (x: string) => x.toLocaleLowerCase("en-US");
  const minimal: Ex[] = [];
  for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) {
    const a = lower(ws[i].ku), b = lower(ws[j].ku); if (a.length !== b.length || a === b) continue;
    let d = -1, k = 0; for (let c = 0; c < a.length; c++) if (a[c] !== b[c]) { d = c; k++; }
    if (k === 1 && PAIRS.some(([p, q]) => (a[d] === p && b[d] === q) || (a[d] === q && b[d] === p))) {
      const tgt = Math.random() < 0.5 ? ws[i] : ws[j];
      minimal.push({ t: "sound", w: tgt, opts: shuffle([ws[i].ku, ws[j].ku]) as [string, string], ans: tgt.ku, letters: false });
    }
  }
  const spot: Ex[] = [];
  PAIRS.slice(0, 4).forEach(([p, q]) => {
    const has = (w: W, c: string) => lower(w.ku).includes(c);
    const withP = ws.filter((w) => has(w, p) && !has(w, q)), withQ = ws.filter((w) => has(w, q) && !has(w, p));
    pick(withP, 2).concat(pick(withQ, 2)).forEach((w) => spot.push({ t: "sound", w, opts: [p, q], ans: has(w, p) ? p : q, letters: true }));
  });
  return shuffle(pick(minimal, Math.ceil(n / 2)).concat(pick(spot, n))).slice(0, n);
}
