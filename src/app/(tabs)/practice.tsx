import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Text as SvgText } from "react-native-svg";
import { speak, sfx } from "@/lib/audio";
import { SAYINGS, isForeign } from "@/lib/course";
import { M, t } from "@/lib/i18n";
import { episodesFor, loadPods, usePodsVersion } from "@/lib/podcast";
import { day, dayAdd, dueScore, learned, update, useS, wordStrength } from "@/lib/store";
import { courseId, UNITS } from "@/lib/course";
import { weekCard } from "@/lib/culture";
import { myRank, TIERS } from "@/lib/league";
import { gameWords, openChest, roles, todayChal } from "@/lib/fun";
import { Juji } from "@/ui/art";
import { Icon } from "@/ui/icons";
import { KilimRule } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Btn, confetti, H2, Meter, PageHead, toast } from "@/ui/kit";
import { F, TS, useTheme } from "@/ui/theme";

function Ring({ p }: { p: number }) {
  const th = useTheme(); const r = 36, c = 2 * Math.PI * r; const v = Math.min(1, p);
  return (
    <Svg width={88} height={88} viewBox="0 0 88 88">
      <Circle cx={44} cy={44} r={r} fill="none" stroke={th.surface2} strokeWidth={8} />
      <Circle cx={44} cy={44} r={r} fill="none" stroke={th.zer} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${c * v} ${c}`} transform="rotate(-90 44 44)" />
      <SvgText x={44} y={50} textAnchor="middle" fontSize={18} fontFamily="Nunito_800ExtraBold" fill={th.ink}>{`${Math.round(v * 100)}%`}</SvgText>
    </Svg>
  );
}

export default function Practice() {
  const th = useTheme(); const s = useS(); const lw = learned(s); const weak = lw.filter((k) => wordStrength(k, s) < 3); const due = lw.filter((k) => dueScore(k, s) >= 1).length;
  const readable = UNITS.filter((u) => u.words.some((w) => s.words[w[0]])).length; const soundsOk = s.set.voice && lw.length >= 4 && courseId() === "kmr";
  usePodsVersion(); useEffect(() => { loadPods(); }, []); const pods = episodesFor(s.course).length;
  const d = s.daily; const say = SAYINGS.length ? SAYINGS[Math.floor(new Date(day() + "T12:00").getTime() / 864e5) % SAYINGS.length] : null;
  const quests = [
    { id: "xp", tx: t("qXp", { n: s.goal }), v: d.xp, max: s.goal, g: 10, ic: <Icon.bolt size={26} color={th.zer} /> },
    { id: "les", tx: t("qLessons"), v: d.lessons, max: 2, g: 15, ic: <Icon.target size={26} color={th.sor} /> },
    { id: "combo", tx: t("qCombo"), v: d.bestCombo, max: 5, g: 20, ic: <Icon.fire size={26} color={th.fire} /> },
  ];
  const lgRank = s.lgCache ? myRank(s.lgCache) : 0;
  const gw = gameWords(s).length; const chal = todayChal(); const td = day();
  const chalDone = s.fun?.chal === td, chalClaimed = s.fun?.claimed === td;
  const chalTx = t(chal.k === "rain" ? "chalRain" : chal.k === "hang" ? "chalHang" : "chalRole", { n: chal.goal });
  const goChal = () => { sfx("tap"); buzz("tap"); if (chal.k === "role") router.push("/scene"); else router.push(chal.k === "rain" ? "/rain" : "/hang"); };
  const claimChest = () => { const r = openChest(); sfx("chest"); buzz("win"); confetti(); toast(t("gemsWon", { n: r.gems }) + (r.freeze ? " " + t("chestFreeze") : "")); };
  const modes: { k: string; c: string; ic: React.ReactNode; ti: string; su: string; dis: boolean; need?: number[] }[] = [
    { k: "league", c: th.zer, ic: <Icon.trophy size={26} color="#2E1F00" />, ti: t("lgTitle"), su: s.lg && s.lgCache && lgRank ? t("lgCardRank", { t: TIERS[s.lgCache.tier].ku, n: lgRank }) : t("lgCardSub"), dis: false },
    ...(roles().length ? [{ k: "scene", c: th.sor, ic: <Text style={{ fontSize: 22 }}>🎭</Text>, ti: t("funTitle"), su: t("funSub"), dis: false }] : []),
    { k: "rain", c: th.sky, ic: <Text style={{ fontSize: 22 }}>🌧️</Text>, ti: t("rain"), su: gw < 6 ? t("pNeedN", { n: 6 }) : t("rainSub"), dis: gw < 6, need: [gw, 6] },
    { k: "hang", c: th.zer, ic: <Text style={{ fontSize: 22 }}>🔤</Text>, ti: t("hang"), su: gw < 6 ? t("pNeedN", { n: 6 }) : t("hangSub"), dis: gw < 6, need: [gw, 6] },
    { k: "weak", c: th.kesk, ic: <Icon.redo size={26} />, ti: t("pWords"), su: lw.length < 4 ? t("pNeed4") : due ? t("pWordsDue", { n: due }) : t("pWordsSub", { n: weak.length }), dis: lw.length < 4, need: [lw.length, 4] },
    { k: "cards", c: th.panel, ic: <Icon.cards size={26} color={th.tileInk} />, ti: t("cards"), su: lw.length < 4 ? t("pNeed4") : t("cardsSub"), dis: lw.length < 4, need: [lw.length, 4] },
    { k: "mistakes", c: th.sor, ic: <Icon.target size={26} color="#fff" />, ti: t("pMist"), su: t("pMistSub", { n: s.mistakes.length, m: s.msents.length }), dis: s.mistakes.length + s.msents.length < 2, need: [s.mistakes.length + s.msents.length, 2] },
    { k: "listen", c: th.sky, ic: <Icon.ear size={26} color="#fff" />, ti: t("pListen"), su: s.set.voice ? (lw.length < 4 ? t("pNeed4") : t("pListenSub")) : t("voiceOff"), dis: lw.length < 4 || !s.set.voice, need: s.set.voice ? [lw.length, 4] : undefined },
    { k: "sprint", c: th.plum, ic: <Icon.bolt size={26} color="#fff" />, ti: t("pSprint"), su: lw.length < 6 ? t("pNeedN", { n: 6 }) : t("pSprintSub"), dis: lw.length < 6, need: [lw.length, 6] },
    { k: "sounds", c: th.zer, ic: <Icon.ear size={26} color="#2E1F00" />, ti: t("pSounds"), su: s.set.voice ? (lw.length < 4 ? t("pNeed4") : t("pSoundsSub")) : t("voiceOff"), dis: !soundsOk, need: s.set.voice && courseId() === "kmr" ? [lw.length, 4] : undefined },
    { k: "read", c: th.kesk, ic: <Icon.book size={26} />, ti: t("pRead"), su: t("pReadSub"), dis: readable < 1 },
    ...(isForeign() && !pods ? [] : [{ k: "pod", c: th.plum, ic: <Icon.pod size={26} />, ti: t("pPod"), su: pods ? t(isForeign() ? "pPodSubEng" : "pPodSub") + ` · ${pods}` : t("podSoon"), dis: false }]),
    ...(isForeign() ? [] : [{ k: "culture", c: th.zer, ic: <Icon.book size={26} color="#2E1F00" />, ti: t("cultTitle"), su: weekCard().title + (s.culture?.[weekCard().id] ? " ✓" : ` · ${t("cultNew")}`), dis: false },
      { k: "bridge", c: th.sky, ic: <Icon.bridge size={26} />, ti: t("bridgeTitle"), su: t("bridgeSub"), dis: false }]),
    ...(courseId() === "ckb" ? [{ k: "alpha", c: th.sor, ic: <Icon.abc size={26} />, ti: t("alphaTitle"), su: t("alphaSub"), dis: false }] : []),
  ];
  return (
    <ScrollView style={{ backgroundColor: th.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 32, gap: 22, maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <PageHead title={t("practice")} lead={t("practiceLead")} />

      {/* Saying of the day: the one dark, woven panel on this screen. */}
      {say ? <Pressable onPress={() => speak(say[0])} accessibilityRole="button" accessibilityLabel={`${t("saying")}: ${say[0]}`}
        style={({ pressed }) => ({ borderRadius: 16, borderTopLeftRadius: 4, backgroundColor: th.panel, overflow: "hidden", opacity: pressed ? 0.92 : 1 })}>
        <KilimRule color={th.zer} accent={th.sor} h={12} seed={say[0].length} style={{ marginTop: 12, marginHorizontal: 12, width: undefined }} />
        <View style={{ padding: 18, paddingTop: 14, gap: 6 }}>
          <Text style={{ fontFamily: F.body, fontSize: TS.xs, color: "rgba(255,255,255,0.75)" }}>{t("saying")}</Text>
          <Text style={{ fontFamily: F.italicBold, fontSize: 25, lineHeight: 31, color: th.panelInk }}>{say[0]}</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 21, color: "rgba(255,255,255,0.82)" }}>{M(say[1])}</Text>
        </View>
      </Pressable> : null}

      {/* Today's challenge: one game a day, a chest when it is done. */}
      <View style={{ borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 2, borderColor: chalDone ? th.zer : th.line2, backgroundColor: chalDone ? th.zerSoft : th.surface, padding: 16, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Juji size={64} mood={chalDone ? "excited" : "happy"} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.muted, letterSpacing: 0.4 }}>{t("chalTitle")}</Text>
            <Text style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 24, color: th.ink }}>{chalTx}</Text>
            {(s.fun?.cs ?? 0) > 1 && s.fun?.chalLast && s.fun.chalLast >= dayAdd(td, -1) ? <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, color: th.fire }}>🔥 {t("chalStreak", { n: s.fun.cs ?? 0 })}</Text> : null}
          </View>
        </View>
        {chalClaimed ? <Text style={{ fontFamily: F.bodySemi, color: th.muted, textAlign: "center" }}>{t("chalDone")}</Text>
          : chalDone ? <Btn title={t("chalOpen")} kind="gold" icon={<Text style={{ fontSize: 18 }}>🎁</Text>} onPress={claimChest} />
          : <Btn title={t("chalPlay")} onPress={goChal} disabled={chal.k !== "role" && gw < 6} />}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <Ring p={d.xp / s.goal} />
        <View style={{ flex: 1 }}><H2>{t("dailyGoal")}</H2><Text style={{ fontFamily: F.bodySemi, color: th.muted }}>{d.xp} / {s.goal} XP, {t("lessonsN", { n: d.lessons })}</Text></View>
      </View>

      <View style={{ gap: 4 }}>
        <H2>{t("quests")}</H2>
        {quests.map((q, i) => { const dn = q.v >= q.max, cl = d.claimed.includes(q.id); return (
          <View key={q.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: th.line }}>
            {q.ic}
            <View style={{ flex: 1, gap: 7 }}><Text style={{ fontFamily: F.bodyHeavy, color: th.ink }}>{q.tx}</Text><Meter pct={(q.v / q.max) * 100} h={8} /></View>
            {cl ? <Text style={{ fontFamily: F.bodyHeavy, color: th.keskDeep }}>{t("claimed")}</Text>
              : dn ? <Btn title={`+${q.g}`} kind="gold" style={{ minHeight: 44, paddingVertical: 8, paddingHorizontal: 12 }} icon={<Icon.gem size={16} color="#2E1F00" />} onPress={() => { update((x) => { x.daily.claimed.push(q.id); x.gems += q.g; }); sfx("chest"); buzz("win"); confetti(); toast(t("gemsWon", { n: q.g })); }} />
              : <Text style={{ fontFamily: F.bodyHeavy, color: th.muted, fontVariant: ["tabular-nums"] }}>{Math.min(q.v, q.max)}/{q.max}</Text>}
          </View>); })}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 }}>
        {modes.map((m) => (
          <Pressable key={m.k} disabled={m.dis} onPress={() => { sfx("tap"); buzz("tap"); if (m.k === "read") router.push("/read"); else if (m.k === "scene") router.push("/scene"); else if (m.k === "rain") router.push("/rain"); else if (m.k === "hang") router.push("/hang"); else if (m.k === "cards") router.push("/cards"); else if (m.k === "league") router.push("/league"); else if (m.k === "pod") router.push("/podcasts"); else if (m.k === "bridge") router.push("/bridge"); else if (m.k === "culture") router.push("/culture"); else if (m.k === "alpha") router.push("/alpha"); else router.push({ pathname: "/lesson", params: { practice: m.k } }); }} accessibilityRole="button" accessibilityLabel={`${m.ti}. ${m.su}`} accessibilityState={{ disabled: m.dis }}
            style={({ pressed }) => ({ width: "48.5%", minHeight: 140, padding: 14, gap: 6, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: m.dis ? 1.5 : pressed ? 1.5 : 4, marginTop: pressed && !m.dis ? 2.5 : 0, borderColor: th.line2, borderStyle: m.dis ? "dashed" : "solid", backgroundColor: m.dis ? th.bg : th.surface })}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ width: 42, height: 42, borderRadius: 10, borderTopLeftRadius: 3, backgroundColor: m.dis ? th.line2 : m.c, alignItems: "center", justifyContent: "center" }}>{m.ic}</View>
              {m.dis ? <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: th.surface2, alignItems: "center", justifyContent: "center" }}><Text style={{ fontSize: 13 }}>🔒</Text></View> : null}
            </View>
            <Text style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 24, color: m.dis ? th.muted : th.ink }}>{m.ti}</Text>
            <Text style={{ fontFamily: m.dis ? F.bodySemi : F.body, fontSize: TS.xs, lineHeight: 17, color: m.dis ? th.ink : th.muted }}>{m.su}</Text>
            {m.dis && m.need ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: "auto" }}>
              <View style={{ flex: 1 }}><Meter pct={(Math.min(m.need[0], m.need[1]) / m.need[1]) * 100} h={6} color={m.c} /></View>
              <Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, color: th.muted, fontVariant: ["tabular-nums"] }}>{Math.min(m.need[0], m.need[1])}/{m.need[1]}</Text>
            </View> : null}
          </Pressable>))}
      </View>
    </ScrollView>
  );
}
