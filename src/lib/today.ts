import { courseId } from "./course";
import { episodesFor, type Episode } from "./podcast";
import { day, getS, learned, update, type State } from "./store";

/** Nobody needs "continue" after a few seconds, and the last seconds count as heard. */
const MIN = 10, END = 8;

/** Remember where an episode was left; near the start or the end the mark is removed. */
export function markPod(id: string, s: number, d: number) {
  const keep = s >= MIN && d > 0 && s < d - END;
  if (!keep && !getS().podAt?.[id]) return;
  update((x) => { const p = { ...x.podAt }; if (keep) p[id] = { s: Math.floor(s), d: Math.round(d), t: Date.now() }; else delete p[id]; x.podAt = p; });
}
/** Second to start an episode from (0 = from the beginning). */
export const podStart = (id: string) => getS().podAt?.[id]?.s ?? 0;
/** The episode of this course that was left half-way most recently. */
export function podHalf(s: State = getS()): { e: Episode; s: number; d: number } | null {
  const at = s.podAt ?? {};
  const e = episodesFor(s.course).filter((x) => at[x.id] && x.audio).sort((a, b) => at[b.id].t - at[a.id].t)[0];
  return e ? { e, s: at[e.id].s, d: at[e.id].d } : null;
}

export type Today = { k: "lesson" | "review" | "pod"; done: boolean; pod?: Episode };
/** The day's three small jobs: a lesson, the review (once there are words to review) and a podcast. */
export function todayPlan(s: State = getS()): Today[] {
  const td = day(), out: Today[] = [{ k: "lesson", done: s.daily.date === td && s.daily.lessons > 0 }];
  if (learned(s).length >= 4) out.push({ k: "review", done: s.rev?.d === td });
  const eps = episodesFor(courseId()).filter((e) => e.audio);
  if (eps.length) out.push({ k: "pod", done: eps.some((e) => s.pods[e.id] && day(new Date(s.pods[e.id])) === td), pod: podHalf(s)?.e ?? eps.find((e) => !s.pods[e.id]) ?? eps[0] });
  return out;
}
