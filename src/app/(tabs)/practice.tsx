import { type Href, router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Text as SvgText } from "react-native-svg";
import { speak, sfx } from "@/lib/audio";
import { SAYINGS, isForeign } from "@/lib/course";
import { M, t } from "@/lib/i18n";
import { day, dayAdd, dueScore, learned, update, useS, wordStrength } from "@/lib/store";
import { courseId, UNITS } from "@/lib/course";
import { dailyPlan } from "@/lib/exercises";
import { dueRules, ruleEx, ruleName, test14Due } from "@/lib/gram";
import { weekCard } from "@/lib/culture";
import { myRank, TIERS } from "@/lib/league";
import { gameWords, openChest, roles, todayChal } from "@/lib/fun";
import { Juji } from "@/ui/art";
import { Icon } from "@/ui/icons";
import { Diamond, KilimRule } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Btn, confetti, H2, Meter, PageHead, toast } from "@/ui/kit";
import { F, shade, TS, useTheme } from "@/ui/theme";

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

/** How far a locked mode is from opening. */
function Need({ n: [v, max], tx }: { n: [number, number]; tx?: string }) {
  const th = useTheme(); const k = Math.min(v, max);
  return (
    <View style={{ gap: 5 }}>
      <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, lineHeight: 17, color: th.muted }}>{tx ?? t("pNeedN", { n: max })}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ flex: 1 }}><Meter pct={(k / max) * 100} h={6} /></View><Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, color: th.muted, fontVariant: ["tabular-nums"] }}>{k}/{max}</Text></View>
    </View>
  );
}

