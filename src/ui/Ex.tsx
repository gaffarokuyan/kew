/** Shared pieces of a lesson screen: the small label, the question, the mascot with a speech bubble and an answer row. */
import type React from "react";
import { Pressable, Text, View } from "react-native";
import { hasAudio } from "@/lib/audio";
import { isRtl, latSub } from "@/lib/script";
import type { Mood } from "./jujiArt";
import { Juji } from "./art";
import { Spk } from "./kit";
import { GlossText, Person } from "./Speaker";
import { F, TS, useTheme } from "./theme";

export function Kind({ icon, label, color }: { icon: React.ReactNode; label: string; color?: string }) {
  const th = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: -6 }}>{icon}<Text style={{ fontFamily: F.italicBold, fontSize: TS.md, color: color ?? th.keskDeep }}>{label}</Text></View>;
}
export function Q({ children }: { children: React.ReactNode }) { const th = useTheme(); return <Text accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 29, lineHeight: 34, color: th.ink, letterSpacing: -0.2 }}>{children}</Text>; }

export function JujiSays({ text, voice = true, who, gloss, mood, lead, children }: { text: string; voice?: boolean; who?: string; gloss?: boolean; mood?: Mood; lead?: React.ReactNode; children?: React.ReactNode }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, zIndex: 5 }}>
      {who && who !== "Quling" ? <View style={{ width: 96, alignItems: "center" }}><Person name={who} size={118} /></View> : <Juji size={96} mood={mood} />}
      <View style={{ flex: 1, marginBottom: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 16, borderBottomLeftRadius: 4, borderWidth: 1.5, borderColor: th.line2, backgroundColor: th.surface }}>
          {lead}
          {voice && hasAudio(text) ? <Spk text={text} size={40} /> : null}
          <View style={{ flex: 1 }}>
            {gloss && voice && !isRtl() ? <GlossText text={text} />
              : <Text style={{ fontFamily: voice ? F.serif : F.bodyHeavy, fontSize: voice ? 22 : 19, lineHeight: voice ? 30 : 25, color: th.ink }}>{text}</Text>}
            {latSub(text) ? <Text style={{ fontFamily: F.italic, fontSize: 15, color: th.muted }}>{latSub(text)}</Text> : null}
            {children}
          </View>
        </View>
        {/* speech-bubble tail pointing at Juji */}
        <View style={{ position: "absolute", left: -6, bottom: 10, width: 12, height: 12, backgroundColor: th.surface, borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderColor: th.line2, transform: [{ rotate: "45deg" }] }} />
      </View>
    </View>
  );
}

export function Opt({ label, idx, state, onPress, ku }: { label: string; idx: number; state: "" | "sel" | "right" | "wrong"; onPress: () => void; ku?: boolean }) {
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

