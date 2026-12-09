import Foundation
import MetricKit
import OSLog

/// Local diagnostics replacing Xcode's console for a Mac-less owner (plan S-11, D-19): logger, signposts,
/// MetricKit payload files and an unclean-exit marker. Nothing leaves the device unless the owner shares it.
nonisolated final class Diagnostics: NSObject, MXMetricManagerSubscriber, @unchecked Sendable {  // guard:allow MetricKit callbacks; immutable state
    static let shared = Diagnostics()

    let log = Logger(subsystem: "io.github.kivoou.hurghadaresorts", category: "app")
    let signposter = OSSignposter(subsystem: "io.github.kivoou.hurghadaresorts", category: "performance")

    private let folder: URL = URL.applicationSupportDirectory.appendingPathComponent("Diagnostics", isDirectory: true)
    private var markerURL: URL { folder.appendingPathComponent("running.marker") }

    /// Set when the previous session ended without reaching the background (crash, kill, watchdog).
    let previousSessionEndedUnexpectedly: Bool

    override private init() {
        let folder = URL.applicationSupportDirectory.appendingPathComponent("Diagnostics", isDirectory: true)
        previousSessionEndedUnexpectedly = FileManager.default.fileExists(atPath: folder.appendingPathComponent("running.marker").path)
        super.init()
        _ = try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)  // guard:allow try? best effort
        MXMetricManager.shared.add(self)
    }

    func launchStarted() { _ = FileManager.default.createFile(atPath: markerURL.path, contents: Data()) }

    func cleanExit() { _ = try? FileManager.default.removeItem(at: markerURL) }  // guard:allow try? best effort

    func didReceive(_ payloads: [MXDiagnosticPayload]) {
        for payload in payloads {
            let name = "diagnostic-\(Int(Date.now.timeIntervalSince1970)).json"
            _ = try? payload.jsonRepresentation().write(to: folder.appendingPathComponent(name))  // guard:allow try? best effort
        }
    }

    /// Stored MetricKit diagnostic files, newest first.
    func payloadFiles() -> [URL] {
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []  // guard:allow try? listing
        return files.filter { $0.lastPathComponent.hasPrefix("diagnostic-") }.sorted { $0.lastPathComponent > $1.lastPathComponent }
    }

    /// The app's recent log lines (this process).
    func recentLog(limit: Int = 500) -> [String] {
        guard let store = try? OSLogStore(scope: .currentProcessIdentifier) else { return [] }  // guard:allow try? optional log access
        let since = store.position(timeIntervalSinceLatestBoot: 0)
        let entries = (try? store.getEntries(at: since)) ?? AnySequence([])  // guard:allow try? optional log access
        let lines = entries.compactMap { $0 as? OSLogEntryLog }
            .filter { $0.subsystem == "io.github.kivoou.hurghadaresorts" }
            .map { "\($0.date.formatted(date: .omitted, time: .standard)) [\($0.category)] \($0.composedMessage)" }
        return Array(lines.suffix(limit))
    }
}
