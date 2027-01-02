/** Grammar lesson screens, built from the same pieces as every other lesson: label, question, mascot bubble, word tiles, answer rows. */
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import Animated, { FadeInUp, LinearTransition, SlideInDown, ZoomIn } from "react-native-reanimated";
import { audioFor, hasAudio, playClip, recorded, speak, sfx, stopVoice } from "@/lib/audio";
import { KONU } from "@/content/audioMap_konu";
import { ASK, BOARD, CORE, DERS, FILM, IRREG, QE, ruleEx, ruleText, TRAPS, type Beat, type Gr } from "@/lib/gram";
import { examples, unitRuleName, unitRuleText, isUnitRule, type Shown } from "@/lib/gram/unit";
import type { SentRow } from "@/lib/course";
import { locale, M, t } from "@/lib/i18n";
import { isRtl, latSub } from "@/lib/script";
import { Diamond, KilimRule } from "./art";
import { JujiSays, Kind, Opt, Q } from "./Ex";
import { buzz } from "./haptics";
import { Icon } from "./icons";
import { Btn, Spk } from "./kit";
import { speakerFor } from "./Speaker";
import { F, shade, TS, useTheme } from "./theme";

/** Text with <b>…</b> marks. */
export function Rich({ s, size = TS.md, color }: { s: string; size?: number; color?: string }) {
  const th = useTheme(); const c = color ?? th.ink;
  return <Text style={{ fontFamily: F.bodySemi, fontSize: size, lineHeight: Math.round(size * 1.45), color: c }}>{s.split(/<\/?b>/).map((x, i) => (i % 2 ? <Text key={i} style={{ fontFamily: F.bodyHeavy }}>{x}</Text> : x))}</Text>;
}

/** The sentence on the two answer lines, in the app's navy and gold word tiles; they slide, drop in and change. */
function Tiles({ list, rtl, still }: { list: string[]; rtl?: boolean; still?: boolean }) {
  const th = useTheme();
  return (
    <View style={{ minHeight: still ? 66 : 124, flexDirection: rtl ? "row-reverse" : "row", flexWrap: "wrap", alignContent: "flex-start", gap: 8, paddingVertical: 10 }}>
      {still ? null : <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 64, height: 1.5, backgroundColor: th.line2 }} />}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 2, height: 1.5, backgroundColor: th.line2 }} />
      {list.map((x) => {
        const [k, w, c = ""] = x.split("|"); const pst = c.includes("pst"), hl = c.includes("hl"), bad = c === "bad", tm = c === "tm";
        const bg = pst ? th.sor : hl ? th.zer : tm ? th.surface : th.tile, rim = pst ? th.sor : tm ? th.line2 : th.tileRim, edge = pst ? shade(th.sor, 0.7) : tm ? th.line2 : th.tileEdge;
        return (
          <Animated.View key={k} layout={LinearTransition.duration(360)} entering={FadeInUp.duration(300)}
            style={{ minHeight: 46, justifyContent: "center", paddingVertical: 7, paddingHorizontal: 13, borderRadius: 10, borderTopLeftRadius: 3, borderWidth: 2, borderBottomWidth: 5, borderColor: rim, borderBottomColor: edge, backgroundColor: bg, opacity: bad ? 0.55 : 1 }}>
            <Animated.Text key={w} entering={ZoomIn.duration(240)} style={{ fontFamily: F.serif, fontSize: 20, color: pst ? "#fff" : hl ? th.ctaInk : tm ? th.ink : th.tileInk, textDecorationLine: bad ? "line-through" : "none" }}>{w}</Animated.Text>
          </Animated.View>);
      })}
    </View>
  );
}
const plain = (s: string) => s.replace(/<\/?b>/g, "");
const KEY = Object.fromEntries(Object.entries(ASK).map(([k, v]) => [v, k]));
/** Piko reads a Turkish question, then the English sentence follows when there is one. */
export function sayAsk(q: string, then?: string) {
  const next = () => { if (then && recorded(then)) speak(then); };
  if (locale() !== "tr" || !playClip(KONU[KEY[plain(q)]], () => {}, () => setTimeout(next, 200))) next();
}
/** Short instructions are read once in a while, not before every single exercise. */
const lastSaid: Record<string, number> = {};
/** The same blue square as the speaker button, for play, pause and back. */
function Square({ label, onPress, off, children }: { label: string; onPress: () => void; off?: boolean; children: React.ReactNode }) {
  const th = useTheme();
  return <Pressable onPress={onPress} disabled={off} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off }}
    style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 13, borderTopLeftRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: off ? th.locked : th.sky, borderBottomWidth: pressed ? 0 : 3, borderColor: off ? th.line2 : shade(th.sky, 0.66), marginTop: pressed ? 3 : 0 })}>{children}</Pressable>;
}

