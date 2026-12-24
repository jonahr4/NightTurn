// Encodes a list of PNG frames into an H.264 .mp4 at 30 fps, for the App Store preview mockup.
// Uses AVFoundation, so it needs no ffmpeg.
//
//   swift scripts/encode-preview.swift manifest.json out.mp4 886 1920
//
// manifest.json: [{ "file": "a.png", "hold": 30, "fade": 12 }, ...]
// `hold` is how many frames to show the image; `fade` is how many frames to crossfade into it
// from the previous image first. No audio track (a real submission needs one; see the README).
import AVFoundation
import CoreGraphics
import Foundation
import ImageIO

struct Item: Decodable { let file: String; let hold: Int; let fade: Int }

let args = CommandLine.arguments
guard args.count == 5, let width = Int(args[3]), let height = Int(args[4]) else {
  FileHandle.standardError.write("usage: encode-preview.swift manifest.json out.mp4 width height\n".data(using: .utf8)!)
  exit(2)
}
let items = try JSONDecoder().decode([Item].self, from: Data(contentsOf: URL(fileURLWithPath: args[1])))
let out = URL(fileURLWithPath: args[2])
try? FileManager.default.removeItem(at: out)

func load(_ path: String) -> CGImage {
  guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fatalError("cannot read \(path)") }
  return img
}

let writer = try AVAssetWriter(outputURL: out, fileType: .mp4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264,
  AVVideoWidthKey: width,
  AVVideoHeightKey: height,
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: 10_000_000,
    AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
    AVVideoExpectedSourceFrameRateKey: 30,
  ],
])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
  kCVPixelBufferWidthKey as String: width,
  kCVPixelBufferHeightKey as String: height,
])
writer.add(input)
writer.startWriting()
writer.startSession(atSourceTime: .zero)

let rect = CGRect(x: 0, y: 0, width: width, height: height)
var frame: Int64 = 0
func emit(_ a: CGImage, _ b: CGImage? = nil, _ t: CGFloat = 0) {
  while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.005) }
  var pb: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pb)
  guard let buf = pb else { fatalError("no pixel buffer") }
  CVPixelBufferLockBaseAddress(buf, [])
  let ctx = CGContext(data: CVPixelBufferGetBaseAddress(buf), width: width, height: height, bitsPerComponent: 8,
                      bytesPerRow: CVPixelBufferGetBytesPerRow(buf), space: CGColorSpace(name: CGColorSpace.sRGB)!,
                      bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue)!
  ctx.interpolationQuality = .high
  ctx.draw(a, in: rect)
  if let b = b { ctx.setAlpha(t); ctx.draw(b, in: rect) }
  CVPixelBufferUnlockBaseAddress(buf, [])
  adaptor.append(buf, withPresentationTime: CMTime(value: frame, timescale: 30))
  frame += 1
}

var prev: CGImage?
for item in items {
  let img = load(item.file)
  if let p = prev, item.fade > 0 {
    for k in 1...item.fade { emit(p, img, CGFloat(k) / CGFloat(item.fade + 1)) }
  }
  for _ in 0..<item.hold { emit(img) }
  prev = img
}
input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
if writer.status != .completed { fatalError("writer failed: \(String(describing: writer.error))") }
print("wrote \(out.path): \(frame) frames, \(String(format: "%.1f", Double(frame) / 30)) s")
