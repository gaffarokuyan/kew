package com.okuyanstudio.jujilang.ui

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Paint
import android.graphics.RectF
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.core.content.res.ResourcesCompat
import com.okuyanstudio.jujilang.R
import com.okuyanstudio.jujilang.data.*
import com.okuyanstudio.jujilang.data.State
import java.io.File
import kotlin.math.abs

/* «Kilimim»: every unit is one woven band. Its motif (one of eight traditional ones) follows the unit's place on the path
   and its woven width the share of stops done. Motifs are drawn stitch by stitch: "." ground, a/b/c yarn colours; rows list
   the left half with the centre column last. */
private const val TILE = 14; private const val BAND_H = 12; private const val REPS = 5
private class Motif(val id: String, val rows: List<String>, val v: Boolean = false)
private val MOTIFS = listOf(
    Motif("eye", listOf("......a", ".....ab", "...aabb", "..abbcc", "aabbcca"), true),
    Motif("horn", listOf(".aaaa..", "aa..aa.", "a....aa", "a.aa..a", "a..a..a", "aa.a.aa", ".aaa.ab", "....abb", "...abbc")),
    Motif("water", emptyList()),
    Motif("amulet", listOf("......a", ".....ab", ".....ab", "....abb", "...abbc", "..abbcc", ".abbbbb", "aaaaaaa", ".b.b.b.")),
    Motif("star", listOf("......a", ".a...aa", ".aa..ab", ".aaaabb", "..aabbc"), true),
    Motif("comb", listOf("a.a.a.a", "a.a.a.a", "a.a.a.a", "aaaaaaa", ".bbbbbb", "...aaaa", "....bbb", ".....aa", "......a")),
    Motif("plenty", listOf("a.....a", "aa...ab", ".aa.abb", "..aabbc", ".bbabcc"), true),
    Motif("burr", listOf("a..a..a", ".a.a.aa", "..aaaab", "...abbb", "aaabbcc"), true),
)
private val TILES by lazy { MOTIFS.map { m -> if (m.id == "water") (0 until 9).map { r -> (0 until TILE).map { x -> when (r - abs(x - 7) + 1) { 0, 1 -> 'a'; 2, 3 -> 'b'; -2 -> 'c'; else -> '.' } }.joinToString("") } else (if (m.v) m.rows + m.rows.dropLast(1).reversed() else m.rows).map { it + it.dropLast(1).reversed() + "." } } }
fun motifId(u: CUnit) = MOTIFS[u.index % MOTIFS.size].id
private val CREAM = Color(0xFFFFF4DC); private val NAVY = Color(0xFF1F2A5A); private val WOOD = Color(0xFFA9713A)
private fun yarn(u: CUnit, th: Colors): List<Color> { val g = th.unit(u.col); val warm = g == th.ochre; return listOf(g, if (warm) CREAM else Color(0xFFF5B53C), if (warm) NAVY else CREAM, if (warm) Color(0xFFB83440) else NAVY) }

/** Calls [put] for every run of same-coloured stitches: x, y, width in stitches. */
private inline fun stitches(u: CUnit, put: (Int, Int, Int, Int) -> Unit) {
    TILES[u.index % MOTIFS.size].forEachIndexed { y, r -> val full = r.repeat(REPS); var x = 0; while (x < full.length) { var e = x + 1; while (e < full.length && full[e] == full[x]) e++; if (full[x] != '.') put(full[x] - 'a' + 1, x, y + 2, e - x); x = e } }
}
private fun DrawScope.band(u: CUnit, c: List<Color>) {
    val k = size.width / (REPS * TILE); val v = size.height / BAND_H
    drawRect(c[0]); drawRect(NAVY, size = Size(size.width, v))
    for (x in 0 until REPS * TILE step 2) { drawRect(CREAM, Offset(x * k, v), Size(k, v)); drawRect(CREAM, Offset((x + 1) * k, (BAND_H - 1) * v), Size(k, v)) }
    stitches(u) { col, x, y, w -> drawRect(c[col], Offset(x * k, y * v), Size(w * k, v * 1.06f)) }
}
/** One woven row. With [from] set, the shuttle runs and weaves the new part in. */
@Composable fun Band(u: CUnit, pct: Float = 1f, from: Float? = null, modifier: Modifier = Modifier) {
    val c = yarn(u, th); val warp = th.line2; val w = remember { Animatable(from ?: pct) }
    LaunchedEffect(pct) { if (from != null) { kotlinx.coroutines.delay(450); w.animateTo(pct, tween(1500, easing = FastOutSlowInEasing)) } else w.snapTo(pct) }
    Canvas(modifier.fillMaxWidth().aspectRatio(REPS * TILE / BAND_H.toFloat())) {
        val p = w.value; if (p < 1f) warp(warp); val x = size.width * p; clipRect(right = x) { band(u, c) }
        if (p > 0f && p < 1f) { val q = 7 * density; drawRoundRect(WOOD.shade(.7f), Offset(x - q / 2 + density, -3 * density), Size(q, size.height + 6 * density), CornerRadius(q / 2)); drawRoundRect(WOOD, Offset(x - q / 2, -3 * density), Size(q, size.height + 6 * density), CornerRadius(q / 2)) }
    }
}
private fun DrawScope.warp(c: Color) { val n = REPS * TILE / 2; repeat(n) { i -> val x = (2 + i * (size.width / density - 5) / (n - 1)) * density; drawRect(c, Offset(x, 0f), Size(1.5f * density, size.height), alpha = .6f) } }
@Composable fun Warp(h: Number, modifier: Modifier = Modifier) { val c = th.line2; Canvas(modifier.fillMaxWidth().height(h.toFloat().dp)) { warp(c) } }
@Composable fun LoomTop(warp: Number = 24) { Canvas(Modifier.fillMaxWidth().height(14.dp)) { val r = CornerRadius(size.height / 2); drawRoundRect(WOOD.shade(.7f), cornerRadius = r); drawRoundRect(WOOD, size = Size(size.width, size.height - 4 * density), cornerRadius = r) }; Warp(warp, Modifier.padding(horizontal = 10.dp)) }
@Composable fun Fringe() { val c = if (th.dark) Color(0xFFE8DCC0) else Color(0xFFC9A46A); Canvas(Modifier.fillMaxWidth().padding(horizontal = 13.dp).height(15.dp)) { repeat(24) { i -> drawRoundRect(c, Offset(i * (size.width - 3 * density) / 23, 0f), Size(3 * density, (if (i % 2 == 1) 11 else 14) * density), CornerRadius(density)) } } }
@Composable fun Loom(warp: Number = 24, content: @Composable ColumnScope.() -> Unit) = Column { LoomTop(warp); Column(Modifier.padding(horizontal = 10.dp), content = content); Fringe() }
/** The unit's row growing on the loom, shown after a lesson. */
@Composable fun WovenNow(u: CUnit, from: Float, to: Float) = Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally) {
    Loom(14) { Band(u, to, from) }; T(if (to >= 1f) t("kilimRowDone", "u" to u.ku) else t("kilimWove", "u" to u.ku, "p" to (to * 100).toInt()), F.semi, 15, th.muted, align = TextAlign.Center)
}
class LoomRow(val u: CUnit, val pct: Float)
fun loom(s: State) = Course.units.map { LoomRow(it, Quling.pct(it.id, s)) }

