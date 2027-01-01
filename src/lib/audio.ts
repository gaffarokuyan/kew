import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { AUDIO } from "@/content/audioMap";
import { AUDIO_EN, AUDIO_EN_STORY } from "@/content/audioMap_eng";
import { AUDIO_DE, AUDIO_DE_STORY } from "@/content/audioMap_deu";
import { courseId, FOREIGN, isForeign } from "./course";
import { getS } from "./store";

const key = (s: string) => s.normalize("NFC").trim();
const strip = (s: string) => key(s.replace(/[.,!?;:…«»]+/g, ""));
/** Grammar formulas ("di- + kök + -im", "ez → min", "… ji … -tir") are notation, not speech: never voiced. */
export const isFormula = (t: string) => /[+→=]|(^|[\s,/])-\p{L}|\p{L}-($|[\s,/])/u.test(t);

export function audioFor(text: string, who?: string): number | undefined {
  const k = key(text), k2 = strip(text);
  if (courseId() === "eng") return (who ? AUDIO_EN_STORY[`${who}|${k}`] : undefined) ?? AUDIO_EN[k] ?? AUDIO_EN[k2] ?? AUDIO_EN[k2.toLowerCase()];
  if (courseId() === "deu") return (who ? AUDIO_DE_STORY[`${who}|${k}`] : undefined) ?? AUDIO_DE[k] ?? AUDIO_DE[k2] ?? AUDIO_DE[k2.toLowerCase()];
  if (isForeign()) return undefined; // the Kurmancî clips never apply to foreign-language courses
  return AUDIO[k] ?? AUDIO[k2] ?? AUDIO[k2.toLowerCase()];
}
/** English is read by the device's own English voice (Android TTS / browser speech), so every text has audio. */
const tts = () => isForeign();
export const hasAudio = (text: string) => (tts() ? !!text : audioFor(text) != null);

let voice: AudioPlayer | null = null;
const fx: Record<string, AudioPlayer> = {};
const SFX = {
  ok: require("../../assets/sfx/ok.mp3"), bad: require("../../assets/sfx/bad.mp3"),
  combo: require("../../assets/sfx/combo.mp3"), win: require("../../assets/sfx/win.mp3"), chest: require("../../assets/sfx/chest.mp3"),
  fire: require("../../assets/sfx/fire.mp3"),
};
/** "tap" is silent (haptic only): taps happen too often for a sound to stay pleasant. */
export type Sfx = keyof typeof SFX | "tap";

export async function initAudio() {
  try { await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "mixWithOthers", shouldPlayInBackground: false }); } catch {}
  voice = createAudioPlayer(null, { updateInterval: 100 });
  (Object.keys(SFX) as (keyof typeof SFX)[]).forEach((k) => { fx[k] = createAudioPlayer(SFX[k]); fx[k].volume = 0.6; });
}

/** Plays the recording of a word or sentence (English: ElevenLabs clips, device voice as fallback). `who` picks a story character's voice. */
export function speak(text: string, slow = false, onEnd?: () => void, who?: string): boolean {
  const s = getS();
  if (!s.set.voice || !text || isFormula(text)) return false;
  clipSub?.remove(); clipSub = null; // a clip cut short must not fire its ending later
  const rec = audioFor(text, who);
  if (tts() && rec == null) {
    try {
      Speech.stop();
      Speech.speak(text, { language: FOREIGN[courseId()]?.tts ?? "en-US", rate: slow ? 0.62 : 0.92 * (s.set.rate || 1), onDone: onEnd, onError: onEnd ? () => onEnd() : undefined });
      return true;
    } catch { return false; }
  }
  if (!voice) return false;
  const src = rec;
  if (src == null) return false;
  try {
    voice.pause();
    voice.replace(src);
    voice.shouldCorrectPitch = true;
    voice.setPlaybackRate(slow ? 0.72 : s.set.rate || 1, "high");
    if (onEnd) {
      const sub = voice.addListener("playbackStatusUpdate", (st) => { if (st.didJustFinish) { sub.remove(); onEnd(); } });
    }
    voice.play();
    return true;
  } catch { return false; }
}
/** The app's own recording exists (never the device voice). */
export const recorded = (text: string) => audioFor(text) != null;
let clipSub: { remove: () => void } | null = null;
/** Plays one clip and reports progress (0–1) and the end; returns false when it cannot play. */
export function playClip(src: number | undefined, onTick: (p: number) => void, onEnd: () => void): boolean {
  if (!voice || src == null || !getS().set.voice) return false;
  try {
    clipSub?.remove(); voice.pause(); voice.replace(src); voice.setPlaybackRate(1, "high");
    clipSub = voice.addListener("playbackStatusUpdate", (st) => {
      if (st.duration > 0) onTick(Math.min(1, st.currentTime / st.duration));
      if (st.didJustFinish) { clipSub?.remove(); clipSub = null; onEnd(); }
    });
    voice.play(); return true;
  } catch { return false; }
}
export function stopVoice() { clipSub?.remove(); clipSub = null; try { voice?.pause(); } catch {} try { if (tts()) Speech.stop(); } catch {} }

export function sfx(name: Sfx) {
  const s = getS();
  if (name === "ok" || name === "win" || name === "chest") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else if (name === "bad") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  else Haptics.selectionAsync().catch(() => {});
  if (!s.set.sfx || name === "tap") return;
  const p = fx[name]; if (!p) return;
  try { p.seekTo(0); p.play(); } catch {}
}
