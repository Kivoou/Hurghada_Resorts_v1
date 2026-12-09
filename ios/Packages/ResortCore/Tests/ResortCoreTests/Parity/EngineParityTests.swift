import Foundation
import Testing
@testable import ResortCore

@Suite("Parity: engine, facets, relaxers, links (Q-D6)")
struct EngineParityTests {
    private func inputs(query: String, filters: [String: [JSONValue]], sort: SortKey, only: [String]?) -> BrowseInputs {
        BrowseInputs(query: query, filters: Filters(fixture: filters), sort: sort, onlyIDs: only.map(Set.init))
    }

    @Test func deriveMatchesWeb() {
        let engine = TestData.catalog.engine
        var failures = 0
        for (index, testCase) in TestData.fixtures.derive.enumerated() {
            let results = engine.derive(
                inputs(
                    query: testCase.query, filters: testCase.filters, sort: testCase.sortBy,
                    only: testCase.onlyIds)
            ).results
            let ids = results.map(\.id)
            let scores = results.map(\.matchScore)
            let ok = ids == testCase.ids && scores == testCase.scores
            if !ok, failures == 0 {
                let i =
                    zip(ids, testCase.ids).enumerated().first { $0.element.0 != $0.element.1 }?.offset
                    ?? zip(scores, testCase.scores).enumerated().first { $0.element.0 != $0.element.1 }?.offset ?? -1
                Issue.record(
                    """
                    derive #\(index) sort \(testCase.sortBy) query "\(testCase.query)": \(ids.count) vs \(testCase.ids.count) \
                    results; first difference at \(i): \
                    \(i >= 0 && i < ids.count ? "\(ids[i]) \(String(describing: scores[i]))" : "-") vs \
                    \(i >= 0 && i < testCase.ids.count ? "\(testCase.ids[i]) \(String(describing: testCase.scores[i]))" : "-")
                    """)
            }
            if !ok { failures += 1 }
        }
        #expect(failures == 0, "\(failures) of \(TestData.fixtures.derive.count) browse states differ")
    }

    @Test func facetsAndRelaxersMatchWeb() {
        let catalog = TestData.catalog
        let facets = Facets(engine: catalog.engine, rules: catalog.rules)
        var failures = 0
        for (index, testCase) in TestData.fixtures.facets.enumerated() {
            let input = inputs(query: testCase.query, filters: testCase.filters, sort: testCase.sortBy, only: testCase.onlyIds)
            let current = catalog.engine.count(input)
            let counts = facets.counts(input)
            let relaxers = facets.relaxers(input, current: current).map { relaxer -> (String, String, Int) in
                switch relaxer.target {
                case .filter(let key, let value): (key.rawValue, value, relaxer.count)
                case .query: ("query", input.query, relaxer.count)
                case .shortlist: ("shortlist", "true", relaxer.count)
                }
            }
            let expectedRelaxers = testCase.relaxers.map { ($0.key, $0.value, $0.count) }
            let ok =
                current == testCase.current && counts == testCase.facets
                && relaxers.count == expectedRelaxers.count
                && zip(relaxers, expectedRelaxers).allSatisfy { $0.0 == $1.0 && $0.1 == $1.1 && $0.2 == $1.2 }
            if !ok, failures == 0 {
                Issue.record("facets #\(index): current \(current) vs \(testCase.current); relaxers \(relaxers) vs \(expectedRelaxers)")
            }
            if !ok { failures += 1 }
        }
        #expect(failures == 0, "\(failures) of \(TestData.fixtures.facets.count) facet cases differ")
    }

    @Test func linksMatchWeb() {
        let catalog = TestData.catalog
        let known = Set(catalog.byID.keys)
        var failures = 0
        for (index, testCase) in TestData.fixtures.links.enumerated() {
            let state = ViewState.parse(testCase.search, groups: catalog.rules.filterGroups, knownIDs: known)
            let p = testCase.parsed
            let ok =
                state.query == p.query && state.filters == Filters(fixture: p.filters) && state.sort == p.sortBy
                && state.viewMode == p.viewMode && state.selectedID == p.selectedId && state.onlyShortlist == p.onlyShortlist
            let roundTrip = index >= 90 || state.serialized(groups: catalog.rules.filterGroups) == testCase.search
            if !(ok && roundTrip), failures == 0 {
                Issue.record(
                    "link #\(index) \(testCase.search): parsed \(ok), round trip \(roundTrip) → \(state.serialized(groups: catalog.rules.filterGroups))")
            }
            if !(ok && roundTrip) { failures += 1 }
        }
        #expect(failures == 0, "\(failures) of \(TestData.fixtures.links.count) links differ")
    }
}
