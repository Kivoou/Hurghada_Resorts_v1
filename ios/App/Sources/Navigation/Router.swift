import ResortCore
import SwiftUI

/// Tabs of the app (plan §4.2).
enum AppTab: String, Hashable, CaseIterable {
    case resorts, map, saved, insights, search
}

/// Pushable destinations.
enum Route: Hashable, Codable {
    case resort(String)
}

/// Presented sheets.
enum AppSheet: String, Identifiable {
    case filters, settings, compare
    var id: String { rawValue }
}

/// Navigation state: selected tab, one path per tab, presented sheet. Single entry for deep links.
@Observable
final class Router {
    var tab: AppTab = .resorts
    var resortsPath: [Route] = []
    var mapPath: [Route] = []
    var savedPath: [Route] = []
    var insightsPath: [Route] = []
    var searchPath: [Route] = []
    var sheet: AppSheet?
    /// A resort the Map tab should focus ("Show on map").
    var mapFocus: String?

    /// Opens a resort in the current tab's stack.
    func open(_ id: String) {
        let route = Route.resort(id)
        switch tab {
        case .resorts: resortsPath.append(route)
        case .map: mapPath.append(route)
        case .saved: savedPath.append(route)
        case .insights: insightsPath.append(route)
        case .search: searchPath.append(route)
        }
    }

    /// Applies a parsed deep link: browse state, then the resort (in the Resorts tab).
    func apply(_ link: DeepLinkRouter.Link, browse: BrowseModel) {
        if let state = link.state { browse.apply(state) }
        if let tab = link.tab { self.tab = tab }
        if let id = link.resortID {
            sheet = nil
            tab = link.tab ?? .resorts
            open(id)
        }
    }
}
