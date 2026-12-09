import Foundation

/// One cell of the K2 3×3 key grid: label, main value (nil → "—"), detail line.
public struct KeyFact: Hashable, Sendable, Identifiable {
    public let label: String
    public let value: String?
    public let detail: String?
    /// For the price cell: filled pips (the view dims the remainder up to 4).
    public let priceTier: Int?
    public var id: String { label }
}

/// Presentation rules of the web K2 row (`src/features/variants/k2.jsx`), pure and Linux-tested.
public enum KeyFacts {
    /// The nine key facts in the web's fixed order. Unknown stays nil — never a default value.
    public static func cells(_ resort: Resort, _ derived: ResortDerived, labels: Rules.Labels) -> [KeyFact] {
        let facts = resort.research?.facts ?? [:]
        let town = resort.distances.town.map { $0.components(separatedBy: " (").first ?? $0 }
        let price = resort.priceTier.map { tier in
            (labels.priceWords[String(tier)] ?? "") + (resort.levels.priceTier == .e ? " · est." : "")
        }
        let renovation = facts["renovation"]?.value.number.map { "ren. \(JSMath.string($0))" }
        let family: (String?, String?) =
            if let age = derived.agePolicy {
                ("Adults", age.label)
            } else if facts["kids_club"]?.isYes == true {
                ("Kids club", nil)
            } else {
                (nil, nil)
            }
        let wellness = [facts["spa"]?.isYes == true ? "Spa" : nil, facts["gym"]?.isYes == true ? "Gym" : nil]
            .compactMap { $0 }.joined(separator: ", ")
        return [
            KeyFact(label: "Town", value: town, detail: resort.distances.townKm.map(DataFormat.km), priceTier: nil),
            KeyFact(label: "Price", value: resort.priceTier.map(DataFormat.price), detail: price, priceTier: resort.priceTier),
            KeyFact(label: "Built", value: facts["year_built"]?.value.number.map(JSMath.string), detail: renovation, priceTier: nil),
            KeyFact(label: "Meal plan", value: resort.foodConcept, detail: nil, priceTier: nil),
            KeyFact(label: "Rooms", value: facts["rooms"]?.value.number.map(JSMath.string), detail: nil, priceTier: nil),
            KeyFact(label: "Sea", value: DataFormat.metres(resort.selection.coastDistanceM), detail: nil, priceTier: nil),
            KeyFact(label: "Dining", value: derived.dining.map { "\($0.total) outlets" }, detail: nil, priceTier: nil),
            KeyFact(label: "Family", value: family.0, detail: family.1, priceTier: nil),
            KeyFact(label: "Wellness", value: wellness.isEmpty ? nil : wellness, detail: nil, priceTier: nil),
        ]
    }

    /// Guest-type and beach tag labels (only when tagged).
    public static func tags(_ resort: Resort, labels: Rules.Labels) -> [String] {
        resort.decisionTags.guestProfile.compactMap { labels.guests[$0] }
            + [resort.decisionTags.beachType.flatMap { labels.beach[$0] }].compactMap { $0 }
    }

    /// Platform note under a platform line (web `PlatformLine`).
    public static func platformNote(_ row: PlatformRow) -> String {
        guard row.rating != nil else { return "No rating yet" }
        if row.unverified { return "Match unverified · not scored" }
        return "\(DataFormat.grouped(row.count)) ratings\(row.thin ? " · few reviews" : "")"
    }

    /// Review count of the verified, rated platforms ("N ratings in the score").
    public static func ratingsInScore(_ rows: [PlatformRow]) -> Int {
        rows.filter { $0.rating != nil && !$0.unverified }.reduce(0) { $0 + $1.count }
    }
}
