import AppIntents
import CoreSpotlight
import ResortCore

/// A resort for Siri, Shortcuts and Spotlight (plan WP-9.1/9.2). Values are copied from the catalog.
nonisolated struct ResortEntity: AppEntity, IndexedEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Resort"
    static let defaultQuery = ResortQuery()

    let id: String
    let name: String
    let zone: String
    let score: Double?

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(
            title: "\(name)",
            subtitle: "\(zone)\(score.map { " · score \(DataFormat.wholeScore($0))" } ?? "")"
        )
    }

    init(_ resort: Resort) {
        id = resort.id
        name = resort.name
        zone = resort.zone.rawValue
        score = resort.compositeScore
    }
}

/// Lookup by id and by name (fuzzy, same index as the app).
nonisolated struct ResortQuery: EntityStringQuery {
    func entities(for identifiers: [String]) async throws -> [ResortEntity] {
        let catalog = try IntentCatalog.load()
        return identifiers.compactMap { catalog.byID[$0].map(ResortEntity.init) }
    }

    func entities(matching string: String) async throws -> [ResortEntity] {
        let catalog = try IntentCatalog.load()
        return catalog.engine.fuzzy.search(string).prefix(10).compactMap { catalog.byID[$0.id].map(ResortEntity.init) }
    }

    func suggestedEntities() async throws -> [ResortEntity] {
        let catalog = try IntentCatalog.load()
        return catalog.engine.derive(BrowseInputs(sort: .score)).results.prefix(10).map { ResortEntity($0.resort) }
    }
}

/// The catalog for intents running outside the app's UI (decoded once per process).
nonisolated enum IntentCatalog {
    private static let cached: Result<ResortCatalog, BundleLoader.LoadError> = {
        do throws(BundleLoader.LoadError) {
            let bundle = try BundleLoader.load(contentsOf: Bundle.main.url(forResource: "ResortBundle", withExtension: "json"))
            return .success(ResortCatalog(bundle: bundle))
        } catch {
            return .failure(error)
        }
    }()

    static func load() throws -> ResortCatalog { try cached.get() }

    /// Spotlight: index every resort once per data version.
    static func indexIfNeeded(dataVersion: String, stored: String?) async -> Bool {
        guard stored != dataVersion, let catalog = try? load() else { return false }  // guard:allow try? optional indexing
        let entities = catalog.resorts.map(ResortEntity.init)
        do {
            try await CSSearchableIndex.default().indexAppEntities(entities)
            return true
        } catch {
            return false
        }
    }
}

/// "Open <resort> in HRG Resorts".
struct OpenResortIntent: OpenIntent {
    static let title: LocalizedStringResource = "Open Resort"
    static let description = IntentDescription("Shows a resort's ratings, guests, fit, stay and data.")

    @Parameter(title: "Resort")
    var target: ResortEntity

    @Dependency private var model: AppModel

    @MainActor
    func perform() async throws -> some IntentResult {
        if let url = DeepLinkRouter.appURL(resort: target.id) { model.handle(url) }
        return .result()
    }
}

/// "Find resorts in HRG Resorts": opens the Search tab with a natural-language query.
struct SearchResortsIntent: AppIntent {
    static let title: LocalizedStringResource = "Find Resorts"
    static let openAppWhenRun = true

    @Parameter(title: "Search", default: "family reef makadi")
    var query: String

    @Dependency private var model: AppModel

    @MainActor
    func perform() async throws -> some IntentResult {
        model.browse.query = query
        model.router.tab = .search
        return .result()
    }
}

/// "Top resorts in <area>": answers without opening the app.
struct TopResortsIntent: AppIntent {
    static let title: LocalizedStringResource = "Top Resorts"

    @Parameter(title: "Area", default: "Makadi Bay")
    var area: String

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let catalog = try IntentCatalog.load()
        var filters = Filters()
        let zone = Zone.allCases.first { $0.rawValue.localizedCaseInsensitiveContains(area) }
        if let zone { filters = filters.adding(.zones, zone.rawValue) }
        let top = catalog.engine.derive(BrowseInputs(filters: filters, sort: .score)).results.prefix(3)
        let names = top.map { "\($0.resort.name) (\($0.resort.compositeScore.map(DataFormat.wholeScore) ?? "–"))" }
        let place = zone?.rawValue ?? "the coast"
        return .result(dialog: "Top in \(place): \(names.joined(separator: ", ")).")
    }
}

/// Siri / Shortcuts phrases (no Siri entitlement needed for App Shortcuts).
struct ResortShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: OpenResortIntent(), phrases: ["Open \(\.$target) in \(.applicationName)"],
            shortTitle: "Open Resort", systemImageName: "building.2")
        AppShortcut(
            intent: SearchResortsIntent(), phrases: ["Find resorts in \(.applicationName)"],
            shortTitle: "Find Resorts", systemImageName: "magnifyingglass")
        AppShortcut(
            intent: TopResortsIntent(), phrases: ["Top resorts in \(.applicationName)"],
            shortTitle: "Top Resorts", systemImageName: "trophy")
    }
}
