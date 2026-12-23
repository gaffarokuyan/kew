package com.okuyanstudio.jujilang.ui

import android.content.Context
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.*
import com.okuyanstudio.jujilang.data.*
import kotlinx.coroutines.delay
import kotlinx.serialization.json.*
import kotlin.math.*
import kotlin.random.Random

/** A drawing exported from the React Native artwork (tools/kotlin/art.cjs), so both apps share one mascot and icon set. */
class Art(val box: List<Float>, private val nodes: List<N>) {
    sealed interface N
    class P(val path: Path, val fill: String?, val stroke: String?, val w: Float, val cap: Boolean, val join: Boolean, val dash: FloatArray?, val o: Float) : N
    class G(val m: Matrix, val c: List<N>) : N
    private fun color(s: String, c: Color, b: Color, swap: Map<String, Color>) = when (s) { "@c" -> c; "@b" -> b; else -> swap[s.uppercase()] ?: parse(s) }
    fun draw(ds: DrawScope, c: Color = Color.Black, b: Color = Color.White, swap: Map<String, Color> = emptyMap()) = with(ds) {
        val k = min(size.width / box[2], size.height / box[3])
        withTransform({ translate((size.width - box[2] * k) / 2, (size.height - box[3] * k) / 2); scale(k, k, Offset.Zero); translate(-box[0], -box[1]) }) { all(nodes, c, b, swap) }
    }
    private fun DrawScope.all(l: List<N>, c: Color, b: Color, swap: Map<String, Color>) { for (n in l) when (n) {
        is G -> withTransform({ transform(n.m) }) { all(n.c, c, b, swap) }
        is P -> { n.fill?.let { drawPath(n.path, color(it, c, b, swap), n.o) }; n.stroke?.let { drawPath(n.path, color(it, c, b, swap), n.o, Stroke(n.w, cap = if (n.cap) StrokeCap.Round else StrokeCap.Butt, join = if (n.join) StrokeJoin.Round else StrokeJoin.Miter, pathEffect = n.dash?.let { d -> PathEffect.dashPathEffect(d) })) } }
    } }
    companion object {
        private lateinit var raw: JsonObject; private val made = HashMap<String, Art>(); private val cols = HashMap<String, Color>()
        fun load(ctx: Context) { raw = Course.read(ctx, "art.json").jsonObject }
        operator fun contains(k: String) = k in raw
        operator fun get(k: String): Art = made.getOrPut(k) { val o = raw[k]?.jsonObject ?: error("art $k"); Art(o["v"]!!.jsonArray.map { it.jsonPrimitive.float }, nodes(o["n"]!!)) }
        val scarves by lazy { raw["scarves"]!!.jsonObject.map { (k, v) -> v.jsonObject.let { o -> Scarf(k, o["c"]!!.jsonArray.map { parse(it.jsonPrimitive.content) }, o["cost"]!!.jsonPrimitive.int, o["ku"]!!.jsonPrimitive.content, o["m"]!!.jsonPrimitive.content) } } }
        /** CSS colour: #rgb, #rrggbb, #rrggbbaa or rgba(r,g,b,a). */
        fun parse(s: String) = cols.getOrPut(s) { if (s.startsWith("rgba(")) { val v = s.drop(5).dropLast(1).split(",").map { it.trim().toFloat() }; return@getOrPut Color(v[0] / 255, v[1] / 255, v[2] / 255, v[3]) }; val h = s.removePrefix("#"); when (h.length) { 3 -> Color(0xFF000000 or h.map { "$it$it" }.joinToString("").toLong(16)); 8 -> Color((h.takeLast(2) + h.take(6)).toLong(16)); 6 -> Color(0xFF000000 or h.toLong(16)); else -> when (s) { "white" -> Color.White; else -> Color.Black } } }
        private fun nodes(e: JsonElement): List<N> = e.jsonArray.map { it.jsonObject }.map { o ->
            fun f(k: String, d: Float) = o[k]?.jsonPrimitive?.float ?: d
            if ("tf" in o) G(matrix(o["tf"]!!.jsonPrimitive.content), nodes(o["c"]!!))
            else P(PathParser().parsePathString(o["d"]!!.jsonPrimitive.content).toPath().apply { if ("eo" in o) fillType = PathFillType.EvenOdd }, o["f"]?.jsonPrimitive?.content, o["s"]?.jsonPrimitive?.content, f("w", 1f), "cap" in o, "join" in o, o["dash"]?.jsonArray?.map { it.jsonPrimitive.float }?.toFloatArray(), f("o", 1f))
        }
        private val TF = Regex("(\\w+)\\(([^)]*)\\)")
        fun matrix(s: String): Matrix { val m = Matrix(); for (x in TF.findAll(s)) { val a = x.groupValues[2].trim().split(Regex("[ ,]+")).map { it.toFloat() }; when (x.groupValues[1]) {
            "translate" -> m.translate(a[0], a.getOrElse(1) { 0f }); "scale" -> m.scale(a[0], a.getOrElse(1) { a[0] })
            "rotate" -> { if (a.size == 3) m.translate(a[1], a[2]); m.rotateZ(a[0]); if (a.size == 3) m.translate(-a[1], -a[2]) }
        } }; return m }
    }
}
class Scarf(val id: String, val c: List<Color>, val cost: Int, val ku: String, val m: String)

