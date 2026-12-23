package com.okuyanstudio.jujilang.screens

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*
import androidx.core.content.ContextCompat
import com.okuyanstudio.jujilang.data.*
import com.okuyanstudio.jujilang.ui.*
import kotlinx.coroutines.*
import java.util.Locale

/* ================= rules ================= */
class Info(val ok: Boolean, val ans: String? = null, val mean: String? = null, val ku: String? = null, val typo: Boolean = false, val match: Boolean = false, val slip: Boolean = false, val sentence: Boolean = false, val said: Boolean = false, val heard: String? = null, val given: String? = null, val pi: Int = (0..19).random())
class Ans(val value: String?, val get: () -> Info)
class Done(val xp: Int, val acc: Int, val secs: Int, val gems: Int, val goalHit: Boolean, val streakUp: Boolean, val weave: Triple<CUnit, Float, Float>?)
enum class End { FAIL, DONE, STREAK, JUMP_PASS, JUMP_FAIL, LEGEND_PASS, LEGEND_FAIL }

/** One lesson: the queue of exercises, hearts, combo and what finishing it earns. No drawing here, so it can be tested. */
class Session(r: Route.Lesson) {
    val node = r.node?.let { Course.node[it] }; val kind = if (r.legend != null) "legend" else if (r.jump != null) "jump" else if (node != null) "node" else r.practice ?: "weak"
    val unit = (r.jump ?: r.legend)?.let { Course.unit[it] }; val practice = kind !in listOf("legend", "jump", "node"); val test = kind == "jump" || kind == "legend"
    private val baseXp = if (kind == "speak" || kind == "daily") 15 else 10
    var queue by mutableStateOf(build()); private set
    val total = queue.size; private val graded = queue.count { it !is Ex.New && it !is Ex.Tip }
    var done by mutableIntStateOf(0); private set; var step by mutableIntStateOf(0); private set; var verdict by mutableStateOf<Info?>(null); private set; var answer by mutableStateOf<Ans?>(null)
    var lives by mutableIntStateOf(3); private set; var combo by mutableIntStateOf(0); private set
    var end by mutableStateOf(if (Quling.s.hearts <= 0 && kind == "node") End.FAIL else if (queue.isEmpty()) End.DONE else null); var result: Done? = null; private set
    private var best = 0; private var mistakes = 0; private var first = 0; private val t0 = System.currentTimeMillis(); private val wrong = HashSet<String>(); private val again = HashSet<Ex>()
    val inf get() = practice || (!test && Quling.s.infUntil > System.currentTimeMillis())
    val ex get() = queue.firstOrNull(); val pct get() = maxOf(.04f, done / maxOf(1f, total.toFloat()))

