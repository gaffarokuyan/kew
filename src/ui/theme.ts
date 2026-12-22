import { useColorScheme } from "react-native";

/*
 * Quling palette (brand sheet, Dec 2026): Gökyüzü #CFE8F7, Kar Beyazı #FFFFFF, Gece Laciverti #1F2A5A,
 * Tepe Kırmızısı #E5484D, Gaga Sarısı #F5A524. Light mode is the open sky with navy ink; dark mode is the
 * night sky (Gece Laciverti). Kilim motifs stay, woven in beak yellow and crest red; B1/B2/C1 keep the old kilim
 * dyes (madder plum, turquoise tile, saffron ochre) so the path colours up like a kilim as you climb.
 * weave: saffron tuned to read on the page (beak yellow is too pale on Gökyüzü).
 * Rule of thumb: the plain token is a fill (buttons, nodes, bars); the "Deep" token is the same hue tuned to
 * be readable as text on the page in that mode. cta is the main call-to-action fill, ctaInk its label.
 */
const light = {
  bg: "#CFE8F7", surface: "#FFFFFF", surface2: "#E6F2FB", line: "#B5D4EA", line2: "#8DB6D6",
  ink: "#1F2A5A", muted: "#43507E", faint: "#55628F",
  kesk: "#2E9D63", keskDeep: "#17683F", keskSoft: "#DDF3E6",
  zer: "#F5A524", zerDeep: "#8A5300", zerSoft: "#FEF1D8",
  sor: "#E5484D", sorDeep: "#B0242B", sorSoft: "#FCE3E4",
  sky: "#2F6DB5", skyDeep: "#1F4F8C", skySoft: "#E2F0FA",
  plum: "#7A3D6B", turq: "#1F7A78", ochre: "#B8721A", walnut: "#55628F", fire: "#E86A2A",
  panel: "#1F2A5A", panelInk: "#FFFFFF",
  cta: "#F5A524", ctaInk: "#1F2A5A", weave: "#D9850B",
  locked: "#DCE9F3", lockedDeep: "#8CA3BE", shadow: "rgba(31,42,90,0.12)", dark: false,
  /* Word tiles: night-navy stone with a beak-gold rim (build exercise, flashcards). */
  tile: "#1F2A5A", tileInk: "#FFD27A", tileRim: "#F5A524", tileEdge: "#B8721A",
};
const dark: typeof light = {
  bg: "#1F2A5A", surface: "#28356D", surface2: "#31407D", line: "#3D4D8B", line2: "#5465A3",
  ink: "#F3F8FD", muted: "#BFCCE6", faint: "#A3B2D3",
  kesk: "#2E9D63", keskDeep: "#8FE2B4", keskSoft: "#1C4A44",
  zer: "#F5A524", zerDeep: "#FFC765", zerSoft: "#4A4038",
  sor: "#E5484D", sorDeep: "#FF9EA1", sorSoft: "#4F2C4A",
  sky: "#4A8DD6", skyDeep: "#B3D6F7", skySoft: "#2D3F7E",
  plum: "#B0629A", turq: "#2E9C99", ochre: "#D18A2C", walnut: "#A3B2D3", fire: "#F28A4A",
  panel: "#17204A", panelInk: "#FFFFFF",
  cta: "#F5A524", ctaInk: "#1F2A5A", weave: "#F5A524",
  locked: "#2E3B74", lockedDeep: "#6576AE", shadow: "rgba(0,0,0,0.35)", dark: true,
  tile: "#121A40", tileInk: "#FFD27A", tileRim: "#F5A524", tileEdge: "#9A5E10",
};
export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === "dark" ? dark : light);

/*
 * Type: Alegreya (a calligraphic book serif with full Kurdish Latin coverage: ê î û ç ş) carries
 * headings and every Kurmancî word, so the language being learned always reads like a book.
 * Nunito stays for interface text and the base language.
 */
export const F = {
  brand: "Nunito_900Black", display: "Alegreya_800ExtraBold", displaySemi: "Alegreya_700Bold", serif: "Alegreya_700Bold", italic: "Alegreya_500Medium_Italic", italicBold: "Alegreya_700Bold_Italic",
  body: "Nunito_700Bold", bodyHeavy: "Nunito_800ExtraBold", bodySemi: "Nunito_600SemiBold",
};
/** Modular type scale (≈1.25). */
export const TS = { xs: 13, sm: 15, md: 17, lg: 20, xl: 26, xxl: 34, hero: 46 } as const;

/** Darken a hex colour (for 3D button bottoms). */
export function shade(hex: string, f = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
/** Hex colour with alpha (0–1). */
export const alpha = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, "0");

/** The course content ships generic unit colours; translate them into kilim dyes. */
export function ucol(hex: string, th: Theme) {
  switch (hex.toLowerCase()) {
    case "#1f8a4c": return th.sor;
    case "#1c8fc7": return th.sky;
    case "#8a4fbf": return th.plum;
    case "#d9822b": return th.ochre;
    case "#d24d7a": return th.sor;
    case "#138a87": return th.turq;
    // English / German / Zazakî unit colours (older kilim set)
    case "#2f6b4f": return th.sor;
    case "#34488f": return th.sky;
    case "#b83440": return th.turq;
    case "#855700": return th.ochre;
    default: return hex;
  }
}
/** One colour per CEFR level, used on the path, in the profile and in onboarding. */
export function levelCol(lvl: string, th: Theme) {
  const m: Record<string, string> = { A1: th.sor, A2: th.sky, B1: th.plum, B2: th.turq, C1: th.ochre, C2: th.ink };
  return m[lvl] ?? th.walnut;
}
