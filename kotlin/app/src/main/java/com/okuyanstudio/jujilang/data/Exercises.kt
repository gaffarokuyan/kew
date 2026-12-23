package com.okuyanstudio.jujilang.data

import java.util.Locale
import kotlin.random.Random

/** One step of a lesson. */
sealed interface Ex {
    data class New(val w: Word) : Ex
    /** Meaning shown, pick the word. */ data class Pick(val w: Word, val opts: List<String>) : Ex
    /** Word shown, pick the meaning. */ data class Mean(val w: Word, val opts: List<String>) : Ex
    data class Listen(val w: Word, val opts: List<String>) : Ex
    data class Pic(val w: Word, val cards: List<Word>) : Ex
    data class Match(val pairs: List<Word>) : Ex
    data class Build(val prompt: String, val ans: String, val toks: List<String>, val say: String, val rev: Boolean) : Ex
    data class Fill(val s: Sent, val j: Int, val opts: List<String>, val ans: String) : Ex
    data class Type(val w: Word, val recall: Boolean) : Ex
    data class Speak(val w: Word, val sent: Boolean = false, val recall: Boolean = false) : Ex
    data class Tip(val unit: CUnit) : Ex
    data class Sound(val w: Word, val opts: List<String>, val ans: String, val letters: Boolean) : Ex
    data class TrueFalse(val s: Sent, val shown: String, val ok: Boolean) : Ex
}
fun <T> List<T>.pick(n: Int) = shuffled().take(n)
fun mean(w: Word) = M(w.m)

object Gen {
    private val voice get() = Quling.s.set.voice
    private fun heard(ku: String) = Sound.has(ku)
    private fun wrong(w: Word, pool: List<Word>, f: (Word) -> String): List<String> {
        val seen = hashSetOf(norm(f(w))); return (pool.shuffled() + Course.allWords.shuffled()).asSequence().map(f).filter { seen.add(norm(it)) }.take(2).toList()
    }
    private fun pickEx(w: Word, p: List<Word>) = Ex.Pick(w, (wrong(w, p) { it.ku } + w.ku).shuffled())
    private fun meanEx(w: Word, p: List<Word>) = Ex.Mean(w, (wrong(w, p, ::mean) + mean(w)).shuffled())
    private fun listenEx(w: Word, p: List<Word>) = Ex.Listen(w, (wrong(w, p) { it.ku } + w.ku).shuffled())
    fun build(s: Sent, u: CUnit, rev: Boolean = false): Ex.Build {
        if (!rev) {
            val toks = s.ku.split(" "); val have = toks.map(::norm)
            return Ex.Build(M(s.m), s.ku, (toks + u.words.map { it.ku.split(" ")[0].lowercase(Locale.ROOT) }.distinct().filter { norm(it) !in have }.pick(2)).shuffled(), s.ku, false)
        }
        val base = M(s.m); val toks = base.split(" "); val have = toks.map(::norm)
        val others = Course.units.pick(12).flatMap { x -> x.sents.flatMap { M(it.m).split(" ") } }.distinct().filter { it.isNotBlank() && norm(it) !in have }
        return Ex.Build(s.ku, base, (toks + others.pick(2)).shuffled(), s.ku, true)
    }
    private fun canSpeak(u: CUnit) = (Course.id == "kmr" || Course.id == "ckb") && Course.level(u) in listOf("A1", "A2") && speakOn()
    fun speakOn() = Quling.s.let { it.set.voice && it.set.speak && System.currentTimeMillis() > it.speakPause }

