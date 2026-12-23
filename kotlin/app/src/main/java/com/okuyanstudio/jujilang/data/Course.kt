package com.okuyanstudio.jujilang.data

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import kotlinx.serialization.json.*

/** Text fields in the content are "Turkish|English|German"; [M] picks the learner's language. */
data class Word(val ku: String, val m: String, val pic: String? = null, val unit: String = "")
data class Sent(val ku: String, val m: String)
data class Question(val q: String, val options: List<String>)
data class StoryLine(val who: String, val ku: String, val m: String, val q: Question?)
data class Story(val title: String, val lines: List<StoryLine>)
data class CUnit(val id: String, val ku: String, val col: String, val name: String, val words: List<Word>, val sents: List<Sent>, val tips: List<Pair<String, String>>, val note: String?, val story: Story?, val si: Int, val index: Int)
data class Section(val lvl: String, val name: String, val units: List<CUnit>)
enum class Stop { LEARN, SENT, STORY, CHEST }
data class Node(val id: String, val unit: CUnit, val type: Stop, val range: IntRange = 0..-1, val k: Int = 0, val index: Int = 0)
data class CourseInfo(val id: String, val name: String, val sub: String, val beta: Boolean = false, val turkishOnly: Boolean = false, val tts: String? = null, val hi: String = "Silav, tu çawa yî?")

/** The active course. [load] swaps every table at once; screens re-read them because [rev] is Compose state. */
object Course {
    val ALL = listOf(
        CourseInfo("kmr", "Kurmancî", "Kürtçe (Kurmancî)|Kurdish (Kurmanji)|Kurdisch (Kurmancî)"),
        CourseInfo("zza", "Kirmanckî", "Zazaca (Kirmanckî)|Zazaki (Kirmanckî)|Zazaki (Kirmanckî)", beta = true),
        CourseInfo("ckb", "Soranî", "Kürtçe (Soranî)|Kurdish (Sorani)|Kurdisch (Soranî)", beta = true),
        CourseInfo("eng", "English", "İngilizce|English|Englisch", beta = true, turkishOnly = true, tts = "en-US", hi = "Hello, how are you?"),
        CourseInfo("deu", "Deutsch", "Almanca|German|Deutsch", beta = true, turkishOnly = true, tts = "de-DE", hi = "Hallo, wie geht es dir?"),
    )
    fun offered(lang: String?) = ALL.filter { !it.turkishOnly || (lang ?: "tr") == "tr" }

    var rev by mutableIntStateOf(0); private set
    var id = "kmr"; private set
    /** How Soranî is written: "ar", "lat" or "both" (Arabic large, Latin underneath). */
    var script = "both"; private set
    val info get() = ALL.first { it.id == id }
    val foreign get() = info.tts != null
    val rtl get() = id == "ckb" && script != "lat"

    var sections: List<Section> = emptyList(); private set
    var units: List<CUnit> = emptyList(); private set
    var unit: Map<String, CUnit> = emptyMap(); private set
    var nodes: List<Node> = emptyList(); private set
    var node: Map<String, Node> = emptyMap(); private set
    var nodesOf: Map<String, List<Node>> = emptyMap(); private set
    var allWords: List<Word> = emptyList(); private set
    var word: Map<String, Word> = emptyMap(); private set
    var sayings: List<Sent> = emptyList(); private set
    var levels: List<String> = emptyList(); private set
    var people: List<String> = emptyList(); private set
    var lat: Map<String, String> = emptyMap(); private set
    var arb: Map<String, String> = emptyMap(); private set

    fun level(u: CUnit) = sections[u.si].lvl
    fun levelFirstUnit(l: String) = units.firstOrNull { level(it) == l }
    /** Soranî "both" mode: the Latin reading shown under Arabic-script text. */
    fun latin(text: String) = if (id == "ckb" && script == "both") lat[text] else null

