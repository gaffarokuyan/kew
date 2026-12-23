package com.okuyanstudio.jujilang.screens

import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.interaction.*
import androidx.compose.foundation.lazy.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.*
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import com.okuyanstudio.jujilang.data.*
import com.okuyanstudio.jujilang.ui.*
import kotlin.math.*
import kotlin.random.Random

/* ================= tabs ================= */
private class Tab(val id: Int, val label: String, val icon: String)
private val TABS = listOf(Tab(0, "learn", "path"), Tab(1, "podTab", "pod"), Tab(2, "practice", "dumbbell"), Tab(3, "words", "words"), Tab(4, "profile", "user"))
@Composable fun Tabs() {
    val s = Quling.s; val eps = Podcasts.all.filter { it.course == s.course }; val vis = TABS.filter { it.id != 1 || !Course.foreign || eps.isNotEmpty() }
    if (vis.none { it.id == Nav.tab }) Nav.tab = 0
    val fresh = eps.any { it.audio != null && it.id !in s.pods }; val keep = rememberSaveableStateHolder()
    Column(Modifier.fillMaxSize().background(th.bg)) {
        TopBar()
        Box(Modifier.weight(1f)) { keep.SaveableStateProvider("${Nav.tab}-${s.course}") { when (Nav.tab) { 0 -> Learn(); 1 -> PodShelf(); 2 -> Practice(); 3 -> WordsTab(); else -> Profile() } } }
        val review = remember(s.words, s.rev, s.course) { s.rev?.d != today() && Quling.learned(s).size >= 4 }; TabBar(vis, fresh, review)
    }
    var away by remember { mutableIntStateOf(Play.daysAway()) }
    if (away > 0) { val take = { Play.takeBack(); Sound.sfx("chest"); Fx.confetti(); away = 0 }
        Sheet(take, center = true) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) { Crane(130, "excited"); Rule(accent = th.sor); Title(t("backTitle")); T(t("backText", "n" to Play.BACK_GEMS, "d" to away), F.body, 17, th.muted, 23, TextAlign.Center) }; Btn(t("backTake"), kind = Kind.Gold, icon = "gift", onClick = take) } }
}
/** Bottom bar with a gold lozenge that slides behind the chosen tab. */
@Composable private fun TabBar(vis: List<Tab>, fresh: Boolean, review: Boolean) {
    val i = vis.indexOfFirst { it.id == Nav.tab }.coerceAtLeast(0); val x by animateFloatAsState(i.toFloat(), spring(.62f, 260f), label = "tab"); val line = th.line; val gold = th.zer
    Column(Modifier.fillMaxWidth().background(th.surface).drawBehind { drawRect(line, size = size.copy(height = 1.5f * density)) }.navigationBarsPadding(), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.widthIn(max = 640.dp).fillMaxWidth().padding(8.dp, 0.dp, 8.dp, 7.dp).drawBehind { val cell = size.width / vis.size; val cx = cell * (x + .5f); val r = 25.5f * density
            fun loz(y: Float, c: Color) = drawPath(lozenge(cx, y, r), c, style = androidx.compose.ui.graphics.drawscope.Fill).also { drawPath(lozenge(cx, y, r), c, style = Stroke(5 * density, join = StrokeJoin.Round)) }
            scale(.86f, Offset(cx, 24 * density)) { loz(27 * density, gold.shade()); loz(23.5f * density, gold) } }) {
            vis.forEach { b -> val on = b.id == Nav.tab; Column(Modifier.weight(1f).heightIn(min = 66.dp).semantics(true) { contentDescription = t(b.label); selected = on; role = androidx.compose.ui.semantics.Role.Tab }.tap(t(b.label)) { Sound.sfx("tap"); Nav.tab = b.id }, Arrangement.Top, Alignment.CenterHorizontally) {
                Box(Modifier.height(48.dp), Alignment.Center) { val up by animateFloatAsState(if (on) 1f else 0f, spring(.5f, 400f), label = "up"); Box(Modifier.graphicsLayer { scaleX = 1 + up * .08f; scaleY = scaleX }) { Ic(b.icon, 26, if (on) th.ctaInk else th.faint, if (on) th.zer else th.surface) }; if ((b.id == 1 && fresh || b.id == 2 && review) && !on) Diamond(11, th.sor, modifier = Modifier.align(Alignment.TopEnd).offset(6.dp, 7.dp)) }
                T(t(b.label), if (on) F.heavy else F.body, 12, if (on) th.ink else th.muted, max = 1, modifier = Modifier.clearAndSetSemantics {})
            } }
        }
    }
}

