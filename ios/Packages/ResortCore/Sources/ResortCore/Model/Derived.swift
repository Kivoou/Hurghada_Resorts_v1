import Foundation

/// Query-independent insights for one resort, computed at build time by the web's own domain functions
/// (ios/Tools/bundle/build_bundle.mjs). Swift only reads them — one implementation, no drift.
public struct ResortDerived: Codable, Hashable, Sendable {
    public let platformRows: [PlatformRow]
    public let categoryMatrix: [CategoryRow]
    public let strengths: Strengths?
    public let travellers: TravellerSummary?
    public let reviewSpread: ReviewSpread?
    public let guestHighlights: [String]
    public let features: [FeatureState]
    public let agePolicy: AgePolicy?
    public let facilities: [FacilityState]
    public let dining: DiningSummary?
    public let prosCons: ProsCons
    public let completeness: Completeness
    public let positions: [String: Position?]
    public let compare: [CompareCell]

    public enum CodingKeys: String, CodingKey, CaseIterable {
        case platformRows, categoryMatrix, strengths, travellers, reviewSpread, guestHighlights, features
        case agePolicy, facilities, dining, prosCons, completeness, positions, compare
    }

    /// Position of the resort on one metric (`score`, `hc`, `reviews`, `rooms`, `size`, `airport`, `town`, `coast`).
    public func position(_ metric: String) -> Position? { positions[metric] ?? nil }
}

/// One platform line: rating, count, thin/unverified flags and the resort's standing among rated resorts.
public struct PlatformRow: Codable, Hashable, Sendable {
    public let key: Platform
    public let label: String
    public let max: Int
    public let rating: Double?
    public let count: Int
    public let thin: Bool
    public let unverified: Bool
    public let top: Int?
    public let pos: Double?
    public let of: Int?
}

/// HolidayCheck aspect and Tripadvisor sub-rating side by side.
public struct CategoryRow: Codable, Hashable, Sendable {
    public let key: String
    public let label: String
    public let hc: Cell?
    public let ta: Cell?

    /// One value with the "above/below average" marker.
    public struct Cell: Codable, Hashable, Sendable {
        public let v: Double
        public let max: Int
        public let vs: String?
        public let avg: Double?
    }
}

/// Strongest and weakest category.
public struct Strengths: Codable, Hashable, Sendable {
    public let source: String
    public let best: Item
    public let worst: Item

    /// A labelled category value.
    public struct Item: Codable, Hashable, Sendable {
        public let label: String
        public let v: Double
    }
}

/// HolidayCheck ratings by traveller type.
public struct TravellerSummary: Codable, Hashable, Sendable {
    public let rows: [Row]
    public let total: Int
    public let mostly: Mostly
    public let highest: Row?
    public let alike: Bool

    /// One traveller type.
    public struct Row: Codable, Hashable, Sendable {
        public let key: String
        public let label: String
        public let count: Int
        public let rating: Double?
        public let recommendPct: Int?

        enum CodingKeys: String, CodingKey {
            case key, label, count, rating
            case recommendPct = "recommend_pct"
        }
    }

    /// The type that writes most reviews.
    public struct Mostly: Codable, Hashable, Sendable {
        public let label: String
        public let share: Int
    }
}

/// Tripadvisor star spread.
public struct ReviewSpread: Codable, Hashable, Sendable {
    public let total: Int
    public let rows: [Row]
    public let low: Int
    public let polarising: Bool

    /// Reviews with a given number of stars.
    public struct Row: Codable, Hashable, Sendable {
        public let stars: Int
        public let label: String
        public let count: Int
        public let pct: Int
    }
}

/// One of the twelve features: yes / no / unknown / not_listed.
public struct FeatureState: Codable, Hashable, Sendable {
    public let key: String
    public let label: String
    public let state: String
    public let lvl: Evidence?
    public let from: String?
}

/// Age policy (researched minimum age or HolidayCheck adults-only tag).
public struct AgePolicy: Codable, Hashable, Sendable {
    public let label: String
    public let lvl: Evidence?
}

/// yes / no / unknown per facility.
public struct FacilityState: Codable, Hashable, Sendable {
    public let key: String
    public let state: String
    public let lvl: Evidence?
}

/// Restaurants vs bars and outlets included in the meal plan.
public struct DiningSummary: Codable, Hashable, Sendable {
    public let restaurants: Int
    public let bars: Int
    public let total: Int
    public let included: Int
    public let lvl: Evidence?
}

/// Guest upsides and downsides, strongest first.
public struct ProsCons: Codable, Hashable, Sendable {
    public let researched: Bool
    public let pros: [GuestPoint]
    public let cons: [GuestPoint]
    public let period: String?
}

/// Four data-completeness segments.
public struct Completeness: Codable, Hashable, Sendable {
    public let segments: [String: Bool]
    public let filled: Int
}

/// Standing on one metric: value, share beaten, rank overall and within the zone.
public struct Position: Codable, Hashable, Sendable {
    public let value: Double
    public let pct: Double
    public let rank: Int
    public let of: Int
    public let zoneRank: Int
    public let zoneOf: Int
}

/// One compare cell (display value as the web shows it, evidence level, empty-state text).
public struct CompareCell: Codable, Hashable, Sendable {
    public let key: String
    public let v: String?
    public let lvl: Evidence?
    public let empty: String?
}
