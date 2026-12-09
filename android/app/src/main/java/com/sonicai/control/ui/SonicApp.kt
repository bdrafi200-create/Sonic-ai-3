package com.sonicai.control.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sonicai.control.data.MessageEntity

private val TABS = listOf("Chat", "Memory", "Permissions", "Settings")

private data class PermissionRow(
    val name: String,
    val why: String,
    val actionLabel: String,
    val action: () -> Unit
)

@Composable
fun SonicApp(
    viewModel: SonicViewModel,
    onRequestMicrophone: () -> Unit,
    onRequestNotifications: () -> Unit,
    onToggleOverlay: () -> Unit,
    onRequestScreenCapture: () -> Unit
) {
    var tab by remember { mutableStateOf(0) }

    Column(modifier = Modifier.fillMaxSize().imePadding()) {
        Row(
            modifier = Modifier.fillMaxWidth().background(Color(0xFF070C18)).padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("SONIC ", fontWeight = FontWeight.Bold, color = Color(0xFFE2E8F0), fontSize = 16.sp)
            Text("AI", fontWeight = FontWeight.Bold, color = Color(0xFF22D3EE), fontSize = 16.sp)
            Spacer(Modifier.width(12.dp))
            Text(
                if (viewModel.apiKeyMask.isBlank()) "key unconfigured" else viewModel.apiKeyMask,
                color = if (viewModel.apiKeyMask.isBlank()) Color(0xFFFBBF24) else Color(0xFF34D399),
                fontSize = 10.sp
            )
        }

        TabRow(selectedTabIndex = tab, containerColor = Color(0xFF070C18), contentColor = Color(0xFF22D3EE)) {
            TABS.forEachIndexed { index, title ->
                Tab(selected = tab == index, onClick = { tab = index }) {
                    Text(title, fontSize = 11.sp, modifier = Modifier.padding(vertical = 10.dp))
                }
            }
        }

        Box(modifier = Modifier.weight(1f)) {
            when (tab) {
                0 -> ChatTab(viewModel)
                1 -> MemoryTab(viewModel)
                2 -> PermissionsTab(onRequestMicrophone, onRequestNotifications, onToggleOverlay, onRequestScreenCapture)
                else -> SettingsTab(viewModel, onToggleOverlay, onRequestScreenCapture)
            }
        }

        viewModel.statusMessage?.let { message ->
            Row(
                modifier = Modifier.fillMaxWidth().background(Color(0xFF101A2B)).padding(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(message, color = Color(0xFFCBD5E1), fontSize = 11.sp, modifier = Modifier.weight(1f))
                TextButton(onClick = { viewModel.statusMessage = null }) { Text("Dismiss", fontSize = 11.sp) }
            }
        }

        if (tab == 0) Composer(viewModel)
    }
}

@Composable
private fun ChatTab(viewModel: SonicViewModel) {
    val messages by viewModel.messages.collectAsStateWithLifecycle()
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item { Spacer(Modifier.height(8.dp)) }
        if (messages.isEmpty()) {
            item {
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF0A1120))) {
                    Column(Modifier.padding(16.dp)) {
                        Text("SONIC AI is ready", color = Color(0xFFE2E8F0), fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            "Tap the microphone or type. Try “SONIC HELP”, “remember that I prefer tea”, or “SONIC OPEN APP camera”.",
                            color = Color(0xFF94A3B8), fontSize = 12.sp
                        )
                    }
                }
            }
        }
        items(messages) { message -> MessageBubble(message) }
        item { Spacer(Modifier.height(8.dp)) }
    }
}

@Composable
private fun MessageBubble(message: MessageEntity) {
    val isUser = message.role == "user"
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start) {
        Card(
            colors = CardDefaults.cardColors(
                containerColor = when {
                    isUser -> Color(0xFF0E3A47)
                    message.error -> Color(0xFF3B1220)
                    else -> Color(0xFF0A1120)
                }
            ),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth(0.9f)
        ) {
            Column(Modifier.padding(12.dp)) {
                Text(message.text, color = if (message.error) Color(0xFFFECDD3) else Color(0xFFE2E8F0), fontSize = 13.sp)
                Text(
                    if (isUser) "you" else "sonic",
                    color = Color(0xFF64748B), fontSize = 9.sp, modifier = Modifier.padding(top = 4.dp)
                )
            }
        }
    }
}