/** Quling explains the rule at the board: Turkish voice, moving word tiles, captions. */
const INTRO: Beat = { a: "q19", c: ASK.q19, b: ["t|geçmiş zaman|tm"] };
export function Film({ n, intro, onEnd }: { n: number; intro?: boolean; onEnd?: () => void }) {
  const th = useTheme(); const B = useMemo(() => (intro ? [INTRO, ...FILM[n]] : FILM[n]), [n, intro]);
  const [i, setI] = useState(-1); const [tiles, setTiles] = useState<string[]>(B[0].b); const [on, setOn] = useState(false); const [ended, setEnded] = useState(false); const [beak, setBeak] = useState(false);
  /** Prediction stop: the film waits until the learner guesses. Guessing first makes the rule stick, so a wrong guess is fine. */
  const [guess, setGuess] = useState<number | null>(null);
  const run = useRef(0); const end = useRef(onEnd); useEffect(() => { end.current = onEnd; });
  useEffect(() => () => { run.current++; stopVoice(); }, []);
  const stop = () => { run.current++; stopVoice(); setOn(false); setBeak(false); };
  const play = (from: number) => {
    const me = ++run.current; setOn(true); setEnded(false);
    const step = (j: number) => {
      if (me !== run.current) return;
      if (j >= B.length) { setOn(false); setBeak(false); setEnded(true); sfx("ok"); end.current?.(); if (n < 2) setTimeout(() => { if (me === run.current) sayAsk("Hazırsan sıra sende!"); }, 550); return; }
      const b = B[j]; let k = 0, flip = false; setI(j); setTiles(b.b); setGuess(null);
      if (b.ask) { setOn(false); setBeak(false); sayAsk(b.ask); return; }
      const tick = (p: number) => { if (me !== run.current) return; while (b.m && k < b.m.length && p >= b.m[k][0]) setTiles(b.m[k++][1]); if (b.a) { flip = !flip; setBeak(flip); } };
      const fin = () => { if (me !== run.current) return; setBeak(false); while (b.m && k < b.m.length) setTiles(b.m[k++][1]); setTimeout(() => step(j + 1), b.a ? 260 : 520); };
      let heard = false;
      if (playClip(b.a ? KONU[b.a] : audioFor(b.say!), (p) => { if (p > 0) heard = true; tick(p); }, fin)) { setTimeout(() => { if (!heard && me === run.current) { stopVoice(); read(); } }, 2500); return; }
      read();
      function read() {
      // no sound (voice off or blocked): the captions carry the lesson at reading speed
      const ms = 1100 + b.c.length * 55, t0 = Date.now();
      const id = setInterval(() => { if (me !== run.current) return clearInterval(id); const p = (Date.now() - t0) / ms; tick(p); if (p >= 1) { clearInterval(id); fin(); } }, 120);
      }
    };
    step(from);
  };
  const back = () => { let j = Math.max(0, i - 1); while (j > 0 && !B[j].a) j--; const was = on; setGuess(null); stop(); setEnded(false); setI(j); setTiles(B[j].b); if (was) play(j); };
  const q = i >= 0 && B[i].ask ? B[i] : null;
  const pickGuess = (n2: number) => {
    if (!q || guess != null) return; const ok = n2 === q.ok; setGuess(n2); buzz(ok ? "ok" : "select"); sfx(ok ? "ok" : "tap");
    setTiles(q.b.map((x) => (x.startsWith("v|") ? `v|${q.o![q.ok!]}|hl` : x)));
    const me = run.current; setTimeout(() => { if (me === run.current) play(i + 1); }, ok ? 900 : 1900);
  };
  const label = on ? "Duraklat" : ended ? "Yeniden dinle" : "Devam et";
  useEffect(() => { const tm = setTimeout(() => play(0), 450); return () => clearTimeout(tm); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- starts by itself, like every listening exercise
  const say = i < 0 ? "Dinle ve kelimelere bak." : ended ? "Hazırsan sıra sende!" : q ? (guess == null ? q.ask! : guess === q.ok ? "Evet, tam öyle!" : `Çoğu kişi böyle düşünür. Doğrusu: ${q.o![q.ok!]}`) : B[i].c;
  return (
    <View style={{ gap: 14 }}>
      <JujiSays text={say} voice={false} mood={beak || ended ? "excited" : "idle"} lead={q ? null : <Square label={label} onPress={() => { if (on) stop(); else play(ended ? 0 : Math.max(0, i)); }}>{on ? <Icon.pause size={19} /> : <Icon.play size={19} />}</Square>} />
      <Tiles list={tiles} />
      {q ? <View style={{ gap: 10 }}>{q.o!.map((o, j) => <Opt key={o} label={o} idx={j} ku state={guess == null ? "" : j === q.ok ? "right" : j === guess ? "wrong" : ""} onPress={() => pickGuess(j)} />)}</View>
        : <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Square label="Bir önceki adım" onPress={back} off={i <= 0}><View style={{ transform: [{ rotate: "180deg" }] }}><Icon.next size={19} color={i <= 0 ? th.lockedDeep : "#fff"} /></View></Square>
          <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-between" }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: B.length, now: i + 1 }}>{B.map((_, j) => <Diamond key={j} size={10} filled={j <= i} color={j <= i ? th.weave : th.line2} stroke={1.4} />)}</View>
        </View>}
    </View>
  );
}

const cap = (s: string) => (s[0] === "i" ? "İ" : s[0].toUpperCase()) + s.slice(1);
/** The learner flips the sentence between today and yesterday and watches which word carries the past. */
export function Board({ n }: { n: number }) {
  const th = useTheme(); const d = DERS[n]; const [v, setV] = useState(0); const [on, setOn] = useState(false);
  const [b, p, o, to, tr] = BOARD[v]; let w: string[], m: string;
  if (d.kind === "+") { w = on ? ["s|I", `v|${p}|pst`, `o|${o}`, "t|yesterday|tm"] : ["s|I", `v|${b}`, `o|${o}`, "t|every day|tm"]; m = on ? `Dün ${to} ${tr[1]}.` : `Her gün ${to} ${tr[0]}.`; }
  else if (d.kind === "-") { w = on ? ["s|I", "d|didn’t|pst", `v|${b}|hl`, `o|${o}`] : ["s|I", `v|${p}|pst`, `o|${o}`]; m = on ? `${to} ${tr[2]}.` : `${to} ${tr[1]}.`; }
  else { w = on ? ["d|Did|pst", "s|you", `v|${b}|hl`, `o|${o}?`] : ["s|You", `v|${p}|pst`, `o|${o}`]; m = on ? `${to} ${tr[3]}?` : `${to} ${tr[3].split(" ")[0]}.`; }
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", gap: 8 }} accessibilityRole="tablist">
        {BOARD.map((x, i) => { const sel = i === v; return (
          <Pressable key={x[0]} onPress={() => { sfx("tap"); buzz("select"); setV(i); if (recorded(x[0])) speak(x[0]); }} accessibilityRole="tab" accessibilityState={{ selected: sel }} hitSlop={4}
            style={{ minHeight: 42, paddingHorizontal: 15, justifyContent: "center", borderRadius: 21, borderWidth: 1.5, borderColor: sel ? th.ink : th.line2, backgroundColor: sel ? th.ink : th.surface }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: sel ? th.bg : th.ink }}>{x[0]}</Text></Pressable>); })}
      </View>
      {d.kind === "+" ? <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.muted, marginTop: -4 }}>{p.endsWith("ed") ? "Düzenli fiil: sonuna -ed gelir." : "Düzensiz fiil: kelime değişir."}</Text> : null}
      <JujiSays text={cap(m)} voice={false} mood={on ? "excited" : "idle"} />
      <Tiles list={w} />
      <Btn title={on ? "Geri al" : d.btn} kind={on ? "ghost" : "sky"} onPress={() => { const x = d.kind === "+" ? p : "did"; setOn(!on); if (!on && recorded(x)) speak(x); }} />
    </View>
  );
}
/** The typical slip next to the right sentence, as two answer rows. */
function Slip({ no, yes, why }: { no: string; yes: string; why: string }) {
  const th = useTheme();
  const row = (s: string, ok: boolean) => (
    <View style={{ minHeight: 54, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 2, borderColor: ok ? th.kesk : th.sor, backgroundColor: ok ? th.keskSoft : th.sorSoft }}>
      {ok ? <Icon.check size={18} color={th.keskDeep} /> : <Icon.x size={15} color={th.sorDeep} />}
      <Text style={{ flex: 1, fontFamily: F.serif, fontSize: 20, lineHeight: 26, color: th.ink }}>{s}</Text>
      {ok && recorded(s) ? <Spk text={s} size={38} /> : null}
    </View>);
  return <View style={{ gap: 9 }}>{row(no, false)}{row(yes, true)}<Rich s={why} size={TS.sm} color={th.muted} /></View>;
}
/** The most used irregular verbs; a tap reads both forms. */
function Irregular() {
  const th = useTheme(); const list = IRREG.filter(([a, b]) => recorded(a) && recorded(b));
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 8, borderBottomWidth: 1.5, borderColor: th.sor }}>
        <Diamond size={9} color={th.sor} /><Text accessibilityRole="header" style={{ flex: 1, fontFamily: F.italicBold, fontSize: TS.lg, color: th.ink }}>Düzensiz fiiller<Text style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{"  "}Dokun, dinle</Text></Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {list.map(([a, b, m]) => (
          <Pressable key={a} accessibilityRole="button" accessibilityLabel={`${a}, ${b}, ${m}`} onPress={() => { buzz("tap"); if (!playClip(audioFor(a), () => {}, () => speak(b))) speak(b); }}
            style={({ pressed }) => ({ flexGrow: 1, flexBasis: "46%", paddingVertical: 10, paddingHorizontal: 12, gap: 4, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: pressed ? 1.5 : 4, marginTop: pressed ? 2.5 : 0, borderColor: th.line2, backgroundColor: pressed ? th.surface2 : th.surface })}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
              <Text style={{ fontFamily: F.serif, fontSize: 19, lineHeight: 26, color: th.ink }}>{a}</Text>
              <Icon.next size={13} color={th.muted} />
              <View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 8, borderTopLeftRadius: 3, backgroundColor: th.sor, borderBottomWidth: 3, borderColor: shade(th.sor, 0.7) }}><Text style={{ fontFamily: F.serif, fontSize: 19, lineHeight: 26, color: "#fff" }}>{b}</Text></View>
            </View>
            <Text style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{m}</Text>
          </Pressable>))}
      </View>
    </View>
  );
}
/** Everything about one rule, for the rules screen. */
export function RuleBody({ k }: { k: string }) {
  const th = useTheme(); const i = CORE.indexOf(k); const T = TRAPS[k];
  if (isUnitRule(k)) return <UnitRuleBody k={k} />;
  if (i < 0) return <View style={{ gap: 16 }}><JujiSays text="" voice={false}><Rich s={T.why} /></JujiSays><Slip no={T.wrong} yes={T.right} why={T.tr} /></View>;
  return (
    <View style={{ gap: 24 }}>
      <Film n={i} /><Board n={i} />{i === 0 ? <Irregular /> : null}<Slip no={DERS[i].no} yes={DERS[i].yes} why={DERS[i].why} />
      <View>{DERS[i].say.filter(([e]) => recorded(e)).map(([e, m], j) => (
        <View key={e} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingVertical: 8, borderTopWidth: j ? 1 : 0, borderColor: th.line }}>
          <Spk text={e} size={38} /><View style={{ flex: 1 }}><Text style={{ fontFamily: F.serif, fontSize: TS.lg, lineHeight: 25, color: th.ink }}>{e}</Text><Text style={{ fontFamily: F.body, color: th.muted }}>{m}</Text></View>
        </View>))}</View>
    </View>);
}

