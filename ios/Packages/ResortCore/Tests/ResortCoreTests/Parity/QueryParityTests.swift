import Foundation
import Testing
@testable import ResortCore

@Suite("Parity: query parser and fuzzy search (Q-D6)")
struct QueryParityTests {
    @Test func parserMatchesWeb() {
        let parser = QueryParser(rules: TestData.bundle.rules)
        var failures = 0
        for (index, testCase) in TestData.fixtures.queries.enumerated() {
            let parsed = parser.parse(testCase.q)
            let expected = Filters(fixture: testCase.intents)
            let ok =
                parsed.intents == expected && parsed.freeText == testCase.freeText
                && parsed.matchedPhrases == testCase.matchedPhrases
            if !ok, failures == 0 {
                Issue.record(
                    """
                    query #\(index) "\(testCase.q)": freeText "\(parsed.freeText)" vs "\(testCase.freeText)"; \
                    phrases \(parsed.matchedPhrases) vs \(testCase.matchedPhrases)
                    """)
            }
            if !ok { failures += 1 }
        }
        #expect(failures == 0, "\(failures) of \(TestData.fixtures.queries.count) queries differ")
    }

    @Test func fuzzySearchMatchesFuse() {
        let index = TestData.catalog.engine.fuzzy
        var failures = 0
        for testCase in TestData.fixtures.fuzzy {
            let hits = index.search(testCase.text)
            let sameIDs = hits.map(\.id) == testCase.hits.map(\.id)
            let sameScores = sameIDs && zip(hits, testCase.hits).allSatisfy { abs($0.score - $1.score) <= 1e-9 }
            if !(sameIDs && sameScores), failures == 0 {
                let firstDiff = zip(hits, testCase.hits).first { $0.id != $1.id || abs($0.score - $1.score) > 1e-9 }
                Issue.record(
                    """
                    fuzzy "\(testCase.text)": \(hits.count) vs \(testCase.hits.count) hits; first difference \
                    \(firstDiff.map { "\($0.0.id) \($0.0.score) vs \($0.1.id) \($0.1.score)" } ?? "in length")
                    """)
            }
            if !(sameIDs && sameScores) { failures += 1 }
        }
        #expect(failures == 0, "\(failures) of \(TestData.fixtures.fuzzy.count) fuzzy cases differ")
    }
}
