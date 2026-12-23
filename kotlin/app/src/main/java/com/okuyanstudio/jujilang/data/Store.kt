package com.okuyanstudio.jujilang.data

import android.annotation.SuppressLint
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.*
import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import java.io.File
import java.time.LocalDate
import java.time.temporal.ChronoUnit

const val MAXH = 5
const val HEART_MS = 30 * 60 * 1000L
const val DAY_MS = 86_400_000L

/* The saved state keeps the exact shape of the web/React Native app ("kew:v3"), so progress and cloud backups move between the two. */
@Serializable data class WordStat(val s: Int = 0, val t: Long = 0, val seen: Int = 0, val x: Int = 0)
@Serializable data class Daily(val date: String? = null, val xp: Int = 0, val lessons: Int = 0, val bestCombo: Int = 0, val claimed: List<String> = emptyList())
@Serializable data class Stats(val perfect: Int = 0, val stories: Int = 0, val lessons: Int = 0, val jumps: Int = 0)
@Serializable data class Sets(val sfx: Boolean = true, val voice: Boolean = true, val rate: Float = 1f, val speak: Boolean = true)
@Serializable data class Prog(val done: Map<String, Boolean> = emptyMap(), val words: Map<String, WordStat> = emptyMap(), val mistakes: List<String> = emptyList(), val msents: List<String> = emptyList(), val level: Int = 0)
@Serializable data class Remind(val on: Boolean = false, val h: Int = 19, val m: Int = 0)
@Serializable data class Fun(val chal: String? = null, val claimed: String? = null, val cs: Int = 0, val chalLast: String? = null, val best: Map<String, Int> = emptyMap(), val scenes: Map<String, Int> = emptyMap(), val ends: Map<String, List<String>> = emptyMap(), val back: String? = null)
@Serializable data class LeagueId(val secret: String, val nick: String)
@OptIn(ExperimentalSerializationApi::class)
@Serializable data class State(
    @EncodeDefault val v: Int = 3, val onboard: Boolean = false, val lang: String? = null, val level: Int = 0, val goal: Int = 20, val xp: Int = 0, val gems: Int = 120,
    val hearts: Int = MAXH, val heartAt: Long = System.currentTimeMillis(), val streak: Int = 0, val last: String? = null, val freeze: Int = 0, val best: Int = 0,
    val done: Map<String, Boolean> = emptyMap(), val words: Map<String, WordStat> = emptyMap(), val mistakes: List<String> = emptyList(), val msents: List<String> = emptyList(),
    val xpLog: Map<String, Int> = emptyMap(), val daily: Daily = Daily(), val stats: Stats = Stats(), val set: Sets = Sets(), val speakPause: Long = 0,
    val course: String = "kmr", val saved: Map<String, Prog> = emptyMap(), val ckbScript: String? = null, val pods: Map<String, Long> = emptyMap(), val podLvl: Map<String, String> = emptyMap(),
    val culture: Map<String, Long>? = null, val remind: Remind? = null, val legend: Map<String, Long> = emptyMap(), val lg: LeagueId? = null, val lgCache: JsonElement? = null, val tips: Map<String, Boolean> = emptyMap(),
    val why: String? = null, val plus: JsonElement? = null, val backup: JsonElement? = null, val `fun`: Fun = Fun(), val outfit: String? = null, val owned: List<String> = emptyList(),
    val boostUntil: Long = 0, val infUntil: Long = 0, val promo: List<String> = emptyList(),
    /** Words saved from podcasts (all courses) and the daily review. */ val mine: List<MyWord> = emptyList(), val rev: Rev? = null,
)

fun today(): String = LocalDate.now().toString()
fun dayAdd(d: String, n: Int): String = LocalDate.parse(d).plusDays(n.toLong()).toString()
fun daysBetween(a: String, b: String): Int = ChronoUnit.DAYS.between(LocalDate.parse(a), LocalDate.parse(b)).toInt()

