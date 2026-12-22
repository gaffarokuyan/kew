import { useState } from "react";
import { Text, View } from "react-native";
import { sfx } from "@/lib/audio";
import { BACK_GEMS, comebackDays, takeComeback } from "@/lib/fun";
import { t } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { Juji, KilimRule } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Btn, confetti, Sheet } from "@/ui/kit";
import { F, TS, useTheme } from "@/ui/theme";

/** Shown once when the learner comes back after two or more days away: a small gift instead of a lost streak. */
export function Comeback() {
  const th = useTheme(); const onboard = useStore((s) => s.onboard);
  const [days, setDays] = useState(() => (onboard ? comebackDays() : 0));
  const take = () => { takeComeback(); sfx("chest"); buzz("win"); confetti(); setDays(0); };
  return (
    <Sheet visible={days > 0} onClose={take} center>
      <View style={{ alignItems: "center", gap: 12 }}>
        <Juji size={120} mood="excited" />
        <KilimRule color={th.zer} accent={th.sor} h={10} seed={days} />
        <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xxl, color: th.ink, textAlign: "center" }}>{t("backTitle")}</Text>
        <Text style={{ fontFamily: F.body, fontSize: TS.md, lineHeight: 23, color: th.muted, textAlign: "center" }}>{t("backText", { n: BACK_GEMS, d: days })}</Text>
      </View>
      <Btn title={t("backTake")} kind="gold" icon={<Text style={{ fontSize: 18 }}>🎁</Text>} onPress={take} />
    </Sheet>
  );
}
