// Reads the lines of text on a photo of a page with Apple Vision. Plain Vision and ImageIO,
// no Expo, so the same file builds into a macOS command-line check.
import CoreGraphics
import Foundation
import ImageIO
import Vision

struct PageLine {
  let text: String
  let confidence: Float
  /// Fractions of the photo, measured from its top left once the photo is upright.
  let x: Double
  let y: Double
  let w: Double
  let h: Double
}

enum PageReaderError: Error {
  case unreadable
}

func readPageLines(at url: URL) throws -> [PageLine] {
  guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
        let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
  else { throw PageReaderError.unreadable }
  let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any]
  let raw = (properties?[kCGImagePropertyOrientation] as? NSNumber)?.uint32Value ?? 1
  let orientation = CGImagePropertyOrientation(rawValue: raw) ?? .up

  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.usesLanguageCorrection = true
  request.automaticallyDetectsLanguage = true

  let handler = VNImageRequestHandler(cgImage: image, orientation: orientation, options: [:])
  try handler.perform([request])

  return (request.results ?? []).compactMap { observation in
    guard let best = observation.topCandidates(1).first else { return nil }
    // Vision's boxes are normalised with the origin at the bottom left.
    let b = observation.boundingBox
    return PageLine(text: best.string, confidence: best.confidence, x: b.minX, y: 1 - b.maxY, w: b.width, h: b.height)
  }
}
