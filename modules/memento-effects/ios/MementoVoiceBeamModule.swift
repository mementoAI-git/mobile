import ExpoModulesCore
import SwiftUI
import UIKit

public class MementoVoiceBeamModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MementoVoiceBeam")

    View(MementoVoiceBeamView.self) {
      Prop("dark") { (view: MementoVoiceBeamView, value: Bool) in view.model.dark = value }
      Prop("cornerRadius") { (view: MementoVoiceBeamView, value: Double) in view.model.cornerRadius = value }
      Prop("sweepColors") { (view: MementoVoiceBeamView, value: [Double]) in view.model.sweepColors = value }
      Prop("lobeColors") { (view: MementoVoiceBeamView, value: [Double]) in view.model.lobeColors = value }
      Prop("presence") { (view: MementoVoiceBeamView, value: Double) in view.model.presence = value }
      Prop("speak") { (view: MementoVoiceBeamView, value: Double) in view.model.speak = value }
      Prop("flow") { (view: MementoVoiceBeamView, value: Double) in view.model.flow = value }
    }
  }
}

final class VoiceBeamModel: ObservableObject {
  @Published var dark = true
  @Published var cornerRadius = 0.0
  @Published var sweepColors: [Double] = []
  @Published var lobeColors: [Double] = []
  @Published var presence = 0.0
  @Published var speak = 0.0
  @Published var flow = 0.0
}

/// Hosts the SwiftUI canvas that draws the voice-call edge light.
final class MementoVoiceBeamView: ExpoView {
  let model = VoiceBeamModel()
  private lazy var host = UIHostingController(rootView: VoiceBeamCanvas(model: model))

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    isUserInteractionEnabled = false
    backgroundColor = .clear
    host.view.backgroundColor = .clear
    host.view.isUserInteractionEnabled = false
    host.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    host.view.frame = bounds
    addSubview(host.view)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    host.view.frame = bounds
  }
}

/// Mirrors, step for step, the react-native-skia scene it replaces (VoiceGlow.tsx): one layer
/// holding a blurred halo stroke, five radial lobes, the sharp edge line, and a dst-in fade towards
/// the middle of the screen. The group opacity multiplies into every paint, the fade included,
/// exactly as react-native-skia applies a Group's opacity. Skia's blur masks blur a shape's
/// coverage and then colour it with the shader, so the halo and the edge line are drawn the same
/// way: a blurred white stroke in a layer, then the sweep gradient painted source-in over it.
struct VoiceBeamCanvas: View {
  @ObservedObject var model: VoiceBeamModel

  static let edgeLineWidth = 2.0
  static let haloWidth = 8.0
  static let haloSpeakGrowth = 72.0
  static let haloBlur = 5.0
  static let haloSpeakBlur = 17.0
  static let restOpacity = 0.8
  static let speakOpacity = 1.0
  static let lobes = 5
  static let lobeHeight = 0.32
  /// SwiftUI's blur radius for one unit of Skia blur sigma (measured against the Skia renders).
  static var sigmaToRadius = 1.0

  var body: some View {
    Canvas { context, size in draw(&context, size) }
      .drawingGroup()
      .allowsHitTesting(false)
  }