/* ================= top bar ================= */
@Composable private fun Stat(label: String, icon: String, ic: Color, n: Int, c: Color, onClick: () -> Unit) = Lip({ Sound.sfx("tap"); onClick() }, Modifier.height(43.dp).widthIn(min = 66.dp), line = th.line, shape = cut(13), depth = 3, pad = PaddingValues(9.dp, 0.dp, 12.dp, 0.dp), align = Alignment.Center, label = label) { Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) { Ic(icon, 22, ic); T("$n", F.heavy, 17, c, max = 1) } }
@Composable fun TopBar() {
    val s = Quling.s; var sheet by remember { mutableStateOf<String?>(null) }; val close = { sheet = null }; val lit = s.last == today()
    Row(Modifier.fillMaxWidth().statusBarsPadding().height(60.dp).padding(horizontal = 14.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        Row(Modifier.heightIn(min = 44.dp).tap("${t("course")}: ${Course.info.name}") { sheet = "course" }.padding(horizontal = 4.dp), Arrangement.spacedBy(5.dp), Alignment.CenterVertically) { CourseBadge(s.course, 38); Ic("down", 15, th.muted) }
        Spacer(Modifier.weight(1f))
        Stat(t("streakAria", "n" to s.streak), if (lit) "fire" else "fireCold", if (lit) th.fire else th.faint, s.streak, if (lit) th.fire else th.muted) { sheet = "streak" }
        Stat(t("gemsAria", "n" to s.gems), "gem", th.sky, s.gems, th.skyDeep) { Nav.go(Route.Shop) }
        Stat(t("heartsAria", "n" to s.hearts), "heart", th.sor, s.hearts, th.sorDeep) { sheet = "hearts" }
    }
    when (sheet) {
        "hearts" -> Sheet(close) { T(t("shop"), F.italic, 17, th.muted); Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { Ic("gem", 26, th.sky); T(t("gemsN", "n" to s.gems), F.display, 26) }
            val wait = if (s.hearts < MAXH) ceil((HEART_MS - (System.currentTimeMillis() - s.heartAt)) / 60000.0).toInt() else 0
            T(t("heartsOf", "h" to s.hearts, "m" to MAXH) + if (wait > 0) " · " + t("nextHeart", "n" to wait) else "", F.body, 16, th.muted)
            ShopRow("heart", th.sor, t("refillTitle"), t("refillSub"), 350, s.hearts < MAXH) { buy(350, t("refilled")) { it.copy(hearts = MAXH) }; close() }; ShopRow("ice", th.sky, t("freezeTitle"), t("freezeSub", "n" to s.freeze), 200, s.freeze < 2) { buy(200, t("freezeBought")) { it.copy(freeze = it.freeze + 1) }; close() }
            T(t("shopNote"), F.body, 13, th.muted); Btn(t("shopAll"), kind = Kind.Sky) { close(); Nav.go(Route.Shop) }; Btn(t("close"), kind = Kind.Ghost, onClick = close) }
        "streak" -> Sheet(close) { Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) { Ic("fire", 56, th.fire); Column { T(t("streakTitle", "n" to s.streak), F.display, 26); T(t("bestStreak", "n" to s.best), F.body, 16, th.muted) } }; WeekDots(); T(t(if (lit) "streakDoneToday" else "streakTodo"), F.body, 16, th.muted); Btn(t("ok"), onClick = close) }
        "course", "script" -> Sheet(close) { if (sheet == "script") ScriptOptions { Quling.setScript(it); Quling.switchCourse("ckb"); close() } else {
            T(t("course"), F.display, 26); Course.offered(s.lang).forEach { c -> CourseRow(c, c.id == s.course) { if (c.id == "ckb" && s.ckbScript == null) sheet = "script" else { Quling.switchCourse(c.id); close() } } }
            if (s.course == "zza") T(t("courseNoteZza"), F.italic, 15, th.muted); if (Course.foreign) T(t("courseNoteForeign"), F.italic, 15, th.muted); if (s.course == "ckb") Btn(t("scriptSet"), kind = Kind.Ghost) { sheet = "script" } } }
    }
}
/** Spends gems; says so when there are not enough. */
fun buy(cost: Int, msg: String, f: (com.okuyanstudio.jujilang.data.State) -> com.okuyanstudio.jujilang.data.State): Boolean { if (Quling.s.gems < cost) { Sound.sfx("bad"); Fx.toast(t("notEnough")); return false }; Quling.update { f(it.copy(gems = it.gems - cost)) }; Sound.sfx("chest"); Fx.toast(msg); return true }
@Composable fun ShopRow(icon: String, c: Color, title: String, sub: String, cost: Int, on: Boolean, onBuy: () -> Unit) = Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Box(Modifier.size(50.dp).clip(cut(14)).background(th.surface2), Alignment.Center) { Ic(icon, 30, c, th.surface2) }; Column(Modifier.weight(1f)) { T(title, F.serif, 19); T(sub, F.body, 13, th.muted, 18) }; Btn("$cost", Modifier.widthIn(min = 92.dp), Kind.Sky, on, "gem", onClick = onBuy) }
@Composable fun ScriptOptions(pick: (String) -> Unit) { T(t("scriptQ"), F.display, 26); T(t("scriptNote"), F.body, 15, th.muted, 21); listOf(Triple("ar", "scriptAr", "سڵاو"), Triple("lat", "scriptLat", "Sillaw"), Triple("both", "scriptBoth", "سڵاو · Sillaw")).forEach { (k, l, ex) -> val on = Quling.s.ckbScript == k; Lip({ Sound.sfx("tap"); pick(k) }, Modifier.fillMaxWidth(), if (on) th.skySoft else th.surface, if (on) th.sky else th.line2, selected = on) { Column { T(ex, F.serif, 24); T(t(l), F.semi, 15, th.muted) } } } }
@Composable fun WeekDots() { val s = Quling.s; val names = tArr("days"); Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) { (6 downTo 0).forEach { b -> val d = java.time.LocalDate.now().minusDays(b.toLong()); val on = (s.xpLog[d.toString()] ?: 0) > 0
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) { T(names.getOrElse(d.dayOfWeek.value % 7) { "" }, F.heavy, 12, th.muted); Box(Modifier.size(36.dp), Alignment.Center) { Diamond(36, if (on) th.fire else th.line2, on); if (on) Ic("check", 16, Color.White, th.fire) else Diamond(6, th.line2) } } } } }

