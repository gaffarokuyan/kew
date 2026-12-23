package com.okuyanstudio.jujilang

import android.os.Bundle
import androidx.activity.*
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Modifier
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.lifecycleScope
import com.okuyanstudio.jujilang.data.*
import com.okuyanstudio.jujilang.screens.*
import com.okuyanstudio.jujilang.ui.*
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(b: Bundle?) {
        installSplashScreen(); super.onCreate(b); enableEdgeToEdge()
        lifecycleScope.startSync(); lifecycleScope.launch { League.sync(true); Podcasts.refresh() }
        setContent { QulingTheme { Root() } }
    }
    override fun onStart() { super.onStart(); Quling.tick()?.let { Fx.toast(t("freezeUsed", "n" to it)) }; lifecycleScope.launch { Podcasts.refresh() } }
    override fun onStop() { Quling.flush(); Reminders.schedule(this); super.onStop() }
}

@Composable fun Root() = Box(Modifier.fillMaxSize().background(th.bg)) {
    if (!Quling.s.onboard) Onboarding() else {
        val keep = rememberSaveableStateHolder(); val top = Nav.stack.last(); val depth = Nav.stack.size
        BackHandler(depth > 1 || Nav.tab != 0) { if (depth > 1) Nav.back() else Nav.tab = 0 }
        AnimatedContent(top, transitionSpec = { val d = if (Nav.forward) 1 else -1
            (slideInHorizontally(tween(260)) { it / 5 * d } + fadeIn(tween(200))) togetherWith (slideOutHorizontally(tween(220)) { -it / 8 * d } + fadeOut(tween(140))) }, label = "nav") { r -> keep.SaveableStateProvider(r.toString()) { Screen(r) } }
    }
    FxHost()
}
@Composable private fun Screen(r: Route) = when (r) {
    Route.Tabs -> Tabs(); is Route.Lesson -> LessonScreen(r); is Route.Story -> StoryScreen(r.node); Route.Read -> ReadScreen(); is Route.Cards -> CardsScreen(r.weak); is Route.Scene -> SceneScreen(r.role, r.adv)
    Route.Rain -> RainScreen(); Route.Hang -> HangScreen(); Route.Shop -> ShopScreen(); Route.Kilim -> KilimScreen(); Route.Settings -> SettingsScreen(); Route.League -> LeagueScreen(); Route.Culture -> CultureScreen(); Route.Bridge -> BridgeScreen(); Route.Alpha -> AlphaScreen()
    is Route.Episode -> EpisodeScreen(r.id); is Route.Pods -> Page { ScreenHead(t("podTitle")); PodShelf() }
}