    fun load(ctx: Context, course: String, scr: String = "both") {
        id = if (ALL.any { it.id == course }) course else "kmr"; script = scr
        val d = read(ctx, if (id == "kmr") "course.json" else "course_$id.json").jsonObject
        lat = d["LAT"]?.jsonObject?.mapValues { it.value.jsonPrimitive.content }.orEmpty().takeIf { id == "ckb" }.orEmpty()
        arb = lat.entries.associate { (a, l) -> l to a }
        val tr: (String) -> String = if (id == "ckb" && scr == "lat") { s -> lat[s] ?: s } else { s -> s }
        fun JsonElement.s() = tr(jsonPrimitive.content)
        fun JsonArray.str(i: Int) = getOrNull(i)?.takeIf { it is JsonPrimitive && it !is JsonNull }?.jsonPrimitive?.content?.let(tr)
        fun sents(a: JsonElement?) = a?.jsonArray.orEmpty().map { it.jsonArray.let { r -> Sent(r[0].s(), r[1].s()) } }
        var n = 0
        sections = d["SECTIONS"]!!.jsonArray.mapIndexed { si, e ->
            val sec = e.jsonObject
            Section(sec["lvl"]!!.s(), sec["name"]!!.s(), sec["units"]!!.jsonArray.map { ue ->
                val u = ue.jsonObject; val uid = u["id"]!!.jsonPrimitive.content
                CUnit(uid, u["ku"]!!.s(), u["col"]!!.jsonPrimitive.content, u["name"]!!.s(),
                    u["words"]!!.jsonArray.map { it.jsonArray.let { w -> Word(w[0].s(), w[1].s(), w.str(2), uid) } }, sents(u["sents"]), sents(u["tips"]).map { it.ku to it.m }, (u["note"] as? JsonPrimitive)?.contentOrNull,
                    u["story"]?.takeIf { it is JsonObject }?.jsonObject?.let { st -> Story(st["title"]!!.s(), st["lines"]!!.jsonArray.map { it.jsonArray.let { l -> StoryLine(l[0].s(), l[1].s(), l[2].s(), (l.getOrNull(3) as? JsonObject)?.let { q -> Question(q["q"]!!.s(), q["options"]!!.jsonArray.map { o -> o.s() }) }) } }) }, si, n++)
            })
        }
        units = sections.flatMap { it.units }; unit = units.associateBy { it.id }
        allWords = units.flatMap { it.words }; word = LinkedHashMap<String, Word>().apply { allWords.forEach { putIfAbsent(it.ku, it) } }
        nodes = units.flatMap(::stops).mapIndexed { i, x -> x.copy(index = i) }
        node = nodes.associateBy { it.id }; nodesOf = nodes.groupBy { it.unit.id }
        sayings = sents(d["SAYINGS"]); levels = sections.map { it.lvl }.distinct()
        val base = if (id == "kmr") emptySet() else read(ctx, "course.json").jsonObject["CHARS"]!!.jsonObject.keys
        people = (base + d["CHARS"]?.jsonObject?.keys.orEmpty()).filter { it != "Quling" && it != "Rovî" }
        rev++
    }

    /** How a saved word is written in the script on screen. */
    fun shown(w: MyWord) = if (script == "lat" && w.lat != null) w.lat else w.ku
    /** Adds words saved from podcasts to the active course (no unit: they are not part of the path). */
    fun addMine(l: List<MyWord>) {
        val mine = l.filter { it.c == id }; if (mine.isEmpty()) return
        if (id == "ckb") { val p = mine.mapNotNull { w -> w.lat?.let { w.ku to it } }; lat = p.toMap() + lat; arb = p.associate { (a, b) -> b to a } + arb }
        word = LinkedHashMap(word).apply { mine.forEach { w -> val k = shown(w); putIfAbsent(k, Word(k, w.m)) } }
    }
    fun dropMine(ku: String) { if (word[ku]?.unit == "") word = word - ku }

    /** Stops of a unit: words in groups of four (a last group of one joins the one before), sentences, story, chest. */
    private fun stops(u: CUnit): List<Node> {
        val chunks = u.words.indices.chunked(4).map { it.first()..it.last() }.toMutableList()
        if (chunks.size > 1 && chunks.last().count() < 2) { val l = chunks.removeAt(chunks.lastIndex); chunks[chunks.lastIndex] = chunks.last().first..l.last }
        return chunks.mapIndexed { k, r -> Node("${u.id}:l$k", u, Stop.LEARN, r, k + 1) } + Node("${u.id}:s", u, Stop.SENT) + listOfNotNull(u.story?.let { Node("${u.id}:st", u, Stop.STORY) }) + Node("${u.id}:c", u, Stop.CHEST)
    }

    private val files = HashMap<String, JsonElement>()
    internal fun read(ctx: Context, name: String): JsonElement = files.getOrPut(name) { ctx.assets.open(name).bufferedReader().use { Json.parseToJsonElement(it.readText()) } }
}