/* ================= the path ================= */
private val OFFS = intArrayOf(0, -50, -76, -50, 0, 50, 76, 50)
private sealed class Row_(val h: Int) { class Lvl(val l: String) : Row_(172); class Sec(val si: Int) : Row_(96); class Un(val u: CUnit) : Row_(72); class No(val n: Node, val off: Int, val prev: Int?, val next: Int?, val deco: Boolean) : Row_(108); data object End : Row_(270) }
private fun rows(): List<Row_> = buildList {
    Course.sections.forEachIndexed { si, sec -> if (si == 0 || Course.sections[si - 1].lvl != sec.lvl) add(Row_.Lvl(sec.lvl)); add(Row_.Sec(si))
        sec.units.forEach { u -> add(Row_.Un(u)); val ns = Course.nodesOf[u.id]!!; fun at(i: Int) = if (i in ns.indices) OFFS[i % 8] else null
    ns.forEachIndexed { i, n -> add(Row_.No(n, at(i)!!, at(i - 1), at(i + 1), abs(at(i)!!) == 76 && i < 4)) } } }
    add(Row_.End)
}
fun nodeTitle(n: Node) = when (n.type) { Stop.LEARN -> t("lesson", "n" to n.k); Stop.SENT -> t("sentences"); Stop.STORY -> n.unit.story!!.title; Stop.CHEST -> t("chest") }
private class Pop(val type: String, val unit: CUnit, val node: Node? = null, val gems: Int = 0)

