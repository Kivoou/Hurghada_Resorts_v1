import SwiftUI
import TipKit

/// First-use tips (plan WP-10.3). Never shown in UI tests.
nonisolated struct SwipeToSaveTip: Tip {
    var title: Text { Text("Swipe to save") }
    var message: Text? { Text("Swipe right on a resort to add it to your shortlist, left to compare.") }
    var image: Image? { Image(systemName: "hand.draw") }
}

/// Natural-language search hint.
nonisolated struct NaturalSearchTip: Tip {
    var title: Text { Text("Ask in your own words") }
    var message: Text? { Text("Try “family reef makadi cheap” — understood words become filters you can remove.") }
    var image: Image? { Image(systemName: "sparkles") }
}

/// Satellite map hint.
nonisolated struct ReefViewTip: Tip {
    var title: Text { Text("See the reef") }
    var message: Text? { Text("Switch to satellite to see house reefs and beaches from above.") }
    var image: Image? { Image(systemName: "globe.europe.africa") }
}

enum TipSetup {
    static func configure() {
        if LaunchOptions.isUITesting {
            Tips.hideAllTipsForTesting()
        }
        do { try Tips.configure([.displayFrequency(.daily)]) } catch {
            Diagnostics.shared.log.notice("TipKit unavailable: \(String(describing: error), privacy: .public)")
        }
    }
}

/// Tip views for feature folders, so features never import TipKit (guard rule B-02).
struct SwipeToSaveTipRow: View {
    var body: some View { TipView(SwipeToSaveTip()) }
}

extension View {
    /// Attaches the satellite "reef view" tip as a popover.
    func reefViewTip() -> some View { popoverTip(ReefViewTip()) }

    /// Attaches the natural-language search tip as a popover.
    func naturalSearchTip() -> some View { popoverTip(NaturalSearchTip()) }
}
