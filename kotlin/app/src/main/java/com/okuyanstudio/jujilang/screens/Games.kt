package com.okuyanstudio.jujilang.screens

import android.Manifest
import android.content.Intent
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.gestures.*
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


/* ================= word cards ================= */
@Composable fun CardsScreen(weak: Boolean) {
    var round by remember { mutableIntStateOf(0) }; val first = remember(round) { Quling.learned().filter { !weak || Quling.strength(it) < 3 }.sortedByDescending { Quling.need(it) }.take(12).shuffled() }; val deck = remember(round) { first.toMutableStateList() }
    var i by remember(round) { mutableIntStateOf(0) }; var known by remember(round) { mutableIntStateOf(0) }; val again = remember(round) { mutableStateListOf<String>() }; var flip by remember(round, i) { mutableStateOf(false) }
    if (first.isEmpty()) return NotYet(t("cards"), 4); val ku = deck.getOrNull(i)
    if (ku == null) return Scroller(center = true) { Score("excited", t("cardsDone"), "", null); Lead(t("cardsDoneText", "k" to known, "a" to again.size)); Btn(t("cardsMore")) { round++ }; Btn(t("cont"), kind = Kind.Ghost, onClick = Nav::back) }
    LaunchedEffect(round, i) { delay(260); if (Sound.has(ku)) Sound.speak(ku) }; val w = Course.word[ku]!!; val ex = remember(ku) { exampleFor(ku) }
    val a = remember(round, i) { Animatable(0f) }; LaunchedEffect(flip) { a.animateTo(if (flip) 180f else 0f, spring(.75f, 160f)) }; val drag = remember(round, i) { Animatable(0f) }; val go = rememberCoroutineScope()
    fun next(ok: Boolean) { Quling.markWord(ku, ok); Sound.sfx("tap"); if (ok) known++ else { if (ku !in again) deck += ku; again += ku }; if (i + 1 >= deck.size) win(min(10, 2 + known)); i++ }
    Page { QuizHead(i / deck.size.toFloat(), Nav::back, th.zer) { T(t("cardsOf", "i" to i + 1, "n" to deck.size), F.heavy, 15, th.muted) }
        // A turned card can also be thrown: right means known, left means show again.
        Box(Modifier.weight(1f).padding(18.dp).fillMaxWidth().graphicsLayer { translationX = drag.value; rotationZ = drag.value / 40; rotationY = a.value; cameraDistance = 14 * density }.then(if (flip) Modifier.throwable(drag, go) { next(it) } else Modifier).tap(if (flip) "$ku: ${M(w.m)}" else "$ku. ${t("cardsTap")}") { if (!flip) { Sound.sfx("tap"); flip = true } }, propagateMinConstraints = true) {
            val front = a.value < 90; Column(Modifier.graphicsLayer { if (!front) rotationY = 180f }.clip(cut(22, 6)).background(if (front) th.tile else th.surface).border(2.5.dp, if (front) th.tileRim else th.line2, cut(22, 6)).padding(22.dp), Arrangement.spacedBy(12.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
                if (front) { Rule(c = th.tileRim, accent = th.sor, seed = ku.length * 5); Spacer(Modifier.weight(1f)); Pic(w.pic, 76, th.tileInk); T(ku, F.display, 48, th.tileInk, 60, TextAlign.Center); Course.latin(ku)?.let { T(it, F.italic, 20, Color(0xFFCFE8F7)) }; Spacer(Modifier.weight(1f)); T(t("cardsTap"), F.semi, 14, Color.White.a(.75f)) }
                else { T(ku, F.display, 34, line = 44, align = TextAlign.Center); T(M(w.m), F.heavy, 24, th.skyDeep, 30, TextAlign.Center); Spk(ku, size = 50); if (ex != null) Column(Modifier.fillMaxWidth().card(14, th.surface2).padding(14.dp), Arrangement.spacedBy(3.dp)) { T(t("example"), F.heavy, 13, th.muted); T(ex.ku, F.serif, 19, line = 25); T(M(ex.m), F.body, 15, th.muted, 21) } }
            } }
        Row(Modifier.padding(16.dp, 6.dp, 16.dp, 14.dp), Arrangement.spacedBy(12.dp)) { if (flip) { Btn(t("cardsAgain"), Modifier.weight(1f), Kind.Bad, icon = "redo") { next(false) }; Btn(t("cardsKnow"), Modifier.weight(1f), Kind.Good, icon = "check") { next(true) } } else Btn(t("cardsFlip")) { Sound.sfx("tap"); flip = true } }
    }
}
private fun Modifier.throwable(x: Animatable<Float, AnimationVector1D>, go: CoroutineScope, out: (Boolean) -> Unit) = composed {
    val done by rememberUpdatedState(out); val far = 90 * LocalDensityPx()
    draggable(rememberDraggableState { dx -> go.launch { x.snapTo(x.value + dx) } }, Orientation.Horizontal, onDragStopped = { if (abs(x.value) > far) { val r = x.value > 0; x.animateTo(if (r) 1600f else -1600f, tween(180)); done(r) } else x.animateTo(0f, spring(.6f, 500f)) })
}

/* ================= word rain ================= */
private class Drop(val target: String, val items: List<String>)
@Composable fun RainScreen() {
    val pool = remember { Play.words() }; if (pool.size < 6) return NotYet(t("rain"))
    fun make(): Drop { val a = pool.random(); return Drop(a, (pool.filter { it != a && Course.word[it]!!.m != Course.word[a]!!.m }.pick(2) + a).shuffled()) }
    var d by remember { mutableStateOf(make()) }; val bad = remember { mutableStateListOf<String>() }; var hit by remember { mutableStateOf<String?>(null) }; var score by remember { mutableIntStateOf(0) }; var lives by remember { mutableIntStateOf(3) }; val y = remember { mutableFloatStateOf(0f) }; val over = lives <= 0; val go = rememberCoroutineScope(); val best = maxOf(Quling.s.`fun`.best["rain"] ?: 0, score)
    fun new() { bad.clear(); hit = null; y.floatValue = 0f; d = make() }
    fun lose() { lives--; Sound.sfx("bad"); if (lives <= 0) { Quling.addXP(min(15, 3 + score)); if (Play.result("rain", score) || score >= 10) Fx.confetti(); Sound.sfx("win") } }
    fun tap(w: String) { if (over || hit != null || w in bad) return; if (w == d.target) { score++; hit = w; Sound.sfx(if (score % 5 == 0) "combo" else "ok"); Quling.markWord(w, true); Sound.speak(w); go.launch { delay(280); new() } } else { bad += w; lose() } }
    Page { ScreenHead(t("rain"), right = { Row(Modifier.semantics(true) { contentDescription = t("heartsAria", "n" to lives) }, Arrangement.spacedBy(3.dp)) { repeat(3) { Ic("heart", 22, if (it < lives) th.sor else th.line2) } }; T("$score", F.display, 26, th.zerDeep, modifier = Modifier.padding(start = 6.dp)) })
        val w = Course.word[d.target]!!; Row(Modifier.padding(horizontal = 18.dp).fillMaxWidth().clip(cut(16)).background(th.panel).padding(14.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Pic(w.pic, 40, th.zer); Column { T(t("rainCatch"), F.body, 13, Color.White.a(.8f)); T(M(w.m), F.display, 25, th.panelInk) } }
        BoxWithConstraints(Modifier.padding(18.dp, 12.dp, 18.dp, 18.dp).weight(1f).fillMaxWidth().card(18, th.bg)) { val H = constraints.maxHeight.toFloat(); val u = LocalDensityPx()
            Sky(scroll = { 0f }); Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(46.dp).background(th.sorSoft.a(.8f))); Rule(Modifier.align(Alignment.BottomCenter).padding(bottom = 40.dp), accent = th.sor)
            if (over) Column(Modifier.fillMaxSize().background(th.surface.a(.94f)).padding(20.dp), Arrangement.spacedBy(12.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) { Crane(120, if (score >= Play.today().goal) "excited" else "happy"); Title(t("gameOver")); CountUp(score, size = 56, c = th.zerDeep); T("${t("best", "n" to best)} · +${min(15, 3 + score)} XP", F.semi, 16, th.muted); Btn(t("playAgain"), kind = Kind.Gold) { score = 0; lives = 3; new() }; Btn(t("finish"), kind = Kind.Ghost, onClick = Nav::back) }
            else { LaunchedEffect(d) { var last = 0L; while (hit == null) withFrameNanos { n -> if (last != 0L) y.floatValue += min(.05f, (n - last) / 1e9f) * min(240f, 70f + score * 9) * u; last = n; if (y.floatValue > H - 100 * u && hit == null) { Quling.markWord(d.target, false); hit = ""; } }; if (hit == "") { lose(); if (lives > 0) new() } }
                d.items.forEachIndexed { k, s -> val c = if (hit == s) th.kesk else if (s in bad) th.sor else th.tile; Lip({ tap(s) }, Modifier.width(maxWidth / 3).offset(maxWidth / 3 * k).padding(5.dp).graphicsLayer { translationY = y.floatValue; rotationZ = sin(y.floatValue / 60 + k * 2) * 2.5f; if (s in bad) alpha = .5f }, c, if (c == th.tile) th.tileRim else c.shade(), if (c == th.tile) th.tileEdge else c.shade(), cut(13), pad = PaddingValues(6.dp, 12.dp), align = Alignment.Center, label = s) { T(s, F.heavy, if (s.length > 8) 14 else 17, if (c == th.tile) th.tileInk else Color.White, max = 1) } } }
        }
    }
}

/* ================= letter hunt ================= */
@Composable fun HangScreen() {
    val words = remember { Play.words().shuffled().take(5) }; if (words.size < 3) return NotYet(t("hang")); val abc = remember { Play.alphabet() }; var i by remember { mutableIntStateOf(0) }; var found by remember { mutableIntStateOf(0) }
    val ku = words.getOrNull(i) ?: return Scroller(center = true) { Score(if (found >= 3) "excited" else "happy", t("hangDone"), "$found/${words.size}", 3 + found * 2); Btn(t("finish"), onClick = Nav::back) }
    val w = Course.word[ku]!!; val letters = remember(i) { ku.lowercase(Locale.ROOT).toList() }; val keys = remember(i) { val need = letters.distinct(); (need + abc.filter { it !in need }.pick(max(0, 18 - need.size))).sortedBy { c -> abc.indexOf(c).let { if (it < 0) 999 else it } } }
    val got = remember(i) { mutableStateListOf<Char>() }; val miss = remember(i) { mutableStateListOf<Char>() }; val won = letters.all { it in got }; val lost = miss.size >= 6; val end = won || lost
    fun guess(c: Char) { if (end || c in got || c in miss) return; if (c in letters) { got += c; Sound.sfx("ok"); if (letters.all { it in got }) { found++; Sound.sfx("combo"); Quling.markWord(ku, true); Sound.speak(ku) } } else { miss += c; Sound.sfx("bad"); if (miss.size >= 6) { Quling.markWord(ku, false); Sound.speak(ku) } } }
    Game((i + if (end) 1 else 0) / words.size.toFloat(), Nav::back) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(16.dp), Alignment.CenterHorizontally) {
        T(t("hangWord", "i" to i + 1, "n" to words.size), F.semi, 14, th.muted); Pic(w.pic, 60); Title(M(w.m), size = 27)
        FlowRow(Modifier.semantics(true) { contentDescription = letters.joinToString(" ") { if (it in got || end) "$it" else "_" } }, Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally), Arrangement.spacedBy(6.dp)) { letters.forEach { l -> val show = l in got || end; val red = lost && l !in got; Box(Modifier.size(38.dp, 48.dp).clip(cut(10, 3)).background(if (red) th.sorSoft else if (show) th.tile else th.surface2).border(2.dp, if (show) th.tileRim else th.line2, cut(10, 3)), Alignment.Center) { if (show) Rise { T("$l", F.display, 24, if (red) th.sorDeep else th.tileInk) } } } }
        Row(Modifier.semantics(true) { contentDescription = t("livesLeft", "n" to 6 - miss.size) }, Arrangement.spacedBy(5.dp)) { repeat(6) { Ic("heart", 20, if (it < 6 - miss.size) th.sor else th.line2) } }
        if (!end) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), verticalArrangement = Arrangement.spacedBy(8.dp)) { keys.forEach { c -> val ok = c in got; val no = c in miss; Lip({ guess(c) }, Modifier.size(48.dp, 54.dp).graphicsLayer { if (no) alpha = .4f }, if (ok) th.keskSoft else if (no) th.surface2 else th.surface, if (ok) th.kesk else th.line2, shape = cut(12), enabled = !ok && !no, pad = PaddingValues(0.dp), align = Alignment.Center) { T("$c", F.heavy, 22) } } }
        else { T(if (won) t("hangWon") else t("hangWas", "w" to ku), F.display, 25, if (won) th.keskDeep else th.sorDeep, align = TextAlign.Center); Btn(t("cont")) { if (i + 1 >= words.size) { Quling.addXP(3 + found * 2); Play.result("hang", found); Sound.sfx("win"); if (found >= 3) Fx.confetti() }; i++ } }
    } }
}

