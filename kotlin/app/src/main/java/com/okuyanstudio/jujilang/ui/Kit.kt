package com.okuyanstudio.jujilang.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import com.okuyanstudio.jujilang.data.*
import kotlinx.coroutines.delay
import kotlin.math.*
import kotlin.random.Random

/* ---------- text ---------- */
@Composable fun T(s: String, f: FontFamily = F.body, size: Number = 16, c: Color = th.ink, line: Number? = null, align: TextAlign = TextAlign.Unspecified, max: Int = Int.MAX_VALUE, modifier: Modifier = Modifier) =
    BasicText(s, modifier, type(f, size, c, line).copy(textAlign = align, textDirection = TextDirection.Content), maxLines = max, overflow = TextOverflow.Ellipsis)
@Composable fun T(s: AnnotatedString, f: FontFamily = F.body, size: Number = 16, c: Color = th.ink, line: Number? = null, align: TextAlign = TextAlign.Unspecified, max: Int = Int.MAX_VALUE, modifier: Modifier = Modifier) = BasicText(s, modifier, type(f, size, c, line).copy(textAlign = align, textDirection = TextDirection.Content), maxLines = max, overflow = TextOverflow.Ellipsis)
@Composable fun H2(s: String, c: Color = th.ink) = T(s, F.display, 22, c, 28, modifier = Modifier.semantics { heading() })
@Composable fun Title(s: String, c: Color = th.ink, size: Number = 34) = T(s, F.display, size, c, size.toFloat() * 1.12f, TextAlign.Center, modifier = Modifier.semantics { heading() })
@Composable fun Lead(s: String, align: TextAlign = TextAlign.Center) { if (s.isNotBlank()) T(s, F.semi, 16, th.muted, 24, align, modifier = Modifier.widthIn(max = 360.dp)) }
@Composable fun PageHead(title: String, lead: String? = null) = Column(verticalArrangement = Arrangement.spacedBy(6.dp)) { T(title, F.display, 38, line = 42, modifier = Modifier.semantics { heading() }); if (lead != null) T(lead, F.semi, 15, th.muted, 22) }

/* ---------- shapes ---------- */
/** The app's card corner: rounded, with a tighter top-left like a folded kilim. */
fun cut(r: Number = 14, tl: Number = 4) = RoundedCornerShape(tl.toFloat().dp, r.toFloat().dp, r.toFloat().dp, r.toFloat().dp)
@Composable fun Modifier.card(r: Number = 14, bg: Color = th.surface, line: Color = th.line2) = clip(cut(r)).background(bg).border(1.5.dp, line, cut(r))
/** Quiet tap target: no ripple, dims a little while pressed. */
fun Modifier.tap(label: String? = null, enabled: Boolean = true, onClick: () -> Unit): Modifier = composed {
    val src = remember { MutableInteractionSource() }; val p by src.collectIsPressedAsState(); val a by animateFloatAsState(if (p) .6f else 1f, tween(90), label = "tap")
    graphicsLayer { alpha = a }.clickable(src, null, enabled, label, Role.Button, onClick)
}
/** Card or button standing on a lip that sinks when pressed. */
@Composable fun Lip(onClick: () -> Unit, modifier: Modifier = Modifier, bg: Color = th.surface, line: Color? = th.line2, lip: Color = line ?: bg.shade(), shape: Shape = cut(), depth: Number = 4, width: Number = 1.5f, enabled: Boolean = true, pad: PaddingValues = PaddingValues(14.dp), align: Alignment = Alignment.CenterStart, label: String? = null, selected: Boolean? = null, content: @Composable BoxScope.() -> Unit) {
    val src = remember { MutableInteractionSource() }; val p by src.collectIsPressedAsState(); val d = depth.toFloat().dp
    val sink by animateDpAsState(if (p) d else 0.dp, if (p) tween(50) else spring(.5f, 700f), label = "lip")
    Box(modifier.semantics(true) { if (label != null) contentDescription = label; if (selected != null) this.selected = selected }.clickable(src, null, enabled, null, Role.Button, onClick)
        .drawBehind { val o = shape.createOutline(Size(size.width, size.height - d.toPx()), layoutDirection, this); translate(0f, d.toPx()) { drawOutline(o, lip) } }.padding(bottom = d), propagateMinConstraints = true) {
        Box(Modifier.offset { IntOffset(0, sink.roundToPx()) }.clip(shape).background(bg).then(if (line != null) Modifier.border(width.toFloat().dp, line, shape) else Modifier).padding(pad), align, content = content)
    }
}
enum class Kind { Primary, Ghost, Sky, Bad, Gold, Good }
@Composable fun Btn(title: String, modifier: Modifier = Modifier.fillMaxWidth(), kind: Kind = Kind.Primary, enabled: Boolean = true, icon: String? = null, color: Color? = null, ink: Color? = null, onClick: () -> Unit) {
    val bg = when { !enabled -> th.surface2; color != null -> color; else -> when (kind) { Kind.Sky -> th.sky; Kind.Bad -> th.sor; Kind.Gold -> th.zer; Kind.Ghost -> th.surface; Kind.Good -> th.kesk; else -> th.cta } }
    val fg = when { !enabled -> th.faint; ink != null -> ink; kind == Kind.Ghost -> th.ink; color == null && (kind == Kind.Gold || kind == Kind.Primary) -> th.ctaInk; else -> Color.White }
    Lip({ Sound.sfx("tap"); onClick() }, modifier.heightIn(min = 56.dp), bg, if (kind == Kind.Ghost) th.line2 else if (!enabled) th.line else null, if (!enabled) th.line else if (kind == Kind.Ghost) th.line2 else bg.shade(), RoundedCornerShape(14.dp), if (enabled) 4 else 1, 2, enabled, PaddingValues(12.dp, 11.dp), Alignment.Center) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { if (icon != null) Ic(icon, 20, fg, bg); T(title, F.heavy, 17, fg, align = TextAlign.Center) }
    }
}
@Composable fun IconBtn(icon: String, label: String, modifier: Modifier = Modifier, size: Number = 24, c: Color = th.muted, box: Number = 44, onClick: () -> Unit) = Box(modifier.size(box.toFloat().dp).tap(label, onClick = onClick).semantics { contentDescription = label }, Alignment.Center) { Ic(icon, size, c) }
@Composable fun Spk(text: String, slow: Boolean = false, size: Number = 44, who: String? = null) { if (Sound.isFormula(text) || !Sound.has(text)) return; val s = size.toFloat()
    Lip({ Sound.speak(text, slow, who) }, Modifier.size(s.dp, (s + 3).dp), th.sky, null, th.sky.shade(.66f), cut(s * .32f, s * .18f), 3, pad = PaddingValues(0.dp), align = Alignment.Center, label = t(if (slow) "slow" else "listen")) { Ic(if (slow) "turtle" else "spk", s * .5f, Color.White, th.sky) } }