@Composable fun Draw(name: String, modifier: Modifier = Modifier, c: Color = Color.Black, b: Color = Color.White, swap: Map<String, Color> = emptyMap()) { val a = remember(name) { Art[name] }; Canvas(modifier) { a.draw(this, c, b, swap) } }
@Composable fun Ic(name: String, size: Number = 24, c: Color = Color.White, b: Color = th.surface) = Draw("i.$name", Modifier.size(size.toFloat().dp), c, b)

/** Quling the crane. A scarf shows only once one is chosen (or previewed in the shop). */
@Composable fun Crane(size: Number, mood: String = "idle", modifier: Modifier = Modifier, scarf: String? = null) {
    val key = scarf ?: Quling.s.outfit ?: "nar"; val wear = scarf != null || key != "nar"
    val swap = remember(key) { val to = Art.scarves.firstOrNull { it.id == key }?.c ?: emptyList(); listOf("#B83440", "#8C2230", "#E3A72F").zip(to).toMap() }
    Draw("q.$mood" + (if (wear) ".scarf" else "") + if (th.dark) ".d" else "", modifier.size(size.toFloat().dp).semantics { contentDescription = "Quling" }, swap = if (wear) swap else emptyMap())
}
/** Quling alive: breathes, blinks now and then, and hops when tapped. */
@Composable fun LiveCrane(size: Number, modifier: Modifier = Modifier, base: String = "idle", onHello: () -> Unit = {}) {
    var mood by remember { mutableStateOf(base) }
    LaunchedEffect(mood) { if (mood == "excited" && base != "excited") { delay(1500); mood = base } else if (mood == "blink") { delay(130); mood = base } else { delay(2400L + Random.nextLong(2600)); mood = "blink" } }
    val hop = remember { Animatable(0f) }; LaunchedEffect(mood) { if (mood == "excited") { hop.animateTo(1f, tween(170, easing = FastOutSlowInEasing)); hop.animateTo(0f, spring(.35f, 420f)) } }
    val breath by looped(1700)
    Crane(size, mood, modifier.graphicsLayer { translationY = -hop.value * this.size.height * .14f; scaleY = 1f + breath * .014f - hop.value * .03f; transformOrigin = TransformOrigin(.5f, 1f) }.pointerInput(Unit) { detectTapGestures { mood = "excited"; onHello() } })
}
/** 0 → 1 → 0 for ever. */
@Composable fun looped(ms: Int, delay: Int = 0): androidx.compose.runtime.State<Float> = rememberInfiniteTransition(label = "loop").animateFloat(0f, 1f, infiniteRepeatable(tween(ms, easing = FastOutSlowInEasing), RepeatMode.Reverse, StartOffset(delay)), label = "loop")

