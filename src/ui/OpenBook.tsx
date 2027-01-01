import { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

/**
 * The unit guide's button: an open book whose page turns now and then, so the learner sees there is something to read.
 * Two leaves turn, then a pause. Stands still when the device asks for less motion.
 */
const PAGE = "M0 6C4 2.8 11 2.6 17 4.2V25.6C11 24 4 24.4 0 27.6Z", LINES = "M3.6 9.4C6.6 7.9 10.2 7.6 13.6 8.2M3.6 14C6.6 12.5 10.2 12.2 13.6 12.8M3.6 18.6C6 17.4 8 17.1 10.4 17.2";
function Leaf({ w, ink, back }: { w: number; ink: string; back?: boolean }) {
  return <Svg width={w} height={(w * 30) / 18} viewBox="0 0 18 30" style={back ? { transform: [{ scaleX: -1 }] } : undefined}><Path d={PAGE} fill="#fff" /><Path d={LINES} stroke={ink} strokeWidth={1.7} strokeLinecap="round" fill="none" /></Svg>;
}
export function OpenBook({ size = 42, ink }: { size?: number; ink: string }) {
  const w = size / 2, h = (w * 30) / 18, still = useReducedMotion(), a = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    const turn = (d: number) => [withDelay(d, withTiming(180, { duration: 780, easing: Easing.inOut(Easing.cubic) })), withTiming(0, { duration: 0 })];
    a.value = withRepeat(withSequence(...(turn(1400) as [number, number]), ...(turn(160) as [number, number]), withTiming(0, { duration: 2200 })), -1);
  }, [a, still]);
  const leaf = useAnimatedStyle(() => ({ opacity: interpolate(a.value, [0, 4, 176, 180], [0, 1, 1, 0]), transform: [{ perspective: 260 }, { rotateY: `${-a.value}deg` }] }));
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(a.value, [0, 90, 180], [0, 0.3, 0]) }));
  return (
    <View pointerEvents="none" style={{ width: size, height: h }}>
      <View style={{ position: "absolute", left: 0, opacity: 0.88 }}><Leaf w={w} ink={ink} back /></View>
      <View style={{ position: "absolute", left: w, opacity: 0.88 }}><Leaf w={w} ink={ink} /></View>
      <Animated.View style={[{ position: "absolute", left: w, width: w, height: h, transformOrigin: "left center" }, leaf]}>
        <Leaf w={w} ink={ink} />
        <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, shade]}><Svg width={w} height={h} viewBox="0 0 18 30"><Path d={PAGE} fill={ink} /></Svg></Animated.View>
      </Animated.View>
    </View>
  );
}
