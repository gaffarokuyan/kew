import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ALL_RULES, CORE, DERS, dueRules, ruleEx, ruleName, TRAPS } from "@/lib/gram";
import { sfx } from "@/lib/audio";
import { courseId } from "@/lib/course";
import { isUnitRule, metRules } from "@/lib/gram/unit";
import { M, t } from "@/lib/i18n";
import { day, useS } from "@/lib/store";
import { Diamond } from "@/ui/art";
import { RuleBody } from "@/ui/Gram";
import { Icon } from "@/ui/icons";
import { JujiSays } from "@/ui/Ex";
import { Btn, ScreenHead } from "@/ui/kit";
import { F, TS, useTheme } from "@/ui/theme";

const inDays = (d: string) => { const n = Math.round((+new Date(d + "T12:00") - +new Date(day() + "T12:00")) / 864e5); return n <= 0 ? M("bugün|today|heute") : n === 1 ? M("yarın|tomorrow|morgen") : M(`${n} gün sonra|in ${n} days|in ${n} Tagen`); };

/** «Kurallarım»: every rule met so far, how firmly it sits and when it returns; ?k=past opens one rule with its film. */
export default function Rules() {
  const th = useTheme(); const s = useS(); const { k } = useLocalSearchParams<{ k?: string }>();
  const page = (title: string, body: React.ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      <ScreenHead title={title} />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 18, maxWidth: 560, width: "100%", alignSelf: "center" }}>{body}</ScrollView>
    </SafeAreaView>);
  if (k && (CORE.includes(k) || TRAPS[k] || (isUnitRule(k) && ruleEx(k)))) return page(CORE.includes(k) ? DERS[CORE.indexOf(k)].t : ruleName(k), <><RuleBody k={k} /><Btn title={M("Bu kuralı çalış|Practise this rule|Diese Regel üben")} onPress={() => router.push({ pathname: "/lesson", params: { practice: "rules", rule: k } })} /></>);
  const mem = s.gram?.mem ?? {}, due = dueRules(s);
  const list = (title: string, sub: string, col: string, ks: string[]) => (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2, paddingBottom: 8, borderBottomWidth: 1.5, borderColor: col }}>
        <Diamond size={9} color={col} /><Text accessibilityRole="header" style={{ fontFamily: F.italicBold, fontSize: TS.lg, color: th.ink }}>{title}<Text style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{"  "}{sub}</Text></Text>
      </View>
      {ks.map((r, i) => { const c = mem[r]; return (
        <Pressable key={r} disabled={!c} onPress={() => { sfx("tap"); router.push({ pathname: "/rules", params: { k: r } }); }} accessibilityRole="button" accessibilityLabel={ruleName(r)} accessibilityState={{ disabled: !c }}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 66, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderColor: th.line, backgroundColor: pressed ? th.surface2 : "transparent" })}>
          <View style={{ width: 40, height: 40, borderRadius: 11, borderTopLeftRadius: 3, alignItems: "center", justifyContent: "center", backgroundColor: c ? col : th.locked }}>{!c ? <Icon.lock size={18} color={th.lockedDeep} /> : CORE.includes(r) ? <Icon.play size={18} /> : <Icon.target size={18} color="#fff" />}</View>
          <View style={{ flex: 1 }}><Text style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 25, color: c ? th.ink : th.muted }}>{ruleEx(r)}</Text><Text style={{ fontFamily: F.body, color: th.muted }}>{ruleName(r)}</Text></View>
          {c ? <View style={{ alignItems: "flex-end", gap: 5 }}>
            <View style={{ flexDirection: "row", gap: 2 }} accessible accessibilityLabel={t("strength", { n: c.lv })}>{[0, 1, 2, 3].map((n) => <Diamond key={n} size={11} filled={n < c.lv} color={n < c.lv ? (c.lv < 3 ? th.zer : th.kesk) : th.line2} stroke={1.4} />)}</View>
            <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, color: c.due <= day() ? th.sorDeep : th.muted }}>{inDays(c.due)}</Text>
          </View> : null}
        </Pressable>); })}
    </View>);
  const unit = metRules(), eng = courseId() === "eng", seen = Object.keys(mem).filter((x) => ruleEx(x)).length;
  return page(t("rulesTitle"), <>
    <JujiSays text={due.length ? t("rulesDue", { n: due.length }) : M(seen ? "Bugünlük kural yok. İstersen birini aç.|No rules due today. Open one if you like.|Heute ist keine Regel fällig. Öffne eine, wenn du magst." : "İlk kural durağını bitirince kuralların burada.|Finish your first rule stop and your rules appear here.|Nach dem ersten Regel-Halt stehen deine Regeln hier.")} voice={false} mood={due.length ? "excited" : "idle"} />
    {due.length ? <Btn title={t("rulesGo")} onPress={() => router.push({ pathname: "/lesson", params: { practice: "rules" } })} /> : null}
    {unit.length ? list(M("Ünite kuralları|Unit rules|Regeln der Lektionen"), "", th.turq, unit) : null}
    {eng ? list("Past simple", "Geçmiş zaman", th.sky, CORE) : null}
    {eng ? list("Dikkat!", "Sık karışanlar", th.sor, ALL_RULES.filter((r) => !CORE.includes(r))) : null}
  </>);
}
