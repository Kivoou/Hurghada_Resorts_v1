import Foundation

/// The immutable, query-ready dataset: records in bundle order, insights, rules and the search index.
public struct ResortCatalog: Sendable {
    public let bundle: ResortBundle
    public let resorts: [Resort]
    public let byID: [String: Resort]
    public let derivedByID: [String: ResortDerived]
    public let engine: Engine

    public init(bundle: ResortBundle) {
        self.bundle = bundle
        resorts = bundle.resorts.map(\.raw)
        byID = Dictionary(uniqueKeysWithValues: resorts.map { ($0.id, $0) })
        derivedByID = Dictionary(uniqueKeysWithValues: bundle.resorts.map { ($0.raw.id, $0.derived) })
        engine = Engine(resorts: resorts, rules: bundle.rules)
    }

    public var rules: Rules { bundle.rules }

    /// Insights of a resort (every catalog resort has them).
    public func derived(_ id: String) -> ResortDerived? { derivedByID[id] }
}
