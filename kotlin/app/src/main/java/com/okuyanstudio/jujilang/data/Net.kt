package com.okuyanstudio.jujilang.data

import android.annotation.SuppressLint
import android.media.MediaRecorder
import android.os.Build
import androidx.compose.runtime.snapshotFlow
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.*
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.SecureRandom
import java.text.Normalizer
import java.time.Instant
import java.time.ZoneOffset
import java.util.Locale

private const val FN = "https://ppntnfpiqsynzenwiiha.supabase.co/functions/v1"
object Net {
    fun open(url: String, ms: Int = 15000) = (URL(url).openConnection() as HttpURLConnection).apply { connectTimeout = ms; readTimeout = ms }
    suspend fun get(url: String): String? = withContext(Dispatchers.IO) { runCatching { open(url).let { c -> try { if (c.responseCode == 200) c.inputStream.bufferedReader().readText() else null } finally { c.disconnect() } } }.getOrNull() }
    /** Calls one of the app's own functions. Null when offline. */
    suspend fun call(fn: String, body: JsonObject): JsonObject? = withContext(Dispatchers.IO) {
        runCatching {
            open("$FN/$fn").let { c -> try {
                c.requestMethod = "POST"; c.doOutput = true; c.setRequestProperty("content-type", "application/json"); c.setRequestProperty("x-juji-app", "juji-app-1"); c.outputStream.use { it.write(body.toString().toByteArray()) }
                val raw = (if (c.responseCode < 400) c.inputStream else c.errorStream)?.bufferedReader()?.readText().orEmpty()
                runCatching { Json.parseToJsonElement(raw).jsonObject }.getOrElse { buildJsonObject { put("error", "bad response") } }
            } finally { c.disconnect() } }
        }.getOrNull()
    }
}
private fun JsonObject.str(k: String) = (this[k] as? JsonPrimitive)?.contentOrNull

/* ---------- cloud backup: a 12-character code, no account ---------- */
object Backup {
    private const val ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    private val obj get() = Quling.s.backup as? JsonObject
    val code get() = obj?.str("code"); val auto get() = (obj?.get("auto") as? JsonPrimitive)?.booleanOrNull ?: false; val at get() = (obj?.get("at") as? JsonPrimitive)?.longOrNull
    fun clean(c: String) = c.uppercase(Locale.ROOT).filter { it in 'A'..'Z' || it in '0'..'9' }
    fun show(c: String) = clean(c).chunked(4).joinToString("-")
    private fun put(code: String, auto: Boolean, at: Long?) = Quling.update { it.copy(backup = buildJsonObject { put("code", code); put("auto", auto); if (at != null) put("at", at) }) }
    private val lock = kotlinx.coroutines.sync.Mutex()
    /** Null on success, otherwise an error key. */
    suspend fun now(): String? {
        if (!lock.tryLock()) return null
        try {
            val c = code ?: SecureRandom().let { r -> (1..12).map { ABC[r.nextInt(ABC.length)] }.joinToString("") }
            if (code == null) put(c, true, null)
            val data = JsonObject(Quling.json.encodeToJsonElement(State.serializer(), Quling.s).jsonObject - "lgCache" - "backup")
            val r = Net.call("juji-backup", buildJsonObject { put("op", "save"); put("code", c); put("data", data) }) ?: return "net"
            if (r["ok"] == null) return r.str("error") ?: "error"
            put(c, auto, (r["at"] as? JsonPrimitive)?.longOrNull ?: System.currentTimeMillis()); return null
        } finally { lock.unlock() }
    }
    /** Replaces this phone's progress with the one saved under the code. */
    suspend fun restore(raw: String): String? {
        val c = clean(raw); if (c.length != 12) return "bad code"
        val r = Net.call("juji-backup", buildJsonObject { put("op", "load"); put("code", c) }) ?: return "net"
        val d = r["data"] as? JsonObject ?: return r.str("error") ?: "error"
        val s = runCatching { Quling.json.decodeFromJsonElement(State.serializer(), d) }.getOrNull() ?: return "error"
        Quling.replace(s.copy(onboard = true)); put(c, true, (r["at"] as? JsonPrimitive)?.longOrNull); Quling.tick(); return null
    }
    suspend fun setAuto(on: Boolean) { val c = code ?: return; put(c, on, at); if (on) now() }
}

