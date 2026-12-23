package com.okuyanstudio.jujilang.data

import android.content.Context
import kotlinx.serialization.json.*
import java.text.Normalizer
import java.util.Locale

/** Interface strings (src/content/strings.json, shared with the web app). */
object Strings {
    private lateinit var table: JsonObject
    lateinit var langs: List<Triple<String, String, String>>; private set
    fun load(ctx: Context) { val o = Course.read(ctx, "strings.json").jsonObject; table = o["T"]!!.jsonObject; langs = o["LANGS"]!!.jsonArray.map { it.jsonArray.let { r -> Triple(r[0].jsonPrimitive.content, r[1].jsonPrimitive.content, r[2].jsonPrimitive.content) } } }
    val index get() = listOf("tr", "en", "de").indexOf(Quling.s.lang ?: "tr").coerceAtLeast(0)
    val locale: Locale get() = Locale.forLanguageTag(listOf("tr", "en", "de")[index])
    fun has(k: String) = k in table
    fun raw(k: String): JsonElement? = table[k]?.jsonArray?.let { it.getOrNull(index) ?: it[0] }
}

fun M(s: String?): String { if (s == null) return ""; val p = s.split("|"); return p.getOrNull(Strings.index) ?: p[0] }

fun t(k: String, vararg v: Pair<String, Any?>): String {
    var s = (Strings.raw(k) as? JsonPrimitive)?.content ?: return k
    for ((a, b) in v) s = s.replace("{$a}", b.toString())
    return when (Course.id) {
        "zza" -> s.replace("Kurmancî", "Kirmanckî").replace("Kurmanji", "Zazaki").replace("Kürtçe (Kirmanckî)", "Zazaca (Kirmanckî)")
        "ckb" -> s.replace("Kurmancî", "Soranî").replace("Kurmanji", "Sorani")
        "eng" -> s.replace("Kurmancî", "İngilizce").replace("Kurmanji", "English").replace("Kürtçe", "İngilizce")
        "deu" -> s.replace("Kurmancî", "Almanca").replace("Kurmanji", "German").replace("Kürtçe", "Almanca")
        else -> s
    }
}
fun tArr(k: String): List<String> = (Strings.raw(k) as? JsonArray)?.map { it.jsonPrimitive.content }.orEmpty()
fun t2(k: String) = t(k).split("|").let { it[0] to it.getOrElse(1) { "" } }

private val CONTR = listOf("\\bcan't\\b" to "cannot", "\\bwon't\\b" to "will not", "\\bshan't\\b" to "shall not", "n't\\b" to " not", "'m\\b" to " am", "'re\\b" to " are", "'ve\\b" to " have", "'ll\\b" to " will", "'d\\b" to " would", "\\bcan not\\b" to "cannot", "\\b(it|that|he|she|what|where|who|there|here|how)'s\\b" to "$1 is", "\\blet's\\b" to "let us").map { Regex(it.first) to it.second }
private val APOS = Regex("[’‘`]"); private val MARKS = Regex("[\u064B-\u0652\u200C\u200D\u0640]"); private val PUNCT = Regex("[.,!?¿;:'’\"“”«»…\\-،؟؛]"); private val WS = Regex("\\s+")

/** Spelling-insensitive form used to compare answers (same rules as the web app). */
fun norm(raw: String): String {
    val c = Normalizer.normalize(raw, Normalizer.Form.NFC)
    val x = when (Course.id) {
        "eng" -> CONTR.fold(c.lowercase(Locale.ROOT).replace(APOS, "'")) { s, (a, b) -> a.replace(s, b) }
        "deu" -> c.lowercase(Locale.ROOT).replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss").replace(APOS, "'")
        else -> c.lowercase(if (Strings.index == 0) Locale.forLanguageTag("tr") else Locale.ENGLISH)
    }
    return x.replace("ه\u200D", "ە").replace('ي', 'ی').replace('ك', 'ک').replace('ة', 'ە').replace(MARKS, "").replace(PUNCT, " ").replace(WS, " ").trim()
}

