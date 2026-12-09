import ResortCore
import SwiftUI

/// Root model: boot state machine and the shared models (plan §5.3). Owned by the App struct.
@Observable
final class AppModel {
    enum Phase {
        case loading
        case ready(ResortCatalog)
        case failed(String)
    }

    private(set) var phase: Phase = .loading
    let browse = BrowseModel()
    let user = UserModel()
    let router = Router()
    let preferences = Preferences()
    let diagnostics = Diagnostics.shared
    @ObservationIgnored private var pendingURL: URL?

    var catalog: ResortCatalog? {
        if case .ready(let catalog) = phase { return catalog }
        return nil
    }

    /// Loads the bundled data off the main actor, then the user state.
    func boot() async {
        guard catalog == nil else { return }
        phase = .loading
        diagnostics.launchStarted()
        let interval = diagnostics.signposter.beginInterval("boot.ready")
        let url = Bundle.main.url(forResource: "ResortBundle", withExtension: "json")
        do {
            let bundle = try await Self.loadBundle(url)
            let catalog = ResortCatalog(bundle: bundle)
            phase = .ready(catalog)
            await user.load(knownIDs: Set(catalog.byID.keys), testing: LaunchOptions.isUITesting)
            user.catalog = catalog
            diagnostics.signposter.endInterval("boot.ready", interval)
            diagnostics.log.info("boot ready: \(catalog.resorts.count) resorts, data \(bundle.dataVersion, privacy: .public)")
            if let url = LaunchOptions.link { pendingURL = url }
            if let url = pendingURL {
                pendingURL = nil
                handle(url)
            }
            WidgetSync.write(user.state, catalog: catalog)
            await indexForSpotlight(dataVersion: bundle.dataVersion)
        } catch {
            diagnostics.signposter.endInterval("boot.ready", interval)
            let message = Self.describe(error)
            diagnostics.log.error("boot failed: \(message, privacy: .public)")
            phase = .failed(message)
        }
    }

    @concurrent
    nonisolated private static func loadBundle(_ url: URL?) async throws -> ResortBundle {
        try BundleLoader.load(contentsOf: url)
    }

    private static func describe(_ error: any Error) -> String {
        guard let error = error as? BundleLoader.LoadError else { return String(describing: error) }
        switch error {
        case .missing: return "The resort data file is missing from this build."
        case .unsupportedFormat(let format): return "This build cannot read data format \(format)."
        case .invalid(let detail): return "The resort data is invalid: \(detail)"
        case .countMismatch(let expected, let actual): return "Expected \(expected) resorts, found \(actual)."
        }
    }

    /// Spotlight: index all resorts once per data version (plan WP-9.2).
    private func indexForSpotlight(dataVersion: String) async {
        guard !LaunchOptions.isUITesting else { return }
        if await IntentCatalog.indexIfNeeded(dataVersion: dataVersion, stored: preferences.indexedDataVersion) {
            preferences.indexedDataVersion = dataVersion
            diagnostics.log.info("spotlight indexed \(dataVersion, privacy: .public)")
        }
    }

    /// Deep links from every entry point (URL scheme, web links, widgets, Spotlight, Quick Actions).
    func handle(_ url: URL) {
        guard let catalog else {
            pendingURL = url
            return
        }
        guard let link = DeepLinkRouter.parse(url, rules: catalog.rules, knownIDs: Set(catalog.byID.keys)) else { return }
        router.apply(link, browse: browse)
    }

    func scenePhaseChanged(_ phase: ScenePhase) {
        switch phase {
        case .background:
            diagnostics.cleanExit()
            if let catalog { WidgetSync.write(user.state, catalog: catalog) }
            BackgroundRefresh.schedule()
        case .active:
            diagnostics.launchStarted()
            ExpiryReminder.reschedule()
        default:
            break
        }
    }
}

/// Launch arguments used by UI tests.
enum LaunchOptions {
    static var isUITesting: Bool { ProcessInfo.processInfo.arguments.contains("-uiTesting") }

    /// UI tests only: a deep link applied right after boot (`-uiTestingLink <url>`).
    static var link: URL? {
        let args = ProcessInfo.processInfo.arguments
        guard isUITesting, let index = args.firstIndex(of: "-uiTestingLink"), index + 1 < args.count else { return nil }
        return URL(string: args[index + 1])
    }
}
