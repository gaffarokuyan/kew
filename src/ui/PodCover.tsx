import { useState } from "react";
import { Image, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { Episode } from "@/lib/podcast";
import { Medallion } from "@/ui/art";
import { Icon } from "@/ui/icons";
import { levelCol, shade, useTheme } from "@/ui/theme";

/**
 * Episode artwork. Uses the episode's `cover` image when the manifest has one (falls back if it fails to load),
 * otherwise draws a level-coloured gradient with a kilim medallion and a headphone mark.
 */
/** `photo={false}` keeps the level-coloured art even when the episode has a cover photo (list thumbnails stay told apart by level). */
export function PodCover({ e, w, h, r = 16, icon = true, photo = true, style }: { e: Episode; w: number | "100%"; h: number; r?: number; icon?: boolean; photo?: boolean; style?: StyleProp<ViewStyle> }) {
  const th = useTheme();
  const [bad, setBad] = useState(false);
  const c = levelCol(e.lvl, th);
  const id = `pc${e.id}`;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[{ width: w, height: h, borderRadius: r, overflow: "hidden", backgroundColor: shade(c, 0.6) }, style]}>
      {photo && e.cover && !bad ? (
        <Image source={{ uri: e.cover }} onError={() => setBad(true)} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: "100%", height: "100%" }} />
      ) : (
        <>
          <Svg width="100%" height="100%" style={{ position: "absolute" }}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={c} />
                <Stop offset="1" stopColor={shade(c, 0.5)} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
          <View style={{ position: "absolute", right: -h * 0.22, bottom: -h * 0.22, opacity: 0.35 }}>
            <Medallion size={h * 1.05} color="#fff" accent={th.zer} seed={e.n * 5 + e.lvl.charCodeAt(0)} />
          </View>
          {icon ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Icon.pod size={Math.max(22, h * 0.36)} /></View> : null}
        </>
      )}
    </View>
  );
}
