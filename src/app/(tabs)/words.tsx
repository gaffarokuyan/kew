import { useMemo, useState } from "react";
import { router } from "expo-router";
import { Pressable, SectionList, Text, TextInput, View } from "react-native";
import { hasAudio } from "@/lib/audio";
import { UNITS } from "@/lib/course";
import { norm } from "@/lib/exercises";
import { M, t } from "@/lib/i18n";
import { myWords } from "@/lib/mywords";
import { learned, useS, wordStrength } from "@/lib/store";
import { Diamond, Juji, KilimRule } from "@/ui/art";
import { Btn, PageHead, Spk } from "@/ui/kit";
import { Icon } from "@/ui/icons";
import { F, TS, ucol, useTheme } from "@/ui/theme";

export default function Words() {
  const th = useTheme(); const s = useS(); const [q, setQ] = useState(""); const [weak, setWeak] = useState(false);
  const lw = new Set(learned(s)); const nWeak = [...lw].filter((k) => wordStrength(k, s) < 3).length;
  const sections = useMemo(() => {
    const seen = new Set<string>(); const v = norm(q);
    const keep = (k: string, m: string) => lw.has(k) && !seen.has(k) && (seen.add(k), true) && (!weak || wordStrength(k, s) < 3) && (!v || norm(k + " " + M(m)).includes(v));
    const pod = { ku: t("wFromPod"), name: t("wFromPodSub"), col: "#1c8fc7", data: myWords().filter((w) => keep(w.ku, w.m)).map((w): [string, string] => [w.ku, w.m]) };
    return [pod, ...UNITS.map((u) => ({ ku: u.ku, name: M(u.name), col: u.col, data: u.words.filter((w) => keep(w[0], w[1])).map((w): [string, string] => [w[0], w[1]]) }))].filter((x) => x.data.length);
  }, [q, s, weak]);
  if (!lw.size) return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 14, backgroundColor: th.bg }}>
      <Juji size={120} />
      <KilimRule color={th.line2} accent={th.zer} h={10} seed={3} style={{ width: 140, alignSelf: "center" }} />
      <Text style={{ fontFamily: F.italic, fontSize: TS.md, lineHeight: 24, color: th.muted, textAlign: "center", maxWidth: 320 }}>{t("wordsEmpty")}</Text>
      <View style={{ width: "100%", maxWidth: 320, marginTop: 6 }}><Btn title={t("wordsStart")} onPress={() => router.navigate("/")} /></View>
    </View>
  );
  return (
    <SectionList style={{ backgroundColor: th.bg }} sections={sections} keyExtractor={(w) => w[0]} stickySectionHeadersEnabled={false}
      contentContainerStyle={{ padding: 18, paddingBottom: 32, maxWidth: 560, width: "100%", alignSelf: "center" }}
      ListHeaderComponent={<View style={{ gap: 14, marginBottom: 4 }}>
        <PageHead title={t("words")} lead={t("wordsLead", { n: lw.size })} />
        {lw.size >= 4 ? <Btn title={t("cardsStart")} kind="sky" icon={<Icon.cards size={20} color="#fff" />} onPress={() => router.push({ pathname: "/cards", params: weak ? { weak: "1" } : {} })} /> : null}
        <TextInput value={q} onChangeText={setQ} placeholder={t("search")} placeholderTextColor={th.faint} accessibilityLabel={t("search")}
          style={{ minHeight: 48, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderColor: th.line2, backgroundColor: th.surface, color: th.ink, fontFamily: F.bodySemi, fontSize: 16 }} />
        <View style={{ flexDirection: "row", gap: 8 }} accessibilityRole="tablist">
          {[[false, t("fltAll")], [true, t("fltWeak", { n: nWeak })]].map(([k, lb]) => { const on = weak === k; return (
            <Pressable key={String(k)} onPress={() => setWeak(k as boolean)} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={{ minHeight: 40, paddingHorizontal: 16, justifyContent: "center", borderRadius: 20, borderWidth: 1.5, borderColor: on ? th.ink : th.line2, backgroundColor: on ? th.ink : th.surface }}>
              <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, color: on ? th.bg : th.ink }}>{lb as string}</Text>
            </Pressable>); })}
        </View>
      </View>}
      ListEmptyComponent={<Text style={{ marginTop: 24, fontFamily: F.italic, fontSize: TS.md, color: th.muted, textAlign: "center" }}>{t("noMatch")}</Text>}
      renderSectionHeader={({ section }) => (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 22, marginBottom: 2, paddingBottom: 8, borderBottomWidth: 1.5, borderColor: ucol(section.col, th) }}>
          <Diamond size={9} color={ucol(section.col, th)} />
          <Text accessibilityRole="header" style={{ fontFamily: F.italicBold, fontSize: TS.lg, color: th.ink }}>{section.ku}<Text style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{"  "}{section.name}</Text></Text>
        </View>)}
      renderItem={({ item: w, index }) => { const st = wordStrength(w[0], s); return (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 8, borderTopWidth: index ? 1 : 0, borderColor: th.line }}>
          {hasAudio(w[0]) ? <Spk text={w[0]} size={38} /> : <View style={{ width: 38 }} />}
          <View style={{ flex: 1 }}><Text style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 24, color: th.ink }}>{w[0]}</Text><Text style={{ fontFamily: F.body, color: th.muted }}>{M(w[1])}</Text></View>
          <View style={{ flexDirection: "row", gap: 2 }} accessible accessibilityLabel={t("strength", { n: st })}>
            {[0, 1, 2, 3].map((i) => <Diamond key={i} size={11} filled={i < st} color={i < st ? (st < 3 ? th.zer : th.kesk) : th.line2} stroke={1.4} />)}
          </View>
        </View>); }} />
  );
}
