package com.okuyanstudio.jujilang.data

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.SoundPool
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.text.Normalizer
import java.util.Locale

/** Recorded voices, device voice for the foreign-language courses, short effects and haptics. */
@SuppressLint("StaticFieldLeak") // application context only
object Sound {
    private lateinit var ctx: Context
    private lateinit var maps: JsonObject
    private var player: MediaPlayer? = null
    private var pool: SoundPool? = null; private val fx = HashMap<String, Int>()
    private var tts: TextToSpeech? = null; private var ttsReady = false; private var ttsEnd: (() -> Unit)? = null
    private val media = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()

    /** [live] false (tests) loads only the tables: no players are created. */
    fun init(c: Context, live: Boolean = true) {
        ctx = c.applicationContext; maps = Course.read(ctx, "audio.json").jsonObject
        if (!live) return
        pool = SoundPool.Builder().setMaxStreams(3).setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).build()).build().also { p ->
            for (n in listOf("ok", "bad", "combo", "win", "chest", "fire")) runCatching { ctx.assets.openFd("sfx/$n.mp3").use { fx[n] = p.load(it, 1) } }
        }
        tts = TextToSpeech(ctx) { ttsReady = it == TextToSpeech.SUCCESS }
        tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            private fun end() { val f = ttsEnd; ttsEnd = null; if (f != null) android.os.Handler(ctx.mainLooper).post(f) }
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) = end()
            @Deprecated("Deprecated in Java") override fun onError(id: String?) = end()
        })
    }

    private val PUNCT = Regex("[.,!?;:…«»]+"); private val FORMULA = Regex("[+→=]|(^|[\\s,/])-\\p{L}|\\p{L}-($|[\\s,/])")
    /** Grammar formulas ("di- + kök + -im") are notation: never voiced. */
    fun isFormula(t: String) = FORMULA.containsMatchIn(t)
    private fun key(s: String) = Normalizer.normalize(s, Normalizer.Form.NFC).trim()
    private fun get(map: String, k: String) = maps[map]?.jsonObject?.get(k)?.jsonPrimitive?.content
    /** Asset path of the recording for a text, or null. */
    fun clip(text: String, who: String? = null): String? {
        val k = key(text); val k2 = key(text.replace(PUNCT, "")); val low = k2.lowercase(Locale.ROOT)
        return when {
            Course.id == "eng" -> who?.let { get("AUDIO_EN_STORY", "$it|$k") } ?: get("AUDIO_EN", k) ?: get("AUDIO_EN", k2) ?: get("AUDIO_EN", low)
            Course.id == "deu" -> who?.let { get("AUDIO_DE_STORY", "$it|$k") } ?: get("AUDIO_DE", k) ?: get("AUDIO_DE", k2) ?: get("AUDIO_DE", low)
            Course.foreign -> null
            else -> get("AUDIO", k) ?: get("AUDIO", k2) ?: get("AUDIO", low)
        }
    }
    fun has(text: String) = if (Course.foreign) text.isNotEmpty() else clip(text) != null
    val clips get() = maps["AUDIO"]?.jsonObject?.size ?: 0

    fun speak(text: String, slow: Boolean = false, who: String? = null, onEnd: (() -> Unit)? = null): Boolean {
        val set = Quling.s.set; if (!set.voice || text.isBlank() || isFormula(text) || !::ctx.isInitialized) return false
        val file = clip(text, who); stop()
        if (file == null) {
            val e = tts; if (!Course.foreign || e == null || !ttsReady) return false
            e.language = Locale.forLanguageTag(Course.info.tts!!); e.setSpeechRate(if (slow) 0.62f else 0.92f * set.rate); ttsEnd = onEnd
            return e.speak(text, TextToSpeech.QUEUE_FLUSH, null, "q") == TextToSpeech.SUCCESS
        }
        if (pool == null) return false
        return runCatching {
            player = MediaPlayer().apply {
                setAudioAttributes(media); ctx.assets.openFd(file).use { setDataSource(it.fileDescriptor, it.startOffset, it.length) }
                setOnPreparedListener { m -> if (m === player) { m.start(); runCatching { m.playbackParams = m.playbackParams.setSpeed(if (slow) 0.72f else set.rate) } } }
                setOnCompletionListener { m -> if (m === player) { player = null; m.release(); onEnd?.invoke() } }
                prepareAsync()
            }
        }.isSuccess
    }
    fun stop() { player?.let { p -> player = null; runCatching { p.release() } }; ttsEnd = null; if (ttsReady) tts?.stop() }

    /** "tap" is haptic only: taps happen too often for a sound to stay pleasant. */
    fun sfx(name: String) { buzz(if (name == "tap") 8 else if (name == "bad") 45 else 18, name == "win" || name == "chest"); if (Quling.s.set.sfx) fx[name]?.let { pool?.play(it, .6f, .6f, 1, 0, 1f) } }
    private fun buzz(ms: Long, double: Boolean) {
        if (pool == null) return
        @Suppress("DEPRECATION") val v = ctx.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return; if (!v.hasVibrator()) return
        val p = if (double) longArrayOf(0, 18, 70, 26) else longArrayOf(0, ms)
        runCatching { if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(p, -1)) else @Suppress("DEPRECATION") v.vibrate(p, -1) }
    }
}
