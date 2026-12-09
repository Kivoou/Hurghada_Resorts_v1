// swift-tools-version: 6.2
// ResortDesign — SwiftUI design system (iOS only). Depends on ResortCore; no resources (palette is generated Swift).
import PackageDescription

let package = Package(
    name: "ResortDesign",
    platforms: [.iOS("27.0")],
    products: [.library(name: "ResortDesign", targets: ["ResortDesign"])],
    dependencies: [.package(path: "../ResortCore")],
    targets: [
        .target(
            name: "ResortDesign",
            dependencies: [.product(name: "ResortCore", package: "ResortCore")],
            swiftSettings: [.treatAllWarnings(as: .error)]
        ),
    ],
    swiftLanguageModes: [.v6]
)
