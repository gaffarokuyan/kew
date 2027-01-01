/** Grammar lesson UI: Quling's voiced film on a woven board, the touch board, and typed exercises. */
import { useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import Animated, { FadeIn, FadeInUp, LinearTransition, ZoomIn } from "react-native-reanimated";
import { audioFor, playClip, recorded, speak, sfx, stopVoice } from "@/lib/audio";
import { KONU } from "@/content/audioMap_konu";
import { BOARD, CORE, DERS, FILM, QE, ruleEx, ruleName, ruleText, TRAPS, type Gr } from "@/lib/gram";
import { Juji, KilimRule } from "./art";
import { buzz } from "./haptics";
import { Icon } from "./icons";
import { Spk } from "./kit";
import { F, shade, TS, useTheme } from "./theme";

/** Text with <b>…</b> marks. */
export function Rich({ s, size = TS.md, color }: { s: string; size?: number; color?: string }) {
  const th = useTheme(); const c = color ?? th.ink;
  return <Text style={{ fontFamily: F.bodySemi, fontSize: size, lineHeight: Math.round(size * 1.45), color: c }}>{s.split(/<\/?b>/).map((x, i) => (i % 2 ? <Text key={i} style={{ fontFamily: F.bodyHeavy }}>{x}</Text> : x))}</Text>;
}
const Head = ({ children }: { children: React.ReactNode }) => { const th = useTheme(); return <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 28, lineHeight: 33, color: th.ink, letterSpacing: -0.2 }}>{children}</Text>; };
const Tag = ({ icon, label }: { icon: React.ReactNode; label: string }) => { const th = useTheme(); return <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: -8 }}>{icon}<Text style={{ flex: 1, fontFamily: F.italicBold, fontSize: TS.md, color: th.keskDeep }}>{label}</Text></View>; };

/* ---------- word tiles that slide, drop in and change ---------- */
function Tiles({ list }: { list: string[] }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7, justifyContent: "center", alignItems: "center" }}>
      {list.map((x) => {
        const [k, w, c = ""] = x.split("|"); const pst = c.includes("pst"), hl = c.includes("hl"), bad = c === "bad", tm = c === "tm";
        const bg = pst ? "#C9363B" : hl ? th.zer : bad ? "#4F2C4A" : tm ? "transparent" : "#31407D";
        return (
          <Animated.View key={k} layout={LinearTransition.duration(380)} entering={FadeInUp.duration(320)}
            style={{ paddingVertical: 11, paddingHorizontal: tm ? 5 : 12, borderRadius: 11, borderTopLeftRadius: 3, backgroundColor: bg, borderBottomWidth: tm ? 0 : 4, borderColor: tm ? "transparent" : shade(bg.length === 7 ? bg : "#31407D", 0.68) }}>
            <Animated.Text key={w} entering={ZoomIn.duration(260)} style={{ fontFamily: F.serif, fontSize: 25, lineHeight: 30, color: hl ? th.ctaInk : tm ? "#FFD27A" : bad ? "#FF9EA1" : "#fff", textDecorationLine: bad ? "line-through" : "none" }}>{w}</Animated.Text>
          </Animated.View>);
      })}
    </View>
  );
}

