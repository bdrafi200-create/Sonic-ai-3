package com.sonicai.control.overlay

/**
 * The only bridge between the floating avatar and the running app.
 *
 * The overlay never talks to the AI provider itself: it hands the recognised
 * text to the same command interpreter the chat screen uses, so a voice command
 * and a typed command can never drift apart. If the app process is gone the
 * handler is null and the overlay says so instead of pretending.
 */
object OverlayBridge {
    @Volatile
    var onUtterance: ((String) -> Unit)? = null
}
