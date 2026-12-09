import Foundation

/// The small file the app writes into the App Group for the Shortlist widget (≤ 50 kB, `dataVersion`-stamped).
public struct WidgetSnapshot: Codable, Hashable, Sendable {
    public static let fileName = "WidgetSnapshot.json"

    /// One resort as the widget shows it.
    public struct Item: Codable, Hashable, Sendable, Identifiable {
        public let id: String
        public let name: String
        public let zone: String
        public let score: Double?

        public init(id: String, name: String, zone: String, score: Double?) {
            self.id = id
            self.name = name
            self.zone = zone
            self.score = score
        }
    }

    public let dataVersion: String
    public let shortlist: [Item]

    public init(dataVersion: String, shortlist: [Item]) {
        self.dataVersion = dataVersion
        self.shortlist = shortlist
    }

    /// The snapshot is usable only when written for the same data version the widget was built with.
    public func isCurrent(for dataVersion: String) -> Bool { self.dataVersion == dataVersion }
}

/// Top lists generated into the widget's own bundle at build time (never stale after an update).
public struct WidgetData: Codable, Hashable, Sendable {
    public static let fileName = "WidgetData.json"

    /// A ranked entry.
    public struct Entry: Codable, Hashable, Sendable, Identifiable {
        public let id: String
        public let name: String
        public let zone: String
        public let score: Double
    }

    /// Top entries of one zone.
    public struct ZoneTop: Codable, Hashable, Sendable {
        public let zone: String
        public let top: [Entry]
    }

    public let dataVersion: String
    public let overall: [Entry]
    public let zones: [ZoneTop]
}