@Composable fun Learn() {
    val s = Quling.s; val rows = remember(Course.rev) { rows() }; val cur = Quling.firstOpen(s); var pop by remember { mutableStateOf<Pop?>(null) }; val d = LocalDensityPx()
    val start = remember(Course.rev) { val ui = rows.indexOfFirst { it is Row_.Un && it.u.id == cur?.unit?.id }; val ni = rows.indexOfFirst { it is Row_.No && it.n.id == cur?.id }
        // Rest with the current unit's first stop just under the banner; deeper stops sit mid-screen.
        if (ui <= 2 && ni - ui <= 2) 0 to 0 else if (ni - ui <= 2) ui to (62 * d).toInt() else ni to (-250 * d).toInt() }
    val list = remember(Course.rev) { LazyListState(start.first, start.second) }
    LaunchedEffect(cur?.id) { val ni = rows.indexOfFirst { it is Row_.No && it.n.id == cur?.id }; val seen = list.layoutInfo.visibleItemsInfo; if (ni >= 0 && seen.isNotEmpty() && seen.none { it.index == ni }) list.animateScrollToItem(ni, (-250 * d).toInt()) }
    val top by remember(rows) { derivedStateOf { var i = list.firstVisibleItemIndex; var off = list.firstVisibleItemScrollOffset + 40 * d; while (i < rows.lastIndex && off > rows[i].h * d) { off -= rows[i].h * d; i++ }; (i downTo 0).firstNotNullOfOrNull { k -> when (val r = rows[k]) { is Row_.Un -> r.u; is Row_.No -> r.n.unit; else -> null } } ?: Course.units[0] } }
    val open: (Node) -> Unit = { n -> when {
        !Quling.unlocked(n) -> { Sound.sfx("bad"); Fx.toast(t("lockedFirst")) }
        n.type != Stop.CHEST -> { Sound.sfx("tap"); pop = Pop("node", n.unit, n) }
        s.done[n.id] == true -> { Sound.sfx("tap"); pop = Pop("legend", n.unit) }
        else -> { val g = 20 + Random.nextInt(4) * 5; Quling.update { it.copy(gems = it.gems + g, done = it.done + (n.id to true)) }; Sound.sfx("chest"); Fx.confetti(); pop = Pop("chest", n.unit, n, g) }
    } }
    Box(Modifier.fillMaxSize(), Alignment.TopCenter) {
        Sky(scroll = { list.firstVisibleItemIndex * 108f * d + list.firstVisibleItemScrollOffset })
        LazyColumn(Modifier.widthIn(max = 560.dp).fillMaxSize(), list, PaddingValues(16.dp, 98.dp, 16.dp, 30.dp)) { itemsIndexed(rows, contentType = { _, r -> r::class }) { _, r -> Box(Modifier.fillMaxWidth().height(r.h.dp), Alignment.Center) { when (r) {
            is Row_.Lvl -> LevelHead(r.l); is Row_.Sec -> SecHead(r.si)
            is Row_.Un -> if (r.u.index > 0) Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) { val c = th.unit(r.u.col); Box(Modifier.weight(1f).height(1.dp).background(th.line2)); Diamond(12, c)
                T(buildAnnotatedString { append(r.u.ku); withStyle(SpanStyle(th.muted, 15.sp, fontFamily = F.body)) { append("  " + M(r.u.name)) } }, F.italicBold, 18, align = TextAlign.Center, max = 1, modifier = Modifier.weight(4f, false).semantics { heading() }); Diamond(12, c); Box(Modifier.weight(1f).height(1.dp).background(th.line2)) }
            is Row_.No -> PathStop(r, cur?.id == r.n.id, cur?.unit?.id == r.n.unit.id) { open(r.n) }
            Row_.End -> Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) { Rule(Modifier.width(160.dp)); Crane(110); T(t(when (Course.id) { "zza" -> "pathEndZza"; "ckb" -> "pathEndCkb"; "eng" -> "pathEndEng"; "deu" -> "pathEndDeu"; else -> "pathEnd" }, "u" to Course.units.size, "n" to Course.nodes.size, "w" to Course.word.size), F.italic, 17, th.muted, 24, TextAlign.Center, modifier = Modifier.widthIn(max = 320.dp)) }
        } } } }
        Banner(top) { jump -> Sound.sfx("tap"); pop = Pop(if (jump) "jump" else "guide", top) }
    }
    pop?.let { PopSheet(it) { pop = null } }
}
@Composable fun LocalDensityPx() = androidx.compose.ui.platform.LocalDensity.current.density

