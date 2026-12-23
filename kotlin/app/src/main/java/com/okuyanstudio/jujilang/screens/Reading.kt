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


/* ================= shared quiz ================= */
class Quiz1(val opts: List<String>, val ans: String, val explain: String? = null, val say: String? = null, val ku: Boolean = false, val top: @Composable () -> Unit)
/** Tap an answer, see at once whether it was right, continue. */
@Composable fun ColumnScope.Quiz(qs: List<Quiz1>, progress: (Int) -> Unit = {}, onDone: (Int) -> Unit) {
    var i by remember { mutableIntStateOf(0) }; var sel by remember { mutableStateOf<String?>(null) }; var right by remember { mutableIntStateOf(0) }; val q = qs[i]
    Rise(i) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(14.dp)) { q.top(); q.opts.forEachIndexed { k, o -> Opt(o, k, st(sel != null, o == q.ans, o == sel), q.ku) { if (sel == null) { sel = o; val ok = o == q.ans; Sound.sfx(if (ok) "ok" else "bad"); if (ok) right++; q.say?.let { Sound.speak(it) } } } } } }
    if (sel != null) { val ok = sel == q.ans; T(q.explain ?: if (ok) t("podRight") else "${t("correctIs")} ${q.ans}", F.serif, 18, if (ok) th.keskDeep else th.sorDeep, 25); Btn(t("cont"), kind = if (ok) Kind.Good else Kind.Primary) { sel = null; if (i + 1 < qs.size) { i++; progress(i) } else { progress(qs.size); onDone(right) } } }
}
@Composable fun ColumnScope.Score(mood: String, title: String, sub: String, xp: Int?) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) { Rise { Crane(140, mood) }; Title(title); if (sub.isNotEmpty()) T(sub, F.display, 30, th.zerDeep); if (xp != null) T("+$xp XP", F.heavy, 18, th.muted) } }
fun win(xp: Int): Boolean { val up = Quling.addXP(xp); Sound.sfx("win"); Fx.confetti(); return up }
@Composable fun NotYet(title: String, n: Int = 6) = Scroller(title, center = true) { Crane(130, "sad"); Lead(t("pNeedN", "n" to n)); Btn(t("wordsStart")) { Nav.home() } }

