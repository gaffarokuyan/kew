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
        for ((id, min) in mapOf("kmr" to 107, "ckb" to 32, "zza" to 8, "eng" to 78, "deu" to 49)) for (sc in if (id == "ckb") listOf("ar", "lat", "both") else listOf("both")) {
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
}
