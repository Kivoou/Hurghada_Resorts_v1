import Foundation
@testable import ResortCore

/// Generated inputs for the tests (run `node ios/Tools/generate.mjs` first; CI does).
enum TestData {
    static let iosRoot: URL = {
        var url = URL(fileURLWithPath: #filePath)
        for _ in 0..<6 { url.deleteLastPathComponent() }  // Support → ResortCoreTests → Tests → ResortCore → Packages → ios
        return url
    }()

    static let bundleURL = iosRoot.appendingPathComponent("App/Resources/Data/ResortBundle.json")
    static let fixturesURL = iosRoot.appendingPathComponent("Packages/ResortCore/Tests/ResortCoreTests/Fixtures/parity.json")

    static let bundleData: Data = {
        guard let data = FileManager.default.contents(atPath: bundleURL.path) else {
            fatalError("Missing \(bundleURL.path) — run: node ios/Tools/generate.mjs")  // guard:allow test setup
        }
        return data
    }()

    static let bundle: ResortBundle = {
        do { return try BundleLoader.load(bundleData) } catch {
            fatalError("Bundle does not load: \(error)")  // guard:allow test setup
        }
    }()

    static let catalog = ResortCatalog(bundle: bundle)

    static let fixtures: ParityFixtures = {
        guard let data = FileManager.default.contents(atPath: fixturesURL.path) else {
            fatalError("Missing \(fixturesURL.path) — run: node ios/Tools/generate.mjs")  // guard:allow test setup
        }
        do { return try JSONDecoder().decode(ParityFixtures.self, from: data) } catch {
            fatalError("Fixtures do not decode: \(error)")  // guard:allow test setup
        }
    }()
}

/// Expected outputs recorded from the web engine (ios/Tools/bundle/fixtures.mjs).
struct ParityFixtures: Decodable, Sendable {
    struct QueryCase: Decodable, Sendable {
        let q: String
        let intents: [String: [JSONValue]]
        let freeText: String
        let matchedPhrases: [String]
    }
    struct FuzzyCase: Decodable, Sendable {
        struct Hit: Decodable, Sendable {
            let id: String
            let score: Double
        }
        let text: String
        let hits: [Hit]
    }
    struct DeriveCase: Decodable, Sendable {
        let query: String
        let filters: [String: [JSONValue]]
        let sortBy: SortKey
        let onlyIds: [String]?
        let ids: [String]
        let scores: [Double?]
    }
    struct FacetCase: Decodable, Sendable {
        struct RelaxerCase: Decodable, Sendable {
            let key: String
            let value: String
            let count: Int
        }
        let query: String
        let filters: [String: [JSONValue]]
        let sortBy: SortKey
        let onlyIds: [String]?
        let current: Int
        let facets: [String: [String: Int]]
        let relaxers: [RelaxerCase]
    }
    struct LinkCase: Decodable, Sendable {
        struct Parsed: Decodable, Sendable {
            let query: String
            let filters: [String: [JSONValue]]
            let sortBy: SortKey
            let viewMode: String
            let selectedId: String?
            let onlyShortlist: Bool
        }
        let search: String
        let parsed: Parsed
    }
    struct CompositeCase: Decodable, Sendable {
        let id: String
        let score: Double?
    }

    let dataVersion: String
    let queries: [QueryCase]
    let fuzzy: [FuzzyCase]
    let derive: [DeriveCase]
    let facets: [FacetCase]
    let links: [LinkCase]
    let compare: [CompareCase]
    let composite: [CompositeCase]
    let sentinels: [String: String?]
}

extension Filters {
    /// Builds filters from a fixture's `{ group: [values] }` object.
    init(fixture: [String: [JSONValue]]) {
        self.init()
        for key in FilterKey.allCases { set(key, (fixture[key.rawValue] ?? []).map(\.jsString)) }
    }
}

extension ParityFixtures {
    /// Expected difference flags for a compare set (web `compareRows`).
    struct CompareCase: Decodable, Sendable {
        let ids: [String]
        let differs: [String: Bool]
    }
}
