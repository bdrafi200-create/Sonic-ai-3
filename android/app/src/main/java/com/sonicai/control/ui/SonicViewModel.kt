package com.sonicai.control.ui

import android.app.Application
import android.content.Context
import android.provider.Settings
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.work.Data
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.sonicai.control.actions.DeviceActions
import com.sonicai.control.ai.GeminiClient
import com.sonicai.control.commands.CommandParser
import com.sonicai.control.commands.SonicCommand
import com.sonicai.control.data.ActivityEntity
import com.sonicai.control.data.MemoryEntity
import com.sonicai.control.data.MessageEntity
import com.sonicai.control.data.SonicDatabase
import com.sonicai.control.overlay.OverlayService
import com.sonicai.control.reminders.ReminderWorker
import com.sonicai.control.security.KeystoreCrypto
import com.sonicai.control.voice.SpeechManager
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.concurrent.TimeUnit

class SonicViewModel(app: Application) : AndroidViewModel(app) {

    private val dao = SonicDatabase.get(app).dao()
    private val prefs = app.getSharedPreferences("sonic", Context.MODE_PRIVATE)
    private val speech = SpeechManager(app)

    val messages = dao.messages().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())
    val memories = dao.memories().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())
    val activity = dao.activity().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    var apiKeyMask by mutableStateOf("")
        private set
    var model by mutableStateOf(prefs.getString("model", "gemini-2.0-flash") ?: "gemini-2.0-flash")
    var language by mutableStateOf(prefs.getString("language", "auto") ?: "auto")
    var personality by mutableStateOf(prefs.getString("personality", "friendly") ?: "friendly")
    var muted by mutableStateOf(prefs.getBoolean("muted", false))
    var listening by mutableStateOf(false)
        private set
    var interim by mutableStateOf("")
        private set
    var busy by mutableStateOf(false)
        private set
    var ttsReady by mutableStateOf(false)
        private set
    var statusMessage by mutableStateOf<String?>(null)
    var avatarState by mutableStateOf("idle")
        private set
    var overlayRunning by mutableStateOf(OverlayService.isRunning)
        private set
    var continuous by mutableStateOf(prefs.getBoolean("continuous", false))

    /** Set by the activity: opening the system consent dialogs needs an Activity. */
    var onRequestScreenCapture: (() -> Unit)? = null
    var onRequestOverlayPermission: (() -> Unit)? = null

    init {
        loadKey()
        speech.initTts { ready -> ttsReady = ready }
    }

    // ---- settings -------------------------------------------------------
    fun saveApiKey(value: String) {
        if (value.isBlank()) return
        prefs.edit().putString("apiKey", KeystoreCrypto.encrypt(value)).apply()
        loadKey()
        log("security", "API key stored in Keystore-encrypted preferences")
    }

    private fun loadKey() {
        val stored = prefs.getString("apiKey", null)
        apiKeyMask = stored?.let { KeystoreCrypto.decrypt(it) }?.let(KeystoreCrypto::mask).orEmpty()
    }

    private fun apiKey(): String? =
        prefs.getString("apiKey", null)?.let(KeystoreCrypto::decrypt)

    fun setModel(value: String) { model = value; prefs.edit().putString("model", value).apply() }
    fun setLanguage(value: String) { language = value; prefs.edit().putString("language", value).apply() }
    fun setPersonality(value: String) { personality = value; prefs.edit().putString("personality", value).apply() }
    fun setMuted(value: Boolean) { muted = value; prefs.edit().putBoolean("muted", value).apply() }
    fun clearConversation() = viewModelScope.launch { dao.clearMessages() }
    fun setContinuous(value: Boolean) {
        continuous = value
        prefs.edit().putBoolean("continuous", value).apply()
    }

    // ---- floating avatar ------------------------------------------------
    fun refreshOverlayState() { overlayRunning = OverlayService.isRunning }

    fun startOverlay() {
        val app = getApplication<Application>()
        if (!Settings.canDrawOverlays(app)) {
            onRequestOverlayPermission?.invoke()
            statusMessage = "Allow \"Display over other apps\" to show the floating avatar."
            return
        }
        OverlayService.start(app)
        overlayRunning = true
        log("overlay", "Floating avatar started")
    }

    fun stopOverlay() {
        OverlayService.stop(getApplication())
        overlayRunning = false
        log("overlay", "Floating avatar stopped")
    }

    private fun setAvatar(state: String) {
        avatarState = state
        OverlayService.setState(getApplication(), state)
    }

    // ---- voice ----------------------------------------------------------
    fun startListening() {
        val tag = when (language) {
            "bn" -> "bn-BD"
            "en" -> "en-US"
            else -> java.util.Locale.getDefault().toLanguageTag()
        }
        stopSpeaking()
        listening = true
        setAvatar("listening")
        speech.listen(
            languageTag = tag,
            onPartial = { interim = it },
            onFinal = { text -> interim = ""; listening = false; setAvatar("thinking"); send(text) },
            onError = { message -> listening = false; interim = ""; setAvatar("error"); statusMessage = message },
            onRms = { level -> OverlayService.setLevel(getApplication(), level) }
        )
    }

    fun stopListening() { speech.stopListening(); listening = false; interim = ""; setAvatar("idle") }
    fun stopSpeaking() { speech.stopSpeaking(); setAvatar("idle") }

    private fun speak(text: String) {
        if (muted || !ttsReady) { setAvatar("idle"); return }
        val tag = if (language == "bn") "bn-BD" else "en-US"
        setAvatar("speaking")
        val started = speech.speak(text, tag) {
            setAvatar("idle")
            if (continuous && !muted) startListening()
        }
        if (!started) setAvatar("idle")
    }

    // ---- chat + commands ------------------------------------------------
    fun send(text: String) {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return
        speech.stopSpeaking()
        viewModelScope.launch {
            dao.insertMessage(MessageEntity(role = "user", text = trimmed))

            val command = if (CommandParser.looksLikeCommand(trimmed)) {
                CommandParser.parse(trimmed)
            } else {
                CommandParser.detectIntent(trimmed)
            }

            if (command != null) {
                setAvatar("executing")
                val reply = runCommand(command)
                dao.insertMessage(MessageEntity(role = "assistant", text = reply.first, error = !reply.second))
                log("command", "${command.id}: ${if (reply.second) "ok" else "failed"}", reply.second)
                setAvatar(if (reply.second) "success" else "error")
                speak(reply.first)
                return@launch
            }

            busy = true
            setAvatar("thinking")
            val key = apiKey()
            if (key == null) {
                val message = "No API key is configured. Open Settings and add your own Gemini key to enable real AI replies."
                dao.insertMessage(MessageEntity(role = "assistant", text = message, error = true))
                setAvatar("error")
                busy = false
                return@launch
            }

            val prompt = buildString {
                append("Personality: $personality. Language: $language.\n")
                append("Approved memories:\n")
                memories.value.take(8).forEach { append("- ${it.title}: ${it.content}\n") }
                append("\nUser: $trimmed")
            }
            val result = GeminiClient.generate(key, model, prompt)
            busy = false
            result.onSuccess { answer ->
                dao.insertMessage(MessageEntity(role = "assistant", text = answer))
                log("ai", "$model replied")
                setAvatar("success")
                speak(answer)
            }.onFailure { error ->
                dao.insertMessage(MessageEntity(role = "assistant", text = error.message ?: "Request failed.", error = true))
                log("ai", error.message ?: "failed", false)
                setAvatar("error")
            }
        }
    }

    private suspend fun runCommand(command: SonicCommand): Pair<String, Boolean> {
        val context = getApplication<Application>()
        return when (command.id) {
            "general.help" -> "Commands: SONIC HELP · STATUS · LISTEN · STOP LISTENING · REMEMBER <text> · SHOW MEMORY · CLEAR MEMORY · OPEN APP <name> · FIND APP <name> · OPEN SETTINGS · SHARE <text> · OPEN WEBSITE <url> · DEVICE STATUS · REMIND ME <text> AT <time> · SET LANGUAGE <en|bn> · SET PERSONALITY <id>." to true
            "general.status" -> buildString {
                append("System: online\n")
                append("Memories: ${memories.value.size}\n")
                append("API key: ${if (apiKeyMask.isBlank()) "unconfigured" else apiKeyMask}\n")
                append("Model: $model · Language: $language · Personality: $personality\n")
                append("TTS: ${if (ttsReady) "ready" else "unavailable"}")
            } to true
            "general.stop" -> { stopSpeaking(); stopListening(); "Stopped." to true }
            "general.pause" -> { stopSpeaking(); stopListening(); "Paused. Say \"listen\" to continue." to true }
            "general.rest" -> { stopSpeaking(); stopListening(); setAvatar("resting"); "Resting. Tap the avatar to wake me." to true }
            "overlay.start" -> {
                if (Settings.canDrawOverlays(context)) {
                    OverlayService.start(context)
                    overlayRunning = true
                    "Floating avatar started. Drag it, pinch to resize, long-press to shrink, × to stop." to true
                } else {
                    onRequestOverlayPermission?.invoke()
                    "Overlay permission is not granted yet. Approve the system setting, then say it again." to false
                }
            }
            "overlay.stop" -> { OverlayService.stop(context); overlayRunning = false; "Floating avatar stopped." to true }
            "device.screenshot" -> {
                val handler = onRequestScreenCapture
                if (handler == null) {
                    "Screen capture needs the app screen. Open SONIC and try again." to false
                } else {
                    handler.invoke()
                    "Approve the Android screen-capture dialog to capture one frame. Nothing is recorded." to true
                }
            }
            "voice.listen" -> { startListening(); "Listening…" to true }
            "voice.stopListening" -> { stopListening(); "Microphone stopped." to true }
            "voice.mute" -> { setMuted(true); stopSpeaking(); "Voice output muted." to true }
            "voice.unmute" -> { setMuted(false); "Voice output unmuted." to true }
            "memory.remember" -> {
                val content = command.args["content"].orEmpty()
                if (content.isBlank()) "Tell me what to remember." to false
                else {
                    dao.insertMemory(MemoryEntity(title = content.take(60), content = content))
                    "Saved to memory: $content" to true
                }
            }
            "memory.show" -> if (memories.value.isEmpty()) "No memories yet." to true
                else memories.value.take(8).joinToString("\n") { "• ${it.title}" } to true
            "memory.clear" -> { dao.clearMemories(); "All memories cleared." to true }
            "apps.open" -> {
                val name = command.args["app"].orEmpty()
                DeviceActions.launchApp(context, name).fold(
                    onSuccess = { "$it" to true },
                    onFailure = { (it.message ?: "Could not launch $name.") to false }
                )
            }
            "apps.find" -> {
                val name = command.args["app"].orEmpty()
                DeviceActions.findApp(context, name)?.let { "Found ${it.label} (${it.packageName})" to true }
                    ?: "No installed app matches \"$name\"." to false
            }
            "device.settings" -> if (DeviceActions.openSettings(context)) "Opened settings." to true
                else "Could not open settings." to false
            "device.share" -> if (DeviceActions.shareText(context, command.args["content"].orEmpty())) "Share sheet opened." to true
                else "Sharing failed." to false
            "web.open" -> {
                val url = command.args["url"].orEmpty()
                if (DeviceActions.openUrl(context, url)) "Opened $url" to true else "That is not a valid http(s) URL." to false
            }
            "device.status" -> {
                val apps = DeviceActions.listApps(context).size
                "Android ${android.os.Build.VERSION.RELEASE} · ${apps} launchable apps · memory entries: ${memories.value.size}" to true
            }
            "reminder.create" -> {
                val whenText = command.args["when"].orEmpty()
                val delay = parseDelay(whenText)
                if (delay == null) {
                    "I could not read the time \"$whenText\". Use 18:30, 5pm or \"in 20 minutes\"." to false
                } else {
                    val request = OneTimeWorkRequestBuilder<ReminderWorker>()
                        .setInitialDelay(delay, TimeUnit.MILLISECONDS)
                        .setInputData(Data.Builder().putString("text", command.args["text"].orEmpty()).build())
                        .build()
                    WorkManager.getInstance(context).enqueue(request)
                    "Reminder scheduled: ${command.args["text"]}" to true
                }
            }
            "settings.language" -> {
                val value = command.args["language"].orEmpty().lowercase()
                val mapped = when (value) { "bn", "bangla", "bengali" -> "bn"; "en", "english" -> "en"; "auto" -> "auto"; else -> null }
                if (mapped == null) "Use English, Bengali or Auto." to false else { setLanguage(mapped); "Language set to $mapped." to true }
            }
            "settings.personality" -> { setPersonality(command.args["personality"].orEmpty()); "Personality set." to true }
            else -> "That command is not implemented in the Android build yet." to false
        }
    }

    private fun parseDelay(spec: String): Long? {
        val text = spec.trim().lowercase()
        Regex("^in\\s+(\\d+)\\s*(min(?:ute)?s?|hours?|h)$").find(text)?.let {
            val n = it.groupValues[1].toLong()
            return if (it.groupValues[2].startsWith("h")) n * 3_600_000 else n * 60_000
        }
        Regex("^(\\d{1,2}):(\\d{2})$").find(text)?.let {
            val now = java.util.Calendar.getInstance()
            val target = java.util.Calendar.getInstance().apply {
                set(java.util.Calendar.HOUR_OF_DAY, it.groupValues[1].toInt())
                set(java.util.Calendar.MINUTE, it.groupValues[2].toInt())
                set(java.util.Calendar.SECOND, 0)
            }
            if (target.timeInMillis <= now.timeInMillis) target.add(java.util.Calendar.DAY_OF_YEAR, 1)
            return target.timeInMillis - now.timeInMillis
        }
        return null
    }

    private fun log(kind: String, text: String, ok: Boolean = true) {
        viewModelScope.launch { dao.insertActivity(ActivityEntity(kind = kind, text = text, ok = ok)) }
    }

    override fun onCleared() {
        speech.shutdown()
        super.onCleared()
    }
}
