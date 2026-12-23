/* Builds every app icon from the mascot artwork (src/ui/jujiArt.ts): node tools/icon/build.cjs [previewDir] */
const fs = require("fs"), path = require("path"), ts = require("typescript"), { chromium } = require("playwright");
const root = path.join(__dirname, "../..");
const m = { exports: {} };
new Function("exports", "module", ts.transpileModule(fs.readFileSync(root + "/src/ui/jujiArt.ts", "utf8"), { compilerOptions: { module: 1, target: 7 } }).outputText)(m.exports, m);
const { jujiSvg } = m.exports;
const inner = (o) => jujiSvg(o).replace(/^<svg[^>]*>|<\/svg>$/g, "");
/* Woven lozenges radiating from the face, like the centre of a kilim. */
const rings = (a, b) => [96, 78, 60, 42].map((r, i) => `<path d="M60 ${54 - r}L${60 + r} 54L60 ${54 + r}L${60 - r} 54Z" fill="${i % 2 ? b : a}"/>`).join("");
const BG = { gold: ["#F9B233", "#F5A524", "#FBC05A"], blue: ["#2F6DB5", "#2A62A5", "#3B7CC6"], navy: ["#1F2A5A", "#1A244E", "#28356D"], sky: ["#9FD0EF", "#8FC5E8", "#B5DDF5"] };
const bg = (k) => `<rect x="-40" y="-40" width="200" height="200" fill="${BG[k][0]}"/>${rings(BG[k][1], BG[k][2])}`;
/* scale the crane about its head so the face fills the icon and the shoulders run off the bottom edge */
const crane = (scale, y) => `<g transform="translate(60 ${y}) scale(${scale}) translate(-60 -26)">${inner({ noShadow: true })}</g>`;
const svg = (size, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 120 120">${body}</svg>`;
module.exports = { svg, bg, crane, BG };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const png = async (file, size, body) => { await p.setViewportSize({ width: size, height: size }); await p.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(size, body)}`); await p.screenshot({ path: file, timeout: 20000, omitBackground: true }); };
  const prev = process.argv[2];
  if (prev) { for (const k of Object.keys(BG)) await png(`${prev}/icon-${k}.png`, 512, bg(k) + crane(1.75, 57)); return b.close(); }
  const K = "blue", A = root + "/assets/";
  await png(A + "icon.png", 1024, bg(K) + crane(1.75, 57));
  // Adaptive icon: the launcher shows the middle 72/108 of each layer, so the crane is drawn at two thirds.
  await png(A + "android-icon-background.png", 1024, `<g transform="translate(60 60) scale(.667) translate(-60 -60)"><rect x="-60" y="-60" width="240" height="240" fill="${BG[K][0]}"/>${rings(BG[K][1], BG[K][2])}</g>`);
  await png(A + "android-icon-foreground.png", 1024, crane(1.17, 58));
  const mono = (s, y, c) => `<g transform="translate(60 ${y}) scale(${s}) translate(-60 -26)">${inner({ mono: c })}</g>`;
  await png(A + "android-icon-monochrome.png", 1024, mono(1.17, 58, "#fff"));
  await png(A + "notification-icon.png", 96, mono(1.9, 55, "#fff"));
  await png(A + "favicon.png", 48, `<clipPath id="r"><rect width="120" height="120" rx="28"/></clipPath><g clip-path="url(#r)">${bg(K)}${crane(1.9, 60)}</g>`);
  await png(A + "splash-icon.png", 1024, inner({ noShadow: true, mood: "happy" }));
  await b.close();
})();