/* ================= story ================= */
@Composable fun StoryScreen(id: String) {
    val n = Course.node[id] ?: return LaunchedEffect(Unit) { Nav.back() }; val st = n.unit.story!!; val me = remember { st.lines.firstOrNull { it.q != null }?.who }; var i by remember { mutableIntStateOf(1) }; var sel by remember { mutableStateOf<String?>(null) }; var wrong by remember { mutableStateOf(emptySet<String>()) }; var bad by remember { mutableIntStateOf(0) }
    var done by remember { mutableStateOf<Triple<Int, Float, Float>?>(null) }; val sc = rememberScrollState(); val q = st.lines.getOrNull(i)?.q; val opts = remember(i) { q?.options?.shuffled().orEmpty() }
    LaunchedEffect(i) { delay(220); st.lines[i - 1].let { Sound.speak(it.ku, who = it.who) }; sc.animateScrollTo(sc.maxValue, tween(400)) }; DisposableEffect(Unit) { onDispose { Sound.stop() } }
    done?.let { (xp, a, b) -> Scroller(center = true, gap = 18) { SunMedal(150); Title(t("lessonDone")); CountUp(xp, "+", " XP", c = th.zerDeep); if (b > a) WovenNow(n.unit, a, b); Btn(t("contOn"), onClick = Nav::back) }; return }
    Page {
        QuizHead(i / st.lines.size.toFloat(), Nav::back) { Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) { Ic("heart", 22, th.sky); T("∞", F.heavy, 16, th.skyDeep) } }
        Column(Modifier.weight(1f).verticalScroll(sc).padding(18.dp), Arrangement.spacedBy(14.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { Ic("story", 18, th.keskDeep, th.bg); T(t("story"), F.italicBold, 17, th.keskDeep) }; T(st.title, F.display, 33, line = if (Course.rtl) 50 else 38, modifier = Modifier.semantics { heading() }); Course.latin(st.title)?.let { T(it, F.italic, 17, th.muted) }; Rule(c = th.kesk, accent = th.zer, seed = st.title.length)
            st.lines.take(i).forEachIndexed { k, l -> key(k) { Rise { val mine = l.who == me; Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp, if (mine) Alignment.End else Alignment.Start)) { val av = @Composable { Avatar(l.who, 42) }; if (!mine) av()
                Column(Modifier.weight(1f, false).clip(if (mine) androidx.compose.foundation.shape.RoundedCornerShape(16.dp, 4.dp, 16.dp, 16.dp) else cut(16)).background(if (mine) th.skySoft else th.surface).border(1.5.dp, if (mine) th.sky else th.line2, if (mine) androidx.compose.foundation.shape.RoundedCornerShape(16.dp, 4.dp, 16.dp, 16.dp) else cut(16)).tap("${l.who}: ${l.ku}") { Sound.speak(l.ku, who = l.who) }.padding(12.dp), Arrangement.spacedBy(3.dp)) {
                    T(l.who, F.italic, 14, th.muted); Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) { if (Sound.has(l.ku)) Ic("spk", 16, if (mine) th.skyDeep else th.sky); T(l.ku, F.serif, 21, line = 29, modifier = Modifier.weight(1f, false)) }; Course.latin(l.ku)?.let { T(it, F.italic, 14, th.muted) }; T(M(l.m), F.body, 15, th.muted, 21) }; if (mine) av() } } } }
            if (q != null) Column(Modifier.fillMaxWidth().clip(cut()).background(th.surface2).padding(14.dp), Arrangement.spacedBy(10.dp)) { T(M(q.q), F.serif, 19); opts.forEachIndexed { k, o -> Opt(o, k, if (o in wrong) St.WRONG else if (o == sel) St.SEL else St.NONE, true) { if (o !in wrong) { Sound.sfx("tap"); sel = o; Sound.speak(o) } } } }
        }
        Box(Modifier.padding(16.dp, 10.dp)) { if (q != null) Btn(t("check"), enabled = sel != null) { if (sel == q.options[0]) { Sound.sfx("ok"); sel = null; wrong = emptySet(); i++ } else { Sound.sfx("bad"); bad++; wrong = wrong + sel!!; sel = null; Fx.toast(t("tryAgain")) } }
            else Btn(t(if (i >= st.lines.size) "finish" else "cont")) { if (i < st.lines.size) i++ else { Sound.stop(); val clean = bad == 0; val xp = if (clean) 20 else 15; val from = Quling.pct(n.unit.id); win(xp)
                Quling.update { it.copy(done = it.done + (n.id to true), daily = it.daily.copy(lessons = it.daily.lessons + 1), stats = it.stats.copy(stories = it.stats.stories + 1, lessons = it.stats.lessons + 1, perfect = it.stats.perfect + if (clean) 1 else 0)) }; done = Triple(xp, from, Quling.pct(n.unit.id)) } } }
    }
}