@Composable fun Chest(size: Number, open: Boolean = false, lock: Boolean = false, modifier: Modifier = Modifier) = Draw("chest.${if (lock) "lock" else if (open) "open" else "shut"}.${if (th.dark) "d" else "l"}", modifier.size(size.toFloat().dp, (size.toFloat() * .875f).dp))
@Composable fun Person(name: String, size: Number, modifier: Modifier = Modifier) { val b by looped(900); Draw(if ("p.$name" in Art) "p.$name" else "p.?", modifier.size((size.toFloat() * .62f).dp, size.toFloat().dp).graphicsLayer { translationY = -2.5f * density * b }) }
@Composable fun Avatar(name: String, size: Number, modifier: Modifier = Modifier) {
    val d = size.toFloat().dp; val m = modifier.size(d).clip(CircleShape)
    when (name) {
        "Avesta", "Dilan" -> Photo("podcast/${name.lowercase()}-face.jpg", m)
        "Quling" -> Box(m.background(Color(0xFFF9D48A)), Alignment.Center) { Draw("q.idle", Modifier.requiredSize(d * 1.82f).offset(y = d * .29f)) } // head and neck
        "Rovî" -> Box(m.background(Color(0xFFFFE6CF)), Alignment.Center) { T("🦊", F.body, size.toFloat() * .55f) }
        else -> Draw(if ("a.$name" in Art) "a.$name" else "a.?", m)
    }
}
@Composable fun Photo(asset: String, modifier: Modifier) { val ctx = LocalContext.current; val b = remember(asset) { ctx.assets.open(asset).use { android.graphics.BitmapFactory.decodeStream(it).asImageBitmap() } }; Image(b, null, modifier, contentScale = ContentScale.Crop) }

/* ---------- kilim ornaments ---------- */
fun lozenge(cx: Float, cy: Float, rx: Float, ry: Float = rx) = Path().apply { moveTo(cx, cy - ry); lineTo(cx + rx, cy); lineTo(cx, cy + ry); lineTo(cx - rx, cy); close() }

/** A woven border: a row of "eye" lozenges between two warp lines, each stitch a little off, as if by hand. */
@Composable fun Rule(modifier: Modifier = Modifier, c: Color = th.weave, accent: Color = th.sor, h: Number = 10, seed: Int = 7, lines: Boolean = true) = Canvas(modifier.fillMaxWidth().height(h.toFloat().dp)) {
    val u = density; val hh = size.height; val step = hh * 1.9f; val n = max(1, (size.width / step).toInt()); val off = (size.width - n * step) / 2; val r = Random(seed); fun j() = (r.nextFloat() - .5f) * hh * .09f
    if (lines) for (y in listOf(.8f * u, hh - .8f * u)) drawLine(c, Offset(0f, y), Offset(size.width, y), 1.6f * u, alpha = .85f)
    repeat(n) { i -> val x = off + step * i + step / 2; val y = hh / 2; val q = hh * .42f
        val p = Path().apply { moveTo(x + j(), y - q + j()); lineTo(x + q + j(), y + j()); lineTo(x + j(), y + q + j()); lineTo(x - q + j(), y + j()); close() }
        if (i % 2 == 1) drawPath(p, c) else drawCircle(accent, hh * .13f, Offset(x + j(), y + j())); drawPath(p, c, style = Stroke(1.8f * u, join = StrokeJoin.Round)) }
}
@Composable fun Diamond(size: Number, c: Color, filled: Boolean = true, stroke: Float = 1.6f, modifier: Modifier = Modifier) = Canvas(modifier.size(size.toFloat().dp)) { val s = stroke * density; val p = lozenge(this.size.width / 2, this.size.height / 2, this.size.width / 2 - s); if (filled) drawPath(p, c); drawPath(p, c, style = Stroke(s, join = StrokeJoin.Round)) }

/** Nested lozenges with hooked arms, after the ram's-horn family of motifs. */
@Composable fun Medallion(size: Number, c: Color, accent: Color = th.zer, core: Boolean = true, modifier: Modifier = Modifier) = Canvas(modifier.size(size.toFloat().dp)) {
    scale(this.size.width / 100f, Offset.Zero) {
        drawPath(lozenge(50f, 50f, 36f), c, style = Stroke(3f, join = StrokeJoin.Round)); drawPath(lozenge(50f, 50f, 26f), c, .18f); drawPath(lozenge(50f, 50f, 26f), c, style = Stroke(2.2f, join = StrokeJoin.Round))
        if (core) { drawPath(lozenge(50f, 50f, 14f), accent); drawCircle(c, 3.4f, Offset(50f, 50f)) }
        repeat(4) { q -> rotate(q * 90f, Offset(50f, 50f)) { drawPath(Path().apply { moveTo(88f, 50f); lineTo(96f, 50f); lineTo(96f, 43f); lineTo(91f, 43f); moveTo(96f, 50f); lineTo(96f, 57f); lineTo(91f, 57f) }, c, style = Stroke(3f, cap = StrokeCap.Round, join = StrokeJoin.Round)) } }
    }
}

