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
import androidx.compose.ui.input.pointer.pointerInput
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

/* ================= shelf ================= */
private class Show(val img: String, val title: String, val lead: String)
private fun show(h: String) = when (h) { "Avesta" -> Show("podcast/avesta-hero.jpg", "Avesta's Corner", "podLeadEng"); "Dilan" -> Show("podcast/dilan-hero.jpg", "Kaffeepause mit Dilan", "podLeadDeu"); else -> Show("podcast/quling-hero.jpg", "Bi Quling re", "podLead") }
private fun script() = if (Course.id == "ckb") Course.script else null
/** Episode picture; a woven medallion stands in while it loads or when offline. */
@Composable fun PodCover(e: Episode, modifier: Modifier) { val c = th.level(e.lvl); Box(modifier.background(Brush.linearGradient(listOf(c, c.shade(.5f)))), Alignment.Center) { Ic("pod", 30, Color.White, c); if (e.cover != null) coil3.compose.AsyncImage(e.cover, null, Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Crop) } }
@Composable fun PodShelf() {
    val s = Quling.s; val eps = Podcasts.of(s.course); val levels = eps.map { it.lvl }.distinct(); val lvl = s.podLvl[s.course]?.takeIf { it in levels } ?: levels.firstOrNull { l -> eps.any { it.lvl == l && it.id !in s.pods } } ?: levels.firstOrNull(); val sh = show(Podcasts.host(s.course)); val navy = Color(0xFF1F2A5A)
    LazyColumn(Modifier.fillMaxSize().wrapContentWidth().widthIn(max = 560.dp), contentPadding = PaddingValues(18.dp, 10.dp, 18.dp, 30.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { Box(Modifier.fillMaxWidth().aspectRatio(16 / 9.5f).clip(cut(22, 6)).background(th.panel)) { Photo(sh.img, Modifier.fillMaxSize()); Box(Modifier.fillMaxSize().background(Brush.verticalGradient(.35f to navy.a(0f), 1f to navy.a(.94f)))); Column(Modifier.align(Alignment.BottomStart).padding(16.dp, 14.dp), Arrangement.spacedBy(4.dp)) { T(sh.title, F.display, 29, Color.White, 33, modifier = Modifier.semantics { heading() }); T(t(sh.lead), F.body, 15, Color.White, 20) } } }
        if (lvl == null) item { Lead(t("podEmpty")) } else { item { Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(6.dp)) { levels.forEach { l -> val on = l == lvl; val c = th.level(l); val all = eps.filter { it.lvl == l }; Lip({ Sound.sfx("tap"); Quling.update { it.copy(podLvl = it.podLvl + (it.course to l)) } }, Modifier.weight(1f), if (on) c else th.surface, if (on) null else th.line2, if (on) c.shade() else th.line2, cut(12), 3, pad = PaddingValues(4.dp, 8.dp), align = Alignment.Center, selected = on) { Column(horizontalAlignment = Alignment.CenterHorizontally) { T(l, F.display, 19, if (on) Color.White else th.ink, 22); T("${all.count { it.id in s.pods }}/${all.size}", F.semi, 12, if (on) Color.White else th.muted, 14) } } } } }
            items(eps.filter { it.lvl == lvl }, { it.id }) { e -> val done = e.id in s.pods; Lip({ Sound.sfx("tap"); Nav.go(Route.Episode(e.id)) }, Modifier.fillMaxWidth(), shape = cut(18), pad = PaddingValues(10.dp)) { Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) { PodCover(e, Modifier.size(86.dp).clip(cut(14))); Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) { Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) { Diamond(10, th.level(e.lvl)); T(t("podEp", "n" to e.n) + (e.dur?.let { " · ${Podcasts.clock(it)}" } ?: ""), F.semi, 13, th.muted, modifier = Modifier.weight(1f)); if (done) Box(Modifier.size(24.dp), Alignment.Center) { Diamond(24, th.kesk); Ic("check", 11, Color.White, th.kesk) } else if (Podcasts.saved(e) != null) Ic("saved", 16, th.kesk) }; T(e.shownTitle(script()), F.serif, 19, line = 24, max = 2); T(M(e.name), F.body, 14, th.muted, 19, max = 2) } } } } }
    }
}

