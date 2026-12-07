package io.mymemento.effects

import android.content.Context
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.SweepGradient
import android.os.Build
import android.view.View
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView

class MementoVoiceBeamModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MementoVoiceBeam")

    View(MementoVoiceBeamView::class) {
      Prop("dark") { view, value: Boolean -> view.dark = value; view.invalidate() }
      Prop("cornerRadius") { view, value: Double -> view.cornerRadius = value.toFloat(); view.invalidate() }
      Prop("sweepColors") { view, value: DoubleArray -> view.sweepColors = value; view.invalidate() }
      Prop("lobeColors") { view, value: DoubleArray -> view.lobeColors = value; view.invalidate() }
      Prop("presence") { view, value: Double -> view.presence = value.toFloat(); view.invalidate() }
      Prop("speak") { view, value: Double -> view.speak = value.toFloat(); view.invalidate() }
      Prop("flow") { view, value: Double -> view.flow = value.toFloat(); view.invalidate() }
    }
  }
}

/**
 * The voice-call edge light. Mirrors, step for step, the react-native-skia scene it replaces
 * (VoiceGlow.tsx): one layer holding a blurred halo stroke, five radial lobes, the sharp edge
 * line, and a dst-in fade towards the middle of the screen. The group opacity multiplies into
 * every paint, the fade included, exactly as react-native-skia applies a Group's opacity.
 * Android's canvas is Skia, so gradients, blur masks and blending are the same engine.
 */
