import Foundation

/// The web scoring model (`src/scoring.js`), with constants taken from the bundle rules.
public struct Scoring: Sendable {
    public let rules: Rules.Scoring

    public init(rules: Rules.Scoring) { self.rules = rules }

    /// Composite 0…100 (shrunk platform scores weighted by log review volume); nil when nothing is rated.
    /// Platforms are taken in the web's order (google, hc, ta); an unverified match still counts here,
    /// exactly like the web function (the pipeline removes those values before computing the stored score).
    public func composite(_ resort: Resort) -> Double? {
        var weightedSum = 0.0
        var weightTotal = 0.0
        var any = false
        for platform in [Platform.google, .hc, .ta] {
            let (rating, count, _) = resort.rating(platform)
            guard let rating, let scale = rules.scales[platform.rawValue] else { continue }
            any = true
            let normalised = min(1, max(0, (rating - scale.min) / (scale.max - scale.min)))
            let reviews = Double(count ?? 0)
            let shrunk = (reviews * normalised + rules.priorWeight * rules.priorMean) / (reviews + rules.priorWeight)
            let weight = log10(reviews + 10)
            weightedSum += shrunk * weight
            weightTotal += weight
        }
        guard any else { return nil }
        return JSMath.round1(min(100, max(0, (weightedSum / weightTotal) * 100)))
    }

    /// Personal match 0…100 = 60 % composite + 40 % fit with the active filters (web `computeMatchScore`).
    public static func match(_ resort: Resort, prefs: Filters) -> Double? {
        var fit: [Double] = []
        let tags = resort.decisionTags
        if !prefs.beachTypes.isEmpty { fit.append(prefs.beachTypes.contains(tags.beachType ?? "\u{0}") ? 1 : 0) }
        if !prefs.zones.isEmpty { fit.append(prefs.zones.contains(resort.zone.rawValue) ? 1 : 0) }
        if !prefs.foodConcepts.isEmpty { fit.append(prefs.foodConcepts.contains(resort.foodConcept ?? "\u{0}") ? 1 : 0) }
        if !prefs.priceTiers.isEmpty {
            if let tier = resort.priceTier {
                let nearest = prefs.priceTiers.map { abs($0 - tier) }.min() ?? 0
                fit.append(1 - Double(nearest) / 3)
            } else {
                fit.append(0)
            }
        }
        if !prefs.guestProfiles.isEmpty {
            let hits = prefs.guestProfiles.filter { tags.guestProfile.contains($0) }.count
            fit.append(Double(hits) / Double(prefs.guestProfiles.count))
        }
        if !prefs.facilities.isEmpty {
            let hits = prefs.facilities.filter { resort.fact($0)?.isYes == true }.count
            fit.append(Double(hits) / Double(prefs.facilities.count))
        }
        guard !fit.isEmpty else { return resort.compositeScore }
        let fitScore = fit.reduce(0, +) / Double(fit.count)
        guard let composite = resort.compositeScore else { return JSMath.round1(100 * fitScore) }
        return JSMath.round1(0.6 * composite + 40 * fitScore)
    }
}
