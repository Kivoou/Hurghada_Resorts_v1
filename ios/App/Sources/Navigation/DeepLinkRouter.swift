import Foundation
import ResortCore

/// Turns every incoming URL into one `Link` (plan §5.5). Accepts the app scheme and the web app's share links,
/// both with the web parameter grammar (`?id=…&q=…&zones=…`).
enum DeepLinkRouter {
    static let scheme = "hurghadaresorts"
    static let webHost = "kivoou.github.io"
    static let webPath = "/Hurghada_Resorts_v1/"

    struct Link: Equatable {
        var state: ViewState?
        var resortID: String?
        var tab: AppTab?
    }

    static func parse(_ url: URL, rules: Rules, knownIDs: Set<String>) -> Link? {
        let isApp = url.scheme == scheme
        let isWeb = (url.scheme == "https" || url.scheme == "http") && url.host == webHost
        guard isApp || isWeb else { return nil }
        let search = url.query.map { "?\($0)" } ?? ""
        let state = ViewState.parse(search, groups: rules.filterGroups, knownIDs: knownIDs)
        var link = Link(state: search.isEmpty ? nil : state, resortID: state.selectedID, tab: nil)
        if isApp, let host = url.host {
            link.tab =
                switch host {
                case "map": AppTab.map
                case "saved": AppTab.saved
                case "insights": AppTab.insights
                case "search": AppTab.search
                default: nil
                }
        }
        return link
    }

    /// Web share link for a resort (the web app opens it with `?id=`).
    static func webURL(resort id: String) -> URL? {
        URL(string: "https://\(webHost)\(webPath)?id=\(FormEncoding.encode(id))")
    }

    /// App URL for a resort (widgets, Spotlight, notifications).
    static func appURL(resort id: String) -> URL? {
        URL(string: "\(scheme)://open?id=\(FormEncoding.encode(id))")
    }
}