fun lev(a: String, b: String): Int {
    var prev = IntArray(b.length + 1) { it }
    for (i in 1..a.length) { val cur = IntArray(b.length + 1); cur[0] = i; for (j in 1..b.length) cur[j] = minOf(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + if (a[i - 1] == b[j - 1]) 0 else 1); prev = cur }
    return prev[b.length]
}

/** Shortest sentence that uses the word: its own unit first, then the whole course. Kurmancî endings count. */
fun exampleFor(ku: String): Sent? {
    val w = norm(ku); if (w.isEmpty()) return null
    val re = Regex("(^| )${Regex.escape(w)}(a|ê|ên|an|ek|eke|ekê|ekî)?( |$)")
    fun hit(rows: List<Sent>) = rows.filter { norm(it.ku) != w && re.containsMatchIn(norm(it.ku)) }.minByOrNull { it.ku.length }
    return hit(Course.word[ku]?.let { Course.unit[it.unit]?.sents }.orEmpty()) ?: hit(Course.units.flatMap { it.sents })
}

/* ---------- «Neden?»: why an answer was wrong ---------- */
class Why(val lines: List<String>, val tip: Pair<String, String>?)
private val LETTER = mapOf(
    "e|ê" to "«e» kısa ve açık (Türkçe e), «ê» uzun ve kapalı (Türkçe «ey»e yakın).|«e» is short and open, «ê» is long and closed (like «ay» in «say»).|«e» ist kurz und offen, «ê» lang und geschlossen (wie in «See»).",
    "i|î" to "«i» kısa ve belirsiz (Türkçe ı gibi), «î» uzun (Türkçe i gibi).|«i» is short and unclear (like the «i» in «bit»), «î» is long (like «ee»).|«i» ist kurz und dumpf, «î» ist lang (wie «ie»).",
    "u|û" to "«u» kısa, «û» uzun (Türkçe «u»yu uzatır gibi).|«u» is short, «û» is long (like «oo»).|«u» ist kurz, «û» ist lang (wie «uh»).",
    "ê|î" to "«ê» Türkçe «ey»e, «î» Türkçe «i»ye yakın.|«ê» sounds like «ay», «î» like «ee».|«ê» klingt wie «ee» in «See», «î» wie «ie».",
    "c|ç" to "«c» Türkçe c, «ç» Türkçe ç.|«c» is like «j» in «jam», «ç» like «ch» in «chair».|«c» wie «dsch», «ç» wie «tsch».",
    "s|ş" to "«s» Türkçe s, «ş» Türkçe ş.|«s» is «s», «ş» is «sh».|«s» ist «s», «ş» ist «sch».",
    "h|x" to "«h» yumuşak, «x» gırtlaktan sert (Almanca «ch» gibi).|«h» is soft, «x» is a rough throat sound (like German «Bach»).|«h» ist weich, «x» wie «ch» in «Bach».",
    "k|q" to "«q» «k»dan daha geriden, gırtlağa yakın söylenir.|«q» is said further back in the throat than «k».|«q» wird weiter hinten im Rachen gesprochen als «k».",
    "v|w" to "«w» İngilizce w gibi (dudaklar yuvarlak), «v» Türkçe v.|«w» is like English «w», «v» is like «v».|«w» wie englisches «w», «v» wie deutsches «w».",
)
private fun words(s: String) = norm(s).split(Regex("[ ·/+…→=]+")).filter { it.length > 1 }
fun explain(given: String?, want: String, sentence: Boolean, ku: String?): Why? {
    if (given.isNullOrBlank() || want.isBlank()) return null
    val out = ArrayList<String>(); val a = norm(given); val b = norm(want)
    if (sentence) {
        val g = a.split(" "); val w = b.split(" "); val miss = w.filter { it !in g }; val extra = g.filter { it !in w }
        if (miss.isNotEmpty()) out += M("Eksik kelime: |Missing: |Fehlt: ") + miss.joinToString { "«$it»" }
        if (extra.isNotEmpty()) out += M("Fazla kelime: |Not needed: |Überflüssig: ") + extra.joinToString { "«$it»" }
        if (miss.isEmpty() && extra.isEmpty() && a != b) out += M(when (Course.id) {
            "deu" -> "Kelimeler doğru, sıra yanlış. Almancada çekimli fiil cümlenin ikinci öğesidir: Ich trinke Tee. Heute trinke ich Tee."
            "eng" -> "Kelimeler doğru, sıra yanlış. İngilizcede sıra özne + fiil + nesnedir (I eat bread); fiil sona gitmez."
            "ckb" -> "Kelimeler doğru, sıra yanlış. Soranîde fiil genellikle cümlenin sonunda gelir.|Right words, wrong order. In Soranî the verb usually comes last.|Richtige Wörter, falsche Reihenfolge. Im Soranî steht das Verb meist am Ende."
            else -> "Kelimeler doğru, sıra yanlış. Kürtçede fiil genellikle cümlenin sonunda gelir (Ez nan dixwim).|Right words, wrong order. In Kurdish the verb usually comes last (Ez nan dixwim).|Richtige Wörter, falsche Reihenfolge. Im Kurdischen steht das Verb meist am Ende (Ez nan dixwim)."
        })
    } else {
        val d = if (a.length == b.length) a.indices.filter { a[it] != b[it] } else emptyList()
        val hint = d.singleOrNull()?.let { LETTER[listOf(a[it], b[it]).sorted().joinToString("|")] }
        if (hint != null) out += M(hint) else if (b.startsWith(a.take(2)) && kotlin.math.abs(a.length - b.length) <= 2) out += M("Çok yakındın, harflere dikkat et.|Very close, check the letters.|Sehr knapp, achte auf die Buchstaben.")
    }
    val toks = words(ku ?: want).toSet(); val own = Course.word[ku ?: want]?.unit
    val tip = Course.units.sortedBy { it.id != own }.firstNotNullOfOrNull { u -> u.tips.firstOrNull { (k, _) -> words(k).any { it in toks } } }
    return if (out.isEmpty() && tip == null) null else Why(out, tip)
}
/** For a correct sentence: a grammar tip from its own unit that shares words with it. */
fun unitTipFor(sentence: String): Pair<String, String>? {
    val u = Course.units.firstOrNull { x -> x.sents.any { it.ku == sentence } } ?: return null; val toks = words(sentence).toSet()
    return u.tips.firstOrNull { (k, _) -> words(k).let { w -> w.isNotEmpty() && w.count { it in toks } >= minOf(2, w.size) } }
}