/** The unit guide: a topic shown by its sentence, the word that carries the past on the same red tile as in the film. */
const SHOW = [["I", "*went", "home."], ["I", "*didn’t", "go home."], ["*Did", "you go home?"]];
export function TopicCard({ n, done, onPress }: { n: number; done: boolean; onPress: () => void }) {
  const th = useTheme(); const ex = SHOW[n].join(" ").replace("*", "");
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${DERS[n].t}. ${ex}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 82, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: pressed ? 1.5 : 4, marginTop: pressed ? 2.5 : 0, borderColor: th.line2, backgroundColor: pressed ? th.surface2 : th.surface })}>
      <View style={{ width: 42, height: 42, borderRadius: 13, borderTopLeftRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: th.sky, borderBottomWidth: 3, borderColor: shade(th.sky, 0.66) }}><Icon.play size={18} color="#fff" /></View>
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 }}>
          {SHOW[n].map((w) => w[0] === "*"
            ? <View key={w} style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 8, borderTopLeftRadius: 3, backgroundColor: th.sor, borderBottomWidth: 3, borderColor: shade(th.sor, 0.7) }}><Text style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 27, color: "#fff" }}>{w.slice(1)}</Text></View>
            : <Text key={w} style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 27, color: th.ink }}>{w}</Text>)}
        </View>
        <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.muted }}>{DERS[n].t}</Text>
      </View>
      {done ? <Icon.check size={20} color={th.keskDeep} /> : null}
    </Pressable>
  );
}
/** A guide note: its key word sits on a gold word tile (tap to hear it when there is a recording), the explanation below. */
export function TipTile({ k, text }: { k: string; text: string }) {
  const th = useTheme(); const snd = recorded(k);
  return (
    <View style={{ gap: 8, alignItems: "flex-start" }}>
      <Pressable disabled={!snd} onPress={() => speak(k)} accessibilityRole={snd ? "button" : "text"} accessibilityLabel={k}
        style={({ pressed }) => ({ maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 9, minHeight: 44, paddingVertical: 7, paddingHorizontal: 13, borderRadius: 10, borderTopLeftRadius: 3, borderWidth: 2, borderBottomWidth: pressed ? 2 : 5, marginTop: pressed ? 3 : 0, borderColor: th.tileRim, borderBottomColor: th.tileEdge, backgroundColor: th.tile })}>
        <Text style={{ flexShrink: 1, fontFamily: F.serif, fontSize: 19, lineHeight: 26, color: th.tileInk }}>{k}</Text>
        {snd ? <Icon.spk size={17} color={th.tileInk} /> : null}
      </Pressable>
      <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, lineHeight: 24, color: th.ink, textAlign: "left", writingDirection: "ltr" }}>{"\u200e" + text}</Text>{/* LRM: a note that opens with an Arabic-script word still reads left to right */}
    </View>
  );
}

