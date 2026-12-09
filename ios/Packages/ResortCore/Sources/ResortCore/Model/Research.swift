import Foundation

/// Researched facts, upsides and downsides of a resort (open structure, see workflows/lib/research.mjs).
public struct Research: Codable, Hashable, Sendable {
    public let facts: [String: Fact]
    public let upsides: [GuestPoint]
    public let downsides: [GuestPoint]
    public let period: String?
    public let checkedAt: String?
    public let done: Bool?

    enum CodingKeys: String, CodingKey {
        case facts, upsides, downsides, period, done
        case checkedAt = "checked_at"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        facts = try container.decodeIfPresent([String: Fact].self, forKey: .facts) ?? [:]
        upsides = try container.decodeIfPresent([GuestPoint].self, forKey: .upsides) ?? []
        downsides = try container.decodeIfPresent([GuestPoint].self, forKey: .downsides) ?? []
        period = try container.decodeIfPresent(String.self, forKey: .period)
        checkedAt = try container.decodeIfPresent(String.self, forKey: .checkedAt)
        done = try container.decodeIfPresent(Bool.self, forKey: .done)
    }
}

/// One researched fact: value, evidence level and sources.
public struct Fact: Codable, Hashable, Sendable {
    public let value: JSONValue
    public let level: Evidence?
    public let sources: [String]
    public let note: String?

    enum CodingKeys: String, CodingKey {
        case value = "v", level = "lvl", sources = "src", note
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        value = try container.decodeIfPresent(JSONValue.self, forKey: .value) ?? .null
        level = try container.decodeIfPresent(Evidence.self, forKey: .level)
        sources = try container.decodeIfPresent([String].self, forKey: .sources) ?? []
        note = try container.decodeIfPresent(String.self, forKey: .note)
    }

    /// True only for a researched `true` (web `facts[k]?.v === true`).
    public var isYes: Bool { value.bool == true }
}

/// A guest upside or downside: full text, short headline, number of sources, source URLs.
public struct GuestPoint: Codable, Hashable, Sendable {
    public let text: String
    public let short: String?
    public let count: Int
    public let sources: [String]

    enum CodingKeys: String, CodingKey {
        case text = "t", short = "s", count = "n", sources = "src"
    }
}