/* ================= read and listen ================= */
@Composable fun ReadScreen() {
    val u = remember { Course.units.filter { x -> x.words.any { it.ku in Quling.s.words } }.takeLast(4).randomOrNull() ?: Course.units[0] }; var step by remember { mutableIntStateOf(0) }; var right by remember { mutableIntStateOf(0) }; val open = remember { mutableStateListOf<Int>() }; val now = remember { mutableIntStateOf(-1) }; DisposableEffect(Unit) { onDispose { now.intValue = -1; Sound.stop() } }
    val qs = remember { val all = Course.units.flatMap { x -> x.sents.map { M(it.m) } }.distinct(); u.sents.pick(3).map { x -> val a = M(x.m); Quiz1((all.filter { it != a }.pick(2) + a).shuffled(), a, say = x.ku) { T(t("readQ", "s" to x.ku), F.display, 26, line = 33) } } }
    fun play(i: Int) { if (i > u.sents.lastIndex) { now.intValue = -1; return }; now.intValue = i; if (!Sound.speak(u.sents[i].ku) { if (now.intValue == i) play(i + 1) }) play(i + 1) }
    Scroller(t("readTitle")) { when (step) {
        0 -> { T(u.ku, F.display, 30); T(t("readHint"), F.italic, 16, th.muted); if (u.sents.any { Sound.has(it.ku) }) Btn(t("readPlay"), kind = Kind.Sky, icon = if (now.intValue >= 0) "pause" else "spk") { if (now.intValue >= 0) { now.intValue = -1; Sound.stop() } else play(0) }
            Column(Modifier.fillMaxWidth().card(16).padding(18.dp), Arrangement.spacedBy(6.dp)) { Rule(seed = u.ku.length); u.sents.forEachIndexed { i, x -> Column(Modifier.fillMaxWidth().clip(cut(10)).background(if (now.intValue == i) th.zerSoft else Color.Transparent).tap(x.ku) { now.intValue = -1; Sound.sfx("tap"); Sound.speak(x.ku); if (!open.remove(i)) open += i }.padding(6.dp, 4.dp)) { T(x.ku, F.serif, 22, line = 31); if (i in open) T(M(x.m), F.body, 16, th.muted) } } }
            Btn(t("readQuiz")) { now.intValue = -1; Sound.stop(); step = 1 } }
        1 -> Quiz(qs) { right = it; win(5 + it); step = 2 }
        else -> { Score("happy", t("readDone"), "$right / ${qs.size}", 5 + right); Btn(t("contOn"), onClick = Nav::back) }
    } }
}

/* ================= culture corner ================= */
@Composable fun CultureScreen() {
    val week = remember { Play.weekCard() }; var card by remember { mutableStateOf(week) }; var step by remember { mutableIntStateOf(0) }; var right by remember { mutableIntStateOf(0) }; var got by remember { mutableIntStateOf(0) }; val seen = Quling.s.culture.orEmpty(); val sc = rememberScrollState(); val go = rememberCoroutineScope()
    Scroller(t("cultTitle"), state = sc) { when (step) {
        0 -> Rise(card.id) { Column(verticalArrangement = Arrangement.spacedBy(16.dp)) { Column(Modifier.fillMaxWidth().clip(cut(18)).background(th.panel).padding(16.dp), Arrangement.spacedBy(6.dp)) { Rule(accent = th.sor, h = 12, seed = card.id.length * 7); T(t(if (card == week) "cultWeek" else "cultTitle"), F.heavy, 13, th.zer); T(card.title, F.display, 30, th.panelInk, 36); if (card.ku != card.title) T(card.ku, F.italic, 17, Color.White.a(.85f)) }; T(M(card.text), F.body, 18, line = 28); Btn(t("cultQuiz")) { step = 1 } } }
        1 -> key(card.id) { Quiz(remember { card.quiz.mapIndexed { i, q -> Quiz1(q.o.map { M(it) }.shuffled(), M(q.o[q.a])) { T("${i + 1} / ${card.quiz.size}", F.heavy, 14, th.muted); T(M(q.q), F.display, 25, line = 31) } } }) { right = it; got = if (card.id !in seen) 10 + it * 2 else 2; Quling.update { s -> s.copy(culture = s.culture.orEmpty() + (card.id to System.currentTimeMillis())) }; win(got); step = 2 } }
        else -> { Score("excited", t("cultDone"), "$right / ${card.quiz.size}", got); Btn(t("contOn")) { step = 0 } }
    }
        Rule(accent = th.sor, seed = 3); H2(t("cultAll")); Column(Modifier.fillMaxWidth().card(16)) { Play.culture.forEachIndexed { i, c -> if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(th.line)); Row(Modifier.fillMaxWidth().tap(c.title) { Sound.sfx("tap"); card = c; step = 0; go.launch { sc.animateScrollTo(0) } }.heightIn(min = 54.dp).padding(14.dp, 10.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Diamond(13, if (c.id in seen) th.kesk else th.line2, c.id in seen); T(c.title, F.serif, 18, modifier = Modifier.weight(1f)); if (c == week) T(t("cultNew"), F.heavy, 13, th.zerDeep) } } }
    }
}