/** A course sentence on word tiles: the words that carry the rule are red. */
const tilesOf = (x: Shown, hide = false) => x.s[0].split(" ").map((w, i) => `${i}|${hide && x.hot.includes(i) ? "…" : w}${x.hot.includes(i) ? "|pst" : ""}`);
function SentTiles({ x }: { x: Shown }) {
  const th = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <Tiles list={tilesOf(x)} rtl={isRtl()} still />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {hasAudio(x.s[0]) ? <Spk text={x.s[0]} size={42} /> : null}
        <View style={{ flex: 1 }}>{latSub(x.s[0]) ? <Text style={{ fontFamily: F.italic, fontSize: 15, color: th.muted }}>{latSub(x.s[0])}</Text> : null}<Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, lineHeight: 23, color: th.ink }}>{M(x.s[1])}</Text></View>
      </View>
    </View>
  );
}
function UnitRuleBody({ k }: { k: string }) {
  return <View style={{ gap: 20 }}><JujiSays text="" voice={false}><Rich s={"\u200e" + unitRuleText(k)} /></JujiSays>{examples(k).map((x) => <SentTiles key={x.s[0]} x={x} />)}</View>;
}
/** One rule of the unit: Quling says it in a sentence or two, a sentence of the unit shows it. */
export function RuleStep({ k, ex }: { k: string; ex: Shown | null }) {
  const th = useTheme();
  useEffect(() => { const tm = setTimeout(() => { if (ex) speak(ex.s[0]); }, 500); return () => { clearTimeout(tm); stopVoice(); }; }, [ex]);
  return (<>
    <Kind icon={<Icon.book size={17} color={th.keskDeep} />} label={t("ruleStop")} />
    <Q>{"\u200e" + unitRuleName(k)}</Q>
    <JujiSays text="" voice={false} mood="excited"><Rich s={"\u200e" + unitRuleText(k)} /></JujiSays>
    {ex ? <SentTiles x={ex} /> : null}
  </>);
}
/** Warm-up of a rule stop: pick what belongs in the gap before anything is explained. Never scored. */
export function GuessStep({ e, onPick }: { e: { s: SentRow; hot: number[]; opts: string[]; ans: string }; onPick: () => void }) {
  const th = useTheme(); const [sel, setSel] = useState<string | null>(null); const hit = sel === e.ans;
  return (<>
    <Kind icon={<Icon.bolt size={18} color={th.keskDeep} />} label={M("Isınma: sadece tahmin et|Warm-up: just guess|Aufwärmen: einfach raten")} />
    <JujiSays text={M(e.s[1])} voice={false} mood={sel ? "excited" : "idle"}><Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 20, color: th.muted }}>{M(sel == null ? "Bilmesen de olur, tahmin et!|No worries if you don’t know, just guess!|Macht nichts, wenn du es nicht weißt: rate!" : hit ? "Evet, tam o! Şimdi nedenine bakalım.|Yes, that’s it! Now let’s see why.|Ja, genau! Jetzt schauen wir, warum." : "Güzel tahmin. Doğrusu kırmızıda, şimdi nedenine bakalım.|Good guess. The answer is in red. Let’s see why.|Gut geraten. Die Lösung ist rot. Schauen wir, warum.")}</Text></JujiSays>
    <Tiles list={tilesOf({ s: e.s, hot: e.hot }, sel == null)} rtl={isRtl()} still />
    <View style={{ gap: 10 }}>{e.opts.map((o, i) => <Opt key={o} label={o} idx={i} ku state={sel == null ? "" : o === e.ans ? "right" : o === sel ? "wrong" : ""} onPress={() => { if (sel != null) return; setSel(o); buzz("select"); sfx(o === e.ans ? "ok" : "tap"); setTimeout(() => speak(e.s[0]), 400); onPick(); }} />)}</View>
  </>);
}

