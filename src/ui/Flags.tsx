/** Course flags, drawn as SVG so they look the same on every phone. Kurdish dialect courses share one flag and add their code. */
import { Text, View } from "react-native";
import Svg, { ClipPath, Defs, G, Path, Rect } from "react-native-svg";
import type { CourseId } from "@/lib/course";
import { Flag } from "./art";
import { F } from "./theme";

const UK = ({ w }: { w: number }) => (
  <Svg width={w} height={(w * 2) / 3} viewBox="0 0 30 20">
    <Defs><ClipPath id="ukr"><Rect width={30} height={20} rx={3} /></ClipPath><ClipPath id="ukq"><Path d="M15 10h15v10zv10H0zH0V0zV0h15z" /></ClipPath></Defs>
    <G clipPath="url(#ukr)">
      <Rect width={30} height={20} fill="#012169" />
      <Path d="M0 0 30 20M30 0 0 20" stroke="#fff" strokeWidth={4} />
      <G clipPath="url(#ukq)"><Path d="M0 0 30 20M30 0 0 20" stroke="#C8102E" strokeWidth={2.7} /></G>
      <Path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth={6.6} />
      <Path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth={4} />
    </G>
    <Rect x={0.5} y={0.5} width={29} height={19} rx={2.6} fill="none" stroke="rgba(0,0,0,0.14)" />
  </Svg>);
const DE = ({ w }: { w: number }) => (
  <Svg width={w} height={(w * 2) / 3} viewBox="0 0 30 20">
    <Rect width={30} height={20} rx={3} fill="#DD0000" />
    <Path d="M3 0h24a3 3 0 0 1 3 3v3.67H0V3a3 3 0 0 1 3-3Z" fill="#000" />
    <Path d="M0 13.33h30V17a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3Z" fill="#FFCE00" />
    <Rect x={0.5} y={0.5} width={29} height={19} rx={2.6} fill="none" stroke="rgba(0,0,0,0.14)" />
  </Svg>);
const TAG: Partial<Record<CourseId, string>> = { kmr: "KU", ckb: "SO", zza: "KI" };

export function CourseFlag({ id, w = 34, tag = false }: { id: CourseId; w?: number; tag?: boolean }) {
  return (
    <View style={{ width: w, height: (w * 2) / 3 }} importantForAccessibility="no-hide-descendants" aria-hidden>
      {id === "eng" ? <UK w={w} /> : id === "deu" ? <DE w={w} /> : <Flag w={w} />}
      {tag && TAG[id] ? <View style={{ position: "absolute", right: -6, bottom: -6, paddingHorizontal: 4, borderRadius: 5, backgroundColor: "#1F2A5A", borderWidth: 1.5, borderColor: "#fff" }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: 10, lineHeight: 13, color: "#fff" }}>{TAG[id]}</Text></View> : null}
    </View>
  );
}
