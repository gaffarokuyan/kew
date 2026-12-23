import { addMine, ALLWORDS, ARB, courseId, LAT, META, scriptOf, WORD, type MyWord } from "./course";
import type { Episode } from "./podcast";
import { getS, update } from "./store";

/**
 * Words the learner saved from a podcast. They live in state.mine and are added to the WORD table when a course
 * loads (store.ts), so spaced repetition, cards and games treat them like any other word. They belong to no unit.
 */
const clean = (s: string) => s.toLowerCase().replace(/[.,!?;:«»"“”()¿¡…،؟؛]/g, "").replace(/[’‘]/g, "'").trim();
export type Known = { ku: string; m: string };
export type Chunk = { s: string; w: Known | null };

let courseMap = new Map<string, Known>(); let rev = -1;
function table() {
  if (rev !== META.rev) { courseMap = new Map(); for (const w of ALLWORDS) { const k = clean(w.ku); if (k && !courseMap.has(k)) courseMap.set(k, { ku: w.ku, m: w.m }); } rev = META.rev; }
  return courseMap;
}
/** Look like an ending on a known word but mean something else: heftan «weeks» is not heft «seven». */
const NOT_STEMS = new Set(["heftan", "willing"]);
/** Kurmancî endings: hevalê → heval. Short stems are skipped, they too often hit another word. */
const stem = (k: string, has: (x: string) => boolean) => {
  if (NOT_STEMS.has(k)) return null;
  const id = courseId();
  const ends = id === "kmr" ? ["ekê", "ekî", "ên", "an", "ek", "ê"] : id === "eng" ? ["'s", "ing", "ed", "es", "s"] : [];
  for (const e of ends) if (k.endsWith(e) && k.length - e.length >= 4 && has(k.slice(0, -e.length))) return k.slice(0, -e.length);
  return null;
};
/** The episode's own word list in the script on screen: shown word and meaning. */
export const epWords = (e: Episode): Known[] => e.words.map(([w, m, lat]) => ({ ku: scriptOf() === "lat" && lat ? lat : w, m }));
/** The course's spelling and meaning of a word when it teaches it, otherwise the episode's. */
export const asKnown = (w: Known): Known => table().get(clean(w.ku)) ?? w;

/** Cuts a transcript line into chunks; known words and phrases (up to three words) carry their meaning. */
export function chunks(text: string, own: Known[]): Chunk[] {
  const c = table(), o = new Map(own.map((w) => [clean(w.ku), w])); const find = (k: string) => c.get(k) ?? o.get(k) ?? null;
  const toks = text.split(/\s+/).filter(Boolean), out: Chunk[] = [];
  for (let i = 0; i < toks.length;) {
    let n = Math.min(3, toks.length - i), w: Known | null = null;
    for (; n >= 1; n--) { w = find(clean(toks.slice(i, i + n).join(" "))); if (w) break; }
    if (!w) { n = 1; const k = stem(clean(toks[i]), (x) => !!find(x)); if (k) w = find(k); }
    out.push({ s: toks.slice(i, i + n).join(" "), w }); i += n;
  }
  return out;
}

export const inList = (ku: string) => !!getS().words[ku];
export const isMine = (ku: string) => { const c = courseId(); return (getS().mine ?? []).some((w) => w.c === c && shown(w) === ku); };
const shown = (w: MyWord) => (scriptOf() === "lat" && w.lat ? w.lat : w.ku);
/** This course's saved words, newest first, in the script on screen. */
export const myWords = (): (Known & { ep: string })[] => { const c = courseId(); return (getS().mine ?? []).filter((w) => w.c === c).map((w) => ({ ku: shown(w), m: w.m, ep: w.ep })).reverse(); };

/** Puts a word on the review list. `lat` is the Latin spelling of a Soranî episode word. */
export function saveWord(w: Known, e: Episode) {
  if (inList(w.ku)) return false;
  const row = e.words.find(([a, , l]) => a === w.ku || l === w.ku);
  const ku = row?.[0] ?? ARB[w.ku] ?? w.ku, lat = row?.[2] ?? LAT[ku];
  const x: MyWord = { ku, m: w.m, ...(lat ? { lat } : {}), c: e.course, ep: e.id };
  update((s) => { s.mine = [...(s.mine ?? []).filter((y) => y.c !== x.c || y.ku !== x.ku), x]; addMine([x]); s.words = { ...s.words, [w.ku]: { s: 0, t: Date.now(), seen: 0 } }; });
  return true;
}
/** Takes a saved word off the list again. */
export function dropWord(ku: string) {
  const c = courseId();
  update((s) => {
    s.mine = (s.mine ?? []).filter((w) => w.c !== c || shown(w) !== ku);
    s.words = Object.fromEntries(Object.entries(s.words).filter(([k]) => k !== ku)); s.mistakes = s.mistakes.filter((k) => k !== ku);
    if (WORD[ku] && !WORD[ku].unit) delete WORD[ku];
  });
}
