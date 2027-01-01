import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, SlideInDown, SlideInRight, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { explain, unitTipFor } from "@/lib/explain";
import { exampleFor } from "@/lib/example";
import { hasPlus, PLUS_ENABLED } from "@/lib/plus";
import { askReminder, scheduleReminders } from "@/lib/remind";
import { hasAudio, recorded, speak, sfx, stopVoice } from "@/lib/audio";
import { altForms, arOf, CKB_KEYS, isRtl, latSub } from "@/lib/script";
import { closeness, micAllowed, PASS, pauseSpeak, recMode, recognize, REC_OPTS, SttError } from "@/lib/speech";
import { useAudioRecorder } from "expo-audio";
import { courseId, NODE, NODES, UNIT, UNITS, WORD } from "@/lib/course";
import { buildEx, genDaily, genJump, genLegend, genLearn, genMistakes, genReview, genSent, genSounds, genSpeak, lev, mean, norm, pick, shuffle, type Ex, type W } from "@/lib/exercises";
import { unitPct } from "@/lib/kilim";
import { another, check, genRules, genTest, genTopic, genWrite, rateRule, summary } from "@/lib/gram";
import { M, t, tArr, locale } from "@/lib/i18n";
import { addXP, day, dayAdd, need, getS, learned, markSent, markWord, MAXH, update, useS, wordStrength } from "@/lib/store";
import { Juji, KilimRule, Medallion, Sun } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { WovenNow } from "@/ui/Kilim";
import { BoardStep, FilmStep, GrEx, OwnStep, Rich } from "@/ui/Gram";
import { Btn, confetti, Lead, Pic, Sheet, Spk, Title, toast } from "@/ui/kit";
import { GlossText, Person, speakerFor } from "@/ui/Speaker";
import { WeekDots } from "@/ui/TopBar";
import { F, TS, useTheme } from "@/ui/theme";

type Kind = "learn" | "sent" | "jump" | "legend" | "weak" | "mistakes" | "listen" | "sprint" | "sounds" | "speak" | "daily" | "topic" | "write" | "rules" | "gtest";
type Info = { given?: string | null; pi?: number; heard?: string; said?: boolean; ok: boolean; ans?: string; mean?: string | null; ku?: string; typo?: boolean; match?: boolean; slip?: boolean; sentence?: boolean; note?: string; gr?: boolean };
type Ans = { val: string | null; get: () => Info };
type Phase = { p: "play" } | { p: "done"; xp: number; acc: number; secs: number; gems: number; goalHit: boolean; streakUp: boolean; test?: { s: number; late: boolean }; weave?: { unit: string; from: number; to: number } } | { p: "fail" } | { p: "streak" } | { p: "jumpPass" } | { p: "jumpFail" } | { p: "legendPass" } | { p: "legendFail" };

/** Steps that teach or collect free text: no right or wrong, just «Devam». */
const SHOW = new Set<Ex["t"]>(["new", "tip", "film", "board", "own"]);
const voiceOn = () => getS().set.voice;
const now = () => Date.now();
const rnd = (n: number) => Math.floor(Math.random() * n);

function build(params: { node?: string; practice?: string; jump?: string; legend?: string }) {
  const v = voiceOn(), s = getS();
  if (params.legend) return { kind: "legend" as Kind, exs: genLegend(params.legend, v), id: null as string | null, practice: false, xp: 30 };
  if (params.jump) return { kind: "jump" as Kind, exs: genJump(params.jump, v), id: null as string | null, practice: false, xp: 20 };
  if (params.node) {
    const n = NODE[params.node];
    if (n.type === "topic") return { kind: "topic" as Kind, exs: genTopic(n.unit, n.k!) as Ex[], id: n.id, practice: false, xp: 10 };
    if (n.type === "write") return { kind: "write" as Kind, exs: genWrite(n.unit) as Ex[], id: n.id, practice: false, xp: 15 };
    if (n.type === "gtest") return { kind: "gtest" as Kind, exs: genTest() as Ex[], id: n.id, practice: false, xp: 15 };
    const exs = n.type === "learn" ? genLearn(n, v, s.words) : genSent(n, v);
    // interleaving: weave in the two words from other units that most need review
    const unitWords = new Set(UNIT[n.unit].words.map((w) => w[0]));
    const due = learned().filter((k) => !unitWords.has(k) && need(k) >= 1).sort((a, b) => need(b) - need(a)).slice(0, 2);
    if (due.length && n.type === "learn") exs.splice(Math.max(1, exs.length - 2), 0, ...genReview(due, v, false, due.length, (k) => wordStrength(k)));
    return { kind: n.type as Kind, exs, id: n.id, practice: false, xp: 10 };
  }
  const kind = (params.practice || "weak") as Kind; const lw = learned();
  if (kind === "sounds") return { kind, exs: genSounds(10), id: null, practice: true, xp: 10 };
  if (kind === "rules") return { kind, exs: genRules() as Ex[], id: null, practice: true, xp: 10 };
  if (kind === "gtest") return { kind, exs: genTest() as Ex[], id: null, practice: true, xp: 15 };
  if (kind === "daily") return { kind, exs: genDaily(v), id: null, practice: true, xp: 15 };
  if (kind === "speak") return { kind, exs: genSpeak(lw), id: null, practice: true, xp: 15 };
  if (kind === "mistakes") return { kind, exs: genMistakes([...s.mistakes], [...s.msents], v), id: null, practice: true, xp: 10 };
  // spaced repetition: most overdue words first
  let ws = [...lw].sort((a, b) => need(b) - need(a) || wordStrength(a) - wordStrength(b) || Math.random() - 0.5).slice(0, 8);
  if (ws.length < 4) ws = [...new Set([...ws, ...lw])].slice(0, 8);
  const exs: Ex[] = kind === "sprint" ? [0, 1, 2].map(() => ({ t: "match", pairs: pick(lw.map((k) => WORD[k]) as W[], Math.min(5, lw.length)) }) as Ex) : genReview(ws, v, kind === "listen", 99, (k) => wordStrength(k));
  return { kind, exs, id: null, practice: true, xp: 10 };
}

type LP = { node?: string; practice?: string; jump?: string; legend?: string };
/** Guard: a lesson needs a node, practice kind, jump or legend; a bare /lesson link (web reload, old link) goes home. */
export default function LessonGuard() {
  const params = useLocalSearchParams<LP>();
  if (!(params.node && NODE[params.node]) && !params.practice && !params.jump && !params.legend) return <Redirect href="/" />;
  return <Lesson params={params} />;
}