/* ---------- the sky behind the path ---------- */
private val STARS = listOf(24 to 150, 70 to 240, 118 to 118, 160 to 300, 208 to 176, 252 to 90, 300 to 260, 338 to 150, 372 to 330, 46 to 380, 190 to 420, 290 to 400, 92 to 470, 356 to 470)
private fun svg(d: String) = PathParser().parsePathString(d).toPath()
private val FAR = svg("M0 120 48 70 84 104 138 28 186 92 226 58 280 118 330 40 372 88 400 62V230H0Z"); private val FAR_SNOW = svg("M138 28 120 53l10 3 8 9 9-7 8 1ZM330 40 311 72l11 2 8 8 8-6 11-2Z")
private val NEAR = svg("M0 176 60 128 104 160 168 104 232 168 286 126 340 172 400 122V230H0Z"); private val NEAR_SNOW = svg("M168 104 150 120l10 2 8 8 9-7 8 3Z")
private val BIRD = svg("M4 21.5 17 19q5-1.5 9 0l9-1.5-8 3.5q-5 2-10 1Z"); private val WING = svg("M16 20.5Q12 10 5 6q10 1 18 14Z"); private val MOON = svg("M340 210a24 24 0 1 0 20 38 20 20 0 0 1-20-38Z")

/** Sun by the hour (moon and stars at night mode), two mountain ridges that drift with the scroll, and cranes passing now and then. */
@Composable fun Sky(modifier: Modifier = Modifier, scroll: () -> Float = { 0f }, hour: Float = java.time.LocalTime.now().let { it.hour + it.minute / 60f }) {
    val dark = th.dark; val fly by rememberInfiniteTransition(label = "sky").animateFloat(-.35f, 1.6f, infiniteRepeatable(tween(26000, easing = LinearEasing)), label = "fly"); val flap by looped(520)
    val far = if (dark) Color(0xFF24306A) else Color(0xFFC5E2F4); val near = if (dark) Color(0xFF28356D) else Color(0xFFBBDCF1); val snow = if (dark) Color(0xFF3D4D8B) else Color(0xFFEAF5FC); val bird = if (dark) Color(0xFF8C9BCB) else Color(0xFF6F8FB5); val pale = Color(0xFFCFE8F7)
    Canvas(modifier.fillMaxSize()) {
        val u = density; val k = size.width / 400f; val s = scroll(); val day = ((hour - 6) / 14).coerceIn(0f, 1f)
        if (dark) scale(k, Offset.Zero) { STARS.forEachIndexed { i, (x, y) -> drawPath(lozenge(x.toFloat(), y.toFloat(), 2f + i % 3), pale, .3f + i % 3 * .14f * (1 - flap * .4f)) }; drawPath(MOON, pale, .5f) }
        else { val o = Offset(size.width * (.16f + day * .72f), size.height - (170 + sin(day * PI).toFloat() * 210) * u); drawCircle(Color.White, 44 * u, o, .28f); drawCircle(Color.White, 32 * u, o, .4f); drawCircle(Color(0xFFFFE2A0), 21 * u, o, .95f) }
        val mh = 230 * u; fun ridge(p: Path, c: Color, a: Float, par: Float) = withTransform({ translate(-size.width * .04f, size.height - mh + sin(s * par) * 9 * u); scale(size.width * 1.08f / 400f, mh * 1.06f / 230f, Offset.Zero) }) { drawPath(p, c, a) }
        ridge(FAR, far, 1f, .0006f); ridge(FAR_SNOW, snow, .7f, .0006f); ridge(NEAR, near, 1f, .0011f); ridge(NEAR_SNOW, snow, 1f, .0011f)
        listOf(Triple(62f, 16f, 36f), Triple(28f, 2f, 29f), Triple(20f, 38f, 29f)).forEachIndexed { i, (x, y, w) -> withTransform({ translate(size.width * fly + x * u, size.height - 320 * u - size.width * fly * .12f + y * u); scale(w * u / 40f, Offset.Zero) }) {
            drawPath(BIRD, bird); drawCircle(Color(0xFFE5484D), 1.3f, Offset(35f, 17.5f)); withTransform({ scale(1f, 1 - ((flap + i * .33f) % 1f) * 1.5f, Offset(16f, 20f)) }) { drawPath(WING, bird) } } }
    }
}
