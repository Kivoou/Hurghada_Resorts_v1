import ResortCore
import SwiftUI

/// Shared browse inputs for Resorts, Map and Search (plan P4: inputs only, results derived).
@Observable
final class BrowseModel {
    var query = ""
    var filters = Filters()
    var sort: SortKey = .match
    var onlyShortlist = false

    @ObservationIgnored private var memo: (BrowseInputs, DerivedResults)?

    func inputs(shortlist: [String]) -> BrowseInputs {
        BrowseInputs(query: query, filters: filters, sort: sort, onlyIDs: onlyShortlist ? Set(shortlist) : nil)
    }

    /// Ranked results for the current inputs (one-entry memo; derive is pure and ≤ 4 ms).
    func results(_ catalog: ResortCatalog, shortlist: [String]) -> DerivedResults {
        let inputs = inputs(shortlist: shortlist)
        if let memo, memo.0 == inputs { return memo.1 }
        let derived = catalog.engine.derive(inputs)
        memo = (inputs, derived)
        return derived
    }

    /// Number of active criteria shown on the Filters button.
    var activeCount: Int { filters.count + (onlyShortlist ? 1 : 0) }

    func reset() {
        query = ""
        filters = Filters()
        onlyShortlist = false
    }

    /// Applies a parsed link or saved search.
    func apply(_ state: ViewState) {
        query = state.query
        filters = state.filters
        sort = state.sort
        onlyShortlist = state.onlyShortlist
    }

    /// Moves understood phrases of the query into explicit filters (search tokens), keeping the free text.
    func commitQuery(using parser: QueryParser) {
        let parsed = parser.parse(query)
        guard !parsed.matchedPhrases.isEmpty else { return }
        filters = filters.merged(with: parsed.intents)
        query = parsed.freeText
    }
}
