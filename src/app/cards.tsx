import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn, interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { hasAudio, speak, sfx } from "@/lib/audio";
import { WORD } from "@/lib/course";
import { exampleFor } from "@/lib/example";
import { shuffle } from "@/lib/exercises";
import { M, t } from "@/lib/i18n";
import { latSub } from "@/lib/script";
import { addXP, getS, learned, markWord, need, update, wordStrength } from "@/lib/store";
import { Juji, KilimRule } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { Btn, confetti, Meter, Pic, Spk } from "@/ui/kit";
import { F, TS, useTheme } from "@/ui/theme";

const DECK = 12;

/** Pick the deck once: the words that most need review, then a shuffle so order is not predictable. */
function makeDeck(weak: boolean) {
  const s = getS();
  let ws = learned(s);
  if (weak) ws = ws.filter((k) => wordStrength(k, s) < 3);
  return shuffle(ws.sort((a, b) => need(b, s) - need(a, s)).slice(0, DECK));
}

/** «Kelime kartları»: flip a card, then say whether you knew it. Knowing strengthens the word, missing brings it back. */
export default function Cards() {
  const th = useTheme(); const p = useLocalSearchParams<{ weak?: string }>();
  const [deck, setDeck] = useState<string[]>(() => makeDeck(p.weak === "1"));
  const [i, setI] = useState(0); const [flip, setFlip] = useState(false);
  const [known, setKnown] = useState(0); const [again, setAgain] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const rot = useSharedValue(0);
  const ku = deck[i]; const w = ku ? WORD[ku] : undefined; const ex = useMemo(() => (ku ? exampleFor(ku) : null), [ku]);

  useEffect(() => { if (ku && hasAudio(ku)) { const tm = setTimeout(() => speak(ku), 250); return () => clearTimeout(tm); } }, [ku]);
  const turn = () => { if (flip) return; sfx("tap"); buzz("tap"); setFlip(true); rot.set(withTiming(180, { duration: 380 })); };
  const front = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: `${rot.value}deg` }], opacity: interpolate(rot.value, [0, 89, 90, 180], [1, 1, 0, 0]) }));
  const back = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: `${rot.value - 180}deg` }], opacity: interpolate(rot.value, [0, 89, 90, 180], [0, 0, 1, 1]) }));

  const next = (ok: boolean) => {
    update(() => { markWord(ku, ok); });
    buzz(ok ? "win" : "select");
    if (ok) setKnown((k) => k + 1); else setAgain((a) => [...a, ku]);
    // A missed word comes back once at the end of the deck.
    const d = !ok && !again.includes(ku) ? [...deck, ku] : deck;
    if (d !== deck) setDeck(d);
    rot.set(0); setFlip(false);
    if (i + 1 >= d.length) { addXP(Math.min(10, 2 + known + (ok ? 1 : 0))); sfx("win"); confetti(); setDone(true); }
    else setI(i + 1);
  };
  const restart = () => { setDeck(makeDeck(p.weak === "1")); setI(0); setKnown(0); setAgain([]); setDone(false); setFlip(false); rot.set(0); };

  const head = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 8, paddingRight: 18, height: 60, maxWidth: 576, width: "100%", alignSelf: "center" }}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t("close")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon.x size={24} color={th.muted} /></Pressable>
      <View style={{ flex: 1 }}><Meter pct={deck.length ? ((done ? deck.length : i) / deck.length) * 100 : 0} h={10} color={th.zer} /></View>
      <Text style={{ fontFamily: F.bodyHeavy, color: th.muted, fontVariant: ["tabular-nums"], minWidth: 48, textAlign: "right" }}>{t("cardsOf", { i: Math.min(i + 1, deck.length), n: deck.length })}</Text>
    </View>
  );

  if (!deck.length) { router.back(); return null; }
  if (done) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      {head}
      <Animated.View entering={FadeIn} style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 14 }}>
        <Juji size={140} mood="excited" />
        <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xxl, color: th.ink, textAlign: "center" }}>{t("cardsDone")}</Text>
        <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, lineHeight: 24, color: th.muted, textAlign: "center", maxWidth: 340 }}>{t("cardsDoneText", { k: known, a: again.length })}</Text>
      </Animated.View>
      <View style={{ padding: 16, gap: 10, maxWidth: 560, width: "100%", alignSelf: "center" }}>
        <Btn title={t("cardsMore")} onPress={restart} />
        <Btn title={t("cont")} kind="ghost" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );

  const face = { position: "absolute" as const, left: 0, right: 0, top: 0, bottom: 0, backfaceVisibility: "hidden" as const, borderRadius: 22, borderTopLeftRadius: 6, borderWidth: 2.5, borderBottomWidth: 7, padding: 22, alignItems: "center" as const, justifyContent: "center" as const, gap: 12 };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      {head}
      <View style={{ flex: 1, padding: 18, maxWidth: 520, width: "100%", alignSelf: "center" }}>
        <Pressable onPress={turn} accessibilityRole="button" accessibilityLabel={flip ? `${ku}: ${w ? M(w.m) : ""}` : `${ku}. ${t("cardsTap")}`} style={{ flex: 1, maxHeight: 600 }}>
          {/* Front: the Kurdish word on a navy-and-gold tile. */}
          <Animated.View style={[face, front, { backgroundColor: th.tile, borderColor: th.tileRim, borderBottomColor: th.tileEdge }]}>
            <KilimRule color={th.tileRim} accent={th.sor} h={10} seed={ku.length * 5} style={{ position: "absolute", top: 22, left: 22, right: 22, width: undefined }} />
            {w?.pic ? <Pic p={w.pic} size={72} /> : null}
            <Text style={{ fontFamily: F.display, fontSize: 48, lineHeight: 62, color: th.tileInk, textAlign: "center" }}>{ku}</Text>
            {latSub(ku) ? <Text style={{ fontFamily: F.italic, fontSize: 20, color: "#CFE8F7", textAlign: "center" }}>{latSub(ku)}</Text> : null}
            <Text style={{ position: "absolute", bottom: 22, fontFamily: F.bodySemi, fontSize: TS.sm, color: "rgba(255,255,255,0.7)" }}>{t("cardsTap")}</Text>
          </Animated.View>
          {/* Back: meaning and an example sentence. */}
          <Animated.View style={[face, back, { backgroundColor: th.surface, borderColor: th.line2 }]}>
            <Text style={{ fontFamily: F.display, fontSize: 34, lineHeight: 44, color: th.ink, textAlign: "center" }}>{ku}</Text>
            <Text style={{ fontFamily: F.bodyHeavy, fontSize: 24, lineHeight: 30, color: th.skyDeep, textAlign: "center" }}>{w ? M(w.m) : ""}</Text>
            {hasAudio(ku) ? <Spk text={ku} size={48} /> : null}
            {ex ? <View style={{ alignSelf: "stretch", marginTop: 8, padding: 14, gap: 2, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderStyle: "dashed", borderColor: th.line2 }}>
              <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, letterSpacing: 0.4, color: th.muted }}>{t("example")}</Text>
              <Text style={{ fontFamily: F.serif, fontSize: 18, lineHeight: 24, color: th.ink }}>{ex[0]}</Text>
              <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 20, color: th.muted }}>{M(ex[1])}</Text>
            </View> : null}
          </Animated.View>
        </Pressable>
      </View>
      <View style={{ padding: 16, paddingTop: 4, flexDirection: "row", gap: 12, maxWidth: 560, width: "100%", alignSelf: "center" }}>
        {flip ? <>
          <Btn title={t("cardsAgain")} kind="bad" style={{ flex: 1 }} icon={<Icon.redo size={18} color="#fff" />} onPress={() => next(false)} />
          <Btn title={t("cardsKnow")} color={th.kesk} style={{ flex: 1 }} icon={<Icon.check size={18} color="#fff" />} onPress={() => next(true)} />
        </> : <Btn title={t("cardsFlip")} style={{ flex: 1 }} onPress={turn} />}
      </View>
    </SafeAreaView>
  );
}