@Composable
private fun Composer(viewModel: SonicViewModel) {
    var text by remember { mutableStateOf("") }
    Row(
        modifier = Modifier.fillMaxWidth().navigationBarsPadding().background(Color(0xFF070C18)).padding(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconButton(onClick = { if (viewModel.listening) viewModel.stopListening() else viewModel.startListening() }) {
            Icon(
                imageVector = if (viewModel.listening) Icons.Filled.Stop else Icons.Filled.Mic,
                contentDescription = if (viewModel.listening) "Stop listening" else "Start listening",
                tint = if (viewModel.listening) Color(0xFF34D399) else Color(0xFF22D3EE)
            )
        }
        OutlinedTextField(
            value = if (viewModel.interim.isNotEmpty()) viewModel.interim else text,
            onValueChange = { text = it },
            modifier = Modifier.weight(1f),
            placeholder = { Text("Type to SONIC…", fontSize = 12.sp) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
            keyboardActions = KeyboardActions(onSend = { viewModel.send(text); text = "" }),
            maxLines = 3
        )
        IconButton(onClick = { viewModel.send(text); text = "" }, enabled = text.isNotBlank() && !viewModel.busy) {
            Icon(Icons.Filled.Send, contentDescription = "Send", tint = Color(0xFF22D3EE))
        }
    }
}

@Composable
private fun MemoryTab(viewModel: SonicViewModel) {
    val memories by viewModel.memories.collectAsStateWithLifecycle()
    var draft by remember { mutableStateOf("") }

    Column(Modifier.fillMaxSize().padding(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = draft,
                onValueChange = { draft = it },
                label = { Text("What should SONIC remember?", fontSize = 11.sp) },
                modifier = Modifier.weight(1f)
            )
            Spacer(Modifier.width(8.dp))
            Button(onClick = { viewModel.send("SONIC REMEMBER $draft"); draft = "" }, enabled = draft.isNotBlank()) {
                Text("Save", fontSize = 11.sp)
            }
        }
        Spacer(Modifier.height(8.dp))
        TextButton(onClick = { viewModel.send("SONIC CLEAR MEMORY") }) { Text("Clear all memories", fontSize = 11.sp) }
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(memories) { memory ->
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF0A1120))) {
                    Column(Modifier.padding(12.dp)) {
                        Text(memory.title, color = Color(0xFFE2E8F0), fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        Text(memory.content, color = Color(0xFF94A3B8), fontSize = 11.sp)
                        Text(memory.category, color = Color(0xFF22D3EE), fontSize = 9.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun PermissionsTab(
    onRequestMicrophone: () -> Unit,
    onRequestNotifications: () -> Unit,
    onToggleOverlay: () -> Unit,
    onRequestScreenCapture: () -> Unit
) {
    val items = listOf(
        PermissionRow(
            "Microphone",
            "Used for voice input with the platform recogniser. Audio goes to the device's speech service, never to a SONIC server.",
            "Request",
            onRequestMicrophone
        ),
        PermissionRow(
            "Notifications",
            "Used for reminders and the persistent floating-avatar notification. Without it, reminders stay silent.",
            "Request",
            onRequestNotifications
        ),
        PermissionRow(
            "Display over other apps",
            "Keeps the avatar visible over other apps. Android shows its own settings screen; SONIC never enables it for you.",
            "Open setting",
            onToggleOverlay
        ),
        PermissionRow(
            "Screen capture (MediaProjection)",
            "Android asks for consent every single capture. Only one frame is saved, a notification stays visible, and nothing runs in the background.",
            "Capture one frame",
            onRequestScreenCapture
        ),
        PermissionRow(
            "Installed apps",
            "QUERY_ALL_PACKAGES lets “SONIC OPEN APP name” find an app. It only launches apps you ask for.",
            "Explained",
            {}
        )
    )
    LazyColumn(Modifier.fillMaxSize().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item {
            Text(
                "Every permission is explained before it is requested. Nothing is granted silently, and every control can be switched off again.",
                color = Color(0xFF94A3B8), fontSize = 12.sp, modifier = Modifier.padding(bottom = 4.dp)
            )
        }
        items(items) { row ->
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF0A1120))) {
                Column(Modifier.padding(12.dp)) {
                    Text(row.name, color = Color(0xFFE2E8F0), fontWeight = FontWeight.Medium, fontSize = 13.sp)
                    Text(row.why, color = Color(0xFF94A3B8), fontSize = 11.sp, modifier = Modifier.padding(vertical = 4.dp))
                    Button(onClick = row.action) { Text(row.actionLabel, fontSize = 11.sp) }
                }
            }
        }
    }
}

@Composable
private fun SettingsTab(
    viewModel: SonicViewModel,
    onToggleOverlay: () -> Unit,
    onRequestScreenCapture: () -> Unit
) {
    var keyDraft by remember { mutableStateOf("") }
    var modelDraft by remember { mutableStateOf(viewModel.model) }

    Column(Modifier.fillMaxSize().padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF0A1120))) {
            Column(Modifier.padding(12.dp)) {
                Text("Floating avatar", color = Color(0xFFE2E8F0), fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                Text(
                    if (viewModel.overlayRunning) {
                        "Running over other apps. Tap the avatar to talk, drag to move, pinch to resize, long-press to shrink, × to stop."
                    } else {
                        "Off. Needs \"Display over other apps\". A persistent notification is always shown while it runs."
                    },
                    color = Color(0xFF94A3B8), fontSize = 11.sp, modifier = Modifier.padding(vertical = 4.dp)
                )
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Button(onClick = onToggleOverlay) {
                        Text(if (viewModel.overlayRunning) "Stop floating avatar" else "Start floating avatar", fontSize = 11.sp)
                    }
                    Button(onClick = onRequestScreenCapture) { Text("Capture screen", fontSize = 11.sp) }
                }
            }
        }

        Text("API key", color = Color(0xFFE2E8F0), fontSize = 12.sp, fontWeight = FontWeight.Medium)
        Text(
            if (viewModel.apiKeyMask.isBlank()) "Not configured" else "Stored: ${viewModel.apiKeyMask}",
            color = Color(0xFF94A3B8), fontSize = 11.sp
        )
        OutlinedTextField(
            value = keyDraft,
            onValueChange = { keyDraft = it },
            label = { Text("Gemini API key", fontSize = 11.sp) },
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier.fillMaxWidth()
        )
        Button(onClick = { viewModel.saveApiKey(keyDraft); keyDraft = "" }, enabled = keyDraft.isNotBlank()) {
            Text("Save key (Keystore-encrypted)", fontSize = 11.sp)
        }

        Spacer(Modifier.height(4.dp))
        Text("Model", color = Color(0xFFE2E8F0), fontSize = 12.sp, fontWeight = FontWeight.Medium)
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = modelDraft,
                onValueChange = { modelDraft = it },
                modifier = Modifier.weight(1f),
                label = { Text("model id", fontSize = 11.sp) }
            )
            Spacer(Modifier.width(8.dp))
            Button(onClick = { viewModel.setModel(modelDraft.trim()) }, enabled = modelDraft.isNotBlank()) { Text("Set", fontSize = 11.sp) }
        }

        Text("Language", color = Color(0xFFE2E8F0), fontSize = 12.sp, fontWeight = FontWeight.Medium)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("auto", "en", "bn").forEach { code ->
                Button(onClick = { viewModel.setLanguage(code) }) {
                    Text(if (code == "bn") "বাংলা" else code.uppercase(), fontSize = 11.sp)
                }
            }
        }

        Text("Personality", color = Color(0xFFE2E8F0), fontSize = 12.sp, fontWeight = FontWeight.Medium)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("friendly", "professional", "calm").forEach { id ->
                Button(onClick = { viewModel.setPersonality(id) }) { Text(id, fontSize = 10.sp) }
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Voice output", color = Color(0xFFE2E8F0), fontSize = 12.sp)
            Spacer(Modifier.width(8.dp))
            Button(onClick = { viewModel.setMuted(!viewModel.muted) }) {
                Text(if (viewModel.muted) "Muted — tap to unmute" else "On — tap to mute", fontSize = 11.sp)
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Continuous conversation", color = Color(0xFFE2E8F0), fontSize = 12.sp)
            Spacer(Modifier.width(8.dp))
            Button(onClick = { viewModel.setContinuous(!viewModel.continuous) }) {
                Text(if (viewModel.continuous) "On — reopens the mic" else "Off — tap to enable", fontSize = 11.sp)
            }
        }

        Text(
            "TTS engine: ${if (viewModel.ttsReady) "ready" else "unavailable"}. The key never leaves the device except in requests to the provider you chose.",
            color = Color(0xFF64748B), fontSize = 10.sp
        )
    }
}
