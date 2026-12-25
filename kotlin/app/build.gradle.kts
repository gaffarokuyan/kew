import groovy.json.JsonOutput

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
    id("io.github.takahirom.roborazzi")
}

/** The React Native app at the repository root stays the single source of course content, sounds and pictures. */
val repo: File = rootDir.parentFile
val gen = layout.buildDirectory.dir("generated/quling")

/** audioMap*.ts (text -> clip) as JSON the Kotlin app can read. */
val audioMaps by tasks.registering {
    val src = listOf("audioMap.ts", "audioMap_eng.ts", "audioMap_deu.ts").map { File(repo, "src/content/$it") }
    inputs.files(src); outputs.dir(gen)
    val out = gen
    doLast {
        val table = Regex("export const (\\w+)[^=]*= \\{(.*?)\\n\\};", RegexOption.DOT_MATCHES_ALL)
        val row = Regex("^\\s*(\"(?:[^\"\\\\]|\\\\.)*\"):\\s*require\\(\"../../assets/([^\"]+)\"\\)", RegexOption.MULTILINE)
        val json = src.flatMap { f -> table.findAll(f.readText()).map { m -> "\"${m.groupValues[1]}\":{" + row.findAll(m.groupValues[2]).joinToString(",") { "${it.groupValues[1]}:${JsonOutput.toJson(it.groupValues[2])}" } + "}" } }
        check(json.size >= 5) { "audioMap*.ts: expected AUDIO, AUDIO_EN(_STORY) and AUDIO_DE(_STORY), found ${json.size}" }
        out.get().asFile.apply { mkdirs() }.resolve("audio.json").writeText("{" + json.joinToString(",") + "}")
    }
}

android {
    namespace = "com.okuyanstudio.jujilang"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.okuyanstudio.jujilang"
        minSdk = 24
        targetSdk = 36
        versionCode = 12
        versionName = "2.0.1"
    }
    val ks = providers.gradleProperty("JUJI_STORE_FILE").orNull
    if (ks != null) signingConfigs.create("play") {
        storeFile = file(ks); storePassword = providers.gradleProperty("JUJI_STORE_PASSWORD").get()
        keyAlias = providers.gradleProperty("JUJI_KEY_ALIAS").get(); keyPassword = providers.gradleProperty("JUJI_KEY_PASSWORD").get()
    }
    buildTypes {
        // Installs next to the Play version, so it can be tried without touching real progress.
        debug { applicationIdSuffix = ".kotlin"; versionNameSuffix = "-kotlin" }
        release { if (ks != null) signingConfig = signingConfigs.getByName("play"); isMinifyEnabled = true; isShrinkResources = true; proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro") }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17; isCoreLibraryDesugaringEnabled = true }
    buildFeatures { compose = true }
    sourceSets["main"].assets.srcDirs("src/main/assets", File(repo, "assets"), File(repo, "src/content"), gen)
    androidResources { ignoreAssetsPatterns += listOf("!*.ts", "!*.ttf", "!icon.png", "!android-icon*", "!splash-icon.png", "!favicon.png", "!notification-icon.png") }
    testOptions { unitTests { isIncludeAndroidResources = true; all { it.maxHeapSize = "2g"; it.maxParallelForks = 3; it.systemProperty("robolectric.graphicsMode", "NATIVE"); it.systemProperty("robolectric.dependency.repo.url", "https://maven-central.storage-download.googleapis.com/maven2/"); it.systemProperty("robolectric.pixelCopyRenderMode", "hardware") } } }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
tasks.named("preBuild") { dependsOn(audioMaps) }

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")
    val bom = platform("androidx.compose:compose-bom:2025.12.00")
    implementation(bom); testImplementation(bom)
    implementation("androidx.activity:activity-compose:1.12.1")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.animation:animation")
    implementation("androidx.core:core-splashscreen:1.2.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.9.0")
    implementation("io.coil-kt.coil3:coil-compose:3.3.0")
    implementation("io.coil-kt.coil3:coil-network-okhttp:3.3.0")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
    testImplementation("junit:junit:4.13.2")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("org.robolectric:robolectric:4.16")
    testImplementation("io.github.takahirom.roborazzi:roborazzi:1.52.0")
    testImplementation("io.github.takahirom.roborazzi:roborazzi-compose:1.52.0")
}