/* ================= scenes ================= */
@Composable fun SceneScreen(role: String?, adv: String?) { val r = Play.roles.firstOrNull { it.id == role }; val a = Play.advs.firstOrNull { it.id == adv }; if (r != null) RolePlay(r) else if (a != null) Adventure(a) else Hub() }
@Composable private fun Hub() { val f = Quling.s.`fun`; Scroller(t("funTitle"), 12) { T(t("funLead"), F.body, 16, th.muted, 24)
    @Composable fun card(e: String, a: String, b: String, done: Boolean, go: () -> Unit) = Lip({ Sound.sfx("tap"); go() }, Modifier.fillMaxWidth(), shape = cut(16), pad = PaddingValues(12.dp)) { Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) { Box(Modifier.size(54.dp).clip(cut(14)).background(th.surface2), Alignment.Center) { Pic(e, 34) }; Column(Modifier.weight(1f)) { T(a, F.serif, 19); T(b, F.body, 14, th.muted) }; Ic(if (done) "check" else "next", 20, if (done) th.kesk else th.muted) } }
    H2(t("roleplays")); Play.roles.forEach { r -> val n = f.scenes[r.id]; card(r.emoji, M(r.title), if (n != null) t("firstTry", "n" to n, "m" to r.steps.size) else t("roleSub"), n == r.steps.size) { Nav.go(Route.Scene(role = r.id)) } }
    H2(t("adventures")); Play.advs.forEach { a -> val n = f.ends[a.id]?.size ?: 0; val m = a.endings.size; card(a.emoji, M(a.title), if (n > 0) t("endFound", "n" to n, "m" to m) else t("advSub"), n == m) { Nav.go(Route.Scene(adv = a.id)) } } } }