/** Picture for a word: emoji, number or colour swatch. */
@Composable fun Pic(p: String?, size: Number = 56, digit: Color = th.sky) { val s = size.toFloat(); when {
    p == null -> {}
    p.startsWith("#") -> Box(Modifier.size(s.dp).clip(RoundedCornerShape((s / 4).dp)).background(Art.parse(p)).border(2.dp, Color.Black.a(.12f), RoundedCornerShape((s / 4).dp)))
    p.all { it.isDigit() } -> T(p, F.display, s * .7f, digit, s)
    else -> T(p, F.body, s * .8f, line = s * 1.05f)
} }
@Composable fun Meter(pct: Float, c: Color = th.zer, h: Number = 12, modifier: Modifier = Modifier) { val w by animateFloatAsState(pct.coerceIn(0f, 1f), spring(.8f, 200f), label = "meter"); val back = th.surface2
    Canvas(modifier.fillMaxWidth().height(h.toFloat().dp).semantics { progressBarRangeInfo = ProgressBarRangeInfo(pct.coerceIn(0f, 1f), 0f..1f) }) { val r = CornerRadius(size.height / 2); drawRoundRect(back, cornerRadius = r); if (w > .001f) { drawRoundRect(c, size = Size(max(size.height, size.width * w), size.height), cornerRadius = r); if (size.height > 9 * density) drawRoundRect(Color.White.a(.32f), Offset(6 * density, 3 * density), Size(max(0f, size.width * w - 12 * density), 3 * density), CornerRadius(1.5f * density)) } } }

