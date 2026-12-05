import AVFoundation
import ExpoModulesCore

/// Story recordings are written as a series of finished AAC segments, so a crash or a
/// killed app loses at most the segment in progress. This joins them into one m4a with a
/// pass-through export (no re-encoding), and tells readable segments from a half-written one.
public class MementoRecordingFilesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MementoRecordingFiles")

    /// Seconds of audio in the file, or 0 when it can't be read (a segment cut off mid-write).
    AsyncFunction("audioDuration") { (path: String) async -> Double in
      await RecordingFiles.duration(of: RecordingFiles.fileURL(path))
    }

    /// Joins the readable inputs, in order, into `output` (m4a). Unreadable inputs are
    /// skipped. Returns the joined length in seconds; throws when nothing could be joined.
    AsyncFunction("joinAudio") { (inputs: [String], output: String) async throws -> Double in
      try await RecordingFiles.join(inputs.map(RecordingFiles.fileURL), to: RecordingFiles.fileURL(output))
    }

    /// Keeps a recording folder (and the files created in it, which inherit the class)
    /// writable while the phone is locked, so a take in a pocket keeps writing.
    Function("protectFolder") { (path: String) -> Bool in
      RecordingFiles.protectFolder(RecordingFiles.fileURL(path))
    }
  }
}

enum RecordingFilesError: Error, CustomStringConvertible {
  case nothingToJoin
  case exportUnavailable
  case exportFailed(String)

  var description: String {
    switch self {
    case .nothingToJoin: return "None of the recording segments could be read."
    case .exportUnavailable: return "Couldn't prepare the recording for saving."
    case .exportFailed(let reason): return "Couldn't join the recording: \(reason)"
    }
  }
}

enum RecordingFiles {
  static func fileURL(_ path: String) -> URL {
    if path.hasPrefix("file://"), let url = URL(string: path) { return url }
    return URL(fileURLWithPath: path)
  }

  static func protectFolder(_ url: URL) -> Bool {
    let manager = FileManager.default
    let protection = [FileAttributeKey.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]
    do {
      try manager.createDirectory(at: url, withIntermediateDirectories: true, attributes: protection)
      try manager.setAttributes(protection, ofItemAtPath: url.path)
      // The parent too: the finished recording is saved beside the take folders.
      try? manager.setAttributes(protection, ofItemAtPath: url.deletingLastPathComponent().path)
      return true
    } catch {
      return false
    }
  }

  static func duration(of url: URL) async -> Double {
    let asset = AVURLAsset(url: url)
    do {
      let tracks = try await asset.loadTracks(withMediaType: .audio)
      guard !tracks.isEmpty else { return 0 }
      let seconds = try await asset.load(.duration).seconds
      return seconds.isFinite && seconds > 0 ? seconds : 0
    } catch {
      return 0
    }
  }

  static func join(_ inputs: [URL], to output: URL) async throws -> Double {
    let composition = AVMutableComposition()
    guard let track = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else {
      throw RecordingFilesError.exportUnavailable
    }
    var cursor = CMTime.zero
    for url in inputs {
      let asset = AVURLAsset(url: url)
      guard
        let source = try? await asset.loadTracks(withMediaType: .audio).first,
        let length = try? await asset.load(.duration),
        length.seconds.isFinite, length.seconds > 0
      else { continue }
      do {
        try track.insertTimeRange(CMTimeRange(start: .zero, duration: length), of: source, at: cursor)
        cursor = CMTimeAdd(cursor, length)
      } catch {
        continue
      }
    }
    guard cursor.seconds > 0 else { throw RecordingFilesError.nothingToJoin }

    try? FileManager.default.removeItem(at: output)
    // Pass-through keeps the AAC as recorded; re-encode only if pass-through is refused.
    do {
      try await export(composition, preset: AVAssetExportPresetPassthrough, to: output)
    } catch {
      try? FileManager.default.removeItem(at: output)
      try await export(composition, preset: AVAssetExportPresetAppleM4A, to: output)
    }
    return cursor.seconds
  }

  private static func export(_ asset: AVAsset, preset: String, to output: URL) async throws {
    guard let session = AVAssetExportSession(asset: asset, presetName: preset) else {
      throw RecordingFilesError.exportUnavailable
    }
    session.outputURL = output
    session.outputFileType = .m4a
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      session.exportAsynchronously {
        switch session.status {
        case .completed:
          continuation.resume()
        default:
          continuation.resume(throwing: RecordingFilesError.exportFailed(session.error?.localizedDescription ?? "unknown error"))
        }
      }
    }
  }
}
