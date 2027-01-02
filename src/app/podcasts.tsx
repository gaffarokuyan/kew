import { router } from "expo-router";
import { useEffect } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { sfx } from "@/lib/audio";
import { scriptOf } from "@/lib/course";
import { M, t } from "@/lib/i18n";
import { episodesFor, fmt, hostOf, loadPods, titleOf, usePodsVersion, type Episode } from "@/lib/podcast";
import { localAudio } from "@/lib/offline";
import { update, useStore } from "@/lib/store";
import { podHalf } from "@/lib/today";
import { KilimRule } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { H2, Meter, ScreenHead } from "@/ui/kit";
import { PodCover } from "@/ui/PodCover";
import { F, levelCol, shade, TS, useTheme } from "@/ui/theme";

const AVESTA = require("../../assets/podcast/avesta-hero.jpg");
const SHOW_HERO = require("../../assets/podcast/quling-hero.jpg");
const DILAN = require("../../assets/podcast/dilan-hero.jpg");
/** Show card per host: English is Avesta's Corner; the Kurdish courses show Quling in the studio. */
const SHOWS = {
  Avesta: { img: AVESTA, title: "Avesta's Corner", lead: "podLeadEng", alt: "podHostPhoto" },
  Dilan: { img: DILAN, title: "Kaffeepause mit Dilan", lead: "podLeadDeu", alt: "podDilanPhoto" },
  Quling: { img: SHOW_HERO, title: "Bi Quling re", lead: "podLead", alt: "podJujiPhoto" },
};