  private func draw(_ context: inout GraphicsContext, _ size: CGSize) {
    let w = size.width
    let h = size.height
    let m = model
    guard w > 0, h > 0, m.sweepColors.count >= 8 else { return }
    let opacity = m.presence * (Self.restOpacity + m.speak * (Self.speakOpacity - Self.restOpacity))
    guard opacity > 0 else { return }
    let sweep = sweepShading(w)
    let rect = CGRect(origin: .zero, size: size)

    context.drawLayer { layer in
      // Halo: a wide stroke whose coverage is blurred, coloured by the turning sweep.
      var haloTarget = layer
      haloTarget.opacity = opacity * (m.dark ? 0.9 : 0.75)
      haloTarget.drawLayer { halo in
        halo.drawLayer { mask in
          mask.addFilter(.blur(radius: (Self.haloBlur + m.speak * Self.haloSpeakBlur) * Self.sigmaToRadius))
          mask.stroke(Self.borderPath(w, h, m.cornerRadius, 0), with: .color(.white),
                      lineWidth: Self.haloWidth + m.speak * Self.haloSpeakGrowth)
        }
        halo.blendMode = .sourceIn
        halo.fill(Path(rect), with: sweep)
      }

      // The swell along the base: five radial lobes, squashed from the base by the voice level.
      let radius = w * 0.36
      let maxScale = (h * Self.lobeHeight) / radius
      let phase = m.flow * .pi * 2
      for index in 0..<Self.lobes {
        let c = index * 3
        guard m.lobeColors.count >= c + 3 else { break }
        let drift = sin(phase + Double(index) * 1.3) * w * 0.1
        let lx = (w * (Double(index) + 0.5)) / Double(Self.lobes) + drift
        let rhythm = 0.55 + 0.45 * sin(phase * Double(2 + (index % 3)) + Double(index) * 1.9)
        let scaleY = max(0.001, m.speak * maxScale * rhythm)
        let color = (m.lobeColors[c], m.lobeColors[c + 1], m.lobeColors[c + 2])
        var lobe = layer
        lobe.opacity = opacity * 0.55
        lobe.translateBy(x: lx, y: h)
        lobe.scaleBy(x: 1, y: scaleY)
        lobe.translateBy(x: -lx, y: -h)
        let gradient = Gradient(stops: [
          .init(color: Self.color(color, 1), location: 0),
          .init(color: Self.color(color, 0.4), location: 0.45),
          .init(color: Self.color(color, 0), location: 1),
        ])
        lobe.fill(Path(ellipseIn: CGRect(x: lx - radius, y: h - radius, width: radius * 2, height: radius * 2)),
                  with: .radialGradient(gradient, center: CGPoint(x: lx, y: h), startRadius: 0, endRadius: radius))
      }

      // The thin light right on the edge: blur style "solid" keeps the stroke sharp inside and soft outside.
      let inset = Self.edgeLineWidth / 2
      let edge = Self.borderPath(w, h, max(0, m.cornerRadius - inset), inset)
      var lineTarget = layer
      lineTarget.opacity = opacity
      lineTarget.drawLayer { line in
        line.drawLayer { mask in
          mask.addFilter(.blur(radius: 1.5 * Self.sigmaToRadius))
          mask.stroke(edge, with: .color(.white), lineWidth: Self.edgeLineWidth)
        }
        line.stroke(edge, with: .color(.white), lineWidth: Self.edgeLineWidth)
        line.blendMode = .sourceIn
        line.fill(Path(rect), with: sweep)
      }

      // Fades everything out towards the middle of the screen.
      var fade = layer
      fade.opacity = opacity
      fade.blendMode = .destinationIn
      fade.fill(Path(rect), with: .linearGradient(
        Gradient(stops: [
          .init(color: Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0), location: 0),
          .init(color: Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0.75), location: 0.4),
          .init(color: Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 1), location: 1),
        ]),
        startPoint: .zero, endPoint: CGPoint(x: 0, y: h)))
    }
  }

  /// Skia's sweep starts at 3 o'clock and turns clockwise; so does SwiftUI's conic gradient.
  private func sweepShading(_ w: Double) -> GraphicsContext.Shading {
    let c = model.sweepColors
    let n = c.count / 4
    // Spelled out step by step: as one closure expression, Xcode 26's type
    // checker gives up on it and the app fails to compile.
    var stops: [Gradient.Stop] = []
    stops.reserveCapacity(n)
    for i in 0..<n {
      let base = i * 4
      let color = Color(.sRGB, red: c[base], green: c[base + 1], blue: c[base + 2], opacity: c[base + 3])
      let location: Double = n > 1 ? Double(i) / Double(n - 1) : 0
      stops.append(Gradient.Stop(color: color, location: location))
    }
    return .conicGradient(Gradient(stops: stops), center: CGPoint(x: w / 2, y: 0), angle: .radians(model.flow * .pi * 2))
  }

  private static func color(_ rgb: (Double, Double, Double), _ alpha: Double) -> Color {
    Color(.sRGB, red: rgb.0, green: rgb.1, blue: rgb.2, opacity: alpha)
  }

  /// The lower border, from the left edge at the top of the view, round the bottom corners, up the right edge.
  static func borderPath(_ width: Double, _ height: Double, _ radius: Double, _ inset: Double) -> Path {
    var path = Path()
    let left = inset
    let right = width - inset
    let bottom = height - inset
    path.move(to: CGPoint(x: left, y: 0))
    path.addLine(to: CGPoint(x: left, y: bottom - radius))
    path.addQuadCurve(to: CGPoint(x: left + radius, y: bottom), control: CGPoint(x: left, y: bottom))
    path.addLine(to: CGPoint(x: right - radius, y: bottom))
    path.addQuadCurve(to: CGPoint(x: right, y: bottom - radius), control: CGPoint(x: right, y: bottom))
    path.addLine(to: CGPoint(x: right, y: 0))
    return path
  }
}