function Lesson({ params }: { params: LP }) {
  const [startedAt] = useState(() => Date.now());
  const th = useTheme(); const s = useS(); const ins = useSafeAreaInsets();
  const init = useMemo(() => build(params), []);
  const [queue, setQueue] = useState<Ex[]>(() => init.exs.map((e) => ({ ...e })));
  const total = init.exs.length, graded = init.exs.filter((e) => !SHOW.has(e.t)).length;
  /** Topics and the test never cost hearts: the learner is still being taught, or measured. */
  const free = init.practice || init.kind === "topic" || init.kind === "gtest";
  const [done, setDone] = useState(0);
  const [step, setStep] = useState(0);
  const [verdict, setVerdict] = useState<Info | null>(null);
  const [answer, setAnswer] = useState<Ans | null>(null);
  const [lives, setLives] = useState(3);
  const [phase, setPhase] = useState<Phase>(() => (getS().hearts <= 0 && !free && init.kind !== "jump" ? { p: "fail" } : { p: "play" }));
  const [quit, setQuit] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const Rf = useRef({ combo: 0, best: 0, mistakes: 0, first: 0, t0: 0, wrong: new Set<string>(), tries: new Map<Ex, number>() });
  const [combo, setCombo] = useState(0);
  useEffect(() => { Rf.current.t0 = now(); }, []);
  const e = queue[0];
  const isJump = init.kind === "jump" || init.kind === "legend";
  useEffect(() => { if (process.env.EXPO_PUBLIC_E2E) Object.assign(globalThis, { __kewEx: e }); }, [e]);
  useEffect(() => () => stopVoice(), []);

  const loseLife = () => {
    if (free) return;
    if (isJump) { setLives((l) => { const n = l - 1; return n; }); return; }
    if ((getS().infUntil ?? 0) > Date.now()) return; // unlimited hearts from the shop
    if (PLUS_ENABLED && hasPlus()) return; // Juji Plus: unlimited hearts
    update((x) => { x.hearts = Math.max(0, x.hearts - 1); if (x.hearts === MAXH - 1) x.heartAt = Date.now(); });
  };

  /** Typed grammar answers: the first miss explains the reason and keeps the text, so the learner repairs it. */
  const submit = () => {
    if (!answer?.val || verdict) return;
    if (e.t !== "gr") return judge({ ...answer.get(), given: answer.val });
    const R = Rf.current, g = check(e, answer.val), first = !R.tries.get(e);
    if (!g.ok && !hint && !e.test) { R.tries.set(e, 1); R.combo = 0; setCombo(0); sfx("bad"); buzz("bad"); setHint(g.msg ?? "Bir daha bak."); return; }
    if (e.rule) update((x) => rateRule(x, e.rule!, g.ok && first));
    judge({ ok: g.ok, ans: e.full, gr: true, note: g.ok ? g.note ?? (first || !e.after ? undefined : e.after) : g.msg, mean: e.k === "gap" || e.k === "err" || e.k === "write" ? e.tr : null });
    if (recorded(e.full) && e.k !== "find") setTimeout(() => speak(e.full), 350);
  };

  const judge = (info: Info) => {
    const R = Rf.current; const ok = info.ok;
    buzz(ok ? "ok" : "bad");
    if (ok) { if (!info.match) sfx("ok"); R.combo++; R.best = Math.max(R.best, R.combo); if (!R.tries.get(e)) R.first++; if (info.ku) markWord(info.ku, true); }
    else { sfx("bad"); R.combo = 0; R.mistakes++; if (info.ku) { markWord(info.ku, false); if (WORD[info.ku]) R.wrong.add(info.ku); } loseLife(); }
    if (ok && R.combo >= 3 && R.combo % 2 === 1) sfx("combo");
    setCombo(R.combo);
    if (info.sentence && info.ku) { markSent(info.ku, ok); if (ok) speak(info.ku); }
    setVerdict({ ...info, pi: rnd(20) });
  };

  const next = () => {
    const R = Rf.current; const ex = queue[0]; const ok = SHOW.has(ex.t) || verdict?.ok || (ex.t === "gr" && ex.test);
    let q = queue.slice(1);
    if (ok) setDone((d) => d + 1);
    else {
      R.tries.set(ex, (R.tries.get(ex) || 0) + 1);
      if (ex.t === "gr") { const x = another(ex) as Ex; R.tries.set(x, 1); q = [...q, x]; }
      else if (!isJump) q = [...q, ex]; else setDone((d) => d + 1);
      const ku = verdict?.ku; if (ku && WORD[ku]) update((x) => { if (!x.mistakes.includes(ku)) x.mistakes.push(ku); });
    }
    update((x) => { x.daily.bestCombo = Math.max(x.daily.bestCombo, R.best); });
    setVerdict(null); setAnswer(null); setHint(null); setStep((x) => x + 1);
    if (isJump && lives <= 0) return finishJump(false);
    if (!free && !isJump && getS().hearts <= 0) return setPhase({ p: "fail" });
    if (!q.length) return isJump ? finishJump(true) : finish();
    setQueue(q);
  };

  const finish = () => {
    const R = Rf.current; stopVoice();
    const secs = Math.round((now() - R.t0) / 1000), acc = Math.min(100, Math.round((R.first / Math.max(1, graded)) * 100));
    const xp = init.xp + (R.mistakes === 0 ? 5 : 0) + (R.best >= 5 ? 3 : 0); const before = getS().daily.xp;
    const unit = init.id ? NODE[init.id].unit : null, from = unit ? unitPct(unit) : 0;
    const streakUp = addXP(xp);
    const td = day(), firstRev = init.kind === "daily" && getS().rev?.d !== td;
    let gems = firstRev ? 10 : init.practice ? 0 : 5 + (R.mistakes === 0 ? 5 : 0);
    const test = init.kind === "gtest" ? { s: R.first, late: init.practice } : undefined;
    update((x) => {
      if (test) (x.gram ??= { mem: {}, tests: [], used: {} }).tests.push({ d: td, s: test.s, ...(test.late ? { late: true } : {}) });
      x.daily.lessons++; x.stats.lessons++; if (R.mistakes === 0) x.stats.perfect++;
      if (init.id) { if (x.done[init.id]) gems = 0; x.done[init.id] = true; }
      x.gems += gems; if (init.practice) x.hearts = Math.min(MAXH, x.hearts + 1);
      if (firstRev) x.rev = { d: td, n: x.rev?.d === dayAdd(td, -1) ? x.rev.n + 1 : 1 };
      if (init.kind === "mistakes") x.mistakes = x.mistakes.filter((k) => R.wrong.has(k));
    });
    sfx("win"); buzz("win"); confetti();
    setPhase({ p: "done", xp, acc, secs, gems, goalHit: before < getS().goal && getS().daily.xp >= getS().goal, streakUp, test, ...(unit && unitPct(unit) > from ? { weave: { unit, from, to: unitPct(unit) } } : {}) });
  };
  const finishJump = (pass: boolean) => {
    stopVoice();
    if (init.kind === "legend") {
      if (!pass) { sfx("bad"); return setPhase({ p: "legendFail" }); }
      const uid = params.legend!; const first = !getS().legend?.[uid];
      update((x) => { x.legend = { ...(x.legend ?? {}), [uid]: Date.now() }; if (first) x.gems += 30; });
      addXP(30); sfx("win"); buzz("win"); confetti(); return setPhase({ p: "legendPass" });
    }
    if (!pass) { sfx("bad"); return setPhase({ p: "jumpFail" }); }
    const uid = params.jump!; const idx = NODES.findIndex((n) => n.unit === uid);
    update((x) => {
      NODES.slice(0, idx).forEach((n) => { x.done[n.id] = true; });
      UNITS.slice(0, UNITS.findIndex((u) => u.id === uid)).forEach((u) => u.words.forEach((w) => { if (!x.words[w[0]]) x.words[w[0]] = { s: 2, t: Date.now(), seen: 1 }; }));
      x.stats.jumps++;
    });
    addXP(20); sfx("win"); confetti(); setPhase({ p: "jumpPass" });
  };
  useEffect(() => { if (isJump && lives <= 0 && !verdict) finishJump(false); }, [lives]);

  const close = () => { stopVoice(); router.back(); };
  /** «Can't speak now»: drop every speaking exercise for this lesson and pause them for 15 minutes. */
  const skipSpeak = () => {
    if (init.kind === "speak") return close(); // nothing else is left in a speaking round
    pauseSpeak(); setVerdict(null); setAnswer(null); setStep((x) => x + 1);
    const q = queue.slice(1).filter((x) => x.t !== "speak"); setDone((d) => d + 1 + (queue.length - 1 - q.length));
    if (!q.length) return isJump ? finishJump(true) : finish();
    setQueue(q);
  };

  if (phase.p !== "play") return <ResultView phase={phase} practice={init.practice} kind={init.kind} jumpUnit={params.jump ?? params.legend} close={close} setPhase={setPhase} />;
  if (!e) return null;

  const pct = Math.max(4, Math.round((done / total) * 100));
  const locked = !!verdict;
  const inf = free || ((s.infUntil ?? 0) > startedAt && !isJump);
  const heartLabel = inf ? "∞" : isJump ? String(lives) : String(s.hearts);

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: th.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, height: 56 }}>
          <Pressable onPress={() => setQuit(true)} accessibilityRole="button" accessibilityLabel={t("quitAria")} style={{ width: 44, height: 44, marginLeft: -10, alignItems: "center", justifyContent: "center" }}><Icon.x size={24} color={th.muted} /></Pressable>
          <View style={{ flex: 1 }}>
            {combo >= 2 ? <Animated.Text key={combo} entering={ZoomIn.springify().damping(10)} style={{ position: "absolute", top: -17, left: 4, fontFamily: F.bodyHeavy, fontSize: 12, letterSpacing: 0.8, color: combo >= 3 ? th.zerDeep : th.keskDeep }}>{t("comboTag", { n: combo })}</Animated.Text> : null}
            <LessonBar pct={pct} hot={combo >= 3} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }} accessible accessibilityLabel={inf ? "∞" : t("heartsAria", { n: heartLabel })}><Icon.heart size={22} color={inf ? th.sky : th.sor} /><Text style={{ fontFamily: F.bodyHeavy, fontSize: 17, color: inf ? th.skyDeep : th.sorDeep }}>{heartLabel}</Text></View>
        </View>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 18, flexGrow: 1, maxWidth: 560, width: "100%", alignSelf: "center" }} keyboardShouldPersistTaps="handled">
          <Animated.View key={step} entering={SlideInRight.duration(260).easing(Easing.out(Easing.cubic))} style={e.t === "new" || e.t === "tip" ? { gap: 18, flexGrow: 1, justifyContent: "center", paddingBottom: 30 } : e.t === "gr" ? { flexGrow: 1 } : { gap: 18 }}>
            <Exercise e={e} locked={locked} setAnswer={setAnswer} judge={judge} verdict={verdict} lose={loseLife} skip={skipSpeak} hint={hint} submit={submit} />
          </Animated.View>
        </ScrollView>
        <Footer e={e} verdict={verdict} answer={answer} combo={combo} onCheck={submit} onNext={next} onSkip={skipSpeak} bottom={ins.bottom} />
      </KeyboardAvoidingView>
      <Sheet visible={quit} center onClose={() => setQuit(false)}>
        <View style={{ alignItems: "center" }}><Juji size={110} sad /></View>
        <Text style={{ fontFamily: F.display, fontSize: TS.xl, color: th.ink, textAlign: "center" }}>{t("quitQ")}</Text>
        <Text style={{ fontFamily: F.body, color: th.muted, textAlign: "center" }}>{t("quitText")}</Text>
        <Btn title={t("keepGoing")} onPress={() => setQuit(false)} />
        <Pressable onPress={() => { setQuit(false); close(); }} accessibilityRole="button" style={{ alignItems: "center", justifyContent: "center", minHeight: 48, padding: 10 }}><Text style={{ fontFamily: F.bodyHeavy, color: th.sorDeep }}>{t("endLesson")}</Text></Pressable>
      </Sheet>
    </SafeAreaView>
  );
}

