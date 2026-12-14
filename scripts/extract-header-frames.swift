import AppKit
import AVFoundation
import Foundation

// Uso: swift scripts/extract-header-frames.swift assets/header-video.mp4 assets/header-frames 136
let input = CommandLine.arguments[1]
let output = CommandLine.arguments[2]
let count = Int(CommandLine.arguments[3]) ?? 136
let asset = AVURLAsset(url: URL(fileURLWithPath: input))
let duration = CMTimeGetSeconds(asset.duration)
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.requestedTimeToleranceBefore = CMTime(seconds: 0.05, preferredTimescale: 600)
generator.requestedTimeToleranceAfter = CMTime(seconds: 0.05, preferredTimescale: 600)
generator.maximumSize = CGSize(width: 1280, height: 720)
try FileManager.default.createDirectory(atPath: output, withIntermediateDirectories: true)

for index in 0..<count {
    let seconds = (duration - 0.04) * Double(index) / Double(count - 1)
    let time = CMTime(seconds: seconds, preferredTimescale: 600)
    let image = try generator.copyCGImage(at: time, actualTime: nil)
    let bitmap = NSBitmapImageRep(cgImage: image)
    guard let data = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.72]) else {
        throw NSError(domain: "HeaderFrames", code: 1)
    }
    let name = String(format: "f_%04d.jpg", index + 1)
    try data.write(to: URL(fileURLWithPath: output).appendingPathComponent(name))
}
print("Gerados \(count) frames JPG de \(duration) segundos em \(output)")
