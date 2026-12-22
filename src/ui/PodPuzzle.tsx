import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { sfx, speak } from "@/lib/audio";
import { norm, shuffle } from "@/lib/exercises";
import { M, t } from "@/lib/i18n";
import type { Episode } from "@/lib/podcast";
import { KilimRule } from "@/ui/art";
import { buzz } from "@/ui/haptics";
import { Icon } from "@/ui/icons";
import { Btn } from "@/ui/kit";
import { alpha, F, TS, useTheme } from "@/ui/theme";

type Round =
  | { k: "order"; ans: string; mean: string; tiles: { s: string; i: number }[] }
  | { k: "gap"; s: string; ans: string; opts: string[]; mean: string };

const rtl = (s: string) => /[\u0600-\u06FF]/.test(s);

/** Sentences from the episode cut into 4–6 tiles; short phrases stay together so the puzzle tests word order, not spelling. */
function orderRounds(e: Episode, n: number): Round[] {
  const cands = e.lines.filter((l) => { const w = l.t.split(/\s+/).length; return w >= 5 && w <= 13; });
  return shuffle(cands).slice(0, n).map((l) => {
    const words = l.t.replace(/[«»"]/g, "").split(/\s+/);
    const size = words.length > 9 ? 2 : 1;
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += size) chunks.push(words.slice(i, i + size).join(" "));
    // make sure the shuffle is not already the answer
    let tiles = shuffle(chunks.map((s, i) => ({ s, i })));
    if (tiles.every((x, k) => x.i === k) && tiles.length > 1) tiles = [...tiles.slice(1), tiles[0]];
    return { k: "order", ans: chunks.join(" "), mean: M(l.m), tiles };
  });
}

/**
 * «Yap boz»: after the listening questions, the learner rebuilds sentences from the episode (word order)
 * and fills grammar gaps the episode taught. Works for every episode; `gram` items are optional.
 */
export function PodPuzzle({ e, color, onDone }: { e: Episode; color: string; onDone: (right: number, total: number) => void }) {
  const th = useTheme();
  const rounds = useMemo<Round[]>(() => {
    const gaps: Round[] = (e.gram ?? []).map((g) => ({ k: "gap", s: g.s, ans: g.a, opts: shuffle(g.o), mean: M(g.m) }));
    return [...orderRounds(e, gaps.length ? 2 : 3), ...gaps];
  }, [e]);
  const [ri, setRi] = useState(0); const [picked, setPicked] = useState<number[]>([]); const [gap, setGap] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<boolean | null>(null); const [right, setRight] = useState(0);
  useEffect(() => { if (!rounds.length) onDone(0, 0); }, [rounds.length]);
  if (!rounds.length) return null;
  const r = rounds[ri];
  const built = r.k === "order" ? picked.map((i) => r.tiles.find((x) => x.i === i)!.s).join(" ") : "";
  const ready = r.k === "order" ? picked.length === r.tiles.length : gap != null;
  const check = () => {
    const ok = r.k === "order" ? norm(built) === norm(r.ans) : gap === r.ans;
    setVerdict(ok); if (ok) setRight((x) => x + 1);
    sfx(ok ? "ok" : "bad"); buzz(ok ? "ok" : "bad");
    if (ok && r.k === "order") speak(r.ans);
  };
  const next = () => {
    if (ri + 1 >= rounds.length) { onDone(right, rounds.length); return; }
    setRi(ri + 1); setPicked([]); setGap(null); setVerdict(null);
  };
  const dir = rtl(r.k === "order" ? r.ans : r.s) ? "row-reverse" : "row";
  const Tile = ({ s, onPress, ghost, state }: { s: string; onPress?: () => void; ghost?: boolean; state?: "ok" | "bad" }) => (
    <Pressable onPress={onPress} disabled={ghost || verdict != null} accessibilityRole="button" accessibilityLabel={s}
      style={({ pressed }) => ({ minHeight: 46, justifyContent: "center", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, borderTopLeftRadius: 3,
        borderWidth: ghost ? 1.5 : 2, borderBottomWidth: ghost ? 1.5 : pressed ? 2 : 5, marginTop: pressed && !ghost ? 3 : 0,
        borderColor: ghost ? th.line : state === "ok" ? th.kesk : state === "bad" ? th.sor : th.tileRim, borderBottomColor: ghost ? th.line : state === "ok" ? th.kesk : state === "bad" ? th.sor : th.tileEdge,
        backgroundColor: ghost ? th.surface2 : th.tile })}>
      <Text style={{ fontFamily: F.serif, fontSize: 19, color: ghost ? "transparent" : th.tileInk }}>{s}</Text>
    </Pressable>);

  return (
    <ScrollView contentContainerStyle={{ padding: 18, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 9, borderTopLeftRadius: 3, backgroundColor: th.tile, borderWidth: 1.5, borderColor: th.tileRim, alignItems: "center", justifyContent: "center" }}><Icon.cards size={18} color={th.tileInk} /></View>
          <Text style={{ flex: 1, fontFamily: F.bodyHeavy, fontSize: TS.xs, letterSpacing: 0.8, color: th.muted }}>{t("puzTitle").toUpperCase()} · {ri + 1}/{rounds.length}</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>{rounds.map((_, k) => <View key={k} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: k < ri || (k === ri && verdict != null) ? color : th.line }} />)}</View>
      </View>
      <Animated.View key={ri} entering={FadeInDown.duration(260)} style={{ gap: 16 }}>
        <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 24, lineHeight: 31, color: th.ink }}>{t(r.k === "order" ? "puzOrder" : "puzGap")}</Text>
        <View style={{ padding: 14, gap: 4, borderRadius: 14, borderTopLeftRadius: 4, borderWidth: 1.5, borderStyle: "dashed", borderColor: th.line2 }}>
          <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.xs, letterSpacing: 0.4, color: th.muted }}>{t("puzMeans")}</Text>
          <Text style={{ fontFamily: F.bodySemi, fontSize: TS.md, lineHeight: 23, color: th.ink }}>{r.mean}</Text>
        </View>
        {r.k === "order" ? (<>
          <View style={{ minHeight: 112, flexDirection: dir, flexWrap: "wrap", alignContent: "flex-start", gap: 8, padding: 10, borderRadius: 14, backgroundColor: alpha(color, 0.08), borderWidth: 1.5, borderColor: verdict == null ? alpha(color, 0.3) : verdict ? th.kesk : th.sor }}>
            {picked.map((i) => <Tile key={i} s={r.tiles.find((x) => x.i === i)!.s} state={verdict == null ? undefined : verdict ? "ok" : "bad"} onPress={() => setPicked((p) => p.filter((x) => x !== i))} />)}
          </View>
          <View style={{ flexDirection: dir, flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
            {r.tiles.map((x) => <Tile key={x.i} s={x.s} ghost={picked.includes(x.i)} onPress={() => { sfx("tap"); buzz("select"); setPicked((p) => [...p, x.i]); }} />)}
          </View>
        </>) : (<>
          <Text style={{ fontFamily: F.serif, fontSize: 24, lineHeight: 34, color: th.ink, textAlign: rtl(r.s) ? "right" : "left" }}>
            {r.s.split("___").map((part, k, arr) => (
              <Text key={k}>{part}{k < arr.length - 1 ? <Text style={{ color: verdict == null ? th.skyDeep : verdict ? th.keskDeep : th.sorDeep, textDecorationLine: "underline" }}>{gap ?? "_____"}</Text> : null}</Text>))}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            {r.opts.map((o) => <Tile key={o} s={o} state={verdict != null && o === r.ans ? "ok" : verdict === false && o === gap ? "bad" : undefined} onPress={() => { sfx("tap"); buzz("select"); setGap(o); }} />)}
          </View>
        </>)}
      </Animated.View>
      {verdict == null ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          {r.k === "order" && picked.length ? <Btn title={t("puzClear")} kind="ghost" style={{ flex: 1 }} onPress={() => setPicked([])} /> : null}
          <Btn title={t("check")} style={{ flex: 2 }} disabled={!ready} onPress={check} />
        </View>
      ) : (
        <Animated.View entering={ZoomIn.duration(220)} accessibilityLiveRegion="polite" style={{ gap: 12, padding: 14, borderRadius: 18, backgroundColor: verdict ? alpha(th.kesk, 0.12) : alpha(th.sor, 0.1) }}>
          <Text style={{ fontFamily: F.bodyHeavy, fontSize: TS.md, color: verdict ? th.keskDeep : th.sorDeep }}>{verdict ? t("podRight") : t("correctIs")}</Text>
          {!verdict ? <Text style={{ fontFamily: F.serif, fontSize: 19, lineHeight: 26, color: th.ink }}>{r.k === "order" ? r.ans : r.s.replace("___", r.ans)}</Text> : null}
          <Btn title={t("cont")} onPress={next} />
        </Animated.View>
      )}
      <KilimRule color={th.line2} accent={color} h={10} seed={ri + 3} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}
