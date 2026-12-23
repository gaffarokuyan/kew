import type { AudioPlayer } from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { t } from "@/lib/i18n";
import type { Episode } from "@/lib/podcast";
import { Icon } from "./icons";
import { F, TS, useTheme } from "./theme";

export type LineMode = "off" | "loop" | "say";
/** Where line `i` ends: where the next one starts, or the end of the recording. */
export const lineEnd = (e: Episode, i: number, dur: number) => { for (let k = i + 1; k < e.lines.length; k++) if (e.lines[k].at != null) return e.lines[k].at!; return Math.max(0, dur - 0.2); };

/**
 * Line-by-line listening. "loop" plays the current line again and again; "say" stops after every line for about as
 * long as the line took, so the learner can say it, then goes on by itself.
 */
export function useLines(e: Episode | undefined, player: AudioPlayer, playing: boolean, dur: number, speed: number) {
  const [mode, setMode] = useState<LineMode>("off");
  /** Pause between lines: how long, and whose turn it is. */
  const [gap, setGap] = useState<{ ms: number; say: boolean; k: number } | null>(null);
  const li = useRef(0), armed = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | null>(null), n = useRef(0);
  const stop = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = null; setGap(null); }, []);
  const play = useCallback((i: number) => {
    const l = e?.lines[i]; if (!l || l.at == null) return;
    stop(); li.current = i; armed.current = false; player.seekTo(l.at); player.play();
  }, [e, player, stop]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (mode === "off" || !playing || !e) return;
    const iv = setInterval(() => {
      const i = li.current, a = e.lines[i].at ?? 0, b = lineEnd(e, i, dur), now = player.currentTime;
      if (!armed.current) { if (now >= a - 0.4 && now < b - 0.15) armed.current = true; return; } // the seek has landed
      if (now < b - 0.09) return;
      armed.current = false; player.pause();
      const say = mode === "say", ms = say ? Math.round(((b - a) / speed) * 1250) + 700 : 600, last = i + 1 >= e.lines.length;
      n.current++; setGap({ ms, say, k: n.current });
      timer.current = setTimeout(() => { if (!say) play(i); else if (last) stop(); else play(i + 1); }, ms);
    }, 50);
    return () => clearInterval(iv);
  }, [mode, playing, e, dur, speed, player, play, stop]);
  /** The line the mode works on; moveTo changes it without playing. */
  const at = useCallback(() => li.current, []), moveTo = useCallback((i: number) => { li.current = i; }, []);
  return { mode, setMode, gap, stop, play, at, moveTo };
}

/** «Now you say it» with a bar that runs down while the learner speaks. */
export function TurnBar({ ms }: { ms: number }) {
  const th = useTheme(); const w = useSharedValue(100);
  useEffect(() => { w.value = withTiming(0, { duration: ms, easing: Easing.linear }); }, [ms, w]);
  const st = useAnimatedStyle(() => ({ width: `${w.value}%` }));
  return (
    <View accessibilityLiveRegion="polite" style={{ flex: 1, gap: 5, justifyContent: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}><Icon.mic size={18} color={th.ink} /><Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, color: th.ink }}>{t("podSayNow")}</Text></View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: th.line, overflow: "hidden" }}><Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: th.zer }, st]} /></View>
    </View>
  );
}
