import Foundation
import Testing
@testable import ResortCore

@Suite("Compare parity and remaining contracts")
struct CoverageTests {
    @Test func compareMatchesWeb() throws {
        let catalog = TestData.catalog
        for testCase in TestData.fixtures.compare {
            let derived = try testCase.ids.map { try #require(catalog.derived($0)) }
            let matrix = CompareMatrix(fields: catalog.rules.labels.compareFields, derived: derived)
            let differs = Dictionary(uniqueKeysWithValues: matrix.rows.map { ($0.key, $0.differs) })
            #expect(differs == testCase.differs, "compare \(testCase.ids)")
            #expect(matrix.rows.allSatisfy { $0.cells.count == testCase.ids.count })
        }
    }

    @Test func jsonValueRoundTrips() throws {
        let original: JSONValue = .object(["a": .array([.number(1), .string("x"), .bool(true), .null]), "b": .object([:])])
        let data = try JSONEncoder().encode(original)
        let decoded = try JSONDecoder().decode(JSONValue.self, from: data)
        #expect(decoded == original)
        #expect(JSONValue.number(20).jsString == "20" && JSONValue.bool(false).jsString == "false" && JSONValue.null.jsString == "null")
        #expect(JSONValue.string("s").string == "s" && JSONValue.number(2).number == 2 && JSONValue.bool(true).bool == true)
        #expect(JSONValue.array([]).array?.isEmpty == true && JSONValue.object([:]).object?.isEmpty == true && JSONValue.null.isNull)
    }

    @Test func keyFactsForAResearchedResort() throws {
        let id = try #require(TestData.fixtures.sentinels["researched"] ?? nil)
        let resort = try #require(TestData.catalog.byID[id])
        let derived = try #require(TestData.catalog.derived(id))
        let cells = KeyFacts.cells(resort, derived, labels: TestData.bundle.rules.labels)
        #expect(cells.map(\.label) == ["Town", "Price", "Built", "Meal plan", "Rooms", "Sea", "Dining", "Family", "Wellness"])
        let tags = KeyFacts.tags(resort, labels: TestData.bundle.rules.labels)
        #expect(tags.count == resort.decisionTags.guestProfile.count + (resort.decisionTags.beachType == nil ? 0 : 1))
        let unrated = PlatformRow(key: .google, label: "Google", max: 5, rating: nil, count: 0, thin: false, unverified: false, top: nil, pos: nil, of: nil)
        #expect(KeyFacts.platformNote(unrated) == "No rating yet")
        #expect(derived.position("nonexistent") == nil)
    }

    @Test func loaderReportsWhereDataIsWrong() throws {
        var json = try #require(JSONSerialization.jsonObject(with: TestData.bundleData) as? [String: Any])
        var resorts = try #require(json["resorts"] as? [[String: Any]])
        var raw = try #require(resorts[0]["raw"] as? [String: Any])
        raw["zone"] = "Atlantis"
        resorts[0]["raw"] = raw
        json["resorts"] = resorts
        let data = try JSONSerialization.data(withJSONObject: json)
        do {
            _ = try BundleLoader.load(data)
            Issue.record("an unknown zone must be refused")
        } catch {
            guard case .invalid(let detail) = error else {
                Issue.record("wrong error \(error)")
                return
            }
            #expect(detail.contains("zone"))
        }
        json = try #require(JSONSerialization.jsonObject(with: TestData.bundleData) as? [String: Any])
        json["resorts"] = Array((json["resorts"] as? [[String: Any]] ?? []).prefix(3))
        let short = try JSONSerialization.data(withJSONObject: json)
        #expect(throws: BundleLoader.LoadError.self) { try BundleLoader.load(short) }
    }

    @Test func widgetDataDecodesAndSnapshotsRoundTrip() throws {
        let url = TestData.iosRoot.appendingPathComponent("Widgets/Resources/WidgetData.json")
        let data = try #require(FileManager.default.contents(atPath: url.path))
        let widget = try JSONDecoder().decode(WidgetData.self, from: data)
        #expect(widget.dataVersion == TestData.bundle.dataVersion && !widget.overall.isEmpty && widget.zones.count == 8)
        let snapshot = WidgetSnapshot(dataVersion: "v", shortlist: [WidgetSnapshot.Item(id: "a", name: "A", zone: "Safaga", score: nil)])
        let round = try JSONDecoder().decode(WidgetSnapshot.self, from: JSONEncoder().encode(snapshot))
        #expect(round == snapshot)
        #expect(AccessibilityID.row("hrg-001") == "resorts.row.hrg-001")
    }

    @Test func holidayCheckDetailAndResearchDecodeDefaults() throws {
        let hc = try JSONDecoder().decode(HolidayCheckDetail.self, from: Data(#"{"url":null}"#.utf8))
        #expect(hc.tags.isEmpty && hc.aspects.isEmpty && hc.award == nil)
        let research = try JSONDecoder().decode(Research.self, from: Data(#"{"facts":{"spa":{"v":true}}}"#.utf8))
        #expect(research.facts["spa"]?.isYes == true && research.upsides.isEmpty && research.facts["spa"]?.sources.isEmpty == true)
    }
}
