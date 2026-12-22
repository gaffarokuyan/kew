import { Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect } from "react";
import { sfx } from "@/lib/audio";
import { isForeign } from "@/lib/course";
import { episodesFor, loadPods, usePodsVersion } from "@/lib/podcast";
import { useStore } from "@/lib/store";
import { t, useLang } from "@/lib/i18n";
import { Icon } from "@/ui/icons";
import { TopBar } from "@/ui/TopBar";
import { Comeback } from "@/ui/Comeback";
import { Diamond } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { F, useTheme } from "@/ui/theme";

const TABS = [
  { name: "index", label: "learn", icon: Icon.path },
  { name: "listen", label: "podTab", icon: Icon.pod },
  { name: "practice", label: "practice", icon: Icon.dumbbell },
  { name: "words", label: "words", icon: Icon.words },
  { name: "profile", label: "profile", icon: Icon.user },
] as const;

export default function TabsLayout() {
  const th = useTheme(); const ins = useSafeAreaInsets(); useLang(); usePodsVersion();
  const course = useStore((s) => s.course); const heard = useStore((s) => s.pods);
  useEffect(() => { loadPods(); }, []);
  const foreign = isForeign(course) && !episodesFor(course).length; // a foreign course shows Podcast once it has episodes
  const fresh = foreign ? 0 : episodesFor(course).filter((e) => e.audio && !heard[e.id]).length;
  return (
    <>
    <Tabs
      screenOptions={{ header: () => <TopBar />, sceneStyle: { backgroundColor: th.bg } }}
      tabBar={({ state, navigateToTab }) => (
        <View style={{ flexDirection: "row", paddingHorizontal: 8, paddingTop: 4, paddingBottom: 6 + ins.bottom, backgroundColor: th.bg, borderTopWidth: 1, borderColor: th.line }}>
          {state.routes.map((r, i) => {
            if (r.name === "listen" && foreign) return null;
            const on = state.index === i; const tab = TABS.find((x) => x.name === r.name)!; const Ic = tab.icon;
            return (
              <Pressable key={r.key} onPress={() => { sfx("tap"); if (!on) { buzz("select"); navigateToTab(r.key); } }} accessibilityRole="tab" accessibilityLabel={t(tab.label)} accessibilityState={{ selected: on }}
                style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", minHeight: 56, gap: 2, opacity: pressed ? 0.7 : 1 })}>
                <View style={{ height: 8, justifyContent: "center" }}>{on ? <Diamond size={8} color={th.zer} /> : null}</View>
                <View>
                  <Ic size={26} color={on ? th.ink : th.faint} bg={th.bg} />
                  {r.name === "listen" && fresh > 0 && !on ? <View accessibilityLabel={t("podNew", { n: fresh })} style={{ position: "absolute", top: -3, right: -6, minWidth: 12, height: 12, borderRadius: 6, backgroundColor: th.sor, borderWidth: 2, borderColor: th.bg }} /> : null}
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