/** Podcast shelf for the active course, grouped by level. As a tab (`tab`), the app's top bar is above it: no title row, no close button. */
export function PodcastShelf({ tab = false }: { tab?: boolean }) {
  const th = useTheme();
  usePodsVersion();
  const course = useStore((s) => s.course); const pods = useStore((s) => s.pods); const picked = useStore((s) => s.podLvl?.[s.course]);
  useStore((s) => s.podAt); const half = podHalf();
  useEffect(() => { loadPods(); }, []);
  const eps = episodesFor(course); const sc = course === "ckb" ? scriptOf() : null;
  const groups = eps.reduce<Record<string, Episode[]>>((g, e) => { (g[e.lvl] ||= []).push(e); return g; }, {});
  const levels = Object.keys(groups);
  // default: the first level that still has an unheard episode
  const lvl = picked && groups[picked] ? picked : levels.find((l) => groups[l].some((e) => !pods[e.id])) ?? levels[0];
  const host = hostOf(course); const show = SHOWS[host === "Avesta" || host === "Dilan" ? host : "Quling"];
  const pick = (l: string) => { sfx("tap"); buzz("tap"); update((s) => { s.podLvl = { ...s.podLvl, [s.course]: l }; }); };

  return (
    <SafeAreaView edges={tab ? [] : undefined} style={{ flex: 1, backgroundColor: th.bg }}>
      {tab ? null : <ScreenHead title={t("podTitle")} />}
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: tab ? 14 : 4, gap: 18, maxWidth: 560, width: "100%", alignSelf: "center" }}>
        {/* the show card: the host's studio picture with the show name over it */}
        <View style={{ width: "100%", aspectRatio: 16 / 9, minHeight: 200, borderRadius: 22, overflow: "hidden", backgroundColor: th.panel, boxShadow: "0 10px 30px rgba(31,42,90,0.22)" }}>
          <Image source={show.img} resizeMode="cover" accessibilityIgnoresInvertColors accessibilityLabel={t(show.alt)} style={{ position: "absolute", width: "100%", height: "100%" }} />
          <Svg width="100%" height="100%" style={{ position: "absolute" }}>
            <Defs><LinearGradient id="avh" x1="0" y1="0" x2="0" y2="1"><Stop offset="0.35" stopColor="#1F2A5A" stopOpacity="0" /><Stop offset="1" stopColor="#1F2A5A" stopOpacity="0.92" /></LinearGradient></Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#avh)" />
          </Svg>
          <View style={{ position: "absolute", left: 16, right: 16, bottom: 14, gap: 4 }}>
            <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 28, lineHeight: 32, color: "#fff" }}>{show.title}</Text>
            <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 20, color: "rgba(255,255,255,0.9)" }}>{t(show.lead)}</Text>
          </View>
        </View>
        {!eps.length ? <Text style={{ fontFamily: F.italic, fontSize: TS.md, color: th.muted, textAlign: "center", paddingVertical: 30 }}>{t("podEmpty")}</Text> : null}
        {half ? (
          <Pressable onPress={() => { sfx("tap"); buzz("tap"); router.push({ pathname: "/episode", params: { id: half.e.id } }); }} accessibilityRole="button"
            accessibilityLabel={`${t("contOn")}: ${titleOf(half.e, sc)}. ${t("podLeft", { n: fmt(half.d - half.s) })}`}
            style={({ pressed }) => ({ flexDirection: "row", gap: 14, alignItems: "center", padding: 12, borderRadius: 20, borderWidth: 1.5, borderColor: th.zer, backgroundColor: th.surface, opacity: pressed ? 0.88 : 1 })}>
            <PodCover e={half.e} w={64} h={64} r={14} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.bodyHeavy, fontSize: 12, color: th.muted }}>{t("contOn")} · {half.e.lvl} · {t("podEp", { n: half.e.n })}</Text>
              <Text numberOfLines={1} style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 24, color: th.ink }}>{titleOf(half.e, sc)}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1 }}><Meter pct={(half.s / half.d) * 100} h={6} /></View>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 12, color: th.muted }}>{t("podLeft", { n: fmt(half.d - half.s) })}</Text>
              </View>
            </View>
            <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: th.zer }}><Icon.play size={18} color={th.ctaInk} /></View>
          </Pressable>) : null}
        {levels.length ? (
          <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6 }}>
            {levels.map((l) => {
              const on = l === lvl, n = groups[l].length, d = groups[l].filter((e) => pods[e.id]).length, lcd = shade(levelCol(l, th), 0.82);
              return (
                <Pressable key={l} onPress={() => pick(l)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${l}, ${d}/${n}`}
                  style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, height: 44, borderRadius: 22, borderWidth: 1.5,
                    borderColor: on ? lcd : th.line, backgroundColor: on ? lcd : th.surface, opacity: pressed ? 0.8 : 1 })}>
                  <Text style={{ fontFamily: F.display, fontSize: TS.lg, color: on ? "#fff" : th.ink }}>{l}</Text>
                  <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, color: on ? "rgba(255,255,255,0.85)" : th.muted, fontVariant: ["tabular-nums"] }}>{d}/{n}</Text>
                </Pressable>);
            })}
          </View>) : null}
        {lvl ? [[lvl, groups[lvl]] as const].map(([lv, list]) => (
          <View key={lv} style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
              <H2>{lv}</H2>
              <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, color: th.muted }}>{t("podCount", { n: list.length })}</Text>
            </View>
            {list.map((e) => {
              const done = !!pods[e.id], lc = levelCol(e.lvl, th);
              return (
                <Pressable key={e.id} onPress={() => { sfx("tap"); buzz("tap"); router.push({ pathname: "/episode", params: { id: e.id } }); }} accessibilityRole="button"
                  accessibilityLabel={`${t("podEp", { n: e.n })}. ${titleOf(e, sc)}. ${M(e.name)}${done ? ". " + t("podDoneTag") : ""}`}
                  style={({ pressed }) => ({ flexDirection: "row", gap: 14, alignItems: "center", padding: 12, borderRadius: 20, borderWidth: 1, borderColor: th.line, backgroundColor: th.surface,
                    boxShadow: pressed ? "0 1px 4px rgba(0,0,0,0.06)" : "0 4px 16px rgba(30,25,20,0.08)", opacity: pressed ? 0.88 : 1 })}>
                  <PodCover e={e} w={84} h={84} r={16} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <View importantForAccessibility="no" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: lc }} />
                      <Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, letterSpacing: 0.6, color: th.ink }}>{t("podEp", { n: e.n }).toUpperCase()}</Text>
                      {e.dur ? <Text style={{ fontFamily: F.bodySemi, fontSize: 12, color: th.muted }}>· {fmt(e.dur)}</Text> : null}
                      {done ? <View accessibilityLabel={t("podDoneTag")} style={{ marginLeft: "auto", width: 22, height: 22, borderRadius: 11, backgroundColor: th.kesk, alignItems: "center", justifyContent: "center" }}><Icon.check size={13} /></View> : null}
                      {!done && e.audio && localAudio(e) ? <View accessibilityLabel={t("podSaved")} style={{ marginLeft: "auto" }}><Icon.dl size={16} color={th.kesk} /></View> : null}
                    </View>
                    <Text numberOfLines={2} style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 24, color: th.ink }}>{titleOf(e, sc)}</Text>
                    <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{M(e.name)}</Text>
                    {!e.audio ? <Text style={{ alignSelf: "flex-start", fontFamily: F.bodyHeavy, fontSize: 12, color: th.muted, borderWidth: 1, borderColor: th.line2, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }}>{t("podSoon")}</Text> : null}
                  </View>
                </Pressable>);
            })}
          </View>)) : null}
        <KilimRule color={th.zer} accent={th.sor} h={10} seed={7} />
      </ScrollView>
    </SafeAreaView>
  );
}

export default function Podcasts() { return <PodcastShelf />; }