/* ================= footer ================= */
function Footer({ e, verdict, answer, combo, onCheck, onNext, onSkip, bottom }: { e: Ex; verdict: Info | null; answer: Ans | null; combo: number; onCheck: () => void; onNext: () => void; onSkip: () => void; bottom: number }) {
  const th = useTheme();
  if (e.t === "film" || e.t === "own") return <View style={{ padding: 16, paddingBottom: 16 + bottom, borderTopWidth: 1, borderColor: th.line }}><Btn title={answer?.val ? t("cont") : e.t === "film" ? "Anlatımı geç" : "Şimdilik geç"} kind={answer?.val ? "primary" : "ghost"} onPress={onNext} /></View>;
  if (e.t === "board") return <View style={{ padding: 16, paddingBottom: 16 + bottom, borderTopWidth: 1, borderColor: th.line }}><Btn title="Anladım, deneyelim" onPress={onNext} /></View>;
  if (e.t === "new" || e.t === "tip") return <View style={{ padding: 16, paddingBottom: 16 + bottom, borderTopWidth: 1, borderColor: th.line }}><Btn title={t("cont")} onPress={onNext} /></View>;
  if (!verdict) {
    if (e.t === "speak") return <View style={{ padding: 16, paddingBottom: 16 + bottom, borderTopWidth: 1, borderColor: th.line }}><Btn title={t("cantSpeak")} kind="ghost" onPress={onSkip} /></View>;
    if (e.t === "match") return <View style={{ padding: 16, paddingBottom: 22 + bottom, borderTopWidth: 1, borderColor: th.line }}><Text style={{ textAlign: "center", fontFamily: F.italic, fontSize: TS.md, color: th.muted }}>{t("matchHint")}</Text></View>;
    return <View style={{ padding: 16, paddingBottom: 16 + bottom, borderTopWidth: 1, borderColor: th.line }}><Btn title={t("check")} disabled={!answer?.val} onPress={onCheck} /></View>;
  }
  const ok = verdict.ok; const pr = courseId() === "eng" ? tArr("praiseEng") : courseId() === "deu" ? tArr("praiseDeu") : tArr("praise");
  const title = verdict.said ? (ok ? t("jujiOk") : t("sayAgain")) : ok ? (verdict.typo ? t("typo") : pr[(verdict.pi ?? 0) % pr.length]) : t("correctIs");
  const showCombo = ok && combo >= 3 && combo % 2 === 1;
  return (
    <Animated.View entering={SlideInDown.duration(220)} accessibilityLiveRegion="polite"
      style={{ padding: 16, paddingTop: 0, paddingBottom: 16 + bottom, gap: 12, backgroundColor: ok ? th.keskSoft : th.sorSoft }}>
      <KilimRule color={ok ? th.kesk : th.sor} h={10} lines={false} seed={(verdict.pi ?? 0) + (ok ? 1 : 50)} style={{ marginTop: 8, opacity: 0.6 }} />
      {showCombo && <Text style={{ fontFamily: F.italicBold, fontSize: TS.md, color: th.zerDeep }}>{t("combo", { n: combo })}</Text>}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center" }}>
          <View style={{ position: "absolute", width: 30, height: 30, borderRadius: 7, transform: [{ rotate: "45deg" }], backgroundColor: ok ? th.kesk : th.sor }} />
          <View>{ok ? <Icon.check size={22} /> : <Icon.x size={18} color="#fff" />}</View>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.display, fontSize: TS.xl - 2, lineHeight: 28, color: ok ? th.keskDeep : th.sorDeep }}>{title}</Text>
          {verdict.said ? null : verdict.match ? (verdict.slip ? <Text style={{ fontFamily: F.body, color: th.ink }}>{t("fewTries")}</Text> : null)
            : (!ok || verdict.typo || verdict.gr) ? <Text style={{ fontFamily: F.serif, color: th.ink, fontSize: TS.lg }}>{verdict.ans}</Text> : null}
          {verdict.said ? <Text style={{ fontFamily: F.serif, color: th.ink, fontSize: TS.lg }}>{verdict.ans}</Text> : null}
          {verdict.said && verdict.heard ? <Text style={{ fontFamily: F.italic, color: th.muted }}>{t("heard", { h: verdict.heard })}</Text> : null}
          {verdict.gr && verdict.note ? <View style={{ marginTop: 3 }}><Rich s={verdict.note} size={TS.sm} /></View> : null}
          {verdict.mean && !verdict.match && !verdict.said ? <Text style={{ fontFamily: F.body, color: th.muted }}>{ok && !verdict.gr ? `${verdict.ans} = ${verdict.mean}` : verdict.mean}</Text> : null}
          {!ok && !verdict.said && !verdict.match && !verdict.gr ? <WhyBox v={verdict} /> : null}
          {ok && verdict.sentence ? <GoodTip v={verdict} /> : null}
        </View>
        {verdict.ku && hasAudio(verdict.ku) ? <Spk text={verdict.ku} size={40} /> : null}
      </View>
      <Btn title={t("cont")} kind={ok ? "primary" : "bad"} onPress={onNext} />
    </Animated.View>
  );
}

/** After a correct sentence: the matching grammar tip, shown once per tip per session (like Busuu's note). */
const tipsShown = new Set<string>();
function GoodTip({ v }: { v: Info }) {
  const th = useTheme();
  const tip = useMemo(() => { const x = unitTipFor(v.ku ?? v.ans ?? ""); if (!x || tipsShown.has(x.ku)) return null; tipsShown.add(x.ku); return x; }, [v]);
  if (!tip) return null;
  return (
    <View style={{ marginTop: 6, gap: 2, padding: 10, borderRadius: 10, borderTopLeftRadius: 3, backgroundColor: th.surface, borderWidth: 1, borderColor: th.line2 }}>
      <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.keskDeep }}>{t("tipKind")}</Text>
      <Text style={{ fontFamily: F.serif, fontSize: TS.md, color: th.ink }}>{tip.ku}</Text>
      <Text style={{ fontFamily: F.body, fontSize: TS.sm, lineHeight: 20, color: th.ink }}>{tip.m}</Text>
    </View>);
}

