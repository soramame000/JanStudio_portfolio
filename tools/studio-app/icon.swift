import AppKit

let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
let image = NSImage(size: NSSize(width: 1024, height: 1024))
image.lockFocus()
NSColor(red: 8/255, green: 15/255, blue: 21/255, alpha: 1).setFill()
NSBezierPath(roundedRect: NSRect(x: 24, y: 24, width: 976, height: 976), xRadius: 220, yRadius: 220).fill()
NSColor(red: 6/255, green: 76/255, blue: 1, alpha: 1).setFill()
NSBezierPath(rect: NSRect(x: 144, y: 150, width: 736, height: 80)).fill()
let paragraph = NSMutableParagraphStyle(); paragraph.alignment = .center
let text: NSString = "JAN"
text.draw(in: NSRect(x: 80, y: 300, width: 864, height: 410), withAttributes: [.font: NSFont.systemFont(ofSize: 330, weight: .black), .foregroundColor: NSColor(red: 232/255, green: 229/255, blue: 219/255, alpha: 1), .paragraphStyle: paragraph, .kern: -14])
image.unlockFocus()
for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let pixels = size * scale
        let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        bitmap.size = NSSize(width: size, height: size)
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
        image.draw(in: NSRect(x: 0, y: 0, width: size, height: size))
        NSGraphicsContext.restoreGraphicsState()
        let name = "icon_\(size)x\(size)\(scale == 2 ? "@2x" : "").png"
        try bitmap.representation(using: .png, properties: [:])!.write(to: folder.appendingPathComponent(name))
    }
}
