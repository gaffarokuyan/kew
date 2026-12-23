package com.okuyanstudio.jujilang.data

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.decodeFromJsonElement
import java.util.Locale
import kotlin.random.Random

/* Scenes, word games, the daily challenge, culture cards, the dialect bridge and the Soranî alphabet. */
@Serializable data class RoleOpt(val t: String, val m: String, val ok: Int = 0, val r: String, val rm: String)
@Serializable data class RoleStep(val q: String, val m: String, val o: List<RoleOpt>)
@Serializable data class PlayRole(val id: String, val title: String, val npc: String, val emoji: String, val steps: List<RoleStep>)
@Serializable data class AdvNode(val tx: String, val m: String, val ch: List<List<String>> = emptyList(), val end: Int = 0)
@Serializable data class Adv(val id: String, val title: String, val emoji: String, val start: String, val nodes: Map<String, AdvNode>) { val endings get() = nodes.filterValues { it.end > 0 }.keys }
@Serializable data class FunSet(val role: List<PlayRole> = emptyList(), val adv: List<Adv> = emptyList())
@Serializable data class CultureCard(val id: String, val title: String, val ku: String, val text: String, val quiz: List<PodQuiz>)
@Serializable data class BridgeRow(val m: String, val kmr: String, val ckb: String, val ckbLat: String, val zza: String? = null)
@Serializable data class BridgeData(val rows: List<BridgeRow>, val rules: List<kotlinx.serialization.json.JsonArray>)
@Serializable data class Letter(val ch: String, val lat: String, val joins: Boolean, val note: String = "", val ex: String? = null, val exLat: String? = null, val exM: String? = null) {
    /** Isolated, final, medial and initial shapes; letters that do not join have two. */
    val forms get() = if (ch.length > 1) listOf(ch) else if (joins) listOf(ch, "\u200D$ch", "\u200D$ch\u200D", "$ch\u200D") else listOf(ch, "\u200D$ch")
}
@Serializable data class AlphaData(val letters: List<Letter>, val read: List<List<String>>)
data class Chal(val k: String, val goal: Int)

object Play {
    private inline fun <reified T> file(name: String): T = Quling.json.decodeFromJsonElement(Course.read(Quling.ctx, name))
    // The teapot emoji is missing on older phones.
    private val sets by lazy { file<Map<String, FunSet>>("fun.json").mapValues { (_, f) -> f.copy(role = f.role.map { if (it.emoji == "\uD83E\uDED6") it.copy(emoji = "☕") else it }) } }
    val culture by lazy { file<List<CultureCard>>("culture.json") }
    val bridge by lazy { file<BridgeData>("bridge.json") }
    val alpha by lazy { file<AlphaData>("alpha.json") }
    val roles get() = sets[Course.id]?.role.orEmpty(); val advs get() = sets[Course.id]?.adv.orEmpty()
    /** One culture card a week, the same for everyone (weeks since Monday 2026-01-05). */
    fun weekCard() = culture[((System.currentTimeMillis() - 1767571200000L) / (7 * DAY_MS)).toInt().mod(culture.size)]
    private val LETTERS = Regex("^\\p{L}+$")
    fun words(s: State = Quling.s) = Quling.learned(s).filter { it.length in 3..10 && LETTERS.matches(it) }
    fun alphabet() = Course.word.keys.flatMap { it.lowercase(Locale.ROOT).toList() }.filter { it.isLetter() }.distinct()
    fun today(): Chal { val l = listOf(Chal("rain", 10), Chal("hang", 3), Chal("role", 3)).filter { it.k != "role" || roles.isNotEmpty() }; return l[java.time.LocalDate.now().toEpochDay().mod(l.size)] }
    /** Keeps the best score; true when this completed today's challenge. */
    fun result(kind: String, score: Int): Boolean {
        val c = today(); val td = today_(); val won = c.k == kind && score >= c.goal && Quling.s.`fun`.chal != td
        Quling.update { s -> val f = s.`fun`; s.copy(`fun` = f.copy(best = f.best + (kind to maxOf(f.best[kind] ?: 0, score))).let { if (won) it.copy(cs = if (f.chalLast == dayAdd(td, -1)) f.cs + 1 else 1, chalLast = td, chal = td) else it }) }
        return won
    }
    private fun today_() = com.okuyanstudio.jujilang.data.today()
    /** Today's reward chest: 15–40 gems (more with a challenge streak), one time in five a streak freeze. */
    fun openChest(): Pair<Int, Boolean> {
        val g = 15 + Random.nextInt(26) + minOf(20, (maxOf(1, Quling.s.`fun`.cs) - 1) * 4); val fr = Random.nextInt(5) == 0
        Quling.update { it.copy(gems = it.gems + g, freeze = it.freeze + if (fr) 1 else 0, `fun` = it.`fun`.copy(claimed = today_())) }; return g to fr
    }
    const val BACK_GEMS = 30
    /** Days away (two or more), when the welcome-back gift was not given today. */
    fun daysAway(s: State = Quling.s) = if (!s.onboard || s.last == null || s.`fun`.back == today_()) 0 else daysBetween(s.last, today_()).takeIf { it >= 2 } ?: 0
    fun takeBack() = Quling.update { it.copy(gems = it.gems + BACK_GEMS, hearts = MAXH, `fun` = it.`fun`.copy(back = today_())) }
}