/* ---------- lesson steps ---------- */
/** Warm-up before the explanation: a guess, never a test. One tap shows the answer; nothing is scored and nothing turns into an error. */
export function WarmStep({ text, at, why, first, onPick }: { text: string; at: number; why: string; first: boolean; onPick: () => void }) {
  const th = useTheme(); const [sel, setSel] = useState<number | null>(null); const words = text.split(" "), q = "Geçmişi hangi kelime gösteriyor?";
  const read = () => { if (first) { if (!playClip(KONU.q18, () => {}, () => setTimeout(() => sayAsk(q, text), 200))) sayAsk(q, text); } else sayAsk(q, text); };
  useEffect(() => { const tm = setTimeout(read, 300); return () => { clearTimeout(tm); stopVoice(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps -- reads once when the step opens
  const pick = (i: number) => { if (sel != null) return; setSel(i); buzz("select"); sfx(i === at ? "ok" : "tap"); setTimeout(() => speak(text), i === at ? 450 : 150); onPick(); };
  return (<>
    <Kind icon={<Icon.bolt size={18} color={th.keskDeep} />} label="Isınma: sadece tahmin et" />
    <Q>{q}</Q>
    <JujiSays text="" voice={false} mood={sel == null ? "idle" : "excited"} lead={<Square label="Yeniden dinle" onPress={() => (sel == null ? sayAsk(q, text) : speak(text))}><Icon.spk size={21} /></Square>}>
      <Rich s={sel == null ? (first ? "Bilmesen de olur, tahmin et!" : "Bir tane daha.") : `${sel === at ? "Evet, tam o!" : "Güzel tahmin. Aradığımız:"} ${why.split(". ")[0]}.`} />
    </JujiSays>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {words.map((w, i) => { const hit = sel != null && i === at; return (
        <Pressable key={i} disabled={sel != null} onPress={() => pick(i)} accessibilityRole="button" accessibilityLabel={w} accessibilityState={{ selected: sel === i, disabled: sel != null }}
          style={({ pressed }) => ({ minHeight: 48, justifyContent: "center", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, borderTopLeftRadius: 3, borderWidth: 2, borderBottomWidth: pressed ? 2 : 5, marginTop: pressed ? 3 : 0, borderColor: hit ? th.sor : th.tileRim, borderBottomColor: hit ? shade(th.sor, 0.7) : th.tileEdge, backgroundColor: hit ? th.sor : th.tile, opacity: sel != null && !hit ? 0.6 : 1 })}><Text style={{ fontFamily: F.serif, fontSize: 20, color: hit ? "#fff" : th.tileInk }}>{w}</Text></Pressable>); })}
    </View>
  </>);
}
export function FilmStep({ n, intro, onEnd }: { n: number; intro?: boolean; onEnd: () => void }) {
  const th = useTheme();
  return (<><Kind icon={<Icon.ear size={18} color={th.keskDeep} />} label="Dinle ve gör" /><Q>{DERS[n].t}</Q><Film n={n} intro={intro} onEnd={onEnd} /></>);
}
export function BoardStep({ n }: { n: number }) {
  const th = useTheme(); const d = DERS[n];
  useEffect(() => { const tm = setTimeout(() => sayAsk(["Bugünü düne çevir", "Olumsuza çevir", "Soruya çevir"][n]), 300); return () => { clearTimeout(tm); stopVoice(); }; }, [n]);
  return (<><Kind icon={<Icon.bolt size={18} color={th.keskDeep} />} label="Dokun ve değiştir" /><Q>{d.kind === "+" ? "Bugünü düne çevir" : d.kind === "-" ? "Olumsuza çevir" : "Soruya çevir"}</Q><Board n={n} /><Slip no={d.no} yes={d.yes} why={d.why} /></>);
}

const LABEL: Record<Gr["k"], string> = { gap: "Boşluğu doldur|Fill in the blank|Fülle die Lücke", err: "Yanlışı bul", write: "Cümleyi değiştir", build: "İngilizceye çevir", fix: "Yanlışı düzelt", find: "Kelimeyi bul", rule: "Kuralı hatırla" };
/** One typed grammar exercise. After the first miss the reason appears in the footer and the learner repairs the answer. */
export function GrEx({ e, locked, hint, onChange, onSubmit }: { e: Gr; locked: boolean; hint: string | null; onChange: (v: string | null) => void; onSubmit: () => void }) {
  const th = useTheme(); const who = useMemo(() => speakerFor(e.full), [e.full]);
  const [v, setV] = useState(""); const [g, setG] = useState<string[]>(() => (e.gaps ?? []).map(() => "")); const [sel, setSel] = useState<number | null>(null); const [fixed, setFixed] = useState("");
  const refs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]); const words = useMemo(() => (e.text ?? "").split(" "), [e.text]);
  const set = (x: string) => { setV(x); onChange(x.trim() ? x : null); };
  const setGap = (i: number, x: string) => { const y = g.map((q, j) => (j === i ? x : q)); setG(y); onChange(y.every((q) => q.trim()) ? y.join("\u0001") : null); };
  const pickWord = (i: number) => { if (locked) return; sfx("tap"); buzz("select"); setSel(i); const w = i < 0 ? "" : words[i].replace(/[.,!?]/g, ""); if (recorded(w)) speak(w); else stopVoice(); setFixed(""); onChange(e.k === "find" ? String(i) : i === -1 ? "-1" : null); };
  const ask = e.k === "find" ? "Geçmişi hangi kelime gösteriyor?" : e.k === "err" ? "Hangi kelime yanlış?" : e.k === "rule" ? "did varsa fiilin hangi hâli gelir?" : e.k === "write" ? plain(e.ask!) : e.k === "fix" ? "Bu cümlenin doğrusu ne?" : "";
  const read = () => sayAsk(ask, e.k === "find" ? e.full : e.k === "write" ? e.text : undefined);
  useEffect(() => {
    const tm = setTimeout(() => {
      if (ask) return read();
      const fresh = Date.now() - (lastSaid[e.k] ?? 0) > 6e5; if (fresh) lastSaid[e.k] = Date.now();
      if (fresh) sayAsk(M(LABEL[e.k]), e.hear ? e.full : undefined); else if (e.hear) speak(e.full);
    }, 300);
    return () => { clearTimeout(tm); stopVoice(); };
  }, []);
  const inp: TextInputProps = { editable: !locked, autoCapitalize: "none", autoCorrect: false, spellCheck: false, autoComplete: "off", placeholderTextColor: th.faint, returnKeyType: "done", submitBehavior: "submit" };
  const bad = !!hint && !locked;
  const box = { borderRadius: 14, borderTopLeftRadius: 4, borderWidth: bad ? 2 : 1.5, borderColor: bad ? th.zer : th.line2, backgroundColor: th.surface, color: th.ink, fontFamily: F.serif, fontSize: 22 } as const;
  const head = e.head && !/^(İpucu|Şimdi|Aynı|Üçü|Bir )/.test(e.head) ? e.head : M(LABEL[e.k]);
  const wordTiles = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {words.map((w, i) => { const s = sel === i; return <Pressable key={i} onPress={() => pickWord(i)} accessibilityRole="button" accessibilityLabel={w} accessibilityState={{ selected: s }}
        style={({ pressed }) => ({ minHeight: 48, justifyContent: "center", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, borderTopLeftRadius: 3, borderWidth: 2, borderBottomWidth: pressed ? 2 : 5, marginTop: pressed ? 3 : 0, borderColor: th.tileRim, borderBottomColor: th.tileEdge, backgroundColor: s ? th.zer : th.tile })}><Text style={{ fontFamily: F.serif, fontSize: 20, color: s ? th.ctaInk : th.tileInk }}>{w}</Text></Pressable>; })}
    </View>);
  return (<>
    <Kind icon={e.k === "find" || e.k === "err" ? <Icon.target size={17} color={th.keskDeep} /> : <Icon.chat size={18} color={th.keskDeep} />} label={head} />
    {ask ? <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><View style={{ flex: 1 }}><Q>{ask}</Q></View><Square label={`Dinle: ${ask}`} onPress={read}><Icon.spk size={21} /></Square></View> : null}

    {e.k === "build" ? <JujiSays text={e.tr!} voice={false} who={who}>{e.help ? <Rich s={e.help} size={TS.sm} color={th.muted} /> : null}</JujiSays> : null}
    {e.k === "write" ? <JujiSays text={e.text!} voice={recorded(e.text!)} who={who} /> : null}
    {e.k === "fix" ? <JujiSays text="" voice={false} who={who}><Text style={{ fontFamily: F.serif, fontSize: 22, lineHeight: 30, color: th.ink, textDecorationLine: "underline", textDecorationStyle: "wavy", textDecorationColor: th.sor }}>{e.text}</Text><Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.muted }}>{e.tr}</Text></JujiSays> : null}
    {e.k === "rule" ? <Slip no="Did you went home?" yes="Did you go home?" why="" /> : null}

    {e.k === "gap" ? <View style={{ gap: 14 }}>
      {e.hear ? <View style={{ flexDirection: "row", justifyContent: "center", gap: 14, paddingVertical: 6 }}><Spk text={e.full} size={76} /><Spk text={e.full} slow size={56} /></View> : e.tr ? <Text style={{ fontFamily: F.bodySemi, fontSize: 18, color: th.muted }}>{e.tr}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 7, rowGap: 8 }}>
        {(() => { let gi = -1; const big = { fontFamily: F.serif, fontSize: 27, lineHeight: 40, color: th.ink } as const; return words.map((w, j) => { if (!w.includes("___")) return <Text key={j} style={big}>{w}</Text>; const i = ++gi, tail = w.replace("___", "");
          return <View key={j} style={{ flexDirection: "row", alignItems: "center" }}><TextInput {...inp} ref={(r) => { refs.current[i] = r; }} value={g[i]} onChangeText={(x) => setGap(i, x)} onSubmitEditing={() => (i < g.length - 1 ? refs.current[i + 1]?.focus() : onSubmit())} accessibilityLabel={`${M("Boşluk|Blank|Lücke")} ${i + 1}`}
            style={{ width: Math.max(96, (e.gaps![i].length + 1) * 16), height: 46, padding: 0, textAlign: "center", fontFamily: F.serif, fontSize: 26, color: th.skyDeep, borderBottomWidth: 3, borderColor: bad ? th.zer : th.sky, backgroundColor: th.skySoft, borderTopLeftRadius: 8, borderTopRightRadius: 8 }} /><Text style={big}>{tail}</Text></View>; }); })()}
      </View>
      {e.cue && e.cue !== "soru" ? <View style={{ flexDirection: "row" }}><View style={{ paddingVertical: 7, paddingHorizontal: 14, borderRadius: 10, borderTopLeftRadius: 3, borderWidth: 2, borderColor: th.tileRim, backgroundColor: th.tile }}><Text style={{ fontFamily: F.serif, fontSize: 19, color: th.tileInk }}>{e.cue}</Text></View></View> : null}
    </View> : null}

    {e.k === "find" || e.k === "err" ? wordTiles : null}
    {e.k === "err" ? <>
      {sel != null && sel >= 0 ? <TextInput {...inp} autoFocus value={fixed} onChangeText={(x) => { setFixed(x); onChange(x.trim() ? `${sel}\u0001${x}` : null); }} onSubmitEditing={onSubmit} placeholder={`${words[sel].replace(/[.,!?]/g, "")} yerine…`} accessibilityLabel="Doğrusu" style={{ ...box, height: 58, paddingHorizontal: 14 }} /> : null}
      <Opt label="Cümlede yanlış yok" idx={0} state={sel === -1 ? "sel" : ""} onPress={() => pickWord(-1)} />
    </> : null}
    {["fix", "write", "build", "rule"].includes(e.k) ? <TextInput {...inp} value={v} onChangeText={set} onSubmitEditing={onSubmit} multiline={e.k !== "rule"} placeholder={e.k === "rule" ? "… hâli" : t("typePh")} accessibilityLabel={t("answer")}
      style={{ ...box, minHeight: e.k === "rule" ? 58 : 110, padding: 14, textAlignVertical: "top" }} /> : null}
  </>);
}