    private fun build(): List<Ex> {
        val s = Quling.s; if (unit != null) return if (kind == "legend") Gen.legend(unit) else Gen.jump(unit)
        if (node != null) { if (node.type != Stop.LEARN) return Gen.sentences(node)
            // Interleaving: weave in the two words from other units that most need review.
            val exs = Gen.learn(node).toMutableList(); val own = node.unit.words.map { it.ku }.toSet(); val due = Quling.learned(s).filter { it !in own && Quling.need(it) >= 1 }.sortedByDescending { Quling.need(it) }.take(2)
            if (due.isNotEmpty()) exs.addAll(maxOf(1, exs.size - 2), Gen.review(due, n = due.size) { Quling.strength(it) }); return exs }
        val known = Quling.learned(s); return when (kind) {
            "daily" -> Gen.daily(); "sounds" -> Gen.sounds(10); "speak" -> Gen.speak(known); "mistakes" -> Gen.mistakes(s.mistakes, s.msents)
            "sprint" -> List(3) { Ex.Match(known.mapNotNull { Course.word[it] }.pick(5)) }
            else -> Gen.review(known.shuffled().sortedWith(compareBy({ -Quling.need(it) }, { Quling.strength(it) })).take(8), kind == "listen") { Quling.strength(it) }
        }
    }
    fun lose() { if (practice) return; if (test) { lives--; if (lives <= 0 && verdict == null && ex is Ex.Match) finishTest(false); return }; if (Quling.s.infUntil > System.currentTimeMillis()) return
        Quling.update { x -> val h = maxOf(0, x.hearts - 1); x.copy(hearts = h, heartAt = if (h == MAXH - 1) System.currentTimeMillis() else x.heartAt) } }
    fun check() { val a = answer ?: return; if (a.value == null || verdict != null) return; val i = a.get(); judge(Info(i.ok, i.ans, i.mean, i.ku, i.typo, sentence = i.sentence, given = a.value)) }
    fun judge(i: Info) {
        if (verdict != null || end != null) return; val e = ex ?: return; verdict = i
        if (i.ok) { if (!i.match) Sound.sfx("ok"); combo++; best = maxOf(best, combo); if (e !in again) first++; i.ku?.let { Quling.markWord(it, true) } }
        else { Sound.sfx("bad"); combo = 0; mistakes++; i.ku?.let { Quling.markWord(it, false); if (it in Course.word) wrong += it }; lose() }
        if (i.ok && combo >= 3 && combo % 2 == 1) Sound.sfx("combo")
        if (i.sentence && i.ku != null) { Quling.markSent(i.ku, i.ok); if (i.ok) Sound.speak(i.ku) }
    }
    fun next() {
        val e = ex ?: return; val v = verdict; var q = queue.drop(1)
        if (e is Ex.New || e is Ex.Tip || v?.ok == true) done++ else if (v != null) { again += e; if (test) done++ else q = q + e; v.ku?.let { k -> if (k in Course.word && k !in Quling.s.mistakes) Quling.update { it.copy(mistakes = it.mistakes + k) } } } else return
        Quling.update { it.copy(daily = it.daily.copy(bestCombo = maxOf(it.daily.bestCombo, best))) }; verdict = null; answer = null; step++
        if (test && lives <= 0) return finishTest(false); if (kind == "node" && Quling.s.hearts <= 0) { end = End.FAIL; return }
        if (q.isEmpty()) return if (test) finishTest(true) else finish(); queue = q
    }
    /** «Can't speak now»: drops speaking for this lesson and pauses it for 15 minutes. False when nothing else is left to do. */
    fun skipSpeak(): Boolean {
        if (kind == "speak") return false; Quling.update { it.copy(speakPause = System.currentTimeMillis() + 15 * 60_000) }; verdict = null; answer = null; step++
        val rest = queue.drop(1); val q = rest.filter { it !is Ex.Speak }; done += 1 + rest.size - q.size; if (q.isEmpty()) { if (test) finishTest(true) else finish() } else queue = q; return true
    }
    private fun finish() {
        Sound.stop(); val clean = mistakes == 0; val xp = baseXp + (if (clean) 5 else 0) + if (best >= 5) 3 else 0; val before = Quling.s.daily.xp; val u = node?.unit; val from = u?.let { Quling.pct(it.id) } ?: 0f; val up = Quling.addXP(xp)
        val td = today(); val firstRev = kind == "daily" && Quling.s.rev?.d != td; if (firstRev) Quling.update { it.copy(rev = Rev(td, if (it.rev?.d == dayAdd(td, -1)) it.rev.n + 1 else 1)) }
        val gems = if (firstRev) 10 else if (practice || Quling.s.done[node?.id] == true) 0 else if (clean) 10 else 5
        Quling.update { x -> x.copy(daily = x.daily.copy(lessons = x.daily.lessons + 1), stats = x.stats.copy(lessons = x.stats.lessons + 1, perfect = x.stats.perfect + if (clean) 1 else 0), done = if (node != null) x.done + (node.id to true) else x.done, gems = x.gems + gems, hearts = if (practice) minOf(MAXH, x.hearts + 1) else x.hearts, mistakes = if (kind == "mistakes") x.mistakes.filter { it in wrong } else x.mistakes) }
        val to = u?.let { Quling.pct(it.id) } ?: 0f; val s = Quling.s
        result = Done(xp, minOf(100, first * 100 / maxOf(1, graded)), ((System.currentTimeMillis() - t0) / 1000).toInt(), gems, before < s.goal && s.daily.xp >= s.goal, up, if (u != null && to > from) Triple(u, from, to) else null)
        Sound.sfx("win"); Fx.confetti(); end = End.DONE
    }
    private fun finishTest(pass: Boolean) {
        Sound.stop(); val u = unit!!; if (!pass) { Sound.sfx("bad"); end = if (kind == "legend") End.LEGEND_FAIL else End.JUMP_FAIL; return }
        if (kind == "legend") { val new = u.id !in Quling.s.legend; Quling.update { it.copy(legend = it.legend + (u.id to System.currentTimeMillis()), gems = it.gems + if (new) 30 else 0) }; Quling.addXP(30); end = End.LEGEND_PASS }
        else { val now = System.currentTimeMillis(); val before = Course.units.take(u.index); Quling.update { x -> x.copy(done = x.done + before.flatMap { Course.nodesOf[it.id]!! }.associate { it.id to true }, words = before.flatMap { it.words }.associate { it.ku to WordStat(2, now, 1) } + x.words, stats = x.stats.copy(jumps = x.stats.jumps + 1)) }; Quling.addXP(20); end = End.JUMP_PASS }
        Sound.sfx("win"); Fx.confetti()
    }
}

/* ================= screen ================= */
/** For tests: the lesson on screen. */ internal var lastSession: Session? = null
@Composable fun LessonScreen(r: Route.Lesson) {
    val l = remember(r) { Session(r).also { lastSession = it } }; var quit by remember { mutableStateOf(false) }; DisposableEffect(l) { onDispose { Sound.stop(); Speech.cancel() } }
    if (l.end != null) return ResultView(l); BackHandler { quit = true }; val e = l.ex ?: return
    Page {
        Row(Modifier.fillMaxWidth().height(64.dp).padding(6.dp, 0.dp, 16.dp, 0.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            IconBtn("x", t("quitAria")) { quit = true }; LessonBar(l.pct, l.combo, Modifier.weight(1f))
            val n = if (l.inf) "∞" else if (l.test) "${l.lives}" else "${Quling.s.hearts}"; Row(Modifier.semantics(true) { contentDescription = t("heartsAria", "n" to n) }, Arrangement.spacedBy(4.dp), Alignment.CenterVertically) { val k = remember { Animatable(1f) }; LaunchedEffect(n) { k.snapTo(1.35f); k.animateTo(1f, spring(.4f)) }; Box(Modifier.graphicsLayer { scaleX = k.value; scaleY = k.value }) { Ic("heart", 24, if (l.inf) th.sky else th.sor) }; T(n, F.heavy, 17, if (l.inf) th.skyDeep else th.sorDeep) }
        }
        AnimatedContent(l.step, Modifier.weight(1f), { (slideInHorizontally(tween(280, easing = FastOutSlowInEasing)) { it / 2 } + fadeIn(tween(200))) togetherWith (slideOutHorizontally(tween(200)) { -it / 3 } + fadeOut(tween(120))) }, label = "step") { st ->
            val ex = remember(st) { if (st == l.step) l.ex else null } ?: return@AnimatedContent; val mid = ex is Ex.New || ex is Ex.Tip
            BoxWithConstraints { Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).heightIn(min = maxHeight).padding(18.dp), Arrangement.spacedBy(18.dp, if (mid) Alignment.CenterVertically else Alignment.Top)) { Exercise(ex, l, l.step == st) } }
        }
        Footer(e, l)
    }
    if (quit) Sheet({ quit = false }, true) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) { Crane(120, "sad"); Title(t("quitQ"), size = 26); T(t("quitText"), F.body, 16, th.muted, 22, TextAlign.Center) }; Btn(t("keepGoing")) { quit = false }; Box(Modifier.fillMaxWidth().heightIn(min = 48.dp).tap(t("endLesson")) { quit = false; Nav.back() }, Alignment.Center) { T(t("endLesson"), F.heavy, 16, th.sorDeep) } }
}
/** Progress that springs forward after each answer and turns gold in a streak. */
@Composable private fun LessonBar(pct: Float, combo: Int, modifier: Modifier) = Box(modifier) { val hot = combo >= 3; Meter(pct, animateColorAsState(if (hot) th.zer else th.kesk, label = "bar").value, 15)
    if (combo >= 2) key(combo) { val k = remember { Animatable(.4f) }; LaunchedEffect(Unit) { k.animateTo(1f, spring(.45f, 500f)) }; T(t("comboTag", "n" to combo), F.heavy, 12, if (hot) th.zerDeep else th.keskDeep, modifier = Modifier.offset(4.dp, (-17).dp).graphicsLayer { scaleX = k.value; scaleY = k.value; transformOrigin = TransformOrigin(0f, .5f) }) } }