/* ---------- weekly league and friends (opt-in) ---------- */
@Serializable data class LeagueRow(val nick: String = "", val xp: Int = 0, val streak: Int = 0, val me: Boolean = false)
@Serializable data class Friend(val code: String, val nick: String = "", val xp: Int = 0, val streak: Int = 0, val course: String = "kmr")
@Serializable data class LeagueState(val nick: String = "", val code: String = "", val tier: Int = 0, val result: Int = 0, val week: String = "", val ends: Long = 0, val group: List<LeagueRow> = emptyList(), val friends: List<Friend> = emptyList()) { val rank get() = group.indexOfFirst { it.me } + 1 }
data class Tier(val ku: String, val m: String, val c: Long)
object League {
    val TIERS = listOf(Tier("Tov", "Tohum|Seed|Samen", 0xFF9C7A54), Tier("Şitil", "Fide|Sapling|Setzling", 0xFF6E9A4A), Tier("Kulîlk", "Çiçek|Flower|Blume", 0xFFD9739B), Tier("Gul", "Gül|Rose|Rose", 0xFFC23B4E), Tier("Hinar", "Nar|Pomegranate|Granatapfel", 0xFFA8243A),
        Tier("Berû", "Meşe|Oak|Eiche", 0xFF5C7A2E), Tier("Zinar", "Kaya|Rock|Fels", 0xFF6F7680), Tier("Çiya", "Dağ|Mountain|Berg", 0xFF3F6E8C), Tier("Ezman", "Gökyüzü|Sky|Himmel", 0xFF3A7BD5), Tier("Stêrk", "Yıldız|Star|Stern", 0xFFD9A21B))
    fun promote(n: Int) = minOf(7, (n + 2) / 3); fun demote(n: Int, tier: Int) = if (tier > 0 && n >= 10) 5 else 0
    fun state(s: State = Quling.s) = s.lgCache?.let { runCatching { Quling.json.decodeFromJsonElement(LeagueState.serializer(), it) }.getOrNull() }
    /** XP since Monday, Türkiye time (like the server). */
    fun weekXP(): Int { val d = Instant.now().atOffset(ZoneOffset.ofHours(3)).toLocalDate(); val mon = d.minusDays(d.dayOfWeek.value - 1L).toString(); return Quling.s.xpLog.filterKeys { it >= mon }.values.sum() }
    private var last = 0L
    private fun me(op: String, secret: String, vararg more: Pair<String, String>) = buildJsonObject { put("op", op); put("secret", secret); put("xp", weekXP()); put("streak", Quling.s.streak); put("course", Quling.s.course); more.forEach { put(it.first, it.second) } }
    private fun take(r: JsonObject?): String? { if (r == null) return "net"; if ("group" !in r) return r.str("error") ?: "error"; Quling.update { it.copy(lgCache = r) }; return null }
    suspend fun join(nick: String): String? {
        val secret = Quling.s.lg?.secret ?: ByteArray(24).also { SecureRandom().nextBytes(it) }.joinToString("") { "%02x".format(it) } + System.currentTimeMillis().toString(36)
        return take(Net.call("juji-league", me("join", secret, "nick" to nick))).also { if (it == null) Quling.update { s -> s.copy(lg = LeagueId(secret, nick)) } }
    }
    suspend fun sync(force: Boolean = false): String? {
        val id = Quling.s.lg ?: return null; if (!force && System.currentTimeMillis() - last < 20_000) return null; last = System.currentTimeMillis()
        return take(Net.call("juji-league", me("sync", id.secret))).also { if (it == "not joined") Quling.update { s -> s.copy(lg = null, lgCache = null) } }
    }
    suspend fun friend(code: String, add: Boolean): String? { val id = Quling.s.lg ?: return "not joined"; return take(Net.call("juji-league", me(if (add) "friend" else "unfriend", id.secret, "code" to code))) }
    suspend fun leave(): Boolean { val id = Quling.s.lg ?: return true; val r = Net.call("juji-league", me("leave", id.secret)) ?: return false; val ok = "ok" in r || r.str("error") == "not joined"; if (ok) Quling.update { it.copy(lg = null, lgCache = null) }; return ok }
}