/** Quling explains the rule at the board: Turkish voice, moving word tiles, captions. */
export function Film({ n, onEnd }: { n: number; onEnd?: () => void }) {
  const th = useTheme(); const B = FILM[n];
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
      if (j >= B.length) { setOn(false); setBeak(false); setEnded(true); sfx("ok"); end.current?.(); return; }
      const b = B[j]; let k = 0, flip = false; setI(j); setTiles(b.b); setGuess(null);
      if (b.ask) { setOn(false); setBeak(false); return; }
      const tick = (p: number) => { if (me !== run.current) return; while (b.m && k < b.m.length && p >= b.m[k][0]) setTiles(b.m[k++][1]); if (b.a) { flip = !flip; setBeak(flip); } };
      const fin = () => { if (me !== run.current) return; setBeak(false); while (b.m && k < b.m.length) setTiles(b.m[k++][1]); setTimeout(() => step(j + 1), b.a ? 260 : 520); };
      if (playClip(b.a ? KONU[b.a] : audioFor(b.say!), tick, fin)) return;
      // no sound (voice off or blocked): the captions carry the lesson at reading speed
      const ms = 1100 + b.c.length * 55, t0 = Date.now();
      const id = setInterval(() => { if (me !== run.current) return clearInterval(id); const p = (Date.now() - t0) / ms; tick(p); if (p >= 1) { clearInterval(id); fin(); } }, 120);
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
  const label = on ? "Duraklat" : ended ? "Yeniden izle" : i > 0 ? "Devam et" : "Dersi başlat";
  return (
    <View style={{ borderRadius: 18, borderTopLeftRadius: 5, backgroundColor: "#1F2A5A", borderWidth: 2, borderBottomWidth: 6, borderColor: th.tileEdge, padding: 14, gap: 12 }}>
      <KilimRule color="#F5A524" accent="#E5484D" h={12} seed={n * 9 + 4} />
      <View style={{ minHeight: 132, justifyContent: "center" }}><Tiles list={tiles} /></View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 84 }}>
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: "#CFE8F7", alignItems: "center", justifyContent: "center" }}><Juji size={70} mood={beak ? "excited" : ended ? "happy" : "idle"} head /></View>
        <Text accessibilityLiveRegion="none" style={{ flex: 1, fontFamily: F.bodyHeavy, fontSize: 18, lineHeight: 25, color: "#F3F8FD" }}>{i < 0 ? "Başlat, tahtada birlikte bakalım." : q ? (guess == null ? q.ask : guess === q.ok ? "Evet, tam öyle!" : `Çoğu kişi böyle düşünür. Doğrusu: ${q.o![q.ok!]}`) : B[i].c}</Text>
      </View>
      {q ? <View style={{ flexDirection: "row", gap: 10 }}>{q.o!.map((o, j) => { const right = guess != null && j === q.ok, wrong = guess === j && j !== q.ok; return (
        <Pressable key={o} onPress={() => pickGuess(j)} disabled={guess != null} accessibilityRole="button" accessibilityLabel={o}
          style={({ pressed }) => ({ flex: 1, minHeight: 56, borderRadius: 13, borderTopLeftRadius: 4, alignItems: "center", justifyContent: "center", backgroundColor: right ? "#2E9D63" : wrong ? "#4F2C4A" : pressed ? "#DCE9F3" : "#fff", borderBottomWidth: 4, borderColor: right ? "#1F6E45" : wrong ? "#3A1F36" : "#8DB6D6" })}>
          <Text style={{ fontFamily: F.serif, fontSize: 24, color: right ? "#fff" : wrong ? "#FF9EA1" : "#1F2A5A", textDecorationLine: wrong ? "line-through" : "none" }}>{o}</Text></Pressable>); })}</View> : null}
      <View style={{ height: 6, borderRadius: 3, backgroundColor: "#31407D", overflow: "hidden" }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: B.length, now: i + 1 }}><View style={{ width: `${((i + 1) / B.length) * 100}%`, height: 6, backgroundColor: "#F5A524" }} /></View>
      {q ? null : <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable onPress={back} disabled={i <= 0} accessibilityRole="button" accessibilityLabel="Bir önceki adım" accessibilityState={{ disabled: i <= 0 }}
          style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "#3D4D8B" : "#31407D", opacity: i <= 0 ? 0.45 : 1, transform: [{ rotate: "180deg" }] })}><Icon.next size={22} color="#fff" /></Pressable>
        <Pressable onPress={() => { buzz("tap"); if (on) stop(); else play(ended ? 0 : Math.max(0, i)); }} accessibilityRole="button" accessibilityLabel={label}
          style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 13, flexDirection: "row", gap: 9, alignItems: "center", justifyContent: "center", backgroundColor: th.cta, borderBottomWidth: pressed ? 1 : 4, borderColor: shade(th.cta, 0.72) })}>
          {on ? <Icon.pause size={18} color={th.ctaInk} /> : <Icon.play size={18} color={th.ctaInk} />}
          <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: th.ctaInk }}>{label}</Text>
        </Pressable>
      </View>}
    </View>
  );
}

