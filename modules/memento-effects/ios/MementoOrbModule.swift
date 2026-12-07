import ExpoModulesCore
import UIKit

public class MementoOrbModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MementoOrb")

    View(MementoOrbView.self) {
      // One frame of the thinking-orbs engine, drawn as-is. See encodeOrbFrame in effect-frames.ts for the layout.
      AsyncFunction("setFrame") { (view: MementoOrbView, frame: [Double]) in
        view.setOrbFrame(frame)
      }.runOnQueue(.main)
    }
  }
}

/// Draws the dots and lines of one orb frame with Core Graphics.
final class MementoOrbView: ExpoView {
  private var orbFrame: [Double] = []

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    isOpaque = false
    backgroundColor = .clear
    contentMode = .redraw
  }

  func setOrbFrame(_ next: [Double]) {
    orbFrame = next
    setNeedsDisplay()
  }

  override func draw(_ rect: CGRect) {
    let f = orbFrame
    guard f.count >= 3, let ctx = UIGraphicsGetCurrentContext() else { return }
    let zoom = CGFloat(f[0])
    let lines = Int(f[1])
    let dots = Int(f[2])
    guard f.count >= 3 + lines * 7 + dots * 5 else { return }
    ctx.saveGState()
    ctx.setShouldAntialias(true)
    ctx.scaleBy(x: zoom, y: zoom)
    var i = 3
    // lines first, so nodes sit on top of their edges
    for _ in 0..<lines {
      ctx.setStrokeColor(ink(f[i + 5], f[i + 6]))
      ctx.setLineWidth(CGFloat(f[i + 4]))
      ctx.move(to: CGPoint(x: f[i], y: f[i + 1]))
      ctx.addLine(to: CGPoint(x: f[i + 2], y: f[i + 3]))
      ctx.strokePath()
      i += 7
    }
    // dots are already z-sorted into draw order by the engine
    for _ in 0..<dots {
      let r = f[i + 2]
      ctx.setFillColor(ink(f[i + 3], f[i + 4]))
      ctx.fillEllipse(in: CGRect(x: f[i] - r, y: f[i + 1] - r, width: r * 2, height: r * 2))
      i += 5
    }
    ctx.restoreGState()
  }

  /// The grey is already quantised to 8 bits in JS.
  private func ink(_ grey: Double, _ alpha: Double) -> CGColor {
    CGColor(srgbRed: grey, green: grey, blue: grey, alpha: min(1, max(0, alpha)))
  }
}
