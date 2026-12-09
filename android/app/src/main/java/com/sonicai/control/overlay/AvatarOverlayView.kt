package com.sonicai.control.overlay

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * The floating avatar itself: a holographic core with an expressive face.
 *
 * Drawn with the platform Canvas rather than OpenGL so it stays cheap on low-RAM
 * devices and never competes with another app's GPU work. It only draws; the
 * service owns the window, the voice session and the command bridge.
 */
@SuppressLint("ViewConstructor")
class AvatarOverlayView(context: Context) : View(context) {

    enum class AvatarState(val label: String, val color: Int) {
        IDLE("Idle", Color.parseColor("#22D3EE")),
        LISTENING("Listening", Color.parseColor("#34D399")),
        THINKING("Thinking", Color.parseColor("#A78BFA")),
        SPEAKING("Speaking", Color.parseColor("#67E8F9")),
        EXECUTING("Executing", Color.parseColor("#38BDF8")),
        SUCCESS("Done", Color.parseColor("#6EE7B7")),
        ERROR("Error", Color.parseColor("#FB7185")),
        OFFLINE("Offline", Color.parseColor("#64748B")),
        RESTING("Resting", Color.parseColor("#38BDF8"));

        companion object {
            @Suppress("DEPRECATION")
            fun from(value: String?): AvatarState =
                values().firstOrNull { it.name.equals(value, ignoreCase = true) } ?: IDLE
        }
    }

    var state: AvatarState = AvatarState.IDLE
        set(value) {
            field = value
            postInvalidateOnAnimation()
        }

    /** 0..1 microphone or speech amplitude, used for the mouth. */
    var level: Float = 0f
        set(value) {
            field = value.coerceIn(0f, 1f)
        }

    var compact: Boolean = false
        set(value) {
            field = value
            requestLayout()
            postInvalidateOnAnimation()
        }

    var onStop: (() -> Unit)? = null
    var onTap: (() -> Unit)? = null
    var onLongPress: (() -> Unit)? = null
    var onMove: ((Float, Float) -> Unit)? = null
    var onResize: ((Int) -> Unit)? = null

