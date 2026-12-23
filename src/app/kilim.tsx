import { useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import type Svg from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Unit } from "@/lib/course";
import { t } from "@/lib/i18n";
import { loom } from "@/lib/kilim";
import { sharePng } from "@/lib/share";
import { useS } from "@/lib/store";
import { Juji } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { Fringe, KilimBand, KilimPoster, LoomTop, POSTER, motifInfo, Warp } from "@/ui/Kilim";
import { Btn, ScreenHead, Sheet, toast } from "@/ui/kit";
import { F, TS, useTheme } from "@/ui/theme";

/** «Kilimim»: the learner's whole kilim, newest row on top as on a real loom. Tap a row to read its motif. */
export default function KilimScreen() {
  const th = useTheme(); const s = useS(); const l = useMemo(() => loom(s), [s]);
  const [sel, setSel] = useState<Unit | null>(null); const info = sel ? motifInfo(sel) : null;
  const poster = useRef<Svg>(null); const [busy, setBusy] = useState(false);
  const share = () => {
    if (busy || !poster.current) return; setBusy(true);
    const guard = setTimeout(() => setBusy(false), 8000);
    poster.current.toDataURL(async (b64) => { const ok = await sharePng(b64, "quling-kilim.png"); clearTimeout(guard); setBusy(false); if (!ok) toast(t("shareFail")); }, { width: POSTER.w, height: POSTER.h });
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      <ScreenHead title={t("kilim")} right={<Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: th.muted, fontVariant: ["tabular-nums"] }}>{l.full}/{l.total}</Text>} />
      <FlatList data={l.woven} keyExtractor={(x) => x.u.id} contentContainerStyle={{ padding: 18, paddingTop: 4, paddingBottom: 40, maxWidth: 480, width: "100%", alignSelf: "center" }}
        initialNumToRender={14} windowSize={7}
        ListHeaderComponent={<>
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, lineHeight: 24, color: th.muted, marginBottom: 18 }}>{t("kilimLead")}</Text>
          <LoomTop warp={l.next ? 22 : 8} />
          {l.next ? <View style={{ marginHorizontal: 10 }}>
            <View style={{ opacity: 0.22 }}><KilimBand unit={l.next} /></View>
            <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
              <Text numberOfLines={1} style={{ overflow: "hidden", maxWidth: "88%", paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, backgroundColor: th.surface, fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.ink }}>{t("kilimNext", { u: l.next.ku })}</Text>
            </View>
          </View> : null}
        </>}
        renderItem={({ item: x }) => (
          <Pressable onPress={() => { buzz("select"); setSel(x.u); }} accessibilityRole="button" accessibilityLabel={`${motifInfo(x.u).unit}. ${motifInfo(x.u).name}. ${Math.round(x.pct * 100)}%`}
            style={({ pressed }) => ({ marginHorizontal: 10, opacity: pressed ? 0.8 : 1 })}>
            <KilimBand unit={x.u} pct={x.pct} />
            {s.legend?.[x.u.id] ? <View style={{ position: "absolute", right: 6, top: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: th.zer, borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center" }}><Icon.crown size={15} color={th.ctaInk} /></View> : null}
          </Pressable>)}
        ListEmptyComponent={<View style={{ marginHorizontal: 10 }}><Warp height={70} /></View>}
        ListFooterComponent={<>
          <Fringe />
          {!l.woven.length ? <View style={{ alignItems: "center", gap: 14, paddingTop: 24 }}>
            <Juji size={110} mood="happy" />
            <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, lineHeight: 24, color: th.muted, textAlign: "center" }}>{t("kilimEmpty")}</Text>
            <Btn title={t("start")} onPress={() => router.dismissTo("/")} style={{ alignSelf: "stretch" }} />
          </View> : null}
        </>} />
      {l.woven.length ? <>
        <View style={{ padding: 16, paddingTop: 10, maxWidth: 512, width: "100%", alignSelf: "center" }}><Btn title={t("kilimShare")} disabled={busy} icon={<Icon.share size={20} color={th.ctaInk} />} onPress={share} /></View>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: "absolute", left: -2000, top: 0 }}>
          <KilimPoster svg={poster} bands={l.woven} title={t("kilim")} sub={t("kilimPoster", { n: l.full })} />
        </View>
      </> : null}
      <Sheet visible={!!sel} onClose={() => setSel(null)}>
        {sel && info ? <>
          <KilimBand unit={sel} />
          <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xl, lineHeight: 32, color: th.ink }}>{info.name}</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, lineHeight: 24, color: th.ink }}>{info.mean}</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.muted }}>{info.unit}</Text>
          <Text style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 28, color: th.skyDeep }}>{sel.words.slice(0, 8).map((w) => w[0]).join(" · ")}</Text>
          <Btn title={t("ok")} onPress={() => setSel(null)} />
        </> : null}
      </Sheet>
    </SafeAreaView>
  );
}
