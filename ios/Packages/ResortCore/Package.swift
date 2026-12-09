// swift-tools-version: 6.2
// ResortCore — pure Swift, Foundation only. Builds and tests on Linux and Darwin (ios/docs/PLAN.md §5.1).
import PackageDescription

let strict: [SwiftSetting] = [.treatAllWarnings(as: .error)]

let package = Package(
    name: "ResortCore",
    platforms: [.iOS("27.0"), .macOS("26.0")],
    products: [.library(name: "ResortCore", targets: ["ResortCore"])],
    dependencies: [],
    targets: [
        .target(name: "ResortCore", swiftSettings: strict),
        .testTarget(name: "ResortCoreTests", dependencies: ["ResortCore"], exclude: ["Fixtures"], swiftSettings: strict),
    ],
    swiftLanguageModes: [.v6]
)