/** Splits a sentence into chunks with their meaning, preferring the longest known phrase (up to three words). */
fun segment(text: String): List<Pair<String, String?>> {
    val strip = Regex("[.,!?;:«»\"“”()¿¡…]"); fun clean(s: String) = s.lowercase(Locale.ROOT).replace(strip, "").replace(APOS, "'").trim()
    val g = gloss(::clean); val toks = text.split(WS).filter { it.isNotEmpty() }; val out = ArrayList<Pair<String, String?>>(); var i = 0
    while (i < toks.size) {
        val n = (minOf(3, toks.size - i) downTo 1).firstOrNull { clean(toks.subList(i, i + it).joinToString(" ")) in g }
        val chunk = toks.subList(i, i + (n ?: 1)).joinToString(" ")
        out += chunk to (g[clean(chunk)] ?: if (Course.foreign) g[clean(chunk).replace(Regex("(s|es|ed|ing|'s)$"), "")] else null); i += n ?: 1
    }
    return out.map { it.first to it.second?.let(::M) }
}
private var glossRev = -1; private var glossMap: Map<String, String> = emptyMap()
private fun gloss(clean: (String) -> String): Map<String, String> { if (glossRev != Course.rev) { glossMap = Course.word.values.associate { clean(it.ku) to it.m }; glossRev = Course.rev }; return glossMap }