class MementoVoiceBeamView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var dark = true
  var cornerRadius = 0f
  var sweepColors = DoubleArray(0)
  var lobeColors = DoubleArray(0)
  var presence = 0f
  var speak = 0f
  var flow = 0f

  private val halo = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
  private val lobe = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
  private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = EDGE_LINE_WIDTH
    maskFilter = BlurMaskFilter(blurRadius(1.5f), BlurMaskFilter.Blur.SOLID)
  }
  private val fade = Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN) }
  private val rotation = Matrix()
  private var haloBlur = -1f

  init {
    setWillNotDraw(false)
    // Blur mask filters are only drawn by the GPU renderer from Android 9.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) setLayerType(View.LAYER_TYPE_SOFTWARE, null)
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val density = resources.displayMetrics.density
    val w = width / density
    val h = height / density
    if (w <= 0f || h <= 0f || sweepColors.size < 8) return
    val opacity = presence * (REST_OPACITY + speak * (SPEAK_OPACITY - REST_OPACITY))
    if (opacity <= 0f) return

    canvas.save()
    canvas.scale(density, density)
    val layer = canvas.saveLayer(0f, 0f, w, h, null)

    val cx = w / 2f
    rotation.setRotate(flow * 360f, cx, 0f)
    val sweep = sweepShader(cx, 0f).apply { setLocalMatrix(rotation) }

    // Halo: a wide stroke whose coverage is blurred, coloured by the turning sweep.
    halo.strokeWidth = HALO_WIDTH + speak * HALO_SPEAK_GROWTH
    val blur = HALO_BLUR + speak * HALO_SPEAK_BLUR
    if (blur != haloBlur) {
      halo.maskFilter = BlurMaskFilter(blurRadius(blur), BlurMaskFilter.Blur.NORMAL)
      haloBlur = blur
    }
    halo.shader = sweep
    setAlpha(halo, opacity * if (dark) 0.9f else 0.75f)
    canvas.drawPath(borderPath(w, h, cornerRadius, 0f), halo)

    // The swell along the base: five radial lobes, squashed from the base by the voice level.
    val radius = w * 0.36f
    val maxScale = (h * LOBE_HEIGHT) / radius
    val phase = flow * Math.PI.toFloat() * 2f
    for (index in 0 until LOBES) {
      val drift = Math.sin((phase + index * 1.3f).toDouble()).toFloat() * w * 0.1f
      val lx = (w * (index + 0.5f)) / LOBES + drift
      val rhythm = 0.55f + 0.45f * Math.sin((phase * (2 + (index % 3)) + index * 1.9f).toDouble()).toFloat()
      val scaleY = Math.max(0.001f, speak * maxScale * rhythm)
      val c = index * 3
      if (lobeColors.size < c + 3) break
      lobe.shader = radialShader(lx, h, radius, lobeColors[c].toFloat(), lobeColors[c + 1].toFloat(), lobeColors[c + 2].toFloat())
      setAlpha(lobe, opacity * 0.55f)
      canvas.save()
      canvas.scale(1f, scaleY, lx, h)
      canvas.drawCircle(lx, h, radius, lobe)
      canvas.restore()
    }

    // The thin light right on the edge.
    val inset = EDGE_LINE_WIDTH / 2f
    line.shader = sweep
    setAlpha(line, opacity)
    canvas.drawPath(borderPath(w, h, Math.max(0f, cornerRadius - inset), inset), line)

    // Fades everything out towards the middle of the screen.
    fade.shader = linearShader(h)
    setAlpha(fade, opacity)
    canvas.drawRect(0f, 0f, w, h, fade)

    canvas.restoreToCount(layer)
    canvas.restore()
  }

  private fun sweepShader(cx: Float, cy: Float): Shader {
    val n = sweepColors.size / 4
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      SweepGradient(cx, cy, LongArray(n) { packColor(sweepColors, it * 4) }, null)
    } else {
      SweepGradient(cx, cy, IntArray(n) { intColor(sweepColors, it * 4) }, null)
    }
  }

  private fun radialShader(cx: Float, cy: Float, r: Float, red: Float, green: Float, blue: Float): Shader {
    val stops = floatArrayOf(0f, 0.45f, 1f)
    val rgba = doubleArrayOf(
      red.toDouble(), green.toDouble(), blue.toDouble(), 1.0,
      red.toDouble(), green.toDouble(), blue.toDouble(), 0.4,
      red.toDouble(), green.toDouble(), blue.toDouble(), 0.0,
    )
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      RadialGradient(cx, cy, r, LongArray(3) { packColor(rgba, it * 4) }, stops, Shader.TileMode.CLAMP)
    } else {
      RadialGradient(cx, cy, r, IntArray(3) { intColor(rgba, it * 4) }, stops, Shader.TileMode.CLAMP)
    }
  }

  private fun linearShader(h: Float): Shader {
    val stops = floatArrayOf(0f, 0.4f, 1f)
    val rgba = doubleArrayOf(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.75, 0.0, 0.0, 0.0, 1.0)
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      LinearGradient(0f, 0f, 0f, h, LongArray(3) { packColor(rgba, it * 4) }, stops, Shader.TileMode.CLAMP)
    } else {
      LinearGradient(0f, 0f, 0f, h, IntArray(3) { intColor(rgba, it * 4) }, stops, Shader.TileMode.CLAMP)
    }
  }

  private fun setAlpha(paint: Paint, alpha: Float) {
    val a = alpha.coerceIn(0f, 1f)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) paint.setColor(Color.pack(0f, 0f, 0f, a))
    else paint.alpha = Math.round(a * 255)
  }

  companion object {
    private const val EDGE_LINE_WIDTH = 2f
    private const val HALO_WIDTH = 8f
    private const val HALO_SPEAK_GROWTH = 72f
    private const val HALO_BLUR = 5f
    private const val HALO_SPEAK_BLUR = 17f
    private const val REST_OPACITY = 0.8f
    private const val SPEAK_OPACITY = 1f
    private const val LOBES = 5
    private const val LOBE_HEIGHT = 0.32f

    /** react-native-skia's BlurMask takes a sigma; Android's BlurMaskFilter takes a radius that Skia turns back into sigma = 0.57735 r + 0.5. */
    fun blurRadius(sigma: Float) = Math.max(0f, (sigma - 0.5f) / 0.57735f)

    fun packColor(c: DoubleArray, i: Int): Long =
      Color.pack(c[i].toFloat(), c[i + 1].toFloat(), c[i + 2].toFloat(), c[i + 3].toFloat())

    fun intColor(c: DoubleArray, i: Int): Int =
      Color.argb(Math.round(c[i + 3] * 255).toInt(), Math.round(c[i] * 255).toInt(), Math.round(c[i + 1] * 255).toInt(), Math.round(c[i + 2] * 255).toInt())

    /** The lower border, from the left edge at the top of the view, round the bottom corners, up the right edge. */
    fun borderPath(width: Float, height: Float, radius: Float, inset: Float): Path {
      val path = Path()
      val left = inset
      val right = width - inset
      val bottom = height - inset
      path.moveTo(left, 0f)
      path.lineTo(left, bottom - radius)
      path.quadTo(left, bottom, left + radius, bottom)
      path.lineTo(right - radius, bottom)
      path.quadTo(right, bottom, right, bottom - radius)
      path.lineTo(right, 0f)
      return path
    }
  }
}