/** 1080×1350 picture of the kilim, opened in the share sheet. */
fun shareKilim(ctx: Context, rows: List<LoomRow>, th: Colors): Boolean = runCatching {
    val f = File(ctx.cacheDir, "share/quling-kilim.png"); f.parentFile!!.mkdirs(); val b = poster(ctx, rows, th); f.outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }
    val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)
    ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}.isSuccess
fun poster(ctx: Context, all: List<LoomRow>, th: Colors): Bitmap {
    val b = Bitmap.createBitmap(1080, 1350, Bitmap.Config.ARGB_8888); val g = android.graphics.Canvas(b); val p = Paint(Paint.ANTI_ALIAS_FLAG)
    fun rect(c: Color, x: Float, y: Float, w: Float, h: Float, r: Float = 0f) { p.color = c.toArgb(); p.isAntiAlias = r > 0; g.drawRoundRect(RectF(x, y, x + w, y + h), r, r, p) }
    fun text(s: String, y: Float, size: Float, font: Int, c: Long) { p.color = c.toInt(); p.isAntiAlias = true; p.textSize = size; p.textAlign = Paint.Align.CENTER; p.typeface = ResourcesCompat.getFont(ctx, font); g.drawText(s, 540f, y, p) }
    g.drawColor(0xFFCFE8F7.toInt()); p.color = 0xFFBBDCF1.toInt()
    g.drawPath(android.graphics.Path().apply { moveTo(0f, 1130f); listOf(160 to 980, 300 to 1080, 460 to 900, 640 to 1080, 800 to 960, 940 to 1070, 1080 to 930, 1080 to 1350, 0 to 1350).forEach { lineTo(it.first.toFloat(), it.second.toFloat()) } }, p)
    text(t("kilim"), 130f, 92f, R.font.alegreya_extrabold, 0xFF1F2A5A); text(t("kilimPoster", "n" to all.count { it.pct >= 1f }), 192f, 36f, R.font.nunito_extrabold, 0xFF43507E)
    val rows = all.filter { it.pct > 0 }.reversed().take(20); val x0 = 120f; val y0 = 270f; val k = 840f / (REPS * TILE); val rh = minOf(BAND_H * k, 860f / maxOf(1, rows.size)); val v = rh / BAND_H
    rect(WOOD, x0 - 26, y0 - 34, 892f, 30f, 15f)
    rows.forEachIndexed { i, r -> val y = y0 + i * rh; val c = yarn(r.u, th); if (r.pct < 1f) rect(Color(0xFFE6F2FB), x0, y, 840f, rh)
        g.save(); g.clipRect(x0, y, x0 + 840f * r.pct, y + rh + 1); rect(c[0], x0, y, 840f, rh + 1); rect(NAVY, x0, y, 840f, v)
        for (x in 0 until REPS * TILE step 2) { rect(CREAM, x0 + x * k, y + v, k, v); rect(CREAM, x0 + (x + 1) * k, y + (BAND_H - 1) * v, k, v) }
        stitches(r.u) { col, x, yy, w -> rect(c[col], x0 + x * k, y + yy * v, w * k, v * 1.06f) }; g.restore() }
    repeat(36) { rect(Color(0xFFC9A46A), x0 + 8 + it * 23.3f, y0 + rows.size * rh, 7f, if (it % 2 == 1) 26f else 34f, 3f) }
    text("Quling", 1296f, 54f, R.font.nunito_black, 0xFF1F2A5A); return b
}