@Composable private fun LevelHead(l: String) { val c = th.level(l); Column(verticalArrangement = Arrangement.spacedBy(14.dp)) { Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) { Box(Modifier.size(88.dp), Alignment.Center) { Medallion(88, c, core = false); T(l, F.display, 25, c) }
    Column(Modifier.weight(1f)) { val s = t("levelStart", "l" to l); T(s, F.display, if (s.length > 19) 19 else 24, line = 28, max = 1, modifier = Modifier.semantics { heading() }); T(t("level$l"), F.semi, 14, th.muted, 19, max = 2) } }; Rule(c = c, accent = c, h = 12, seed = l.hashCode()) } }
@Composable private fun SecHead(si: Int) { val s = Quling.s; val sec = Course.sections[si]; val ns = sec.units.flatMap { Course.nodesOf[it.id]!! }; Column(horizontalAlignment = Alignment.CenterHorizontally) { T("${t("section")} ${si + 1}   ${ns.count { s.done[it.id] == true }}/${ns.size}", F.heavy, 13, th.muted); T(M(sec.name), F.display, 28, line = 34, max = 1, modifier = Modifier.semantics { heading() }) } }
/** Always names the unit under the reader's thumb; its button opens the guide, or the skip test for a locked unit. */
@Composable private fun Banner(u: CUnit, onGuide: (Boolean) -> Unit) { val s = Quling.s; val ns = Course.nodesOf[u.id]!!; val open = Quling.unlocked(ns[0], s); val jump = !open && u.index > 0; val c by androidx.compose.animation.animateColorAsState(if (open) th.unit(u.col) else th.lockedDeep, tween(300), label = "ban")
    Box(Modifier.widthIn(max = 560.dp).fillMaxWidth().background(Brush.verticalGradient(.8f to th.bg, 1f to th.bg.a(0f))).padding(16.dp, 6.dp, 16.dp, 10.dp)) {
        Lip({ onGuide(jump) }, Modifier.fillMaxWidth().height(76.dp), c, null, c.shade(.7f), cut(14, 6), pad = PaddingValues(0.dp), label = "${u.ku}. ${t(if (jump) "jump" else "guide")}") {
            Rule(Modifier.align(Alignment.BottomStart).padding(10.dp, 0.dp, 72.dp, 4.dp), Color.White.a(.24f), Color.White.a(.24f), 9, u.index + 5, false)
            Row(Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f).padding(16.dp, 0.dp, 10.dp, 8.dp)) { T("${Course.level(u)} · ${t("unit")} ${u.index + 1} · ${M(u.name)}   ${ns.count { s.done[it.id] == true }}/${ns.size}", F.heavy, 13, Color.White.a(.9f), max = 1); T(u.ku, F.display, 24, Color.White, 30, max = 1) }
                Box(Modifier.fillMaxHeight().width(1.dp).background(Color.White.a(.25f))); Box(Modifier.width(64.dp), Alignment.Center) { Ic(if (jump) "jump" else "book", 26, Color.White, c) } }
        }
    }
}

