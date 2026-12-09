import Foundation

/// One master record, verbatim from `src/data/resorts_master.json` (closed schema `schema/resort.schema.json`).
/// Field names mirror the schema; a strict-key test fails when the schema gains or loses a field.
public struct Resort: Codable, Hashable, Sendable, Identifiable {
    public let id: String
    public let name: String
    public let zone: Zone
    public let osmRef: String
    public let geo: Geo
    public let selection: Selection
    public let stars: Int?
    public let googleRating: Double?
    public let googleCount: Int?
    public let hcRating: Double?
    public let hcCount: Int?
    public let taRating: Double?
    public let taCount: Int?
    public let compositeScore: Double?
    public let ratingsStatus: String
    public let ratingsUpdated: String?
    public let priceTier: Int?
    public let foodConcept: String?
    public let decisionTags: DecisionTags
    public let tagsConfidence: String
    public let sources: [TagSource]
    public let status: String
    public let website: String?
    public let distances: Distances
    public let googleFetchedAt: String?
    public let googleURL: String?
    public let levels: Levels
    public let research: Research?
    public let hcDetail: HolidayCheckDetail?
    public let taSub: TripadvisorSubRatings?
    public let taSpread: [Int]?
    public let taURL: String?
    public let matchUnverified: [Platform]
    /// Set by the generator when the freshness rule hid a Google rating (absent otherwise).
    public let googleExpired: Bool?

    public enum CodingKeys: String, CodingKey, CaseIterable {
        case id, name, zone, geo, selection, stars, sources, status, website, distances, levels, research
        case osmRef = "osm_ref"
        case googleRating = "google_rating", googleCount = "google_count"
        case hcRating = "hc_rating", hcCount = "hc_count"
        case taRating = "ta_rating", taCount = "ta_count"
        case compositeScore = "composite_score"
        case ratingsStatus = "ratings_status", ratingsUpdated = "ratings_updated"
        case priceTier = "price_tier", foodConcept = "food_concept"
        case decisionTags = "decision_tags", tagsConfidence = "tags_confidence"
        case googleFetchedAt = "google_fetched_at", googleURL = "google_url"
        case hcDetail = "hc_detail", taSub = "ta_sub", taSpread = "ta_spread", taURL = "ta_url"
        case matchUnverified = "match_unverified", googleExpired = "google_expired"
    }

    /// Keys that may be absent from a record (everything else is required by the schema).
    public static let optionalKeys: Set<String> = [CodingKeys.googleExpired.rawValue]

    /// Rating, review count and match status of one platform.
    public func rating(_ platform: Platform) -> (rating: Double?, count: Int?, unverified: Bool) {
        let unverified = matchUnverified.contains(platform)
        switch platform {
        case .google: return (googleRating, googleCount, unverified)
        case .hc: return (hcRating, hcCount, unverified)
        case .ta: return (taRating, taCount, unverified)
        }
    }

    /// A researched fact by key (`research.facts[key]`).
    public func fact(_ key: String) -> Fact? { research?.facts[key] }

    /// Renovation year, else year built (web `lastRenovationYear`).
    public var lastRenovationYear: Double? { fact("renovation")?.value.number ?? fact("year_built")?.value.number }

    /// Sum of review counts over all platforms (web `totalReviews`).
    public var totalReviews: Int { (googleCount ?? 0) + (hcCount ?? 0) + (taCount ?? 0) }
}

/// WGS84 position.
public struct Geo: Codable, Hashable, Sendable {
    public let lat: Double
    public let lng: Double
}

/// Why the resort passed the selection rules.
public struct Selection: Codable, Hashable, Sendable {
    public let coastDistanceM: Int
    public let footprintHa: Double?
    public let zoneRank: Int?
    public let zoneCandidates: Int
    public let overallRank: Int?
    public let selectedBy: String

    enum CodingKeys: String, CodingKey {
        case coastDistanceM = "coast_distance_m", footprintHa = "footprint_ha", zoneRank = "zone_rank"
        case zoneCandidates = "zone_candidates", overallRank = "overall_rank", selectedBy = "selected_by"
    }
}

/// Decision tags: beach type and guest profiles.
public struct DecisionTags: Codable, Hashable, Sendable {
    public let beachType: String?
    public let guestProfile: [String]

    enum CodingKeys: String, CodingKey {
        case beachType = "beach_type", guestProfile = "guest_profile"
    }
}

/// A source behind a curated decision tag.
public struct TagSource: Codable, Hashable, Sendable {
    public let url: String
    public let field: String
    public let claim: String
}

/// Straight-line distances.
public struct Distances: Codable, Hashable, Sendable {
    public let airportKm: Double
    public let townKm: Double?
    public let town: String?

    enum CodingKeys: String, CodingKey {
        case airportKm = "airport_km", townKm = "town_km", town
    }
}

/// Evidence level per decision tag.
public struct Levels: Codable, Hashable, Sendable {
    public let priceTier: Evidence?
    public let foodConcept: Evidence?
    public let beachType: Evidence?
    public let guestProfile: Evidence?

    enum CodingKeys: String, CodingKey {
        case priceTier = "price_tier", foodConcept = "food_concept", beachType = "beach_type"
        case guestProfile = "guest_profile"
    }
}

/// Tripadvisor sub-ratings (1–5).
public struct TripadvisorSubRatings: Codable, Hashable, Sendable {
    public let cleanliness: Double?
    public let value: Double?
    public let sleep: Double?
    public let rooms: Double?
    public let location: Double?
    public let service: Double?
}
