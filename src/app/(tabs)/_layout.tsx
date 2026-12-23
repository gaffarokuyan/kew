import { Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { sfx } from "@/lib/audio";
import { isForeign } from "@/lib/course";
import { episodesFor, loadPods, usePodsVersion } from "@/lib/podcast";
import { day, learned, useStore } from "@/lib/store";
import { t, useLang } from "@/lib/i18n";
import { Icon } from "@/ui/icons";
import { TopBar } from "@/ui/TopBar";
import { Comeback } from "@/ui/Comeback";
import { buzz } from "@/ui/haptics";
import { F, shade, useTheme } from "@/ui/theme";

const TABS = [
  { name: "index", label: "learn", icon: Icon.path },
  { name: "listen", label: "podTab", icon: Icon.pod },
  { name: "practice", label: "practice", icon: Icon.dumbbell },
  { name: "words", label: "words", icon: Icon.words },
  { name: "profile", label: "profile", icon: Icon.user },
] as const;

/** The gold lozenge behind the selected tab; it slides from tab to tab. */
function Marker({ i, n, w }: { i: number; n: number; w: number }) {
  const th = useTheme(); const cell = w / n; const x = useSharedValue(cell * i);
  useEffect(() => { x.value = withSpring(cell * i, { damping: 18, stiffness: 190, mass: 0.8 }); }, [x, cell, i]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const sq = { position: "absolute" as const, width: 36, height: 36, borderRadius: 10, transform: [{ rotate: "45deg" }] };
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 8, top: 0, width: cell, height: 46, alignItems: "center" }, st]}>
      <View style={[sq, { top: 6, backgroundColor: shade(th.zer, 0.72) }]} /><View style={[sq, { top: 3, backgroundColor: th.zer }]} />
    </Animated.View>
  );
}

export default function TabsLayout() {
  const th = useTheme(); const ins = useSafeAreaInsets(); useLang(); usePodsVersion();
  const course = useStore((s) => s.course); const heard = useStore((s) => s.pods);
  useEffect(() => { loadPods(); }, []);
  const review = useStore((s) => s.rev?.d !== day() && learned(s).length >= 4);
  const [barW, setBarW] = useState(0);
  const foreign = isForeign(course) && !episodesFor(course).length; // a foreign course shows Podcast once it has episodes
  const fresh = foreign ? 0 : episodesFor(course).filter((e) => e.audio && !heard[e.id]).length;
  return (
    <>
    <Tabs
      screenOptions={{ header: () => <TopBar />, sceneStyle: { backgroundColor: th.bg } }}
      tabBar={({ state, navigateToTab }) => (
        <View onLayout={(e) => setBarW(e.nativeEvent.layout.width - 16)} style={{ flexDirection: "row", paddingHorizontal: 8, paddingBottom: 7 + ins.bottom, backgroundColor: th.surface, borderTopWidth: 1.5, borderColor: th.line }}>
          {barW > 0 ? (() => { const vis = state.routes.filter((r) => r.name !== "listen" || !foreign); return <Marker w={barW} n={vis.length} i={Math.max(0, vis.findIndex((r) => r.key === state.routes[state.index].key))} />; })() : null}
          {state.routes.map((r, i) => {
            if (r.name === "listen" && foreign) return null;
            const on = state.index === i; const tab = TABS.find((x) => x.name === r.name)!; const Ic = tab.icon;
            return (
              <Pressable key={r.key} onPress={() => { sfx("tap"); if (!on) { buzz("select"); navigateToTab(r.key); } }} accessibilityRole="tab" accessibilityLabel={t(tab.label)} accessibilityState={{ selected: on }}
                style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", minHeight: 62, gap: 3, opacity: pressed ? 0.7 : 1 })}>
                <View style={{ height: 42, justifyContent: "center" }}>
                  <Ic size={26} color={on ? th.ctaInk : th.faint} bg={on ? th.zer : th.surface} />
                  {r.name === "listen" && fresh > 0 && !on ? <View accessibilityLabel={t("podNew", { n: fresh })} style={{ position: "absolute", top: 5, right: -5, minWidth: 13, height: 13, borderRadius: 7, backgroundColor: th.sor, borderWidth: 2, borderColor: th.surface }} /> : null}
                  {r.name === "practice" && review && !on ? <View accessibilityLabel={t("revTitle")} style={{ position: "absolute", top: 5, right: -5, width: 13, height: 13, borderRadius: 7, backgroundColor: th.sor, borderWidth: 2, borderColor: th.surface }} /> : null}
                </View>
                <Text style={{ fontFamily: on ? F.bodyHeavy : F.body, fontSize: 12, color: on ? th.ink : th.muted }}>{t(tab.label)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}>
      {TABS.map((x) => <Tabs.Screen key={x.name} name={x.name} />)}
    </Tabs>
    <Comeback />
    </>
  );
}