/** "Neden?" — tap to see why the answer was wrong (letter pair, missing words, word order, matching grammar tip). */
function WhyBox({ v }: { v: Info }) {
  const th = useTheme(); const [open, setOpen] = useState(false);
  const why = useMemo(() => explain(v.given, v.ans ?? "", !!v.sentence, v.ku), [v]);
  if (!why) return null;
  if (!open) return (
    <Pressable onPress={() => { sfx("tap"); setOpen(true); }} accessibilityRole="button" style={{ alignSelf: "flex-start", marginTop: 4, paddingVertical: 6 }}>
      <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, color: th.sorDeep, textDecorationLine: "underline" }}>{t("whyQ")}</Text>
    </Pressable>);
  return (
    <View style={{ marginTop: 6, gap: 4, padding: 10, borderRadius: 10, borderTopLeftRadius: 3, backgroundColor: th.surface, borderWidth: 1, borderColor: th.line2 }}>
      {v.given ? <Text style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{t("whyYours", { a: v.given })}</Text> : null}
      {why.lines.map((l, i) => <Text key={i} style={{ fontFamily: F.body, fontSize: TS.sm, lineHeight: 20, color: th.ink }}>{l}</Text>)}
      {why.tip ? <View style={{ gap: 2, marginTop: 2 }}>
        <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.muted }}>{t("tipKind")}</Text>
        <Text style={{ fontFamily: F.serif, fontSize: TS.md, color: th.ink }}>{why.tip.ku}</Text>
        <Text style={{ fontFamily: F.body, fontSize: TS.sm, lineHeight: 20, color: th.ink }}>{why.tip.m}</Text>
      </View> : null}
    </View>);
}

/* ================= exercises ================= */
type Common = { locked: boolean; verdict: Info | null; setAnswer: (a: Ans | null) => void; judge: (i: Info) => void; lose: () => void; skip: () => void; hint: string | null; submit: () => void };
type ExP = Common & { e: Ex };
const DONE: Ans = { val: "1", get: () => ({ ok: true }) };
type P<K extends Ex["t"]> = Common & { e: Extract<Ex, { t: K }> };

function Kind({ icon, label, color }: { icon: React.ReactNode; label: string; color?: string }) {
  const th = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: -6 }}>{icon}<Text style={{ fontFamily: F.italicBold, fontSize: TS.md, color: color ?? th.keskDeep }}>{label}</Text></View>;
}
function Q({ children }: { children: React.ReactNode }) { const th = useTheme(); return <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 29, lineHeight: 34, color: th.ink, letterSpacing: -0.2 }}>{children}</Text>; }

function JujiSays({ text, voice = true, who, gloss }: { text: string; voice?: boolean; who?: string; gloss?: boolean }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, zIndex: 5 }}>
      {who && who !== "Quling" ? <View style={{ width: 96, alignItems: "center" }}><Person name={who} size={118} /></View> : <Juji size={96} />}
      <View style={{ flex: 1, marginBottom: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 16, borderBottomLeftRadius: 4, borderWidth: 1.5, borderColor: th.line2, backgroundColor: th.surface }}>
          {voice && hasAudio(text) ? <Spk text={text} size={40} /> : null}
          <View style={{ flex: 1 }}>
            {gloss && voice && !isRtl() ? <GlossText text={text} />
              : <Text style={{ fontFamily: voice ? F.serif : F.bodyHeavy, fontSize: voice ? 22 : 19, lineHeight: voice ? 30 : 25, color: th.ink }}>{text}</Text>}
            {latSub(text) ? <Text style={{ fontFamily: F.italic, fontSize: 15, color: th.muted }}>{latSub(text)}</Text> : null}
          </View>
        </View>
        {/* speech-bubble tail pointing at Juji */}
        <View style={{ position: "absolute", left: -6, bottom: 10, width: 12, height: 12, backgroundColor: th.surface, borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderColor: th.line2, transform: [{ rotate: "45deg" }] }} />
      </View>
    </View>
  );
}

const isNew = (ku: string) => !getS().words[ku];
/** Purple "YENİ KELİME" tag for words the learner meets for the first time. */
function NewTag() {
  const th = useTheme();
  return (
    <Animated.View entering={ZoomIn.springify().damping(12)} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: -8 }}>
      <View style={{ width: 16, height: 16, borderRadius: 4, transform: [{ rotate: "45deg" }], backgroundColor: th.plum, alignItems: "center", justifyContent: "center" }}><View style={{ width: 6, height: 6, borderRadius: 1, backgroundColor: "#fff" }} /></View>
      <Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, letterSpacing: 0.8, color: th.plum }}>{t("newWord").toLocaleUpperCase(locale() === "tr" ? "tr" : "en")}</Text>
    </Animated.View>);
}

function Opt({ label, idx, state, onPress, ku }: { label: string; idx: number; state: "" | "sel" | "right" | "wrong"; onPress: () => void; ku?: boolean }) {
  const th = useTheme();
  const bc = state === "sel" ? th.sky : state === "right" ? th.kesk : state === "wrong" ? th.sor : th.line2;
  const tc = state === "sel" ? th.skyDeep : state === "right" ? th.keskDeep : state === "wrong" ? th.sorDeep : th.muted;
  const bg = state === "sel" ? th.skySoft : state === "right" ? th.keskSoft : state === "wrong" ? th.sorSoft : th.surface;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: state === "sel" }}
      style={({ pressed }) => ({ minHeight: 58, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: state ? 2 : 1.5, borderBottomWidth: pressed ? 1.5 : 4, marginTop: pressed ? 2.5 : 0, borderColor: bc, backgroundColor: bg })}>
      <Text style={{ width: 26, height: 26, lineHeight: 23, textAlign: "center", borderRadius: 6, borderWidth: 1.5, borderColor: state ? bc : th.line2, color: tc, fontFamily: F.bodyHeavy, fontSize: 13 }}>{idx + 1}</Text>
      <Text style={{ flex: 1, fontFamily: ku ? F.serif : F.bodySemi, fontSize: ku ? 21 : 18, lineHeight: 26, color: th.ink }}>{label}</Text>
    </Pressable>
  );
}

function Exercise(p: ExP) {
  const { e, ...c } = p;
  switch (e.t) {
    case "new": return <NewWord w={e.w} />;
    case "film": return <FilmStep n={e.n} onEnd={() => c.setAnswer(DONE)} />;
    case "board": return <BoardStep n={e.n} />;
    case "own": return <OwnStep onReady={(ok) => c.setAnswer(ok ? DONE : null)} />;
    case "gr": return <GrEx e={e} locked={c.locked} hint={c.hint} onChange={(v) => c.setAnswer(v ? { val: v, get: () => ({ ok: false }) } : null)} onSubmit={c.submit} />;
    case "mc": case "mcr": case "listen": return <Choice {...c} e={e} />;
    case "pic": return <PicEx {...c} e={e} />;
    case "match": return <Match {...c} e={e} />;
    case "build": return <Build {...c} e={e} />;
    case "fill": return <Fill {...c} e={e} />;
    case "speak": return <SpeakEx {...c} e={e} />;
    case "tip": return <TipCard unit={e.unit} />;
    case "sound": return <SoundEx {...c} e={e} />;
    case "tf": return <TrueFalse {...c} e={e} />;
    default: return <TypeEx {...c} e={e} />;
  }
}

function NewWord({ w }: { w: W }) {
  const th = useTheme(); const ex = exampleFor(w.ku);
  useEffect(() => { const tm = setTimeout(() => speak(w.ku), 250); markWord(w.ku, true); return () => clearTimeout(tm); }, [w.ku]);
  return (<>
    <Kind icon={<Icon.star size={18} color={th.zerDeep} />} label={t("newWord")} color={th.zerDeep} />
    <Animated.View entering={FadeInDown.duration(300)} style={{ alignItems: "center", gap: 12, padding: 24, paddingTop: 18, borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: 5, borderColor: th.line2, backgroundColor: th.surface }}>
      <KilimRule color={th.zer} accent={th.sor} h={10} seed={w.ku.length * 7} style={{ marginBottom: 6 }} />
      <Pic p={w.pic} size={84} />
      <Text style={{ fontFamily: F.display, fontSize: 46, lineHeight: 60, color: th.ink, textAlign: "center" }}>{w.ku}</Text>
      {latSub(w.ku) ? <Text style={{ fontFamily: F.italic, fontSize: 20, color: th.skyDeep, textAlign: "center" }}>{latSub(w.ku)}</Text> : null}
      <Text style={{ fontFamily: F.bodySemi, fontSize: 19, color: th.muted, textAlign: "center" }}>{mean(w)}</Text>
      {hasAudio(w.ku) ? <View style={{ flexDirection: "row", gap: 12 }}><Spk text={w.ku} size={52} /><Spk text={w.ku} slow size={52} /></View> : null}
    </Animated.View>
    {ex ? <Animated.View entering={FadeInDown.delay(250).duration(300)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderStyle: "dashed", borderColor: th.line2 }}>
      {hasAudio(ex[0]) ? <Spk text={ex[0]} size={40} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, letterSpacing: 0.4, color: th.muted }}>{t("example")}</Text>
        <Text style={{ fontFamily: F.serif, fontSize: 19, lineHeight: 25, color: th.ink }}>{ex[0]}</Text>
        <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 20, color: th.muted }}>{M(ex[1])}</Text>
      </View>
    </Animated.View> : null}
  </>);
}

