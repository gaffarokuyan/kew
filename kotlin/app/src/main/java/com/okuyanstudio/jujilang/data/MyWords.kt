package com.okuyanstudio.jujilang.data

import kotlinx.serialization.Serializable
import java.util.Locale

/** A word saved from a podcast episode: always the original spelling, plus Latin for Soranî. Same shape as in the web app. */
@Serializable data class MyWord(val ku: String, val m: String, val lat: String? = null, val c: String = "kmr", val ep: String = "")
/** The daily review: last day done and days in a row. */
@Serializable data class Rev(val d: String = "", val n: Int = 0)
class Known(val ku: String, val m: String)
class Chunk(val s: String, val w: Known?)

/** Saved podcast words. Course.addMine puts them in the word table, so reviews, cards and games treat them like any other word. */
object MyWords {
    private val PUNCT = Regex("[.,!?;:«»\"“”()¿¡…،؟؛]"); private val NOT_STEMS = setOf("heftan", "willing")
    private fun clean(s: String) = s.lowercase(Locale.ROOT).replace(PUNCT, "").replace(Regex("[’‘]"), "'").trim()
    private var rev = -1; private var map: Map<String, Known> = emptyMap()
    private fun table(): Map<String, Known> { if (rev != Course.rev) { map = LinkedHashMap<String, Known>().apply { Course.allWords.forEach { putIfAbsent(clean(it.ku), Known(it.ku, it.m)) } }; rev = Course.rev }; return map }
    /** Kurmancî and English endings: hevalê → heval. Short stems are skipped, they too often hit another word. */
    private fun stem(k: String, has: (String) -> Boolean): String? {
        if (k in NOT_STEMS) return null
        val ends = when (Course.id) { "kmr" -> listOf("ekê", "ekî", "ên", "an", "ek", "ê"); "eng" -> listOf("'s", "ing", "ed", "es", "s"); else -> emptyList() }
        return ends.firstOrNull { k.endsWith(it) && k.length - it.length >= 4 && has(k.dropLast(it.length)) }?.let { k.dropLast(it.length) }
    }
    private val latin get() = Course.id == "ckb" && Course.script == "lat"
    /** The episode's own word list in the script on screen. */
    fun of(e: Episode) = e.words.indices.map { Known((if (latin) e.word(it, 2) else null) ?: e.word(it, 0)!!, e.word(it, 1)!!) }
    /** The course's spelling and meaning when it teaches the word, otherwise the episode's. */
    fun asKnown(w: Known) = table()[clean(w.ku)] ?: w
    /** Cuts a transcript line into chunks; known words and phrases (up to three words) carry their meaning. */
    fun chunks(text: String, own: List<Known>): List<Chunk> {
        val c = table(); val o = own.associateBy { clean(it.ku) }; fun find(k: String) = c[k] ?: o[k]
        val toks = text.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }; val out = ArrayList<Chunk>(); var i = 0
        while (i < toks.size) {
            var n = minOf(3, toks.size - i); var w: Known? = null
            while (n >= 1) { w = find(clean(toks.subList(i, i + n).joinToString(" "))); if (w != null) break; n-- }
            if (w == null) { n = 1; w = stem(clean(toks[i])) { find(it) != null }?.let(::find) }
            out += Chunk(toks.subList(i, i + n).joinToString(" "), w); i += n
        }
        return out
    }
    fun inList(ku: String) = ku in Quling.s.words
    fun isMine(ku: String) = Quling.s.mine.any { it.c == Course.id && Course.shown(it) == ku }
    /** This course's saved words, newest first. */
    fun all(x: State = Quling.s) = x.mine.filter { it.c == Course.id }.map { Word(Course.shown(it), it.m) }.reversed()
    fun save(w: Known, e: Episode): Boolean {
        if (inList(w.ku)) return false
        val i = e.words.indices.firstOrNull { e.word(it, 0) == w.ku || e.word(it, 2) == w.ku }; val ku = i?.let { e.word(it, 0) } ?: Course.arb[w.ku] ?: w.ku
        val x = MyWord(ku, w.m, i?.let { e.word(it, 2) } ?: Course.lat[ku], e.course, e.id); Course.addMine(listOf(x))
        Quling.update { s -> s.copy(mine = s.mine.filter { it.c != x.c || it.ku != x.ku } + x, words = s.words + (w.ku to WordStat(0, System.currentTimeMillis(), 0))) }
        return true
    }
    fun drop(ku: String) {
        Quling.update { s -> s.copy(mine = s.mine.filter { it.c != Course.id || Course.shown(it) != ku }, words = s.words - ku, mistakes = s.mistakes - ku) }
        Course.dropMine(ku)
    }
}