/** First miss: the same panel as the verdict, in gold, with the reason; the answer stays on screen to be repaired. */
export function HintFooter({ e, hint, tip, bottom, children }: { e: Gr; hint: string; tip?: { s: string; big?: boolean } | null; bottom: number; children: React.ReactNode }) {
  const th = useTheme(); const [open, setOpen] = useState(false); const more = !tip && e.rule && ruleText(e.rule) !== hint;
  return (
    <Animated.View entering={SlideInDown.duration(220)} accessibilityRole="alert" style={{ padding: 16, paddingTop: 0, paddingBottom: 16 + bottom, gap: 12, backgroundColor: th.zerSoft }}>
      <KilimRule color={th.zer} h={10} lines={false} seed={hint.length} style={{ marginTop: 8, opacity: 0.6 }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center" }}><View style={{ position: "absolute", width: 30, height: 30, borderRadius: 7, transform: [{ rotate: "45deg" }], backgroundColor: th.zer }} /><View>{tip ? <Icon.bulb size={21} color={th.ctaInk} /> : <Icon.redo size={19} color={th.ctaInk} />}</View></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: F.display, fontSize: TS.xl - 2, lineHeight: 28, color: th.zerDeep }}>{M(tip ? "Tüyo|Hint|Tipp" : "Bir daha dene|Try again|Noch einmal")}</Text>
          {tip?.big ? <Text style={{ fontFamily: F.serif, fontSize: 21, lineHeight: 29, color: th.ink }}>{tip.s}</Text> : <Rich s={tip ? tip.s : open && e.rule ? ruleText(e.rule) : hint} size={TS.sm + 1} />}
          {open && !tip && e.rule ? <Text style={{ fontFamily: F.serif, fontSize: TS.lg, color: th.ink }}>{ruleEx(e.rule)}</Text> : null}
        </View>
      </View>
      {more && !open ? <Pressable onPress={() => setOpen(true)} accessibilityRole="button" hitSlop={8} style={{ minHeight: 30, justifyContent: "center", marginLeft: 54, marginTop: -8, alignSelf: "flex-start" }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, color: th.zerDeep, textDecorationLine: "underline" }}>{M("Kuralı göster|Show the rule|Regel zeigen")}</Text></Pressable> : null}
      {children}
    </Animated.View>);
}

