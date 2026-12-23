import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { hasAudio, speak, sfx } from "@/lib/audio";
import { isForeign, WORD } from "@/lib/course";
import { shuffle } from "@/lib/exercises";
import { alphabet, funResult, gameWords } from "@/lib/fun";
import { M, t } from "@/lib/i18n";
import { addXP, markWord, update } from "@/lib/store";
import { Juji } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { Btn, confetti, Meter, Pic } from "@/ui/kit";
import { F, TS, useTheme } from "@/ui/theme";

const ROUND = 5, TRIES = 6, KEYS = 18;
const low = (s: string) => s.toLocaleLowerCase();

/** «Harf avı»: find a learned word letter by letter from its meaning. Six wrong letters and the word is shown. */
export default function Hang() {
  const th = useTheme();
  const words = useMemo(() => shuffle(gameWords()).slice(0, ROUND), []);
  const abc = useMemo(() => alphabet(), []);
  const [i, setI] = useState(0); const [got, setGot] = useState<string[]>([]); const [miss, setMiss] = useState<string[]>([]);
  const [found, setFound] = useState(0); const [state, setState] = useState<"play" | "won" | "lost" | "end">("play");
  const ku = words[i]; const w = ku ? WORD[ku] : null; const letters = ku ? [...low(ku)] : [];
  const keys = useMemo(() => {
    if (!ku) return [];
    const need = [...new Set(letters)];
    const extra = shuffle(abc.filter((c) => !need.includes(c))).slice(0, Math.max(0, KEYS - need.length));
    const order = (c: string) => { const k = abc.indexOf(c); return k < 0 ? 999 : k; };
    return [...need, ...extra].sort((a, b) => order(a) - order(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ku, abc]);

  const guess = (c: string) => {
    if (state !== "play" || got.includes(c) || miss.includes(c)) return;
    if (letters.includes(c)) {
      const g = [...got, c]; setGot(g); sfx("ok"); buzz("tap");
      if (letters.every((l) => g.includes(l))) {
        setState("won"); setFound((f) => f + 1); sfx("combo"); buzz("win"); update(() => { markWord(ku, true); });
        if (isForeign() || hasAudio(ku)) speak(ku);
      }
    } else {
      const m = [...miss, c]; setMiss(m); sfx("bad"); buzz("select");
      if (m.length >= TRIES) { setState("lost"); update(() => { markWord(ku, false); }); if (isForeign() || hasAudio(ku)) speak(ku); }
    }
  };
  const next = () => {
    if (i + 1 < words.length) { setI(i + 1); setGot([]); setMiss([]); setState("play"); return; }
    setState("end"); addXP(3 + found * 2); funResult("hang", found); sfx("win"); if (found >= 3) confetti();
  };

  const head = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 8, paddingRight: 18, height: 60, maxWidth: 576, width: "100%", alignSelf: "center" }}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t("close")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon.x size={24} color={th.muted} /></Pressable>
      <View style={{ flex: 1 }}><Meter pct={(Math.min(i + (state === "play" ? 0 : 1), words.length) / Math.max(1, words.length)) * 100} h={10} color={th.zer} /></View>
    </View>
  );
  if (words.length < 3) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>{head}
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}><Juji size={120} mood="sad" /><Text style={{ fontFamily: F.bodySemi, color: th.muted, textAlign: "center" }}>{t("pNeedN", { n: 6 })}</Text></View>
    </SafeAreaView>);

  if (state === "end") return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>{head}
      <Animated.View entering={FadeIn} style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
        <Juji size={130} mood={found >= 3 ? "excited" : "happy"} />
        <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xxl, color: th.ink }}>{t("hangDone")}</Text>
        <Animated.Text entering={ZoomIn.springify()} style={{ fontFamily: F.display, fontSize: 52, color: th.zerDeep }}>{found}/{words.length}</Animated.Text>
        <Text style={{ fontFamily: F.bodySemi, color: th.muted }}>+{3 + found * 2} XP</Text>
        <View style={{ alignSelf: "stretch", gap: 10 }}><Btn title={t("finish")} onPress={() => router.back()} /></View>
      </Animated.View>
    </SafeAreaView>);

  const left = TRIES - miss.length;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      {head}
      <View style={{ flex: 1, padding: 18, gap: 18, maxWidth: 560, width: "100%", alignSelf: "center" }}>
        <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.muted, textAlign: "center" }}>{t("hangWord", { i: i + 1, n: words.length })}</Text>
        <View style={{ alignItems: "center", gap: 8 }}>
          <Pic p={w?.pic} size={56} />
          <Text style={{ fontFamily: F.display, fontSize: TS.xl, color: th.ink, textAlign: "center" }}>{M(w?.m)}</Text>
        </View>
        {/* the word: one tile per letter */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }} accessibilityLabel={letters.map((l) => (got.includes(l) || state !== "play" ? l : "_")).join(" ")}>
          {letters.map((l, k) => { const show = got.includes(l) || state !== "play";
            return (
              <View key={k} style={{ width: 38, height: 48, borderRadius: 10, borderTopLeftRadius: 3, alignItems: "center", justifyContent: "center",
                backgroundColor: show ? (state === "lost" && !got.includes(l) ? th.sorSoft : th.tile) : th.surface2, borderWidth: 2, borderColor: show ? th.tileRim : th.line2, borderBottomWidth: 4 }}>
                {show ? <Animated.Text entering={ZoomIn.duration(200)} style={{ fontFamily: F.display, fontSize: 24, color: state === "lost" && !got.includes(l) ? th.sorDeep : th.tileInk }}>{l}</Animated.Text> : null}
              </View>); })}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 5 }} accessibilityLabel={t("livesLeft", { n: left })}>
          {Array.from({ length: TRIES }, (_, k) => <Icon.heart key={k} size={20} color={k < left ? th.sor : th.line2} />)}
        </View>
        {state === "play" ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
            {keys.map((c) => { const ok = got.includes(c), bad = miss.includes(c);
              return (
                <Pressable key={c} disabled={ok || bad} onPress={() => guess(c)} accessibilityRole="button" accessibilityLabel={c} accessibilityState={{ disabled: ok || bad }}
                  style={({ pressed }) => ({ width: 48, height: 52, borderRadius: 12, borderTopLeftRadius: 4, alignItems: "center", justifyContent: "center", borderWidth: 2, borderBottomWidth: pressed ? 2 : 4, marginTop: pressed ? 2 : 0,
                    borderColor: ok ? th.kesk : bad ? th.line : th.line2, backgroundColor: ok ? th.keskSoft : bad ? th.surface2 : th.surface, opacity: bad ? 0.45 : 1 })}>
                  <Text style={{ fontFamily: F.bodyHeavy, fontSize: 22, color: th.ink }}>{c}</Text>
                </Pressable>); })}
          </View>
        ) : (
          <Animated.View entering={FadeIn} style={{ gap: 12, alignItems: "center" }}>
            <Text style={{ fontFamily: F.display, fontSize: TS.xl, color: state === "won" ? th.keskDeep : th.sorDeep }}>{state === "won" ? t("hangWon") : t("hangWas", { w: ku })}</Text>
            <Btn title={t("cont")} onPress={next} style={{ alignSelf: "stretch" }} />
          </Animated.View>
        )}
      </View>
    </SafeAreaView>
  );
}
