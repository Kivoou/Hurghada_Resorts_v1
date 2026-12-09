import Foundation

/// Resolves the App Group id at runtime (plan D-13, R-19): AltStore/SideStore rewrite group ids for free teams
/// (`group.<id>.<TEAMID>`), so the signed entitlements win, then the store's `ALTAppGroups` key, then the constant.
public enum GroupContainer {
    public static let defaultID = "group.io.github.kivoou.hurghadaresorts"

    public static func resolve(profileGroups: [String], altAppGroups: [String]?, fallback: String = defaultID) -> String {
        if let signed = profileGroups.first(where: { $0.hasPrefix(fallback) }) ?? profileGroups.first { return signed }
        if let declared = altAppGroups?.first(where: { $0.hasPrefix(fallback) }) ?? altAppGroups?.first { return declared }
        return fallback
    }
}