@Composable private fun PathStop(r: Row_.No, cur: Boolean, here: Boolean, onClick: () -> Unit) {
    val s = Quling.s; val n = r.n; val done = s.done[n.id] == true; val open = Quling.unlocked(n, s); val uc = th.unit(n.unit.col); val label = "${n.unit.ku}: ${nodeTitle(n)}"
    Cord(r.off, r.prev, r.next, open, done)
    if (r.deco) Box(Modifier.fillMaxSize().padding(horizontal = 4.dp), if (r.off < 0) Alignment.CenterEnd else Alignment.CenterStart) { if (here) LiveCrane(124, Modifier.offset(y = (-6).dp)) { Sound.sfx("tap"); if (!Course.foreign) Sound.speak("Silav") } else Box(Modifier.graphicsLayer { alpha = .34f }) { Medallion(80, uc, core = false) } }
    if (n.type == Stop.CHEST) Box(Modifier.offset(r.off.dp).semantics(true) { contentDescription = label }.tap(label, onClick = onClick), Alignment.Center) {
        val b by looped(700); Box(Modifier.graphicsLayer { if (open && !done) { rotationZ = (b - .5f) * 7; scaleX = 1 + b * .05f; scaleY = scaleX } }) { Chest(82, done, !open) }
        if (done) { val lg = n.unit.id in s.legend; Box(Modifier.align(Alignment.TopEnd).offset(12.dp, (-12).dp).size(36.dp), Alignment.Center) { Diamond(36, th.zer); if (!lg) Diamond(28, th.surface); Ic("crown", 17, if (lg) th.ctaInk else th.zerDeep, if (lg) th.zer else th.surface) } }
        return@Box
    } else {
        val c = if (done) th.zer else if (open) uc else th.locked; val lip = if (done) th.zer.shade() else if (open) uc.shade(.66f) else th.line2; val pct = Quling.pct(n.unit.id, s); val line = th.line; val pulse by looped(1100); val rim = if (open) Color.White.a(.28f) else Color.Transparent
        val src = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }; val p by src.collectIsPressedAsState(); val sink by animateFloatAsState(if (p) 1f else 0f, if (p) tween(50) else spring(.4f, 600f), label = "sink")
        Box(Modifier.offset(r.off.dp).size(96.dp).semantics(true) { contentDescription = label; if (!open) disabled() }.clickable(src, null, onClick = onClick).drawBehind {
            val u = density; val m = size.width / 2; val my = size.height / 2 - 3 * u
            fun loz(y: Float, k: Float, col: Color) { val q = lozenge(m, y, (k - 7) * u); drawPath(q, col); drawPath(q, col, style = Stroke(14 * u, join = StrokeJoin.Round)) }
            if (cur) { val rr = 57 * u; val q = lozenge(m, my + 3 * u, rr); drawPath(lozenge(m, my + 3 * u, rr + (4 + pulse * 7) * u), uc, .22f * (1 - pulse), Stroke(5 * u, join = StrokeJoin.Round)); drawPath(q, line, style = Stroke(6 * u, join = StrokeJoin.Round)); val per = 4 * sqrt(2f) * rr; drawPath(q, uc, style = Stroke(6 * u, cap = StrokeCap.Round, join = StrokeJoin.Round, pathEffect = PathEffect.dashPathEffect(floatArrayOf(per * max(.03f, pct), per)))) }
            loz(my + 6 * u, 43f, lip); loz(my + sink * 5 * u, 43f, c); drawPath(lozenge(m, my + sink * 5 * u, 31 * u), rim, style = Stroke(2 * u, join = StrokeJoin.Round))
        }, Alignment.Center) { Box(Modifier.offset(y = (-3 + sink * 5).dp)) { Ic(if (done) "check" else if (!open) "lock" else when (n.type) { Stop.STORY -> "story"; Stop.SENT -> "chat"; else -> "star" }, 29, if (!open) th.lockedDeep else if (done) th.ctaInk else Color.White, c) } }
        if (cur) { val b by looped(650); val left = r.off > 0; Box(Modifier.offset((r.off + if (left) -108 else 108).dp, (-2).dp).graphicsLayer { translationX = (if (left) 5 else -5) * b * density }.clearAndSetSemantics {}.tap(onClick = onClick), Alignment.Center) {
            Diamond(12, th.ink, modifier = Modifier.align(if (left) Alignment.CenterEnd else Alignment.CenterStart).offset((if (left) 5 else -5).dp)); Box(Modifier.clip(cut(10)).background(th.ink).padding(14.dp, 7.dp)) { T(t("start"), F.heavy, 15, th.bg, max = 1) } } }
    }
}
/** The woven cord between stops: gold where you have been, pale ahead. */
@Composable private fun Cord(off: Int, prev: Int?, next: Int?, up: Boolean, down: Boolean) { val zer = th.zer; val pale = th.line2; val lock = th.locked
    Canvas(Modifier.fillMaxSize()) { val u = density; val x = size.width / 2 + off * u; val h = size.height / 2
        fun half(o: Int, dir: Int, on: Boolean) { val m = size.width / 2 + (off + o) / 2f * u; val p = Path().apply { moveTo(x, h); cubicTo(x, h + dir * h / 2, (x + m) / 2, h + dir * h * .75f, m, h + dir * h) }
            drawPath(p, if (on) zer.shade(.78f) else pale, if (on) 1f else .6f, Stroke(13 * u)); drawPath(p, if (on) zer else lock, style = Stroke(9 * u)); drawPath(p, if (on) Color(0xFFFFF4DC) else pale, style = Stroke(5 * u, pathEffect = PathEffect.dashPathEffect(floatArrayOf(2.5f * u, 7 * u)))) }
        if (next != null) half(next, 1, down); if (prev != null) half(prev, -1, up) } }