function Choice({ e, locked, verdict, setAnswer }: P<"mc" | "mcr" | "listen">) {
  const th = useTheme();
  const w = e.w, correct = e.t === "mcr" ? mean(w) : w.ku; const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { if (e.t !== "mc") { const tm = setTimeout(() => speak(w.ku), 300); return () => clearTimeout(tm); } }, []);
  useEffect(() => { setAnswer({ val: sel, get: () => ({ ok: norm(sel!) === norm(correct), ans: correct, mean: e.t === "mcr" ? null : mean(w), ku: w.ku }) }); }, [sel]);
  return (<>
    {e.t === "mc" && <><Kind icon={<Icon.chat size={18} color={th.keskDeep} />} label={t("howSay")} /><Q>{t("howSayQ", { w: mean(w) })}</Q></>}
    {e.t === "mcr" && <>{isNew(w.ku) ? <NewTag /> : null}<Kind icon={<Icon.chat size={18} color={th.keskDeep} />} label={t("whatMeans")} /><JujiSays text={w.ku} /></>}
    {e.t === "listen" && <><Kind icon={<Icon.ear size={18} color={th.keskDeep} />} label={t("hearSelect")} />
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 14, paddingVertical: 10 }}><Spk text={w.ku} size={84} /><Spk text={w.ku} slow size={60} /></View></>}
    <View style={{ gap: 10 }}>
      {e.opts.map((o, i) => {
        const st = verdict ? (norm(o) === norm(correct) ? "right" : o === sel ? "wrong" : "") : o === sel ? "sel" : "";
        return <Opt key={o} label={o} idx={i} ku={e.t !== "mcr"} state={st} onPress={() => { if (locked) return; sfx("tap"); buzz("select"); setSel(o); if (e.t === "mc") speak(o); }} />;
      })}
    </View>
  </>);
}

function PicEx({ e, locked, verdict, setAnswer }: P<"pic">) {
  const th = useTheme(); const w = e.w; const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { const tm = setTimeout(() => speak(w.ku), 300); return () => clearTimeout(tm); }, []);
  useEffect(() => { setAnswer({ val: sel, get: () => ({ ok: sel === w.ku, ans: w.ku, mean: mean(w), ku: w.ku }) }); }, [sel]);
  return (<>
    {isNew(w.ku) ? <NewTag /> : null}
    <Q>{t("pickPic")}</Q>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      {hasAudio(w.ku) ? <Spk text={w.ku} size={44} /> : null}
      <Text style={{ fontFamily: F.serif, fontSize: 24, color: th.ink, textDecorationLine: "underline", textDecorationStyle: "dotted", textDecorationColor: th.faint }}>{w.ku}</Text>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "space-between" }}>
      {e.cards.map((c) => {
        const st = verdict ? (c.ku === w.ku ? "right" : c.ku === sel ? "wrong" : "") : c.ku === sel ? "sel" : "";
        const bc = st === "sel" ? th.sky : st === "right" ? th.kesk : st === "wrong" ? th.sor : th.line2;
        return (
          <Pressable key={c.ku} onPress={() => { if (locked) return; sfx("tap"); buzz("select"); setSel(c.ku); }} accessibilityRole="button"
            accessibilityLabel={mean(c)} accessibilityState={{ selected: st === "sel" }}
            style={({ pressed }) => ({ width: "48%", aspectRatio: 0.86, alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 16, borderTopLeftRadius: 4, borderWidth: st ? 2 : 1.5, borderBottomWidth: pressed ? 1.5 : 4, marginTop: pressed ? 2.5 : 0, borderColor: bc, backgroundColor: st === "sel" ? th.skySoft : st === "right" ? th.keskSoft : st === "wrong" ? th.sorSoft : th.surface })}>
            <Animated.View key={st} entering={st === "sel" || st === "right" ? ZoomIn.springify().damping(9) : undefined}><Pic p={c.pic} size={78} /></Animated.View>
            <Text numberOfLines={2} style={{ fontFamily: F.bodySemi, fontSize: 17, textAlign: "center", paddingHorizontal: 6, color: st === "sel" ? th.skyDeep : st === "right" ? th.keskDeep : st === "wrong" ? th.sorDeep : th.ink }}>{mean(c)}</Text>
          </Pressable>);
      })}
    </View>
  </>);
}

function Match({ e, locked, judge, lose }: P<"match">) {
  const th = useTheme();
  const pairs = useMemo(() => { const um = new Set<string>(); return e.pairs.filter((w) => { const k = norm(mean(w)); if (um.has(k)) return false; um.add(k); return true; }); }, []);
  const L = useMemo(() => shuffle(pairs), []), Rr = useMemo(() => shuffle(pairs), []);
  const [sel, setSel] = useState<{ side: "l" | "r"; k: string } | null>(null);
  const [okSet, setOk] = useState<Set<string>>(new Set()); const [bad, setBad] = useState<string[]>([]); const slip = useRef(false);
  const tap = (side: "l" | "r", k: string) => {
    if (locked || okSet.has(k)) return;
    if (side === "l") speak(k);
    if (!sel || sel.side === side) { sfx("tap"); setSel({ side, k }); return; }
    if (sel.k === k) {
      sfx("ok"); markWord(k, true); const n = new Set(okSet); n.add(k); setOk(n); setSel(null);
      if (n.size === pairs.length) setTimeout(() => judge({ ok: true, match: true, slip: slip.current }), 350);
    } else {
      sfx("bad"); slip.current = true; setBad([sel.side + sel.k, side + k]); setTimeout(() => setBad([]), 420); setSel(null);
      markWord(sel.side === "l" ? sel.k : k, false);
      lose();
    }
  };
  const Tile = ({ side, w }: { side: "l" | "r"; w: W }) => {
    const done = okSet.has(w.ku), isSel = sel?.side === side && sel.k === w.ku, isBad = bad.includes(side + w.ku);
    return (
      <Pressable onPress={() => tap(side, w.ku)} disabled={done} accessibilityRole="button"
        accessibilityState={{ selected: isSel, disabled: done }}
        style={{ minHeight: 56, justifyContent: "center", alignItems: "center", padding: 10, borderRadius: 12, borderTopLeftRadius: 4, borderWidth: isBad || isSel ? 2 : 1.5, borderBottomWidth: 4, opacity: done ? 0.35 : 1,
          borderColor: isBad ? th.sor : isSel ? th.sky : th.line2, backgroundColor: isBad ? th.sorSoft : isSel ? th.skySoft : th.surface }}>
        <Text style={{ fontFamily: side === "l" ? F.serif : F.bodySemi, fontSize: side === "l" ? 19 : 16, color: th.ink, textAlign: "center" }}>{side === "l" ? w.ku : mean(w)}</Text>
      </Pressable>);
  };
  return (<>
    <Kind icon={<Icon.bolt size={18} color={th.keskDeep} />} label={t("match")} />
    <Q>{t("matchQ")}</Q>
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1, gap: 10 }}>{L.map((w) => <Tile key={w.ku} side="l" w={w} />)}</View>
      <View style={{ flex: 1, gap: 10 }}>{Rr.map((w) => <Tile key={w.ku} side="r" w={w} />)}</View>
    </View>
  </>);
}

