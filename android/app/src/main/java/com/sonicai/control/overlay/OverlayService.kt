package com.sonicai.control.overlay

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.WindowManager
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.sonicai.control.MainActivity
import com.sonicai.control.voice.SpeechManager

/**
 * Foreground service that keeps the 3D avatar over other apps.
 *
 * Everything the overlay can do is listed here: draw the avatar, start one
 * listening turn, and hand the text to the app's command engine. It never
 * records in the background, never reads the screen, and it always shows a
 * persistent notification plus an on-avatar stop control.
 */
class OverlayService : Service() {

    companion object {
        const val ACTION_START = "com.sonicai.control.overlay.START"
        const val ACTION_STOP = "com.sonicai.control.overlay.STOP"
        const val ACTION_STATE = "com.sonicai.control.overlay.STATE"
        const val ACTION_LEVEL = "com.sonicai.control.overlay.LEVEL"
        const val EXTRA_STATE = "state"
        const val EXTRA_LEVEL = "level"

        private const val CHANNEL_ID = "sonic_overlay"
        private const val NOTIFICATION_ID = 4101

        @Volatile
        var isRunning: Boolean = false
            private set

        fun start(context: Context) {
            val intent = Intent(context, OverlayService::class.java).setAction(ACTION_START)
            ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            context.startService(Intent(context, OverlayService::class.java).setAction(ACTION_STOP))
        }

        fun setState(context: Context, state: String) {
            if (!isRunning) return
            context.startService(
                Intent(context, OverlayService::class.java)
                    .setAction(ACTION_STATE)
                    .putExtra(EXTRA_STATE, state)
            )
        }

        fun setLevel(context: Context, level: Float) {
            if (!isRunning) return
            context.startService(
                Intent(context, OverlayService::class.java)
                    .setAction(ACTION_LEVEL)
                    .putExtra(EXTRA_LEVEL, level)
            )
        }
    }

