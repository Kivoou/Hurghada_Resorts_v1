import Foundation

/// Everything the owner creates in the app: shortlist, compare set, recents, notes, saved searches.
public struct UserState: Codable, Hashable, Sendable {
    public static let currentSchema = 1
    public static let maxCompare = 3
    public static let maxRecents = 20

    /// A named search (query + explicit filters + sort).
    public struct SavedSearch: Codable, Hashable, Sendable, Identifiable {
        public let id: UUID
        public var name: String
        public var query: String
        public var filters: Filters
        public var sort: SortKey

        public init(id: UUID, name: String, query: String, filters: Filters, sort: SortKey) {
            self.id = id
            self.name = name
            self.query = query
            self.filters = filters
            self.sort = sort
        }
    }

    public var shortlist: [String] = []
    public var compare: [String] = []
    public var recents: [String] = []
    public var notes: [String: String] = [:]
    public var savedSearches: [SavedSearch] = []

    public init() {}

    /// Outcome of adding to the compare set.
    public enum CompareResult: Equatable, Sendable { case added, removed, full }

    public mutating func toggleShortlist(_ id: String) {
        if let index = shortlist.firstIndex(of: id) { shortlist.remove(at: index) } else { shortlist.insert(id, at: 0) }
    }

    public mutating func toggleCompare(_ id: String) -> CompareResult {
        if let index = compare.firstIndex(of: id) {
            compare.remove(at: index)
            return .removed
        }
        guard compare.count < Self.maxCompare else { return .full }
        compare.append(id)
        return .added
    }

    public mutating func recordVisit(_ id: String) {
        recents.removeAll { $0 == id }
        recents.insert(id, at: 0)
        if recents.count > Self.maxRecents { recents.removeLast(recents.count - Self.maxRecents) }
    }

    public mutating func setNote(_ text: String, for id: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        notes[id] = trimmed.isEmpty ? nil : text
    }

    /// Drops ids that no longer exist after a data update (web behaviour).
    public mutating func prune(knownIDs: Set<String>) {
        shortlist = shortlist.filter(knownIDs.contains)
        compare = compare.filter(knownIDs.contains)
        recents = recents.filter(knownIDs.contains)
        notes = notes.filter { knownIDs.contains($0.key) }
    }
}

/// The on-disk envelope: schema version + payload, so migrations are explicit.
public struct UserStateEnvelope: Codable, Sendable {
    public let schemaVersion: Int
    public let savedAt: String
    public let payload: UserState

    public init(schemaVersion: Int = UserState.currentSchema, savedAt: String, payload: UserState) {
        self.schemaVersion = schemaVersion
        self.savedAt = savedAt
        self.payload = payload
    }
}
