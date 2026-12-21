// Counting words on a page: JS hands over a photo's file URL and gets the lines of text back.
// Nothing leaves the device; the photo is deleted by the caller once it is read.
import ExpoModulesCore

internal final class UnreadablePhotoException: Exception {
  override var reason: String {
    "That photo could not be read."
  }
}

public class MarginaliaOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MarginaliaOcr")

    Function("isAvailable") { () -> Bool in
      true
    }

    AsyncFunction("readPage") { (uri: String) -> [[String: Any]] in
      guard let url = URL(string: uri), url.isFileURL else { throw UnreadablePhotoException() }
      let lines: [PageLine]
      do {
        lines = try readPageLines(at: url)
      } catch PageReaderError.unreadable {
        throw UnreadablePhotoException()
      }
      return lines.map { line in
        [
          "text": line.text,
          "confidence": Double(line.confidence),
          "box": ["x": line.x, "y": line.y, "w": line.w, "h": line.h],
        ]
      }
    }
  }
}
