import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ALL_RULES, CORE, DERS, dueRules, ruleEx, ruleName, TRAPS } from "@/lib/gram";
import { t } from "@/lib/i18n";
import { day, useS } from "@/lib/store";
import { Diamond } from "@/ui/art";
import { RuleBody } from "@/ui/Gram";
import { Icon } from "@/ui/icons";
import { Btn, H2, ScreenHead } from "@/ui/kit";
import { F, TS, useTheme } from "@/ui/theme";

const inDays = (d: string) => { const n = Math.round((+new Date(d + "T12:00") - +new Date(day() + "T12:00")) / 864e5); return n <= 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün sonra`; };

/** «Kurallarım»: every rule met so far, how firmly it sits and when it returns; ?k=past opens one rule with its film. */
export default function Rules() {
  const th = useTheme(); const s = useS(); const { k } = useLocalSearchParams<{ k?: string }>();
  const page = (title: string, body: React.ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      <ScreenHead title={title} />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 18, maxWidth: 560, width: "100%", alignSelf: "center" }}>{body}</ScrollView>
    </SafeAreaView>);
  if (k && (CORE.includes(k) || TRAPS[k])) return page(CORE.includes(k) ? DERS[CORE.indexOf(k)].t : ruleName(k), <RuleBody k={k} />);
  const mem = s.gram?.mem ?? {}, due = dueRules(s);
  const list = (ks: string[]) => (
    <View style={{ borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: 4, borderColor: th.line2, backgroundColor: th.surface, overflow: "hidden" }}>
      {ks.map((r, i) => { const c = mem[r]; return (
        <Pressable key={r} disabled={!c} onPress={() => router.push({ pathname: "/rules", params: { k: r } })} accessibilityRole="button" accessibilityState={{ disabled: !c }}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 70, paddingVertical: 11, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderColor: th.line, backgroundColor: pressed ? th.surface2 : "transparent" })}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: c ? th.ink : th.muted }}>{ruleName(r)}</Text>
            <Text style={{ fontFamily: F.serif, fontSize: TS.md, color: th.muted }}>{ruleEx(r)}</Text>
          </View>
          {c ? <View style={{ alignItems: "flex-end", gap: 6 }}>
            <View style={{ flexDirection: "row", gap: 4 }} accessible accessibilityLabel={t("strength", { n: c.lv })}>{[1, 2, 3, 4].map((n) => <Diamond key={n} size={10} color={n <= c.lv ? th.weave : th.line2} filled={n <= c.lv} />)}</View>
            <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, color: c.due <= day() ? th.sorDeep : th.muted }}>{inDays(c.due)}</Text>
          </View> : <Icon.lock size={18} color={th.lockedDeep} />}
        </Pressable>); })}
    </View>);
  return page(t("rulesTitle"), <>
    <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 22, color: th.muted }}>Quling kelimeyi değil, kuralı izler. Doğru yaptıkça aralık açılır, yanlışta ertesi gün geri gelir.</Text>
    {due.length ? <Btn title={`${t("rulesGo")} (${due.length})`} kind="sky" onPress={() => router.push({ pathname: "/lesson", params: { practice: "rules" } })} /> : null}
    <H2>Geçmiş zaman</H2>{list(CORE)}
    <H2>Türkçe tuzakları</H2>{list(ALL_RULES.filter((r) => !CORE.includes(r)))}
  </>);
}
