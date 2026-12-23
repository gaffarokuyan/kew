import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { hasAudio, speak, sfx } from "@/lib/audio";
import { isForeign, WORD } from "@/lib/course";
import { shuffle } from "@/lib/exercises";
import { funResult, gameWords, todayChal } from "@/lib/fun";
import { M, t } from "@/lib/i18n";
import { addXP, getS, markWord, update } from "@/lib/store";
import { Juji } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { Btn, confetti, Pic } from "@/ui/kit";
import { F, TS, useTheme } from "@/ui/theme";

const LIVES = 3;
type Round = { target: string; items: { w: string; lane: number }[]; bad: string[] };
function makeRound(pool: string[]): Round {
  const target = pool[Math.floor(Math.random() * pool.length)];
  const others = shuffle(pool.filter((k) => k !== target && WORD[k].m !== WORD[target].m)).slice(0, 2);
  const lanes = shuffle([0, 1, 2]);
  return { target, items: [target, ...others].map((w, i) => ({ w, lane: lanes[i] })), bad: [] };
}

/** «Kelime yağmuru»: three words fall; tap the one that matches the meaning before it lands. Three misses and the rain stops. */
export default function Rain() {
  const th = useTheme();
  const pool = useMemo(() => gameWords(), []);
  const [area, setArea] = useState({ w: 360, h: 520 });
  const [round, setRound] = useState<Round | null>(() => (pool.length >= 6 ? makeRound(pool) : null));
  const [y, setY] = useState(-60); const yr = useRef(-60);
  const [score, setScore] = useState(0); const [lives, setLives] = useState(LIVES); const [over, setOver] = useState(false);
  const [hit, setHit] = useState<string | null>(null);
  const scoreR = useRef(0); const livesR = useRef(LIVES);

  const newRound = useCallback(() => { setRound(makeRound(pool)); yr.current = -60; setY(-60); }, [pool]);

  const lose = useCallback(() => {
    livesR.current -= 1; setLives(livesR.current); sfx("bad"); buzz("select");
    if (livesR.current <= 0) {
      setOver(true); const s = scoreR.current;
      addXP(Math.min(15, 3 + s)); const won = funResult("rain", s); if (won || s >= 10) confetti(); sfx("win");
      return true;
    }
    return false;
  }, []);

  // falling loop
  useEffect(() => {
    if (!round || over) return;
    let raf = 0; let last = Date.now();
    const step = () => {
      const now = Date.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const speed = Math.min(240, 70 + scoreR.current * 9);
      yr.current += speed * dt; setY(yr.current);
      if (yr.current > area.h - 56) {
        // the right word landed: the learner missed it
        update(() => { markWord(round.target, false); });
        if (!lose()) newRound();
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [round, over, area.h, lose, newRound]);

  const tap = (w: string) => {
    if (!round || over || round.bad.includes(w)) return;
    if (w === round.target) {
      scoreR.current += 1; setScore(scoreR.current); setHit(w); sfx(scoreR.current % 5 ? "ok" : "combo"); buzz("win");
      update(() => { markWord(w, true); });
      if (isForeign() || hasAudio(w)) speak(w);
      setTimeout(() => { setHit(null); newRound(); }, 260);
    } else {
      setRound({ ...round, bad: [...round.bad, w] });
      lose();
    }
  };
  const restart = () => { scoreR.current = 0; livesR.current = LIVES; setScore(0); setLives(LIVES); setOver(false); newRound(); };

  const best = Math.max(getS().fun?.best?.rain ?? 0, score); const chal = todayChal();
  const head = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 8, paddingRight: 18, height: 60, maxWidth: 576, width: "100%", alignSelf: "center" }}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t("close")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon.x size={24} color={th.muted} /></Pressable>
      <Text style={{ flex: 1, fontFamily: F.display, fontSize: TS.xl, color: th.ink }}>{t("rain")}</Text>
      <View style={{ flexDirection: "row", gap: 3 }} accessibilityLabel={t("heartsAria", { n: lives })}>{Array.from({ length: LIVES }, (_, i) => <Icon.heart key={i} size={22} color={i < lives ? th.sor : th.line2} />)}</View>
      <Text style={{ fontFamily: F.display, fontSize: TS.xl, color: th.zerDeep, minWidth: 34, textAlign: "right", fontVariant: ["tabular-nums"] }}>{score}</Text>
    </View>
  );

  if (pool.length < 6) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>{head}
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}><Juji size={120} mood="sad" /><Text style={{ fontFamily: F.bodySemi, color: th.muted, textAlign: "center" }}>{t("pNeedN", { n: 6 })}</Text></View>
    </SafeAreaView>);

  const w = round ? WORD[round.target] : null; const laneW = area.w / 3;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      {head}
      {w ? <View style={{ marginHorizontal: 18, padding: 14, borderRadius: 16, borderTopLeftRadius: 4, backgroundColor: th.panel, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pic p={w.pic} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.body, fontSize: TS.xs, color: "rgba(255,255,255,0.75)" }}>{t("rainCatch")}</Text>
          <Text style={{ fontFamily: F.display, fontSize: TS.xl, color: th.panelInk }}>{M(w.m)}</Text>
        </View>
      </View> : null}
      <View onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, margin: 18, marginTop: 12, borderRadius: 18, backgroundColor: th.surface, borderWidth: 1.5, borderColor: th.line2, overflow: "hidden" }}>
        {/* ground line */}
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 44, backgroundColor: th.sorSoft, borderTopWidth: 2, borderColor: th.sor, opacity: 0.6 }} />
        {round && !over ? round.items.map((it) => {
          const bad = round.bad.includes(it.w); const ok = hit === it.w;
          return (
            <Pressable key={it.w + round.target} onPress={() => tap(it.w)} accessibilityRole="button" accessibilityLabel={it.w}
              style={{ position: "absolute", left: it.lane * laneW + 6, width: laneW - 12, top: y, minHeight: 48, paddingHorizontal: 6, borderRadius: 14, borderTopLeftRadius: 4, alignItems: "center", justifyContent: "center",
                backgroundColor: ok ? th.kesk : bad ? th.sor : th.tile, borderWidth: 2, borderColor: ok ? th.keskDeep : bad ? th.sorDeep : th.tileRim, borderBottomWidth: 5, opacity: bad ? 0.55 : 1 }}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: ok || bad ? "#fff" : th.tileInk }}>{it.w}</Text>
            </Pressable>);
        }) : null}
        {over ? (
          <Animated.View entering={FadeIn} style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20, gap: 12 }}>
            <Juji size={110} mood={score >= chal.goal ? "excited" : "happy"} />
            <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xxl, color: th.ink }}>{t("gameOver")}</Text>
            <Animated.Text entering={ZoomIn.springify()} style={{ fontFamily: F.display, fontSize: 56, color: th.zerDeep }}>{score}</Animated.Text>
            <Text style={{ fontFamily: F.bodySemi, color: th.muted }}>{t("best", { n: best })} · +{Math.min(15, 3 + score)} XP</Text>
            <View style={{ alignSelf: "stretch", gap: 10, marginTop: 6 }}>
              <Btn title={t("playAgain")} kind="gold" onPress={restart} />
              <Btn title={t("finish")} kind="ghost" onPress={() => router.back()} />
            </View>
          </Animated.View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
