import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { hasAudio, speak, sfx } from "@/lib/audio";
import { isForeign } from "@/lib/course";
import { shuffle } from "@/lib/exercises";
import { advs, endingsOf, funResult, roles, type Adv, type Role } from "@/lib/fun";
import { M, t } from "@/lib/i18n";
import { addXP, update, useS } from "@/lib/store";
import { Juji, KilimRule } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { Btn, confetti, H2, Meter, toast } from "@/ui/kit";
import { Person } from "@/ui/Speaker";
import { F, TS, useTheme } from "@/ui/theme";

const say = (s: string) => { if (isForeign() || hasAudio(s)) speak(s); };

function Head({ pct, title }: { pct?: number; title?: string }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 8, paddingRight: 18, height: 60, maxWidth: 576, width: "100%", alignSelf: "center" }}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t("close")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon.x size={24} color={th.muted} /></Pressable>
      {pct != null ? <View style={{ flex: 1 }}><Meter pct={pct} h={10} color={th.zer} /></View>
        : <Text accessibilityRole="header" style={{ flex: 1, fontFamily: F.display, fontSize: TS.xl, color: th.ink }}>{title}</Text>}
    </View>
  );
}

/** Speech bubble: the line in the course language, tap to see its meaning. */
function Bubble({ text, mean, tone = "npc", show }: { text: string; mean: string; tone?: "npc" | "bad" | "ok"; show: boolean }) {
  const th = useTheme(); const [open, setOpen] = useState(false);
  const bg = tone === "bad" ? th.sorSoft : tone === "ok" ? th.keskSoft : th.surface;
  const bd = tone === "bad" ? th.sor : tone === "ok" ? th.kesk : th.line2;
  return (
    <Animated.View key={text} entering={FadeInDown.duration(220)} style={{ flex: 1 }}>
      <Pressable onPress={() => { setOpen((o) => !o); say(text); }} accessibilityRole="button" accessibilityLabel={`${text}. ${M(mean)}`}
        style={{ padding: 14, borderRadius: 16, borderTopLeftRadius: 4, borderWidth: 2, borderColor: bd, backgroundColor: bg, gap: 6 }}>
        <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.lg, lineHeight: 26, color: th.ink }}>{text}</Text>
        {open || show ? <Text style={{ fontFamily: F.body, fontSize: TS.sm, lineHeight: 20, color: th.muted }}>{M(mean)}</Text> : null}
      </Pressable>
    </Animated.View>
  );
}

function Stars({ n }: { n: number }) {
  const th = useTheme();
  return <View style={{ flexDirection: "row", gap: 8, justifyContent: "center" }}>{[1, 2, 3].map((i) => (
    <Animated.View key={i} entering={ZoomIn.delay(i * 160).springify()}><Icon.star size={46} color={i <= n ? th.zer : th.line2} /></Animated.View>))}</View>;
}

function MeanToggle({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  const th = useTheme();
  return <Pressable onPress={() => set(!on)} accessibilityRole="switch" accessibilityState={{ checked: on }} style={{ alignSelf: "flex-end", paddingVertical: 8, paddingHorizontal: 4 }}>
    <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, color: th.sky }}>{t(on ? "hideMean" : "showMean")}</Text>
  </Pressable>;
}

