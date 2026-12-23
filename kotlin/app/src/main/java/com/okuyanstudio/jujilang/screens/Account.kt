package com.okuyanstudio.jujilang.screens

import android.Manifest
import android.content.Intent
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*
import com.okuyanstudio.jujilang.data.*
import com.okuyanstudio.jujilang.ui.*
import kotlinx.coroutines.*
import java.util.Locale
import kotlin.math.*

/* ================= shop ================= */
private val PROMO = mapOf("NEWROZ300" to 300, "JUJI150" to 150, "SILAV100" to 100, "KILIM200" to 200)
@Composable fun ShopScreen() {
    val s = Quling.s; var now by remember { mutableLongStateOf(System.currentTimeMillis()) }; LaunchedEffect(Unit) { while (true) { delay(15000); now = System.currentTimeMillis() } }; LaunchedEffect(s) { now = System.currentTimeMillis() }; fun left(u: Long) = max(0, ceil((u - now) / 60000.0).toInt())
    val boost = left(s.boostUntil); val inf = left(s.infUntil); var code by remember { mutableStateOf("") }
    @Composable fun item(icon: String, c: Color, a: String, b: String, cost: Int, off: Boolean, state: String?, onBuy: () -> Unit) = Row(Modifier.fillMaxWidth().card(16).padding(14.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Box(Modifier.size(54.dp).clip(cut()).background(th.surface2), Alignment.Center) { Ic(icon, 32, c, th.surface2) }; Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) { T(a, F.serif, 19, line = 23); T(b, F.body, 14, th.muted, 19); if (state != null) T(state, F.heavy, 13, th.keskDeep) }; Btn("$cost", Modifier.width(96.dp), Kind.Sky, !off, "gem", onClick = onBuy) }
    fun redeem() { val c = code.trim().uppercase(Locale.ROOT); if (c.isEmpty()) return; val g = PROMO[c]; if (g == null) { Sound.sfx("bad"); Fx.toast(t("promoBad")) } else if (c in s.promo) Fx.toast(t("promoUsed")) else { Quling.update { it.copy(gems = it.gems + g, promo = it.promo + c) }; code = ""; Sound.sfx("chest"); Fx.confetti(); Fx.toast(t("promoOk", "n" to g)) } }
    Scroller(t("shop"), 14, right = { Row(Modifier.semantics(true) { contentDescription = t("gemsAria", "n" to s.gems) }, Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { Ic("gem", 22, th.sky); CountUp(s.gems, f = F.heavy, size = 18, c = th.skyDeep) } }) {
        Column(Modifier.fillMaxWidth().clip(cut(18)).background(th.panel).padding(14.dp, 12.dp)) { Rule(accent = th.sor, h = 12, seed = 17); Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f), Arrangement.spacedBy(6.dp)) { T(t("shopHero"), F.display, 25, th.panelInk, 30); T(t("shopHeroSub"), F.body, 15, Color.White.a(.88f), 21) }; Crane(112, "happy") } }
        H2(t("shopBoosts")); item("bolt", th.zer, t("boostTitle"), t("boostSub", "n" to 15), 100, boost > 0, if (boost > 0) t("activeFor", "n" to boost) else null) { buy(100, t("boostOn")) { it.copy(boostUntil = System.currentTimeMillis() + 15 * 60_000) } }
        item("heart", th.sky, t("infTitle"), t("infSub", "n" to 60), 450, inf > 0, if (inf > 0) t("activeFor", "n" to inf) else null) { buy(450, t("infOn")) { it.copy(infUntil = System.currentTimeMillis() + 60 * 60_000, hearts = MAXH) } }; val full = s.hearts >= MAXH; item("heart", th.sor, t("refillTitle"), t("refillSub"), 350, full, if (full) t("shopFull") else null) { buy(350, t("refilled")) { it.copy(hearts = MAXH) } }
        H2(t("shopStreak")); item("ice", th.sky, t("freezeTitle"), t("freezeLong"), 200, s.freeze >= 2, t("freezeHave", "n" to s.freeze)) { buy(200, t("freezeBought")) { it.copy(freeze = it.freeze + 1) } }
        H2(t("shopScarf")); T(t("shopScarfSub"), F.body, 15, th.muted); Art.scarves.chunked(2).forEach { r -> Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp)) { r.forEach { v -> val k = v.id; val own = v.cost == 0 || k in s.owned; val on = (s.outfit ?: "nar") == k
            Lip({ if (own) { Quling.update { it.copy(outfit = k) }; Sound.sfx("tap") } else buy(v.cost, t("scarfBought", "s" to v.ku)) { it.copy(owned = it.owned + k, outfit = k) } }, Modifier.weight(1f), if (on) th.keskSoft else th.surface, if (on) th.kesk else th.line2, shape = cut(16), pad = PaddingValues(12.dp), align = Alignment.Center, selected = on) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(4.dp), Alignment.CenterHorizontally) { Crane(100, scarf = k); T(v.ku, F.serif, 19); T(M(v.m), F.body, 13, th.muted); if (on) T(t("scarfOn"), F.heavy, 13, th.keskDeep) else if (own) T(t("scarfWear"), F.heavy, 13, th.skyDeep) else Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) { Ic("gem", 15, th.sky); T("${v.cost}", F.heavy, 15, th.skyDeep) } } } }; if (r.size == 1) Spacer(Modifier.weight(1f)) } }
        H2(t("promoTitle")); Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) { Field(code, { code = it.uppercase(Locale.ROOT).take(16) }, t("promoPh"), Modifier.weight(1f), F.heavy, caps = true, onDone = ::redeem); Btn(t("promoUse"), Modifier.width(120.dp), Kind.Gold, code.isNotBlank(), onClick = ::redeem) }; T(t("shopFree"), F.italic, 15, th.muted, align = TextAlign.Center, modifier = Modifier.fillMaxWidth())
    }
}

