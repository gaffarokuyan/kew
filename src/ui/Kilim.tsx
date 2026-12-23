import { useEffect, useState, type ReactNode, type Ref } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { G, Path, Rect, Text as SvgText } from "react-native-svg";
import type { Unit } from "@/lib/course";
import { M, t } from "@/lib/i18n";
import { BAND_H, bandPaths, loom, motifOf, MOTIFS, TILE } from "@/lib/kilim";
import { useS } from "@/lib/store";
import { Icon } from "./icons";
import { F, shade, TS, ucol, useTheme, type Theme } from "./theme";

const CREAM = "#FFF4DC", NAVY = "#1F2A5A", GOLD = "#F5B53C", RED = "#B83440";
const WOOD = "#A9713A";
/** Bands are five motifs wide; phones in portrait give a stitch of about 5 px. */
const REPS = 5;

/** Ground and three yarn colours of a unit's band. */
function yarn(unit: Unit, th: Theme) {
  const g = ucol(unit.col, th), warm = g === th.ochre; // gold yarn disappears on an ochre ground
  return { g, a: warm ? CREAM : GOLD, b: warm ? NAVY : CREAM, c: warm ? RED : NAVY };
}

/** Bare warp threads: the part of the loom that is not woven yet. */
export function Warp({ height }: { height: number }) {
  const th = useTheme(); const n = REPS * TILE / 2;
  return (
    <View style={{ height, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 2 }}>
      {Array.from({ length: n }, (_, i) => <View key={i} style={{ width: 1.5, height: "100%", backgroundColor: th.line2, opacity: th.dark ? 0.7 : 0.55 }} />)}
    </View>
  );
}

/**
 * One unit's band. `pct` is how much is woven; pass `from` to watch the shuttle weave from there to `pct`
 * (used right after a lesson, so the new stitches are seen going in).
 */
export function KilimBand({ unit, pct = 1, from, delay = 500 }: { unit: Unit; pct?: number; from?: number; delay?: number }) {
  const th = useTheme(); const [w, setW] = useState(0);
  const p = bandPaths(motifOf(unit), REPS); const cols = REPS * TILE; const h = (w * BAND_H) / cols;
  const v = useSharedValue(from ?? pct);
  useEffect(() => { v.value = from == null ? pct : withDelay(delay, withTiming(pct, { duration: 1100, easing: Easing.inOut(Easing.cubic) })); }, [pct, from, delay, v]);
  const clip = useAnimatedStyle(() => ({ width: Math.round(w * v.value) }));
  const shuttle = useAnimatedStyle(() => ({ transform: [{ translateX: w * v.value - 7 }], opacity: v.value >= 1 ? 0 : 1 }));
  const { g, a, b, c } = yarn(unit, th);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignSelf: "stretch", aspectRatio: cols / BAND_H }}>
      {w > 0 ? <>
        {pct < 1 || from != null ? <View style={{ position: "absolute", left: 0, right: 0, top: 0 }}><Warp height={h} /></View> : null}
        <Animated.View style={[{ height: h, overflow: "hidden" }, clip]}>
          <Svg width={w} height={h} viewBox={`0 0 ${cols} ${BAND_H}`} preserveAspectRatio="none">
            <Path d={`M0 0H${cols}V${BAND_H}H0Z`} fill={g} />
            <Path d={p.line} fill={NAVY} /><Path d={p.edge} fill={CREAM} />
            <Path d={p.a} fill={a} /><Path d={p.b} fill={b} /><Path d={p.c} fill={c} />
          </Svg>
        </Animated.View>
        {pct < 1 || from != null ? <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: -3, width: 7, height: h + 6, borderRadius: 4, backgroundColor: WOOD, borderRightWidth: 2, borderColor: shade(WOOD, 0.7) }, shuttle]} /> : null}
      </> : null}
    </View>
  );
}

/** Loom frame: wooden beam on top, bare warp below it, the woven bands, then the fringe. */
export function Loom({ children, warp = 26 }: { children: ReactNode; warp?: number }) {
  return (
    <View>
      <LoomTop warp={warp} />
      <View style={{ marginHorizontal: 10 }}>{children}</View>
      <Fringe />
    </View>
  );
}
export function LoomTop({ warp = 26 }: { warp?: number }) {
  return (<>
    <View style={{ height: 14, borderRadius: 7, backgroundColor: WOOD, borderBottomWidth: 4, borderColor: shade(WOOD, 0.7) }} />
    <View style={{ marginHorizontal: 10 }}><Warp height={warp} /></View>
  </>);
}
export function Fringe() {
  const th = useTheme();
  return (
    <View style={{ marginHorizontal: 10, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 3, height: 15 }}>
      {Array.from({ length: 24 }, (_, i) => <View key={i} style={{ width: 3, height: i % 2 ? 11 : 14, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: th.dark ? "#E8DCC0" : "#C9A46A" }} />)}
    </View>
  );
}

