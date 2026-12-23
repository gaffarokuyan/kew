import { NODES, UNITS, type Unit } from "./course";
import { getS, type State } from "./store";

/*
 * «Kilimim»: every unit is one woven band. The band's motif is one of eight traditional kilim motifs, picked by the
 * unit's place on the path, and its width follows the share of the unit's stops that are done. Nothing is stored:
 * the kilim is derived from progress, so backups, course switches and jump tests all just work.
 *
 * Motifs are drawn stitch by stitch: "." ground, a/b/c yarn colours. Each row lists the left half with the centre
 * column last and is mirrored; `v` mirrors top to bottom as well. Tiles are 14 stitches wide (13 + one gap) and 9 tall.
 */
export const TILE = 14, MOTIF_H = 9, BAND_H = MOTIF_H + 3;
type Motif = { id: string; rows: string[]; v?: boolean };
export const MOTIFS: Motif[] = [
  { id: "eye", v: true, rows: ["......a", ".....ab", "...aabb", "..abbcc", "aabbcca"] },
  { id: "horn", rows: [".aaaa..", "aa..aa.", "a....aa", "a.aa..a", "a..a..a", "aa.a.aa", ".aaa.ab", "....abb", "...abbc"] },
  { id: "water", rows: [] },
  { id: "amulet", rows: ["......a", ".....ab", ".....ab", "....abb", "...abbc", "..abbcc", ".abbbbb", "aaaaaaa", ".b.b.b."] },
  { id: "star", v: true, rows: ["......a", ".a...aa", ".aa..ab", ".aaaabb", "..aabbc"] },
  { id: "comb", rows: ["a.a.a.a", "a.a.a.a", "a.a.a.a", "aaaaaaa", ".bbbbbb", "...aaaa", "....bbb", ".....aa", "......a"] },
  { id: "plenty", v: true, rows: ["a.....a", "aa...ab", ".aa.abb", "..aabbc", ".bbabcc"] },
  { id: "burr", v: true, rows: ["a..a..a", ".a.a.aa", "..aaaab", "...abbb", "aaabbcc"] },
];
const mirror = (s: string) => s + s.slice(0, -1).split("").reverse().join("");
function tile(m: Motif): string[] {
  if (m.id === "water") return [...Array(MOTIF_H)].map((_, r) => [...Array(TILE)].map((_, x) => { const d = r - Math.abs(x - 7) + 1; return d === 0 || d === 1 ? "a" : d === 2 || d === 3 ? "b" : d === -2 ? "c" : "."; }).join(""));
  const half = m.v ? [...m.rows, ...m.rows.slice(0, -1).reverse()] : m.rows;
  return half.map((r) => mirror(r) + ".");
}

export type BandPaths = { a: string; b: string; c: string; edge: string; line: string };
const cache = new Map<string, BandPaths>();
/** SVG paths (one per yarn colour, 1 unit = 1 stitch) for a band `reps` tiles wide. */
export function bandPaths(motif: number, reps: number): BandPaths {
  const key = `${motif}:${reps}`; const hit = cache.get(key); if (hit) return hit;
  const cols = reps * TILE, rows = tile(MOTIFS[motif]); const out: BandPaths = { a: "", b: "", c: "", edge: "", line: `M0 0H${cols}V1H0Z` };
  rows.forEach((r, y) => {
    const full = r.repeat(reps); let x = 0;
    while (x < cols) {
      const ch = full[x]; let e = x + 1; while (e < cols && full[e] === ch) e++;
      if (ch !== ".") out[ch as "a" | "b" | "c"] += `M${x} ${y + 2}H${e}V${y + 3.06}H${x}Z`;
      x = e;
    }
  });
  for (let x = 0; x < cols; x += 2) out.edge += `M${x} 1h1v1h-1ZM${x + 1} ${BAND_H - 1}h1v1h-1Z`;
  cache.set(key, out); return out;
}

export const motifOf = (u: Unit) => Math.max(0, UNITS.indexOf(u)) % MOTIFS.length;
/** Share of a unit's stops that are done, 0–1. */
export function unitPct(id: string, s: State = getS()) {
  const ns = NODES.filter((n) => n.unit === id);
  return ns.length ? ns.filter((n) => s.done[n.id]).length / ns.length : 0;
}
/** Bands on the loom, newest first, with how much of each is woven; plus the units still to come. */
export function loom(s: State = getS()) {
  const done = new Map<string, [number, number]>();
  for (const n of NODES) { const c = done.get(n.unit) ?? [0, 0]; c[1]++; if (s.done[n.id]) c[0]++; done.set(n.unit, c); }
  const all = UNITS.map((u) => { const [d, t] = done.get(u.id) ?? [0, 1]; return { u, pct: d / t }; });
  return { woven: all.filter((x) => x.pct > 0).reverse(), full: all.filter((x) => x.pct >= 1).length, next: all.find((x) => x.pct === 0)?.u, total: all.length };
}