/* ================= role-play ================= */
function RolePlay({ r }: { r: Role }) {
  const th = useTheme();
  const [i, setI] = useState(0); const [tried, setTried] = useState<number[]>([]); const [right, setRight] = useState(false);
  const [first, setFirst] = useState(0); const [reply, setReply] = useState<{ t: string; m: string; ok: boolean } | null>(null);
  const [mean, setMean] = useState(false); const [done, setDone] = useState(false);
  const st = r.steps[i];
  const order = useMemo(() => shuffle(st.o.map((_, k) => k)), [st]);
  useEffect(() => { say(st.q); }, [st]);

  const pick = (k: number) => {
    const o = st.o[k]; const ok = !!o.ok;
    setReply({ t: o.r, m: o.rm, ok }); say(o.r);
    if (ok) { setRight(true); sfx("ok"); buzz("win"); if (!tried.length) setFirst((f) => f + 1); }
    else { setTried((x) => [...x, k]); sfx("bad"); buzz("select"); }
  };
  const next = () => {
    if (i + 1 < r.steps.length) { setI(i + 1); setTried([]); setRight(false); setReply(null); return; }
    const n = first; addXP(4 + n * 2); funResult("role", n);
    update((s) => { const f = (s.fun ||= {}); f.scenes = { ...f.scenes, [r.id]: Math.max(f.scenes?.[r.id] ?? 0, n) }; });
    sfx("win"); confetti(); setDone(true);
  };

  if (done) {
    const stars = first >= r.steps.length ? 3 : first >= r.steps.length - 1 ? 2 : 1;
    return (
      <View style={{ flex: 1, padding: 22, gap: 18, justifyContent: "center", maxWidth: 520, width: "100%", alignSelf: "center" }}>
        <View style={{ alignItems: "center" }}><Juji size={130} mood="excited" /></View>
        <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: TS.xxl, color: th.ink, textAlign: "center" }}>{t("sceneDone")}</Text>
        <Stars n={stars} />
        <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, color: th.muted, textAlign: "center" }}>{t("firstTry", { n: first, m: r.steps.length })} · +{4 + first * 2} XP</Text>
        <Btn title={t("cont")} onPress={() => router.back()} />
      </View>
    );
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 18, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <Text style={{ fontFamily: F.serif, fontSize: TS.lg, color: th.muted, textAlign: "center" }}>{r.emoji} {M(r.title)}</Text>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-end" }}>
        <Person name={r.npc} size={120} />
        <Bubble key={reply ? reply.t : st.q} text={reply ? reply.t : st.q} mean={reply ? reply.m : st.m} tone={reply ? (reply.ok ? "ok" : "bad") : "npc"} show={mean} />
      </View>
      {reply && !reply.ok ? <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.muted, textAlign: "center" }}>{t("roleRetry")} «{st.q}»</Text> : null}
      <MeanToggle on={mean} set={setMean} />
      <View style={{ gap: 10 }}>
        {order.map((k) => { const o = st.o[k]; const bad = tried.includes(k); const win = right && o.ok;
          return (
            <Pressable key={k} disabled={bad || right} onPress={() => pick(k)} accessibilityRole="button" accessibilityLabel={o.t} accessibilityState={{ disabled: bad || right }}
              style={({ pressed }) => ({ padding: 14, borderRadius: 14, borderWidth: 2, borderBottomWidth: pressed ? 2 : 4, marginTop: pressed ? 2 : 0,
                borderColor: win ? th.kesk : bad ? th.sor : th.line2, backgroundColor: win ? th.keskSoft : bad ? th.sorSoft : th.surface, opacity: right && !o.ok ? 0.5 : 1, gap: 4 })}>
              <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: th.ink, textDecorationLine: bad ? "line-through" : "none" }}>{o.t}</Text>
              {mean ? <Text style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{M(o.m)}</Text> : null}
            </Pressable>);
        })}
      </View>
      {right ? <Animated.View entering={FadeIn}><Btn title={t("cont")} onPress={next} /></Animated.View> : null}
      <Meter pct={((i + (right ? 1 : 0)) / r.steps.length) * 100} h={8} color={th.kesk} />
    </ScrollView>
  );
}