const cap = (s: string) => (s[0] === "i" ? "İ" : s[0].toUpperCase()) + s.slice(1);
/** «Şimdi sen dokun»: the learner flips the sentence between present and past. */
export function Board({ n }: { n: number }) {
  const th = useTheme(); const d = DERS[n]; const [v, setV] = useState(0); const [on, setOn] = useState(false);
  const [b, p, o, to, tr] = BOARD[v]; let w: string[], m: string;
  if (d.kind === "+") { w = on ? ["s|I", `v|${p}|pst`, `o|${o}`, "t|yesterday|tm"] : ["s|I", `v|${b}`, `o|${o}`, "t|every day|tm"]; m = on ? `Dün ${to} ${tr[1]}.` : `Her gün ${to} ${tr[0]}.`; }
  else if (d.kind === "-") { w = on ? ["s|I", "d|didn’t|pst", `v|${b}|hl`, `o|${o}`] : ["s|I", `v|${p}|pst`, `o|${o}`]; m = on ? `${to} ${tr[2]}.` : `${to} ${tr[1]}.`; }
  else { w = on ? ["d|Did|pst", "s|you", `v|${b}|hl`, `o|${o}?`] : ["s|You", `v|${p}|pst`, `o|${o}`]; m = on ? `${to} ${tr[3]}?` : `${to} ${tr[3].split(" ")[0]}.`; }
  return (
    <View style={{ borderRadius: 18, borderTopLeftRadius: 5, borderWidth: 1.5, borderBottomWidth: 4, borderColor: th.line2, backgroundColor: th.surface, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", padding: 10, gap: 8 }}>
        {BOARD.map((x, i) => <Pressable key={x[0]} onPress={() => { sfx("tap"); setV(i); speak(x[0]); }} accessibilityRole="tab" accessibilityState={{ selected: i === v }}
          style={{ flex: 1, minHeight: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: i === v ? 2 : 1.5, borderColor: i === v ? th.sky : th.line2, backgroundColor: i === v ? th.skySoft : th.surface }}><Text style={{ fontFamily: F.serif, fontSize: 18, color: th.ink }}>{x[0]}</Text></Pressable>)}
      </View>
      <View style={{ backgroundColor: "#1F2A5A", padding: 14, gap: 10, minHeight: 136, justifyContent: "center" }}>
        <Tiles list={w} />
        <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, color: "#BFCCE6", textAlign: "center" }}>{cap(m)}</Text>
      </View>
      <Pressable onPress={() => { buzz("select"); setOn(!on); if (!on) speak(d.kind === "+" ? p : "did"); }} accessibilityRole="button"
        style={({ pressed }) => ({ margin: 12, minHeight: 52, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: th.sky, borderBottomWidth: pressed ? 1 : 4, borderColor: shade(th.sky, 0.7) })}>
        <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: "#fff" }}>{on ? "Geri al" : d.btn}</Text></Pressable>
    </View>
  );
}
/** Written version of the topic: notes, recorded examples and the typical Turkish-speaker mistake. */
export function Notes({ n }: { n: number }) {
  const th = useTheme(); const d = DERS[n];
  return (
    <View style={{ gap: 14 }}>
      <Rich s={d.lead} />
      {d.notes.map((x) => <View key={x} style={{ paddingLeft: 12, borderLeftWidth: 3, borderColor: th.zer }}><Rich s={x} size={TS.sm + 1} /></View>)}
      {d.say.map(([e, m]) => <View key={e} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>{recorded(e) ? <Spk text={e} size={44} /> : null}<View style={{ flex: 1 }}><Text style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 26, color: th.ink }}>{e}</Text><Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.muted }}>{m}</Text></View></View>)}
      <Slip no={d.no} yes={d.yes} why={d.why} />
    </View>
  );
}
function Slip({ no, yes, why }: { no: string; yes: string; why: string }) {
  const th = useTheme();
  return (
    <View style={{ gap: 6, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderColor: th.line2, backgroundColor: th.surface }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><Icon.x size={15} color={th.sorDeep} /><Text style={{ flex: 1, fontFamily: F.serif, fontSize: 19, color: th.sorDeep, textDecorationLine: "line-through" }}>{no}</Text></View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><Icon.check size={17} color={th.keskDeep} /><Text style={{ flex: 1, fontFamily: F.serif, fontSize: 19, color: th.keskDeep }}>{yes}</Text></View>
      <Rich s={why} size={TS.sm} color={th.muted} />
    </View>
  );
}
/** Everything about one rule, for the rules screen. */
export function RuleBody({ k }: { k: string }) {
  const i = CORE.indexOf(k); const T = TRAPS[k];
  if (i >= 0) return <View style={{ gap: 18 }}><Film n={i} /><Board n={i} /><Notes n={i} /></View>;
  return <View style={{ gap: 14 }}><Rich s={T.why} /><Slip no={T.wrong} yes={T.right} why={T.tr} />{recorded(T.right) ? <Spk text={T.right} size={48} /> : null}</View>;
}

/* ---------- lesson steps ---------- */
export function FilmStep({ n, onEnd }: { n: number; onEnd: () => void }) {
  const th = useTheme();
  return (<><Tag icon={<Icon.book size={18} color={th.keskDeep} />} label="Konu anlatımı" /><Head>{DERS[n].t}</Head><Film n={n} onEnd={onEnd} /></>);
}
export function BoardStep({ n }: { n: number }) {
  const th = useTheme(); const [open, setOpen] = useState(false); const d = DERS[n];
  return (<>
    <Tag icon={<Icon.bolt size={18} color={th.keskDeep} />} label="Şimdi sen dokun" /><Head>Fiili seç, cümleyi değiştir</Head>
    <Board n={n} />
    {open ? <Notes n={n} /> : <><Slip no={d.no} yes={d.yes} why={d.why} /><Pressable onPress={() => setOpen(true)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center", alignSelf: "center", paddingHorizontal: 12 }}><Text style={{ fontFamily: F.bodyHeavy, color: th.skyDeep, textDecorationLine: "underline" }}>Yazılı anlatımı aç</Text></Pressable></>}
  </>);
}

const TITLE: Record<Gr["k"], string> = { gap: "Boşluğu doldur", err: "Hatalı kelimeyi bul ve düzelt", write: "", build: "Bu cümleyi İngilizce kur", fix: "Bu cümle yanlış. Doğrusunu yaz", find: "Geçmişi hangi kelime gösteriyor?", rule: "Kuralı kendi sözünle tamamla" };
/** One typed grammar exercise. The first miss shows the reason and lets the learner fix it; the lesson screen decides what happens next. */
export function GrEx({ e, locked, hint, onChange, onSubmit }: { e: Gr; locked: boolean; hint: string | null; onChange: (v: string | null) => void; onSubmit: () => void }) {
  const th = useTheme();
  const [v, setV] = useState(""); const [g, setG] = useState<string[]>(() => (e.gaps ?? []).map(() => "")); const [sel, setSel] = useState<number | null>(null); const [fixed, setFixed] = useState(""); const [rule, setRule] = useState(false);
  const refs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]); const words = useMemo(() => (e.text ?? "").split(" "), [e.text]);
  const set = (x: string) => { setV(x); onChange(x.trim() ? x : null); };
  const setGap = (i: number, x: string) => { const y = g.map((q, j) => (j === i ? x : q)); setG(y); onChange(y.every((q) => q.trim()) ? y.join("\u0001") : null); };
  const pickWord = (i: number) => { if (locked) return; sfx("tap"); buzz("select"); setSel(i); setFixed(""); onChange(e.k === "find" ? String(i) : i === -1 ? "-1" : null); };
  useEffect(() => { if (e.hear) { const tm = setTimeout(() => speak(e.full), 300); return () => clearTimeout(tm); } }, []);
  const inp: TextInputProps = { editable: !locked, autoCapitalize: "none", autoCorrect: false, spellCheck: false, autoComplete: "off", placeholderTextColor: th.faint, returnKeyType: "done", submitBehavior: "submit" };
  const box = { borderWidth: 2, borderColor: hint && !locked ? th.sor : th.line2, backgroundColor: th.surface, color: th.ink, fontFamily: F.serif, borderRadius: 12, borderTopLeftRadius: 4 } as const;
  const en = { fontFamily: F.serif, fontSize: 24, lineHeight: 34, color: th.ink } as const;
  const wordRow = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
      {words.map((w, i) => <Pressable key={i} onPress={() => pickWord(i)} accessibilityRole="button" accessibilityLabel={w} accessibilityState={{ selected: sel === i }}
        style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: "center", borderRadius: 11, borderTopLeftRadius: 3, borderWidth: sel === i ? 2 : 1.5, borderBottomWidth: 4, borderColor: sel === i ? th.sky : th.line2, backgroundColor: sel === i ? th.skySoft : th.surface }}><Text style={{ fontFamily: F.serif, fontSize: 22, color: th.ink }}>{w}</Text></Pressable>)}
    </View>);
  return (<>
    {e.head ? <Tag icon={<Icon.pen size={17} color={th.keskDeep} />} label={e.head} /> : null}
    {e.k === "write" ? <Rich s={e.ask!} size={22} /> : <Head>{TITLE[e.k]}</Head>}

    {e.k === "gap" ? <View style={{ gap: 12 }}>
      {e.hear ? <View style={{ flexDirection: "row", gap: 12, justifyContent: "center" }}><Spk text={e.full} size={72} /><Spk text={e.full} slow size={52} /></View> : e.tr ? <Text style={{ fontFamily: F.bodySemi, fontSize: 18, lineHeight: 25, color: th.muted }}>{e.tr}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 7, rowGap: 10 }}>
        {(() => { let gi = -1; return words.map((w, j) => { if (!w.includes("___")) return <Text key={j} style={en}>{w}</Text>; const i = ++gi, tail = w.replace("___", "");
          return <View key={j} style={{ flexDirection: "row", alignItems: "center" }}><TextInput {...inp} ref={(r) => { refs.current[i] = r; }} value={g[i]} onChangeText={(x) => setGap(i, x)} onSubmitEditing={() => (i < g.length - 1 ? refs.current[i + 1]?.focus() : onSubmit())} accessibilityLabel={`Boşluk ${i + 1}`}
            style={{ ...box, width: Math.max(104, (e.gaps![i].length + 2) * 15), height: 48, paddingHorizontal: 10, fontSize: 22, textAlign: "center" }} /><Text style={en}>{tail}</Text></View>; }); })()}
      </View>
      {e.cue ? <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, color: th.muted }}>{e.cue === "soru" ? "Soru kur" : <>Fiil: <Text style={{ fontFamily: F.serif, fontSize: 19, color: th.ink }}>{e.cue}</Text></>}</Text> : null}
    </View> : null}

    {e.k === "find" ? <>{wordRow}</> : null}
    {e.k === "err" ? <View style={{ gap: 14 }}>
      {wordRow}
      {sel != null && sel >= 0 ? <Animated.View entering={FadeIn.duration(160)} style={{ gap: 7 }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, color: th.muted }}>“{words[sel].replace(/[.,!?]/g, "")}” yerine ne yazmalı?</Text>
        <TextInput {...inp} autoFocus value={fixed} onChangeText={(x) => { setFixed(x); onChange(x.trim() ? `${sel}\u0001${x}` : null); }} onSubmitEditing={onSubmit} accessibilityLabel="Doğrusu" style={{ ...box, height: 54, paddingHorizontal: 14, fontSize: 22 }} /></Animated.View> : null}
      <Pressable onPress={() => pickWord(-1)} accessibilityRole="button" accessibilityState={{ selected: sel === -1 }} style={{ minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 12, borderTopLeftRadius: 4, borderWidth: sel === -1 ? 2 : 1.5, borderBottomWidth: 4, borderColor: sel === -1 ? th.sky : th.line2, backgroundColor: sel === -1 ? th.skySoft : th.surface }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: th.ink }}>Cümlede hata yok</Text></Pressable>
    </View> : null}

    {e.k === "rule" ? <View style={{ gap: 12 }}>
      <Slip no="Did you went home?" yes="Did you go home?" why="Geçmiş, cümlede yalnızca bir kez işaretlenir." />
      <Text style={{ fontFamily: F.bodySemi, fontSize: 19, lineHeight: 28, color: th.ink }}>Cümlede did varsa fiilin geçmiş hâli değil, hangi hâli kullanılır?</Text>
    </View> : null}
    {e.k === "fix" ? <View style={{ gap: 6 }}><Text style={{ ...en, color: th.sorDeep, textDecorationLine: "line-through" }}>{e.text}</Text><Text style={{ fontFamily: F.bodySemi, fontSize: 18, color: th.muted }}>{e.tr}</Text></View> : null}
    {e.k === "write" ? <Text style={en}>{e.text}</Text> : null}
    {e.k === "build" ? <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Juji size={72} /><Text style={{ flex: 1, fontFamily: F.bodyHeavy, fontSize: 22, lineHeight: 30, color: th.ink }}>{e.tr}</Text></View>
      {e.help ? <View style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderTopLeftRadius: 3, backgroundColor: th.surface2 }}><Rich s={"Kelimeler: " + e.help} size={TS.md} /></View> : null}
    </View> : null}
    {["fix", "write", "build", "rule"].includes(e.k) ? <TextInput {...inp} value={v} onChangeText={set} onSubmitEditing={onSubmit} multiline={e.k !== "rule"} placeholder={e.k === "rule" ? "… hâli" : "İngilizce yaz…"} accessibilityLabel="Cevabın"
      style={{ ...box, minHeight: e.k === "rule" ? 54 : 84, padding: 14, fontSize: 22, lineHeight: 29, textAlignVertical: "top" }} /> : null}

    {hint && !locked ? <Animated.View entering={FadeInUp.duration(200)} accessibilityRole="alert" style={{ gap: 8, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, backgroundColor: th.zerSoft, borderWidth: 1.5, borderColor: th.zer }}>
      <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, color: th.zerDeep }}>Bir daha dene</Text>
      <Rich s={hint} />
      {e.rule && ruleText(e.rule) !== hint ? rule ? <View style={{ paddingTop: 8, borderTopWidth: 1, borderColor: th.zer, gap: 4 }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, color: th.ink }}>{ruleName(e.rule)}: <Text style={{ fontFamily: F.serif, fontSize: TS.md }}>{ruleEx(e.rule)}</Text></Text><Rich s={ruleText(e.rule)} size={TS.sm} /></View>
        : <Pressable onPress={() => setRule(true)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}><Text style={{ fontFamily: F.bodyHeavy, color: th.zerDeep, textDecorationLine: "underline" }}>Kuralı göster</Text></Pressable> : null}
    </Animated.View> : null}
  </>);
}

