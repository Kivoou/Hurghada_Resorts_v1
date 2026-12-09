import Foundation

/// HolidayCheck page details (scraped): aspects (1–6), traveller types, tags, award.
public struct HolidayCheckDetail: Codable, Hashable, Sendable {
    public let url: String?
    public let recommendPct: Int?
    public let stars: Double?
    public let aspects: [String: Double?]
    public let byTraveler: [String: TravellerRating]
    public let tags: [String]
    public let tagCodes: [String]
    public let audiences: [String]
    public let languages: [String]
    public let award: Award?
    public let photos: Int?
    public let address: String?
    public let scrapedAt: String?

    enum CodingKeys: String, CodingKey {
        case url, stars, aspects, tags, audiences, languages, award, photos, address
        case recommendPct = "recommend_pct", byTraveler = "by_traveler", tagCodes = "tag_codes"
        case scrapedAt = "scraped_at"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        url = try container.decodeIfPresent(String.self, forKey: .url)
        recommendPct = try container.decodeIfPresent(Int.self, forKey: .recommendPct)
        stars = try container.decodeIfPresent(Double.self, forKey: .stars)
        aspects = try container.decodeIfPresent([String: Double?].self, forKey: .aspects) ?? [:]
        byTraveler = try container.decodeIfPresent([String: TravellerRating].self, forKey: .byTraveler) ?? [:]
        tags = try container.decodeIfPresent([String].self, forKey: .tags) ?? []
        tagCodes = try container.decodeIfPresent([String].self, forKey: .tagCodes) ?? []
        audiences = try container.decodeIfPresent([String].self, forKey: .audiences) ?? []
        languages = try container.decodeIfPresent([String].self, forKey: .languages) ?? []
        award = try container.decodeIfPresent(Award.self, forKey: .award)
        photos = try container.decodeIfPresent(Int.self, forKey: .photos)
        address = try container.decodeIfPresent(String.self, forKey: .address)
        scrapedAt = try container.decodeIfPresent(String.self, forKey: .scrapedAt)
    }

    /// Ratings of one traveller type.
    public struct TravellerRating: Codable, Hashable, Sendable {
        public let count: Int
        public let rating: Double?
        public let recommendPct: Int?

        enum CodingKeys: String, CodingKey {
            case count, rating
            case recommendPct = "recommend_pct"
        }
    }

    /// A HolidayCheck award.
    public struct Award: Codable, Hashable, Sendable {
        public let category: String
        public let year: Int
    }
}