/** Profile card: the newest rows of the learner's kilim; opens the whole kilim. */
export function KilimCard({ onPress }: { onPress: () => void }) {
  const th = useTheme(); const s = useS(); const l = loom(s);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${t("kilim")}. ${t("kilimRows", { n: l.full, t: l.total })}`}
      style={({ pressed }) => ({ gap: 14, padding: 16, borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: 4, borderColor: th.line2, backgroundColor: th.surface, opacity: pressed ? 0.92 : 1 })}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.display, fontSize: TS.xl - 2, lineHeight: 30, color: th.ink }}>{t("kilim")}</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 20, color: th.muted }}>{l.woven.length ? t("kilimRows", { n: l.full, t: l.total }) : t("kilimEmpty")}</Text>
        </View>
        <Icon.next size={22} color={th.muted} />
      </View>
      <Loom>{l.woven.length ? l.woven.slice(0, 3).map((x) => <KilimBand key={x.u.id} unit={x.u} pct={x.pct} />) : <Warp height={44} />}</Loom>
    </Pressable>
  );
}

/** The kilim as one picture (1080 × 1350) for sharing; drawn off screen and turned into a PNG by react-native-svg. */
export const POSTER = { w: 1080, h: 1350 } as const;
export function KilimPoster({ bands: all, title, sub, svg }: { bands: { u: Unit; pct: number }[]; title: string; sub: string; svg: Ref<Svg> }) {
  const th = useTheme(); const cols = REPS * TILE; const W = 840, X = 120, Y = 270, max = 860;
  const bands = all.slice(0, 20); // the newest rows; more than this would be too thin to read
  // Rows keep their proportions until the kilim is taller than the picture; after that they are pressed closer together.
  const rh = Math.min((W * BAND_H) / cols, max / Math.max(1, bands.length)); const h = rh * bands.length;
  const web = Platform.OS === "web"; const serif = web ? "Georgia, serif" : F.display, sans = web ? "Verdana, sans-serif" : F.bodyHeavy;
  return (
    <Svg ref={svg} width={POSTER.w / 3} height={POSTER.h / 3} viewBox={`0 0 ${POSTER.w} ${POSTER.h}`}>
      <Rect width={POSTER.w} height={POSTER.h} fill="#CFE8F7" />
      <Path d="M0 1130 160 980 300 1080 460 900 640 1080 800 960 940 1070 1080 930V1350H0Z" fill="#BBDCF1" />
      <SvgText x={540} y={130} textAnchor="middle" fontSize={92} fontWeight="bold" fontFamily={serif} fill={NAVY}>{title}</SvgText>
      <SvgText x={540} y={192} textAnchor="middle" fontSize={36} fontFamily={sans} fill="#43507E">{sub}</SvgText>
      <Rect x={X - 26} y={Y - 34} width={W + 52} height={30} rx={15} fill={WOOD} />
      {bands.map(({ u, pct }, i) => { const p = bandPaths(motifOf(u), REPS), c = yarn(u, th); return (
        <G key={u.id} transform={`translate(${X} ${Y + i * rh}) scale(${W / cols} ${rh / BAND_H})`}>
          {pct < 1 ? <Rect width={cols} height={BAND_H} fill="#E6F2FB" /> : null}
          {/* A row still on the loom ends at a whole motif, so nothing has to be clipped. */}
          {pct >= 1 ? <><Rect width={cols} height={BAND_H + 0.1} fill={c.g} /><Path d={p.line} fill={NAVY} /><Path d={p.edge} fill={CREAM} /><Path d={p.a} fill={c.a} /><Path d={p.b} fill={c.b} /><Path d={p.c} fill={c.c} /></>
            : (() => { const n = Math.max(1, Math.floor(pct * REPS)), q = bandPaths(motifOf(u), n); return <><Rect width={n * TILE} height={BAND_H + 0.1} fill={c.g} /><Path d={q.line} fill={NAVY} /><Path d={q.edge} fill={CREAM} /><Path d={q.a} fill={c.a} /><Path d={q.b} fill={c.b} /><Path d={q.c} fill={c.c} /></>; })()}
        </G>); })}
      {Array.from({ length: 36 }, (_, i) => <Rect key={i} x={X + 8 + i * 23.3} y={Y + h} width={7} height={i % 2 ? 26 : 34} rx={3} fill="#C9A46A" />)}
      <SvgText x={540} y={1296} textAnchor="middle" fontSize={54} fontWeight="bold" fontFamily={sans} fill={NAVY}>Quling</SvgText>
    </Svg>
  );
}

/** Lesson and story results: the unit's band with the new stitches going in. */
export function WovenNow({ unit, from, to }: { unit: Unit; from: number; to: number }) {
  const th = useTheme();
  return (
    <View style={{ alignSelf: "stretch", gap: 10 }} accessible accessibilityLabel={`${unit.ku}: ${Math.round(to * 100)}%`}>
      <Loom warp={14}><KilimBand unit={unit} from={from} pct={to} /></Loom>
      <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 21, color: th.muted, textAlign: "center" }}>
        {to >= 1 ? t("kilimRowDone", { u: unit.ku }) : t("kilimWove", { u: unit.ku, p: Math.round(to * 100) })}
      </Text>
    </View>
  );
}

/** What a band means: motif name, its traditional meaning, and the unit it came from. */
export function motifInfo(u: Unit) {
  const id = MOTIFS[motifOf(u)].id;
  return { name: t("mot_" + id), mean: t("motm_" + id), unit: `${u.ku} · ${M(u.name)}` };
}