function Build({ e, locked, setAnswer }: P<"build">) {
  const th = useTheme();
  const toks = useMemo(() => e.toks.map((tk, i) => ({ tk, i })), []); const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => { if (e.rev) { const tm = setTimeout(() => speak(e.prompt), 300); return () => clearTimeout(tm); } }, []);
  useEffect(() => { const str = picked.map((i) => toks[i].tk).join(" "); setAnswer({ val: picked.length ? str : null, get: () => ({ ok: norm(str) === norm(e.ans), ans: e.ans, ku: e.say, sentence: true }) }); }, [picked]);
  const Chip = ({ i, onPress, ghost }: { i: number; onPress: () => void; ghost?: boolean }) => (
    <Pressable onPress={onPress} disabled={ghost || locked} accessibilityRole="button" accessibilityLabel={toks[i].tk} style={({ pressed }) => ({ minHeight: 46, justifyContent: "center", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, borderTopLeftRadius: 3, borderWidth: ghost ? 1.5 : 2, borderBottomWidth: ghost ? 1.5 : pressed ? 2 : 5, marginTop: pressed && !ghost ? 3 : 0, borderColor: ghost ? th.line : th.tileRim, borderBottomColor: ghost ? th.line : th.tileEdge, backgroundColor: ghost ? th.surface2 : th.tile })}>
      <Text style={{ fontFamily: e.rev ? F.bodyHeavy : F.serif, fontSize: e.rev ? 17 : 20, color: ghost ? "transparent" : th.tileInk }}>{toks[i].tk}</Text>
    </Pressable>);
  return (<>
    <Kind icon={<Icon.chat size={18} color={th.keskDeep} />} label={e.rev ? t("toBase") : t("toKu")} />
    <JujiSays text={e.prompt} voice={!!e.rev} who={speakerFor(e.ans + e.prompt)} gloss={!!e.rev} />
    <View style={{ minHeight: 120, flexDirection: !e.rev && isRtl() ? "row-reverse" : "row", flexWrap: "wrap", alignContent: "flex-start", gap: 8, paddingVertical: 10, backgroundColor: "transparent" }}>
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 62, height: 1.5, backgroundColor: th.line2 }} />
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 2, height: 1.5, backgroundColor: th.line2 }} />
      {picked.map((i) => <Chip key={i} i={i} onPress={() => setPicked((p) => p.filter((x) => x !== i))} />)}
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
      {toks.map(({ i }) => <Chip key={i} i={i} ghost={picked.includes(i)} onPress={() => { sfx("tap"); if (!e.rev) speak(toks[i].tk); setPicked((p) => [...p, i]); }} />)}
    </View>
  </>);
}

/** «Doğru mu, yanlış mı?»: is this the right translation of the sentence? */
function TrueFalse({ e, locked, verdict, setAnswer }: P<"tf">) {
  const th = useTheme(); const [sel, setSel] = useState<"t" | "f" | null>(null);
  useEffect(() => { setAnswer({ val: sel, get: () => ({ ok: (sel === "t") === e.ok, ans: e.s[0], mean: M(e.s[1]), ku: e.s[0], sentence: true }) }); }, [sel]);
  const right: "t" | "f" = e.ok ? "t" : "f";
  return (<>
    <Kind icon={<Icon.check size={18} color={th.keskDeep} />} label={t("tfKind")} />
    <JujiSays text={e.s[0]} who={speakerFor(e.s[0])} />
    <View style={{ gap: 4, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderStyle: "dashed", borderColor: th.line2 }}>
      <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, letterSpacing: 0.5, color: th.muted }}>{t("tfMeans")}</Text>
      <Text style={{ fontFamily: F.bodySemi, fontSize: 20, lineHeight: 27, color: th.ink }}>{e.shown}</Text>
    </View>
    <View style={{ flexDirection: "row", gap: 12 }}>
      {(["t", "f"] as const).map((k) => {
        const st = verdict ? (k === right ? "right" : k === sel ? "wrong" : "") : k === sel ? "sel" : "";
        const bc = st === "right" ? th.kesk : st === "wrong" ? th.sor : st === "sel" ? th.sky : th.line2;
        return (
          <Pressable key={k} onPress={() => { if (locked) return; sfx("tap"); buzz("select"); setSel(k); }} accessibilityRole="button" accessibilityState={{ selected: st === "sel" }}
            style={({ pressed }) => ({ flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: st ? 2 : 1.5, borderBottomWidth: pressed ? 1.5 : 4, marginTop: pressed ? 2.5 : 0, borderColor: bc, backgroundColor: st === "sel" ? th.skySoft : st === "right" ? th.keskSoft : st === "wrong" ? th.sorSoft : th.surface })}>
            {k === "t" ? <Icon.check size={20} color={st ? bc : th.keskDeep} /> : <Icon.x size={18} color={st ? bc : th.sorDeep} />}
            <Text style={{ fontFamily: F.bodyHeavy, fontSize: 19, color: th.ink }}>{t(k === "t" ? "tfTrue" : "tfFalse")}</Text>
          </Pressable>);
      })}
    </View>
  </>);
}

function Fill({ e, locked, verdict, setAnswer }: P<"fill">) {
  const th = useTheme(); const [sel, setSel] = useState<string | null>(null);
  const toks = e.s[0].split(" ");
  useEffect(() => { setAnswer({ val: sel, get: () => ({ ok: norm(sel!) === norm(e.ans), ans: e.s[0], ku: e.s[0], sentence: true }) }); }, [sel]);
  return (<>
    <Kind icon={<Icon.chat size={18} color={th.keskDeep} />} label={t("fill")} />
    <Text style={{ fontFamily: F.bodySemi, fontSize: 18, color: th.muted }}>{M(e.s[1])}</Text>
    <Text style={{ fontFamily: F.serif, fontSize: 27, lineHeight: 38, color: th.ink }}>
      {toks.map((tk, j) => j === e.j ? <Text key={j} style={{ color: th.skyDeep, textDecorationLine: "underline" }}>{(sel ?? "_____") + (/[.,!?]$/.test(tk) ? tk.slice(-1) : "")} </Text> : tk + " ")}
    </Text>
    <View style={{ gap: 10 }}>
      {e.opts.map((o, i) => { const st = verdict ? (norm(o) === norm(e.ans) ? "right" : o === sel ? "wrong" : "") : o === sel ? "sel" : "";
        return <Opt key={o} label={o} idx={i} ku state={st} onPress={() => { if (locked) return; sfx("tap"); buzz("select"); setSel(o); }} />; })}
    </View>
  </>);
}

function TypeEx({ e, locked, setAnswer }: P<"type" | "recall">) {
  const th = useTheme(); const w = e.w; const [v, setV] = useState(""); const recall = e.t === "recall";
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => { if (recall) return; const tm = setTimeout(() => speak(w.ku), 300); return () => clearTimeout(tm); }, []);
  useEffect(() => { setAnswer({ val: v.trim() ? v : null, get: () => { const a = norm(v); const d = Math.min(...[w.ku, ...altForms(w.ku)].map((x) => lev(a, norm(x)))); const ok = d === 0 || (d === 1 && norm(w.ku).length > 4); return { ok, ans: w.ku, mean: mean(w), ku: w.ku, typo: ok && d === 1 }; } }); }, [v]);
  return (<>
    {recall ? <><Kind icon={<Icon.chat size={18} color={th.keskDeep} />} label={t("recallKind")} /><Q>{t("recallQ", { w: mean(w) })}</Q></>
      : <><Kind icon={<Icon.ear size={18} color={th.keskDeep} />} label={t("hearType")} />
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 14, paddingVertical: 6 }}><Spk text={w.ku} size={76} /><Spk text={w.ku} slow size={56} /></View></>}
    <TextInput ref={ref} value={v} onChangeText={setV} editable={!locked} placeholder={t("typePh")} placeholderTextColor={th.faint} autoCapitalize="none" autoCorrect={false} spellCheck={false} multiline
      accessibilityLabel={t("answer")} style={{ writingDirection: isRtl() ? "rtl" : "ltr", textAlign: isRtl() ? "right" : "left", minHeight: 110, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderColor: th.line2, backgroundColor: th.surface, color: th.ink, fontFamily: F.serif, fontSize: 22, textAlignVertical: "top" }} />
    <View style={{ flexDirection: isRtl() ? "row-reverse" : "row", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
      {(isRtl() ? CKB_KEYS : courseId() === "eng" ? [] : courseId() === "deu" ? ["ä", "ö", "ü", "ß"] : courseId() === "zza" ? ["ê", "î", "û", "ç", "ş", "ı", "ğ"] : ["ê", "î", "û", "ç", "ş"]).map((k) => <Pressable key={k} onPress={() => { buzz("select"); setV((x) => x + k); ref.current?.focus(); }} accessibilityRole="button" accessibilityLabel={k} style={{ width: isRtl() ? 40 : 48, height: isRtl() ? 42 : 48, borderRadius: 10, borderWidth: 1.5, borderBottomWidth: 4, borderColor: th.line2, backgroundColor: th.surface, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: F.serif, fontSize: 22, color: th.ink }}>{k}</Text></Pressable>)}
    </View>
  </>);
}