/* ================= player ================= */
private class Pod(e: Episode, private val go: CoroutineScope) {
    var on by mutableStateOf(false); private set; var pos by mutableFloatStateOf(0f); private set; var dur by mutableFloatStateOf(e.dur?.toFloat() ?: 0f); private set; var busy by mutableStateOf(false); private set; var speed by mutableFloatStateOf(1f); private set
    private val src = Podcasts.saved(e)?.path ?: e.audio; private var p: android.media.MediaPlayer? = null; private var ready = false; private var tick: Job? = null; private var want = 0f
    fun play(at: Float? = null) {
        if (src == null) return; Sound.stop(); if (at != null) want = at else if (dur > 0 && pos >= dur - .3f) want = 0f else want = pos; val m = p; if (m != null) { if (ready) start(m); return }; busy = true
        p = android.media.MediaPlayer().apply { setAudioAttributes(android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build())
            setOnPreparedListener { ready = true; busy = false; dur = it.duration / 1000f; start(it) }; setOnCompletionListener { on = false; pos = dur; tick?.cancel() }; setOnErrorListener { _, _, _ -> release(); Fx.toast(t("sayNoNet")); true }; runCatching { setDataSource(src); prepareAsync() }.onFailure { busy = false } }
    }
    private fun start(m: android.media.MediaPlayer) { seekTo(want); m.start(); rate(speed); on = true; tick?.cancel(); tick = go.launch { while (isActive) { runCatching { pos = m.currentPosition / 1000f }; delay(200) } } }
    private fun seekTo(s: Float) { want = s; pos = s; if (ready) runCatching { p?.seekTo((s * 1000).toInt()) } }
    fun seek(s: Float) = seekTo(s.coerceIn(0f, max(0f, dur - .2f)))
    fun pause() { if (on) runCatching { p?.pause() }; on = false; tick?.cancel() }
    fun rate(v: Float) { speed = v; if (ready) runCatching { p?.let { if (it.isPlaying) it.playbackParams = it.playbackParams.setSpeed(v) } } }
    fun release() { on = false; busy = false; ready = false; tick?.cancel(); p?.release(); p = null }
}
@Composable fun EpisodeScreen(id: String) {
    val e = Podcasts.byId(id) ?: return NotYet(t("podTitle")); val go = rememberCoroutineScope(); val pod = remember(id) { Pod(e, go) }; DisposableEffect(id) { onDispose { pod.release(); Sound.stop() } }; var step by remember { mutableIntStateOf(0) }; var right by remember { mutableIntStateOf(0) }; var puz by remember { mutableStateOf(0 to 0) }; var got by remember { mutableIntStateOf(0) }; val c = th.level(e.lvl)
    var dl by remember { mutableStateOf(if (Podcasts.saved(e) != null) "yes" else "no") }
    fun finish(r: Int, n: Int) { puz = r to n; got = (if (e.id !in Quling.s.pods) 10 + right * 2 else 3 + right) + r * 2; Quling.update { it.copy(pods = it.pods + (e.id to System.currentTimeMillis())) }; win(got); step = 3 }
    Page { ScreenHead("${e.lvl} · ${t("podEp", "n" to e.n)}", right = { if (e.audio != null) { val l = t(when (dl) { "yes" -> "podSaved"; "busy" -> "podDling"; else -> "podDl" }); Row(Modifier.heightIn(min = 44.dp).tap(l, dl == "no") { dl = "busy"; go.launch { val ok = Podcasts.download(e); dl = if (ok) "yes" else "no"; if (!ok) { Sound.sfx("bad"); Fx.toast(t("podDlErr")) } } }, Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { Ic(if (dl == "yes") "saved" else "dl", 18, if (dl == "yes") th.kesk else th.ink); T(l, F.heavy, 13, if (dl == "yes") th.keskDeep else th.ink) } } })
        when (step) { 0 -> Listen(e, pod, c) { pod.pause(); Sound.stop(); step = if (e.quiz.isEmpty()) 2 else 1 }
            1 -> Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(18.dp), Arrangement.spacedBy(14.dp)) { Quiz(remember { e.quiz.mapIndexed { i, q -> Quiz1(q.o.map { M(it) }.shuffled(), M(q.o[q.a])) { T(t("podQ", "i" to i + 1, "n" to e.quiz.size), F.heavy, 14, th.muted); T(M(q.q), F.display, 25, line = 31) } } }) { right = it; step = 2 } }
            2 -> Puzzle(e, c, ::finish)
            else -> Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(18.dp), Arrangement.spacedBy(16.dp)) { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) { Avatar(Podcasts.host(e.course), 110); Title(t("podDone")); Lead("${t("podScore", "r" to right, "n" to e.quiz.size)} · +$got XP"); if (puz.second > 0) Lead(t("puzScore", "r" to puz.first, "n" to puz.second)) }
                Podcasts.of(e.course).let { l -> l.getOrNull(l.indexOfFirst { it.id == e.id } + 1) }?.let { n -> Lip({ Sound.sfx("tap"); Nav.swap(Route.Episode(n.id)) }, Modifier.fillMaxWidth(), shape = cut(18), pad = PaddingValues(12.dp)) { Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) { PodCover(n, Modifier.size(72.dp).clip(cut())); Column(Modifier.weight(1f)) { T(t("podNext"), F.heavy, 13, th.muted); T(n.shownTitle(script()), F.serif, 19, max = 2); T(M(n.name), F.body, 14, th.muted, max = 1) }; Ic("play", 22, th.level(n.lvl)) } } }; Btn(t("contOn"), onClick = Nav::back) } }
    }
}
@Composable private fun ColumnScope.Listen(e: Episode, pod: Pod, c: Color, quiz: () -> Unit) {
    val sc = script(); val list = rememberLazyListState(); val open = remember { mutableStateListOf<Int>() }; var all by remember { mutableStateOf(false) }; val cur by remember { derivedStateOf { if (e.audio == null || pod.pos == 0f && !pod.on) -1 else e.lineAt(pod.pos.toDouble()) } }; val solo = e.lines.all { it.s == e.lines[0].s }; val u = LocalDensityPx(); fun main(l: PodLine) = if (sc == "lat" && l.lat != null) l.lat else l.t
    LaunchedEffect(cur, pod.on) { if (cur >= 0 && pod.on && !list.isScrollInProgress) list.animateScrollToItem(cur + 1, (-150 * u).toInt()) }; val go = rememberCoroutineScope()
    Box(Modifier.weight(1f)) { LazyColumn(Modifier.fillMaxSize(), list, PaddingValues(18.dp, 0.dp, 18.dp, if (e.audio != null) 190.dp else 24.dp)) {
        item { Column(Modifier.padding(bottom = 10.dp), Arrangement.spacedBy(12.dp)) { Box(Modifier.fillMaxWidth().height(290.dp).clip(cut(26, 8))) { PodCover(e, Modifier.fillMaxSize()); Box(Modifier.fillMaxSize().background(Brush.verticalGradient(.25f to Color.Transparent, 1f to Color(0xE80B0A12)))); Column(Modifier.align(Alignment.BottomStart).padding(18.dp, 16.dp), Arrangement.spacedBy(4.dp)) { T(listOfNotNull(e.dur?.let { Podcasts.clock(it) }, if (solo) "${t("podHost")}: ${e.lines[0].s}" else null).joinToString(" · "), F.semi, 14, Color.White); T(e.shownTitle(sc), F.display, 31, Color.White, 38); if (sc == "both" && e.titleLat != null) T(e.titleLat, F.italic, 17, Color.White); T(M(e.name), F.semi, 16, Color.White.a(.9f)) } }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) { T(M(e.sub), F.body, 14, th.muted, 20, modifier = Modifier.weight(1f)); T(t("podTrans"), F.heavy, 14); Toggle(all, t("podTrans")) { all = it } }; T(t(if (e.audio != null) "podHint" else "podReadMode"), F.italic, 15, th.muted, 20) } }
        itemsIndexed(e.lines) { i, l -> val on = i == cur; val first = i == 0 || e.lines[i - 1].s != l.s; Row(Modifier.fillMaxWidth().padding(top = if (first) 8.dp else 4.dp), Arrangement.spacedBy(10.dp)) { if (!solo) Box(Modifier.width(42.dp)) { if (first) Avatar(l.s, 42) }
            Column(Modifier.weight(1f).clip(cut(16)).background(if (on) c.a(.18f) else if (solo) Color.Transparent else th.surface).then(if (on) Modifier.border(1.5.dp, c, cut(16)) else Modifier).tap("${l.s}: ${main(l)}") { Sound.sfx("tap"); if (e.audio != null && l.at != null) pod.play(l.at.toFloat()) else Sound.speak(l.t); if (!open.remove(i)) open += i }.padding(14.dp, 10.dp), Arrangement.spacedBy(4.dp)) { if (first && !solo) T(l.s, F.heavy, 13, th.muted); T(main(l), F.serif, if (solo) 21 else 19, if (cur in 0..<Int.MAX_VALUE && !on && i < cur) th.muted else th.ink, if (solo) 31 else 28); if (sc == "both" && l.lat != null) T(l.lat, F.italic, 15, th.muted, 20); if (all || i in open) T(M(l.m), F.body, 16, th.keskDeep, 22) } } }
        item { Column(Modifier.padding(top = 20.dp), Arrangement.spacedBy(14.dp)) { H2(t("podWords")); e.words.indices.chunked(2).forEach { r -> Row(Modifier.height(IntrinsicSize.Max), Arrangement.spacedBy(10.dp)) { r.forEach { k -> val w = e.word(k, 0)!!; val lat = e.word(k, 2); val root = w.lowercase(Locale.ROOT).split(" ")[0].let { it.take(max(3, it.length - 1)) }; val at = if (e.audio == null) -1 else e.lines.indexOfFirst { it.at != null && root in it.t.lowercase(Locale.ROOT) }
            Row(Modifier.weight(1f).fillMaxHeight().card().tap("$w, ${M(e.word(k, 1))}") { Sound.sfx("tap"); if (at >= 0) { pod.play(e.lines[at].at!!.toFloat()); go.launch { list.animateScrollToItem(at + 1, (-150 * u).toInt()) } } else Sound.speak(w) }.padding(12.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) { Column(Modifier.weight(1f)) { T(if (sc == "lat" && lat != null) lat else w, F.serif, 18, line = 24); if (sc == "both" && lat != null) T(lat, F.italic, 14, th.muted); T(M(e.word(k, 1)), F.body, 14, th.muted, 18) }; if (at >= 0 || Sound.has(w)) Ic("spk", 18, c) } }; if (r.size == 1) Spacer(Modifier.weight(1f)) } }; Btn(t("podQuizBtn", "n" to e.quiz.size), onClick = quiz) } }
    }
        if (e.audio != null) Column(Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(Brush.verticalGradient(0f to th.bg.a(0f), .3f to th.bg)).padding(14.dp, 26.dp, 14.dp, 10.dp)) { Column(Modifier.fillMaxWidth().card(22, line = th.line).padding(16.dp, 8.dp)) { var w by remember { mutableFloatStateOf(1f) }; var drag by remember { mutableStateOf<Float?>(null) }; val pct = drag ?: if (pod.dur > 0) (pod.pos / pod.dur).coerceIn(0f, 1f) else 0f; val back = th.surface2
            Canvas(Modifier.fillMaxWidth().height(32.dp).semantics { contentDescription = "${Podcasts.clock(pod.pos.toDouble())} / ${Podcasts.clock(pod.dur.toDouble())}"; progressBarRangeInfo = ProgressBarRangeInfo(pct, 0f..1f); setProgress { pod.seek(it * pod.dur); true } }.scrub({ drag = it }) { drag?.let { x -> pod.seek(x * pod.dur) }; drag = null }) { w = size.width; val m = size.height / 2; val r = 8 * density; val x = r + (w - 2 * r) * pct; drawLine(back, Offset(r, m), Offset(w - r, m), 6 * density, StrokeCap.Round); drawLine(c, Offset(r, m), Offset(x, m), 6 * density, StrokeCap.Round); drawPath(lozenge(x, m, 10 * density), c) }
            Row { T(Podcasts.clock((pct * pod.dur).toDouble()), F.semi, 12, th.muted, modifier = Modifier.weight(1f)); T("-" + Podcasts.clock(((1 - pct) * pod.dur).toDouble()), F.semi, 12, th.muted) }
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) { val sp = listOf(.75f, 1f, 1.25f); Box(Modifier.size(60.dp, 44.dp).tap("${t("podSpeed")} ${pod.speed}x") { pod.rate(sp[(sp.indexOf(pod.speed) + 1) % 3]) }, Alignment.Center) { T("${pod.speed.toString().removeSuffix(".0")}x", F.heavy, 16) }; IconBtn("back10", t("podBack"), size = 30, c = th.ink, box = 52) { pod.seek(pod.pos - 10) }
                Lip({ if (pod.on) pod.pause() else pod.play() }, Modifier.size(68.dp, 72.dp), c, null, shape = cut(24, 10), pad = PaddingValues(0.dp), align = Alignment.Center, label = t(if (pod.on) "podPause" else "podPlay")) { if (pod.busy) Spinner(30) else Ic(if (pod.on) "pause" else "play", 30, Color.White, c) }; IconBtn("fwd10", t("podFwd"), size = 30, c = th.ink, box = 52) { pod.seek(pod.pos + 10) }; Spacer(Modifier.width(60.dp)) } } } }
}
private fun Modifier.scrub(move: (Float) -> Unit, end: () -> Unit) = composed { val m by rememberUpdatedState(move); val e by rememberUpdatedState(end); pointerInput(Unit) { awaitEachGesture { val d = awaitFirstDown(); d.consume(); fun f(x: Float) = m((x / size.width).coerceIn(0f, 1f))
    f(d.position.x); do { val ev = awaitPointerEvent(); ev.changes.forEach { if (it.pressed) { f(it.position.x); it.consume() } } } while (ev.changes.any { it.pressed }); e() } } }