@Composable private fun Footer(e: Ex, l: Session) {
    val vv = l.verdict; val line = th.line
    if (vv == null) { Box(Modifier.fillMaxWidth().drawBehind { drawRect(line, size = size.copy(height = density)) }.padding(16.dp)) { when (e) { is Ex.New, is Ex.Tip -> Btn(t("cont")) { l.next() }; is Ex.Speak -> Btn(t("cantSpeak"), kind = Kind.Ghost) { if (!l.skipSpeak()) Nav.back() }; is Ex.Match -> T(t("matchHint"), F.italic, 17, th.muted, align = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(6.dp)); else -> Btn(t("check"), enabled = l.answer?.value != null) { l.check() } } }; return }
    val v: Info = vv; val ok = v.ok; val c = if (ok) th.kesk else th.sor; val praise = tArr(when (Course.id) { "eng" -> "praiseEng"; "deu" -> "praiseDeu"; else -> "praise" })
    val title = if (v.said) t(if (ok) "jujiOk" else "sayAgain") else if (!ok) t("correctIs") else if (v.typo) t("typo") else praise[v.pi % praise.size]; val y = remember(v) { Animatable(1f) }; LaunchedEffect(v) { y.animateTo(0f, spring(.8f, 420f)) }
    Column(Modifier.fillMaxWidth().graphicsLayer { translationY = y.value * 260 * density }.clip(RoundedCornerShape(20.dp, 20.dp)).background(if (ok) th.keskSoft else th.sorSoft).semantics { liveRegion = LiveRegionMode.Polite }.padding(16.dp, 10.dp, 16.dp, 16.dp), Arrangement.spacedBy(12.dp)) {
        Rule(c = c.a(.6f), accent = c.a(.6f), lines = false, seed = v.pi + if (ok) 1 else 50); if (ok && l.combo >= 3 && l.combo % 2 == 1) T(t("combo", "n" to l.combo), F.italicBold, 17, th.zerDeep)
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) { Box(Modifier.size(44.dp), Alignment.Center) { Diamond(44, c); Ic(if (ok) "check" else "x", 21, Color.White, c) }
            Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) { T(title, F.display, 24, if (ok) th.keskDeep else th.sorDeep, 28)
                if (v.match) { if (v.slip) T(t("fewTries"), F.body, 16) } else if ((v.said || !ok || v.typo) && v.ans != null) T(v.ans, F.serif, 20)
                if (v.said && !v.heard.isNullOrEmpty()) T(t("heard", "h" to v.heard), F.italic, 16, th.muted); if (!v.said && v.mean != null) T(if (ok) "${v.ans} = ${v.mean}" else v.mean, F.body, 16, th.muted)
                if (!ok && !v.said && !v.match) WhyBox(v); if (ok && v.sentence) GoodTip(v) }
            if (v.ku != null) Spk(v.ku, size = 42) }
        Btn(t("cont"), kind = if (ok) Kind.Good else Kind.Bad) { l.next() }
    }
}
private val tipsShown = HashSet<String>()
@Composable private fun TipBox(content: @Composable ColumnScope.() -> Unit) = Column(Modifier.fillMaxWidth().padding(top = 4.dp).card(10, line = th.line2).padding(10.dp), Arrangement.spacedBy(3.dp), content = content)
@Composable private fun GoodTip(v: Info) { val tip = remember(v) { unitTipFor(v.ku ?: v.ans ?: "")?.takeIf { tipsShown.add(it.first) } } ?: return; TipBox { T(t("tipKind"), F.heavy, 13, th.keskDeep); T(tip.first, F.serif, 17); T(tip.second, F.body, 15, line = 20) } }
/** «Neden?»: why the answer was wrong. */
@Composable private fun WhyBox(v: Info) { val why = remember(v) { explain(v.given, v.ans ?: "", v.sentence, v.ku) } ?: return; var open by remember(v) { mutableStateOf(false) }
    if (!open) return Box(Modifier.heightIn(min = 40.dp).tap(t("whyQ")) { Sound.sfx("tap"); open = true }, Alignment.CenterStart) { BasicLink(t("whyQ"), th.sorDeep) }
    TipBox { v.given?.let { T(t("whyYours", "a" to it), F.body, 15, th.muted) }; why.lines.forEach { T(it, F.body, 15, line = 20) }; why.tip?.let { T(t("tipKind"), F.heavy, 13, th.muted); T(it.first, F.serif, 17); T(it.second, F.body, 15, line = 20) } } }