function SpeakEx({ e, locked, judge, skip }: P<"speak">) {
  const th = useTheme(); const w = e.w;
  const rec = useAudioRecorder(REC_OPTS);
  const [st, setSt] = useState<"idle" | "rec" | "busy">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulse = useSharedValue(1); const wave = useSharedValue(0); const [peek, setPeek] = useState(!e.recall);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const ripple = useAnimatedStyle(() => ({ opacity: (1 - wave.value) * 0.45, transform: [{ scale: 1 + wave.value * 0.75 }] }));
  useEffect(() => { wave.value = st === "rec" ? withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1) : 0; }, [st, wave]);
  useEffect(() => { const tm = setTimeout(() => { if (!e.recall) speak(w.ku); }, 300); return () => { clearTimeout(tm); if (timer.current) clearTimeout(timer.current); try { if (rec.isRecording) rec.stop(); } catch {} recMode(false); }; }, []);

  const stop = async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setSt("busy"); pulse.set(withTiming(1));
    try { await rec.stop(); } catch {}
    await recMode(false);
    const uri = rec.uri;
    if (!uri) { setSt("idle"); setMsg(t("sayErr")); return; }
    try {
      const ckb = courseId() === "ckb";
      const heard = await recognize(uri, ckb ? "sorani" : "kurmanji");
      const ok = closeness(heard, ckb ? arOf(w.ku) : w.ku) >= PASS;
      setSt("idle");
      judge({ ok, said: true, heard, ans: w.ku, ku: e.sent ? undefined : w.ku });
      if (ok) setTimeout(() => speak(w.ku), 350);
    } catch (err) {
      setSt("idle"); setMsg(err instanceof SttError && err.kind === "net" ? t("sayNoNet") : t("sayErr"));
    }
  };
  const start = async () => {
    if (locked || st === "busy") return;
    if (st === "rec") return stop();
    setMsg(null); stopVoice();
    if (!(await micAllowed())) { setMsg(t("sayNoMic")); return; }
    try {
      await recMode(true);
      await rec.prepareToRecordAsync();
      rec.record();
      buzz("select"); setSt("rec");
      pulse.set(withSequence(withTiming(1.12, { duration: 400 }), withTiming(1, { duration: 400 })));
      timer.current = setTimeout(stop, e.sent ? 8000 : 4500);
    } catch { await recMode(false); setSt("idle"); setMsg(t("sayErr")); }
  };
  const bg = st === "rec" ? th.sor : th.kesk;
  return (<>
    <Kind icon={<Icon.mic size={18} color={th.keskDeep} />} label={e.recall ? t("pSpeak") : e.sent ? t("shadowKind") : t("sayIt")} />
    {e.recall ? <>
      <Q>{t("howSayQ", { w: mean(w) })}</Q>
      {peek || locked ? <JujiSays text={w.ku} /> : <Btn title={t("speakPeek")} kind="ghost" icon={<Icon.spk size={20} color={th.ink} />} onPress={() => { setPeek(true); speak(w.ku); }} style={{ alignSelf: "center" }} />}
    </> : <>
      <JujiSays text={w.ku} />
      <Text style={{ fontFamily: F.bodySemi, fontSize: 17, color: th.muted, textAlign: "center" }}>{mean(w)}</Text>
    </>}
    <View style={{ alignItems: "center", gap: 12, paddingVertical: 8 }}>
      <Animated.View style={ring}>
        <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: 112, height: 112, borderRadius: 40, borderTopLeftRadius: 14, backgroundColor: th.sor }, ripple]} />
        <Pressable onPress={start} disabled={locked || st === "busy"} accessibilityRole="button" accessibilityLabel={st === "rec" ? t("sayStop") : t("sayTap")}
          style={({ pressed }) => ({ width: 112, height: 112, borderRadius: 40, borderTopLeftRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: bg, borderBottomWidth: pressed ? 0 : 6, borderColor: "rgba(0,0,0,0.22)", marginTop: pressed ? 6 : 0 })}>
          {st === "busy" ? <ActivityIndicator color="#fff" size="large" /> : <Icon.mic size={54} />}
        </Pressable>
      </Animated.View>
      <Text style={{ fontFamily: F.italicBold, fontSize: TS.md, color: st === "rec" ? th.sorDeep : th.keskDeep }}>{st === "rec" ? t("sayStop") : st === "busy" ? t("sayBusy") : t("sayTap")}</Text>
      {msg ? <Text style={{ fontFamily: F.body, color: th.sorDeep, textAlign: "center" }}>{msg}</Text> : null}
    </View>
  </>);
}

function TipCard({ unit }: { unit: string }) {
  const th = useTheme(); const u = UNIT[unit];
  return (<>
    <Kind icon={<Icon.book size={18} color={th.zerDeep} />} label={t("tipKind")} color={th.zerDeep} />
    <Q>{u.ku}</Q>
    <View style={{ gap: 12, padding: 18, borderRadius: 16, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: 4, borderColor: th.line2, backgroundColor: th.surface }}>
      <KilimRule color={th.zer} accent={th.sor} h={10} seed={u.ku.length * 3} />
      {(u.tips || []).map(([ku, m], i) => (
        <View key={i} style={{ gap: 4 }}>
          <Text style={{ fontFamily: F.serif, fontSize: 22, lineHeight: 28, color: th.ink }}>{ku}</Text>
          <Text style={{ fontFamily: F.body, fontSize: TS.md, lineHeight: 23, color: th.muted }}>{M(m)}</Text>
        </View>))}
    </View>
  </>);
}

function SoundEx({ e, locked, verdict, setAnswer }: P<"sound">) {
  const th = useTheme(); const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { const tm = setTimeout(() => speak(e.w.ku), 300); return () => clearTimeout(tm); }, []);
  useEffect(() => { setAnswer({ val: sel, get: () => ({ ok: sel === e.ans, ans: e.letters ? `${e.w.ku} · ${e.ans}` : e.ans, mean: mean(e.w), ku: e.w.ku }) }); }, [sel]);
  return (<>
    <Kind icon={<Icon.ear size={18} color={th.keskDeep} />} label={t("soundKind")} />
    <Q>{e.letters ? t("soundLetterQ", { a: e.opts[0], b: e.opts[1] }) : t("soundPairQ")}</Q>
    <View style={{ flexDirection: "row", justifyContent: "center", gap: 14, paddingVertical: 6 }}><Spk text={e.w.ku} size={76} /><Spk text={e.w.ku} slow size={56} /></View>
    <View style={{ flexDirection: "row", gap: 12 }}>
      {e.opts.map((o) => {
        const st = verdict ? (o === e.ans ? "right" : o === sel ? "wrong" : "") : o === sel ? "sel" : "";
        const bc = st === "sel" ? th.sky : st === "right" ? th.kesk : st === "wrong" ? th.sor : th.line2;
        return (
          <Pressable key={o} onPress={() => { if (locked) return; sfx("tap"); setSel(o); if (!e.letters) speak(o); }} accessibilityRole="button" accessibilityLabel={o}
            style={{ flex: 1, minHeight: 96, alignItems: "center", justifyContent: "center", borderRadius: 16, borderTopLeftRadius: 4, borderWidth: st ? 2 : 1.5, borderBottomWidth: 4, borderColor: bc, backgroundColor: st === "sel" ? th.skySoft : st === "right" ? th.keskSoft : st === "wrong" ? th.sorSoft : th.surface }}>
            <Text style={{ fontFamily: F.display, fontSize: e.letters ? 44 : 30, color: th.ink }}>{o}</Text>
          </Pressable>);
      })}
    </View>
  </>);
}

/* ================= results ================= */
function CountUp({ to, prefix = "", suffix = "", style }: { to: number; prefix?: string; suffix?: string; style: object }) {
  const [n, setN] = useState(0);
  useEffect(() => { const t0 = Date.now(); const id = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / 700); setN(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p >= 1) clearInterval(id); }, 30); return () => clearInterval(id); }, [to]);
  return <Text style={style}>{prefix}{n}{suffix}</Text>;
}

/** Lesson progress: eases forward after each answer; turns gold with a soft pulse during a 5+ streak. */
function LessonBar({ pct, hot }: { pct: number; hot: boolean }) {
  const th = useTheme(); const w = useSharedValue(pct); const g = useSharedValue(1);
  useEffect(() => { w.value = withSpring(pct, { damping: 18, stiffness: 140 }); }, [pct, w]);
  useEffect(() => { if (hot) g.value = withSequence(withTiming(1.18, { duration: 160 }), withTiming(1, { duration: 260 })); }, [hot, pct, g]);
  const fill = useAnimatedStyle(() => ({ width: `${w.value}%`, transform: [{ scaleY: g.value }] }));
  return (
    <View style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: th.surface2, overflow: "hidden" }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
      <Animated.View style={[{ height: "100%", backgroundColor: hot ? th.zer : th.kesk, borderRadius: 7 }, fill]}>
        <View style={{ marginTop: 3, marginHorizontal: 6, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.32)" }} />
      </Animated.View>
    </View>);
}