    private val density = resources.displayMetrics.density
    private val orbPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }
    private val facePaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val closeRect = RectF()

    private var pointerId = -1
    private var downX = 0f
    private var downY = 0f
    private var lastX = 0f
    private var lastY = 0f
    private var downAt = 0L
    private var pinching = false
    private var pinchStart = 0f
    private var startSize = 0
    private var moved = false
    private var longPressFired = false

    private val longPress = Runnable {
        if (!moved) {
            longPressFired = true
            onLongPress?.invoke()
        }
    }

    private val ticker = object : Runnable {
        override fun run() {
            invalidate()
            postDelayed(this, 40L)
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        postDelayed(ticker, 40L)
    }

    override fun onDetachedFromWindow() {
        removeCallbacks(ticker)
        removeCallbacks(longPress)
        super.onDetachedFromWindow()
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val size = min(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
        setMeasuredDimension(size, size)
    }

    private fun closeButtonRadius() = 11f * density
    private fun closeCenterX() = width - 14f * density
    private fun closeCenterY() = 14f * density

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                pointerId = event.getPointerId(0)
                downX = event.rawX
                downY = event.rawY
                lastX = downX
                lastY = downY
                downAt = SystemClock.uptimeMillis()
                moved = false
                longPressFired = false
                pinching = false
                postDelayed(longPress, 550L)
            }

            MotionEvent.ACTION_POINTER_DOWN -> {
                if (event.pointerCount >= 2) {
                    pinching = true
                    moved = true
                    removeCallbacks(longPress)
                    pinchStart = distance(event)
                    startSize = max(width, height)
                }
            }

            MotionEvent.ACTION_MOVE -> {
                if (pinching && event.pointerCount >= 2) {
                    val scale = distance(event) / max(pinchStart, 1f)
                    onResize?.invoke((startSize * scale).toInt())
                } else {
                    val dx = event.rawX - lastX
                    val dy = event.rawY - lastY
                    if (abs(event.rawX - downX) > 6f * density || abs(event.rawY - downY) > 6f * density) {
                        moved = true
                        removeCallbacks(longPress)
                    }
                    if (moved) onMove?.invoke(dx, dy)
                    lastX = event.rawX
                    lastY = event.rawY
                }
            }

            MotionEvent.ACTION_UP -> {
                removeCallbacks(longPress)
                val elapsed = SystemClock.uptimeMillis() - downAt
                val dx = abs(event.rawX - downX)
                val dy = abs(event.rawY - downY)
                if (!moved && elapsed < 550L && dx < 12f * density && dy < 12f * density) {
                    val insideClose = hypot(event.x - closeCenterX(), event.y - closeCenterY()) <= closeButtonRadius() * 1.6f
                    if (insideClose) onStop?.invoke() else onTap?.invoke()
                }
                pointerId = -1
                pinching = false
            }

            MotionEvent.ACTION_CANCEL -> {
                removeCallbacks(longPress)
                pointerId = -1
                pinching = false
            }
        }
        return true
    }

    private fun distance(event: MotionEvent): Float {
        if (event.pointerCount < 2) return 1f
        val dx = event.getX(0) - event.getX(1)
        val dy = event.getY(0) - event.getY(1)
        return hypot(dx, dy)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        val t = SystemClock.uptimeMillis() / 1000f
        val cx = w / 2f
        val cy = h / 2f
        val radius = min(w, h) * if (compact) 0.40f else 0.34f
        val color = state.color

        // ambient glow
        orbPaint.shader = RadialGradient(
            cx, cy, radius * 1.55f,
            intArrayOf(withAlpha(color, 0.34f), withAlpha(color, 0.10f), Color.TRANSPARENT),
            floatArrayOf(0f, 0.55f, 1f),
            Shader.TileMode.CLAMP
        )
        orbPaint.style = Paint.Style.FILL
        canvas.drawCircle(cx, cy, radius * 1.55f, orbPaint)
        orbPaint.shader = null

        // core
        orbPaint.shader = RadialGradient(
            cx - radius * 0.25f, cy - radius * 0.30f, radius * 1.4f,
            intArrayOf(withAlpha(color, 0.55f), withAlpha(color, 0.18f), Color.TRANSPARENT),
            floatArrayOf(0f, 0.6f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawCircle(cx, cy, radius, orbPaint)
        orbPaint.shader = null

        linePaint.color = withAlpha(color, 0.55f)
        linePaint.strokeWidth = max(1.2f, radius * 0.012f)
        canvas.drawCircle(cx, cy, radius * 0.98f, linePaint)

        // listening pulse
        if (state == AvatarState.LISTENING) {
            val pulse = (sin(t * 3.2f) + 1f) / 2f
            linePaint.color = withAlpha(color, 0.45f - pulse * 0.30f)
            linePaint.strokeWidth = max(1.5f, radius * 0.02f)
            canvas.drawCircle(cx, cy, radius * (1.02f + pulse * 0.16f), linePaint)
        }

        // blink
        val cycle = t % 5.4f
        val blink = when {
            cycle > 5.2f -> sin(((cycle - 5.2f) / 0.2f) * Math.PI.toFloat()).coerceIn(0f, 1f)
            else -> 0f
        }
        val resting = state == AvatarState.RESTING
        val eyeOpen = if (resting) 0.06f else (1f - blink * 0.92f)

        val eyeY = cy - radius * 0.10f
        val eyeW = radius * 0.19f
        val eyeH = radius * 0.14f * eyeOpen
        val browLift = when (state) {
            AvatarState.ERROR -> radius * 0.06f
            AvatarState.THINKING -> radius * 0.03f
            else -> 0f
        }

        for (side in intArrayOf(-1, 1)) {
            val ex = cx + side * radius * 0.38f

            fillPaint.color = withAlpha(Color.WHITE, 0.92f)
            canvas.drawOval(ex - eyeW, eyeY - eyeH, ex + eyeW, eyeY + eyeH, fillPaint)

            if (eyeH > radius * 0.02f) {
                val irisR = min(eyeW * 0.62f, eyeH * 1.0f)
                fillPaint.color = color
                canvas.drawCircle(ex, eyeY, irisR, fillPaint)
                fillPaint.color = withAlpha(Color.BLACK, 0.85f)
                canvas.drawCircle(ex, eyeY, irisR * 0.45f, fillPaint)
                fillPaint.color = withAlpha(Color.WHITE, 0.95f)
                canvas.drawCircle(ex - irisR * 0.3f, eyeY - irisR * 0.3f, max(1f, irisR * 0.22f), fillPaint)
            }

            // brow
            linePaint.color = withAlpha(color, 0.85f)
            linePaint.strokeWidth = max(1.6f, radius * 0.026f)
            val inner = ex + side * radius * 0.15f
            val outer = ex - side * radius * 0.15f
            val innerY = eyeY - radius * 0.26f - browLift
            val outerY = eyeY - radius * 0.28f + browLift * 0.3f
            canvas.drawLine(outer, outerY, inner, innerY, linePaint)
        }

        // mouth
        val mouthY = cy + radius * 0.40f
        val speaking = state == AvatarState.SPEAKING
        val amplitude = if (speaking) max(0.35f, level) else level
        if (speaking || amplitude > 0.08f) {
            val w2 = radius * 0.20f
            val h2 = radius * (0.04f + amplitude * 0.18f)
            fillPaint.color = withAlpha(Color.BLACK, 0.9f)
            canvas.drawOval(cx - w2, mouthY - h2, cx + w2, mouthY + h2, fillPaint)
            linePaint.color = withAlpha(color, 0.9f)
            linePaint.strokeWidth = max(1.4f, radius * 0.024f)
            canvas.drawOval(cx - w2, mouthY - h2, cx + w2, mouthY + h2, linePaint)
        } else {
            val smile = when (state) {
                AvatarState.SUCCESS -> radius * 0.10f
                AvatarState.ERROR -> -radius * 0.08f
                AvatarState.RESTING -> radius * 0.01f
                else -> radius * 0.05f
            }
            val path = android.graphics.Path()
            path.moveTo(cx - radius * 0.18f, mouthY)
            path.quadTo(cx, mouthY + smile, cx + radius * 0.18f, mouthY)
            linePaint.color = withAlpha(color, 0.9f)
            linePaint.strokeWidth = max(1.8f, radius * 0.032f)
            canvas.drawPath(path, linePaint)
        }

        // close control (always available: an immediate stop)
        closeRect.set(
            closeCenterX() - closeButtonRadius(),
            closeCenterY() - closeButtonRadius(),
            closeCenterX() + closeButtonRadius(),
            closeCenterY() + closeButtonRadius()
        )
        fillPaint.color = withAlpha(Color.BLACK, 0.55f)
        canvas.drawCircle(closeCenterX(), closeCenterY(), closeButtonRadius(), fillPaint)
        linePaint.color = withAlpha(Color.WHITE, 0.9f)
        linePaint.strokeWidth = max(1.4f, 1.8f * density)
        val arm = closeButtonRadius() * 0.42f
        canvas.drawLine(
            closeCenterX() - arm, closeCenterY() - arm,
            closeCenterX() + arm, closeCenterY() + arm, linePaint
        )
        canvas.drawLine(
            closeCenterX() + arm, closeCenterY() - arm,
            closeCenterX() - arm, closeCenterY() + arm, linePaint
        )
    }

    private fun withAlpha(color: Int, alpha: Float): Int {
        val a = (alpha.coerceIn(0f, 1f) * 255).toInt()
        return Color.argb(a, Color.red(color), Color.green(color), Color.blue(color))
    }
}
