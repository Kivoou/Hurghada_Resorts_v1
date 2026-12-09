import Foundation

/// Filter group keys in the web's `emptyIntents()` order.
public enum FilterKey: String, CaseIterable, Codable, Hashable, Sendable {
    case zones, priceTiers, foodConcepts, beachTypes, guestProfiles, facilities, seaEntry, airport, minRating, quality

    /// Groups whose values are numbers.
    public var isNumeric: Bool { self == .priceTiers || self == .airport || self == .minRating }
}

/// Active filters (explicit chips or intents understood from the query). Order of values is preserved.
public struct Filters: Codable, Hashable, Sendable {
    public var zones: [String] = []
    public var priceTiers: [Int] = []
    public var foodConcepts: [String] = []
    public var beachTypes: [String] = []
    public var guestProfiles: [String] = []
    public var facilities: [String] = []
    public var seaEntry: [String] = []
    public var airport: [Int] = []
    public var minRating: [Int] = []
    public var quality: [String] = []

    public init() {}

    /// True when no group has a value.
    public var isEmpty: Bool { FilterKey.allCases.allSatisfy { values($0).isEmpty } }

    /// Number of selected values over all groups.
    public var count: Int { FilterKey.allCases.reduce(0) { $0 + values($1).count } }

    /// Values of a group as strings (URL / option form).
    public func values(_ key: FilterKey) -> [String] {
        switch key {
        case .zones: zones
        case .priceTiers: priceTiers.map(String.init)
        case .foodConcepts: foodConcepts
        case .beachTypes: beachTypes
        case .guestProfiles: guestProfiles
        case .facilities: facilities
        case .seaEntry: seaEntry
        case .airport: airport.map(String.init)
        case .minRating: minRating.map(String.init)
        case .quality: quality
        }
    }

    /// Replaces a group's values (strings are converted for numeric groups; invalid numbers are dropped).
    public mutating func set(_ key: FilterKey, _ values: [String]) {
        let numbers = values.compactMap { Int($0) }
        switch key {
        case .zones: zones = values
        case .priceTiers: priceTiers = numbers
        case .foodConcepts: foodConcepts = values
        case .beachTypes: beachTypes = values
        case .guestProfiles: guestProfiles = values
        case .facilities: facilities = values
        case .seaEntry: seaEntry = values
        case .airport: airport = numbers
        case .minRating: minRating = numbers
        case .quality: quality = values
        }
    }

    /// Whether a value is selected.
    public func contains(_ key: FilterKey, _ value: String) -> Bool { values(key).contains(value) }

    /// Copy with a value added (no duplicates) — web `withValue`.
    public func adding(_ key: FilterKey, _ value: String) -> Filters {
        var copy = self
        if !contains(key, value) { copy.set(key, values(key) + [value]) }
        return copy
    }

    /// Copy with a value removed — web `withoutValue`.
    public func removing(_ key: FilterKey, _ value: String) -> Filters {
        var copy = self
        copy.set(key, values(key).filter { $0 != value })
        return copy
    }

    /// Copy with a value toggled.
    public func toggling(_ key: FilterKey, _ value: String) -> Filters {
        contains(key, value) ? removing(key, value) : adding(key, value)
    }

    /// Union of explicit and inferred filters, explicit first, no duplicates (web `mergeFilters`).
    public func merged(with other: Filters) -> Filters {
        var result = Filters()
        for key in FilterKey.allCases {
            var seen: [String] = []
            for value in values(key) + other.values(key) where !seen.contains(value) { seen.append(value) }
            result.set(key, seen)
        }
        return result
    }
}
