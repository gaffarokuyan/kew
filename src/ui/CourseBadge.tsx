import { Pressable, Text, View } from "react-native";
import type { CourseId } from "@/lib/course";
import { t } from "@/lib/i18n";
import { Icon } from "@/ui/icons";
import { CourseFlag } from "@/ui/Flags";
import { F, useTheme } from "@/ui/theme";

export function CourseBadge({ id, size = 30 }: { id: CourseId; size?: number }) { return <CourseFlag id={id} w={size * 1.25} />; }

/** A course as a tappable row: badge, name, subtitle, beta tag and a check when selected. */
export function CourseRow({ id, name, sub, beta, on, onPress }: { id: CourseId; name: string; sub: string; beta?: string; on: boolean; onPress: () => void }) {
  const th = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${name}, ${sub}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 16, minHeight: 64, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: on ? 2 : 1.5, borderBottomWidth: pressed ? 1.5 : 4, marginTop: pressed ? 2.5 : 0, borderColor: on ? th.sky : th.line2, backgroundColor: on ? th.skySoft : th.surface })}>
      <CourseFlag id={id} w={48} tag />
      <View style={{ flex: 1, gap: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Text style={{ fontFamily: F.display, fontSize: 19, color: th.ink }}>{name}</Text>
          {beta ? <Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, color: th.zerDeep, borderWidth: 1, borderColor: th.zer, borderRadius: 6, paddingHorizontal: 5 }}>{beta}</Text> : null}
        </View>
        <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: 13, color: th.muted }}>{sub}</Text>
      </View>
      {on ? <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Icon.check size={17} color={th.skyDeep} /><Text style={{ fontFamily: F.bodyHeavy, fontSize: 13, color: th.skyDeep }}>{t("now")}</Text></View> : null}
    </Pressable>);
}