export default function Practice() {
  const th = useTheme(); const s = useS(); const lw = learned(s); const weak = lw.filter((k) => wordStrength(k, s) < 3); const due = lw.filter((k) => dueScore(k, s) >= 1).length;
  const readable = UNITS.filter((u) => u.words.some((w) => s.words[w[0]])).length; const soundsOk = s.set.voice && lw.length >= 4 && courseId() === "kmr";
  const d = s.daily; const say = SAYINGS.length ? SAYINGS[Math.floor(new Date(day() + "T12:00").getTime() / 864e5) % SAYINGS.length] : null;
  const quests = [
    { id: "xp", tx: t("qXp", { n: s.goal }), v: d.xp, max: s.goal, g: 10, ic: <Icon.bolt size={26} color={th.zer} /> },
    { id: "les", tx: t("qLessons"), v: d.lessons, max: 2, g: 15, ic: <Icon.target size={26} color={th.sor} /> },
    { id: "combo", tx: t("qCombo"), v: d.bestCombo, max: 5, g: 20, ic: <Icon.fire size={26} color={th.fire} /> },
  ];
  const lgRank = s.lgCache ? myRank(s.lgCache) : 0;
  const plan = lw.length >= 4 ? dailyPlan() : null, revDone = s.rev?.d === day(), revDays = s.rev && s.rev.d >= dayAdd(day(), -1) ? s.rev.n : 0;
  const gw = gameWords(s).length; const chal = todayChal(); const td = day();
  const chalDone = s.fun?.chal === td, chalClaimed = s.fun?.claimed === td;
  const chalTx = t(chal.k === "rain" ? "chalRain" : chal.k === "hang" ? "chalHang" : "chalRole", { n: chal.goal });
  const goChal = () => { sfx("tap"); buzz("tap"); if (chal.k === "role") router.push("/scene"); else router.push(chal.k === "rain" ? "/rain" : "/hang"); };
  const claimChest = () => { const r = openChest(); sfx("chest"); buzz("win"); confetti(); toast(t("gemsWon", { n: r.gems }) + (r.freeze ? " " + t("chestFreeze") : "")); };
  type Mode = { k: string; c: string; ic: React.ReactNode; ti: string; su: string; to: Href; dis?: boolean; need?: [number, number] };
  const drill = (practice: string): Href => ({ pathname: "/lesson", params: { practice } });
  const nRules = courseId() === "eng" ? Object.keys(s.gram?.mem ?? {}).length : 0;
  const nMist = s.mistakes.length + s.msents.length, noVoice = !s.set.voice;
  /* Games are the bright tiles; everything else is a calm list grouped by what you want to do. */
  const games: Mode[] = [
    { k: "rain", c: th.sky, ic: <Icon.rain size={30} />, ti: t("rain"), su: t("rainSub"), to: "/rain", dis: gw < 6, need: [gw, 6] },
    { k: "hang", c: th.turq, ic: <Icon.abc size={30} />, ti: t("hang"), su: t("hangSub"), to: "/hang", dis: gw < 6, need: [gw, 6] },
    { k: "sprint", c: th.plum, ic: <Icon.bolt size={30} color="#fff" />, ti: t("pSprint"), su: t("pSprintSub"), to: drill("sprint"), dis: lw.length < 6, need: [lw.length, 6] },
    { k: "league", c: th.dark ? "#A8641A" : "#A5630F", ic: <Icon.trophy size={30} color="#fff" />, ti: t("lgTitle"), su: s.lg && s.lgCache && lgRank ? t("lgCardRank", { t: TIERS[s.lgCache.tier].ku, n: lgRank }) : t("lgCardSub"), to: "/league" },
  ];
  const groups: { ti: string; items: Mode[] }[] = [
    { ti: t("grpReview"), items: [
      { k: "weak", c: th.kesk, ic: <Icon.redo size={24} />, ti: t("pWords"), su: due ? t("pWordsDue", { n: due }) : t("pWordsSub", { n: weak.length }), to: drill("weak"), dis: lw.length < 4, need: [lw.length, 4] },
      { k: "cards", c: th.tile, ic: <Icon.cards size={24} color={th.tileInk} />, ti: t("cards"), su: t("cardsSub"), to: "/cards", dis: lw.length < 4, need: [lw.length, 4] },
      ...(courseId() === "eng" ? [{ k: "rules", c: th.turq, ic: <Icon.pen size={22} />, ti: t("rulesTitle"), su: nRules ? t("rulesSub", { n: nRules }) : t("rulesNone"), to: "/rules", dis: !nRules } as Mode] : []),
      { k: "mistakes", c: th.sor, ic: <Icon.target size={24} color="#fff" />, ti: t("pMist"), su: t("pMistSub", { n: s.mistakes.length, m: s.msents.length }), to: drill("mistakes"), dis: nMist < 2, need: [nMist, 2] },
    ] },
    { ti: t("grpInput"), items: [
      { k: "listen", c: th.sky, ic: <Icon.ear size={24} color="#fff" />, ti: t("pListen"), su: noVoice ? t("voiceOff") : t("pListenSub"), to: drill("listen"), dis: lw.length < 4 || noVoice, need: noVoice ? undefined : [lw.length, 4] },
      ...(courseId() === "kmr" ? [{ k: "sounds", c: th.plum, ic: <Icon.spk size={24} color="#fff" />, ti: t("pSounds"), su: noVoice ? t("voiceOff") : t("pSoundsSub"), to: drill("sounds"), dis: !soundsOk, need: noVoice ? undefined : [lw.length, 4] } as Mode] : []),
      { k: "read", c: th.kesk, ic: <Icon.book size={24} />, ti: t("pRead"), su: t("pReadSub"), to: "/read", dis: readable < 1 },
    ] },
    ...(isForeign() ? [] : [{ ti: t("grpExplore"), items: [
      { k: "culture", c: th.zer, ic: <Icon.story size={24} color={th.ctaInk} />, ti: t("cultTitle"), su: weekCard().title + (s.culture?.[weekCard().id] ? " ✓" : ` · ${t("cultNew")}`), to: "/culture" },
      { k: "bridge", c: th.turq, ic: <Icon.bridge size={24} />, ti: t("bridgeTitle"), su: t("bridgeSub"), to: "/bridge" },
      ...(courseId() === "ckb" ? [{ k: "alpha", c: th.sor, ic: <Icon.abc size={24} />, ti: t("alphaTitle"), su: t("alphaSub"), to: "/alpha" } as Mode] : []),
    ] as Mode[] }]),
  ];
  const rulesDue = dueRules(s), late = test14Due(s);
  const canSay = courseId() === "kmr" && s.set.voice && s.set.speak;
  const go = (m: Mode) => { sfx("tap"); buzz("tap"); router.push(m.to); };
  const card = { borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: 4, borderColor: th.line2, backgroundColor: th.surface } as const;
  return (
    <ScrollView style={{ backgroundColor: th.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 32, gap: 22, maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <PageHead title={t("practice")} lead={t("practiceLead")} />

      {/* Today's review: the one thing worth doing here every day, so it comes first. */}
      {plan ? (
        <View style={{ borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 2, borderColor: revDone ? th.kesk : th.zer, backgroundColor: revDone ? th.keskSoft : th.surface, padding: 16, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={{ width: 58, height: 58, alignItems: "center", justifyContent: "center" }}>
              <View style={{ position: "absolute", width: 42, height: 42, borderRadius: 11, transform: [{ rotate: "45deg" }], backgroundColor: revDone ? th.kesk : th.zer }} />
              <View style={{ zIndex: 1 }}>{revDone ? <Icon.check size={24} color="#fff" /> : <Icon.redo size={26} color={th.ctaInk} />}</View>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xl - 2, lineHeight: 29, color: th.ink }}>{t("revTitle")}</Text>
              <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 20, color: revDone ? th.ink : th.muted }}>{revDone ? t("revDone") : t(plan.sents.length ? "revSub" : "revSubW", { w: plan.fresh.length + plan.old.length, s: plan.sents.length })}</Text>
              {revDays > 1 ? <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.fire }}>{t("revStreak", { n: revDays })}</Text> : null}
            </View>
          </View>
          <Btn title={t(revDone ? "revAgain" : "revStart")} kind={revDone ? "ghost" : "primary"} onPress={() => router.push(drill("daily"))} />
        </View>) : null}

      {late ? (
        <View style={{ borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 2, borderColor: th.zer, backgroundColor: th.zerSoft, padding: 16, gap: 12 }}>
          <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xl - 2, color: th.ink }}>{t("test14")}</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.ink }}>{t("test14Sub")}</Text>
          <Btn title={t("startTest")} onPress={() => router.push(drill("gtest"))} />
        </View>) : null}
      {/* Grammar rules that come back today: each one with a sentence the learner has not seen. */}
      {rulesDue.length ? (
        <View style={{ borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 2, borderColor: th.turq, backgroundColor: th.surface, padding: 16, gap: 12 }}>
          <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xl - 2, lineHeight: 29, color: th.ink }}>{t("rulesDue", { n: rulesDue.length })}</Text>
          <View style={{ gap: 7 }}>{rulesDue.slice(0, 3).map((k) => <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><Diamond size={9} color={th.turq} /><Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bodyHeavy, fontSize: TS.sm, color: th.ink }}>{ruleName(k)}  <Text style={{ fontFamily: F.serif, fontSize: TS.md, color: th.muted }}>{ruleEx(k)}</Text></Text></View>)}</View>
          <Btn title={t("rulesGo")} kind="sky" onPress={() => router.push(drill("rules"))} />
        </View>) : null}

      {/* Today's challenge: one game a day, a chest when it is done. */}
      <View style={{ borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 2, borderColor: chalDone ? th.zer : th.line2, backgroundColor: chalDone ? th.zerSoft : th.surface, padding: 16, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Juji size={64} mood={chalDone ? "excited" : "happy"} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.muted, letterSpacing: 0.4 }}>{t("chalTitle")}</Text>
            <Text style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 24, color: th.ink }}>{chalTx}</Text>
            {(s.fun?.cs ?? 0) > 1 && s.fun?.chalLast && s.fun.chalLast >= dayAdd(td, -1) ? <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, color: th.fire }}>{t("chalStreak", { n: s.fun.cs ?? 0 })}</Text> : null}
          </View>
        </View>
        {chalClaimed ? <Text style={{ fontFamily: F.bodySemi, color: th.muted, textAlign: "center" }}>{t("chalDone")}</Text>
          : chalDone ? <Btn title={t("chalOpen")} kind="gold" icon={<Icon.gift size={20} color="#2E1F00" />} onPress={claimChest} />
          : <Btn title={t("chalPlay")} kind={plan && !revDone ? "sky" : "primary"} onPress={goChal} disabled={chal.k !== "role" && gw < 6} />}
      </View>

      {/* Today: the daily goal and the quests in one place. */}
      <View style={[card, { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, gap: 6 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingBottom: 6 }}>
          <Ring p={d.xp / s.goal} />
          <View style={{ flex: 1 }}><H2>{t("today")}</H2><Text style={{ fontFamily: F.bodySemi, color: th.muted }}>{d.xp} / {s.goal} XP, {t("lessonsN", { n: d.lessons })}</Text></View>
        </View>
        {quests.map((q) => { const dn = q.v >= q.max, cl = d.claimed.includes(q.id); return (
          <View key={q.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 8, borderTopWidth: 1, borderColor: th.line }}>
            {q.ic}
            <View style={{ flex: 1, gap: 7 }}><Text style={{ fontFamily: F.bodyHeavy, color: th.ink }}>{q.tx}</Text><Meter pct={(q.v / q.max) * 100} h={8} /></View>
            {cl ? <Text style={{ fontFamily: F.bodyHeavy, color: th.keskDeep }}>{t("claimed")}</Text>
              : dn ? <Btn title={`+${q.g}`} kind="gold" style={{ minHeight: 44, paddingVertical: 8, paddingHorizontal: 12 }} icon={<Icon.gem size={16} color="#2E1F00" />} onPress={() => { update((x) => { x.daily.claimed.push(q.id); x.gems += q.g; }); sfx("chest"); buzz("win"); confetti(); toast(t("gemsWon", { n: q.g })); }} />
              : <Text style={{ fontFamily: F.bodyHeavy, color: th.muted, fontVariant: ["tabular-nums"] }}>{Math.min(q.v, q.max)}/{q.max}</Text>}
          </View>); })}
      </View>

      <View style={{ gap: 12 }}>
        <H2>{t("grpGames")}</H2>
        {/* Speaking: the reason many learners are here (they understand, but do not speak). */}
        {canSay ? (
          <Pressable disabled={lw.length < 4} onPress={() => { sfx("tap"); buzz("tap"); router.push(drill("speak")); }} accessibilityRole="button" accessibilityLabel={`${t("pSpeak")}. ${t("pSpeakSub")}`} accessibilityState={{ disabled: lw.length < 4 }}
            style={({ pressed }) => ({ borderRadius: 18, borderTopLeftRadius: 4, backgroundColor: th.panel, borderBottomWidth: 4, borderColor: shade(th.panel, 0.7), overflow: "hidden", opacity: pressed ? 0.92 : 1 })}>
            <KilimRule color={th.zer} accent={th.sor} h={12} seed={23} style={{ marginTop: 12, marginHorizontal: 12, width: undefined }} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16 }}>
              <View style={{ width: 58, height: 58, alignItems: "center", justifyContent: "center" }}>
                <View style={{ position: "absolute", width: 42, height: 42, borderRadius: 11, transform: [{ rotate: "45deg" }], backgroundColor: th.zer }} />
                <View>{lw.length < 4 ? <Icon.lock size={26} color={th.ctaInk} /> : <Icon.mic size={28} color={th.ctaInk} />}</View>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.display, fontSize: TS.xl - 2, lineHeight: 29, color: th.panelInk }}>{t("pSpeak")}</Text>
                <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 20, color: "rgba(255,255,255,0.85)" }}>{lw.length < 4 ? t("pNeed4") : t("pSpeakSub")}</Text>
              </View>
              {lw.length < 4 ? null : <Icon.next size={22} color={th.zer} />}
            </View>
          </Pressable>) : null}
        {roles().length ? (
          <Pressable onPress={() => { sfx("tap"); buzz("tap"); router.push("/scene"); }} accessibilityRole="button" accessibilityLabel={`${t("funTitle")}. ${t("funSub")}`}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, borderTopLeftRadius: 4, backgroundColor: "#C9363B", borderBottomWidth: 4, borderColor: shade("#C9363B", 0.72), opacity: pressed ? 0.9 : 1 })}>
            <Icon.mask size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: F.display, fontSize: TS.xl - 2, lineHeight: 29, color: "#fff" }}>{t("funTitle")}</Text>
              <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: "rgba(255,255,255,0.92)" }}>{t("funSub")}</Text>
            </View>
            <Icon.next size={22} color="#fff" />
          </Pressable>) : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 }}>
          {games.map((m) => (
            <Pressable key={m.k} disabled={m.dis} onPress={() => go(m)} accessibilityRole="button" accessibilityLabel={`${m.ti}. ${m.su}`} accessibilityState={{ disabled: !!m.dis }}
              style={({ pressed }) => ({ width: "48.3%", minHeight: 138, padding: 14, gap: 4, borderRadius: 18, borderTopLeftRadius: 4, borderBottomWidth: 4, borderColor: m.dis ? th.line2 : shade(m.c, 0.72), backgroundColor: m.dis ? th.locked : m.c, opacity: pressed ? 0.9 : 1 })}>
              <View style={{ marginBottom: "auto", paddingBottom: 8 }}>{m.dis ? <Icon.lock size={28} color={th.lockedDeep} /> : m.ic}</View>
              <Text style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 24, color: m.dis ? th.muted : "#fff" }}>{m.ti}</Text>
              {m.dis && m.need ? <Need n={m.need} /> : <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, lineHeight: 17, color: "rgba(255,255,255,0.94)" }}>{m.su}</Text>}
            </Pressable>))}
        </View>
      </View>

      {groups.map((g) => (
        <View key={g.ti} style={{ gap: 12 }}>
          <H2>{g.ti}</H2>
          <View style={[card, { overflow: "hidden" }]}>
            {g.items.map((m, i) => (
              <Pressable key={m.k} disabled={m.dis} onPress={() => go(m)} accessibilityRole="button" accessibilityLabel={`${m.ti}. ${m.su}`} accessibilityState={{ disabled: !!m.dis }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 72, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderColor: th.line, backgroundColor: pressed ? th.surface2 : "transparent" })}>
                <View style={{ width: 44, height: 44, borderRadius: 11, borderTopLeftRadius: 3, backgroundColor: m.dis ? th.locked : m.c, alignItems: "center", justifyContent: "center" }}>{m.dis ? <Icon.lock size={20} color={th.lockedDeep} /> : m.ic}</View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: F.serif, fontSize: TS.lg - 1, lineHeight: 24, color: m.dis ? th.muted : th.ink }}>{m.ti}</Text>
                  {m.dis && m.need ? <Need n={m.need} tx={m.k === "mistakes" ? m.su : undefined} /> : <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs + 1, lineHeight: 19, color: th.muted }}>{m.su}</Text>}
                </View>
                {m.dis ? null : <Icon.next size={20} color={th.lockedDeep} />}
              </Pressable>))}
          </View>
        </View>))}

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

    </ScrollView>
  );
}
