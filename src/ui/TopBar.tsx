import { router, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeIn, FadeInUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { sfx } from "@/lib/audio";
import { M, t, tArr } from "@/lib/i18n";
import { COURSES, coursesFor, isForeign, type CourseId } from "@/lib/course";
import { ScriptOptions } from "@/ui/ScriptPicker";
import { day, dayAdd, HEART_MS, MAXH, setCkbScript, switchCourse, update, useS } from "@/lib/store";
import { Diamond } from "./art";
import { CourseRow } from "./CourseBadge";
import { CourseFlag } from "./Flags";
import { Icon } from "./icons";
import { Btn, Sheet, toast } from "./kit";
import { F, TS, useTheme } from "./theme";

const minsToHeart = (h: number, at: number) => (h < MAXH ? Math.ceil((HEART_MS - (Date.now() - at)) / 6e4) : 0);

function Stat({ onPress, children, label }: { onPress: () => void; children: React.ReactNode; label: string }) {
  const th = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, height: 40, minWidth: 54, justifyContent: "center", paddingHorizontal: 8, borderRadius: 13, borderTopLeftRadius: 4, borderWidth: 1.5, borderBottomWidth: pressed ? 1.5 : 3.5, marginTop: pressed ? 2 : 0, borderColor: th.line, backgroundColor: th.surface })}>
      {children}
    </Pressable>
  );
}

