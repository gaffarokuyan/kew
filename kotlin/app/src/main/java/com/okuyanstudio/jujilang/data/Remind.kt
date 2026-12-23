package com.okuyanstudio.jujilang.data

import android.Manifest
import android.app.*
import android.content.*
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.okuyanstudio.jujilang.MainActivity
import com.okuyanstudio.jujilang.R
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

/** One gentle local reminder a day at the chosen time; silent once today's goal is done. */
object Reminders {
    private const val CHANNEL = "daily"
    private val TITLE = "Quling · Kurdî|Quling · Kurdish|Quling · Kurdisch"
    private val LINES = listOf("Quling li benda te ye!|Quling is waiting for you to practise for 5 minutes.|Quling wartet auf dich: 5 Minuten üben?", "Rojeke din, peyveke nû. Bugünün kelimesi seni bekliyor.|A new day, a new word. Today's word is waiting.|Ein neuer Tag, ein neues Wort. Das Wort des Tages wartet.",
        "Serini koru: kısa bir ders yeter. 🔥|Keep your streak alive: one short lesson is enough. 🔥|Halte deine Serie: eine kurze Lektion reicht. 🔥", "Dengê te li ku ye? Bugün bir cümle söyle.|Say one sentence out loud today.|Sag heute einen Satz laut.")
    fun allowed(c: Context) = Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    fun schedule(c: Context) {
        val am = c.getSystemService(AlarmManager::class.java) ?: return
        val pi = PendingIntent.getBroadcast(c, 1, Intent(c, RemindReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val r = Quling.s.remind; if (r?.on != true) return am.cancel(pi)
        val z = ZoneId.systemDefault(); var at = LocalDate.now().atTime(LocalTime.of(r.h, r.m)).atZone(z); if (at.toInstant().toEpochMilli() <= System.currentTimeMillis() + 60_000) at = at.plusDays(1)
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toInstant().toEpochMilli(), pi)
    }
    internal fun fire(c: Context) {
        val s = Quling.s; if (s.remind?.on == true && allowed(c) && !(s.daily.date == today() && s.daily.xp >= s.goal)) {
            val nm = NotificationManagerCompat.from(c)
            if (Build.VERSION.SDK_INT >= 26) c.getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CHANNEL, t("remind"), NotificationManager.IMPORTANCE_DEFAULT))
            val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
            @Suppress("MissingPermission") nm.notify(1, NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_note).setColor(0xFFF5A524.toInt()).setContentTitle(M(TITLE)).setContentText(M(LINES[LocalDate.now().dayOfYear % LINES.size])).setContentIntent(open).setAutoCancel(true).build())
        }
        schedule(c)
    }
}
class RemindReceiver : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) { if (i.action == Intent.ACTION_BOOT_COMPLETED) Reminders.schedule(c) else Reminders.fire(c) } }