/* ================= adventure ================= */
function Adventure({ a }: { a: Adv }) {
  const th = useTheme(); const s = useS();
  const [id, setId] = useState(a.start); const [mean, setMean] = useState(false); const [path, setPath] = useState(0);
  const n = a.nodes[id]; const all = endingsOf(a); const found = s.fun?.ends?.[a.id] ?? [];
  useEffect(() => { say(n.tx); }, [n]);
  useEffect(() => {
    if (!n.end) return;
    const fresh = !found.includes(id);
    update((x) => { const f = (x.fun ||= {}); f.ends = { ...f.ends, [a.id]: [...new Set([...(f.ends?.[a.id] ?? []), id])] }; });
    if (fresh) { addXP(5 + n.end * 2); toast(`+${5 + n.end * 2} XP`); }
    sfx(n.end >= 3 ? "win" : "ok"); if (n.end >= 3) confetti();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const go = (to: string) => { sfx("tap"); buzz("tap"); setId(to); setPath((p) => p + 1); };

  return (
    <ScrollView contentContainerStyle={{ padding: 18, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <Text style={{ fontFamily: F.serif, fontSize: TS.lg, color: th.muted, textAlign: "center" }}>{a.emoji} {M(a.title)}</Text>
      <KilimRule color={th.zer} accent={th.sor} h={10} seed={path + 3} />
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-end" }}>
        <Juji size={92} mood={n.end ? (n.end >= 3 ? "excited" : n.end === 1 ? "sad" : "happy") : "idle"} />
        <Bubble key={id} text={n.tx} mean={n.m} tone={n.end ? (n.end >= 2 ? "ok" : "bad") : "npc"} show={mean} />
      </View>
      <MeanToggle on={mean} set={setMean} />
      {n.end ? (
        <View style={{ gap: 14 }}>
          <Stars n={n.end} />
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, color: th.muted, textAlign: "center" }}>{t("endFound", { n: new Set([...found, id]).size, m: all.length })}</Text>
          {new Set([...found, id]).size < all.length ? <Btn title={t("tryOther")} kind="gold" onPress={() => { setId(a.start); setPath(0); }} /> : null}
          <Btn title={t("finish")} kind="ghost" onPress={() => router.back()} />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {(n.ch ?? []).map(([tx, m, to]) => (
            <Animated.View key={tx} entering={FadeInDown.duration(220)}>
              <Pressable onPress={() => go(to)} accessibilityRole="button" accessibilityLabel={tx}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 2, borderBottomWidth: pressed ? 2 : 4, marginTop: pressed ? 2 : 0, borderColor: th.line2, backgroundColor: th.surface })}>
                <Text style={{ fontSize: 20 }}>➜</Text>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: th.ink }}>{tx}</Text>
                  {mean ? <Text style={{ fontFamily: F.body, fontSize: TS.sm, color: th.muted }}>{M(m)}</Text> : null}
                </View>
              </Pressable>
            </Animated.View>))}
        </View>
      )}
    </ScrollView>
  );
}

/* ================= hub ================= */
function Hub() {
  const th = useTheme(); const s = useS();
  const card = (key: string, emoji: string, title: string, sub: string, onPress: () => void, done?: boolean) => (
    <Pressable key={key} onPress={() => { sfx("tap"); buzz("tap"); onPress(); }} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: pressed ? 1.5 : 4, marginTop: pressed ? 2.5 : 0, borderColor: th.line2, backgroundColor: th.surface })}>
      <View style={{ width: 54, height: 54, borderRadius: 12, borderTopLeftRadius: 3, backgroundColor: th.panel, alignItems: "center", justifyContent: "center" }}><Text style={{ fontSize: 28 }}>{emoji}</Text></View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: F.serif, fontSize: TS.lg, color: th.ink }}>{title}</Text>
        <Text style={{ fontFamily: F.body, fontSize: TS.xs, color: th.muted }}>{sub}</Text>
      </View>
      {done ? <Icon.check size={22} color={th.kesk} /> : null}
    </Pressable>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 18, gap: 12, maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <Text style={{ fontFamily: F.body, fontSize: TS.sm, lineHeight: 21, color: th.muted }}>{t("funLead")}</Text>
      <H2>{t("roleplays")}</H2>
      {roles().map((r) => card(r.id, r.emoji, M(r.title), s.fun?.scenes?.[r.id] != null ? t("firstTry", { n: s.fun.scenes[r.id], m: r.steps.length }) : t("roleSub"), () => router.push({ pathname: "/scene", params: { role: r.id } }), s.fun?.scenes?.[r.id] === r.steps.length))}
      <H2>{t("adventures")}</H2>
      {advs().map((a) => { const f = s.fun?.ends?.[a.id]?.length ?? 0, m = endingsOf(a).length;
        return card(a.id, a.emoji, M(a.title), f ? t("endFound", { n: f, m }) : t("advSub"), () => router.push({ pathname: "/scene", params: { adv: a.id } }), f === m); })}
    </ScrollView>
  );
}

export default function Scene() {
  const th = useTheme(); const p = useLocalSearchParams<{ role?: string; adv?: string }>();
  const r = p.role ? roles().find((x) => x.id === p.role) : undefined;
  const a = p.adv ? advs().find((x) => x.id === p.adv) : undefined;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      <Head title={r || a ? t("funTitle") : t("funTitle")} />
      {r ? <RolePlay r={r} /> : a ? <Adventure a={a} /> : <Hub />}
    </SafeAreaView>
  );
}
