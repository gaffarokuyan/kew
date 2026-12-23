/*
 * Quling the crane ("quling" in Kurmancî), drawn as plain data so the same artwork feeds the in-app <Juji/>
 * component, the icon/splash rasteriser (tools/icon/build.mjs) and the Kotlin app. viewBox is 0 0 120 120.
 *
 * Seen from the front, like a common crane: white face, navy throat running down to a point, red crown, long legs,
 * dark plumes behind. The beak, the peak of the crown and the wing marks are the kilim lozenge the whole brand is
 * built on. Soft light-blue rim instead of a dark outline, so it sits on white, sky and night backgrounds alike.
 * Moods move the wings: idle, happy (^^), excited (wings up, beak open), sad = thinking (wing to chin, ?).
 */
export type JNode = { t: "path" | "circle" | "ellipse" | "g"; p: Record<string, string | number>; c?: JNode[] };
export type Mood = "idle" | "happy" | "excited" | "sad" | "blink";

export const JUJI_COL = {
  ink: "#1F2A5A", inkSoft: "#34437F", body: "#FFFFFF", shade: "#DCE9F7", rim: "#A9C5E4", crest: "#E5484D", crestDeep: "#BF2F3A",
  beak: "#F9B233", beakLow: "#DE8A12", mouth: "#7A1F2B", wing: "#EDF4FC", cheek: "#FFB9AE", shadow: "rgba(31,42,90,0.14)",
  // shop scarf (only drawn when the learner wears one); art.tsx swaps these three for the chosen colours
  scarf: "#B83440", scarfDeep: "#8C2230", saffron: "#E3A72F",
};
const C = JUJI_COL;
const P = (d: string, p: Record<string, string | number>): JNode => ({ t: "path", p: { d, ...p } });
const rim = { stroke: C.rim, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" };
const line = (w: number, stroke: string = C.ink) => ({ fill: "none", stroke, strokeWidth: w, strokeLinecap: "round", strokeLinejoin: "round" });

/** Whole white silhouette: big head, slim neck, pear-shaped body. */
const BODY = "M60 4.5C74.5 4.5 84.5 13.8 84.5 27C84.5 37.5 77.5 44.6 69 47.6C67.6 52.5 67.8 57.5 70.5 61.5C78 66.5 82 73 82 80C82 89.8 73 95 60 95C47 95 38 89.8 38 80C38 73 42 66.5 49.5 61.5C52.2 57.5 52.4 52.5 51 47.6C42.5 44.6 35.5 37.5 35.5 27C35.5 13.8 45.5 4.5 60 4.5Z";
const THROAT = "M50.8 47C56 49.5 64 49.5 69.2 47C67.6 52.5 67.8 57.5 70.5 61.5C69.5 69 65 75.5 60 80C55 75.5 50.5 69 49.5 61.5C52.2 57.5 52.4 52.5 50.8 47Z";
const lozenge = (x: number, y: number, r: number, fill: string): JNode => P(`M${x} ${y - r}L${x + r * 0.8} ${y}L${x} ${y + r}L${x - r * 0.8} ${y}Z`, { fill });

/** Left wing hanging at the side; the right one is its mirror image. */
const wingDown: JNode[] = [
  P("M41 66.5C32 71 26.5 80 27.5 92C27.8 95 30.8 95.6 32.6 93.5C33 96.5 36.5 97 38.3 94.5C39.5 96.5 42.8 96.2 43.8 93.5C47.5 84.5 47.5 73 41 66.5Z", { fill: C.wing, ...rim }),
  P("M28.2 84.5C27.5 87 27.3 89.5 27.5 92C27.8 95 30.8 95.6 32.6 93.5C33 96.5 36.5 97 38.3 94.5C39.5 96.5 42.8 96.2 43.8 93.5C44.8 91 45.5 88.3 45.8 85.6C40 88.3 33.5 88 28.2 84.5Z", { fill: C.ink }),
  lozenge(37.5, 77, 4.2, C.crest), lozenge(37.5, 77, 1.7, C.beak),
];
/** Left wing thrown up in the air. */
const wingUp: JNode[] = [
  P("M43 72C33 72.5 21.5 66 14.5 53C13 50 15.5 47.8 18 49.5C16.5 46.3 19.3 43.8 22 46C21.8 42.8 25.5 41.8 27.4 44.8C32 53 40 59 46.5 63.5Z", { fill: C.wing, ...rim }),
  P("M20.8 61.5C18.4 59 16.3 56.2 14.5 53C13 50 15.5 47.8 18 49.5C16.5 46.3 19.3 43.8 22 46C21.8 42.8 25.5 41.8 27.4 44.8C28.5 46.9 29.9 48.9 31.4 50.7C29.5 55.5 26 59.5 20.8 61.5Z", { fill: C.ink }),
  lozenge(34, 61.5, 4, C.crest), lozenge(34, 61.5, 1.6, C.beak),
];
const mirror = (c: JNode[]): JNode => ({ t: "g", p: { transform: "translate(120 0) scale(-1 1)" }, c });

export function jujiNodes(sad = false, opt: { mood?: Mood; scarf?: boolean } = {}): JNode[] {
  const mood: Mood = opt.mood ?? (sad ? "sad" : "idle"); const up = mood === "excited";
  const eyes: JNode[] = [50, 70].flatMap((x): JNode[] => mood === "blink" ? [P(`M${x - 4} 36Q${x} 38 ${x + 4} 36`, { ...line(2.6), k: "eye" })] : mood === "happy"
    ? [P(`M${x - 4.5} 36.5Q${x} 29.5 ${x + 4.5} 36.5`, { ...line(2.9), k: "eye" })]
    : [{ t: "ellipse", p: { cx: x, cy: 35, rx: 4.1, ry: 5.2, fill: C.ink, k: "eye" } }, { t: "circle", p: { cx: x + 1.5, cy: 32.9, r: 1.6, fill: "#fff" } }, { t: "circle", p: { cx: x - 1.4, cy: 37.3, r: 0.8, fill: "#fff" } }]);
  const brows: JNode[] = mood === "sad" ? [P("M45.5 28.3L52 26.3M68.5 25.3L75 27.6", line(2.2))] : [];
  // The beak is a lozenge folded in two: a light upper half and a shaded lower one.
  const beak: JNode[] = up ? [
    P("M53.5 41.5Q60 60 66.5 41.5Z", { fill: C.mouth }), P("M55.6 47.3Q60 54.5 64.4 47.3Q60 44.8 55.6 47.3Z", { fill: "#FF8E8E" }),
    P("M52.8 42.4Q56 37.6 60 36.6Q64 37.6 67.2 42.4Q63 44.4 60 45.6Q57 44.4 52.8 42.4Z", { fill: C.beak, k: "beak" }),
  ] : [
    P("M53.8 41.4Q60 43.8 66.2 41.4Q63 49 60 52Q57 49 53.8 41.4Z", { fill: C.beakLow, k: "beak" }),
    P("M53.3 41.6Q56.3 37.5 60 36.6Q63.7 37.5 66.7 41.6Q63 45 60 46.2Q57 45 53.3 41.6Z", { fill: C.beak, k: "beak" }),
  ];
  const extras: JNode[] = up ? [P("M98 22V31M93.5 26.5H102.5M22 21.5V27.5M19 24.5H25", line(2.6, C.beak))]
    : mood === "sad" ? [{ t: "circle", p: { cx: 98, cy: 19, r: 9.5, fill: "#fff", ...rim } }, { t: "circle", p: { cx: 88.5, cy: 30, r: 2.2, fill: "#fff", ...rim } },
      P("M95 17Q95.2 13.5 98.2 13.5Q101.2 13.7 101 16.4Q100.7 18.4 98.2 19.4V21", line(2.1)), { t: "circle", p: { cx: 98.2, cy: 24.3, r: 1.3, fill: C.ink } }] : [];
  const scarf: JNode[] = opt.scarf ? [
    P("M64.5 56L71.5 55L75 70L67.5 72Z", { fill: C.scarfDeep }),
    P("M49.5 47.8Q60 53.5 70.5 47.8Q72.5 52 71 57Q60 63 49 57Q47.5 52 49.5 47.8Z", { fill: C.scarf }),
    ...[53.2, 60, 66.8].map((x, i) => lozenge(x, i === 1 ? 56.2 : 54.8, 2.5, C.saffron)),
  ] : [];
  return [
    { t: "ellipse", p: { cx: 60, cy: 116, rx: 19, ry: 2.8, fill: C.shadow } },
    P("M53.5 92V111M47.5 114.5L53.5 111L58.5 114.5M66.5 92V111M61.5 114.5L66.5 111L72.5 114.5", line(3, C.beakLow)),
    // plumes behind
    P("M44 84C36 88 30 95.5 28 104C34 103.5 39 101.5 43 98.5C43 101.5 42.3 104 41.5 106C49 103.5 55 99 58 93ZM76 84C84 88 90 95.5 92 104C86 103.5 81 101.5 77 98.5C77 101.5 77.7 104 78.5 106C71 103.5 65 99 62 93Z", { fill: C.ink, ...rim, transform: "translate(0 -4)" }),
    ...(up ? [...wingUp, mirror(wingUp)] : []),
    P(BODY, { fill: C.body, ...rim }),
    P("M39 80C39 89.2 48 94 60 94C72 94 81 89.2 81 80C81 78 80.6 76.2 80 74.5C77.5 83 70 88 60 88C50 88 42.5 83 40 74.5C39.4 76.2 39 78 39 80Z", { fill: C.shade }),
    P(THROAT, { fill: C.ink, k: "throat" }), P("M50.8 47C56 49.5 64 49.5 69.2 47Q68.6 48.8 68.4 50.6C64 52.6 56 52.6 51.6 50.6Q51.4 48.8 50.8 47Z", { fill: C.inkSoft }),
    ...scarf,
    { t: "g", p: { transform: "translate(0 -7)", k: "head" }, c: [
    // crown: a red cap whose peak drops to a point between the eyes
    P("M60 11.5C49.5 11.5 41.2 16.5 37.6 24.3C44.5 22 50.5 21.8 54.5 23.5Q58 25.2 60 30.5Q62 25.2 65.5 23.5C69.5 21.8 75.5 22 82.4 24.3C78.8 16.5 70.5 11.5 60 11.5Z", { fill: C.crest, k: "crown" }),
    P("M44 18.8Q50 14.5 57 14.4", { ...line(2.2, "#FF8A8A"), opacity: 0.8 }),
    { t: "ellipse", p: { cx: 42.5, cy: 43, rx: 4, ry: 2.7, fill: C.cheek } }, { t: "ellipse", p: { cx: 77.5, cy: 43, rx: 4, ry: 2.7, fill: C.cheek } },
    ...brows, ...eyes, ...beak,
    ] },
    ...(up ? [] : mood === "sad" ? [...wingDown, mirror([{ t: "g", p: { transform: "translate(42 71) rotate(196) scale(.74) translate(-41 -67)" }, c: wingDown }])] : [...wingDown, mirror(wingDown)]),
    ...extras,
  ];
}

const attr = (k: string) => k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
const ser = (n: JNode): string => {
  const { k: _k, ...p } = n.p; const a = Object.entries(p).map(([k, v]) => `${attr(k)}="${v}"`).join(" ");
  return n.c ? `<g ${a}>${n.c.map(ser).join("")}</g>` : `<${n.t} ${a}/>`;
};
/** Keep only the marked features (crown, eyes, beak, throat), painted black, for the mask of the one-colour icon. */
const black = (n: JNode): JNode => n.c ? { ...n, c: n.c.filter((c) => c.p.k).map(black) } : { ...n, p: { ...n.p, ...(n.p.fill === "none" ? { stroke: "#000" } : { fill: "#000", ...(n.p.k === "crown" || n.p.k === "throat" ? { stroke: "#000", strokeWidth: 2 } : {}) }) } };
/** Serialise to a standalone SVG string (icon rasteriser). `head` keeps only what belongs to the head; `mono` is a one-colour silhouette. */
export function jujiSvg(opts: { size?: number; mono?: string; viewBox?: string; mood?: Mood; noShadow?: boolean } = {}): string {
  const s = opts.size ?? 120; const nodes = jujiNodes(false, { mood: opts.mood }).slice(opts.noShadow || opts.mono ? 1 : 0);
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="${opts.viewBox ?? "0 0 120 120"}">`;
  if (!opts.mono) return `${open}${nodes.map(ser).join("")}</svg>`;
  // themed icon: silhouette with crown, eyes, beak and throat cut out
  const cut = nodes.filter((n) => n.p.k).map(black).map(ser).join("");
  return `${open}<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120"><path d="${BODY}" fill="#fff"/>${cut}</mask></defs><rect width="120" height="120" fill="${opts.mono}" mask="url(#m)"/></svg>`;
}
