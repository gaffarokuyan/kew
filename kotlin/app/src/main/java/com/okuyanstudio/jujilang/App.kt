package com.okuyanstudio.jujilang

import android.app.Application
import com.okuyanstudio.jujilang.data.*
import com.okuyanstudio.jujilang.ui.Art

class App : Application() {
    override fun onCreate() { super.onCreate(); Quling.init(this); Art.load(this); Sound.init(this); Podcasts.load(this); Reminders.schedule(this) }
}