@Composable private fun Line(text: String, mean: String, show: Boolean, s: St, who: @Composable () -> Unit) { LaunchedEffect(text) { delay(150); Sound.speak(text) }; Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.Bottom) { who(); var open by remember(text) { mutableStateOf(false) }; Box(Modifier.weight(1f).padding(bottom = 20.dp)) { Rise(text) { Column(Modifier.fillMaxWidth().card(16, s.bg(), s.line()).tap("$text. ${M(mean)}") { open = !open; Sound.speak(text) }.padding(14.dp), Arrangement.spacedBy(5.dp)) { T(text, F.serif, 21, line = 28); if (open || show) T(M(mean), F.body, 15, th.muted, 20) } } } } }
@Composable private fun ColumnScope.MeanToggle(on: Boolean, set: (Boolean) -> Unit) = Box(Modifier.align(Alignment.End).tap(t(if (on) "hideMean" else "showMean")) { set(!on) }.padding(4.dp, 8.dp)) { BasicLink(t(if (on) "hideMean" else "showMean"), th.skyDeep) }
@Composable private fun Stars(n: Int) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)) { (1..3).forEach { Rise(delay = it * 160) { Ic("star", 48, if (it <= n) th.zer else th.line2) } } }
@Composable private fun RolePlay(r: PlayRole) {
    var i by remember { mutableIntStateOf(0) }; var first by remember { mutableIntStateOf(0) }; var mean by remember { mutableStateOf(false) }; val tried = remember(i) { mutableStateListOf<Int>() }; var reply by remember(i) { mutableStateOf<RoleOpt?>(null) }; val right = reply?.ok == 1
    val st = r.steps.getOrNull(i) ?: return Scroller(center = true, gap = 18) { Score("excited", t("sceneDone"), "", null); Stars(if (first >= r.steps.size) 3 else if (first >= r.steps.size - 1) 2 else 1); Lead("${t("firstTry", "n" to first, "m" to r.steps.size)} · +${4 + first * 2} XP"); Btn(t("cont"), onClick = Nav::back) }
    val order = remember(i) { st.o.indices.shuffled() }
    Game((i + if (right) 1 else 0) / r.steps.size.toFloat(), Nav::back) { T("${r.emoji} ${M(r.title)}", F.serif, 19, th.muted); val p = reply; Line(p?.r ?: st.q, p?.rm ?: st.m, mean, if (p == null) St.NONE else if (right) St.RIGHT else St.WRONG) { Person(r.npc, 128) }
        if (p != null && !right) T("${t("roleRetry")} «${st.q}»", F.semi, 15, th.muted, 21); MeanToggle(mean) { mean = it }
        order.forEach { k -> val o = st.o[k]; val bad = k in tried; val win = right && o.ok == 1; val s = if (win) St.RIGHT else if (bad) St.WRONG else St.NONE; Lip({ reply = o; if (o.ok == 1) { Sound.sfx("ok"); if (tried.isEmpty()) first++ } else { tried += k; Sound.sfx("bad") } }, Modifier.fillMaxWidth().graphicsLayer { if (bad || right && !win) alpha = .55f }, s.bg(), s.line(), enabled = !bad && !right) { Column { T(o.t, F.serif, 19, line = 25); if (mean) T(M(o.m), F.body, 14, th.muted) } } }
        if (right) Btn(t("cont"), kind = Kind.Good) { if (i + 1 >= r.steps.size) { win(4 + first * 2); Play.result("role", first); Quling.update { x -> val f = x.`fun`; x.copy(`fun` = f.copy(scenes = f.scenes + (r.id to max(f.scenes[r.id] ?: 0, first)))) } }; i++ } }
}
@Composable private fun Adventure(a: Adv) {
    var id by remember { mutableStateOf(a.start) }; var mean by remember { mutableStateOf(false) }; var path by remember { mutableIntStateOf(0) }; val n = a.nodes[id]!!; val found = Quling.s.`fun`.ends[a.id].orEmpty()
    LaunchedEffect(id) { if (n.end > 0) { if (id !in found) { Quling.update { x -> val f = x.`fun`; x.copy(`fun` = f.copy(ends = f.ends + (a.id to (f.ends[a.id].orEmpty() + id).distinct()))) }; val xp = 5 + n.end * 2; Quling.addXP(xp); Fx.toast("+$xp XP") }; Sound.sfx(if (n.end >= 3) "win" else "ok"); if (n.end >= 3) Fx.confetti() } }
    Scroller(t("funTitle")) { T("${a.emoji} ${M(a.title)}", F.serif, 19, th.muted); Rule(accent = th.sor, seed = path + 3); Line(n.tx, n.m, mean, if (n.end == 0) St.NONE else if (n.end >= 2) St.RIGHT else St.WRONG) { Crane(100, when (n.end) { 0 -> "idle"; 1 -> "sad"; 2 -> "happy"; else -> "excited" }) }; MeanToggle(mean) { mean = it }
        if (n.end > 0) { val k = (found + id).distinct().size; Stars(n.end); T(t("endFound", "n" to k, "m" to a.endings.size), F.semi, 16, th.muted, align = TextAlign.Center, modifier = Modifier.fillMaxWidth()); if (k < a.endings.size) Btn(t("tryOther"), kind = Kind.Gold, icon = "redo") { id = a.start; path = 0 }; Btn(t("finish"), kind = Kind.Ghost, onClick = Nav::back) }
        else n.ch.forEach { (tx, m, to) -> Rise(id + tx) { Lip({ Sound.sfx("tap"); id = to; path++ }, Modifier.fillMaxWidth()) { Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) { Diamond(14, th.zer); Column(Modifier.weight(1f)) { T(tx, F.serif, 19, line = 25); if (mean) T(M(m), F.body, 14, th.muted) }; Ic("next", 18, th.muted) } } } } }
}
