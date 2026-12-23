package com.okuyanstudio.jujilang.data

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import java.io.File

@Serializable data class PodLine(val s: String, val t: String, val m: String, val lat: String? = null, val at: Double? = null)
@Serializable data class PodQuiz(val q: String, val o: List<String>, val a: Int)
@Serializable data class PodGap(val s: String, val a: String, val o: List<String>, val m: String)
@Serializable data class Episode(val id: String, val course: String, val lvl: String, val n: Int, val title: String, val titleLat: String? = null, val name: String, val sub: String, val audio: String? = null, val dur: Double? = null, val cover: String? = null,
    val lines: List<PodLine>, val words: List<JsonArray> = emptyList(), val quiz: List<PodQuiz> = emptyList(), val gram: List<PodGap> = emptyList()) {
    fun word(i: Int, k: Int) = words[i].getOrNull(k)?.jsonPrimitive?.contentOrNull
    fun shownTitle(script: String?) = if (script == "lat" && titleLat != null) titleLat else title
    /** Where line [i] ends: where the next one starts, or the end of the recording. */
    fun lineEnd(i: Int, dur: Double) = lines.drop(i + 1).firstNotNullOfOrNull { it.at } ?: maxOf(0.0, dur - .2)
    fun lineAt(sec: Double) = lines.indexOfLast { it.at != null && it.at <= sec }
}
@Serializable data class PodManifest(val version: Int, val episodes: List<Episode>)

/** Episodes ship with the app; a newer manifest from the web replaces them, so new episodes need no app update. */
object Podcasts {
    private const val REMOTE = "https://gaffarokuyan.github.io/kew/podcasts.json"
    var all by mutableStateOf<List<Episode>>(emptyList()); private set
    private var version = 0; private var asked = false
    private fun use(raw: String): Boolean { val m = Quling.json.decodeFromString<PodManifest>(raw); if (m.version <= version || m.episodes.isEmpty()) return false; version = m.version; all = m.episodes; return true }
    fun load(c: Context) { runCatching { use(c.assets.open("podcasts.json").bufferedReader().use { it.readText() }) } }
    suspend fun refresh() {
        if (asked) return; asked = true; val f = File(Quling.ctx.filesDir, "podcasts.json")
        withContext(Dispatchers.IO) { runCatching { if (f.exists()) f.readText() else null }.getOrNull() }?.let { runCatching { use(it) } }
        val raw = Net.get(REMOTE) ?: run { asked = false; return }
        if (runCatching { use(raw) }.getOrDefault(false)) withContext(Dispatchers.IO) { runCatching { f.writeText(raw) } }
    }
    fun of(course: String) = all.filter { it.course == course }.sortedWith(compareBy({ it.lvl }, { it.n }))
    fun byId(id: String) = all.firstOrNull { it.id == id }
    fun host(course: String) = when (course) { "eng" -> "Avesta"; "deu" -> "Dilan"; else -> "Quling" }
    fun clock(s: Double) = "%d:%02d".format((s / 60).toInt(), (s % 60).toInt())

    private fun file(e: Episode) = File(Quling.ctx.filesDir, "pod/${e.id}.mp3")
    fun saved(e: Episode) = file(e).takeIf { it.exists() }
    /** Keeps the episode on the phone for offline listening. */
    suspend fun download(e: Episode): Boolean = withContext(Dispatchers.IO) {
        val out = file(e); out.parentFile?.mkdirs(); val tmp = File(out.path + ".part")
        runCatching { Net.open(e.audio!!).let { c -> try { check(c.responseCode == 200); val n = c.contentLengthLong; c.inputStream.use { i -> tmp.outputStream().use { i.copyTo(it) } }; check(n <= 0 || tmp.length() == n) } finally { c.disconnect() } }; tmp.renameTo(out) }.getOrDefault(false).also { if (!it) tmp.delete() }
    }
}
