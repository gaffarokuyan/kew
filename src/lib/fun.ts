import FUN from "@/content/fun.json";
import { courseId, WORD } from "./course";
import { day, dayAdd, getS, learned, MAXH, update, type State } from "./store";

/** Role-play scenes and choose-your-own adventures per course (src/content/fun.json). Text is in the course language; `m` fields are meanings ("tr|en|de" for Kurdish, Turkish for the foreign-language courses). */
export type Opt = { t: string; m: string; ok?: number; r: string; rm: string };
export type Step = { q: string; m: string; o: Opt[] };
export type Role = { id: string; title: string; npc: string; emoji: string; steps: Step[] };
export type AdvNode = { tx: string; m: string; ch?: [string, string, string][]; end?: number };
export type Adv = { id: string; title: string; emoji: string; start: string; nodes: Record<string, AdvNode> };
const D = FUN as unknown as Record<string, { role: Role[]; adv: Adv[] }>;
export const roles = () => D[courseId()]?.role ?? [];
export const advs = () => D[courseId()]?.adv ?? [];
export const endingsOf = (a: Adv) => Object.entries(a.nodes).filter(([, n]) => n.end).map(([k]) => k);

/* ---------- words for the word games ---------- */
const LETTERS = /^[\p{L}]+$/u;
/** Learned single words that are good for games (letters only, 3–10 long). */
export function gameWords(s: State = getS()) {
  return learned(s).filter((k) => LETTERS.test(k) && k.length >= 3 && k.length <= 10 && WORD[k]);
}
/** All letters the course writes with (from its whole word list), for the letter-hunt keyboard. */
export function alphabet(): string[] {
  const set = new Set<string>();
  for (const k of Object.keys(WORD)) for (const ch of k.toLocaleLowerCase()) if (/\p{L}/u.test(ch)) set.add(ch);
  return [...set];
}

/* ---------- daily challenge ---------- */
export type ChalKind = "rain" | "hang" | "role";
const CHAL: { k: ChalKind; goal: number }[] = [{ k: "rain", goal: 10 }, { k: "hang", goal: 3 }, { k: "role", goal: 3 }];
export function todayChal() {
  const n = Math.floor(new Date(day() + "T12:00").getTime() / 864e5);
  const avail = CHAL.filter((c) => c.k !== "role" || roles().length);
  return avail[n % avail.length];
}
/** Report a finished game: keeps the best score and completes today's challenge when its goal is reached. Returns true if the challenge was just completed. */
export function funResult(kind: ChalKind, score: number): boolean {
  let won = false;
  update((s) => {
    const f = (s.fun ||= {}); const c = todayChal(); const td = day();
    f.best = { ...f.best, [kind]: Math.max(f.best?.[kind] ?? 0, score) };
    if (c.k === kind && score >= c.goal && f.chal !== td) {
      f.cs = f.chalLast === dayAdd(td, -1) ? (f.cs ?? 0) + 1 : 1; f.chalLast = td; f.chal = td; won = true;
    }
  });
  return won;
}
/** Open today's reward chest: 15–40 gems (more with a challenge streak), sometimes a streak freeze. */
export function openChest() {
  const s = getS(); const streak = s.fun?.cs ?? 1;
  const gems = 15 + Math.floor(Math.random() * 26) + Math.min(20, (streak - 1) * 4);
  const freeze = Math.random() < 0.2;
  update((x) => { const f = (x.fun ||= {}); f.claimed = day(); x.gems += gems; if (freeze) x.freeze += 1; });
  return { gems, freeze };
}

/* ---------- welcome back ---------- */
export const BACK_GEMS = 30;
/** Days since the learner last earned XP, when it is two or more and the gift was not given today. */
export function comebackDays(s: State = getS()): number {
  if (!s.onboard || !s.last || s.fun?.back === day()) return 0;
  const d = Math.round((+new Date(day()) - +new Date(s.last)) / 864e5);
  return d >= 2 ? d : 0;
}
export function takeComeback() {
  update((s) => { const f = (s.fun ||= {}); f.back = day(); s.gems += BACK_GEMS; s.hearts = MAXH; });
}
