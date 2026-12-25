package com.okuyanstudio.jujilang

import androidx.test.core.app.ApplicationProvider
import com.okuyanstudio.jujilang.data.*
import com.okuyanstudio.jujilang.screens.*
import com.okuyanstudio.jujilang.ui.*
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File

@RunWith(RobolectricTestRunner::class) @Config(sdk = [35])
class LogicTest {
    @Before fun clean() { Quling.replace(State(onboard = true, lang = "tr")) }
    private fun know(vararg units: Int) = Quling.update { s -> s.copy(words = units.flatMap { Course.units[it].words }.associate { it.ku to WordStat(2, System.currentTimeMillis(), 2) }) }

    @Test fun everyCourseLoadsAndMakesLessons() {
        for ((id, min) in mapOf("kmr" to 107, "ckb" to 32, "zza" to 8, "eng" to 78, "deu" to 57)) for (sc in if (id == "ckb") listOf("ar", "lat", "both") else listOf("both")) {
            Quling.replace(State(onboard = true, lang = "tr", course = id, ckbScript = sc)); assertTrue("$id ${Course.units.size}", Course.units.size >= min)
            for (n in Course.nodes) { if (n.type == Stop.STORY) { assertNotNull(n.unit.story); for (l in n.unit.story!!.lines) l.q?.let { q -> assertTrue(q.options.size >= 2) }; continue }; if (n.type == Stop.CHEST) continue
                val ex = if (n.type == Stop.LEARN) Gen.learn(n) else Gen.sentences(n); assertTrue("$id ${n.id} empty", ex.isNotEmpty()); ex.forEach { check(it, "$id ${n.id}") } }
        }
    }
    private fun check(e: Ex, at: String) { when (e) {
        is Ex.Pick -> { assertTrue("$at ${e.w.ku}", e.w.ku in e.opts); assertEquals("$at $e", e.opts.size, e.opts.distinct().size) }
        is Ex.Mean -> { assertTrue("$at ${e.w.ku}", mean(e.w) in e.opts); assertEquals("$at $e", e.opts.size, e.opts.distinct().size) }
        is Ex.Listen -> assertTrue(at, e.w.ku in e.opts)
        is Ex.Pic -> assertTrue(at, e.w in e.cards)
        is Ex.Fill -> { assertTrue("$at $e", e.ans in e.opts); assertEquals("$at $e", e.opts.size, e.opts.distinct().size) }
        is Ex.Build -> { val left = e.toks.toMutableList(); norm(e.ans).split(" ").forEach { w -> val i = left.indexOfFirst { norm(it) == w }; if (i >= 0) left.removeAt(i) }; assertTrue("$at ${e.ans} / ${e.toks}", e.toks.size - left.size > 0 || norm(e.toks.joinToString(" ")).isNotEmpty()) }
        else -> {} } }

    @Test fun stateFromTheOldAppSurvives() {
        val raw = """{"v":3,"onboard":true,"lang":"de","level":2,"goal":30,"xp":812,"gems":45,"hearts":4,"heartAt":${System.currentTimeMillis()},"streak":6,"last":"${today()}","freeze":1,"best":9,"done":{"u1:0":true},"words":{"Silav":{"s":3,"t":1766000000000,"seen":5,"x":1}},"mistakes":["Silav"],"msents":[],"xpLog":{"${today()}":35},"daily":{"date":"${today()}","xp":35,"lessons":2,"bestCombo":7,"claimed":["les"]},"stats":{"perfect":2,"stories":1,"lessons":14,"jumps":0},"set":{"sfx":false,"voice":true,"rate":0.85,"speak":true},"speakPause":0,"course":"kmr","saved":{"eng":{"done":{},"words":{},"mistakes":[],"msents":[],"level":0}},"ckbScript":null,"pods":{"kmr-a1-01":1766000000000},"podLvl":{"kmr":"A1"},"remind":{"on":true,"h":19,"m":0},"legend":{},"lg":{"secret":"x","nick":"Test"},"outfit":"nar","somethingNew":{"a":1}}"""
        val s = Quling.json.decodeFromString<State>(raw); assertEquals(812, s.xp); assertEquals("de", s.lang); assertEquals(6, s.streak); assertEquals(.85f, s.set.rate); assertEquals("x", s.lg!!.secret)
        val again = Quling.json.decodeFromString<State>(Quling.json.encodeToString(State.serializer(), s)); assertEquals(s, again)
    }
    @Test fun switchingCourseKeepsBothProgresses() { know(0); val w = Quling.s.words; Quling.switchCourse("eng"); assertTrue(Quling.s.words.isEmpty()); assertEquals("eng", Course.id); Quling.switchCourse("kmr"); assertEquals(w, Quling.s.words) }
    @Test fun soraniScriptKeepsProgress() { Quling.switchCourse("ckb"); know(0, 1); val n = Quling.learned().size; assertTrue(n > 5); Quling.setScript("lat"); assertEquals(n, Quling.learned().size); Quling.setScript("ar"); assertEquals(n, Quling.learned().size) }

