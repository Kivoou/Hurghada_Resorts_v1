import Foundation

/// Inputs of one result list (the browse state minus UI-only parts).
public struct BrowseInputs: Hashable, Sendable {
    public var query: String
    public var filters: Filters
    public var sort: SortKey
    public var onlyIDs: Set<String>?

    public init(query: String = "", filters: Filters = Filters(), sort: SortKey = .match, onlyIDs: Set<String>? = nil) {
        self.query = query
        self.filters = filters
        self.sort = sort
        self.onlyIDs = onlyIDs
    }
}

/// One ranked result.
public struct RankedResort: Hashable, Sendable, Identifiable {
    public let resort: Resort
    public let matchScore: Double?
    public var id: String { resort.id }
}

/// Derived result list with what the query was understood as.
public struct DerivedResults: Sendable {
    public let results: [RankedResort]
    public let intents: Filters
    public let freeText: String
    public let active: Filters
    public let matchedPhrases: [String]
}

/// Port of `src/domain/derive.js`: (query, filters, sort, onlyIds) → ranked results. Pure and deterministic.
public struct Engine: Sendable {
    public let resorts: [Resort]
    public let parser: QueryParser
    public let fuzzy: FuzzyIndex
    private let renovatedFrom: Double

    public init(resorts: [Resort], rules: Rules) {
        self.resorts = resorts
        parser = QueryParser(rules: rules)
        fuzzy = FuzzyIndex(resorts: resorts, options: rules.fuse)
        renovatedFrom = Double(rules.thresholds.renovatedFrom)
    }

    /// Parsed intents, free text, fuzzy relevance and the candidate pool for a query.
    public struct TextStage: Sendable {
        public let parsed: ParsedQuery
        public let relevance: [String: Double]
        public let pool: [Resort]
    }

    public func textStage(_ query: String) -> TextStage {
        let parsed = parser.parse(query)
        guard !parsed.freeText.isEmpty else { return TextStage(parsed: parsed, relevance: [:], pool: resorts) }
        var relevance: [String: Double] = [:]
        for hit in fuzzy.search(parsed.freeText) where relevance[hit.id] == nil { relevance[hit.id] = hit.score }
        return TextStage(parsed: parsed, relevance: relevance, pool: resorts.filter { relevance[$0.id] != nil })
    }

    /// Count-only pass (facets, relaxers).
    public func count(_ inputs: BrowseInputs, stage: TextStage? = nil) -> Int {
        let stage = stage ?? textStage(inputs.query)
        let active = inputs.filters.merged(with: stage.parsed.intents)
        return stage.pool.reduce(0) { total, resort in
            let allowed = inputs.onlyIDs?.contains(resort.id) ?? true
            return allowed && matches(resort, active) ? total + 1 : total
        }
    }

    public func derive(_ inputs: BrowseInputs) -> DerivedResults {
        let stage = textStage(inputs.query)
        let active = inputs.filters.merged(with: stage.parsed.intents)
        let hasText = !stage.parsed.freeText.isEmpty
        let ranked = stage.pool
            .filter { (inputs.onlyIDs?.contains($0.id) ?? true) && matches($0, active) }
            .map { resort -> RankedResort in
                guard let base = Scoring.match(resort, prefs: active) else { return RankedResort(resort: resort, matchScore: nil) }
                let penalty = hasText ? 1 - 0.5 * (stage.relevance[resort.id] ?? 0) : 1
                return RankedResort(resort: resort, matchScore: JSMath.round(base * penalty * 10) / 10)
            }
            .sorted { a, b in
                let order = compare(a, b, by: inputs.sort)
                return order != 0 ? order < 0 : a.resort.id < b.resort.id
            }
        return DerivedResults(
            results: ranked, intents: stage.parsed.intents, freeText: stage.parsed.freeText,
            active: active, matchedPhrases: stage.parsed.matchedPhrases)
    }

    // MARK: - Filters (OR within a group, AND across groups; facilities and quality are AND)

    public func matches(_ resort: Resort, _ f: Filters) -> Bool {
        let tags = resort.decisionTags
        if !f.facilities.isEmpty, !f.facilities.allSatisfy({ resort.fact($0)?.isYes == true }) { return false }
        if !f.seaEntry.isEmpty {
            guard let entry = resort.fact("sea_entry")?.value.string, f.seaEntry.contains(entry) else { return false }
        }
        if let limit = f.airport.max(), !(resort.distances.airportKm <= Double(limit)) { return false }
        if let minimum = f.minRating.min() {
            guard let score = resort.compositeScore, score >= Double(minimum) else { return false }
        }
        if !f.quality.isEmpty, !f.quality.allSatisfy({ quality($0, resort) }) { return false }
        if !f.zones.isEmpty, !f.zones.contains(resort.zone.rawValue) { return false }
        if !f.priceTiers.isEmpty {
            guard let tier = resort.priceTier, f.priceTiers.contains(tier) else { return false }
        }
        if !f.foodConcepts.isEmpty {
            guard let food = resort.foodConcept, f.foodConcepts.contains(food) else { return false }
        }
        if !f.beachTypes.isEmpty {
            guard let beach = tags.beachType, f.beachTypes.contains(beach) else { return false }
        }
        if !f.guestProfiles.isEmpty, !f.guestProfiles.contains(where: { tags.guestProfile.contains($0) }) { return false }
        return true
    }

    private func quality(_ key: String, _ resort: Resort) -> Bool {
        switch key {
        case "researched": resort.research != nil
        case "renovated": (resort.lastRenovationYear ?? 0) >= renovatedFrom
        default: false
        }
    }

    // MARK: - Sorters (unknown always last; ties broken by id outside)

    private func descNullsLast(_ a: Double?, _ b: Double?) -> Double {
        let nulls = Double((a == nil ? 1 : 0) - (b == nil ? 1 : 0))
        return nulls != 0 ? nulls : (b ?? 0) - (a ?? 0)
    }

    private func compare(_ a: RankedResort, _ b: RankedResort, by sort: SortKey) -> Double {
        let x = a.resort
        let y = b.resort
        switch sort {
        case .match: return descNullsLast(a.matchScore, b.matchScore)
        case .score: return descNullsLast(x.compositeScore, y.compositeScore)
        case .price:
            let nulls = Double((x.priceTier == nil ? 1 : 0) - (y.priceTier == nil ? 1 : 0))
            if nulls != 0 { return nulls }
            let tiers = Double((x.priceTier ?? 0) - (y.priceTier ?? 0))
            return tiers != 0 ? tiers : descNullsLast(x.compositeScore, y.compositeScore)
        case .popular: return Double(y.totalReviews - x.totalReviews)
        case .airport: return x.distances.airportKm - y.distances.airportKm
        case .renovated: return descNullsLast(x.lastRenovationYear, y.lastRenovationYear)
        }
    }
}