/** League after XP changes, backup two minutes after progress changes. */
@OptIn(FlowPreview::class)
fun CoroutineScope.startSync() {
    launch { snapshotFlow { Quling.s.xp }.drop(1).debounce(4000).collect { League.sync(true) } }
    launch { snapshotFlow { Quling.s.let { listOf(it.xp, it.done.size, it.words.size, it.course, it.streak) } }.drop(1).debounce(120_000).collect { if (Backup.auto) Backup.now() } }
}

/* ---------- speaking: record a short clip, compare what the recogniser heard ---------- */
object Speech {
    const val PASS = 0.75
    private var rec: MediaRecorder? = null; private val file get() = File(Quling.ctx.cacheDir, "say.m4a")
    @SuppressLint("MissingPermission") // the exercise asks for the microphone before calling this
    fun start(): Boolean = runCatching {
        rec = (if (Build.VERSION.SDK_INT >= 31) MediaRecorder(Quling.ctx) else @Suppress("DEPRECATION") MediaRecorder()).apply {
            setAudioSource(MediaRecorder.AudioSource.MIC); setOutputFormat(MediaRecorder.OutputFormat.MPEG_4); setAudioEncoder(MediaRecorder.AudioEncoder.AAC); setAudioSamplingRate(16000); setAudioEncodingBitRate(32000); setAudioChannels(1); setOutputFile(file.path); prepare(); start()
        }
    }.onFailure { cancel() }.isSuccess
    fun cancel() { rec?.let { runCatching { it.release() } }; rec = null }
    fun stop(): Boolean { val r = rec ?: return false; rec = null; return runCatching { r.stop() }.isSuccess.also { r.release() } }
    /** Text heard; "" when nothing was understood; null when offline. */
    suspend fun recognize(): String? = withContext(Dispatchers.IO) {
        val b = "quling${System.nanoTime()}"; runCatching {
            Net.open("$FN/juji-stt", 20000).let { c -> try {
                c.requestMethod = "POST"; c.doOutput = true; c.setRequestProperty("x-juji-app", "juji-app-1"); c.setRequestProperty("content-type", "multipart/form-data; boundary=$b")
                c.outputStream.use { o ->
                    o.write("--$b\r\nContent-Disposition: form-data; name=\"dialect\"\r\n\r\n${if (Course.id == "ckb") "sorani" else "kurmanji"}\r\n--$b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"say.m4a\"\r\nContent-Type: audio/mp4\r\n\r\n".toByteArray())
                    file.inputStream().use { it.copyTo(o) }; o.write("\r\n--$b--\r\n".toByteArray())
                }
                if (c.responseCode !in 200..299) "" else Json.parseToJsonElement(c.inputStream.bufferedReader().readText()).jsonObject.str("text")?.trim().orEmpty()
            } finally { c.disconnect() } }
        }.getOrNull()
    }
    private val FOLD = mapOf('ê' to 'e', 'î' to 'i', 'û' to 'u', 'ç' to 'c', 'ş' to 's', 'â' to 'a', 'é' to 'e', 'ı' to 'i', 'ğ' to 'g', 'ö' to 'o', 'ü' to 'u', 'ي' to 'ی', 'ك' to 'ک', 'ة' to 'ە')
    fun fold(s: String) = Normalizer.normalize(s, Normalizer.Form.NFC).lowercase(Locale.ENGLISH).replace(Regex("[\u064B-\u0652\u200C\u200D\u0640]"), "").replace(Regex("[،؟؛.,!?¿;:'’\"“”«»…\\-–—()]"), " ").map { FOLD[it] ?: it }.joinToString("").replace(Regex("\\s+"), " ").trim()
    /** 0..1: how close the heard text is, forgiving accents and a little recogniser noise. */
    fun closeness(heard: String, target: String): Double {
        val h = fold(heard); val t = fold(target); if (t.isEmpty()) return 0.0
        val hw = h.split(" "); val tw = t.split(" ")
        return maxOf(1 - lev(h, t).toDouble() / t.length, tw.count { w -> hw.any { lev(it, w) <= if (w.length > 5) 2 else if (w.length > 2) 1 else 0 } }.toDouble() / tw.size)
    }
}