/* ================= settings ================= */
@Composable private fun Group(title: String, content: @Composable ColumnScope.() -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { T(title, F.italicBold, 18, th.muted, modifier = Modifier.padding(start = 4.dp).semantics { heading() }); Column(Modifier.fillMaxWidth().card(16).padding(14.dp), Arrangement.spacedBy(12.dp), content = content) }
@Composable private fun Switch(label: String, on: Boolean, set: (Boolean) -> Unit) = Row(Modifier.fillMaxWidth().heightIn(min = 44.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { T(label, F.heavy, 16, modifier = Modifier.weight(1f)); Toggle(on, label, set) }
@Composable private fun Note(s: String) = T(s, F.body, 14, th.muted, 20)
/** Asks for the notification permission when the system needs it, then reports whether reminders may be shown. */
@Composable fun askNotify(done: (Boolean) -> Unit): () -> Unit { val ctx = LocalContext.current; val f by rememberUpdatedState(done); val l = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { f(it) }; return { if (Reminders.allowed(ctx)) f(true) else l.launch(Manifest.permission.POST_NOTIFICATIONS) } }
@Composable fun SettingsScreen() {
    val s = Quling.s; val ctx = LocalContext.current; var armed by remember { mutableStateOf(false) }; fun sets(f: (Sets) -> Sets) = Quling.update { it.copy(set = f(it.set)) }
    fun remind(r: Remind) { Quling.update { it.copy(remind = r) }; Reminders.schedule(ctx) }; val r = s.remind ?: Remind(); val hi = Course.info.hi ?: "Silav, tu çawa yî?"
    val ask = askNotify { ok -> remind(r.copy(on = ok)); if (!ok) Fx.toast(t("remindDenied")) }
    Scroller(t("settings")) {
        Group(t("course")) { Course.offered(s.lang).forEach { c -> CourseRow(c, c.id == s.course) { if (c.id == "ckb" && s.ckbScript == null) Quling.setScript("both"); Quling.switchCourse(c.id) } }; if (s.course == "zza") Note(t("courseNoteZza")); if (Course.foreign) Note(t("courseNoteForeign")); if (s.course == "ckb") { T(t("scriptSet"), F.heavy, 16); Segments(listOf("ar" to t("scriptAr"), "lat" to t("scriptLat"), "both" to t("scriptBoth")), s.ckbScript ?: "both", set = Quling::setScript) } }
        Group(t("bkTitle")) { BackupCard() }
        Group(t("baseLang")) { Segments(Strings.langs.map { it.first to it.second }, s.lang ?: "tr", set = ::setLang) }
        Group(t("setSound")) { Switch(t("sfx"), s.set.sfx) { v -> sets { it.copy(sfx = v) } }; Switch(t("voice"), s.set.voice) { v -> sets { it.copy(voice = v) } }; Switch(t("speakSet"), s.set.speak) { v -> sets { it.copy(speak = v) }; Quling.update { it.copy(speakPause = 0) } }
            T(t("rate"), F.heavy, 16); Segments(listOf(.85f, 1f, 1.2f).mapIndexed { i, v -> v to tArr("rates")[i] }, s.set.rate) { v -> sets { it.copy(rate = v) }; Sound.speak(hi) }; Btn(t("testVoice"), kind = Kind.Ghost, icon = "spk") { Sound.speak(hi) }; Note("${t("voiceNotePack", "n" to Sound.clips)} ${t("speakNote")}") }
        Group(t("dailyGoal")) { listOf(10, 20, 30, 50).mapIndexed { i, g -> g to "${tArr("goals")[i]}\n${t("minDay", "n" to (i + 1) * 5)}" }.chunked(2).forEach { x -> Segments(x, s.goal) { g -> Quling.update { it.copy(goal = g) } } }; Switch(t("remind"), r.on) { if (it) ask() else remind(r.copy(on = false)) }
            if (r.on) Segments(listOf(480 to "8:00", 750 to "12:30", 1140 to "19:00", 1260 to "21:00"), r.h * 60 + r.m) { remind(Remind(true, it / 60, it % 60)) } }
        Btn(t(if (armed) "resetSure" else "reset"), kind = if (armed) Kind.Bad else Kind.Ghost) { if (!armed) armed = true else { Nav.home(); Quling.reset() } }
    }
}
fun setLang(l: String) { if (Course.offered(l).none { it.id == Quling.s.course }) Quling.switchCourse("kmr"); Quling.update { it.copy(lang = l) } }
private fun send(ctx: android.content.Context, text: String) = runCatching { ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)) }

@Composable fun RestoreForm(onDone: () -> Unit) {
    var code by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; var sure by remember { mutableStateOf(false) }; val go = rememberCoroutineScope()
    fun run() { if (busy) return; if (Backup.clean(code).length != 12) { Fx.toast(t("bkBadCode")); return }; if (!sure) { sure = true; return }; busy = true; go.launch { val e = Backup.restore(code); busy = false; sure = false; if (e == null) { Sound.sfx("ok"); Fx.toast(t("bkRestored")); onDone() } else { Sound.sfx("bad"); Fx.toast(t(when (e) { "not found" -> "bkNotFound"; "net" -> "bkNet"; else -> "bkBadCode" })) } } }
    Field(code, { sure = false; code = Backup.clean(it).take(12) }, "XXXXXXXXXXXX", f = F.heavy, size = 22, caps = true, onDone = ::run); Btn(if (busy) "…" else t(if (sure) "bkRestoreSure" else "bkRestore"), kind = if (sure) Kind.Bad else Kind.Sky, enabled = !busy && code.isNotEmpty(), onClick = ::run)
}
@Composable private fun ColumnScope.BackupCard() {
    val ctx = LocalContext.current; var busy by remember { mutableStateOf(false) }; var form by remember { mutableStateOf(false) }; val go = rememberCoroutineScope(); val code = Backup.code; fun now() { busy = true; go.launch { val e = Backup.now(); busy = false; if (e == null) { Sound.sfx("ok"); Fx.toast(t("bkSaved")) } else Fx.toast(t(if (e == "net") "bkNet" else "bkFail")) } }
    if (code == null) { Note(t("bkIntro")); Btn(if (busy) "…" else t("bkTurnOn"), kind = Kind.Sky, enabled = !busy, onClick = ::now) } else {
        Column(Modifier.fillMaxWidth().clip(cut(12)).background(th.zerSoft).padding(12.dp), Arrangement.spacedBy(4.dp), Alignment.CenterHorizontally) { T(t("bkCode"), F.heavy, 13, th.zerDeep); SelectionContainer { T(Backup.show(code), F.heavy, 25) }; T(t("bkKeep"), F.body, 13, th.zerDeep, 18, TextAlign.Center) }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Btn(t("lgShare"), Modifier.weight(1f), Kind.Ghost, icon = "share") { send(ctx, t("bkShareMsg", "c" to Backup.show(code))) }; Btn(if (busy) "…" else t("bkNowBtn"), Modifier.weight(1f), Kind.Sky, !busy, onClick = ::now) }; Switch(t("bkAuto"), Backup.auto) { go.launch { Backup.setAuto(it) } }
        Backup.at?.let { at -> val m = ((System.currentTimeMillis() - at) / 60000).toInt(); Note(t("bkLast", "t" to if (m < 1) t("bkNow") else if (m < 60) t("bkMin", "n" to m) else if (m < 1440) t("bkHour", "n" to (m / 60f).roundToInt()) else java.text.DateFormat.getDateInstance(java.text.DateFormat.MEDIUM, Strings.locale).format(java.util.Date(at)))) } }
    if (form) RestoreForm { form = false } else Btn(t("bkHaveCode"), kind = Kind.Ghost) { form = true }
}

