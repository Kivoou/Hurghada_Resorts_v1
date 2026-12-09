import Foundation
import Testing
@testable import ResortCore

@Suite("User state persistence (Q-U2)")
struct UserStateTests {
    private func tempFile() -> URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("us-\(UUID().uuidString)/UserState.json")
    }

    private func sample() -> UserState {
        var state = UserState()
        state.toggleShortlist("hrg-001")
        state.toggleShortlist("hrg-002")
        _ = state.toggleCompare("hrg-003")
        state.recordVisit("hrg-004")
        state.setNote("quiet beach", for: "hrg-001")
        return state
    }

    @Test func freshThenRoundTrip() async throws {
        let store = UserStateStore(fileURL: tempFile())
        let (empty, outcome) = await store.load()
        #expect(outcome == .fresh && empty == UserState())
        try await store.save(sample(), savedAt: "2026-12-09")
        let (loaded, again) = await store.load()
        #expect(again == .loaded && loaded == sample())
    }

    @Test func corruptFileRestoresBackup() async throws {
        let url = tempFile()
        let store = UserStateStore(fileURL: url)
        try await store.save(sample(), savedAt: "2026-12-09")
        try Data("{not json".utf8).write(to: url)
        let (restored, outcome) = await store.load()
        #expect(outcome == .restoredFromBackup && restored == sample())
        #expect(FileManager.default.fileExists(atPath: url.appendingPathExtension("corrupt").path))
    }

    @Test func corruptWithoutBackupResets() async throws {
        let url = tempFile()
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data("garbage".utf8).write(to: url)
        let (state, outcome) = await UserStateStore(fileURL: url).load()
        #expect(outcome == .reset && state == UserState())
    }

    @Test func newerSchemaIsReadOnlyAndUntouched() async throws {
        let url = tempFile()
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        let newer = Data(#"{"schemaVersion":7,"savedAt":"x","payload":{"future":true}}"#.utf8)
        try newer.write(to: url)
        let store = UserStateStore(fileURL: url)
        let (_, outcome) = await store.load()
        #expect(outcome == .readOnlyNewerSchema(7))
        await #expect(throws: UserStateStore.SaveError.readOnly) { try await store.save(UserState(), savedAt: "x") }
        #expect(FileManager.default.contents(atPath: url.path) == newer)
    }

    @Test func failedWriteThrows() async throws {
        let store = UserStateStore(fileURL: URL(fileURLWithPath: "/proc/forbidden/UserState.json"))
        await #expect(throws: UserStateStore.SaveError.self) { try await store.save(UserState(), savedAt: "x") }
    }

    @Test func compareHoldsThreeAndRecentsAreCapped() {
        var state = UserState()
        #expect(state.toggleCompare("a") == .added)
        _ = state.toggleCompare("b")
        _ = state.toggleCompare("c")
        #expect(state.toggleCompare("d") == .full)
        #expect(state.toggleCompare("a") == .removed)
        for i in 0..<30 { state.recordVisit("r\(i)") }
        #expect(state.recents.count == UserState.maxRecents && state.recents.first == "r29")
    }

    @Test func backupImportValidatesAndPrunes() throws {
        let data = try Backup.export(sample(), savedAt: "2026-12-09")
        let imported = try Backup.import(data, knownIDs: ["hrg-001", "hrg-003"])
        #expect(imported.shortlist == ["hrg-001"] && imported.compare == ["hrg-003"] && imported.recents.isEmpty)
        #expect(throws: Backup.ImportError.malformed) { try Backup.import(Data("x".utf8), knownIDs: []) }
        let future = Data(#"{"schemaVersion":9,"savedAt":"x","payload":{"shortlist":[],"compare":[],"recents":[],"notes":{},"savedSearches":[]}}"#.utf8)
        #expect(throws: Backup.ImportError.unsupportedVersion(9)) { try Backup.import(future, knownIDs: []) }
    }
}

@Suite("Formatting, geo, platform glue (Q-U7)")
struct SupportTests {
    @Test func dataFormatIgnoresLocale() {
        #expect(DataFormat.km(7.44) == "7.4 km")
        #expect(DataFormat.km(23.6) == "24 km")
        #expect(DataFormat.one(4.0) == "4.0")
        #expect(DataFormat.score(86.35) == "86.4" || DataFormat.score(86.35) == "86.3")
        #expect(DataFormat.count(950) == "950" && DataFormat.count(1234) == "1.2K" && DataFormat.count(12_345) == "12.3K")
        #expect(DataFormat.grouped(4303) == "4,303" && DataFormat.price(3) == "€€€")
    }

    @Test func clustersCoverEveryPointOnce() {
        let points = TestData.catalog.resorts.map { GeoPoint(id: $0.id, lat: $0.geo.lat, lng: $0.geo.lng) }
        for span in [0.05, 0.3, 1.2] {
            let clusters = Clusterer.cluster(points, cellDegrees: Clusterer.cellSize(forLatitudeSpan: span))
            let members = clusters.flatMap(\.members)
            #expect(members.count == points.count && Set(members).count == points.count)
        }
        #expect(Clusterer.cluster(points, cellDegrees: 0).count == points.count)
        #expect(Clusterer.bounds([]) == nil)
    }

    @Test func provisioningProfileParsing() throws {
        let plist = """
            <?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
            <plist version="1.0"><dict><key>ExpirationDate</key><date>2026-12-15T10:00:00Z</date>
            <key>TeamIdentifier</key><array><string>ABCDE12345</string></array>
            <key>Entitlements</key><dict><key>com.apple.security.application-groups</key>
            <array><string>group.io.github.kivoou.hurghadaresorts.ABCDE12345</string></array></dict></dict></plist>
            """
        var data = Data([0x30, 0x82, 0x01])  // CMS prefix bytes
        data.append(Data(plist.utf8))
        data.append(Data([0x00, 0xA0]))
        let profile = try #require(ProvisioningProfile.parse(data))
        #expect(profile.teamID == "ABCDE12345")
        let now = try #require(ISO8601DateFormatter().date(from: "2026-12-14T00:00:00Z"))
        #expect(profile.daysLeft(now: now) == 1 && profile.needsResign(now: now))
        #expect(ProvisioningProfile.parse(Data("no plist here".utf8)) == nil)
        let group = GroupContainer.resolve(profileGroups: profile.appGroups, altAppGroups: [GroupContainer.defaultID])
        #expect(group == "group.io.github.kivoou.hurghadaresorts.ABCDE12345")
        #expect(GroupContainer.resolve(profileGroups: [], altAppGroups: nil) == GroupContainer.defaultID)
    }

    @Test func widgetSnapshotVersionCheck() {
        let snapshot = WidgetSnapshot(dataVersion: "v1", shortlist: [])
        #expect(snapshot.isCurrent(for: "v1") && !snapshot.isCurrent(for: "v2"))
    }
}

@Suite("Engine properties (Q-D7)")
struct EnginePropertyTests {
    @Test func constrainingANewGroupNeverAddsResults() {
        let engine = TestData.catalog.engine
        let groups = TestData.bundle.rules.filterGroups
        for group in groups {
            guard let key = FilterKey(rawValue: group.key) else { continue }
            for option in group.options {
                let base = BrowseInputs(query: "", filters: Filters(), sort: .score)
                var narrowed = base
                narrowed.filters = Filters().adding(key, option.value)
                #expect(engine.count(narrowed) <= engine.count(base))
            }
        }
    }

    @Test func unratedAlwaysLastAndOrderTotal() {
        let engine = TestData.catalog.engine
        for sort in SortKey.allCases {
            let results = engine.derive(BrowseInputs(sort: sort)).results
            #expect(results.count == TestData.catalog.resorts.count)
            #expect(Set(results.map(\.id)).count == results.count)
            if sort == .score {
                let firstUnrated = results.firstIndex { $0.resort.compositeScore == nil } ?? results.count
                #expect(results[firstUnrated...].allSatisfy { $0.resort.compositeScore == nil })
            }
            #expect(engine.derive(BrowseInputs(sort: sort)).results.map(\.id) == results.map(\.id))
        }
    }

    @Test func deriveIsFastEnough() {
        let engine = TestData.catalog.engine
        let clock = ContinuousClock()
        let elapsed = clock.measure {
            for query in ["", "family reef makadi cheap", "steigenberger", "luxury adults only spa"] {
                _ = engine.derive(BrowseInputs(query: query, sort: .match))
            }
        }
        #expect(elapsed < .milliseconds(400), "4 derives took \(elapsed) (budget 4 ms each on device; 2× debug slack)")
    }
}
