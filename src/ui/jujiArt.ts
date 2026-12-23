/*
 * Quling the crane ("quling" in Kurmancî), drawn as plain data so the same artwork feeds the
 * in-app <Juji/> component and the icon/splash rasteriser. viewBox is 0 0 120 120.
 * Flat fills with one navy outline weight, after the Quling brand sheet.
 * Moods: idle (open eyes), happy (^^), excited (open beak + spark), sad = "thinking" (brows + ?).
 */
export type JNode = { t: "path" | "circle" | "ellipse" | "g"; p: Record<string, string | number>; c?: JNode[] };
export type Mood = "idle" | "happy" | "excited" | "sad" | "blink";

export const JUJI_COL = {
  ink: "#1F2A5A", body: "#FFFFFF", crest: "#E5484D", beak: "#F5A524", beakLow: "#E0901A", mouth: "#7A1F2B",
  wing: "#DCEAF7", cheek: "#FFB3A7", shadow: "rgba(31,42,90,0.14)",
  // shop scarf (only drawn when the learner wears one); art.tsx swaps these three for the chosen colours
  scarf: "#B83440", scarfDeep: "#8C2230", saffron: "#E3A72F",
};

const f = (n: number) => n.toFixed(1);

export function jujiNodes(sad = false, opt: { mood?: Mood; scarf?: boolean; halo?: string } = {}): JNode[] {
  const C = JUJI_COL; const mood: Mood = opt.mood ?? (sad ? "sad" : "idle");
  const W = 2.6; const line = { stroke: C.ink, strokeWidth: W, strokeLinejoin: "round", strokeLinecap: "round" };
  const hx = 52, hy = 34, hr = 17; // head
  const eyes: JNode[] = [];
  for (const ex of [hx - 5.5, hx + 4.5]) {
    if (mood === "happy") {
      eyes.push({ t: "path", p: { d: `M${f(ex - 3)} ${hy + 1.5} Q${f(ex)} ${hy - 3} ${f(ex + 3)} ${hy + 1.5}`, fill: "none", ...line, strokeWidth: 2.2 } });
    } else if (mood === "blink") {
      eyes.push({ t: "path", p: { d: `M${f(ex - 2.8)} ${hy + 0.4} Q${f(ex)} ${hy + 2} ${f(ex + 2.8)} ${hy + 0.4}`, fill: "none", ...line, strokeWidth: 2.2 } });
    } else {
      eyes.push({ t: "ellipse", p: { cx: ex, cy: hy, rx: 2.4, ry: 3, fill: C.ink } });
      eyes.push({ t: "circle", p: { cx: ex + 0.8, cy: hy - 1.1, r: 0.9, fill: "#fff" } });
    }
  }
  const brows: JNode[] = mood === "sad" ? [
    { t: "path", p: { d: `M${hx - 9} ${hy - 6.5} L${hx - 3} ${hy - 4.8}`, fill: "none", ...line, strokeWidth: 2 } },
    { t: "path", p: { d: `M${hx + 1.5} ${hy - 4.8} L${hx + 7.5} ${hy - 6.8}`, fill: "none", ...line, strokeWidth: 2 } },
  ] : [];
  const open = mood === "excited";
  const beak: JNode[] = open ? [
    { t: "path", p: { d: "M47.699999999999996 41.7 Q51.5 52.7 55.300000000000004 41.7 Q51.5 46.7 47.699999999999996 41.7Z", fill: C.mouth, ...line, strokeWidth: 2 } },
    { t: "path", p: { d: "M48.9 48.900000000000006 Q51.5 47.7 54.1 48.900000000000006 Q51.5 53.7 48.9 48.900000000000006Z", fill: C.beakLow, ...line, strokeWidth: 2 } },
    { t: "path", p: { d: "M46.9 38.2 Q51.5 36.0 56.1 38.2 Q52.5 43.2 51.5 45.7 Q50.5 43.2 46.9 38.2Z", fill: C.beak, ...line, strokeWidth: 2.2 } },
  ] : [
    { t: "path", p: { d: "M46.9 38.2 Q51.5 36.0 56.1 38.2 Q52.7 45.35 51.5 48.5 Q50.3 45.35 46.9 38.2Z", fill: C.beak, ...line, strokeWidth: 2.2 } },
    { t: "path", p: { d: "M51.5 37.1 Q56.1 37.1 56.1 38.2 Q52.7 45.35 51.5 48.5Z", fill: mood === "sad" ? C.beak : C.beakLow } },
    { t: "path", p: { d: "M46.9 38.2 Q51.5 36.0 56.1 38.2 Q52.7 45.35 51.5 48.5 Q50.3 45.35 46.9 38.2Z", fill: "none", ...line, strokeWidth: 2.2, k: "beakLine" } },
  ];
  const extras: JNode[] = [];
  if (open) extras.push({ t: "path", p: { d: "M88 18 v8 M84 22 h8", stroke: C.beak, strokeWidth: 2.6, strokeLinecap: "round", fill: "none" } });
  if (mood === "sad") {
    extras.push({ t: "circle", p: { cx: 84, cy: 17, r: 7.5, fill: "#fff", ...line, strokeWidth: 2 } });
    extras.push({ t: "path", p: { d: "M81.6 15.2 Q81.8 12.4 84.2 12.4 Q86.6 12.6 86.4 14.8 Q86.2 16.4 84.2 17.2 L84.2 18.6", fill: "none", ...line, strokeWidth: 1.8 } });
    extras.push({ t: "circle", p: { cx: 84.2, cy: 21.4, r: 1.05, fill: C.ink } });
    extras.push({ t: "circle", p: { cx: 76.6, cy: 23.4, r: 1.5, fill: "#fff", ...line, strokeWidth: 1.4 } });
  }
  const scarf: JNode[] = opt.scarf ? [
    { t: "path", p: { d: "M44.2 47.5 Q52 52.5 59.8 47.5 L60.4 53.2 Q52 58.4 43.6 53.2Z", fill: C.scarf, ...line, strokeWidth: 1.8 } },
    ...[47, 52, 57].map((x, i): JNode => { const y = i === 1 ? 53.4 : 52; const r = 1.7; return { t: "path", p: { d: `M${x} ${f(y - r)} L${x + r} ${y} L${x} ${f(y + r)} L${x - r} ${y}Z`, fill: C.saffron } }; }),
    { t: "path", p: { d: "M55.5 54.6 L60.2 53.2 L62.4 62.2 L58 63.2Z", fill: C.scarfDeep, ...line, strokeWidth: 1.6 } },
  ] : [];
  // halo: a sticker edge in a light colour so the navy outline still reads on a dark background
  const hp = opt.halo ? { fill: opt.halo, stroke: opt.halo, strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } : null;
  const halo: JNode[] = hp ? [
    { t: "path", p: { d: "M51 96 V108.5 M45.5 112 L51 108.5 L55.5 111 M63 96 V108.5 M57.5 112 L63 108.5 L67.5 111", ...hp, fill: "none" } },
    { t: "path", p: { d: "M37 74 L19 65.5 L23.5 80 L15 86.5 L38 89Z", ...hp } },
    { t: "ellipse", p: { cx: 58, cy: 77, rx: 25.5, ry: 21.5, ...hp } },
    { t: "path", p: { d: "M45.6 44 H58.4 V60 H45.6Z", ...hp } },
    { t: "circle", p: { cx: hx, cy: hy, r: hr, ...hp } },
    { t: "path", p: { d: open ? "M46.9 38.2 Q51.5 36.0 56.1 38.2 L54.1 48.900000000000006 Q51.5 53.7 48.9 48.900000000000006Z" : "M46.9 38.2 Q51.5 36.0 56.1 38.2 Q52.7 45.35 51.5 48.5 Q50.3 45.35 46.9 38.2Z", ...hp } },
  ] : [];
  return [
    { t: "ellipse", p: { cx: 57, cy: 113, rx: 22, ry: 3.6, fill: C.shadow } },
    ...halo,
    // legs + feet
    { t: "path", p: { d: "M51 96 V108.5 M45.5 112 L51 108.5 L55.5 111 M63 96 V108.5 M57.5 112 L63 108.5 L67.5 111", fill: "none", ...line } },
    // tail
    { t: "path", p: { d: "M37 74 L19 65.5 L23.5 80 L15 86.5 L38 89Z", fill: C.ink, ...line } },
    // body
    { t: "ellipse", p: { cx: 58, cy: 77, rx: 25.5, ry: 21.5, fill: C.body, ...line } },
    // neck (covers the body's top outline, then its two sides)
    { t: "path", p: { d: "M45.6 44 H58.4 V60 H45.6Z", fill: C.body } },
    { t: "path", p: { d: "M45.6 46 L45 58.6 M58.4 46 L59.2 56.2", fill: "none", ...line } },
    // wing: pale feathers with a navy flight edge
    { t: "path", p: { d: "M38.5 73 C39.5 64.5 55.5 63.5 64 73.5 C68.5 79.5 65 88.5 54.5 88.5 C44 88.5 37.5 82 38.5 73Z", fill: C.wing, ...line } },
    { t: "path", p: { d: "M39.2 78.6 C46.5 84 57 85 65.6 80.6 C65.4 85.6 61 88.5 54.5 88.5 C46 88.5 40.4 84.6 39.2 78.6Z", fill: C.ink } },
    ...scarf,
    // head
    { t: "circle", p: { cx: hx, cy: hy, r: hr, fill: C.body, ...line } },
    { t: "path", p: { d: `M${hx - 10.5} ${hy - 9.5} Q${hx} ${hy - 19.5} ${hx + 10.5} ${hy - 9.5} Q${hx} ${hy - 6} ${hx - 10.5} ${hy - 9.5}Z`, fill: C.crest } },
    { t: "ellipse", p: { cx: hx - 10.5, cy: hy + 5.5, rx: 2.6, ry: 1.8, fill: C.cheek } },
    { t: "ellipse", p: { cx: hx + 9.5, cy: hy + 5.5, rx: 2.6, ry: 1.8, fill: C.cheek } },
    ...brows, ...eyes, ...beak, ...extras,
  ];
}

