package com.okuyanstudio.jujilang

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import com.github.takahirom.roborazzi.captureScreenRoboImage
import com.okuyanstudio.jujilang.data.*
import com.okuyanstudio.jujilang.screens.*
import com.okuyanstudio.jujilang.ui.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.time.LocalDate

/** One picture of every screen in light and dark: `./gradlew :app:recordRoborazziDebug`, output in app/build/shots. */
@OptIn(com.github.takahirom.roborazzi.ExperimentalRoborazziApi::class)
abstract class Shots(private val name: String) {
    private fun tap(s: String) { val f = s.startsWith("~"); val n = c.onAllNodes(androidx.compose.ui.test.hasClickAction() and (androidx.compose.ui.test.hasText(s.drop(if (f) 1 else 0), f) or androidx.compose.ui.test.hasContentDescription(s.drop(if (f) 1 else 0), f)))[0]; if (runCatching { n.performScrollTo() }.isFailure) c.mainClock.advanceTimeBy(100); n.performClick(); c.mainClock.advanceTimeBy(100) }
    private fun pass(ms: Long) = repeat((ms / 100).toInt()) { c.mainClock.advanceTimeBy(100); org.robolectric.shadows.ShadowLooper.idleMainLooper() }
    @get:Rule val c = createComposeRule()
    fun shoot() {
        val dark = name.endsWith("-d"); RuntimeEnvironment.setQualifiers("+w412dp-h892dp-" + (if (dark) "night" else "notnight") + "-xhdpi")
        val (set, ms) = SHOTS[name.removeSuffix("-d")]!!; Fx.msg = null; Fx.burst = 0; Nav.stack.clear(); Nav.stack.add(Route.Tabs); Nav.tab = 0; player("kmr", 6); set()
        c.mainClock.autoAdvance = false; c.setContent { QulingTheme(dark) { Root() } }; pass(ms); STEPS[name.removeSuffix("-d")]?.invoke(object : Hand { override fun tap(s: String, ms: Long) { this@Shots.tap(s); pass(ms) }; override fun down(px: Float) { c.onAllNodes(androidx.compose.ui.test.hasScrollAction())[0].performTouchInput { swipeUp(bottom * .6f, maxOf(1f, bottom * .6f - px), 300) }; pass(900) }; override fun link(s: String) { c.onAllNodes(androidx.compose.ui.test.hasText(s, true), true)[0].let { n -> n.performFirstLinkClick() }; pass(900) }; override fun pass(ms: Long) = this@Shots.pass(ms) }); c.waitForIdle()
        captureScreenRoboImage("build/shots/$name.png")
    }
}
fun player(course: String, units: Int, lang: String = "tr") {
    val now = System.currentTimeMillis(); val base = State(onboard = true, lang = lang, course = course, ckbScript = "both"); Quling.replace(base); val us = Course.units.take(units)
    val log = (0..30).filter { it % 6 != 4 }.associate { LocalDate.now().minusDays(it.toLong()).toString() to listOf(24, 12, 35, 8, 0, 41)[it % 6] }
    Quling.replace(base.copy(xp = 1284, gems = 640, hearts = 4, heartAt = now, streak = 12, best = 21, last = today(), xpLog = log, daily = Daily(today(), 24, 2, 5), stats = Stats(4, 3, 31, 0), why = "roots",
        done = us.dropLast(1).flatMap { Course.nodesOf[it.id]!! }.associate { it.id to true } + (us.lastOrNull()?.let { Course.nodesOf[it.id]!!.take(2).associate { n -> n.id to true } } ?: emptyMap()),
        words = us.flatMap { it.words }.mapIndexed { i, w -> w.ku to WordStat(1 + i % 4, now - i * 3_600_000L * 9, 3) }.toMap(), mistakes = us.flatMap { it.words }.take(5).map { it.ku }, legend = if (units > 2) mapOf(us[1].id to now) else emptyMap()))
}
private fun go(r: Route): () -> Unit = { Nav.stack.add(r) }
private val fresh: () -> Unit = { Quling.replace(State(lang = "tr")) }
val SHOTS: Map<String, Pair<() -> Any, Long>> = linkedMapOf(
    "home" to ({} to 1500L), "home-new" to ({ player("kmr", 0) } to 1500L), "home-ckb" to ({ player("ckb", 3) } to 1500L), "home-eng" to ({ player("eng", 4) } to 1500L),
    "pod" to ({ Nav.tab = 1 } to 1200L), "practice" to ({ Nav.tab = 2 } to 1500L), "words" to ({ Nav.tab = 3 } to 1200L), "profile" to ({ Nav.tab = 4 } to 1800L), "words-empty" to ({ player("kmr", 0); Nav.tab = 3 } to 1200L),
    "lesson" to ({ Nav.stack.add(Route.Lesson(Course.nodesOf[Course.units[5].id]!![2].id)) } to 1500L), "speak" to (go(Route.Lesson(practice = "speak")) to 1500L), "sprint" to (go(Route.Lesson(practice = "sprint")) to 1500L), "sounds" to (go(Route.Lesson(practice = "sounds")) to 1500L), "review" to (go(Route.Lesson(practice = "weak")) to 1500L),
    "story" to ({ Nav.stack.add(Route.Story(Course.nodes.first { it.type == Stop.STORY }.id)) } to 1500L), "read" to (go(Route.Read) to 1200L), "cards" to (go(Route.Cards()) to 1200L), "rain" to (go(Route.Rain) to 2200L), "hang" to (go(Route.Hang) to 1200L),
    "scenes" to (go(Route.Scene()) to 1200L), "role" to ({ Nav.stack.add(Route.Scene(role = Play.roles[0].id)) } to 1500L), "adv" to ({ Nav.stack.add(Route.Scene(adv = Play.advs[0].id)) } to 1500L),
    "shop" to (go(Route.Shop) to 1200L), "kilim" to (go(Route.Kilim) to 1500L), "settings" to (go(Route.Settings) to 1200L), "league" to (go(Route.League) to 1200L), "culture" to (go(Route.Culture) to 1200L), "bridge" to (go(Route.Bridge) to 1200L), "alpha" to ({ player("ckb", 2); Nav.stack.add(Route.Alpha) } to 1200L),
    "episode" to ({ Nav.stack.add(Route.Episode(Podcasts.of("kmr")[0].id)) } to 1200L), "hello" to ({ Quling.replace(State(lang = "tr")) } to 1800L), "home-de" to ({ player("kmr", 6, "de") } to 1500L),
    "practice-2" to ({ Nav.tab = 2 } to 1200L), "profile-2" to ({ Nav.tab = 4 } to 1200L), "profile-3" to ({ Nav.tab = 4 } to 1200L), "settings-2" to (go(Route.Settings) to 1000L), "shop-2" to (go(Route.Shop) to 1000L), "home-far" to ({} to 1000L),
    "sheet-hearts" to ({} to 1000L), "guide" to ({ player("kmr", 1) } to 1000L), "kilim-row" to (go(Route.Kilim) to 1000L), "right" to ({ Nav.stack.add(Route.Lesson(Course.nodesOf[Course.units[5].id]!![2].id)) } to 1200L), "wrong" to ({ Nav.stack.add(Route.Lesson(Course.nodesOf[Course.units[5].id]!![2].id)) } to 1200L), "quit" to (go(Route.Lesson(practice = "sprint")) to 1000L),
    "story-q" to ({ Nav.stack.add(Route.Story(Course.nodes.first { it.type == Stop.STORY }.id)) } to 1000L), "card-back" to (go(Route.Cards()) to 1000L), "role-right" to ({ Nav.stack.add(Route.Scene(role = Play.roles[0].id)) } to 1000L), "role-wrong" to ({ Nav.stack.add(Route.Scene(role = Play.roles[0].id)) } to 1000L),
    "pod-quiz" to ({ Nav.stack.add(Route.Episode(Podcasts.of("kmr")[0].id)) } to 1000L), "letter" to ({ player("ckb", 2); Nav.stack.add(Route.Alpha) } to 1000L),
    "result" to ({ Nav.stack.add(Route.Lesson(Course.nodesOf[Course.units[5].id]!![2].id)) } to 1000L), "fail" to ({ Quling.update { it.copy(hearts = 1) }; Nav.stack.add(Route.Lesson(Course.nodesOf[Course.units[5].id]!![2].id)) } to 1000L), "pod-puzzle" to ({ Nav.stack.add(Route.Episode(Podcasts.of("kmr")[0].id)) } to 1000L),
    "review-done" to ({ Quling.update { it.copy(rev = Rev(today(), 4)) }; Nav.tab = 2 } to 1200L), "daily" to ({ MyWords.save(Known("mijar", "konu|topic|Thema"), Podcasts.of("kmr")[0]); Nav.stack.add(Route.Lesson(practice = "daily")) } to 1200L), "words-pod" to ({ MyWords.save(Known("mijar", "konu|topic|Thema"), Podcasts.of("kmr")[0]); Nav.tab = 3 } to 1200L),
    "pod-word" to ({ Quling.update { it.copy(words = emptyMap()) }; Nav.stack.add(Route.Episode(Podcasts.of("kmr")[0].id)) } to 1000L), "pod-saved" to ({ Quling.update { it.copy(words = emptyMap()) }; Nav.stack.add(Route.Episode(Podcasts.of("kmr")[0].id)) } to 1000L), "pod-lines" to ({ Nav.stack.add(Route.Episode(Podcasts.of("kmr")[0].id)) } to 1000L), "pod-ckb" to ({ player("ckb", 1); Nav.stack.add(Route.Episode(Podcasts.of("ckb")[0].id)) } to 1000L), "pod-cards" to ({ Nav.stack.add(Route.Episode(Podcasts.of("kmr")[0].id)) } to 1000L),
    "onb-course" to (fresh to 800L), "onb-why" to (fresh to 800L), "onb-level" to (fresh to 800L), "onb-lang" to (fresh to 800L), "onb-ready" to (fresh to 800L), "onb-restore" to (fresh to 800L),
)
interface Hand { fun link(s: String); fun tap(s: String, ms: Long = 900); fun down(px: Float); fun pass(ms: Long) }
/** What a finger does before the picture is taken. */
val STEPS: Map<String, Hand.() -> Unit> = mapOf(
    "practice-2" to { down(1300f) }, "profile-2" to { down(1300f) }, "profile-3" to { down(1300f); down(1300f) }, "settings-2" to { down(1300f) }, "shop-2" to { down(1300f) }, "home-far" to { down(1300f); down(1300f) },
    "sheet-hearts" to { tap("4 can") }, "guide" to { tap("~Silav.") }, "kilim-row" to { tap("~Silav.") },
    "right" to { val e = first(); tap(e.first); tap("Kontrol et") }, "wrong" to { val e = first(); tap(e.second); tap("Kontrol et") }, "quit" to { tap(t("quitAria")) },
    "story-q" to { repeat(4) { runCatching { tap("Devam") } } }, "card-back" to { tap("Kartı çevir") }, "role-right" to { tap(Play.roles[0].steps[0].o.first { it.ok == 1 }.t, 1200) }, "role-wrong" to { tap(Play.roles[0].steps[0].o.first { it.ok != 1 }.t, 1200) },
    "onb-course" to { tap("Öğrenmeye başla", 3000) }, "onb-why" to { tap("Öğrenmeye başla"); tap("~Kurmancî", 3000) }, "onb-level" to { tap("Öğrenmeye başla"); tap("~Kurmancî"); tap("~" + t("why_roots"), 3000) }, "onb-lang" to { tap("~TR") },
    "onb-ready" to { tap("Öğrenmeye başla"); tap("~Kurmancî"); tap("~" + t("why_roots")); tap("~" + t2("lvl0").first); tap(t("setGoal")); tap(t("onbRemLater"), 1500) }, "onb-restore" to { tap("~Giriş yap", 3000) },
    "pod-word" to { down(300f); link("Silav hevalno") }, "pod-saved" to { down(300f); link("Silav hevalno"); tap("~Tekrar listeme ekle") }, "pod-lines" to { tap("Cümle cümle") }, "pod-ckb" to { down(500f) }, "pod-cards" to { repeat(9) { down(1000f) } },
    "pod-quiz" to { repeat(9) { down(1000f) }; tap("~Teste geç") }, "result" to { play(true); pass(2600) }, "fail" to { play(false); pass(1500) }, "pod-puzzle" to { repeat(9) { down(1000f) }; tap("~Teste geç"); Podcasts.of("kmr")[0].quiz.forEach { tap(M(it.o[it.a])); tap("Devam") } }, "letter" to { tap("~پ") },
)
private fun play(ok: Boolean) { val l = lastSession!!; var i = 0; while (l.end == null && i++ < 200) { if (l.ex !is Ex.New && l.ex !is Ex.Tip) l.judge(Info(ok, "x")); l.next() } }
/** Right and wrong button of the lesson's first exercise. */
private fun first(): Pair<String, String> = when (val e = lastSession!!.ex) { is Ex.Pick -> e.w.ku to e.opts.first { it != e.w.ku }; is Ex.Mean -> mean(e.w) to e.opts.first { it != mean(e.w) }; is Ex.Listen -> e.w.ku to e.opts.first { it != e.w.ku }; else -> error("$e") }
private fun names(i: Int) = SHOTS.keys.flatMap { listOf(it, "$it-d") }.filterIndexed { k, _ -> k % 4 == i }.map { arrayOf(it) }
@RunWith(ParameterizedRobolectricTestRunner::class) @GraphicsMode(GraphicsMode.Mode.NATIVE) @Config(sdk = [35]) class ShotA(n: String) : Shots(n) { @Test fun shot() = shoot(); companion object { @JvmStatic @ParameterizedRobolectricTestRunner.Parameters(name = "{0}") fun p() = names(0) } }
@RunWith(ParameterizedRobolectricTestRunner::class) @GraphicsMode(GraphicsMode.Mode.NATIVE) @Config(sdk = [35]) class ShotB(n: String) : Shots(n) { @Test fun shot() = shoot(); companion object { @JvmStatic @ParameterizedRobolectricTestRunner.Parameters(name = "{0}") fun p() = names(1) } }
@RunWith(ParameterizedRobolectricTestRunner::class) @GraphicsMode(GraphicsMode.Mode.NATIVE) @Config(sdk = [35]) class ShotC(n: String) : Shots(n) { @Test fun shot() = shoot(); companion object { @JvmStatic @ParameterizedRobolectricTestRunner.Parameters(name = "{0}") fun p() = names(2) } }
@RunWith(ParameterizedRobolectricTestRunner::class) @GraphicsMode(GraphicsMode.Mode.NATIVE) @Config(sdk = [35]) class ShotD(n: String) : Shots(n) { @Test fun shot() = shoot(); companion object { @JvmStatic @ParameterizedRobolectricTestRunner.Parameters(name = "{0}") fun p() = names(3) } }