/* ================= league ================= */
private val TAG = mapOf("kmr" to "Kurmancî", "ckb" to "Soranî", "zza" to "Kirmanckî", "eng" to "English", "deu" to "Deutsch")
@Composable private fun Letter(s: String, me: Boolean) = Box(Modifier.size(38.dp).clip(cut(10, 3)).background(if (me) th.kesk else th.surface2), Alignment.Center) { T(s.take(1).uppercase(), F.display, 19, if (me) Color.White else th.ink) }
@Composable private fun Tiers(tier: Int) = Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) { League.TIERS.forEachIndexed { i, x -> Column(horizontalAlignment = Alignment.CenterHorizontally) { Diamond(if (i == tier) 34 else 23, Color(x.c), tier < 0 || i <= tier); if (i == tier) T(x.ku, F.heavy, 12) } } }
@Composable fun LeagueScreen() {
    val s = Quling.s; val st = League.state(s); val ctx = LocalContext.current; val go = rememberCoroutineScope(); var err by remember { mutableStateOf<String?>(null) }; var busy by remember { mutableStateOf(false) }; var nick by remember { mutableStateOf("") }; var code by remember { mutableStateOf("") }; var sure by remember { mutableStateOf(false) }
    LaunchedEffect(s.lg != null) { if (s.lg != null) { busy = true; err = League.sync(true); busy = false } }
    fun join() { val n = nick.trim(); if (n.length !in 2..16) { Fx.toast(t("lgNickBad")); return }; busy = true; go.launch { val e = League.join(n); busy = false; if (e == null) Sound.sfx("win") else { Sound.sfx("bad"); Fx.toast(t(if (e == "nick") "lgNickBad" else "lgErr")) } } }
    fun add() { val c = code.trim(); if (c.isEmpty()) return; go.launch { val e = League.friend(c, true); if (e == null) { code = ""; Sound.sfx("ok") }; Fx.toast(t(when (e) { null -> "lgAdded"; "no such code" -> "lgNoCode"; "self" -> "lgSelf"; else -> "lgErr" })) } }
    if (s.lg == null) return Scroller(t("lgTitle")) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(16.dp), Alignment.CenterHorizontally) { Medallion(150, Color(League.TIERS[0].c)); Title(t("lgJoinTitle"), size = 29); Lead(t("lgJoinText")) }; Tiers(-1); T(t("lgNick"), F.heavy, 16); Field(nick, { nick = it.take(16) }, t("lgNickPh"), onDone = ::join); Btn(if (busy) "…" else t("lgJoin"), enabled = !busy, onClick = ::join); T(t("lgPrivacy"), F.italic, 15, th.muted, 21) }
    val tier = st?.tier ?: 0; val x = League.TIERS[tier]; val n = st?.group?.size ?: 0; val up = League.promote(n); val down = League.demote(n, tier)
    Scroller(t("lgTitle")) {
        Column(Modifier.fillMaxWidth().clip(cut(18)).background(th.panel).padding(14.dp, 12.dp), Arrangement.spacedBy(12.dp)) { Rule(accent = Color(x.c), h = 12, seed = tier * 5 + 3); Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) { Medallion(88, Color(x.c)); Column { T(t("lgTier", "t" to x.ku), F.display, 28, th.panelInk, 33); T(M(x.m), F.italicBold, 17, th.zer); if (st != null) { val h = max(1, ((st.ends - System.currentTimeMillis()) / 3_600_000).toInt()); T("${if (h >= 24) t("lgEnds", "d" to h / 24, "h" to h % 24) else t("lgEndsH", "h" to h)} · ${t("lgWeekXp", "n" to League.weekXP())}", F.body, 14, Color.White.a(.85f)) } } } }
        Tiers(tier); if (st != null && st.result != 0) Box(Modifier.fillMaxWidth().clip(cut()).background(if (st.result > 0) th.keskSoft else th.sorSoft).padding(14.dp)) { T(t(if (st.result > 0) "lgPromoted" else "lgDemoted", "t" to x.ku), F.heavy, 16, if (st.result > 0) th.keskDeep else th.sorDeep) }
        if (err == "net") T(t("lgOffline"), F.italic, 16, th.muted); if (busy && st == null) Spinner(36, th.sky); if (st != null && n == 0) T(t("lgEmpty"), F.body, 16, th.muted, 23)
        if (st != null && n > 0) { Column(Modifier.fillMaxWidth().card(16)) { st.group.forEachIndexed { i, r -> val p = i + 1; @Composable fun zone(k: String, c: Color) = Row(Modifier.padding(14.dp, 6.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) { Rule(Modifier.weight(1f), c, c, 7, 3, false); T(t(k), F.heavy, 12, c); Rule(Modifier.weight(1f), c, c, 7, 4, false) }
    if (p == up + 1) zone("lgUp", th.keskDeep); if (down > 0 && p == n - down + 1) zone("lgDown", th.sorDeep)
            Row(Modifier.fillMaxWidth().background(if (r.me) th.keskSoft else Color.Transparent).padding(14.dp, 9.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { val m = when (p) { 1 -> th.zer; 2 -> Color(0xFF7D8794); 3 -> Color(0xFFA9652F); else -> null }; Box(Modifier.size(32.dp), Alignment.Center) { if (m != null) Diamond(32, m); T("$p", F.heavy, 14, if (p == 1) th.ctaInk else if (m != null) Color.White else th.muted) }; Letter(r.nick, r.me); T(r.nick, if (r.me) F.heavy else F.body, 16, max = 1, modifier = Modifier.weight(1f)); if (r.streak > 1) { Ic("fire", 14, th.fire); T("${r.streak}", F.semi, 13, th.muted) }; T("${r.xp} XP", F.heavy, 15) } } }; if (st.rank > 0) T(t("lgRule", "n" to up), F.italic, 15, th.muted) }
        Rule(accent = th.sor, seed = 9); H2(t("lgFriends")); if (st != null) Row(Modifier.fillMaxWidth().clip(cut()).background(th.zerSoft).padding(14.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Column(Modifier.weight(1f)) { T(t("lgMyCode"), F.body, 13, th.zerDeep); SelectionContainer { T(st.code, F.display, 28) } }; Btn(t("lgShare"), Modifier.width(130.dp), Kind.Gold, icon = "share") { send(ctx, t("lgShareMsg", "c" to st.code)) } }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) { Field(code, { code = it.uppercase(Locale.ROOT).take(12) }, t("lgAddPh"), Modifier.weight(1f), caps = true, onDone = ::add); Btn(t("lgAdd"), Modifier.width(110.dp), Kind.Sky, code.isNotBlank(), onClick = ::add) }
        if (st != null && st.friends.isEmpty()) T(t("lgNoFriends"), F.italic, 16, th.muted, 22); st?.friends?.forEach { f -> Row(Modifier.fillMaxWidth().card().padding(12.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Letter(f.nick, false); Column(Modifier.weight(1f)) { T(f.nick, F.heavy, 16, max = 1); T("${TAG[f.course] ?: f.course} · ${t("lgWeekXp", "n" to f.xp)}", F.body, 13, th.muted) }; Ic("fire", 17, if (f.streak > 0) th.fire else th.line2); T("${f.streak}", F.heavy, 15); IconBtn("x", "${t("lgRemove")}: ${f.nick}", size = 16) { go.launch { League.friend(f.code, false) } } } }
        Btn(t(if (sure) "lgLeaveSure" else "lgLeave"), kind = if (sure) Kind.Bad else Kind.Ghost) { if (!sure) sure = true else { sure = false; go.launch { if (!League.leave()) Fx.toast(t("lgErr")) } } }
    }
}

/* ================= first start ================= */
private val HI = mapOf("kmr" to "Silav, tu çawa yî?", "ckb" to "سڵاو، چۆنی؟", "deu" to "Hallo, wie geht es dir?", "eng" to "Hello, how are you?", "zza" to "Merheba, ti senî yê?")
private val WHERE = mapOf("kmr" to "Bakur, Rojava, Başûr (Behdînan) ve diaspora|Bakur, Rojava, Başûr (Behdînan) and the diaspora|Bakur, Rojava, Başûr (Behdînan) und die Diaspora", "ckb" to "Başûr (Hewlêr, Silêmanî) ve Rojhelat|Başûr (Hewlêr, Silêmanî) and Rojhelat|Başûr (Hewlêr, Silêmanî) und Rojhelat", "deu" to "Türkçe üzerinden Almanca|German|Deutsch", "eng" to "Türkçe üzerinden, A1'den C1'e|English|Englisch", "zza" to "Dersim, Çewlîg, Palu, Sêwregi ve diaspora|Dersim, Çewlîg, Palu, Sêwregi and the diaspora|Dersim, Çewlîg, Palu, Sêwregi und die Diaspora")
private val WHY_IC = mapOf("roots" to "🏡", "culture" to "🎶", "travel" to "✈️", "people" to "💞", "school" to "🎓", "work" to "💼", "brain" to "🧠")
private enum class Ob { HELLO, RESTORE, COURSE, SCRIPT, WHY, LEVEL, GOAL, REMIND, WHERE, JUMP, READY }
@Composable private fun Ask(text: String) = Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { Crane(96); var n by remember(text) { mutableIntStateOf(0) }; LaunchedEffect(text) { while (n < text.length) { delay(18); n++ } }; val s = th.surface; val b = th.line2
    Box(Modifier.weight(1f).drawBehind { val u = density; val r = CornerRadius(16 * u); drawRoundRect(b, cornerRadius = r); val y = size.height / 2; drawPath(lozenge(u, y, 9 * u), b); drawPath(lozenge(2.6f * u, y, 8.6f * u), s); drawRoundRect(s, Offset(1.5f * u, 1.5f * u), Size(size.width - 3 * u, size.height - 3 * u), CornerRadius(14.5f * u)) }.semantics(true) { contentDescription = text; heading() }.padding(16.dp)) { T(text, F.display, 23, Color.Transparent, 29); T(text.take(n), F.display, 23, line = 29) } }
@Composable fun Onboarding() {
    val s = Quling.s; val ctx = LocalContext.current; val stack = remember { mutableStateListOf(Ob.HELLO) }; val step = stack.last(); fun to(o: Ob) { stack += o }; LaunchedEffect(Unit) { if (s.lang == null) setLang(Locale.getDefault().language.takeIf { it == "en" || it == "de" } ?: "tr") }; var langs by remember { mutableStateOf(false) }
    val jump = listOf("A2", "B1", "B2").take(max(0, s.level - 1)).lastOrNull { l -> Course.levelFirstUnit(l) != null }?.let { it to Course.levelFirstUnit(it)!! }; val after = if (jump != null) Ob.WHERE else Ob.READY
    fun finish(r: Route? = null) { Nav.home(); Quling.update { it.copy(onboard = true) }; if (r != null) Nav.go(r) else if (s.level > 0) Fx.toast(t("heritageHint")) }
    val ask = askNotify { ok -> Quling.update { it.copy(remind = Remind(ok, 19, 0)) }; Reminders.schedule(ctx); to(after) }; BackHandler(stack.size > 1) { stack.removeAt(stack.lastIndex) }
    @Composable fun choice(on: Boolean, onClick: () -> Unit, content: @Composable RowScope.() -> Unit) = Lip({ Sound.sfx("tap"); onClick() }, Modifier.fillMaxWidth().heightIn(min = 66.dp), if (on) th.skySoft else th.surface, if (on) th.sky else th.line2, width = if (on) 2 else 1.5f, selected = on) { Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically, content = content) }
    if (step == Ob.HELLO) { Box(Modifier.fillMaxSize()) { Sky(); Column(Modifier.fillMaxSize().safeDrawingPadding().padding(24.dp, 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Lip({ Sound.sfx("tap"); langs = true }, Modifier.align(Alignment.End), shape = cut(12), depth = 3, pad = PaddingValues(14.dp, 8.dp), label = t("uiLang")) { Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) { T((s.lang ?: "tr").uppercase(Locale.ROOT), F.heavy, 15); Ic("down", 13, th.muted) } }
        Spacer(Modifier.weight(1f)); Box(contentAlignment = Alignment.Center) { listOf(listOf(-140, -60, 22, 0), listOf(136, -80, 17, 300), listOf(-122, 74, 15, 600), listOf(142, 56, 24, 150)).forEachIndexed { i, (x, y, z, d) -> val v by looped(1800, d); Box(Modifier.offset(x.dp, y.dp).graphicsLayer { translationY = -v * 12 * density; rotationZ = v * 20 }) { Diamond(z, listOf(th.zer, th.sor, th.sky, th.turq)[i], false, 3f) } }; LiveCrane(210, base = "happy") }
        T("Quling", F.brand, 60, line = 68, modifier = Modifier.semantics { heading() }); Rule(Modifier.width(200.dp), accent = th.sor, h = 12, seed = 2); Spacer(Modifier.height(10.dp)); Title(t("welcomeTag"), size = 26); Lead(t("welcomeSub")); Spacer(Modifier.weight(1f))
        Btn(t("welcomeStart"), Modifier.widthIn(max = 440.dp).fillMaxWidth()) { to(Ob.COURSE) }; Box(Modifier.heightIn(min = 52.dp).tap(t("signIn")) { to(Ob.RESTORE) }, Alignment.Center) { val link = if (th.dark) th.zer else th.sorDeep; T(buildAnnotatedString { append(t("haveAccount") + " "); withStyle(SpanStyle(link, fontFamily = F.heavy)) { append(t("signIn")) } }, F.semi, 16) } } }
        if (langs) Sheet({ langs = false }) { T(t("uiLang"), F.display, 26); Strings.langs.forEach { (c, n, sub) -> choice(c == s.lang, { setLang(c); langs = false }) { Column { T(n, F.serif, 20); T(sub, F.body, 14, th.muted) } } } }; return }
    val order = listOf(Ob.COURSE, Ob.SCRIPT, Ob.WHY, Ob.LEVEL, Ob.GOAL, Ob.REMIND, Ob.WHERE, Ob.JUMP, Ob.READY)
    Page { Row(Modifier.fillMaxWidth().height(60.dp).padding(start = 8.dp, end = 22.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { Box(Modifier.graphicsLayer { scaleX = -1f }) { IconBtn("next", t("back")) { stack.removeAt(stack.lastIndex) } }; Meter((order.indexOf(step) + 1).coerceAtLeast(0) / 10f, th.kesk, 14, Modifier.weight(1f)) }
        BoxWithConstraints(Modifier.weight(1f)) { key(step) { Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).heightIn(min = maxHeight).padding(22.dp, 10.dp, 22.dp, 24.dp), Arrangement.spacedBy(14.dp, Alignment.CenterVertically)) { when (step) {
            Ob.COURSE -> { Ask(t("onbCourse")); Course.offered(s.lang).forEach { c -> choice(c.id == s.course, { Quling.switchCourse(c.id); to(if (c.id == "ckb") Ob.SCRIPT else Ob.WHY) }) { CourseBadge(c.id, 50); Column(Modifier.weight(1f)) { Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { T(c.name, F.display, 21); if (c.beta) T(t("courseBeta"), F.heavy, 12, th.zerDeep) }; T(HI[c.id] ?: "", F.serif, 17); T(M(WHERE[c.id]), F.body, 13, th.muted, 18) } } }; T(t("onbCourseText"), F.body, 15, th.muted, 21) }
            Ob.SCRIPT -> ScriptOptions { Quling.setScript(it); to(Ob.WHY) }
            Ob.WHY -> { Ask(t("onbWhy")); (if (Course.foreign) listOf("travel", "culture", "school", "work", "people", "brain") else listOf("roots", "culture", "travel", "people", "school", "brain")).forEach { k -> choice(s.why == k, { Quling.update { it.copy(why = k) }; to(Ob.LEVEL) }) { Pic(WHY_IC[k], 30); T(t(if (Course.foreign) "whyEn_$k" else "why_$k"), F.heavy, 17, modifier = Modifier.weight(1f)) } } }
            Ob.LEVEL -> { Ask(t("onbLevel")); (0..4).forEach { i -> val (a, b) = t2("lvl$i"); choice(s.level == i, { Quling.update { it.copy(level = i) }; to(Ob.GOAL) }) { val on = th.sky; val off = th.line2; Canvas(Modifier.size(30.dp, 24.dp)) { repeat(5) { k -> val h = (k + 1) * 4 * density; drawRoundRect(if (k <= i) on else off, Offset(k * 6 * density, size.height - h), Size(4.4f * density, h), CornerRadius(1.2f * density)) } }; Column(Modifier.weight(1f)) { T(a, F.serif, 19); T(b, F.body, 15, th.muted, 20) } } } }
            Ob.GOAL -> { Ask(t("onbGoal")); listOf(10, 20, 30, 50).forEachIndexed { i, g -> choice(s.goal == g, { Quling.update { it.copy(goal = g) } }) { T(t("minDay", "n" to (i + 1) * 5), F.heavy, 17, modifier = Modifier.weight(1f)); T(tArr("goals")[i], F.semi, 15, th.muted) } }; T(t("onbGoalText"), F.body, 15, th.muted, 21); Btn(t("setGoal")) { to(if (s.remind == null) Ob.REMIND else after) } }
            Ob.REMIND -> { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) { Box(contentAlignment = Alignment.Center) { Medallion(150, th.sor, core = false); Ic("target", 62, th.sor, th.bg) }; Title(t("onbRemTitle"), size = 29); Lead(t("onbRemSub")) }; Btn(t("onbRemOn"), kind = Kind.Sky, onClick = ask); Btn(t("onbRemLater"), kind = Kind.Ghost) { Quling.update { it.copy(remind = Remind(false, 19, 0)) }; to(after) } }
            Ob.WHERE -> { Ask(t("onbWhere")); listOf(Triple("onbNewQ", "onbNewSub", Ob.READY), Triple("onbKnowQ", "onbKnowSub", Ob.JUMP)).forEachIndexed { k, (a, b, o) -> val rec = k == if (s.level >= 2) 1 else 0; choice(rec, { to(o) }) { Ic(if (k == 0) "book" else "jump", 40, if (k == 0) th.zerDeep else th.sky); Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) { if (rec) T(t("onbRec"), F.heavy, 13, th.skyDeep); T(t(a), F.serif, 20); T(t(b), F.body, 15, th.muted, 20) } } } }
            Ob.JUMP -> if (jump != null) { Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) { Box(contentAlignment = Alignment.Center) { Medallion(140, th.level(jump.first), core = false); T(jump.first, F.display, 36, th.level(jump.first)) } }; Title(t("onbJump", "l" to jump.first), size = 29); Lead(t("onbJumpText", "l" to jump.first)); Btn(t("startTest")) { finish(Route.Lesson(jump = jump.second.id)) }; Btn(t("onbFromStart"), kind = Kind.Ghost) { finish() } }
            Ob.READY -> { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(18.dp), Alignment.CenterHorizontally) { Title(t("onbReady"), size = 27); s.why?.let { Lead(t("whyR_$it")) }; Rise(delay = 150) { Crane(190, "excited") } }; Btn(t("cont")) { finish(Route.Lesson(Course.nodes[0].id)) } }
            else -> { Ask(t("bkWelcomeQ")); T(t("bkWelcomeText"), F.body, 16, th.muted, 23); RestoreForm { Nav.home() } }
        } } } } }
}
