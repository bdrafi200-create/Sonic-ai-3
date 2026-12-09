package com.sonicai.control

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.darkColorScheme
import androidx.compose.ui.graphics.Color
import com.sonicai.control.ui.SonicApp
import com.sonicai.control.ui.SonicViewModel

private val SonicColors = darkColorScheme(
    primary = Color(0xFF22D3EE),
    secondary = Color(0xFF34D399),
    background = Color(0xFF04070F),
    surface = Color(0xFF0A1120),
    onPrimary = Color(0xFF04121A),
    onBackground = Color(0xFFE2E8F0),
    onSurface = Color(0xFFE2E8F0),
    error = Color(0xFFFB7185)
)

class MainActivity : ComponentActivity() {

    private val viewModel: SonicViewModel by viewModels()

    private val microphone = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) viewModel.startListening()
        else viewModel.statusMessage = "Microphone permission was denied — voice input is unavailable."
    }

    private val notifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        viewModel.statusMessage = if (granted) "Notifications enabled for reminders." else "Notifications denied — reminders will stay silent."
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        }

        setContent {
            MaterialTheme(colorScheme = SonicColors) {
                Surface(color = SonicColors.background) {
                    SonicApp(
                        viewModel = viewModel,
                        onRequestMicrophone = { microphone.launch(Manifest.permission.RECORD_AUDIO) },
                        onRequestNotifications = {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                notifications.launch(Manifest.permission.POST_NOTIFICATIONS)
                            } else {
                                viewModel.statusMessage = "Notifications do not need a runtime permission on this Android version."
                            }
                        }
                    )
                }
            }
        }
    }
}
