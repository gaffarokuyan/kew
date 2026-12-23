import { Text, View } from "react-native";
import { hasAudio, sfx } from "@/lib/audio";
import { latSub } from "@/lib/script";
import { M, t } from "@/lib/i18n";
import { dropWord, inList, isMine, saveWord, type Known } from "@/lib/mywords";
import type { Episode } from "@/lib/podcast";
import { useS } from "@/lib/store";
import { KilimRule } from "./art";
import { buzz } from "./haptics";
import { Icon } from "./icons";
import { Btn, Sheet, Spk } from "./kit";
import { F, TS, useTheme } from "./theme";

/** A word tapped in the transcript: what it means and one button that puts it on the review list. */
export function WordSheet({ w, e, onClose }: { w: Known | null; e: Episode; onClose: () => void }) {
  const th = useTheme(); useS();
  if (!w) return null;
  const on = inList(w.ku), mine = isMine(w.ku), lat = latSub(w.ku) ?? null;
  return (
    <Sheet visible onClose={onClose}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 32, lineHeight: 40, color: th.ink }}>{w.ku}</Text>
          {lat ? <Text style={{ fontFamily: F.italic, fontSize: TS.md, color: th.muted }}>{lat}</Text> : null}
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.lg, lineHeight: 27, color: th.muted }}>{M(w.m)}</Text>
        </View>
        {hasAudio(w.ku) ? <Spk text={w.ku} size={54} /> : null}
      </View>
      <KilimRule color={th.zer} accent={th.sor} h={12} seed={w.ku.length * 5} />
      {on ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52 }}>
          <Icon.check size={20} color={th.keskDeep} /><Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: th.keskDeep }}>{t("wSaved")}</Text>
        </View>
      ) : <Btn title={t("wSave")} icon={<Text style={{ fontFamily: F.bodyHeavy, fontSize: 24, lineHeight: 26, color: th.ctaInk }}>+</Text>} onPress={() => { saveWord(w, e); sfx("ok"); buzz("ok"); }} />}
      {on && mine ? <Btn title={t("wDrop")} kind="ghost" onPress={() => { dropWord(w.ku); onClose(); }} /> : null}
    </Sheet>
  );
}
