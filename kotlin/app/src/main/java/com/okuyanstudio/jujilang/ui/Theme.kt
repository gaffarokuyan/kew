package com.okuyanstudio.jujilang.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.*
import com.okuyanstudio.jujilang.R

/** Quling's palette: sky, snow, night navy, crown red and beak yellow. */
@Immutable class Colors(val dark: Boolean, c: String) {
    private val v = c.split(" ").map { Color(0xFF000000 or it.toLong(16)) }; private var i = 0; private fun n() = v[i++]
    val bg = n(); val surface = n(); val surface2 = n(); val line = n(); val line2 = n(); val ink = n(); val muted = n(); val faint = n()
    val kesk = n(); val keskDeep = n(); val keskSoft = n(); val zer = n(); val zerDeep = n(); val zerSoft = n(); val sor = n(); val sorDeep = n(); val sorSoft = n(); val sky = n(); val skyDeep = n(); val skySoft = n()
    val plum = n(); val turq = n(); val ochre = n(); val fire = n(); val panel = n(); val weave = n(); val locked = n(); val lockedDeep = n(); val tile = n(); val tileInk = n(); val tileRim = n(); val tileEdge = n()
    val panelInk = Color.White; val cta = Color(0xFFF5A524); val ctaInk = Color(0xFF1F2A5A)
    fun unit(hex: String) = when (hex.lowercase()) { "#1f8a4c", "#d24d7a", "#2f6b4f" -> sor; "#1c8fc7", "#34488f" -> sky; "#8a4fbf" -> plum; "#d9822b", "#855700" -> ochre; "#138a87", "#b83440" -> turq; else -> runCatching { Color(android.graphics.Color.parseColor(hex)) }.getOrDefault(sky) }
    fun level(l: String) = when (l) { "A1" -> sor; "A2" -> sky; "B1" -> plum; "B2" -> turq; "C1" -> ochre; else -> if (dark) lockedDeep else ink }
}
private val Light = Colors(false, "CFE8F7 FFFFFF E6F2FB B5D4EA 8DB6D6 1F2A5A 43507E 55628F 2E9D63 17683F DDF3E6 F5A524 8A5300 FEF1D8 E5484D B0242B FCE3E4 2F6DB5 1F4F8C E2F0FA 7A3D6B 1F7A78 B8721A E86A2A 1F2A5A D9850B DCE9F3 8CA3BE 1F2A5A FFD27A F5A524 B8721A")
private val Dark = Colors(true, "1F2A5A 28356D 31407D 3D4D8B 5465A3 F3F8FD BFCCE6 A3B2D3 2E9D63 8FE2B4 1C4A44 F5A524 FFC765 4A4038 E5484D FF9EA1 4F2C4A 4A8DD6 B3D6F7 2D3F7E B0629A 2E9C99 D18A2C F28A4A 17204A F5A524 2E3B74 6576AE 121A40 FFD27A F5A524 9A5E10")
val LocalColors = staticCompositionLocalOf { Light }
val th: Colors @Composable @ReadOnlyComposable get() = LocalColors.current
@Composable fun QulingTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) = CompositionLocalProvider(LocalColors provides if (dark) Dark else Light, content = content)

fun Color.shade(f: Float = .72f) = Color(red * f, green * f, blue * f, alpha)
fun Color.a(v: Float) = copy(alpha = v)

object F {
    val display = FontFamily(Font(R.font.alegreya_extrabold)); val serif = FontFamily(Font(R.font.alegreya_bold)); val italic = FontFamily(Font(R.font.alegreya_italic)); val italicBold = FontFamily(Font(R.font.alegreya_bold_italic))
    val body = FontFamily(Font(R.font.nunito_semibold)); val semi = FontFamily(Font(R.font.nunito_bold)); val heavy = FontFamily(Font(R.font.nunito_extrabold)); val brand = FontFamily(Font(R.font.nunito_black))
}
fun type(f: FontFamily, size: Number, c: Color, line: Number? = null) = TextStyle(color = c, fontFamily = f, fontSize = size.toFloat().sp, lineHeight = (line?.toFloat() ?: (size.toFloat() * 1.32f)).sp,
    platformStyle = PlatformTextStyle(includeFontPadding = false), lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None))