/* ================= puzzle after the quiz ================= */
private class Rnd(val mean: String, val ans: String, val tiles: List<String>, val gap: String? = null)
@Composable private fun ColumnScope.Puzzle(e: Episode, c: Color, onDone: (Int, Int) -> Unit) {
    val rs = remember { val g = e.gram.map { Rnd(M(it.m), it.a, it.o.shuffled(), it.s) }; e.lines.filter { it.t.trim().split(Regex("\\s+")).size in 5..13 }.pick(if (g.isEmpty()) 3 else 2).map { l -> val ws = l.t.replace(Regex("[«»\"]"), "").trim().split(Regex("\\s+")); val ch = ws.chunked(if (ws.size > 9) 2 else 1).map { it.joinToString(" ") }; var sh = ch.shuffled(); if (sh == ch) sh = ch.drop(1) + ch[0]; Rnd(M(l.m), ch.joinToString(" "), sh) } + g }
    LaunchedEffect(Unit) { if (rs.isEmpty()) onDone(0, 0) }; if (rs.isEmpty()) return; var i by remember { mutableIntStateOf(0) }; var right by remember { mutableIntStateOf(0) }; val r = rs[i]; val picked = remember(i) { mutableStateListOf<Int>() }; var ok by remember(i) { mutableStateOf<Boolean?>(null) }; val built = picked.joinToString(" ") { r.tiles[it] }; val rtl = Regex("[\u0600-\u06FF]").containsMatchIn(r.gap ?: r.ans); val dir = if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr
    Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(18.dp), Arrangement.spacedBy(16.dp)) { T("${t("puzTitle")} · ${i + 1}/${rs.size}", F.heavy, 14, th.muted); Meter((i + if (ok != null) 1 else 0) / rs.size.toFloat(), c, 8); T(t(if (r.gap == null) "puzOrder" else "puzGap"), F.display, 25, line = 31); Column(Modifier.fillMaxWidth().card(14, th.surface2).padding(14.dp)) { T(t("puzMeans"), F.heavy, 13, th.muted); T(r.mean, F.semi, 17, line = 24) }
        CompositionLocalProvider(LocalLayoutDirection provides dir) { if (r.gap == null) { val edge = when (ok) { null -> c.a(.45f); true -> th.kesk; else -> th.sor }; FlowRow(Modifier.fillMaxWidth().heightIn(min = 116.dp).clip(cut()).background(c.a(.1f)).border(1.5.dp, edge, cut()).padding(10.dp), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(8.dp)) { picked.toList().forEach { k -> key(k) { Rise { Tile(r.tiles[k], true) { if (ok == null) { Sound.sfx("tap"); picked.remove(k) } } } } } } }
            else { val hi = when (ok) { null -> th.skyDeep; true -> th.keskDeep; else -> th.sorDeep }; T(buildAnnotatedString { val p = r.gap.split("___"); p.forEachIndexed { k, x -> append(x); if (k < p.lastIndex) withStyle(SpanStyle(hi, textDecoration = TextDecoration.Underline)) { append(picked.firstOrNull()?.let { r.tiles[it] } ?: "_____") } } }, F.serif, 25, line = 36) }
            FlowRow(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), Arrangement.spacedBy(8.dp)) { r.tiles.forEachIndexed { k, x -> Tile(x, true, k in picked) { if (ok == null) { Sound.sfx("tap"); if (r.gap != null) picked.clear(); picked += k } } } } }
        when (val v = ok) { null -> Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { if (r.gap == null && picked.isNotEmpty()) Btn(t("puzClear"), Modifier.weight(1f), Kind.Ghost) { picked.clear() }; Btn(t("check"), Modifier.weight(2f), enabled = if (r.gap == null) picked.size == r.tiles.size else picked.isNotEmpty()) { val g = norm(built) == norm(r.ans); ok = g; if (g) right++; Sound.sfx(if (g) "ok" else "bad"); if (g && r.gap == null) Sound.speak(r.ans) } }
            else -> Rise { Column(Modifier.fillMaxWidth().clip(cut(18)).background(if (v) th.keskSoft else th.sorSoft).padding(14.dp), Arrangement.spacedBy(12.dp)) { T(t(if (v) "podRight" else "correctIs"), F.heavy, 17, if (v) th.keskDeep else th.sorDeep); if (!v) T(r.gap?.replace("___", r.ans) ?: r.ans, F.serif, 20, line = 27); Btn(t("cont"), kind = if (v) Kind.Good else Kind.Bad) { if (i + 1 >= rs.size) onDone(right, rs.size) else i++ } } } }
    }
}