/* ---------- pages ---------- */
@Composable fun Page(modifier: Modifier = Modifier, bg: Color = th.bg, content: @Composable ColumnScope.() -> Unit) = Box(Modifier.fillMaxSize().background(bg), Alignment.TopCenter) { Column(modifier.fillMaxHeight().widthIn(max = 600.dp).fillMaxWidth().safeDrawingPadding(), content = content) }
@Composable fun ScreenHead(title: String, onClose: () -> Unit = Nav::back, right: @Composable () -> Unit = {}) = Row(Modifier.fillMaxWidth().height(60.dp).padding(start = 8.dp, end = 18.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { IconBtn("x", t("close"), onClick = onClose); T(title, F.display, 26, max = 1, modifier = Modifier.weight(1f).semantics { heading() }); right() }
/** Head and scrolling body used by almost every pushed screen. */
@Composable fun Scroller(title: String? = null, gap: Number = 16, onClose: () -> Unit = Nav::back, right: @Composable () -> Unit = {}, state: ScrollState = rememberScrollState(), foot: @Composable (ColumnScope.() -> Unit)? = null, center: Boolean = false, content: @Composable ColumnScope.() -> Unit) = Page {
    if (title != null) ScreenHead(title, onClose, right)
    BoxWithConstraints(Modifier.weight(1f)) { Column(Modifier.fillMaxWidth().verticalScroll(state).heightIn(min = if (center) maxHeight else 0.dp).padding(18.dp, 4.dp, 18.dp, 24.dp), Arrangement.spacedBy(gap.toFloat().dp, if (center) Alignment.CenterVertically else Alignment.Top), if (center) Alignment.CenterHorizontally else Alignment.Start, content) }
    if (foot != null) Column(Modifier.fillMaxWidth().padding(16.dp, 10.dp), Arrangement.spacedBy(10.dp), content = foot)
}
/** Bar for quizzes and games: close, progress, something on the right. */
@Composable fun QuizHead(pct: Float, onClose: () -> Unit, c: Color = th.kesk, right: @Composable () -> Unit = {}) = Row(Modifier.fillMaxWidth().height(60.dp).padding(start = 8.dp, end = 18.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { IconBtn("x", t("close"), onClick = onClose); Meter(pct, c, 14, Modifier.weight(1f)); right() }

@Composable fun Sheet(onClose: () -> Unit, center: Boolean = false, tint: Color = th.surface, content: @Composable ColumnScope.() -> Unit) = Dialog(onClose, DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
    (androidx.compose.ui.platform.LocalView.current.parent as? DialogWindowProvider)?.window?.let { w -> SideEffect { w.setDimAmount(0f); w.setWindowAnimations(0); androidx.core.view.WindowCompat.getInsetsController(w, w.decorView).isAppearanceLightStatusBars = false } }
    val on = remember { MutableTransitionState(false) }.apply { targetState = true }
    Box(Modifier.fillMaxSize(), if (center) Alignment.Center else Alignment.BottomCenter) {
        AnimatedVisibility(on, enter = fadeIn(tween(160)), exit = fadeOut()) { Box(Modifier.fillMaxSize().background(Color(0x8C14100C)).pointerInput(Unit) { detectTapGestures { onClose() } }) }
        AnimatedVisibility(on, enter = if (center) fadeIn() + scaleIn(spring(.7f, 500f), .9f) else slideInVertically(spring(.85f, 420f)) { it }, exit = fadeOut()) {
            val shape = if (center) RoundedCornerShape(22.dp) else RoundedCornerShape(22.dp, 22.dp)
            Column(Modifier.then(if (center) Modifier.padding(18.dp).widthIn(max = 460.dp) else Modifier.statusBarsPadding().padding(top = 40.dp).widthIn(max = 640.dp)).fillMaxWidth().clip(shape).background(tint).pointerInput(Unit) { detectTapGestures {} }.verticalScroll(rememberScrollState()).then(if (center) Modifier.padding(22.dp) else Modifier.navigationBarsPadding().imePadding().padding(22.dp, 12.dp, 22.dp, 22.dp)), Arrangement.spacedBy(14.dp)) {
                if (!center) Box(Modifier.align(Alignment.CenterHorizontally).padding(bottom = 4.dp).size(40.dp, 4.dp).clip(RoundedCornerShape(2.dp)).background(if (tint == th.surface) th.line2 else Color.White.a(.45f))); content()
            }
        }
    }
}

/* ---------- form parts ---------- */
@Composable fun Field(v: String, set: (String) -> Unit, hint: String, modifier: Modifier = Modifier, f: FontFamily = F.body, size: Number = 17, single: Boolean = true, enabled: Boolean = true, caps: Boolean = false, plain: Boolean = false, onDone: (() -> Unit)? = null) {
    // The field keeps its own cursor so text added by the letter keys below lands in the right place.
    BasicTextField(v, set, modifier.fillMaxWidth().semantics { contentDescription = hint }, enabled, textStyle = type(f, size, th.ink).copy(textDirection = TextDirection.Content), singleLine = single, cursorBrush = SolidColor(th.sky),
        keyboardOptions = KeyboardOptions(capitalization = if (caps) KeyboardCapitalization.Characters else KeyboardCapitalization.None, autoCorrectEnabled = false, keyboardType = if (plain) KeyboardType.Text else KeyboardType.Text, imeAction = if (onDone != null) ImeAction.Done else ImeAction.Default), keyboardActions = KeyboardActions(onDone = { onDone?.invoke() })) { inner ->
        Box(Modifier.card(12).heightIn(min = 50.dp).padding(14.dp, 12.dp), if (single) Alignment.CenterStart else Alignment.TopStart) { if (v.isEmpty()) T(hint, F.body, size, th.faint); inner() }
    }
}
@Composable fun Toggle(on: Boolean, label: String, set: (Boolean) -> Unit) { val x by animateFloatAsState(if (on) 1f else 0f, spring(.6f, 600f), label = "tg"); val a = th.kesk; val b = th.line2
    Canvas(Modifier.size(52.dp, 32.dp).semantics { contentDescription = label; toggleableState = androidx.compose.ui.state.ToggleableState(on); role = Role.Switch }.tap(label) { Sound.sfx("tap"); set(!on) }) { drawRoundRect(lerp(b, a, x), cornerRadius = CornerRadius(10 * density)); drawPath(lozenge(16 * density + x * 20 * density, size.height / 2, 12 * density), Color.White) } }
@Composable fun <K> Segments(items: List<Pair<K, String>>, sel: K, modifier: Modifier = Modifier, set: (K) -> Unit) = Row(modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) { items.forEach { (k, s) -> val on = k == sel
    Lip({ Sound.sfx("tap"); set(k) }, Modifier.weight(1f).heightIn(min = 46.dp), if (on) th.skySoft else th.surface, if (on) th.sky else th.line2, shape = cut(12), depth = 3, width = if (on) 2 else 1.5f, pad = PaddingValues(8.dp, 6.dp), align = Alignment.Center, selected = on) { T(s, F.heavy, 15, if (on) th.skyDeep else th.ink, align = TextAlign.Center) } } }
/** Row of a list: icon plate, title, small text, something on the right. */
@Composable fun RowCard(title: String, sub: String? = null, icon: String? = null, color: Color = th.sky, dot: Boolean = false, right: @Composable (() -> Unit)? = null, onClick: () -> Unit) = Lip({ Sound.sfx("tap"); onClick() }, Modifier.fillMaxWidth(), shape = cut(16), pad = PaddingValues(12.dp)) {
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
        if (icon != null) Box(Modifier.size(48.dp).clip(cut(13)).background(color), Alignment.Center) { Ic(icon, 26, Color.White, color) }
        Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) { T(title, F.serif, 19); if (sub != null) T(sub, F.body, 14, th.muted, 19) }
        if (dot) Diamond(12, th.sor); if (right != null) right() else Ic("next", 18, th.muted)
    }
}

/* ---------- toast and confetti ---------- */
object Fx { var msg by mutableStateOf<String?>(null); var burst by mutableIntStateOf(0); fun toast(m: String) { msg = m }; fun confetti() { burst++ } }
@Composable fun BoxScope.FxHost() {
    val m = Fx.msg; LaunchedEffect(m) { if (m != null) { delay(2600); Fx.msg = null } }
    AnimatedVisibility(m != null, Modifier.align(Alignment.TopCenter).safeDrawingPadding().padding(20.dp, 12.dp), slideInVertically { -it } + fadeIn(), fadeOut()) { val keep = remember { m ?: "" }; Box(Modifier.clip(cut(10, 3)).background(th.ink).padding(16.dp, 11.dp).semantics { liveRegion = LiveRegionMode.Polite }) { T(m ?: keep, F.heavy, 15, th.bg, align = TextAlign.Center) } }
    val n = Fx.burst; if (n > 0) key(n) { Confetti { if (Fx.burst == n) Fx.burst = 0 } }
}
private val COLS = listOf(0xFFF5A524, 0xFFE5484D, 0xFFCFE8F7, 0xFFFFFFFF, 0xFF1F2A5A, 0xFF2F6DB5).map { Color(it) }
/** Falling kilim stitches. */
@Composable private fun Confetti(end: () -> Unit) {
    class P { val x = (Random.nextFloat() - .5f) * 80; val dx = (Random.nextFloat() - .5f) * 1.1f; val up = 120 + Random.nextFloat() * 220; val rot = (Random.nextFloat() - .5f) * 900; val d = Random.nextFloat() * .06f; val s = 6 + Random.nextFloat() * 6 }
    val ps = remember { List(90) { P() } }; val k = remember { Animatable(0f) }; LaunchedEffect(Unit) { k.animateTo(1f, tween(2300, easing = LinearOutSlowInEasing)); end() }
    Canvas(Modifier.fillMaxSize()) { val u = density; ps.forEachIndexed { i, p -> val t = ((k.value - p.d) / (1 - p.d)).coerceIn(0f, 1f); if (t == 0f) return@forEachIndexed
        val o = Offset(size.width / 2 + p.x * u + p.dx * size.width * t, (260 - p.up * sin(t * PI.toFloat() * .9f) + t * t * 520) * u); rotate(p.rot * t, o) { drawPath(lozenge(o.x, o.y, p.s * .57f * u), COLS[i % 6], 1 - max(0f, t - .75f) * 4) } } }
}
/** Appears by rising into place. */
@Composable fun Rise(key: Any? = Unit, delay: Int = 0, content: @Composable () -> Unit) = key(key) { val a = remember { Animatable(0f) }; LaunchedEffect(Unit) { a.animateTo(1f, tween(320, delay, FastOutSlowInEasing)) }; Box(Modifier.graphicsLayer { alpha = a.value; translationY = (1 - a.value) * 26 * density }, propagateMinConstraints = true) { content() } }
@Composable fun CountUp(to: Int, pre: String = "", suf: String = "", f: FontFamily = F.display, size: Number = 30, c: Color = th.ink) { val a = remember(to) { Animatable(0f) }; LaunchedEffect(to) { a.animateTo(to.toFloat(), tween(800, easing = LinearOutSlowInEasing)) }; T("$pre${a.value.roundToInt()}$suf", f, size, c) }

/* ---------- courses ---------- */
private val CODE = mapOf("kmr" to "KU", "ckb" to "SO", "zza" to "KI", "eng" to "EN", "deu" to "DE")
@Composable fun CourseBadge(id: String, size: Number = 34) { val c = when (id) { "kmr" -> th.sor; "ckb" -> th.turq; "zza" -> th.plum; "eng" -> th.sky; else -> th.ochre }; val s = size.toFloat()
    Box(Modifier.size(s.dp), Alignment.Center) { Canvas(Modifier.fillMaxSize()) { val m = this.size.width / 2; drawPath(lozenge(m, m, m), c); drawPath(lozenge(m, m, m * .82f), Color.White.a(.55f), style = androidx.compose.ui.graphics.drawscope.Stroke(1.2f * density)) }; T(CODE[id] ?: "", F.brand, s * .3f, Color.White) } }
@Composable fun CourseRow(c: CourseInfo, on: Boolean, onClick: () -> Unit) = Lip({ Sound.sfx("tap"); onClick() }, Modifier.fillMaxWidth(), if (on) th.skySoft else th.surface, if (on) th.sky else th.line2, width = if (on) 2 else 1.5f, pad = PaddingValues(12.dp), selected = on) { Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
    CourseBadge(c.id, 44); Column(Modifier.weight(1f)) { Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { T(c.name, F.serif, 20); if (c.beta) T("beta", F.heavy, 12, th.zerDeep) }; T(M(c.sub), F.body, 14, th.muted) }; if (on) Ic("check", 22, th.sky) } }

/* ---------- navigation ---------- */
sealed interface Route {
    data object Tabs : Route; data object Rain : Route; data object Hang : Route; data object Shop : Route; data object Kilim : Route; data object Settings : Route; data object League : Route; data object Culture : Route; data object Bridge : Route; data object Alpha : Route; data object Read : Route
    data class Lesson(val node: String? = null, val practice: String? = null, val jump: String? = null, val legend: String? = null, val n: Int = Random.nextInt()) : Route
    data class Story(val node: String) : Route; data class Episode(val id: String) : Route; data class Pods(val all: Boolean = true) : Route; data class Cards(val weak: Boolean = false) : Route; data class Scene(val role: String? = null, val adv: String? = null) : Route
}
object Nav {
    val stack = mutableStateListOf<Route>(Route.Tabs); var tab by mutableIntStateOf(0); var forward = true
    fun go(r: Route) { forward = true; stack.add(r) }
    fun swap(r: Route) { forward = true; stack[stack.lastIndex] = r }
    fun back() { if (stack.size > 1) { forward = false; Sound.stop(); stack.removeAt(stack.lastIndex) } }
    fun home(t: Int = 0) { forward = false; Sound.stop(); tab = t; while (stack.size > 1) stack.removeAt(stack.lastIndex) }
}