@Composable fun BasicLink(s: String, c: Color) = T(buildAnnotatedString { withStyle(SpanStyle(textDecoration = TextDecoration.Underline)) { append(s) } }, F.heavy, 15, c)

/* ================= exercises ================= */
@Composable private fun KindTag(icon: String, s: String, c: Color = th.keskDeep) = Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { Ic(icon, 19, c, th.bg); T(s, F.italicBold, 17, c) }
@Composable private fun Q(s: String) = T(s, F.display, 29, line = 34, modifier = Modifier.semantics { heading() })
@Composable private fun Say(text: String, wait: Long = 300) = LaunchedEffect(Unit) { delay(wait); Sound.speak(text) }
@Composable private fun Spks(ku: String, big: Int = 76, small: Int = 56) = Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), Arrangement.spacedBy(14.dp, Alignment.CenterHorizontally), Alignment.Bottom) { Spk(ku, size = big); Spk(ku, true, small) }
/** The same sentence is always said by the same person, from the course's own cast. */
fun speakerFor(text: String): String { val p = Course.people; if (p.isEmpty()) return "Juji"; var h = 0L; for (c in text) h = (h * 31 + c.code) and 0xFFFFFFFFL; return p[(h % p.size).toInt()] }

/** Someone says a line in a speech bubble. */
@Composable fun Says(text: String, voice: Boolean = true, who: String? = null, gloss: Boolean = false) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Alignment.Bottom) {
    if (who == null) Crane(104) else if (who == "Juji") Draw("hog", Modifier.size(96.dp)) else Box(Modifier.width(92.dp), Alignment.Center) { Person(who, 122) }
    val s = th.surface; val b = th.line2
    Box(Modifier.weight(1f).padding(bottom = 26.dp).drawBehind { val u = density; val r = CornerRadius(16 * u); drawRoundRect(b, cornerRadius = r); val y = size.height - 22 * u; drawPath(lozenge(1 * u, y, 9 * u), b); drawPath(lozenge(2.6f * u, y, 8.6f * u), s); drawRoundRect(s, Offset(1.5f * u, 1.5f * u), Size(size.width - 3 * u, size.height - 3 * u), CornerRadius(14.5f * u)) }.padding(14.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) { if (voice) Spk(text, size = 42); Column { if (gloss && voice && !Course.rtl) Gloss(text) else T(text, if (voice) F.serif else F.heavy, if (voice) 22 else 19, line = if (voice) 30 else 25); Course.latin(text)?.let { T(it, F.italic, 15, th.muted) } } }
    }
}
/** Known words have a dotted underline; a tap shows what they mean. */
@Composable fun Gloss(text: String, size: Int = 22) { val segs = remember(text) { segment(text) }; var open by remember(text) { mutableStateOf<Int?>(null) }; val dot = th.faint; val hint = !(Quling.s.tips["gloss"] ?: false) && segs.any { it.second != null }
    Column { FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) { segs.forEachIndexed { i, (s, m) -> if (m == null) T(s, F.serif, size, line = size * 1.4f) else T(s, F.serif, size, if (open == i) th.skyDeep else th.ink, size * 1.4f, modifier = Modifier.drawBehind { drawLine(dot, Offset(0f, this.size.height - 3 * density), Offset(this.size.width, this.size.height - 3 * density), 1.6f * density, pathEffect = PathEffect.dashPathEffect(floatArrayOf(2 * density, 3 * density))) }.clickable(null, null, onClickLabel = t("glossHint")) { open = if (open == i) null else i; if (hint) Quling.update { it.copy(tips = it.tips + ("gloss" to true)) } }) } }
        val o = open; if (o != null) Rise(o) { Box(Modifier.padding(top = 6.dp).clip(cut(10)).background(th.skySoft).padding(12.dp, 6.dp)) { T("${segs[o].first} = ${segs[o].second}", F.heavy, 15, th.skyDeep) } } else if (hint) T(t("glossHint"), F.italic, 14, th.muted) } }

internal enum class St { NONE, SEL, RIGHT, WRONG }
@Composable internal fun St.line() = when (this) { St.SEL -> th.sky; St.RIGHT -> th.kesk; St.WRONG -> th.sor; else -> th.line2 }
@Composable internal fun St.bg() = when (this) { St.SEL -> th.skySoft; St.RIGHT -> th.keskSoft; St.WRONG -> th.sorSoft; else -> th.surface }
@Composable internal fun St.ink() = when (this) { St.SEL -> th.skyDeep; St.RIGHT -> th.keskDeep; St.WRONG -> th.sorDeep; else -> th.muted }
internal fun st(judged: Boolean, right: Boolean, sel: Boolean) = if (judged) (if (right) St.RIGHT else if (sel) St.WRONG else St.NONE) else if (sel) St.SEL else St.NONE
@Composable internal fun Opt(label: String, i: Int, s: St, ku: Boolean, onClick: () -> Unit) = Lip(onClick, Modifier.fillMaxWidth().heightIn(min = 62.dp), s.bg(), s.line(), width = if (s == St.NONE) 1.5f else 2, pad = PaddingValues(14.dp, 11.dp), selected = s == St.SEL) { Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) { val c = if (s == St.NONE) th.line2 else s.line()
    Box(Modifier.size(28.dp).border(1.5.dp, c, cut(7, 3)), Alignment.Center) { T("${i + 1}", F.heavy, 13, s.ink()) }; T(label, if (ku) F.serif else F.semi, if (ku) 21 else 18, line = 26) } }
@Composable private fun Big(label: String, s: St, h: Int, modifier: Modifier, onClick: () -> Unit, content: @Composable () -> Unit) = Lip(onClick, modifier.heightIn(min = h.dp), s.bg(), s.line(), shape = cut(16), width = if (s == St.NONE) 1.5f else 2, pad = PaddingValues(10.dp), align = Alignment.Center, label = label, selected = s == St.SEL) { content() }

