package io.mymemento.effects

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.os.Build
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView

class MementoOrbModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MementoOrb")

    View(MementoOrbView::class) {
      // One frame of the thinking-orbs engine, drawn as-is. See OrbFrame in ThinkingOrb.tsx for the layout.
      AsyncFunction("setFrame") { view: MementoOrbView, frame: DoubleArray ->
        view.post { view.setFrame(frame) }
      }
    }
  }
}

/**
 * Draws the dots and lines of one orb frame. Android's canvas is Skia, so circles and their
 * anti-aliasing come out the same as the react-native-skia version this replaces.
 */
class MementoOrbView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var frame = DoubleArray(0)
  private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
  private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }

  init {
    setWillNotDraw(false)
  }

  fun setFrame(next: DoubleArray) {
    frame = next
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val f = frame
    if (f.size < 3) return
    val zoom = f[0].toFloat()
    val lines = f[1].toInt()
    val dots = f[2].toInt()
    val density = resources.displayMetrics.density
    canvas.save()
    canvas.scale(density * zoom, density * zoom)
    var i = 3
    // lines first, so nodes sit on top of their edges
    repeat(lines) {
      ink(stroke, f[i + 5], f[i + 6])
      stroke.strokeWidth = f[i + 4].toFloat()
      canvas.drawLine(f[i].toFloat(), f[i + 1].toFloat(), f[i + 2].toFloat(), f[i + 3].toFloat(), stroke)
      i += 7
    }
    // dots are already z-sorted into draw order by the engine
    repeat(dots) {
      ink(fill, f[i + 3], f[i + 4])
      canvas.drawCircle(f[i].toFloat(), f[i + 1].toFloat(), f[i + 2].toFloat(), fill)
      i += 5
    }
    canvas.restore()
  }

  /** The grey is already quantised to 8 bits in JS; alpha stays a float like Skia's setColor(Float32Array). */
  private fun ink(paint: Paint, grey: Double, alpha: Double) {
    val g = grey.toFloat()
    val a = alpha.toFloat().coerceIn(0f, 1f)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      paint.setColor(Color.pack(g, g, g, a))
    } else {
      paint.color = Color.argb(Math.round(a * 255), Math.round(g * 255), Math.round(g * 255), Math.round(g * 255))
    }
  }
}