/* ================= dialect bridge ================= */
@Composable fun BridgeScreen() {
    var q by remember { mutableStateOf("") }; var round by remember { mutableIntStateOf(0) }; var done by remember { mutableStateOf<Int?>(null) }; var pct by remember { mutableFloatStateOf(0f) }; val rows = Play.bridge.rows
    if (round > 0) { val qs = remember(round) { rows.filter { norm(it.kmr) != norm(it.ckbLat) }.pick(8).map { r -> val a = "${r.ckbLat}  ·  ${r.ckb}"; Quiz1((rows.filter { it != r && norm(it.ckbLat) != norm(r.ckbLat) }.distinctBy { it.ckbLat }.pick(2).map { "${it.ckbLat}  ·  ${it.ckb}" } + a).shuffled(), a, "${r.kmr} = ${r.ckbLat} (${r.ckb})" + (r.zza?.let { " · Zazakî: $it" } ?: ""), r.kmr, true) { T(t("bridgeQ"), F.semi, 16, th.muted); Column(Modifier.fillMaxWidth().clip(cut(18)).background(th.panel).padding(20.dp), Arrangement.spacedBy(4.dp), Alignment.CenterHorizontally) { T(r.kmr, F.display, 38, th.panelInk); T("Kurmancî · ${M(r.m)}", F.body, 15, Color.White.a(.85f)) } } } }
        BackHandler { round = 0 }; Game(pct, { round = 0 }) { done?.let { Score("excited", t("bridgeDone"), "$it / ${qs.size}", 5 + it); Btn(t("bridgeAgain"), kind = Kind.Sky) { done = null; pct = 0f; round++ }; Btn(t("contOn")) { round = 0 } } ?: key(round) { Quiz(qs, { pct = it / qs.size.toFloat() }) { done = it; win(5 + it) } } }; return }
    val list = remember(q) { val n = norm(q); if (n.isEmpty()) rows else rows.filter { r -> listOf(r.kmr, r.ckb, r.ckbLat, r.zza ?: "", M(r.m)).any { n in norm(it) } } }
    Page { ScreenHead(t("bridgeTitle")); LazyColumn(contentPadding = PaddingValues(18.dp, 4.dp, 18.dp, 30.dp)) {
        item { Column(verticalArrangement = Arrangement.spacedBy(14.dp)) { T(t("bridgeLead", "n" to rows.size), F.body, 16, th.muted, 24); Btn(t("bridgeStart"), kind = Kind.Sky, icon = "bridge") { done = null; pct = 0f; round++ }; H2(t("bridgeRules"))
            Row(Modifier.horizontalScroll(rememberScrollState()).height(IntrinsicSize.Max), Arrangement.spacedBy(10.dp)) { Play.bridge.rules.forEach { r -> fun s(e: kotlinx.serialization.json.JsonElement) = (e as kotlinx.serialization.json.JsonPrimitive).content
    Column(Modifier.width(230.dp).fillMaxHeight().card(14).padding(14.dp), Arrangement.spacedBy(4.dp)) { T(s(r[0]), F.display, 21, th.skyDeep); T(M(s(r[1])), F.body, 14, th.muted, 20); (r[2] as kotlinx.serialization.json.JsonArray).forEach { e -> e as kotlinx.serialization.json.JsonArray; T("${s(e[0])} → ${s(e[1])}", F.serif, 16) } } } }
            Rule(accent = th.sor, seed = 11); Field(q, { q = it }, t("search")); Row(Modifier.fillMaxWidth().padding(bottom = 4.dp)) { listOf("Kurmancî", "Soranî", "Zazakî").forEach { T(it, F.heavy, 13, th.muted, modifier = Modifier.weight(1f)) } } } }
        items(list) { r -> Column(Modifier.fillMaxWidth().tap("${M(r.m)}: ${r.kmr}, ${r.ckbLat}") { Sound.speak(r.kmr) }.padding(vertical = 8.dp), Arrangement.spacedBy(2.dp)) { Box(Modifier.fillMaxWidth().height(1.dp).background(th.line)); T(M(r.m), F.body, 13, th.muted, modifier = Modifier.padding(top = 6.dp)); Row { T(r.kmr, F.serif, 18, modifier = Modifier.weight(1f)); Column(Modifier.weight(1f)) { T(r.ckbLat, F.serif, 18); T(r.ckb, F.body, 14, th.muted) }; T(r.zza ?: "·", F.serif, 18, modifier = Modifier.weight(1f)) } } }
    } }
}
@Composable fun Game(pct: Float, onClose: () -> Unit, right: @Composable () -> Unit = {}, content: @Composable ColumnScope.() -> Unit) = Page { QuizHead(pct, onClose, th.zer, right); Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(18.dp), Arrangement.spacedBy(14.dp), content = content) }

