package com.sonicai.control.actions

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings

/**
 * Explicit, user-visible device actions. No accessibility scraping and no hidden taps:
 * every action is an intent the user could have triggered themselves.
 */
object DeviceActions {

    data class InstalledApp(val label: String, val packageName: String)

    fun listApps(context: Context): List<InstalledApp> {
        val pm = context.packageManager
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return pm.queryIntentActivities(intent, 0).map {
            InstalledApp(it.loadLabel(pm).toString(), it.activityInfo.packageName)
        }.distinctBy { it.packageName }.sortedBy { it.label }
    }

    fun findApp(context: Context, name: String): InstalledApp? =
        listApps(context).firstOrNull { it.label.contains(name, ignoreCase = true) }

    fun launchApp(context: Context, name: String): Result<String> {
        val app = findApp(context, name)
            ?: return Result.failure(IllegalStateException("No installed app matches \"$name\"."))
        val intent = context.packageManager.getLaunchIntentForPackage(app.packageName)
            ?: return Result.failure(IllegalStateException("${app.label} has no launcher activity."))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return runCatching {
            context.startActivity(intent)
            "Launched ${app.label}"
        }
    }

    fun openSettings(context: Context, screen: String? = null): Boolean {
        val action = when (screen?.lowercase()) {
            "wifi" -> Settings.ACTION_WIFI_SETTINGS
            "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS
            "apps" -> Settings.ACTION_APPLICATION_SETTINGS
            "display" -> Settings.ACTION_DISPLAY_SETTINGS
            "sound" -> Settings.ACTION_SOUND_SETTINGS
            else -> Settings.ACTION_SETTINGS
        }
        return runCatching {
            context.startActivity(Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        }.getOrDefault(false)
    }

    fun shareText(context: Context, text: String): Boolean = runCatching {
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, text)
        }
        context.startActivity(Intent.createChooser(send, "Share with").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
    }.getOrDefault(false)

    fun openUrl(context: Context, url: String): Boolean {
        if (!url.startsWith("http://") && !url.startsWith("https://")) return false
        return runCatching {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        }.getOrDefault(false)
    }
}
