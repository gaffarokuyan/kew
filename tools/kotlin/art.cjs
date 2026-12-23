/* global __dirname */
/*
 * Exports the app's vector artwork (mascot, icons, people, chest) from the React Native sources to
 * kotlin/app/src/main/assets/art.json, so both apps are drawn from the same files. Run: node tools/kotlin/art.cjs
 * Output: name -> { v: [x, y, w, h], n: nodes }; node = { d, f, s, w, cap, join, o, eo, dash } or { tf, c }. "@c"/"@b" = caller's colours.
 */
const fs = require("fs"), path = require("path"), ts = require("typescript");
const root = path.join(__dirname, "../..");
const React = { createElement: (type, props, ...c) => ({ type, props: props || {}, c: c.flat(9).filter((x) => x && typeof x === "object") }), Fragment: "Fragment" };
let dark = false; const CHARS = {};
for (const f of ["course_deu", "course_eng", "course_ckb", "course_zza", "course"]) Object.assign(CHARS, JSON.parse(fs.readFileSync(`${root}/src/content/${f}.json`, "utf8")).CHARS || {});
const any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === "View" ? "View" : any()), apply: () => ({ value: 0 }) });
const STUB = {
  react: { default: React, ...React, useMemo: (f) => f(), useEffect() {}, useState: (v) => [typeof v === "function" ? v() : v, () => {}] },
  "react-native-svg": Object.fromEntries(["Circle", "Ellipse", "G", "Path", "Polygon", "Rect", "Defs", "LinearGradient", "Stop"].map((k) => [k, k]).concat([["default", "Svg"], ["__esModule", true]])),
  "react-native": { View: "View", Text: "Text", Image: "Image", Pressable: "Pressable", useColorScheme: () => (dark ? "dark" : "light") },
  "react-native-reanimated": Object.assign(any(), {}), "@/lib/course": { CHARS, WORD: {}, courseId: () => "kmr" }, "@/lib/store": { useStore: () => undefined, getS: () => ({}), update() {} }, "@/lib/i18n": { M: (x) => x, t: (x) => x },
};
const cache = {};
function load(file) {
  if (cache[file]) return cache[file];
  const m = { exports: {} }; cache[file] = m.exports;
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: 1, target: 9, jsx: 2, esModuleInterop: true } }).outputText;
  const req = (id) => { if (STUB[id]) return STUB[id]; if (/\.(jpg|png)$/.test(id)) return 1; const b = id.startsWith("@/") ? root + "/src/" + id.slice(2) : path.join(path.dirname(file), id); return load([".ts", ".tsx"].map((e) => b + e).find(fs.existsSync)); };
  new Function("exports", "module", "require", "React", js)(m.exports, m, req, React); return m.exports;
}
const n = (x) => +(+x).toFixed(3);
const oval = (x, y, a, b) => `M${n(x - a)} ${n(y)}a${n(a)} ${n(b)} 0 1 0 ${n(2 * a)} 0a${n(a)} ${n(b)} 0 1 0 ${n(-2 * a)} 0Z`;
function shape(t, p) {
  if (t === "Path") return p.d; if (t === "Circle") return oval(p.cx, p.cy, +p.r, +p.r); if (t === "Ellipse") return oval(p.cx, p.cy, +p.rx, +p.ry);
  if (t === "Polygon") return "M" + p.points.trim().split(/\s+/).map((q) => q.replace(",", " ")).join("L") + "Z";
  if (t === "Rect") { const r = +(p.rx || 0), { x, y, width: w, height: h } = p; return r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`; }
}
function resolve(e) { while (e && typeof e.type === "function") e = e.type({ ...e.props, children: e.c }); return e; }
function conv(e, inherit) {
  e = resolve(e); if (!e) return []; const p = e.props;
  if (e.type === "Fragment") return e.c.flatMap((x) => conv(x, inherit));
  if (e.type === "G") { const c = e.c.flatMap((x) => conv(x, p.fill ?? inherit)); return p.transform ? [{ tf: p.transform, c }] : c; }
  const d = shape(e.type, p); if (!d) return [];
  const o = { d }; const f = p.fill ?? inherit ?? "#000"; if (f !== "none") o.f = f;
  if (p.stroke) { o.s = p.stroke; o.w = +(p.strokeWidth ?? 1); if (p.strokeLinecap === "round") o.cap = 1; if (p.strokeLinejoin === "round") o.join = 1; if (p.strokeDasharray) o.dash = String(p.strokeDasharray).split(/[ ,]+/).map(Number); }
  if (p.opacity != null && +p.opacity !== 1) o.o = +p.opacity; if (p.fillRule === "evenodd") o.eo = 1; return [o];
}
const svgOf = (e) => { e = resolve(e); if (!e) return; if (e.type === "Svg") return e; for (const c of e.c || []) { const r = svgOf(c); if (r) return r; } };
const out = {}; const kids = (e) => (e.c.length ? e.c : [e.props.children].flat(9).filter(Boolean));
const put = (name, el) => { const s = svgOf(el); if (!s) throw new Error("no svg in " + name); out[name] = { v: s.props.viewBox.split(/\s+/).map(Number), n: kids(s).flatMap((x) => conv(x)) }; };
const { Icon } = load(root + "/src/ui/icons.tsx"), art = load(root + "/src/ui/art.tsx"), sp = load(root + "/src/ui/Speaker.tsx");
for (const k of Object.keys(Icon)) put("i." + k, Icon[k]({ color: "@c", bg: "@b" }));
put("i.fireCold", Icon.fire({ color: "@c", cold: true }));
for (dark of [false, true]) for (const mood of ["idle", "happy", "excited", "sad", "blink"]) { const d = dark ? ".d" : ""; put("q." + mood + d, art.Juji({ mood })); put("q." + mood + ".scarf" + d, art.Juji({ mood, scarf: "nar" })); }
dark = false;
put("hog", art.Hog({})); put("sun", art.Sun({ color: "@c" }));
for (dark of [false, true]) for (const [k, p] of [["shut", {}], ["open", { open: true }], ["lock", { lock: true }]]) put(`chest.${k}.${dark ? "d" : "l"}`, art.Chest(p));
for (const name of Object.keys(CHARS).filter((x) => !["Juji", "Rovî", "Avesta", "Dilan"].includes(x)).concat("?")) { put("p." + name, sp.Person({ name })); put("a." + name, art.Avatar({ name })); }
out.scarves = art.SCARVES;
fs.writeFileSync(root + "/kotlin/app/src/main/assets/art.json", JSON.stringify(out));
console.log(Object.keys(out).length, "drawings", (JSON.stringify(out).length / 1024).toFixed(0) + " KB");