/** Free writing: three sentences about the learner's own weekend; only past-tense slips are looked for. */
export function OwnStep({ onReady }: { onReady: (ok: boolean) => void }) {
  const th = useTheme(); const [v, setV] = useState(""); const [r, setR] = useState<ReturnType<typeof QE.free> | null>(null);
  const look = () => { const x = QE.free(v); setR(x); const good = x.length >= 3 && x.every((q) => q.ok) && x.some((q) => /n['’]t\b|not\b/i.test(q.s)); if (good) { sfx("ok"); buzz("ok"); } onReady(good); };
  const all = !!r?.length && r.every((q) => q.ok), neg = !!r?.some((q) => /n['’]t\b|not\b/i.test(q.s));
  return (<>
    <Tag icon={<Icon.pen size={17} color={th.keskDeep} />} label="Kendi cümlelerin" /><Head>Hafta sonunu anlat</Head>
    <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, lineHeight: 24, color: th.muted }}>En az üç cümle yaz. Biri olumsuz olsun (didn’t).</Text>
    <TextInput value={v} onChangeText={setV} multiline placeholder="On Saturday I …" placeholderTextColor={th.faint} autoCorrect={false} spellCheck={false} accessibilityLabel="Hafta sonun"
      style={{ minHeight: 140, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 2, borderColor: th.line2, backgroundColor: th.surface, color: th.ink, fontFamily: F.serif, fontSize: 21, lineHeight: 29, textAlignVertical: "top" }} />
    <Pressable onPress={look} disabled={!v.trim()} accessibilityRole="button" style={{ minHeight: 50, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: v.trim() ? th.sky : th.surface2 }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: v.trim() ? "#fff" : th.faint }}>Cümlelerime bak</Text></Pressable>
    {r?.map((q, i) => <View key={i} style={{ gap: 3, padding: 12, borderRadius: 12, borderTopLeftRadius: 3, backgroundColor: q.ok ? th.keskSoft : th.sorSoft }}><Text style={{ fontFamily: F.serif, fontSize: 18, color: th.ink }}>{q.s}</Text><Rich s={q.msg} size={TS.sm} /></View>)}
    {r ? <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.sm, lineHeight: 21, color: th.ink }}>{!all ? "Kırmızıları düzelt, yeniden bak." : r.length < 3 ? `${3 - r.length} cümle daha ekle.` : !neg ? "Bir de olumsuz cümle ekle: I didn’t …" : "Üç cümle tamam, olumsuzu da var."}</Text> : null}
    <Text style={{ fontFamily: F.bodySemi, fontSize: TS.xs, lineHeight: 18, color: th.muted }}>Quling burada yalnızca geçmiş zaman hatalarını arar, her hatayı yakalayamaz.</Text>
  </>);
}