/** Free writing: three sentences about the learner's own weekend; only past-tense slips are looked for. */
export function OwnStep({ onReady }: { onReady: (ok: boolean) => void }) {
  const th = useTheme(); const [v, setV] = useState(""); const [r, setR] = useState<ReturnType<typeof QE.free> | null>(null);
  const look = () => { const x = QE.free(v); setR(x); const good = x.length >= 3 && x.every((q) => q.ok) && x.some((q) => /n['’]t\b|not\b/i.test(q.s)); if (good) { sfx("ok"); buzz("ok"); } onReady(good); };
  useEffect(() => { const tm = setTimeout(() => sayAsk("Hafta sonu ne yaptın?"), 300); return () => { clearTimeout(tm); stopVoice(); }; }, []);
  const all = !!r?.length && r.every((q) => q.ok), neg = !!r?.some((q) => /n['’]t\b|not\b/i.test(q.s));
  return (<>
    <Kind icon={<Icon.pen size={17} color={th.keskDeep} />} label="Kendi cümlelerin" />
    <JujiSays text="Hafta sonu ne yaptın?" voice={false}><Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, lineHeight: 20, color: th.muted }}>En az üç cümle yaz. Biri olumsuz olsun: didn’t</Text></JujiSays>
    <TextInput value={v} onChangeText={setV} multiline placeholder="On Saturday I …" placeholderTextColor={th.faint} autoCorrect={false} spellCheck={false} accessibilityLabel="Hafta sonun"
      style={{ minHeight: 130, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderColor: th.line2, backgroundColor: th.surface, color: th.ink, fontFamily: F.serif, fontSize: 21, lineHeight: 29, textAlignVertical: "top" }} />
    <Btn title="Cümlelerime bak" kind="sky" disabled={!v.trim()} onPress={look} />
    {r?.map((q, i) => <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 2, borderColor: q.ok ? th.kesk : th.sor, backgroundColor: q.ok ? th.keskSoft : th.sorSoft }}>
      {q.ok ? <Icon.check size={18} color={th.keskDeep} /> : <Icon.x size={15} color={th.sorDeep} />}<View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: F.serif, fontSize: 19, color: th.ink }}>{q.s}</Text>{q.ok && /bulamadım/.test(q.msg) ? null : <Rich s={q.msg} size={TS.sm} />}</View></View>)}
    {r ? <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, lineHeight: 21, color: th.ink }}>{!all ? "Kırmızıları düzelt, yeniden bak." : r.length < 3 ? `${3 - r.length} cümle daha ekle.` : !neg ? "Bir de olumsuz cümle ekle: I didn’t …" : "Üç cümle tamam!"}</Text> : null}
    <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, lineHeight: 18, color: th.muted }}>Yalnızca geçmiş zaman hatalarına bakılır.</Text>
  </>);
}