@Composable private fun PopSheet(p: Pop, close: () -> Unit) { val u = p.unit; val c = th.unit(u.col); when (p.type) {
    "chest" -> Sheet(close, true) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) { Rise { Chest(130, true) }; Title(t("gemsWon", "n" to p.gems), size = 28); T(t("chestText"), F.body, 16, th.muted, align = TextAlign.Center) }
        Row(Modifier.fillMaxWidth().clip(cut()).background(c.a(.14f)).padding(12.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Crane(64, "excited"); Column { T(t("unitDone", "u" to u.ku), F.serif, 18); T(t("unitDoneText"), F.body, 13, th.muted) } }
        WovenNow(u, 0f, 1f); Btn(t("kilim"), kind = Kind.Ghost) { close(); Nav.go(Route.Kilim) }; Btn(t("cont"), onClick = close) }
    "node" -> { val n = p.node!!; Sheet(close, tint = c) { val w = Color.White; T("${u.ku}, ${M(u.name)}", F.italic, 17, w.a(.9f)); T(nodeTitle(n), F.display, 34, w, 38)
        T(if (n.type == Stop.LEARN) u.words.slice(n.range).joinToString(" · ") { it.ku } else t(if (n.type == Stop.SENT) "descSent" else "descStory"), if (n.type == Stop.LEARN) F.serif else F.semi, if (n.type == Stop.LEARN) 20 else 17, w, 27); Rule(c = w.a(.4f), accent = w.a(.4f), seed = u.index + 11)
        Btn("${t(if (Quling.s.done[n.id] == true) "again" else "start")} · +${if (n.type == Stop.STORY) 15 else 10} XP", color = w, ink = c.shade(.8f)) { close(); Nav.go(if (n.type == Stop.STORY) Route.Story(n.id) else Route.Lesson(n.id)) } } }
    "legend" -> Sheet(close, true) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) { Ic("crown", 76, th.zer); Title(t("legendTitle", "u" to u.ku), size = 26); T(t(if (u.id in Quling.s.legend) "legendDone" else "legendText"), F.body, 16, th.muted, 22, TextAlign.Center) }; Btn(t("legend")) { close(); Nav.go(Route.Lesson(legend = u.id)) }; Btn(t("close"), kind = Kind.Ghost, onClick = close) }
    "jump" -> Sheet(close, true) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) { Ic("jump", 68, c); Title(t("jumpTitle", "u" to u.ku), size = 26); T(t("jumpText"), F.body, 16, th.muted, 22, TextAlign.Center) }; Btn(t("startTest")) { close(); Nav.go(Route.Lesson(jump = u.id)) }; Btn(t("close"), kind = Kind.Ghost, onClick = close) }
    else -> Sheet(close) { T("${t("guide")}, ${M(u.name)}", F.italic, 17, th.muted); T(u.ku, F.display, 34, line = 38); Rule(c = c)
        if (u.id == "silav") { T(t("guideAlpha"), F.body, 16, th.muted); FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { listOf("ê" to "e", "e" to "e / ä", "î" to "i", "i" to "ı", "û" to "uː", "x" to "χ", "q" to "q", "w" to "w").forEach { (a, b) -> Column(Modifier.width(66.dp).card(10).tap(a) { Sound.speak(a) }.padding(6.dp), horizontalAlignment = Alignment.CenterHorizontally) { T(a, F.display, 24); T(b, F.body, 12, th.muted) } } } }
        u.tips.forEach { (k, v) -> val z = th.zer; Column(Modifier.fillMaxWidth().drawBehind { drawRect(z, size = size.copy(width = 3 * density)) }.padding(14.dp, 8.dp, 0.dp, 8.dp), Arrangement.spacedBy(2.dp)) { T(if ("|" in k) M(k) else k, F.serif, 18); T(M(v), F.body, 16, th.muted, 22) } }
        u.note?.let { T(M(it), F.semi, 16, line = 23) }; H2(t("keyPhrases"))
        u.sents.forEach { x -> Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) { Spk(x.ku, size = 40); Column(Modifier.weight(1f)) { T(x.ku, F.serif, 18); T(M(x.m), F.body, 15, th.muted) } } }
        Btn(t("gotIt"), onClick = close) }
} }