@SuppressLint("StaticFieldLeak") // application context only
object Quling {
    val json = Json { ignoreUnknownKeys = true; coerceInputValues = true; encodeDefaults = true; explicitNulls = false; isLenient = true }
    lateinit var ctx: Context; private set
    var s by mutableStateOf(State()); private set
    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO.limitedParallelism(1)); private var saving: Job? = null
    private val file get() = File(ctx.filesDir, "state.json")

    fun init(c: Context) {
        ctx = c.applicationContext
        val raw = runCatching { file.takeIf { it.exists() }?.readText() ?: fromReactNative(ctx) }.getOrNull()
        s = raw?.let { runCatching { json.decodeFromString<State>(it) }.getOrNull() } ?: State()
        Strings.load(ctx); Course.load(ctx, s.course, s.ckbScript ?: "both"); Course.addMine(s.mine); tick()
    }
    /** First start after updating from the React Native app: take over its progress. */
    private fun fromReactNative(c: Context): String? {
        val db = c.getDatabasePath("RKStorage"); if (!db.exists()) return null
        return SQLiteDatabase.openDatabase(db.path, null, SQLiteDatabase.OPEN_READWRITE).use { d -> d.rawQuery("SELECT value FROM catalystLocalStorage WHERE key = ?", arrayOf("kew:v3")).use { if (it.moveToFirst()) it.getString(0) else null } }
    }
    fun update(f: (State) -> State) {
        s = f(s); saving?.cancel(); val snap = s
        saving = io.launch { delay(250); write(snap) }
    }
    /** Write at once (app going to the background). */
    fun flush() { val snap = s; saving?.cancel(); io.launch { write(snap) } }
    private fun write(x: State) { runCatching { val tmp = File(ctx.filesDir, "state.tmp"); tmp.writeText(json.encodeToString(State.serializer(), x)); tmp.renameTo(file) } }
    fun replace(x: State) { s = x; Course.load(ctx, x.course, x.ckbScript ?: "both"); Course.addMine(s.mine); update { it } }
    fun reset() { val lang = s.lang; replace(State(lang = lang)) }

    fun switchCourse(id: String) {
        if (s.course == id) return
        update { x ->
            val p = x.saved[id] ?: Prog()
            x.copy(saved = x.saved - id + (x.course to Prog(x.done, x.words, x.mistakes, x.msents, x.level)), done = p.done, words = p.words, mistakes = p.mistakes, msents = p.msents, level = p.level, course = id)
        }
        Course.load(ctx, id, s.ckbScript ?: "both"); Course.addMine(s.mine)
    }
    /** Change the Soranî alphabet. Progress is keyed by the shown text, so it is re-keyed between Arabic and Latin. */
    fun setScript(m: String) {
        val was = s.ckbScript ?: "both"; val toLat = m == "lat" && was != "lat"; val toAr = m != "lat" && was == "lat"
        if (s.course != "ckb") return update { it.copy(ckbScript = m) }
        val f: (String) -> String = { k -> (if (toLat) Course.lat[k] else if (toAr) Course.arb[k] else null) ?: k }
        update { x -> x.copy(ckbScript = m, words = x.words.mapKeys { f(it.key) }, mistakes = x.mistakes.map(f), msents = x.msents.map(f)) }
        Course.load(ctx, "ckb", m); Course.addMine(s.mine)
    }

    /** Refill hearts, roll the day, spend streak freezes. Returns the streak a freeze has just saved, if any. */
    fun tick(now: Long = System.currentTimeMillis()): Int? {
        var frozen: Int? = null
        update { x0 ->
            var x = x0
            x = if (x.hearts < MAXH) { val n = ((now - x.heartAt) / HEART_MS).toInt(); if (n > 0) x.copy(hearts = minOf(MAXH, x.hearts + n), heartAt = x.heartAt + n * HEART_MS) else x } else x.copy(heartAt = now)
            val td = today(); if (x.daily.date != td) x = x.copy(daily = Daily(td))
            val last = x.last
            if (last != null && last < dayAdd(td, -1)) {
                val gap = daysBetween(last, td) - 1
                x = if (gap <= x.freeze && x.streak > 0) { frozen = x.streak; x.copy(freeze = x.freeze - gap, last = dayAdd(td, -1)) } else x.copy(streak = 0)
            }
            x
        }
        return frozen
    }
    /** Adds XP (doubled by the shop potion); true when this extended the streak. */
    fun addXP(n0: Int): Boolean {
        val n = if (s.boostUntil > System.currentTimeMillis()) n0 * 2 else n0; val td = today(); val up = s.last != td
        update { x ->
            val streak = if (!up) x.streak else if (x.last == dayAdd(td, -1)) x.streak + 1 else 1
            x.copy(xp = x.xp + n, daily = x.daily.copy(xp = x.daily.xp + n), xpLog = x.xpLog + (td to (x.xpLog[td] ?: 0) + n), streak = streak, last = td, best = maxOf(x.best, streak))
        }
        return up
    }
    fun firstOpen(x: State = s) = Course.nodes.firstOrNull { x.done[it.id] != true }
    fun unlocked(n: Node, x: State = s) = n.index == 0 || x.done[Course.nodes[n.index - 1].id] == true
    fun learned(x: State = s) = x.words.keys.filter { it in Course.word }
    fun strength(ku: String, x: State = s): Int { val w = x.words[ku] ?: return 0; return (w.s - ((System.currentTimeMillis() - w.t) / DAY_MS / 4).toInt()).coerceIn(0, 4) }
    private val IV = longArrayOf(0, 1, 3, 7, 16)
    /** ≥ 1 means the word should be reviewed now. */
    fun due(ku: String, x: State = s): Double { val w = x.words[ku] ?: return 0.0; val iv = (IV[w.s.coerceIn(0, 4)] * DAY_MS).takeIf { it > 0 } ?: (4 * 3_600_000L); return (System.currentTimeMillis() - w.t).toDouble() / iv }
    /** How much a word needs review, weighted up for words the learner keeps missing. */
    fun need(ku: String, x: State = s) = due(ku, x) * (1 + 0.5 * minOf(4, x.words[ku]?.x ?: 0))
    fun markWord(ku: String, ok: Boolean) {
        if (ku !in Course.word) return
        update { st -> val w = st.words[ku] ?: WordStat(); val x = w.x + if (ok) 0 else 1; st.copy(words = st.words + (ku to WordStat(if (ok) minOf(4, w.s + 1) else maxOf(0, w.s - if (x >= 3) 2 else 1), System.currentTimeMillis(), w.seen + 1, x))) }
    }
    fun markSent(ku: String, ok: Boolean) = update { if (ok) it.copy(msents = it.msents - ku) else if (ku in it.msents) it else it.copy(msents = (it.msents + ku).takeLast(30)) }
    fun pct(unit: String, x: State = s): Float { val ns = Course.nodesOf[unit].orEmpty(); return if (ns.isEmpty()) 0f else ns.count { x.done[it.id] == true } / ns.size.toFloat() }
}