@Composable private fun Exercise(e: Ex, l: Session, live: Boolean) {
    val judged = live && l.verdict != null; var sel by remember { mutableStateOf<String?>(null) }; val free = live && l.verdict == null
    fun set(v: String?, get: () -> Info) { if (live && l.verdict == null) l.answer = Ans(v, get) }
    fun choose(o: String, get: () -> Info) { if (!free) return; Sound.sfx("tap"); sel = o; set(o, get) }
    when (e) {
        is Ex.New -> { val w = e.w; Say(w.ku); KindTag("star", t("newWord"), th.plum)
            Column(Modifier.fillMaxWidth().card(20).padding(20.dp), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) { Rule(seed = w.ku.length * 5); if (w.pic != null) Rise { Pic(w.pic, 96) }; T(w.ku, F.display, 42, line = 48, align = TextAlign.Center, modifier = Modifier.semantics { heading() }); Course.latin(w.ku)?.let { T(it, F.italic, 19, th.muted) }; T(mean(w), F.semi, 20, th.muted, 27, TextAlign.Center); Spks(w.ku, 68, 50); Rule(seed = w.ku.length * 9) }
            exampleFor(w.ku)?.let { x -> Rise(delay = 250) { Row(Modifier.fillMaxWidth().clip(cut()).background(th.skySoft).padding(14.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Spk(x.ku, size = 40); Column(Modifier.weight(1f)) { T(x.ku, F.serif, 19, line = 25); T(M(x.m), F.semi, 15, th.muted, 20) } } } } }
        is Ex.Pick -> { KindTag("chat", t("howSay")); Q(t("howSayQ", "w" to mean(e.w))); Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { e.opts.forEachIndexed { i, o -> Opt(o, i, st(judged, norm(o) == norm(e.w.ku), o == sel), true) { choose(o) { Info(norm(o) == norm(e.w.ku), e.w.ku, mean(e.w), e.w.ku) }; if (free) Sound.speak(o) } } } }
        is Ex.Mean -> { Say(e.w.ku); val new = remember { e.w.ku !in Quling.s.words }; if (new) KindTag("star", t("newWord"), th.plum); KindTag("chat", t("whatMeans")); Says(e.w.ku); Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { e.opts.forEachIndexed { i, o -> Opt(o, i, st(judged, norm(o) == norm(mean(e.w)), o == sel), false) { choose(o) { Info(norm(o) == norm(mean(e.w)), mean(e.w), null, e.w.ku) } } } } }
        is Ex.Listen -> { Say(e.w.ku); KindTag("ear", t("hearSelect")); Spks(e.w.ku, 88, 62); Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { e.opts.forEachIndexed { i, o -> Opt(o, i, st(judged, norm(o) == norm(e.w.ku), o == sel), true) { choose(o) { Info(norm(o) == norm(e.w.ku), e.w.ku, mean(e.w), e.w.ku) } } } } }
        is Ex.Pic -> { KindTag("star", t("pickPic")); Q(t("whichIs", "w" to mean(e.w))); e.cards.chunked(2).forEach { r -> Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { r.forEach { c -> Big(c.ku, st(judged, c.ku == e.w.ku, c.ku == sel), 152, Modifier.weight(1f), { if (free) Sound.speak(c.ku); choose(c.ku) { Info(c.ku == e.w.ku, e.w.ku, mean(e.w), e.w.ku) } }) { Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) { Pic(c.pic, 66); T(c.ku, F.serif, 19, align = TextAlign.Center) } } }; if (r.size == 1) Spacer(Modifier.weight(1f)) } } }
        is Ex.Match -> MatchEx(e, l, free)
        is Ex.Build -> BuildEx(e, l, free)
        is Ex.Fill -> { val toks = remember { e.s.ku.split(" ") }; val c = th.skyDeep; KindTag("chat", t("fill")); T(M(e.s.m), F.semi, 18, th.muted, 25)
            T(buildAnnotatedString { toks.forEachIndexed { j, k -> if (j == e.j) { withStyle(SpanStyle(c, textDecoration = TextDecoration.Underline)) { append(sel ?: "_____") }; if (k.last() in ".,!?") append(k.last()) } else append(k); append(" ") } }, F.serif, 27, line = 38)
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { e.opts.forEachIndexed { i, o -> Opt(o, i, st(judged, norm(o) == norm(e.ans), o == sel), true) { choose(o) { Info(norm(o) == norm(e.ans), e.s.ku, null, e.s.ku, sentence = true) } } } } }
        is Ex.Type -> TypeEx(e, l, free)
        is Ex.Speak -> SpeakEx(e, l, free)
        is Ex.Tip -> { val u = e.unit; KindTag("book", t("tipKind"), th.zerDeep); Q(u.ku); Column(Modifier.fillMaxWidth().card(16).padding(18.dp), Arrangement.spacedBy(12.dp)) { Rule(seed = u.ku.length * 3); u.tips.forEach { (k, m) -> Column(verticalArrangement = Arrangement.spacedBy(4.dp)) { T(if ("|" in k) M(k) else k, F.serif, 22, line = 28); T(M(m), F.body, 17, th.muted, 23) } } } }
        is Ex.Sound -> { Say(e.w.ku); KindTag("ear", t("soundKind")); Q(if (e.letters) t("soundLetterQ", "a" to e.opts[0], "b" to e.opts[1]) else t("soundPairQ")); Spks(e.w.ku)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { e.opts.forEach { o -> Big(o, st(judged, o == e.ans, o == sel), 104, Modifier.weight(1f), { choose(o) { Info(o == e.ans, if (e.letters) "${e.w.ku} · ${e.ans}" else e.ans, mean(e.w), e.w.ku) }; if (free && !e.letters) Sound.speak(o) }) { T(o, F.display, if (e.letters) 44 else 30) } } } }
        is Ex.TrueFalse -> { Say(e.s.ku); KindTag("check", t("tfKind")); Says(e.s.ku, who = speakerFor(e.s.ku)); Column(Modifier.fillMaxWidth().card(14, th.surface2).padding(14.dp), Arrangement.spacedBy(4.dp)) { T(t("tfMeans"), F.heavy, 13, th.muted); T(e.shown, F.semi, 20, line = 27) }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { listOf("t", "f").forEach { k -> val yes = k == "t"; val s = st(judged, yes == e.ok, k == sel); Big(t(if (yes) "tfTrue" else "tfFalse"), s, 70, Modifier.weight(1f), { choose(k) { Info(yes == e.ok, e.s.ku, M(e.s.m), e.s.ku, sentence = true) } }) { Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { Ic(if (yes) "check" else "x", 20, if (yes) th.keskDeep else th.sorDeep, s.bg()); T(t(if (yes) "tfTrue" else "tfFalse"), F.heavy, 19) } } } } }
    }
}
@Composable private fun MatchEx(e: Ex.Match, l: Session, free: Boolean) {
    val pairs = remember { e.pairs.distinctBy { norm(mean(it)) } }; val left = remember { pairs.shuffled() }; val right = remember { pairs.shuffled() }; var sel by remember { mutableStateOf<Pair<Boolean, String>?>(null) }; val ok = remember { mutableStateListOf<String>() }; var bad by remember { mutableStateOf(emptySet<Pair<Boolean, String>>()) }; var slip by remember { mutableStateOf(false) }; val go = rememberCoroutineScope()
    fun tap(isL: Boolean, k: String) { if (!free || k in ok) return; if (isL) Sound.speak(k); val s = sel; if (s == null || s.first == isL) { Sound.sfx("tap"); sel = isL to k; return }; sel = null
        if (s.second == k) { Sound.sfx("ok"); Quling.markWord(k, true); ok += k; if (ok.size == pairs.size) go.launch { delay(350); l.judge(Info(true, match = true, slip = slip)) } }
        else { Sound.sfx("bad"); slip = true; bad = setOf(s, isL to k); go.launch { delay(420); bad = emptySet() }; Quling.markWord(if (s.first) s.second else k, false); l.lose() } }
    KindTag("bolt", t("match")); Q(t("matchQ"))
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { listOf(true to left, false to right).forEach { (isL, ws) -> Column(Modifier.weight(1f), Arrangement.spacedBy(10.dp)) { ws.forEach { w -> val k = isL to w.ku; val s = if (w.ku in ok) St.RIGHT else if (k in bad) St.WRONG else if (sel == k) St.SEL else St.NONE; val a by animateFloatAsState(if (w.ku in ok) .4f else 1f, tween(350), label = "m"); val shake by animateFloatAsState(if (k in bad) 1f else 0f, spring(.15f, 900f), label = "sh")
        Lip({ tap(isL, w.ku) }, Modifier.fillMaxWidth().heightIn(min = 62.dp).graphicsLayer { alpha = a; translationX = shake * 6 * density }, s.bg(), s.line(), shape = cut(12), width = if (s == St.NONE) 1.5f else 2, pad = PaddingValues(10.dp, 8.dp), align = Alignment.Center, selected = s == St.SEL) { T(if (isL) w.ku else mean(w), if (isL) F.serif else F.semi, if (isL) 19 else 16, line = 22, align = TextAlign.Center) } } } } }
}
/** Navy tile with a gold rim: words you can pick up. */
@Composable fun Tile(s: String, ku: Boolean, ghost: Boolean = false, onClick: () -> Unit) = Lip(onClick, Modifier.heightIn(min = 52.dp).then(if (ghost) Modifier.clearAndSetSemantics {} else Modifier), if (ghost) th.surface2 else th.tile, if (ghost) th.line else th.tileRim, if (ghost) th.line else th.tileEdge, cut(10, 3), if (ghost) 1 else 4, enabled = !ghost, pad = PaddingValues(14.dp, 7.dp), align = Alignment.Center, label = s) { T(s, if (ku) F.serif else F.heavy, if (ku) 20 else 17, if (ghost) Color.Transparent else th.tileInk) }
@Composable private fun BuildEx(e: Ex.Build, l: Session, free: Boolean) {
    val picked = remember { mutableStateListOf<Int>() }; if (e.rev) Say(e.prompt)
    fun sync() { val s = picked.joinToString(" ") { e.toks[it] }; l.answer = Ans(s.ifEmpty { null }) { Info(norm(s) == norm(e.ans), e.ans, null, e.say, sentence = true) } }
    KindTag("chat", t(if (e.rev) "toBase" else "toKu")); Says(e.prompt, e.rev, speakerFor(e.ans + e.prompt), e.rev); val c = th.line2; val dir = if (!e.rev && Course.rtl) LayoutDirection.Rtl else LayoutDirection.Ltr
    CompositionLocalProvider(androidx.compose.ui.platform.LocalLayoutDirection provides dir) { FlowRow(Modifier.fillMaxWidth().heightIn(min = 124.dp).drawBehind { for (y in listOf(60, 122)) drawLine(c, Offset(0f, y * density), Offset(size.width, y * density), 1.5f * density) }.padding(vertical = 4.dp), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(8.dp)) { picked.toList().forEach { i -> key(i) { Rise { Tile(e.toks[i], !e.rev) { if (free) { Sound.sfx("tap"); picked.remove(i); sync() } } } } } } }
    FlowRow(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), Arrangement.spacedBy(8.dp)) { e.toks.forEachIndexed { i, s -> Tile(s, !e.rev, i in picked) { if (free && i !in picked) { Sound.sfx("tap"); if (!e.rev) Sound.speak(s); picked += i; sync() } } } }
}
private val CKB_KEYS = "ئ ا ب پ ت ج چ ح خ د ر ڕ ز ژ س ش ع غ ف ڤ ق ک گ ل ڵ م ن ھ ە و ۆ ی ێ".split(" ")
@Composable private fun TypeEx(e: Ex.Type, l: Session, free: Boolean) {
    val w = e.w; var v by remember { mutableStateOf("") }; if (!e.recall) Say(w.ku)
    fun put(x: String) { if (!free) return; v = x; l.answer = Ans(x.trim().ifEmpty { null }) { val a = norm(x); val d = (listOf(w.ku) + listOfNotNull(Course.latin(w.ku))).minOf { lev(a, norm(it)) }; val ok = d == 0 || (d == 1 && norm(w.ku).length > 4); Info(ok, w.ku, mean(w), w.ku, ok && d == 1) } }
    if (e.recall) { KindTag("chat", t("recallKind")); Q(t("recallQ", "w" to mean(w))) } else { KindTag("ear", t("hearType")); Spks(w.ku) }
    Field(v, ::put, t("typePh"), f = F.serif, size = 23, enabled = free, onDone = { l.check() })
    val keys = when (Course.id) { "ckb" -> if (Course.rtl) CKB_KEYS else listOf("ê", "î", "û", "ç", "ş", "ḧ", "ẍ", "ł", "ř"); "eng" -> emptyList(); "deu" -> listOf("ä", "ö", "ü", "ß"); "zza" -> listOf("ê", "î", "û", "ç", "ş", "ı", "ğ"); else -> listOf("ê", "î", "û", "ç", "ş") }
    CompositionLocalProvider(androidx.compose.ui.platform.LocalLayoutDirection provides if (Course.rtl) LayoutDirection.Rtl else LayoutDirection.Ltr) { FlowRow(Modifier.fillMaxWidth(), Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally), Arrangement.spacedBy(6.dp)) { keys.forEach { k -> Lip({ put(v + k) }, Modifier.size(if (Course.rtl) 40.dp else 50.dp, 50.dp), shape = cut(10), pad = PaddingValues(0.dp), align = Alignment.Center) { T(k, F.serif, 22) } } } }
}
@Composable private fun SpeakEx(e: Ex.Speak, l: Session, free: Boolean) {
    val w = e.w; val ctx = LocalContext.current; var st by remember { mutableStateOf("idle") }; var msg by remember { mutableStateOf<String?>(null) }; var peek by remember { mutableStateOf(!e.recall) }; val go = rememberCoroutineScope(); if (!e.recall) Say(w.ku)
    DisposableEffect(Unit) { onDispose { Speech.cancel() } }
    fun stop() { if (st != "rec") return; st = "busy"; if (!Speech.stop()) { st = "idle"; msg = t("sayErr"); return }
        go.launch { val h = Speech.recognize(); st = "idle"; if (h == null) { msg = t("sayNoNet"); return@launch }; if (h.isEmpty()) { msg = t("sayErr"); return@launch }; val ok = Speech.closeness(h, Course.arb[w.ku] ?: w.ku) >= Speech.PASS; l.judge(Info(ok, w.ku, ku = if (e.sent) null else w.ku, said = true, heard = h)); if (ok) { delay(350); Sound.speak(w.ku) } } }
    fun rec() { msg = null; Sound.stop(); if (!Speech.start()) { msg = t("sayErr"); return }; Sound.sfx("tap"); st = "rec"; go.launch { delay(if (e.sent) 8000 else 4500); stop() } }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { if (it) rec() else msg = t("sayNoMic") }
    KindTag("mic", t(if (e.recall) "pSpeak" else if (e.sent) "shadowKind" else "sayIt"))
    if (e.recall) { Q(t("howSayQ", "w" to mean(w))); if (peek || !free) Says(w.ku) else Btn(t("speakPeek"), kind = Kind.Ghost, icon = "spk") { peek = true; Sound.speak(w.ku) } } else { Says(w.ku); T(mean(w), F.semi, 17, th.muted, align = TextAlign.Center, modifier = Modifier.fillMaxWidth()) }
    Column(Modifier.fillMaxWidth().padding(vertical = 10.dp), Arrangement.spacedBy(16.dp), Alignment.CenterHorizontally) { val c = if (st == "rec") th.sor else th.kesk; val wave by rememberInfiniteTransition(label = "w").animateFloat(0f, 1f, infiniteRepeatable(tween(1100, easing = LinearOutSlowInEasing)), label = "w"); val red = th.sor
        Lip({ if (free) when (st) { "rec" -> stop(); "idle" -> if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) rec() else ask.launch(Manifest.permission.RECORD_AUDIO) } }, Modifier.size(116.dp, 122.dp).drawBehind { if (st == "rec") scale(1 + wave * .6f) { drawRoundRect(red, cornerRadius = CornerRadius(40 * density), alpha = (1 - wave) * .4f) } }, c, null, shape = cut(40, 14), depth = 6, enabled = free && st != "busy", pad = PaddingValues(0.dp), align = Alignment.Center, label = t(if (st == "rec") "sayStop" else "sayTap")) { if (st == "busy") Spinner() else Ic("mic", 56, Color.White, c) }
        T(t(when (st) { "rec" -> "sayStop"; "busy" -> "sayBusy"; else -> "sayTap" }), F.italicBold, 17, if (st == "rec") th.sorDeep else th.keskDeep); msg?.let { T(it, F.body, 16, th.sorDeep, 22, TextAlign.Center) } }
}
@Composable fun Spinner(size: Int = 40, c: Color = Color.White) { val r by rememberInfiniteTransition(label = "sp").animateFloat(0f, 360f, infiniteRepeatable(tween(1000, easing = LinearEasing)), label = "sp"); Box(Modifier.graphicsLayer { rotationZ = r }) { Diamond(size, c, false, 4f); Diamond(size / 3, c, modifier = Modifier.align(Alignment.Center)) } }

