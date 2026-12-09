import Foundation

/// The generated data bundle (ios/docs/PLAN.md §6.2): raw records, precomputed insights and rule tables.
public struct ResortBundle: Codable, Sendable {
    /// The bundle format this build understands; a different format is refused at boot.
    public static let supportedFormat = 1

    public let format: Int
    public let dataVersion: String
    public let asOf: String
    public let generatedFrom: GeneratedFrom
    public let counts: Counts
    public let coverage: [String: Int]
    public let rules: Rules
    public let averages: [String: Average]
    public let stats: InsightStats
    public let resorts: [Entry]

    /// One resort: the master record and its precomputed insights.
    public struct Entry: Codable, Sendable {
        public let raw: Resort
        public let derived: ResortDerived
    }

    /// Content hashes of the inputs (lineage).
    public struct GeneratedFrom: Codable, Hashable, Sendable {
        public let master: String
        public let meta: String
        public let domain: String
    }

    /// Headline counts.
    public struct Counts: Codable, Hashable, Sendable {
        public let resorts: Int
        public let rated: Int
        public let researched: Int
    }

    /// Category averages over all resorts.
    public struct Average: Codable, Hashable, Sendable {
        public let hc: Double?
        public let ta: Double?
    }
}

/// Rule tables exported from the web domain (data, not code: rule changes need no Swift change).
public struct Rules: Codable, Sendable {
    public let scoring: Scoring
    public let scoreBands: [ScoreBand]
    public let unratedBand: Band
    public let thresholds: Thresholds
    public let lexicon: [LexiconEntry]
    public let stopwords: [String]
    public let filterGroups: [FilterGroup]
    public let sortOptions: [SortOption]
    public let fuse: FuseOptions
    public let airport: Airport
    public let labels: Labels

    /// Shrinkage prior and platform scales.
    public struct Scoring: Codable, Sendable {
        public let priorMean: Double
        public let priorWeight: Double
        public let scales: [String: Scale]
    }

    /// A platform's native rating scale.
    public struct Scale: Codable, Hashable, Sendable {
        public let min: Double
        public let max: Double
        public let label: String
    }

    /// Score band: lowest score, label and tone.
    public struct ScoreBand: Codable, Hashable, Sendable {
        public let min: Double
        public let label: String
        public let tone: String
    }

    /// A band without a lower bound (unrated).
    public struct Band: Codable, Hashable, Sendable {
        public let label: String
        public let tone: String
    }

    /// Numeric thresholds of the web domain.
    public struct Thresholds: Codable, Hashable, Sendable {
        public let thinReviews: Int
        public let polarisingPct: Int
        public let travellerLead: Double
        public let averageDelta: Double
        public let renovatedFrom: Int
        public let googleMaxAgeDays: Int?
        public let maxCompare: Int
    }

    /// One parser phrase and the filter values it implies (in the web's matching order).
    public struct LexiconEntry: Codable, Hashable, Sendable {
        public let phrase: String
        public let key: String
        public let values: [JSONValue]
    }

    /// A filter group with its options (values as strings, as in URLs).
    public struct FilterGroup: Codable, Hashable, Sendable {
        public let key: String
        public let title: String
        public let needs: String?
        public let unit: String?
        public let options: [Option]

        /// One selectable value.
        public struct Option: Codable, Hashable, Sendable {
            public let value: String
            public let label: String
        }
    }

    /// A list order and its label.
    public struct SortOption: Codable, Hashable, Sendable {
        public let key: SortKey
        public let label: String
    }

    /// Fuzzy-search configuration.
    public struct FuseOptions: Codable, Hashable, Sendable {
        public let keys: [Key]
        public let threshold: Double
        public let ignoreLocation: Bool

        /// A searched field and its weight.
        public struct Key: Codable, Hashable, Sendable {
            public let name: String
            public let weight: Double
        }
    }

    /// The airport reference point.
    public struct Airport: Codable, Hashable, Sendable {
        public let name: String
        public let lat: Double
        public let lng: Double
    }

    /// Display vocabulary of the web app.
    public struct Labels: Codable, Sendable {
        public let zones: [String]
        public let foodConcepts: [String]
        public let boardMonogram: [String: String]
        public let priceTiers: [Int]
        public let priceWords: [String: String]
        public let beach: [String: String]
        public let guests: [String: String]
        public let facilities: [String: String]
        public let seaEntry: [String: String]
        public let mealPlanInclusion: [String: String]
        public let dining: [String: String]
        public let evidence: [String: EvidenceLabel]
        public let categories: [KeyLabel]
        public let travellers: [KeyLabel]
        public let features: [KeyLabel]
        public let facilityKeys: [String]
        public let metrics: [String: Metric]
        public let compareFields: [KeyLabel]

        /// Label and explanation of an evidence level.
        public struct EvidenceLabel: Codable, Hashable, Sendable {
            public let label: String
            public let hint: String
        }

        /// A key with its label.
        public struct KeyLabel: Codable, Hashable, Sendable {
            public let key: String
            public let label: String
        }

        /// A comparable metric.
        public struct Metric: Codable, Hashable, Sendable {
            public let label: String
            public let unit: String
            public let better: String
        }
    }

    /// Band for a score (nil → unrated band).
    public func band(for score: Double?) -> Band {
        guard let score else { return unratedBand }
        for band in scoreBands where score >= band.min { return Band(label: band.label, tone: band.tone) }
        return unratedBand
    }
}

/// Insights statistics over the full dataset, computed by the generator (plan S-09).
public struct InsightStats: Codable, Sendable {
    public let zones: [ZoneStat]
    public let bands: [BandCount]
    public let agreement: [Agreement]
    public let evidence: [String: Int]
    public let factCoverage: [FactCoverage]
    public let priceVsScore: [PriceStat]
    public let volumeVsScore: [VolumePoint]
    public let summary: Summary

    /// Resorts and scores per zone.
    public struct ZoneStat: Codable, Hashable, Sendable {
        public let zone: String
        public let count: Int
        public let rated: Int
        public let median: Double?
    }

    /// Resorts per score band.
    public struct BandCount: Codable, Hashable, Sendable {
        public let label: String
        public let count: Int
    }

    /// Agreement between two platforms (verified matches only).
    public struct Agreement: Codable, Hashable, Sendable {
        public let x: String
        public let y: String
        public let n: Int
        public let r: Double?
        public let points: [Point]

        /// One resort's normalised ratings.
        public struct Point: Codable, Hashable, Sendable {
            public let id: String
            public let x: Double
            public let y: Double
        }
    }

    /// How many resorts have a researched value for a fact.
    public struct FactCoverage: Codable, Hashable, Sendable {
        public let key: String
        public let known: Int
    }

    /// Score range per price tier.
    public struct PriceStat: Codable, Hashable, Sendable {
        public let tier: Int
        public let count: Int
        public let min: Double?
        public let median: Double?
        public let max: Double?
    }

    /// Review volume and score of one rated resort.
    public struct VolumePoint: Codable, Hashable, Sendable {
        public let id: String
        public let reviews: Int
        public let score: Double
    }

    /// Overview totals.
    public struct Summary: Codable, Hashable, Sendable {
        public let total: Int
        public let rated: Int
        public let tagged: Int
        public let researched: Int
    }
}