    private var windowManager: WindowManager? = null
    private var params: WindowManager.LayoutParams? = null
    private var view: AvatarOverlayView? = null
    private var speech: SpeechManager? = null
    // Computed on demand: `resources` is not attached yet while fields initialise.
    private fun minSize() = (72 * resources.displayMetrics.density).toInt()
    private fun maxSize() = (220 * resources.displayMetrics.density).toInt()
    private fun normalSize() = (124 * resources.displayMetrics.density).toInt()
    private fun compactSize() = (76 * resources.displayMetrics.density).toInt()

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createChannel()
        speech = SpeechManager(this).also { it.initTts { } }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_STATE -> {
                view?.state = AvatarOverlayView.AvatarState.from(intent.getStringExtra(EXTRA_STATE))
                return START_STICKY
            }
            ACTION_LEVEL -> {
                view?.level = intent.getFloatExtra(EXTRA_LEVEL, 0f)
                return START_STICKY
            }
        }

        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "Allow \"Display over other apps\" to show the floating avatar.", Toast.LENGTH_LONG).show()
            stopSelf()
            return START_NOT_STICKY
        }

        if (view == null && !addOverlay()) {
            stopSelf()
            return START_NOT_STICKY
        }

        val hasMicrophone = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                // Without the microphone permission the service is still allowed to
                // exist for the avatar itself; it just cannot listen.
                startForeground(
                    NOTIFICATION_ID,
                    buildNotification(),
                    if (hasMicrophone) {
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                    } else {
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                    }
                )
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && hasMicrophone) {
                startForeground(
                    NOTIFICATION_ID,
                    buildNotification(),
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                )
            } else {
                startForeground(NOTIFICATION_ID, buildNotification())
            }
        } catch (error: Exception) {
            // Microphone type can be refused when the permission is missing.
            try {
                startForeground(NOTIFICATION_ID, buildNotification())
            } catch (inner: Exception) {
                Toast.makeText(this, "Android refused the foreground service: ${inner.message}", Toast.LENGTH_LONG).show()
                stopSelf()
                return START_NOT_STICKY
            }
        }

        isRunning = true
        return START_STICKY
    }

    private fun addOverlay(): Boolean {
        val manager = getSystemService(WindowManager::class.java) ?: return false
        val size = normalSize()
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }
        val layout = WindowManager.LayoutParams(
            size,
            size,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (16 * resources.displayMetrics.density).toInt()
            y = (160 * resources.displayMetrics.density).toInt()
        }

        val overlay = AvatarOverlayView(this).apply {
            state = AvatarOverlayView.AvatarState.IDLE
            onStop = {
                Toast.makeText(this@OverlayService, "Floating avatar stopped.", Toast.LENGTH_SHORT).show()
                stopSelf()
            }
            onTap = {
                openApp()
                listenOnce()
            }
            onLongPress = {
                compact = !compact
                val next = if (compact) compactSize() else normalSize()
                params?.let {
                    it.width = next
                    it.height = next
                    manager.updateViewLayout(this, it)
                }
            }
            onMove = { dx, dy ->
                params?.let {
                    it.x += dx.toInt()
                    it.y += dy.toInt()
                    manager.updateViewLayout(this, it)
                }
            }
            onResize = { requested ->
                val next = requested.coerceIn(minSize(), maxSize())
                params?.let {
                    it.width = next
                    it.height = next
                    manager.updateViewLayout(this, it)
                }
            }
        }

        return try {
            manager.addView(overlay, layout)
            windowManager = manager
            params = layout
            view = overlay
            true
        } catch (error: Exception) {
            Toast.makeText(this, "The overlay could not be added: ${error.message}", Toast.LENGTH_LONG).show()
            false
        }
    }

    private fun listenOnce() {
        val current = view ?: return
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            current.state = AvatarOverlayView.AvatarState.ERROR
            Toast.makeText(this, "Microphone permission is off. Open SONIC and enable it in Permission Center.", Toast.LENGTH_LONG).show()
            return
        }
        current.state = AvatarOverlayView.AvatarState.LISTENING
        speech?.listen(
            languageTag = languageTag(),
            onPartial = { },
            onFinal = { text ->
                val handler = OverlayBridge.onUtterance
                if (handler != null) {
                    current.state = AvatarOverlayView.AvatarState.THINKING
                    handler(text)
                } else {
                    current.state = AvatarOverlayView.AvatarState.ERROR
                    Toast.makeText(this, "Open SONIC to handle that — the app is not running.", Toast.LENGTH_LONG).show()
                }
            },
            onError = { message ->
                current.state = AvatarOverlayView.AvatarState.ERROR
                Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
            },
            onRms = { level -> current.level = level }
        )
    }

    private fun languageTag(): String {
        val prefs = getSharedPreferences("sonic", Context.MODE_PRIVATE)
        return when (prefs.getString("language", "auto")) {
            "bn" -> "bn-BD"
            "en" -> "en-US"
            else -> java.util.Locale.getDefault().toLanguageTag()
        }
    }

    private fun openApp() {
        val intent = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Floating avatar",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Keeps the SONIC avatar available over other apps."
            setShowBadge(false)
        }
        manager.createNotificationChannel(channel)
    }

    private fun buildNotification(): Notification {
        val open = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE
        )
        val stop = PendingIntent.getService(
            this,
            1,
            Intent(this, OverlayService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentTitle("SONIC is floating")
            .setContentText("Tap the avatar to talk. Stop it here or with the × on the avatar.")
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(open)
            .addAction(0, "Stop overlay", stop)
            .build()
    }

    override fun onDestroy() {
        isRunning = false
        view?.let { overlay ->
            try {
                windowManager?.removeView(overlay)
            } catch (_: Exception) {
                // The window may already be gone.
            }
        }
        view = null
        windowManager = null
        params = null
        speech?.shutdown()
        speech = null
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        super.onDestroy()
    }
}