/* ================= results ================= */
@Composable fun SunMedal(size: Int = 150, icon: String? = null) { val k = remember { Animatable(.3f) }; LaunchedEffect(Unit) { k.animateTo(1f, spring(.5f, 260f)) }; val spin by rememberInfiniteTransition(label = "sun").animateFloat(0f, 360f, infiniteRepeatable(tween(40000, easing = LinearEasing)), label = "sun")
    Box(Modifier.graphicsLayer { scaleX = k.value; scaleY = k.value }, Alignment.Center) { Medallion(size, th.zer, th.sor, false); if (icon != null) Ic(icon, size * .42f, th.zerDeep) else Draw("sun", Modifier.size((size * .46f).dp).graphicsLayer { rotationZ = spin }, th.zer) } }
@Composable private fun ResultView(l: Session) { BackHandler { Nav.back() }; val s = Quling.s; val ctx = LocalContext.current; val u = l.unit?.ku ?: ""
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> Quling.update { it.copy(remind = com.okuyanstudio.jujilang.data.Remind(ok, 19, 0)) }; Reminders.schedule(ctx) }
    @Composable fun Msg(top: @Composable () -> Unit, a: String, b: String, more: @Composable () -> Unit = {}) = Scroller(center = true, gap = 18) { top(); Title(a); Lead(b); more(); Btn(t(if (l.end in listOf(End.FAIL, End.JUMP_FAIL, End.LEGEND_FAIL)) "home" else "contOn"), kind = if (l.end == End.FAIL) Kind.Ghost else Kind.Primary, onClick = Nav::back) }
    when (l.end) {
        End.FAIL -> Msg({ Crane(170, "sad") }, t("failTitle"), t("failText")) { Btn(t("practiceHeart"), kind = Kind.Sky) { Nav.swap(Route.Lesson(practice = "weak")) } }
        End.LEGEND_FAIL -> Msg({ Crane(170, "sad") }, t("legendFail"), t("legendFailText")); End.JUMP_FAIL -> Msg({ Crane(170, "sad") }, t("jumpFail"), t("jumpFailText"))
        End.LEGEND_PASS -> Msg({ SunMedal(180, "crown") }, t("legendPass"), t("legendPassText", "u" to u)); End.JUMP_PASS -> Msg({ Crane(180, "excited") }, t("jumpPass"), t("jumpPassText", "u" to u))
        End.STREAK -> Msg({ Column(horizontalAlignment = Alignment.CenterHorizontally) { val b by looped(500); Box(Modifier.graphicsLayer { scaleY = 1 + b * .06f; transformOrigin = TransformOrigin(.5f, 1f) }) { Ic("fire", 130, th.fire) }; CountUp(s.streak, size = 52, c = th.fire) } }, t("streakUp", "n" to s.streak), t("streakUpText")) { WeekDots() }
        else -> { val r = l.result ?: Done(0, 0, 0, 0, false, false, null); Scroller(center = true, gap = 18) {
            Box(contentAlignment = Alignment.BottomCenter) { SunMedal(if (r.weave != null) 140 else 180) }; Title(t(if (l.practice) "practiceDone" else if (r.acc == 100) "perfect" else "lessonDone"))
            Lead((if (r.goalHit) t("goalHit") + " " else "") + if (l.practice) t("heartWon") else if (r.gems > 0) t("gemsEarned", "n" to r.gems) else "")
            Rise(delay = 250) { Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp)) { val tr = Strings.index == 0
                @Composable fun RowScope.Box3(label: String, c: Color, v: @Composable () -> Unit) = Column(Modifier.weight(1f).card(14, line = c).padding(6.dp, 12.dp), Arrangement.spacedBy(2.dp), Alignment.CenterHorizontally) { T(label, F.heavy, 12, th.muted, align = TextAlign.Center); v() }
                Box3(t("totalXp"), th.zer) { CountUp(r.xp, "+", c = th.zerDeep) }; Box3(t("accuracy"), th.kesk) { CountUp(r.acc, if (tr) "%" else "", if (tr) "" else "%", c = th.keskDeep) }; Box3(t("time"), th.sky) { T("%d:%02d".format(r.secs / 60, r.secs % 60), F.display, 30, th.skyDeep) } } }
            r.weave?.let { (un, a, b) -> WovenNow(un, a, b) }
            if (s.remind == null) Rise(delay = 500) { Column(Modifier.fillMaxWidth().card().padding(14.dp), Arrangement.spacedBy(8.dp)) { T(t("remindAsk"), F.serif, 20); T(t("remindAskText"), F.body, 15, th.muted, 20); Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { Btn(t("remindNo"), Modifier.weight(1f), Kind.Ghost) { Quling.update { it.copy(remind = com.okuyanstudio.jujilang.data.Remind(false, 19, 0)) } }
                Btn(t("remindYes"), Modifier.weight(1f), Kind.Sky) { if (android.os.Build.VERSION.SDK_INT >= 33) ask.launch(Manifest.permission.POST_NOTIFICATIONS) else { Quling.update { it.copy(remind = com.okuyanstudio.jujilang.data.Remind(true, 19, 0)) }; Reminders.schedule(ctx) } } } } }
            Btn(t("contOn")) { if (r.streakUp) { Sound.sfx("fire"); l.end = End.STREAK } else Nav.back() }
        } }
    }
}