const attr = (k: string) => k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
/** Serialise to a standalone SVG string (used by the icon rasteriser). */
export function jujiSvg(sad = false, opts: { size?: number; mono?: string; noShadow?: boolean; viewBox?: string; mood?: Mood } = {}): string {
  const s = opts.size ?? 120;
  // mono: a one-colour silhouette with the eyes, nose and mouth cut out (Android themed icon)
  const isFeature = (n: JNode) => (n.t === "ellipse" && n.p.fill === JUJI_COL.ink) || n.p.k === "beakLine"; // the eyes and the beak outline
  const ser = (n: JNode, cut = false): string => {
    const p = { ...n.p }; delete p.k;
    if (opts.mono) { for (const k of ["fill", "stroke"]) if (p[k] && p[k] !== "none") p[k] = cut ? "#000" : "#fff"; delete p.opacity; }
    const a = Object.entries(p).map(([k, v]) => `${attr(k)}="${v}"`).join(" ");
    return n.c ? `<g ${a}>${n.c.map((c) => ser(c, cut)).join("")}</g>` : `<${n.t} ${a}/>`;
  };
  let nodes = jujiNodes(sad, { mood: opts.mood }); if (opts.noShadow || opts.mono) nodes = nodes.slice(1);
  const vb = opts.viewBox ?? "0 0 120 120";
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="${vb}">`;
  if (opts.mono) {
    const body = nodes.filter((n) => !isFeature(n) && n.p.fill !== "#fff");
    const feat = nodes.filter(isFeature);
    return `${open}<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">${body.map((n) => ser(n)).join("")}${feat.map((n) => ser(n, true)).join("")}</mask></defs><rect width="120" height="120" fill="${opts.mono}" mask="url(#m)"/></svg>`;
  }
  return `${open}${nodes.map((n) => ser(n)).join("")}</svg>`;
}
