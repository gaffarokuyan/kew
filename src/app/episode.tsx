import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, type GestureResponderEvent } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { hasAudio, sfx, speak, stopVoice } from "@/lib/audio";
import { CHARS, scriptOf } from "@/lib/course";
import { shuffle } from "@/lib/exercises";
import { M, t } from "@/lib/i18n";
import { episode, episodesFor, fmt, hostOf, lineAt, titleOf, loadPods, usePodsVersion, type PodLine } from "@/lib/podcast";
import { canOffline, download, localAudio } from "@/lib/offline";
import { plusAllows, requirePlus } from "@/lib/plus";
import { addXP, getS, update } from "@/lib/store";
import { Avatar } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { Btn, confetti } from "@/ui/kit";
import { PodCover } from "@/ui/PodCover";
import { PodPuzzle } from "@/ui/PodPuzzle";
import { alpha, F, levelCol, shade, TS, useTheme } from "@/ui/theme";

const SPEEDS = [0.75, 1, 1.25];

/** One podcast episode: player (when audio exists), live transcript, key words and a 3-question check. */
export default function EpisodeScreen() {
  const th = useTheme();
  usePodsVersion();
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = episode(String(id));
  useEffect(() => { loadPods(); }, []);

  // A downloaded copy (native only) wins over the network URL, so saved episodes play offline.
  const src = useMemo(() => (e?.audio ? localAudio(e) ?? e.audio : null), [e]);
  const player = useAudioPlayer(src ? { uri: src } : null, { updateInterval: 250 });
  const [dl, setDl] = useState<"no" | "busy" | "yes" | "err">(() => (e && localAudio(e) ? "yes" : "no"));
  const st = useAudioPlayerStatus(player);
  const [speed, setSpeed] = useState(1);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [all, setAll] = useState(false);
  const [phase, setPhase] = useState<"listen" | "quiz" | "puzzle" | "done">("listen");
  const [qi, setQi] = useState(0); const [gained, setGained] = useState(0); const [sel, setSel] = useState<number | null>(null); const [right, setRight] = useState(0); const [puz, setPuz] = useState<[number, number]>([0, 0]);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null); const ys = useRef<number[]>([]); const linesY = useRef(0);
  const [barW, setBarW] = useState(1); const [drag, setDrag] = useState<number | null>(null);

  const quiz = useMemo(() => (e?.quiz ?? []).map((q) => ({ q: q.q, opts: shuffle(q.o.map((o, i) => ({ o, ok: i === q.a }))) })), [e]);
  const cur = e?.audio ? lineAt(e, st.currentTime) : -1;
  useEffect(() => { if (cur >= 0 && st.playing && ys.current[cur] != null) scroll.current?.scrollTo({ y: Math.max(0, linesY.current + ys.current[cur] - 160), animated: true }); }, [cur, st.playing]);

  if (!e) return <SafeAreaView style={{ flex: 1, backgroundColor: th.bg, alignItems: "center", justifyContent: "center" }}><Btn title={t("close")} onPress={() => router.back()} /></SafeAreaView>;

  const sc = e.course === "ckb" ? scriptOf() : null;
  const main = (l: PodLine) => (sc === "lat" && l.lat ? l.lat : l.t);
  const sub = (l: PodLine) => (sc === "both" && l.lat ? l.lat : null);
  const rtl = /[\u0600-\u06FF]/.test(main(e.lines[0]));
  const lc = levelCol(e.lvl, th);
  const solo = e.lines.every((l) => l.s === e.lines[0].s);
  const pct = drag != null ? drag : st.duration ? Math.min(1, st.currentTime / st.duration) : 0;
  const save = async () => {
    if (dl === "busy" || dl === "yes") return;
    if (!plusAllows()) { requirePlus(() => {}); return; } // offline download is a Plus feature once Plus is on
    setDl("busy"); const ok = await download(e); setDl(ok ? "yes" : "err"); buzz(ok ? "ok" : "bad");
  };
  const close = () => { try { player.pause(); } catch {} stopVoice(); router.back(); };
  const toggle = () => { if (st.playing) player.pause(); else { if (st.didJustFinish || (st.duration && st.currentTime >= st.duration - 0.3)) player.seekTo(0); player.play(); } };
  const seek = (d: number) => player.seekTo(Math.max(0, Math.min((st.duration || 0) - 0.2, st.currentTime + d)));
  const setRate = (r: number) => { setSpeed(r); try { player.setPlaybackRate(r, "high"); } catch {} };
  const tapLine = (i: number) => {
    sfx("tap");
    const l = e.lines[i];
    if (e.audio && l.at != null) { player.seekTo(l.at); if (!st.playing) player.play(); } else speak(l.t);
    setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  };
  const finish = (pr = 0, pn = 0) => {
    const first = !getS().pods[e.id];
    update((s) => { s.pods = { ...s.pods, [e.id]: Date.now() }; });
    setPuz([pr, pn]);
    const xp = (first ? 10 + right * 2 : 3 + right) + pr * 2; setGained(xp); addXP(xp); sfx("win"); buzz("win"); confetti(); setPhase("done");
  };
  const list = episodesFor(e.course); const next = list[list.findIndex((x) => x.id === e.id) + 1];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, height: 60 }}>
        <Text numberOfLines={1} accessibilityRole="header" style={{ flex: 1, fontFamily: F.display, fontSize: TS.lg, color: th.ink }}>{e.lvl} · {t("podEp", { n: e.n })}</Text>
        {canOffline && e.audio ? (
          <Pressable onPress={save} hitSlop={6} disabled={dl === "busy" || dl === "yes"} accessibilityRole="button" accessibilityLabel={dl === "yes" ? t("podSaved") : t("podDl")} accessibilityHint={t("podDlHint")}
            style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1.5, borderColor: dl === "yes" ? th.kesk : th.line2, backgroundColor: th.surface }}>
            {dl === "yes" ? <Icon.saved size={16} color={th.kesk} /> : <Icon.dl size={16} color={dl === "err" ? th.sor : th.ink} />}
            <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: dl === "yes" ? th.kesk : dl === "err" ? th.sor : th.ink }}>{dl === "busy" ? t("podDling") : dl === "yes" ? t("podSaved") : dl === "err" ? t("podDlErr").split(".")[0] : t("podDl")}</Text>
          </Pressable>) : null}
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t("close")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon.x size={24} color={th.muted} /></Pressable>
      </View>

      {phase === "listen" ? (<>
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 18, paddingTop: 0, paddingBottom: e.audio ? 196 : 24, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center" }}>
          <View style={{ borderRadius: 26, overflow: "hidden", boxShadow: "0 10px 30px rgba(20,15,30,0.22)" }}>
            <PodCover e={e} w="100%" h={e.cover ? 300 : 210} r={0} icon={false} />
            <Svg width="100%" height="100%" style={{ position: "absolute" }}>
              <Defs><LinearGradient id="hero" x1="0" y1="0" x2="0" y2="1"><Stop offset="0.25" stopColor="#000" stopOpacity="0" /><Stop offset="1" stopColor="#0b0a12" stopOpacity="0.88" /></LinearGradient></Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#hero)" />
            </Svg>
            <View style={{ position: "absolute", left: 18, right: 18, bottom: 16, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: shade(lc, 0.72), justifyContent: "center" }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, letterSpacing: 0.8, color: "#fff" }}>{e.lvl}</Text></View>
                <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, color: "rgba(255,255,255,0.85)" }}>{t("podEp", { n: e.n })}{e.dur ? ` · ${fmt(e.dur)}` : ""}{solo ? ` · ${t("podHost")}: ${e.lines[0].s}` : ""}</Text>
              </View>
              <Text style={{ fontFamily: F.display, fontSize: 30, lineHeight: 35, color: "#fff", textAlign: rtl ? "right" : "left" }}>{titleOf(e, sc)}</Text>
              {sc === "both" && e.titleLat ? <Text style={{ fontFamily: F.italic, fontSize: TS.md, color: "rgba(255,255,255,0.8)" }}>{e.titleLat}</Text> : null}
              <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, color: "rgba(255,255,255,0.85)" }}>{M(e.name)}</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {M(e.sub).split(" · ").map((x) => <View key={x} style={{ paddingHorizontal: 12, height: 32, borderRadius: 16, backgroundColor: alpha(lc, 0.12), justifyContent: "center" }}><Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, color: th.ink }}>{x}</Text></View>)}
            <Pressable onPress={() => setAll((a) => !a)} hitSlop={6} accessibilityRole="switch" accessibilityState={{ checked: all }} accessibilityLabel={t("podTrans")}
              style={{ marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 8, height: 36, paddingLeft: 12, paddingRight: 4, borderRadius: 18, borderWidth: 1.5, borderColor: all ? lc : th.line2, backgroundColor: th.surface }}>
              <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.ink }}>{t("podTrans")}</Text>
              <View style={{ width: 40, height: 26, borderRadius: 13, padding: 3, backgroundColor: all ? lc : th.line2, alignItems: all ? "flex-end" : "flex-start" }}><View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff" }} /></View>
            </Pressable>
          </View>
          <Text style={{ fontFamily: F.italic, fontSize: TS.sm, color: th.muted }}>{e.audio ? t("podHint") : t("podReadMode")}</Text>
          <View onLayout={(ev) => { linesY.current = ev.nativeEvent.layout.y; }} style={{ gap: solo ? 4 : 6 }}>
          {e.lines.map((l, i) => {
            const on = i === cur, past = cur >= 0 && i < cur, show = all || open.has(i), s2 = sub(l);
            if (!solo) {
              const first = i === 0 || e.lines[i - 1].s !== l.s; const sc_ = CHARS[l.s]?.c ?? lc;
              return (
                <Pressable key={i} onPress={() => tapLine(i)} onLayout={(ev) => { ys.current[i] = ev.nativeEvent.layout.y; }} accessibilityRole="button" accessibilityLabel={`${l.s}: ${main(l)}`}
                  style={({ pressed }) => ({ flexDirection: rtl ? "row-reverse" : "row", gap: 10, marginTop: first && i ? 6 : 0, opacity: pressed ? 0.8 : 1 })}>
                  <View style={{ width: 40, alignItems: "center" }}>{first ? <Avatar name={l.s} size={40} /> : null}</View>
                  <View style={{ flex: 1, gap: 4, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18, borderTopLeftRadius: first && !rtl ? 6 : 18, borderTopRightRadius: first && rtl ? 6 : 18,
                    backgroundColor: on ? alpha(lc, 0.14) : th.surface, borderWidth: on ? 1.5 : 1, borderColor: on ? lc : th.line, boxShadow: on ? `0 4px 14px ${alpha(lc, 0.18)}` : "0 1px 3px rgba(30,25,20,0.05)" }}>
                    {first ? (
                      <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", gap: 6 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: sc_ }} />
                        <Text style={{ fontFamily: F.bodyHeavy, fontSize: 13, letterSpacing: 0.3, color: th.ink }}>{l.s}</Text>
                      </View>) : null}
                    <Text style={{ fontFamily: F.serif, fontSize: 19, lineHeight: 28, color: th.ink, opacity: on || cur < 0 ? 1 : past ? 0.6 : 0.85, textAlign: rtl ? "right" : "left", writingDirection: rtl ? "rtl" : "ltr" }}>{main(l)}</Text>
                    {s2 ? <Text style={{ fontFamily: F.italic, fontSize: TS.sm, color: th.muted }}>{s2}</Text> : null}
                    {show ? <Text style={{ fontFamily: F.body, fontSize: TS.md, lineHeight: 22, color: th.keskDeep }}>{M(l.m)}</Text> : null}
                  </View>
                </Pressable>);
            }
            return (
              <Pressable key={i} onPress={() => tapLine(i)} onLayout={(ev) => { ys.current[i] = ev.nativeEvent.layout.y; }} accessibilityRole="button" accessibilityLabel={`${l.s}: ${main(l)}`}
                style={({ pressed }) => ({ flexDirection: rtl ? "row-reverse" : "row", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16,
                  backgroundColor: on ? alpha(lc, 0.12) : pressed ? th.surface2 : "transparent", borderLeftWidth: rtl ? 0 : 4, borderRightWidth: rtl ? 4 : 0, borderColor: on ? lc : "transparent" })}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontFamily: F.serif, fontSize: solo ? 21 : 20, lineHeight: solo ? 31 : 28, color: th.ink, opacity: on || cur < 0 ? 1 : past ? 0.55 : 0.8, textAlign: rtl ? "right" : "left", writingDirection: rtl ? "rtl" : "ltr" }}>{main(l)}</Text>
                  {s2 ? <Text style={{ fontFamily: F.italic, fontSize: TS.sm, color: th.muted }}>{s2}</Text> : null}
                  {show ? <Text style={{ fontFamily: F.body, fontSize: TS.md, lineHeight: 22, color: th.keskDeep }}>{M(l.m)}</Text> : null}
                </View>
              </Pressable>);
          })}
          </View>
          <View style={{ gap: 12, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: th.line, backgroundColor: th.surface, boxShadow: "0 4px 16px rgba(30,25,20,0.06)" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View importantForAccessibility="no" style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: shade(lc, 0.8), alignItems: "center", justifyContent: "center" }}><Icon.words size={18} color="#fff" /></View>
              <Text accessibilityRole="header" style={{ flex: 1, fontFamily: F.bodyHeavy, fontSize: TS.md, color: th.ink }}>{t("podWords")}</Text>
              <View style={{ minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: 14, backgroundColor: alpha(lc, 0.14), alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: 13, color: th.ink, fontVariant: ["tabular-nums"] }}>{e.words.length}</Text></View>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
              {e.words.map(([w, m, wl]) => {
                const shown = sc === "lat" && wl ? wl : w;
                const ctx = e.audio ? e.lines.findIndex((l) => l.at != null && l.t.toLocaleLowerCase().includes(w.toLocaleLowerCase().split(" ")[0].slice(0, Math.max(3, w.split(" ")[0].length - 1)))) : -1;
                const can = ctx >= 0 || hasAudio(w);
                const play = () => {
                  sfx("tap"); buzz("tap");
                  if (ctx >= 0) { player.seekTo(e.lines[ctx].at!); if (!st.playing) player.play(); if (ys.current[ctx] != null) scroll.current?.scrollTo({ y: Math.max(0, linesY.current + ys.current[ctx] - 160), animated: true }); }
                  else speak(w);
                };
                return (
                  <Pressable key={w} onPress={can ? play : undefined} disabled={!can} accessibilityRole={can ? "button" : "text"} accessibilityLabel={`${shown}, ${M(m)}${can && ctx >= 0 ? ". " + t("podWordCtx", { w: shown }) : ""}`}
                    style={({ pressed }) => ({ width: "48.5%", minHeight: 76, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingLeft: 14, paddingRight: 10, borderRadius: 16,
                      backgroundColor: pressed ? alpha(lc, 0.18) : alpha(lc, 0.08), borderWidth: 1, borderColor: alpha(lc, 0.28) })}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontFamily: F.serif, fontSize: 19, lineHeight: 24, color: th.ink }}>{shown}</Text>
                      {sc === "both" && wl ? <Text style={{ fontFamily: F.italic, fontSize: TS.xs, color: th.muted }}>{wl}</Text> : null}
                      <Text style={{ fontFamily: F.bodySemi, fontSize: 14, lineHeight: 18, color: th.ink, opacity: 0.72 }}>{M(m)}</Text>
                    </View>
                    {can ? <View importantForAccessibility="no" style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: shade(lc, 0.8), alignItems: "center", justifyContent: "center" }}><Icon.spk size={16} color="#fff" /></View> : null}
                  </Pressable>);
              })}
            </View>
          </View>
          <Btn title={t("podQuizBtn", { n: e.quiz.length })} onPress={() => { try { player.pause(); } catch {} stopVoice(); setPhase("quiz"); }} />
        </ScrollView>

        {e.audio ? (
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", paddingHorizontal: 12, paddingBottom: 12, paddingTop: 28 }}>
            <Svg width="100%" height="100%" style={{ position: "absolute" }} pointerEvents="none">
              <Defs><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={th.bg} stopOpacity="0" /><Stop offset="0.35" stopColor={th.bg} stopOpacity="0.92" /><Stop offset="1" stopColor={th.bg} stopOpacity="1" /></LinearGradient></Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#fade)" />
            </Svg>
            <View style={{ width: "100%", maxWidth: 560, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, gap: 6, borderRadius: 26, backgroundColor: th.surface, borderWidth: 1, borderColor: th.line, boxShadow: "0 12px 36px rgba(20,15,30,0.20)" }}>
              <View onLayout={(ev) => setBarW(Math.max(1, ev.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
                onResponderGrant={(ev: GestureResponderEvent) => setDrag(Math.min(1, Math.max(0, ev.nativeEvent.locationX / barW)))}
                onResponderMove={(ev: GestureResponderEvent) => setDrag(Math.min(1, Math.max(0, ev.nativeEvent.locationX / barW)))}
                onResponderRelease={() => { if (drag != null && st.duration) player.seekTo(drag * st.duration); setDrag(null); }}
                accessibilityRole="adjustable" accessibilityLabel={`${fmt(st.currentTime)} / ${fmt(st.duration || e.dur || 0)}`}
                accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(ev) => seek(ev.nativeEvent.actionName === "increment" ? 10 : -10)}
                style={{ height: 22, justifyContent: "center" }}>
                <View pointerEvents="none" style={{ height: 6, borderRadius: 3, backgroundColor: th.line }}>
                  <View style={{ width: `${pct * 100}%`, height: 6, borderRadius: 3, backgroundColor: lc }} />
                </View>
                <View pointerEvents="none" style={{ position: "absolute", left: Math.max(0, pct * barW - 8), width: 16, height: 16, borderRadius: 8, backgroundColor: lc, borderWidth: 3, borderColor: th.surface, boxShadow: "0 1px 4px rgba(0,0,0,0.25)" }} />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 12, color: th.muted, fontVariant: ["tabular-nums"] }}>{fmt(drag != null ? drag * (st.duration || 0) : st.currentTime)}</Text>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 12, color: th.muted, fontVariant: ["tabular-nums"] }}>-{fmt(Math.max(0, (st.duration || e.dur || 0) - st.currentTime))}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Pressable onPress={() => setRate(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} accessibilityRole="button" accessibilityLabel={`${t("podSpeed")} ${speed}x`}
                  style={({ pressed }) => ({ width: 64, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: th.line2, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
                  <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, color: th.ink, fontVariant: ["tabular-nums"] }}>{speed}x</Text>
                </Pressable>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
                  <Pressable onPress={() => seek(-10)} accessibilityRole="button" accessibilityLabel={t("podBack")} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? th.surface2 : "transparent" })}><Icon.back10 size={28} color={th.ink} /></Pressable>
                  <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={st.playing ? t("podPause") : t("podPlay")}
                    style={({ pressed }) => ({ width: 68, height: 68, borderRadius: 34, backgroundColor: lc, alignItems: "center", justifyContent: "center", boxShadow: `0 8px 20px ${alpha(lc, 0.45)}`, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                    {st.playing ? <Icon.pause size={28} /> : <View style={{ marginLeft: 3 }}><Icon.play size={28} /></View>}
                  </Pressable>
                  <Pressable onPress={() => seek(10)} accessibilityRole="button" accessibilityLabel={t("podFwd")} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? th.surface2 : "transparent" })}><Icon.fwd10 size={28} color={th.ink} /></Pressable>
                </View>
                <View style={{ width: 64 }} />
              </View>
            </View>
          </View>) : null}
      </>) : phase === "quiz" ? (
        <ScrollView contentContainerStyle={{ padding: 18, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center" }}>
          <View style={{ gap: 10 }}>
            <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, letterSpacing: 0.8, color: th.muted }}>{t("podQ", { i: qi + 1, n: quiz.length }).toUpperCase()}</Text>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: quiz.length, now: qi + (sel != null ? 1 : 0) }} style={{ flexDirection: "row", gap: 6 }}>
              {quiz.map((_, k) => <View key={k} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: k < qi || (k === qi && sel != null) ? lc : th.line }} />)}
            </View>
          </View>
          <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 26, lineHeight: 33, color: th.ink }}>{M(quiz[qi].q)}</Text>
          <View style={{ gap: 10 }}>
          {quiz[qi].opts.map((o, i) => {
            const picked = sel === i, reveal = sel != null;
            const good = reveal && o.ok, bad = reveal && picked && !o.ok;
            const bc = good ? th.kesk : bad ? th.sor : th.line;
            const bg = good ? alpha(th.kesk, 0.1) : bad ? alpha(th.sor, 0.1) : th.surface;
            return (
              <Pressable key={i} disabled={reveal} onPress={() => { setSel(i); sfx(o.ok ? "ok" : "bad"); buzz(o.ok ? "ok" : "bad"); if (o.ok) setRight((r) => r + 1); }}
                accessibilityRole="button" accessibilityState={{ disabled: reveal, selected: picked }} accessibilityLabel={`${String.fromCharCode(65 + i)}. ${M(o.o)}${good ? ". " + t("podRight") : ""}`}
                style={({ pressed }) => ({ minHeight: 60, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, borderColor: bc, backgroundColor: pressed ? th.surface2 : bg,
                  opacity: reveal && !good && !bad ? 0.55 : 1, boxShadow: reveal ? "none" : "0 2px 8px rgba(30,25,20,0.06)" })}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: good ? th.kesk : bad ? th.sor : alpha(lc, 0.14) }}>
                  {good ? <Icon.check size={16} /> : bad ? <Icon.x size={14} color="#fff" /> : <Text style={{ fontFamily: F.bodyHeavy, fontSize: 14, color: th.ink }}>{String.fromCharCode(65 + i)}</Text>}
                </View>
                <Text style={{ flex: 1, fontFamily: F.bodySemi, fontSize: 17, lineHeight: 23, color: th.ink }}>{M(o.o)}</Text>
              </Pressable>);
          })}
          </View>
          {sel != null ? (
            <View accessibilityLiveRegion="polite" style={{ gap: 12, padding: 14, borderRadius: 18, backgroundColor: quiz[qi].opts[sel].ok ? alpha(th.kesk, 0.12) : alpha(th.sor, 0.1) }}>
              <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: quiz[qi].opts[sel].ok ? th.keskDeep : th.sor }}>
                {quiz[qi].opts[sel].ok ? t("podRight") : `${t("correctIs")} ${M(quiz[qi].opts.find((x) => x.ok)!.o)}`}
              </Text>
              <Btn title={t("cont")} onPress={() => { setSel(null); if (qi + 1 >= quiz.length) setPhase("puzzle"); else setQi(qi + 1); }} />
            </View>) : null}
        </ScrollView>
      ) : phase === "puzzle" ? (
        <PodPuzzle e={e} color={lc} onDone={(r, n) => finish(r, n)} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 18, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center", alignItems: "stretch" }}>
          <View style={{ alignItems: "center", gap: 10, paddingTop: 16 }}>
            <Avatar name={e ? hostOf(e.course) : "Juji"} size={96} />
            <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 30, color: th.ink, textAlign: "center" }}>{t("podDone")}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {quiz.map((_, k) => <View key={k} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: k < right ? th.kesk : th.line }} />)}
            </View>
            <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, color: th.muted }}>{t("podScore", { r: right, n: quiz.length })} · +{gained} XP</Text>
            {puz[1] ? <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, color: th.muted }}>{t("puzScore", { r: puz[0], n: puz[1] })}</Text> : null}
          </View>
          {next ? (
            <Pressable onPress={() => router.replace({ pathname: "/episode", params: { id: next.id } })} accessibilityRole="button" accessibilityLabel={`${t("podNext")}: ${titleOf(next, sc)}`}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: 20, borderWidth: 1, borderColor: th.line, backgroundColor: th.surface, opacity: pressed ? 0.88 : 1, boxShadow: "0 4px 16px rgba(30,25,20,0.08)" })}>
              <PodCover e={next} w={72} h={72} r={14} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, letterSpacing: 0.6, color: th.muted }}>{t("podNext").toUpperCase()}</Text>
                <Text numberOfLines={2} style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 24, color: th.ink }}>{titleOf(next, sc)}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{M(next.name)}</Text>
              </View>
              <View importantForAccessibility="no" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: shade(levelCol(next.lvl, th), 0.8), alignItems: "center", justifyContent: "center" }}><View style={{ marginLeft: 2 }}><Icon.play size={18} /></View></View>
            </Pressable>) : null}
          <Btn title={t("contOn")} onPress={close} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
