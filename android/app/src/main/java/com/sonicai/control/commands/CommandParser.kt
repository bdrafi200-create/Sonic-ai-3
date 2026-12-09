package com.sonicai.control.commands

/**
 * The same command grammar the web app uses, trimmed to the actions the Android build
 * actually performs. Unknown commands are reported, never silently sent to the model.
 */
data class SonicCommand(
    val id: String,
    val args: Map<String, String> = emptyMap(),
    val needsConfirm: Boolean = false,
    val source: String = "command"
)

object CommandParser {

    private data class Rule(val id: String, val regex: Regex, val args: List<String>, val confirm: Boolean = false)

    private val rules = listOf(
        Rule("voice.listen", Regex("^sonic\\s+listen$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("voice.stopListening", Regex("^sonic\\s+stop\\s+listening$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("voice.mute", Regex("^sonic\\s+mute$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("voice.unmute", Regex("^sonic\\s+unmute$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("memory.remember", Regex("^sonic\\s+remember\\s+(.+)$", RegexOption.IGNORE_CASE), listOf("content")),
        Rule("memory.show", Regex("^sonic\\s+show\\s+memory$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("memory.clear", Regex("^sonic\\s+clear\\s+memory$", RegexOption.IGNORE_CASE), emptyList(), confirm = true),
        Rule("apps.open", Regex("^sonic\\s+open\\s+app\\s+(.+)$", RegexOption.IGNORE_CASE), listOf("app")),
        Rule("apps.find", Regex("^sonic\\s+find\\s+app\\s+(.+)$", RegexOption.IGNORE_CASE), listOf("app")),
        Rule("device.settings", Regex("^sonic\\s+open\\s+settings$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("device.share", Regex("^sonic\\s+share\\s+(.+)$", RegexOption.IGNORE_CASE), listOf("content")),
        Rule("device.status", Regex("^sonic\\s+device\\s+status$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("web.open", Regex("^sonic\\s+open\\s+website\\s+(.+)$", RegexOption.IGNORE_CASE), listOf("url")),
        Rule("general.status", Regex("^sonic\\s+status$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("general.help", Regex("^sonic\\s+help$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("general.stop", Regex("^sonic\\s+(stop|cancel)$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("general.pause", Regex("^sonic\\s+pause$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("general.rest", Regex("^sonic\\s+(rest|sleep)$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("overlay.start", Regex("^sonic\\s+(show|start)\\s+(avatar|overlay)$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("overlay.stop", Regex("^sonic\\s+(hide|stop)\\s+(avatar|overlay)$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("device.screenshot", Regex("^sonic\\s+take\\s+screenshot$", RegexOption.IGNORE_CASE), emptyList()),
        Rule("reminder.create", Regex("^sonic\\s+remind\\s+me\\s+(.+?)\\s+at\\s+(.+)$", RegexOption.IGNORE_CASE), listOf("text", "when")),
        Rule("settings.personality", Regex("^sonic\\s+set\\s+personality\\s+(.+)$", RegexOption.IGNORE_CASE), listOf("personality")),
        Rule("settings.language", Regex("^sonic\\s+set\\s+language\\s+(.+)$", RegexOption.IGNORE_CASE), listOf("language"))
    )

    fun looksLikeCommand(text: String): Boolean = Regex("^\\s*sonic\\b", RegexOption.IGNORE_CASE).containsMatchIn(text)

    fun parse(input: String): SonicCommand? {
        val text = input.replace(Regex("\\s+"), " ").trim()
        for (rule in rules) {
            val match = rule.regex.find(text) ?: continue
            val args = rule.args.mapIndexed { index, name ->
                name to (match.groupValues.getOrNull(index + 1)?.trim().orEmpty())
            }.toMap()
            return SonicCommand(rule.id, args, rule.confirm)
        }
        return null
    }

    fun detectIntent(input: String): SonicCommand? {
        val text = input.replace(Regex("\\s+"), " ").trim()
        Regex("^(?:stop|stop\\s+it|be\\s+quiet|quiet)$", RegexOption.IGNORE_CASE)
            .find(text)?.let { return SonicCommand("general.stop", source = "natural") }
        Regex("^(?:pause|hold\\s+on)$", RegexOption.IGNORE_CASE)
            .find(text)?.let { return SonicCommand("general.pause", source = "natural") }
        Regex("^(?:mute|mute\\s+yourself|silence)$", RegexOption.IGNORE_CASE)
            .find(text)?.let { return SonicCommand("voice.mute", source = "natural") }
        Regex("^(?:cancel|never\\s+mind|forget\\s+it)$", RegexOption.IGNORE_CASE)
            .find(text)?.let { return SonicCommand("general.stop", source = "natural") }
        Regex("^(?:start\\s+listening|listen\\s+to\\s+me)$", RegexOption.IGNORE_CASE)
            .find(text)?.let { return SonicCommand("voice.listen", source = "natural") }
        Regex("^(?:please\\s+)?remind\\s+me\\s+(?:to\\s+)?(.+?)\\s+(?:at|by)\\s+(.+)$", RegexOption.IGNORE_CASE)
            .find(text)?.let {
                return SonicCommand("reminder.create", mapOf("text" to it.groupValues[1].trim(), "when" to it.groupValues[2].trim()), source = "natural")
            }
        Regex("^(?:please\\s+)?remember\\s+(?:that\\s+)?(.+)$", RegexOption.IGNORE_CASE)
            .find(text)?.let {
                return SonicCommand("memory.remember", mapOf("content" to it.groupValues[1].trim()), source = "natural")
            }
        return null
    }
}
