import Foundation
import Testing
@testable import ResortCore

@Suite("Bundle decoding and contract (Q-D1, Q-D4)")
struct BundleTests {
    @Test func decodesEveryResort() {
        let bundle = TestData.bundle
        #expect(bundle.resorts.count == bundle.counts.resorts)
        #expect(bundle.format == ResortBundle.supportedFormat)
        #expect(Set(bundle.resorts.map(\.raw.id)).count == bundle.resorts.count)
    }

    @Test func rawKeysEqualTheModel() throws {
        let json = try #require(JSONSerialization.jsonObject(with: TestData.bundleData) as? [String: Any])
        let entries = try #require(json["resorts"] as? [[String: Any]])
        let modelKeys = Set(Resort.CodingKeys.allCases.map(\.rawValue))
        let required = modelKeys.subtracting(Resort.optionalKeys)
        for entry in entries {
            let raw = try #require(entry["raw"] as? [String: Any])
            let keys = Set(raw.keys)
            let unknown = keys.subtracting(modelKeys)
            let missing = required.subtracting(keys)
            #expect(unknown.isEmpty, "schema gained \(unknown.sorted()) — add to Resort or Resort.optionalKeys")
            #expect(missing.isEmpty, "schema lost \(missing.sorted())")
            if !unknown.isEmpty || !missing.isEmpty { return }
        }
    }

    @Test func derivedKeysEqualTheModel() throws {
        let json = try #require(JSONSerialization.jsonObject(with: TestData.bundleData) as? [String: Any])
        let entries = try #require(json["resorts"] as? [[String: Any]])
        let derived = try #require(entries.first?["derived"] as? [String: Any])
        #expect(Set(derived.keys) == Set(ResortDerived.CodingKeys.allCases.map(\.rawValue)))
    }

    @Test func refusesUnknownFormat() throws {
        var json = try #require(JSONSerialization.jsonObject(with: TestData.bundleData) as? [String: Any])
        json["format"] = 999
        let data = try JSONSerialization.data(withJSONObject: json)
        #expect(throws: BundleLoader.LoadError.unsupportedFormat(999)) { try BundleLoader.load(data) }
    }

    @Test func refusesGarbage() {
        #expect(throws: BundleLoader.LoadError.self) { try BundleLoader.load(Data("{}".utf8)) }
        #expect(throws: BundleLoader.LoadError.missing) { try BundleLoader.load(contentsOf: nil) }
    }

    @Test func compositeScoreIsReproducible() {
        let scoring = Scoring(rules: TestData.bundle.rules.scoring)
        let expected = Dictionary(uniqueKeysWithValues: TestData.fixtures.composite.map { ($0.id, $0.score) })
        for resort in TestData.catalog.resorts {
            #expect(scoring.composite(resort) == expected[resort.id] ?? nil, "composite \(resort.id)")
        }
    }

    @Test func scoreBandsComeFromRules() {
        let rules = TestData.bundle.rules
        #expect(rules.band(for: nil).label == "Not yet rated")
        #expect(rules.band(for: 85).label == "Exceptional")
        #expect(rules.band(for: 84.9).label == "Excellent")
        #expect(rules.band(for: 10).label == "Mixed")
    }
}

@Suite("JS numerics")
struct JSMathTests {
    @Test(arguments: [
        (2.5, 3.0), (-2.5, -2.0), (0.49999999999999994, 0.0), (-0.4, 0.0), (-0.5, 0.0), (1.5, 2.0), (863.5, 864.0),
        (9_007_199_254_740_992.0, 9_007_199_254_740_992.0),
    ])
    func roundMatchesMathRound(value: Double, expected: Double) {
        #expect(JSMath.round(value) == expected)
        #expect(JSMath.round(value).sign == .plus || expected < 0)
    }

    @Test func formatsLikeJS() {
        #expect(JSMath.string(20) == "20")
        #expect(JSMath.string(4.5) == "4.5")
    }
}

@Suite("Presentation rules (honest wording, Q-D8 on Linux)")
struct PresentationTests {
    private func entry(_ sentinel: String) throws -> (Resort, ResortDerived) {
        let id = try #require(TestData.fixtures.sentinels[sentinel] ?? nil)
        let catalog = TestData.catalog
        return (try #require(catalog.byID[id]), try #require(catalog.derived(id)))
    }

    @Test func unknownStaysUnknown() throws {
        let (resort, derived) = try entry("unresearched")
        let cells = KeyFacts.cells(resort, derived, labels: TestData.bundle.rules.labels)
        #expect(cells.count == 9)
        #expect(cells.first { $0.label == "Rooms" }?.value == nil)
        #expect(cells.first { $0.label == "Dining" }?.value == nil)
        #expect(cells.first { $0.label == "Sea" }?.value != nil)
    }

    @Test func unverifiedAndThinNotes() throws {
        let (_, derived) = try entry("unverified")
        let unverified = try #require(derived.platformRows.first { $0.unverified && $0.rating != nil })
        #expect(KeyFacts.platformNote(unverified) == "Match unverified · not scored")
        let (_, thinDerived) = try entry("thin")
        let thin = try #require(thinDerived.platformRows.first { $0.thin && !$0.unverified })
        #expect(KeyFacts.platformNote(thin).hasSuffix(" · few reviews"))
        #expect(
            KeyFacts.ratingsInScore(derived.platformRows)
                == derived.platformRows
                .filter { $0.rating != nil && !$0.unverified }.reduce(0) { $0 + $1.count })
    }

    @Test func polarisingAndNotListedComeFromTheWeb() throws {
        let (_, polarising) = try entry("polarising")
        #expect(polarising.reviewSpread?.polarising == true)
        let (_, notListed) = try entry("notListed")
        #expect(notListed.features.contains { $0.state == "not_listed" })
    }
}
