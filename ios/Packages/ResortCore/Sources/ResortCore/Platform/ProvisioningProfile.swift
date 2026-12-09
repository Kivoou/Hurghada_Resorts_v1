import Foundation

/// The embedded provisioning profile of a sideloaded build: expiry date and entitlements (free-team 7-day limit).
/// The file is CMS-signed; the plist is read from between `<?xml` and `</plist>`.
public struct ProvisioningProfile: Sendable, Equatable {
    public let expiration: Date?
    public let teamID: String?
    public let appGroups: [String]

    /// Parses `embedded.mobileprovision` bytes; nil when no plist is found (CI and simulator builds have none).
    public static func parse(_ data: Data) -> ProvisioningProfile? {
        guard let start = data.range(of: Data("<?xml".utf8)),
            let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex)
        else { return nil }
        let plistData = data.subdata(in: start.lowerBound..<end.upperBound)
        let plist: Any
        do {
            plist = try PropertyListSerialization.propertyList(from: plistData, format: nil)
        } catch {
            return nil
        }
        guard let root = plist as? [String: Any] else { return nil }
        let entitlements = root["Entitlements"] as? [String: Any] ?? [:]
        return ProvisioningProfile(
            expiration: root["ExpirationDate"] as? Date,
            teamID: (root["TeamIdentifier"] as? [String])?.first,
            appGroups: entitlements["com.apple.security.application-groups"] as? [String] ?? []
        )
    }

    /// Whole days until expiry (negative when expired); nil without a date.
    public func daysLeft(now: Date) -> Int? {
        guard let expiration else { return nil }
        return Int((expiration.timeIntervalSince(now) / 86_400).rounded(.down))
    }

    /// Show the re-sign banner: less than 48 hours left.
    public func needsResign(now: Date) -> Bool {
        guard let expiration else { return false }
        return expiration.timeIntervalSince(now) < 48 * 3600
    }
}
