import { META, UNIT, UNITS, WORD, type SentRow } from "./course";
import { norm } from "./exercises";

const cache = new Map<string, SentRow | null>();
/**
 * A short example sentence that uses the word: first from the word's own unit, then from any unit.
 * Shortest match wins so the example stays easy to read. Cached per word.
 */
export function exampleFor(ku: string): SentRow | null {
  const key = `${META.rev}|${ku}`;
  if (cache.has(key)) return cache.get(key)!;
  const w = norm(ku); if (!w) return null;
  // Kurmancî adds endings (ezafe, plural, indefinite): dayik → dayika, dayikê, dayikan, dayikek.
  const re = new RegExp(`(^| )${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(a|ê|ên|an|ek|eke|ekê|ekî|ên)?( |$)`);
  const hit = (rows: SentRow[]) => rows.filter((r) => norm(r[0]) !== w && re.test(norm(r[0]))).sort((a, b) => a[0].length - b[0].length)[0];
  const own = WORD[ku] ? UNIT[WORD[ku].unit]?.sents ?? [] : [];
  const r = hit(own) ?? hit(UNITS.flatMap((u) => u.sents)) ?? null;
  cache.set(key, r); return r;
}