export function TopBar() {
  const th = useTheme(); const s = useS(); const ins = useSafeAreaInsets();
  const [shop, setShop] = useState(false); const [streak, setStreak] = useState(false); const [course, setCourse] = useState(false); const [scr, setScr] = useState(false);
  const closeCourse = () => { setCourse(false); setScr(false); };
  const cname = COURSES.find((c) => c.id === s.course)?.name ?? "Kurmancî";
  const openCourse = () => { sfx("tap"); setCourse(true); if (!s.tips?.lang) update((x) => { x.tips = { ...(x.tips ?? {}), lang: true }; }); };
  // the pointer to the switcher shows once, for a few seconds
  const path = usePathname(); const tipSeen = !!s.tips?.lang;
  useEffect(() => { if (tipSeen || path !== "/") return; const tm = setTimeout(() => update((x) => { x.tips = { ...(x.tips ?? {}), lang: true }; }), 7000); return () => clearTimeout(tm); }, [tipSeen, path]);
  const num = (n: number, c: string) => <Text style={{ fontFamily: F.bodyHeavy, fontSize: 17, color: c, fontVariant: ["tabular-nums"] }}>{n >= 10000 ? `${Math.floor(n / 1000)}k` : n}</Text>;
  const wait = minsToHeart(s.hearts, s.heartAt);
  const days = [...Array(7)].map((_, i) => dayAdd(day(), i - 6));
  const buy = (cost: number, fn: () => void, msg: string) => { if (s.gems < cost) return toast(t("notEnough")); update((x) => { x.gems -= cost; fn(); }); sfx("chest"); setShop(false); toast(msg); };
  return (
    <View style={{ paddingTop: ins.top, backgroundColor: th.bg, zIndex: 10 }}>
      {/* Duolingo-style bar: course badge + three counters, evenly spaced so nothing overlaps on narrow phones. */}
      <View style={{ height: 58, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, maxWidth: 640, width: "100%", alignSelf: "center" }}>
        {/* Language switcher: flag, name and a yellow arrow, so it reads as "tap to change" and not as a badge. */}
        <Pressable onPress={openCourse} accessibilityRole="button" accessibilityLabel={t("langAria", { l: cname })} accessibilityState={{ expanded: course }} hitSlop={6}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, height: 44, flexShrink: 1, paddingLeft: 7, paddingRight: 5, marginRight: "auto", borderRadius: 13, borderTopLeftRadius: 4, borderWidth: 2, borderBottomWidth: pressed ? 2 : 4, marginTop: pressed ? 2 : 0, borderColor: th.zer, backgroundColor: th.surface })}>
          <CourseFlag id={s.course} w={30} />
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bodyHeavy, fontSize: 15, color: th.ink }}>{cname}</Text>
          <View style={{ width: 22, height: 22, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: th.zer, transform: [{ rotate: course ? "180deg" : "0deg" }] }}><Icon.down size={14} color={th.ctaInk} /></View>
        </Pressable>
        <Stat onPress={() => setStreak(true)} label={t("streakAria", { n: s.streak })}><Icon.fire size={22} color={s.last === day() ? th.fire : th.faint} cold={s.last !== day()} />{num(s.streak, s.last === day() ? th.fire : th.muted)}</Stat>
        <Stat onPress={() => router.push("/shop")} label={t("gemsAria", { n: s.gems })}><Icon.gem size={21} color={th.sky} />{num(s.gems, th.skyDeep)}</Stat>
        <Stat onPress={() => setShop(true)} label={t("heartsAria", { n: s.hearts })}><Icon.heart size={22} color={th.sor} />{num(s.hearts, th.sorDeep)}</Stat>
      </View>

      <Sheet visible={shop} onClose={() => setShop(false)}>
        <Text style={{ fontFamily: F.italic, fontSize: TS.md, color: th.muted }}>{t("shop")}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Icon.gem size={26} color={th.sky} /><Text style={{ fontFamily: F.display, fontSize: TS.xl, color: th.ink }}>{t("gemsN", { n: s.gems })}</Text></View>
        <Text style={{ fontFamily: F.body, color: th.muted }}>{t("heartsOf", { h: s.hearts, m: MAXH })}{wait ? ` · ${t("nextHeart", { n: wait })}` : ""}</Text>
        {[{ ic: <Icon.heart size={30} color={th.sor} />, ti: t("refillTitle"), su: t("refillSub"), cost: 350, dis: s.hearts >= MAXH, act: () => buy(350, () => update((x) => { x.hearts = MAXH; }), t("refilled")) },
          { ic: <Icon.ice size={30} color={th.sky} />, ti: t("freezeTitle"), su: t("freezeSub", { n: s.freeze }), cost: 200, dis: s.freeze >= 2, act: () => buy(200, () => update((x) => { x.freeze++; }), t("freezeBought")) }].map((it) => (
          <View key={it.ti} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderColor: th.line }}>
            {it.ic}
            <View style={{ flex: 1 }}><Text style={{ fontFamily: F.serif, color: th.ink, fontSize: TS.lg }}>{it.ti}</Text><Text style={{ fontFamily: F.body, color: th.muted, fontSize: TS.xs }}>{it.su}</Text></View>
            <Btn title={String(it.cost)} kind="sky" disabled={it.dis} onPress={it.act} icon={<Icon.gem size={16} color="#fff" />} style={{ minHeight: 44, paddingVertical: 8, paddingHorizontal: 12 }} />
          </View>
        ))}
        <Text style={{ fontFamily: F.body, color: th.muted, fontSize: 13 }}>{t("shopNote")}</Text>
        <Btn title={t("shopAll")} kind="sky" onPress={() => { setShop(false); router.push("/shop"); }} />
        <Btn title={t("close")} kind="ghost" onPress={() => setShop(false)} />
      </Sheet>

      <Sheet visible={streak} onClose={() => setStreak(false)}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Icon.fire size={56} color={th.fire} />
          <View><Text style={{ fontFamily: F.display, fontSize: TS.xl, color: th.ink }}>{t("streakTitle", { n: s.streak })}</Text><Text style={{ fontFamily: F.body, color: th.muted }}>{t("bestStreak", { n: s.best })}</Text></View>
        </View>
        <WeekDots days={days} xpLog={s.xpLog} />
        <Text style={{ fontFamily: F.body, color: th.muted }}>{s.last === day() ? t("streakDoneToday") : t("streakTodo")}</Text>
        <Btn title={t("ok")} onPress={() => setStreak(false)} />
      </Sheet>
      <Modal visible={course} transparent animationType="none" onRequestClose={closeCourse} statusBarTranslucent>
        <Animated.View entering={FadeIn.duration(140)} style={{ position: "absolute", top: ins.top + 58, left: 0, right: 0, bottom: 0 }}><Pressable accessibilityLabel={t("close")} onPress={closeCourse} style={{ flex: 1, backgroundColor: "rgba(20,16,12,0.5)" }} /></Animated.View>
        <Pressable accessible={false} importantForAccessibility="no" onPress={closeCourse} style={{ position: "absolute", top: 0, left: 0, right: 0, height: ins.top + 58 }} />
        {/* The panel hangs from the switcher in the bar, so where it came from is clear. */}
        <Animated.View entering={FadeInUp.duration(200)} style={{ marginTop: ins.top + 58, maxHeight: "82%", backgroundColor: th.surface, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, width: "100%", maxWidth: 640, alignSelf: "center" }}>
        <View style={{ position: "absolute", top: -7, left: 44, width: 16, height: 16, backgroundColor: th.surface, transform: [{ rotate: "45deg" }] }} />
        <ScrollView contentContainerStyle={{ padding: 18, gap: 11 }}>
        {scr ? <ScriptOptions onPick={(m) => { setCkbScript(m); if (s.course !== "ckb") switchCourse("ckb"); closeCourse(); }} /> : <>
        <Text style={{ fontFamily: F.display, fontSize: TS.xl, color: th.ink }}>{t("langPick")}</Text>
        <Text style={{ fontFamily: F.bodySemi, fontSize: TS.sm, color: th.muted, marginTop: -8 }}>{t("langPickSub")}</Text>
        {coursesFor(s.lang).map((c) => (
          <CourseRow key={c.id} id={c.id} name={c.name} sub={M(c.sub)} beta={c.beta ? t("courseBeta") : undefined} on={s.course === c.id}
            onPress={() => { sfx("tap"); if (c.id === "ckb" && !s.ckbScript) { setScr(true); return; } switchCourse(c.id as CourseId); setCourse(false); }} />))}
        {s.course === "zza" ? <Text style={{ fontFamily: F.italic, color: th.muted, fontSize: TS.sm }}>{t("courseNoteZza")}</Text> : null}
        {isForeign(s.course) ? <Text style={{ fontFamily: F.italic, color: th.muted, fontSize: TS.sm }}>{t("courseNoteForeign")}</Text> : null}
        {s.course === "ckb" ? <Btn title={t("scriptSet")} upper={false} kind="ghost" onPress={() => setScr(true)} /> : null}
      </>}
        </ScrollView>
        </Animated.View>
      </Modal>
      {/* Shown once, until the switcher has been opened. */}
      {!s.tips?.lang && !course && path === "/" ? <Animated.View entering={FadeInUp.delay(700).duration(260)} style={{ position: "absolute", top: ins.top + 56, left: 14, zIndex: 20 }}>
        <View style={{ position: "absolute", top: -5, left: 24, width: 12, height: 12, backgroundColor: th.ink, transform: [{ rotate: "45deg" }] }} />
        <Pressable onPress={openCourse} accessibilityRole="button" style={{ backgroundColor: th.ink, borderRadius: 11, paddingVertical: 9, paddingHorizontal: 13 }}><Text style={{ fontFamily: F.bodyHeavy, fontSize: 14, color: th.bg }}>{t("langTip")}</Text></Pressable>
      </Animated.View> : null}
    </View>
  );
}

export function WeekDots({ days, xpLog }: { days: string[]; xpLog: Record<string, number> }) {
  const th = useTheme(); const names = tArr("days");
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      {days.map((d) => { const on = (xpLog[d] || 0) > 0; return (
        <View key={d} style={{ alignItems: "center", gap: 4 }}>
          <Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, color: th.muted }}>{names[new Date(d + "T12:00").getDay()]}</Text>
          <View style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center" }}>
            <View style={{ position: "absolute", width: 24, height: 24, borderRadius: 5, transform: [{ rotate: "45deg" }], backgroundColor: on ? th.fire : "transparent", borderWidth: on ? 0 : 1.5, borderColor: th.line2 }} />
            <View>{on ? <Icon.check size={16} /> : <Diamond size={6} color={th.line2} />}</View>
          </View>
        </View>); })}
    </View>
  );
}