function ResultView({ phase, practice, kind, jumpUnit, close, setPhase }: { phase: Phase; practice: boolean; kind: Kind; jumpUnit?: string; close: () => void; setPhase: (p: Phase) => void }) {
  const th = useTheme(); const s = useS();
  const wrap = (children: React.ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 22, gap: 18, maxWidth: 520, width: "100%", alignSelf: "center" }}>{children}</ScrollView>
    </SafeAreaView>);

  if (phase.p === "fail") return wrap(<>
    <Juji size={140} sad /><Title>{t("failTitle")}</Title><Lead>{t("failText")}</Lead>
    <Btn title={t("practiceHeart")} kind="sky" onPress={() => router.replace({ pathname: "/lesson", params: { practice: "weak" } })} style={{ alignSelf: "stretch" }} />
    <Btn title={t("home")} kind="ghost" onPress={close} style={{ alignSelf: "stretch" }} />
  </>);
  if (phase.p === "legendFail") return wrap(<><Juji size={140} sad /><Title>{t("legendFail")}</Title><Lead>{t("legendFailText")}</Lead><Btn title={t("home")} onPress={close} style={{ alignSelf: "stretch" }} /></>);
  if (phase.p === "legendPass") return wrap(<>
    <Animated.View entering={ZoomIn.springify().damping(11)} style={{ alignItems: "center", justifyContent: "center" }}>
      <Medallion size={170} color={th.zer} accent={th.zerDeep} core={false} />
      <View style={{ position: "absolute" }}><Icon.crown size={70} color={th.zerDeep} /></View>
    </Animated.View>
    <Title color={th.zerDeep}>{t("legendPass")}</Title><Lead>{t("legendPassText", { u: UNIT[jumpUnit!]?.ku ?? "" })}</Lead>
    <Btn title={t("contOn")} onPress={close} style={{ alignSelf: "stretch" }} />
  </>);
  if (phase.p === "jumpFail") return wrap(<><Juji size={140} sad /><Title>{t("jumpFail")}</Title><Lead>{t("jumpFailText")}</Lead><Btn title={t("home")} onPress={close} style={{ alignSelf: "stretch" }} /></>);
  if (phase.p === "jumpPass") return wrap(<><Juji size={140} mood="excited" /><Title>{t("jumpPass")}</Title><Lead>{t("jumpPassText", { u: UNIT[jumpUnit!].ku })}</Lead><Btn title={t("contOn")} onPress={close} style={{ alignSelf: "stretch" }} /></>);
  if (phase.p === "streak") {
    const days = [...Array(7)].map((_, i) => dayAdd(day(), i - 6));
    return wrap(<>
      <View style={{ alignItems: "center" }}><Icon.fire size={120} color={th.fire} /><Text style={{ fontFamily: F.display, fontSize: 48, color: th.fire, marginTop: -10 }}>{s.streak}</Text></View>
      <Title color={th.fire}>{t("streakUp", { n: s.streak })}</Title><Lead>{t("streakUpText")}</Lead>
      <View style={{ alignSelf: "stretch" }}><WeekDots days={days} xpLog={s.xpLog} /></View>
      <Btn title={t("contOn")} onPress={close} style={{ alignSelf: "stretch" }} />
    </>);
  }
  if (phase.p !== "done") return null;
  const secs = phase.secs;
  const tile = (label: string, c: string, value: React.ReactNode) => (
    <View style={{ flex: 1, paddingVertical: 12, alignItems: "center", gap: 2, borderTopWidth: 3, borderColor: c }} accessible>
      <Text style={{ color: th.muted, textAlign: "center", fontFamily: F.bodyHeavy, fontSize: 12 }}>{label}</Text>
      {value}
    </View>);
  const big = { fontFamily: F.display, fontSize: 30 };
  const pctPre = locale() === "tr" ? "%" : "", pctSuf = locale() === "tr" ? "" : "%";
  if (phase.test) return <TestResult {...phase.test} wrap={wrap} onDone={() => { if (phase.streakUp) { sfx("fire"); setPhase({ p: "streak" }); } else close(); }} />;
  return wrap(<>
    <Animated.View entering={ZoomIn.springify().damping(12)} style={{ alignItems: "center", justifyContent: "center" }}>
      <Medallion size={phase.weave ? 132 : 170} color={th.zer} accent={th.sor} core={false} />
      <View style={{ position: "absolute" }}><Sun size={phase.weave ? 58 : 74} color={th.zer} /></View>
    </Animated.View>
    <Title>{practice ? t("practiceDone") : phase.acc === 100 ? t("perfect") : t("lessonDone")}</Title>
    <Lead>{(phase.goalHit ? t("goalHit") + " " : "") + (practice ? t("heartWon") : phase.gems ? t("gemsEarned", { n: phase.gems }) : "")}</Lead>
    <Animated.View entering={FadeInDown.delay(250).duration(380)} style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
      {tile(t("totalXp"), th.zer, <CountUp to={phase.xp} prefix="+" style={{ ...big, color: th.zerDeep }} />)}
      {tile(t("accuracy"), th.kesk, <CountUp to={phase.acc} prefix={pctPre} suffix={pctSuf} style={{ ...big, color: th.keskDeep }} />)}
      {tile(t("time"), th.sky, <Text style={{ ...big, color: th.skyDeep }}>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</Text>)}
    </Animated.View>
    {phase.weave && UNIT[phase.weave.unit] ? <WovenNow unit={UNIT[phase.weave.unit]} from={phase.weave.from} to={phase.weave.to} /> : null}
    {Platform.OS !== "web" && !s.remind && s.stats.lessons >= 1 ? (
      <Animated.View entering={FadeInDown.delay(500).duration(380)} style={{ alignSelf: "stretch", gap: 8, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, backgroundColor: th.surface, borderWidth: 1.5, borderColor: th.line2 }}>
        <Text style={{ fontFamily: F.serif, fontSize: TS.lg, color: th.ink }}>{t("remindAsk")}</Text>
        <Text style={{ fontFamily: F.body, fontSize: TS.sm, lineHeight: 20, color: th.muted }}>{t("remindAskText")}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Btn title={t("remindNo")} kind="ghost" upper={false} style={{ flex: 1 }} onPress={() => update((x) => { x.remind = { on: false, h: 19, m: 0 }; })} />
          <Btn title={t("remindYes")} kind="sky" upper={false} style={{ flex: 1 }} onPress={async () => { const ok = await askReminder(); update((x) => { x.remind = { on: ok, h: 19, m: 0 }; }); scheduleReminders(); }} />
        </View>
      </Animated.View>) : null}
    <Btn title={t("contOn")} onPress={() => { scheduleReminders(); if (phase.streakUp) { sfx("fire"); setPhase({ p: "streak" }); } else close(); }} style={{ alignSelf: "stretch" }} />
  </>);
}

/** Closing test of the past tense: ten unseen sentences, and the same again 14 days later to see what stayed. */
function TestResult({ s: n, late, wrap, onDone }: { s: number; late: boolean; wrap: (c: React.ReactNode) => React.ReactElement; onDone: () => void }) {
  const th = useTheme(); const first = getS().gram?.tests.find((x) => !x.late); const good = n >= 7;
  const share = async () => { try { await Share.share({ message: summary() }); } catch { try { await navigator.clipboard.writeText(summary()); toast("Sonuç kopyalandı."); } catch { toast("Paylaşım açılamadı."); } } };
  return wrap(<>
    <Juji size={130} mood={good ? "excited" : "idle"} />
    <Text style={{ fontFamily: F.display, fontSize: 66, lineHeight: 74, color: th.ink }}>{n}<Text style={{ fontSize: 30, color: th.muted }}> / 10</Text></Text>
    <Title>{good ? "Artık geçmişi anlatabilirsin" : "Az kaldı, bir parça eksik"}</Title>
    <Lead>{late && first ? `İlk testte ${first.s} yapmıştın. Aradaki fark, ne kadarının kaldığını gösterir.` : "Hiç görmediğin cümlelerden tek denemede kurdukların. Asıl sınav 14 gün sonra: Pratik sekmesinde yeni 10 cümle seni bekleyecek."}</Lead>
    <Btn title={t("contOn")} onPress={onDone} style={{ alignSelf: "stretch" }} />
    <Btn title="Sonucu paylaş" kind="ghost" onPress={share} icon={<Icon.share size={18} color={th.ink} />} style={{ alignSelf: "stretch" }} />
  </>);
}
