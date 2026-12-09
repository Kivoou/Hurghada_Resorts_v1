import UIKit

/// Home-screen Quick Actions (plan WP-9.4): long-press the icon → Search · Shortlist · Map.
/// Every action becomes an app URL and goes through the one deep-link router.
final class AppDelegate: NSObject, UIApplicationDelegate {
    /// The app model, set by the App at launch (actions before boot are queued by `AppModel.handle`).
    static weak var model: AppModel?

    func application(
        _ application: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        if let item = options.shortcutItem { QuickAction.perform(item.type) }
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        configuration.delegateClass = QuickActionSceneDelegate.self
        return configuration
    }
}

/// Receives Quick Actions while the app is running.
final class QuickActionSceneDelegate: NSObject, UIWindowSceneDelegate {
    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem) async -> Bool {
        QuickAction.perform(shortcutItem.type)
        return true
    }
}

/// Maps Quick Action types (Info.plist `UIApplicationShortcutItems`) to app URLs.
enum QuickAction {
    static func perform(_ type: String) {
        guard ["search", "saved", "map"].contains(type), let url = URL(string: "\(DeepLinkRouter.scheme)://\(type)") else { return }
        AppDelegate.model?.handle(url)
    }
}