/* ================= Soranî alphabet ================= */
@Composable fun AlphaScreen() {
    var open by remember { mutableStateOf<Letter?>(null) }; var round by remember { mutableIntStateOf(0) }; var done by remember { mutableStateOf<Int?>(null) }; var pct by remember { mutableFloatStateOf(0f) }; val ls = Play.alpha.letters
    if (round > 0) { val qs = remember(round) { val l = ls.filter { it.lat != "-" }
        fun q(p: String, k: String, a: String, o: List<String>, e: String, ku: Boolean) = Quiz1((o + a).shuffled(), a, e, ku = ku) { T(t(k), F.semi, 16, th.muted); Box(Modifier.fillMaxWidth().clip(cut(18)).background(th.panel).padding(20.dp), Alignment.Center) { T(p, F.display, 60, th.panelInk, 84) } }
        l.pick(4).map { x -> q(x.ch, "alphaQ", x.lat, l.filter { it.lat != x.lat }.map { it.lat }.distinct().pick(2), "${x.ch} = ${x.lat}", true) } + l.pick(3).map { x -> q(x.lat, "alphaQRev", x.ch, l.filter { it.ch != x.ch }.map { it.ch }.pick(2), "${x.lat} = ${x.ch}", true) } + Play.alpha.read.pick(3).map { x -> q(x[0], "alphaReadQ", x[1], Play.alpha.read.filter { it[1] != x[1] }.map { it[1] }.distinct().pick(2), "${x[0]} = ${x[1]}", true) } }
        BackHandler { round = 0 }; Game(pct, { round = 0 }) { done?.let { Score("excited", t("alphaDone"), "$it / ${qs.size}", 5 + it); Btn(t("bridgeAgain"), kind = Kind.Sky) { done = null; pct = 0f; round++ }; Btn(t("contOn")) { round = 0 } } ?: key(round) { Quiz(qs, { pct = it / qs.size.toFloat() }) { done = it; win(5 + it) } } }; return }
    Scroller(t("alphaTitle")) { T(t("alphaLead"), F.body, 16, th.muted, 24); Btn(t("alphaStart"), kind = Kind.Sky, icon = "abc") { done = null; pct = 0f; round++ }; H2(t("alphaAll"))
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { ls.chunked(5).forEach { r -> Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) { r.forEach { l -> Lip({ Sound.sfx("tap"); open = l }, Modifier.weight(1f), shape = cut(12), pad = PaddingValues(4.dp, 6.dp), align = Alignment.Center, label = "${l.ch} ${l.lat}") { Column(horizontalAlignment = Alignment.CenterHorizontally) { T(l.ch, F.display, 28, line = 42); T(l.lat, F.heavy, 14, th.muted) } } }; repeat(5 - r.size) { Spacer(Modifier.weight(1f)) } } } } }
    open?.let { l -> Sheet({ open = null }) { T("${l.ch}  =  ${l.lat}", F.display, 42, line = 58); T(t(if (l.joins) "alphaForms4" else "alphaForms2"), F.semi, 14, th.muted); CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) { l.forms.forEach { Box(Modifier.weight(1f).card(12, th.surface2).padding(8.dp), Alignment.Center) { T(it, F.display, 34, line = 52) } } } }
        if (l.note.isNotEmpty()) T(M(l.note), F.body, 16, line = 23); if (l.ex != null) T("${l.ex} · ${l.exLat} · ${M(l.exM)}", F.serif, 20, line = 30); Btn(t("gotIt")) { open = null } } }
}

