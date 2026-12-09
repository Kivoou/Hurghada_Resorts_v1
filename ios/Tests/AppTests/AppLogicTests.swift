import Foundation
import ResortCore
import Testing
import UIKit
@testable import HurghadaResorts

@MainActor
@Suite("App logic: deep links, helpers, symbols")
struct AppLogicTests {
    private static let catalog: ResortCatalog? = {
        guard
            let url = Bundle(for: BundleAnchor.self).url(forResource: "ResortBundle", withExtension: "json")
                ?? Bundle.main.url(forResource: "ResortBundle", withExtension: "json"),
            let bundle = try? BundleLoader.load(contentsOf: url)
        else { return nil }  // guard:allow try? test fixture
        return ResortCatalog(bundle: bundle)
    }()

    @Test func bundleShipsInTheApp() throws {
        let catalog = try #require(Self.catalog)
        #expect(catalog.resorts.count == catalog.bundle.counts.resorts)
    }

    @Test func appAndWebLinksOpenTheSameResort() throws {
        let catalog = try #require(Self.catalog)
        let known = Set(catalog.byID.keys)
        let id = try #require(catalog.resorts.first?.id)
        let app = try #require(DeepLinkRouter.appURL(resort: id))
        let web = try #require(DeepLinkRouter.webURL(resort: id))
        #expect(DeepLinkRouter.parse(app, rules: catalog.rules, knownIDs: known)?.resortID == id)
        #expect(DeepLinkRouter.parse(web, rules: catalog.rules, knownIDs: known)?.resortID == id)
        let foreign = try #require(URL(string: "https://example.com/?id=\(id)"))
        #expect(DeepLinkRouter.parse(foreign, rules: catalog.rules, knownIDs: known) == nil)
        let unknown = try #require(URL(string: "hurghadaresorts://open?id=hrg-999"))
        #expect(DeepLinkRouter.parse(unknown, rules: catalog.rules, knownIDs: known)?.resortID == nil)
    }

    @Test func browseLinkAppliesFilters() throws {
        let catalog = try #require(Self.catalog)
        let url = try #require(URL(string: "hurghadaresorts://open?zones=Makadi+Bay&sort=score&q=family"))
        let link = try #require(DeepLinkRouter.parse(url, rules: catalog.rules, knownIDs: Set(catalog.byID.keys)))
        let browse = BrowseModel()
        Router().apply(link, browse: browse)
        #expect(browse.filters.zones == ["Makadi Bay"] && browse.sort == .score && browse.query == "family")
    }

    @Test func commitQueryTurnsPhrasesIntoTokens() throws {
        let catalog = try #require(Self.catalog)
        let browse = BrowseModel()
        browse.query = "family reef makadi cheap"
        browse.commitQuery(using: catalog.engine.parser)
        #expect(browse.query.isEmpty)
        #expect(browse.filters.guestProfiles == ["family"] && browse.filters.zones == ["Makadi Bay"])
    }

    @Test func ordinalsAndHosts() {
        #expect(Ordinal.text(1) == "1st" && Ordinal.text(12) == "12th" && Ordinal.text(23) == "23rd")
        #expect(Hosts.list(["https://www.tripadvisor.com/x", "https://tripadvisor.com/y", "https://a.org"]) == "tripadvisor.com, a.org")
    }

    @Test(arguments: [
        "list.number", "map", "heart", "heart.fill", "chart.bar.xaxis", "magnifyingglass", "line.3.horizontal.decrease",
        "arrow.up.arrow.down", "gearshape", "square.split.2x1", "square.and.arrow.up", "airplane", "paintpalette",
        "globe.europe.africa", "arrow.up.left.and.arrow.down.right", "checkmark", "xmark", "questionmark", "minus",
        "sparkles", "note.text", "safari", "arrow.up.right.square", "building.2", "clock",
    ])
    func symbolResolves(name: String) {
        #expect(UIImage(systemName: name) != nil, "SF Symbol \(name) missing (Q-U6)")
    }
}

/// Anchor for locating the test bundle.
final class BundleAnchor {}

@MainActor
@Suite("Quick Actions route through the deep-link router")
struct QuickActionTests {
    @Test(arguments: [("search", AppTab.search), ("saved", AppTab.saved), ("map", AppTab.map)])
    func quickActionSelectsTab(type: String, tab: AppTab) throws {
        let url = try #require(URL(string: "hurghadaresorts://\(type)"))
        let catalog = try #require(QuickActionTests.catalog)
        let link = try #require(DeepLinkRouter.parse(url, rules: catalog.rules, knownIDs: Set(catalog.byID.keys)))
        let router = Router()
        router.apply(link, browse: BrowseModel())
        #expect(router.tab == tab)
    }

    private static let catalog: ResortCatalog? = {
        guard let url = Bundle.main.url(forResource: "ResortBundle", withExtension: "json"),
            let bundle = try? BundleLoader.load(contentsOf: url)  // guard:allow try? test fixture
        else { return nil }
        return ResortCatalog(bundle: bundle)
    }()
}