    fun learn(n: Node): List<Ex> {
        val u = n.unit; val pool = u.words; val fresh = pool.slice(n.range); val prev = pool.take(n.range.first); val head = ArrayList<Ex>(); val ex = ArrayList<Ex>()
        fresh.forEachIndexed { i, w -> if ((Quling.s.words[w.ku]?.seen ?: 0) == 0) head += Ex.New(w); head += if (i % 2 == 1) meanEx(w, pool) else pickEx(w, pool) }
        (fresh + prev).filter { it.pic != null }.randomOrNull()?.let { w -> val o = pool.filter { it.pic != null && it.ku != w.ku }.pick(3); if (o.size >= 2) ex += Ex.Pic(w, (o + w).shuffled()) }
        val mixed = (fresh + prev.pick(2)).shuffled()
        if (voice) mixed.filter { heard(it.ku) }.take(2).forEach { ex += listenEx(it, pool) }
        mixed.drop(2).take(2).forEach { ex += meanEx(it, pool) }
        if (prev.isNotEmpty()) prev.pick(2).forEach { ex += Ex.Type(it, true) } else if (fresh.size >= 3) ex += Ex.Type(fresh.random(), true)
        val mp = fresh + prev; if (mp.size >= 4) ex += Ex.Match(mp.pick(5))
        if ((n.range.first > 0 || u.words.size <= 5) && u.sents.isNotEmpty()) ex += build(u.sents.random(), u)
        val h = fresh.filter { heard(it.ku) }
        if (voice && h.isNotEmpty()) { ex += Ex.Type(h.random(), false); if (canSpeak(u)) ex += Ex.Speak(h.random()) }
        return head + ex.shuffled()
    }
    fun sentences(n: Node): List<Ex> {
        val u = n.unit; val ex = ArrayList<Ex>(); val strip = Regex("[.,!?]")
        u.sents.shuffled().forEachIndexed { i, s ->
            ex += build(s, u, i % 2 == 1)
            val c = s.ku.split(" ").mapIndexedNotNull { j, tk -> val x = tk.replace(strip, ""); (Course.word[x] ?: Course.word[x.lowercase(Locale.ROOT)])?.let { Triple(j, x, it) } }.randomOrNull()
            if (c != null && i < 3) ex += Ex.Fill(s, c.first, (wrong(c.third, u.words) { it.ku } + c.second).shuffled(), c.second)
        }
        val hs = u.sents.filter { heard(it.ku) }
        if (voice && hs.isNotEmpty()) hs.random().let { ex += Ex.Type(Word(it.ku, it.m), false) }
        ex += Ex.Match(u.words.pick(5))
        if (u.sents.size >= 3) { val (s, o) = u.sents.pick(2); val right = Random.nextBoolean(); ex += Ex.TrueFalse(s, M(if (right) s.m else o.m), right) }
        val out = ex.shuffled().take(12).toMutableList()
        if (voice && canSpeak(u)) hs.filter { it.ku.split(" ").size <= 6 }.randomOrNull()?.let { out.add(minOf(out.size, 3 + Random.nextInt(5)), Ex.Speak(Word(it.ku, it.m), sent = true)) }
        return out
    }
    /** «Söyle bakalım»: only the meaning is shown and the learner says it. */
    fun speak(keys: List<String>, n: Int = 8): List<Ex> {
        val ws = keys.mapNotNull { Course.word[it] }.filter { heard(it.ku) && Course.unit[it.unit]?.let(Course::level) in listOf("A1", "A2") }; val known = ws.map { it.unit }.toSet()
        val ss = Course.units.filter { it.id in known }.flatMap { it.sents }.filter { heard(it.ku) && it.ku.split(" ").size <= 5 }
        val a = ws.pick(minOf(ws.size, n - minOf(3, ss.size)))
        return a.map { Ex.Speak(it, recall = true) } + ss.pick(n - a.size).map { Ex.Speak(Word(it.ku, it.m), sent = true, recall = true) }
    }
    fun review(keys: List<String>, listenOnly: Boolean = false, n: Int = 99, strong: (String) -> Int = { 0 }): List<Ex> {
        val ws = keys.mapNotNull { Course.word[it] }; val ex = ArrayList<Ex>()
        ws.forEachIndexed { i, w ->
            val pool = Course.unit[w.unit]?.words.orEmpty(); val h = voice && heard(w.ku); val pics = pool.filter { it.pic != null && it.ku != w.ku }
            ex += when {
                listenOnly -> if (!h) meanEx(w, pool) else if (i % 2 == 1) Ex.Type(w, false) else listenEx(w, pool)
                strong(w.ku) >= 2 && i % 2 == 0 -> Ex.Type(w, true)
                i % 4 == 0 -> pickEx(w, pool)
                i % 4 == 2 && h -> listenEx(w, pool)
                i % 4 == 3 && w.pic != null && pics.size >= 2 -> Ex.Pic(w, (pics.pick(3) + w).shuffled())
                else -> meanEx(w, pool)
            }
        }
        if (!listenOnly && ws.size >= 4) ex += Ex.Match(ws.pick(5))
        return ex.shuffled().take(n)
    }
    /** What today's review is made of: words saved but never practised, then the most overdue, then missed sentences. */
    class Plan(val fresh: List<String>, val old: List<String>, val sents: List<Pair<CUnit, Sent>>)
    fun plan(): Plan {
        val s = Quling.s; val lw = Quling.learned(s); val fresh = lw.filter { s.words[it]!!.seen == 0 }.take(3)
        val old = lw.filter { s.words[it]!!.seen > 0 }.sortedWith(compareBy({ -Quling.need(it) }, { s.words[it]!!.s })).take(6 - fresh.size)
        return Plan(fresh, old, s.msents.reversed().mapNotNull { ku -> Course.units.firstNotNullOfOrNull { u -> u.sents.firstOrNull { it.ku == ku }?.let { u to it } } }.take(3))
    }
    /** «Günün tekrarı»: words about to be forgotten, sentences that went wrong and a little listening. About three minutes. */
    fun daily(): List<Ex> {
        val p = plan(); val s = Quling.s; val lw = Quling.learned(s); val known = lw.mapNotNull { Course.word[it] }; val near = if (known.size > 5) known else Course.allWords; val own = (p.fresh + p.old).toSet()
        val fresh = p.fresh.mapNotNull { Course.word[it] }; val head = fresh.flatMap { listOf(Ex.New(it), meanEx(it, near)) }
        val ex = ArrayList<Ex>(fresh.map { Ex.Type(it, true) }); ex += review(p.old) { s.words[it]?.s ?: 0 }.filter { it !is Ex.Match }; p.sents.forEach { (u, x) -> ex += build(x, u) }
        // units whose sentence stop is finished: one sentence to build when nothing went wrong lately, one to write down by ear
        val done = Course.units.filter { s.done["${it.id}:s"] == true && it.sents.isNotEmpty() }
        if (p.sents.isEmpty()) done.randomOrNull()?.let { ex += build(it.sents.random(), it) }
        if (voice) {
            done.pick(6).flatMap { it.sents }.filter { heard(it.ku) && it.ku.split(" ").size <= 5 }.randomOrNull()?.let { ex += Ex.Type(Word(it.ku, it.m), false) }
            known.filter { it.ku !in own && heard(it.ku) }.pick(2).forEach { ex += listenEx(it, Course.unit[it.unit]?.words.orEmpty()) }
        }
        return head + ex.shuffled()
    }
    fun jump(u: CUnit): List<Ex> {
        val before = Course.units.take(u.index)
        return (review(before.flatMap { x -> x.words.map { it.ku } }.distinct().pick(10), n = 10) + before.takeLast(3).pick(2).mapNotNull { x -> x.sents.randomOrNull()?.let { build(it, x, Random.nextBoolean()) } }).shuffled()
    }
    /** «Efsane» challenge for a finished unit: no multiple choice. */
    fun legend(u: CUnit): List<Ex> {
        val ws = u.words.shuffled()
        return (ws.take(6).mapIndexed { i, w -> Ex.Type(w, !(voice && i % 3 == 2 && heard(w.ku))) } + u.sents.pick(4).mapIndexed { i, s -> build(s, u, i % 2 == 1) } + Ex.Match(ws.pick(5))).shuffled()
    }
    fun mistakes(words: List<String>, sents: List<String>): List<Ex> {
        val ex = ArrayList<Ex>(); val seen = HashSet<String>()
        sents.mapNotNull { ku -> Course.units.firstNotNullOfOrNull { u -> u.sents.firstOrNull { it.ku == ku }?.let { u to it } } }.takeLast(6).forEach { (u, s) -> if (u.tips.isNotEmpty() && seen.add(u.id)) ex += Ex.Tip(u); ex += build(s, u) }
        return (ex + review(words.takeLast(8)).shuffled()).take(14)
    }
    private val PAIRS = listOf("x" to "h", "q" to "k", "ê" to "î", "e" to "ê", "i" to "î", "u" to "û", "ç" to "c", "ş" to "s")
    /** Minimal pairs (berê / berî) and «which sound did you hear?» drills. */
    fun sounds(n: Int = 10): List<Ex> {
        val ws = Course.word.values.filter { ' ' !in it.ku && heard(it.ku) }; fun low(w: Word) = w.ku.lowercase(Locale.ROOT)
    val by = ws.groupBy { low(it).length }; val minimal = ArrayList<Ex>()
        for (g in by.values) for (i in g.indices) for (j in i + 1 until g.size) {
            val a = low(g[i]); val b = low(g[j]); val d = a.indices.filter { a[it] != b[it] }.singleOrNull() ?: continue; val p = "${a[d]}"; val q = "${b[d]}"
            if (PAIRS.any { (x, y) -> (x == p && y == q) || (x == q && y == p) }) listOf(g[i], g[j]).random().let { minimal += Ex.Sound(it, listOf(g[i].ku, g[j].ku).shuffled(), it.ku, false) }
        }
        val spot = PAIRS.take(4).flatMap { (p, q) -> (ws.filter { p in low(it) && q !in low(it) }.pick(2) + ws.filter { q in low(it) && p !in low(it) }.pick(2)).map { Ex.Sound(it, listOf(p, q), if (p in low(it)) p else q, true) } }
        return (minimal.pick((n + 1) / 2) + spot.pick(n)).shuffled().take(n)
    }
}