/* ================= my kilim ================= */
@Composable fun KilimScreen() {
    val s = Quling.s; val all = remember(s.done, Course.rev) { loom(s) }; val woven = all.filter { it.pct > 0 }.reversed(); val next = all.firstOrNull { it.pct == 0f }?.u; var sel by remember { mutableStateOf<CUnit?>(null) }; val ctx = LocalContext.current; val go = rememberCoroutineScope(); var busy by remember { mutableStateOf(false) }; val colors = th
    Page { ScreenHead(t("kilim"), right = { T("${all.count { it.pct >= 1 }}/${all.size}", F.heavy, 16, th.muted) })
        LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(18.dp, 4.dp, 18.dp, 30.dp)) {
            item { T(t("kilimLead"), F.body, 16, th.muted, 24, modifier = Modifier.padding(bottom = 14.dp)); LoomTop(if (next != null) 22 else 8); if (next != null) Box(Modifier.padding(horizontal = 10.dp), Alignment.Center) { Box(Modifier.graphicsLayer { alpha = .28f }) { Band(next) }; Box(Modifier.clip(cut(8)).background(th.surface).padding(10.dp, 3.dp)) { T(t("kilimNext", "u" to next.ku), F.heavy, 13, th.muted, max = 1) } } }
            items(woven, { it.u.id }) { r -> Box(Modifier.padding(horizontal = 10.dp).semantics(true) { contentDescription = "${r.u.ku}. ${t("mot_" + motifId(r.u))}. ${(r.pct * 100).roundToInt()}%" }.tap { Sound.sfx("tap"); sel = r.u }) { Band(r.u, r.pct); if (r.u.id in s.legend) Box(Modifier.align(Alignment.CenterEnd).padding(end = 6.dp).size(28.dp), Alignment.Center) { Diamond(28, th.zer); Ic("crown", 14, th.ctaInk, th.zer) } } }
            item { if (woven.isEmpty()) Box(Modifier.padding(horizontal = 10.dp)) { Warp(70) }; Fringe(); if (woven.isEmpty()) Column(Modifier.fillMaxWidth().padding(top = 22.dp), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) { Crane(120, "happy"); Lead(t("kilimEmpty")); Btn(t("start")) { Nav.home() } } }
        }
        if (woven.isNotEmpty()) Box(Modifier.padding(16.dp, 10.dp)) { Btn(t("kilimShare"), enabled = !busy, icon = "share") { busy = true; go.launch { delay(30); if (!shareKilim(ctx, all, colors)) Fx.toast(t("shareFail")); busy = false } } }
    }
    sel?.let { u -> Sheet({ sel = null }) { Band(u); T(t("mot_" + motifId(u)), F.display, 30); T(t("motm_" + motifId(u)), F.body, 17, line = 25); T("${u.ku} · ${M(u.name)}", F.italicBold, 17, th.muted); T(u.words.take(8).joinToString(" · ") { it.ku }, F.serif, 17, line = 25); Btn(t("ok")) { sel = null } } }
}
