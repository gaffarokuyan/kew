import { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "./theme";

const STARS = [[24, 150], [70, 240], [118, 118], [160, 300], [208, 176], [252, 90], [300, 260], [338, 150], [372, 330], [46, 380], [190, 420], [290, 400], [92, 470], [356, 470]];

/** One crane in flight: two wing poses cross-faded, which is all a far-away bird needs. */
function Crane({ size, delay, color }: { size: number; delay: number; color: string }) {
  const f = useSharedValue(0);
  useEffect(() => { f.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 520 }), withTiming(0, { duration: 520 })), -1)); }, [f, delay]);
  const up = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - f.value * 1.5 }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 40 40" style={{ position: "absolute" }}><Path d="M4 21.5 17 19q5-1.5 9 0l9-1.5-8 3.5q-5 2-10 1Z" fill={color} /><Circle cx={35} cy={17.5} r={1.3} fill="#E5484D" /></Svg>
      <Animated.View style={[{ position: "absolute" }, up]}><Svg width={size} height={size} viewBox="0 0 40 40"><Path d="M16 20.5Q12 10 5 6q10 1 18 14Z" fill={color} /></Svg></Animated.View>
    </View>
  );
}

/** The sky behind the path: sun by the time of day (moon and stars in dark mode), far mountains, and now and then cranes flying past. */
export function Sky() {
  const th = useTheme(); const { width } = useWindowDimensions(); const still = useReducedMotion();
  const [h] = useState(() => new Date().getHours() + new Date().getMinutes() / 60);
  const day = Math.max(0, Math.min(1, (h - 6) / 14)); // 06:00 → 20:00 across the sky
  const x = useSharedValue(-120);
  useEffect(() => {
    if (still) return;
    x.value = -120; x.value = withDelay(2500, withRepeat(withSequence(withTiming(width + 40, { duration: 16000, easing: Easing.linear }), withTiming(width + 41, { duration: 14000 }), withTiming(-120, { duration: 0 })), -1));
  }, [x, width, still]);
  const fly = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: -x.value * 0.12 }] }));
  const a = th.dark ? "#28356D" : "#BBDCF1", b = th.dark ? "#24306A" : "#C5E2F4", snow = th.dark ? "#3D4D8B" : "#EAF5FC";
  const bird = th.dark ? "#8C9BCB" : "#6F8FB5";
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, overflow: "hidden" }}>
      {th.dark ? <Svg width="100%" height="100%" viewBox="0 0 400 700" preserveAspectRatio="xMidYMin slice" style={{ position: "absolute" }}>
        {STARS.map(([sx, sy], i) => <Path key={i} d={`M${sx} ${sy - 3 - (i % 3)}l1 ${2 + (i % 3)} ${2 + (i % 3)} 1-${2 + (i % 3)} 1-1 ${2 + (i % 3)}-1-${2 + (i % 3)}-${2 + (i % 3)}-1 ${2 + (i % 3)}-1Z`} fill="#CFE8F7" opacity={0.3 + (i % 3) * 0.12} />)}
        <Path d="M340 210a24 24 0 1 0 20 38 20 20 0 0 1-20-38Z" fill="#CFE8F7" opacity={0.5} />
      </Svg>
        : <View style={{ position: "absolute", left: `${6 + day * 74}%`, bottom: 130 + Math.sin(day * Math.PI) * 210 }}>
          <Svg width={92} height={92} viewBox="0 0 92 92"><Circle cx={46} cy={46} r={44} fill="#fff" opacity={0.28} /><Circle cx={46} cy={46} r={32} fill="#fff" opacity={0.4} /><Circle cx={46} cy={46} r={21} fill="#FFE2A0" opacity={0.95} /></Svg>
        </View>}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 230 }}>
        <Svg width="100%" height="100%" viewBox="0 0 400 230" preserveAspectRatio="none">
          <Path d="M0 120 48 70 84 104 138 28 186 92 226 58 280 118 330 40 372 88 400 62V230H0Z" fill={b} />
          <Path d="M138 28 120 53l10 3 8 9 9-7 8 1ZM330 40 311 72l11 2 8 8 8-6 11-2Z" fill={snow} opacity={0.7} />
          <Path d="M0 176 60 128 104 160 168 104 232 168 286 126 340 172 400 122V230H0Z" fill={a} />
          <Path d="M168 104 150 120l10 2 8 8 9-7 8 3Z" fill={snow} />
        </Svg>
      </View>
      {still ? null : <Animated.View style={[{ position: "absolute", left: 0, bottom: 250, width: 110, height: 70 }, fly]}>
        <View style={{ position: "absolute", left: 62, top: 16 }}><Crane size={36} delay={0} color={bird} /></View>
        <View style={{ position: "absolute", left: 28, top: 2 }}><Crane size={29} delay={180} color={bird} /></View>
        <View style={{ position: "absolute", left: 20, top: 38 }}><Crane size={29} delay={320} color={bird} /></View>
      </Animated.View>}
    </View>
  );
}
