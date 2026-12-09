import Foundation
import ResortCore
import UserNotifications

/// The embedded provisioning profile of a sideloaded build (free team: 7 days).
enum Signature {
    static let profile: ProvisioningProfile? = {
        guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
            let data = FileManager.default.contents(atPath: url.path)
        else { return nil }
        return ProvisioningProfile.parse(data)
    }()

    /// The App Group id this build was signed with (stores rewrite it for free teams).
    static let appGroupID: String = GroupContainer.resolve(
        profileGroups: profile?.appGroups ?? [],
        altAppGroups: Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String]
    )
}

/// Local reminder 24 h before the signature expires; rescheduled on every launch (stores re-sign silently).
enum ExpiryReminder {
    static let identifier = "expiry-reminder"

    static func reschedule() {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [identifier])
        guard UserDefaults.standard.bool(forKey: "expiryReminder"),  // guard:allow mirrors Preferences.expiryReminder
            let expiration = Signature.profile?.expiration
        else { return }
        let fire = expiration.addingTimeInterval(-24 * 3600)
        guard fire > .now else { return }
        let content = UNMutableNotificationContent()
        content.title = String(localized: "HRG Resorts expires tomorrow")
        content.body = String(localized: "Re-sign it in your sideloading app or Xcode to keep using it.")
        let components = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: fire)
        let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
        center.add(UNNotificationRequest(identifier: identifier, content: content, trigger: trigger))
    }

    static func requestPermission() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false  // guard:allow try? permission
    }
}