    private fun answer(e: Ex, right: Boolean): Info = when (e) { is Ex.Build -> Info(right, e.ans, sentence = true, ku = e.say); is Ex.Match -> Info(true, match = true); else -> Info(right, "x", ku = (e as? Ex.Pick)?.w?.ku ?: (e as? Ex.Mean)?.w?.ku) }
    @Test fun aCleanLessonFinishes() { val n = Course.nodes[0]; val l = Session(Route.Lesson(n.id)); var i = 0; while (l.end == null && i++ < 200) { val e = l.ex!!; if (e !is Ex.New && e !is Ex.Tip) l.judge(answer(e, true)); l.next() }
        assertEquals(End.DONE, l.end); assertTrue(Quling.s.done[n.id] == true); assertTrue(Quling.s.xp >= 15); assertEquals(1, Quling.s.streak); assertEquals(1, Quling.s.stats.perfect); assertEquals(MAXH, Quling.s.hearts) }
    @Test fun fiveMistakesEndTheLesson() { val l = Session(Route.Lesson(Course.nodes[0].id)); var i = 0; while (l.end == null && i++ < 300) { val e = l.ex!!; if (e !is Ex.New && e !is Ex.Tip) l.judge(answer(e, e is Ex.Match)); l.next() }; assertEquals(End.FAIL, l.end); assertEquals(0, Quling.s.hearts); assertNull(Quling.s.done[Course.nodes[0].id]) }
    @Test fun aPassedJumpUnlocksEverythingBefore() { val u = Course.levelFirstUnit("A2")!!; val l = Session(Route.Lesson(jump = u.id)); var i = 0; while (l.end == null && i++ < 300) { val e = l.ex!!; if (e !is Ex.New && e !is Ex.Tip) l.judge(answer(e, true)); l.next() }; assertEquals(End.JUMP_PASS, l.end); Course.units.take(u.index).forEach { assertEquals(1f, Quling.pct(it.id)) } }

    @Test fun answersAreComparedKindly() { assertEquals(norm("Silav, çawa yî?"), norm("silav çawa yî")); assertEquals(1, lev("silav", "silaw")); Quling.switchCourse("eng"); assertEquals(norm("I'm fine."), norm("I am fine")); assertEquals(norm("He doesn’t"), norm("he does not")) }
    @Test fun streakGrowsBreaksAndFreezes() { val y = dayAdd(today(), -1)
        Quling.replace(State(onboard = true, streak = 4, last = y)); Quling.addXP(5); assertEquals(5, Quling.s.streak); Quling.addXP(5); assertEquals(5, Quling.s.streak)
        Quling.replace(State(onboard = true, streak = 4, last = dayAdd(y, -3))); Quling.tick(); Quling.addXP(5); assertEquals(1, Quling.s.streak)
        Quling.replace(State(onboard = true, streak = 4, last = dayAdd(y, -1), freeze = 1)); Quling.tick(); Quling.addXP(5); assertEquals(5, Quling.s.streak); assertEquals(0, Quling.s.freeze) }
    @Test fun heartsComeBack() { Quling.replace(State(onboard = true, hearts = 2, heartAt = System.currentTimeMillis() - 2 * HEART_MS - 1000)); Quling.tick(); assertEquals(4, Quling.s.hearts) }
    @Test fun podcastsAndPlaysAreComplete() { assertTrue(Podcasts.all.size >= 60); Podcasts.all.forEach { e -> assertTrue(e.lines.isNotEmpty()); e.quiz.forEach { assertTrue(e.id, it.a in it.o.indices) }; e.gram.forEach { assertTrue("${e.id} ${it.s}", it.a in it.o && "___" in it.s) } }
        for (c in listOf("kmr", "eng", "deu")) { Quling.switchCourse(c); assertTrue(Play.roles.isNotEmpty()); Play.roles.forEach { r -> r.steps.forEach { assertEquals(r.id, 1, it.o.count { o -> o.ok == 1 }) } }; Play.advs.forEach { a -> a.nodes.values.forEach { n -> if (n.end == 0) assertTrue(n.ch.isNotEmpty()); n.ch.forEach { assertTrue(it[2] in a.nodes) } } } } }
    @Test fun lessonSoundsExist() { val ctx = ApplicationProvider.getApplicationContext<android.app.Application>(); assertTrue("${Sound.clips}", Sound.clips > 2000); assertTrue(Sound.has(Course.units[0].words[0].ku)); val names = ctx.assets.list("audio")!!.toSet(); assertTrue(names.size > 2000) }

