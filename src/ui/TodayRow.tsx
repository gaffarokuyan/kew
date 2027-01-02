import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { sfx } from "@/lib/audio";
import { t } from "@/lib/i18n";
import { loadPods, usePodsVersion } from "@/lib/podcast";
import { useS } from "@/lib/store";
import { todayPlan, type Today } from "@/lib/today";
import { buzz } from "./haptics";
import { Icon } from "./icons";
import { F, TS, useTheme } from "./theme";

const KEY = { lesson: "tdLesson", review: "tdReview", pod: "tdPod" } as const;
const IC = { lesson: Icon.star, review: Icon.redo, pod: Icon.pod } as const;

/** «Bugün»: what is left to do today, one tap each. Sits under the unit banner. */
export function TodayRow({ onLesson }: { onLesson: () => void }) {
  const th = useTheme(); const s = useS(); usePodsVersion();
  useEffect(() => { loadPods(); }, []);
  const go = (x: Today) => {
    sfx("tap"); buzz("tap");
    if (x.k === "lesson") onLesson();
    else if (x.k === "review") router.push({ pathname: "/lesson", params: { practice: "daily" } });
    else router.push({ pathname: "/episode", params: { id: x.pod!.id } });
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 44 }}>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.1} accessibilityRole="header" style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.muted }}>{t("today")}</Text>
      {todayPlan(s).map((x) => { const Ic = x.done ? Icon.check : IC[x.k]; return (
        <Pressable key={x.k} onPress={() => go(x)} hitSlop={{ top: 4, bottom: 4 }} accessibilityRole="button" accessibilityLabel={`${t("today")}: ${t(KEY[x.k])}`} accessibilityState={{ checked: x.done }}
          style={({ pressed }) => ({ flex: 1, height: 36, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 10, borderTopLeftRadius: 4, borderWidth: 1.5,
            borderColor: x.done ? th.kesk : th.line2, backgroundColor: th.surface, opacity: pressed ? 0.7 : 1 })}>
          <Ic size={15} color={x.done ? th.kesk : th.ink} />
          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ flexShrink: 1, fontFamily: F.bodyHeavy, fontSize: TS.xs, color: x.done ? th.muted : th.ink }}>{t(KEY[x.k])}</Text>
        </Pressable>); })}
    </View>
  );
}