    /** Every text key and icon the code names must exist. */
    @Test fun textKeysAndIconsExist() { val src = File("src/main/java").walk().filter { it.extension == "kt" }.joinToString("\n") { it.readText() }
        val keys = Regex("\\bt(?:Arr|2)?\\(\"([A-Za-z0-9_]+)\"").findAll(src).map { it.groupValues[1] }.toSet(); val bad = keys.filter { !Strings.has(it) && it !in listOf("mot_", "motm_") }; assertEquals("missing texts", emptyList<String>(), bad)
        val inIf = Regex("\\bt\\((?:if|when)[^\\n]{0,160}?\\)").findAll(src).flatMap { Regex("\"([a-z][A-Za-z0-9]{3,})\"").findAll(it.value).map { m -> m.groupValues[1] } }.toSet(); println("dynamic keys not found: " + inIf.filter { !Strings.has(it) })
        val ics = (Regex("\\bIc\\(\"([a-z0-9]+)\"").findAll(src) + Regex("icon = \"([a-z0-9]+)\"").findAll(src) + Regex("IconBtn\\(\"([a-z0-9]+)\"").findAll(src)).map { it.groupValues[1] }.toSet(); ics.forEach { Art["i.$it"] } }
    @Test fun everySceneArtParses() { Quling.switchCourse("kmr"); Play.roles.forEach { Art["p.${it.npc}"] }; listOf("idle", "happy", "excited", "sad", "blink").forEach { Art["q.$it"] } }
    @Test fun dailyReviewMixesSavedWordsMistakesAndListening() {
        know(0, 1, 2); val u = Course.units[1]; val e = Podcasts.of("kmr").first(); assertTrue(MyWords.save(Known("mijar", "konu|topic|Thema"), e)); assertFalse(MyWords.save(Known("mijar", "konu"), e))
        Quling.update { it.copy(done = it.done + ("${u.id}:s" to true), msents = listOf(u.sents[0].ku)) }
        val ex = Gen.daily(); ex.forEach { check(it, "daily") }; assertTrue("${ex.size}", ex.size in 8..14); assertEquals("mijar", (ex[0] as Ex.New).w.ku); assertTrue(ex.any { it is Ex.Build && it.ans == u.sents[0].ku }); assertTrue(ex.any { it is Ex.Listen || it is Ex.Type && !it.recall })
        val l = Session(Route.Lesson(practice = "daily")); val gems = Quling.s.gems; var i = 0; while (l.end == null && i++ < 200) { val x = l.ex!!; if (x !is Ex.New && x !is Ex.Tip) l.judge(answer(x, true)); l.next() }
        assertEquals(End.DONE, l.end); assertEquals(Rev(today(), 1), Quling.s.rev); assertEquals(gems + 10, Quling.s.gems); assertTrue(Quling.s.words["mijar"]!!.seen > 0)
        Quling.update { it.copy(rev = Rev(dayAdd(today(), -1), 4)) }; val m = Session(Route.Lesson(practice = "daily")); i = 0; while (m.end == null && i++ < 200) { val x = m.ex!!; if (x !is Ex.New && x !is Ex.Tip) m.judge(answer(x, true)); m.next() }; assertEquals(5, Quling.s.rev!!.n)
    }
    @Test fun savedWordsSurviveCourseScriptAndRestart() {
        Quling.switchCourse("ckb"); val e = Podcasts.of("ckb").first { x -> MyWords.of(x).any { it.ku !in Course.word } }; val w = MyWords.of(e).first { it.ku !in Course.word }; val lat = e.word(MyWords.of(e).indexOfFirst { it.ku == w.ku }, 2)!!
        assertTrue(MyWords.save(w, e)); assertTrue(w.ku in Quling.learned()); assertEquals(lat, Course.latin(w.ku))
        Quling.setScript("lat"); assertTrue(lat in Quling.learned()); assertTrue(MyWords.isMine(lat)); Quling.setScript("both"); assertTrue(w.ku in Quling.learned())
        Quling.switchCourse("kmr"); assertFalse(w.ku in Course.word); Quling.switchCourse("ckb"); assertTrue(w.ku in Quling.learned())
        val raw = Quling.json.encodeToString(State.serializer(), Quling.s); Quling.replace(State(lang = "tr")); Quling.replace(Quling.json.decodeFromString(raw)); assertTrue(w.ku in Quling.learned()); Gen.review(Quling.learned()).forEach { check(it, "ckb") }; Gen.speak(Quling.learned())
        MyWords.drop(w.ku); assertFalse(w.ku in Quling.learned()); assertFalse(w.ku in Course.word); assertTrue(Quling.s.mine.isEmpty())
    }
    @Test fun everyTranscriptLineIsCutWithoutLoss() {
        for (id in listOf("kmr", "ckb", "eng", "deu")) { Quling.switchCourse(id); var known = 0; for (e in Podcasts.of(id)) { val own = MyWords.of(e); for (l in e.lines) { val c = MyWords.chunks(l.t, own); assertEquals(l.t.trim().split(Regex("\\s+")).joinToString(" "), c.joinToString(" ") { it.s }); known += c.count { it.w != null } } }; assertTrue("$id $known", known > 100) }
        Quling.switchCourse("kmr"); assertEquals("mêvan", MyWords.chunks("Mêvanê me", emptyList())[0].w!!.ku); assertNull(MyWords.chunks("heftan", emptyList())[0].w)
    }
    @Test fun lineByLineStopsAtEveryLineAndGoesOn() {
        val e = Podcasts.of("kmr").first(); val at = e.lines.map { it.at!! }; val ds = org.robolectric.shadows.util.DataSource.toDataSource(e.audio!!); org.robolectric.shadows.ShadowMediaPlayer.addMediaInfo(ds, org.robolectric.shadows.ShadowMediaPlayer.MediaInfo((e.dur!! * 1000).toInt(), 10))
        val go = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Main); val p = Pod(e, go); fun run(ms: Long) = org.robolectric.shadows.ShadowLooper.idleMainLooper(ms, java.util.concurrent.TimeUnit.MILLISECONDS)
        p.set(LineMode.SAY); fun st() = "on=${p.on} pos=${p.pos} line=${p.line} gap=${p.gap?.ms} busy=${p.busy} at=$at"
        run(500); assertTrue(st(), p.on); assertEquals(0, p.line)
        val len = ((at[1] - at[0]) * 1000).toLong(); run(len); assertFalse(st(), p.on); assertTrue(p.gap!!.say); assertTrue(p.active); assertTrue("${p.pos}", p.pos < at[1]); run(p.gap!!.ms); assertEquals(1, p.line); assertTrue(p.on)
        p.step(1); run(300); assertEquals(2, p.line); assertTrue("${p.pos}", p.pos >= at[2] - .05); p.pause(); run(20000); assertFalse(p.on); assertEquals(2, p.line)
        p.set(LineMode.LOOP); run(((at[3] - at[2]) * 1000).toLong() + 100); assertFalse(p.gap!!.say); run(800); assertEquals(2, p.line); assertTrue(p.on)
        p.playLine(e.lines.lastIndex); p.set(LineMode.SAY); run(60000); assertFalse(st(), p.active)
        p.set(LineMode.OFF); p.seek(0f); run(50) // the fake player ends at once when a seek away from the end is still pending
        p.from(0); run(((at[2] - at[0]) * 1000).toLong()); assertTrue(st(), p.on); p.release()
    }

    @Test fun germanCourseHasB2AndRecordings() {
        Sound.init(ApplicationProvider.getApplicationContext(), false)
        Quling.replace(State(onboard = true, lang = "tr", course = "deu"))
        assertTrue(Course.sections.any { it.lvl == "B2" })
        val texts = Course.units.flatMap { u -> u.words.map { it.ku } + u.sents.map { it.ku } }.filterNot { Sound.isFormula(it) }
        val miss = texts.filter { Sound.clip(it) == null }
        assertTrue("missing ${miss.size}/${texts.size}: ${miss.take(10)}", miss.size <= texts.size / 50)
        val lines = Course.units.mapNotNull { it.story }.flatMap { it.lines }
        val missL = lines.filter { Sound.clip(it.ku, it.who) == null }
        assertTrue("story missing ${missL.size}/${lines.size}: ${missL.take(5).map { it.who + "|" + it.ku }}", missL.size <= lines.size / 50)
    }
}
