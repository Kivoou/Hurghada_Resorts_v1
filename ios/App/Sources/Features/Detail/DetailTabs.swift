import MapKit
import ResortCore
import ResortDesign
import SwiftUI

/// Ratings: strengths, award, platform standing, category matrix, traveller types, star spread.
struct RatingsTab: View {
    let resort: Resort
    let derived: ResortDerived

    var body: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            if let s = derived.strengths {
                Text("Strongest: \(s.best.label) \(DataFormat.one(s.best.v)) · Weakest: \(s.worst.label) \(DataFormat.one(s.worst.v))")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Palette.fg1)
            }
            if let award = resort.hcDetail?.award {
                Label("HolidayCheck Award \(String(award.year))", systemImage: "star.fill").font(.subheadline).foregroundStyle(Palette.butterInk)
            }
            SectionCard("Platforms") {
                ForEach(derived.platformRows, id: \.key) { PlatformStanding(row: $0) }
            }
            if !derived.categoryMatrix.isEmpty {
                SectionCard("Category scores") {
                    Grid(alignment: .leading, horizontalSpacing: Space.m, verticalSpacing: Space.s) {
                        GridRow {
                            Text("")
                            Text("HolidayCheck /6").microLabelStyle().foregroundStyle(Palette.fg3)
                            Text("Tripadvisor /5").microLabelStyle().foregroundStyle(Palette.fg3)
                        }
                        ForEach(derived.categoryMatrix, id: \.key) { row in
                            GridRow {
                                Text(row.label).font(.subheadline).foregroundStyle(Palette.fg1)
                                CategoryCell(cell: row.hc)
                                CategoryCell(cell: row.ta)
                            }
                        }
                    }
                }
            }
            if let travellers = derived.travellers {
                SectionCard("By traveller type") {
                    ForEach(travellers.rows, id: \.key) { row in
                        VStack(alignment: .leading, spacing: 2) {
                            HStack {
                                Text(row.label).font(.subheadline)
                                Spacer()
                                Text(row.rating.map(DataFormat.one) ?? "—").font(.subheadline.weight(.bold)).monospacedDigit()
                            }
                            SegmentBar(value: row.rating, max: 6, tint: Palette.accent)
                            Text("\(DataFormat.grouped(row.count)) reviews\(row.recommendPct.map { " · \($0) % recommend" } ?? "")")
                                .font(.caption).foregroundStyle(Palette.fg3)
                        }
                        .accessibilityElement(children: .combine)
                    }
                    if let highest = travellers.highest {
                        Text("\(highest.label) rate it highest").font(.footnote.weight(.semibold))
                    } else if travellers.alike {
                        Text("All traveller types rate it within 0.1").font(.footnote)
                    }
                }
            }
            if let spread = derived.reviewSpread {
                SectionCard("Tripadvisor review spread") {
                    ForEach(spread.rows, id: \.stars) { row in
                        HStack(spacing: Space.s) {
                            Text("\(row.stars)★").font(.caption.monospacedDigit()).frame(width: 28, alignment: .leading)
                            GeometryReader { proxy in
                                Capsule().fill(Palette.bg3)
                                    .overlay(alignment: .leading) {
                                        Capsule().fill(row.stars <= 2 ? Palette.coral : Palette.accent)
                                            .frame(width: proxy.size.width * CGFloat(row.pct) / 100)
                                    }
                            }
                            .frame(height: 8)
                            Text(DataFormat.percent(row.pct)).font(.caption.monospacedDigit()).frame(width: 44, alignment: .trailing)
                        }
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel("\(row.stars) stars, \(row.label)")
                        .accessibilityValue(DataFormat.percent(row.pct))
                    }
                    Text("\(DataFormat.percent(spread.low)) give 1–2 stars\(spread.polarising ? " · polarising" : "")")
                        .font(.footnote.weight(spread.polarising ? .semibold : .regular))
                        .foregroundStyle(spread.polarising ? Palette.coralInk : Palette.fg2)
                    if let pct = resort.hcDetail?.recommendPct {
                        Text("\(DataFormat.percent(pct)) recommend on HolidayCheck").font(.footnote).foregroundStyle(Palette.fg2)
                    }
                }
            }
        }
    }
}

/// One platform with its standing among rated resorts.
struct PlatformStanding: View {
    let row: PlatformRow

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            HStack {
                Text(row.label).font(.subheadline.weight(.semibold))
                Spacer()
                Text(row.rating.map { "\(DataFormat.one($0)) / \(row.max)" } ?? "No rating yet").font(.subheadline).monospacedDigit()
                if let top = row.top { Text("top \(top) %").font(.caption).foregroundStyle(Palette.fg3) }
            }
            if let pos = row.pos {
                GeometryReader { proxy in
                    Capsule().fill(Palette.bg3).frame(height: 4)
                        .overlay(alignment: .leading) {
                            Circle().fill(Palette.accent).frame(width: 10, height: 10)
                                .offset(x: max(0, proxy.size.width * pos - 5))
                        }
                }
                .frame(height: 10)
                .accessibilityHidden(true)
            }
            if row.unverified {
                Text("Match unverified: shown, but not in the score").font(.caption).foregroundStyle(Palette.coralInk)
            } else if row.thin {
                Text("Only \(row.count) reviews: treat with caution").font(.caption).foregroundStyle(Palette.butterInk)
            }
        }
        .opacity(row.unverified ? 0.75 : 1)
        .accessibilityElement(children: .combine)
    }
}

/// A category value with ▲ / ▼ against the average of all resorts.
struct CategoryCell: View {
    let cell: CategoryRow.Cell?

    var body: some View {
        if let cell {
            HStack(spacing: 2) {
                Text(DataFormat.one(cell.v)).monospacedDigit()
                if cell.vs == "above" { Text("▲").foregroundStyle(Palette.mintInk).accessibilityLabel("above average") }
                if cell.vs == "below" { Text("▼").foregroundStyle(Palette.coralInk).accessibilityLabel("below average") }
            }
            .font(.subheadline)
        } else {
            Text("—").foregroundStyle(Palette.fg3).accessibilityLabel("unknown")
        }
    }
}

/// Guests: what guests highlight and the full Top / Flop lists with their sources.
struct GuestsTab: View {
    let derived: ResortDerived

    var body: some View {
        let pc = derived.prosCons
        VStack(alignment: .leading, spacing: Space.l) {
            if !pc.researched {
                Text("Guest comments not researched yet").font(.subheadline).foregroundStyle(Palette.fg3)
            } else {
                Text("\(pc.pros.count) strengths and \(pc.cons.count) weaknesses mentioned\(pc.period.map { " · \($0)" } ?? "")")
                    .font(.subheadline.weight(.semibold))
            }
            if !derived.guestHighlights.isEmpty {
                SectionCard("Guests highlight") { TagPills(tags: derived.guestHighlights) }
            }
            if pc.researched {
                points("Top", pc.pros, tone: .mint)
                points("Flop", pc.cons, tone: .coral)
            }
        }
    }

    private func points(_ title: String, _ list: [GuestPoint], tone: Tone) -> some View {
        SectionCard(title) {
            if list.isEmpty {
                Text("None reported").font(.subheadline).foregroundStyle(Palette.fg3)
            } else {
                ForEach(Array(list.enumerated()), id: \.offset) { _, point in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(point.short ?? point.text).font(.subheadline.weight(.semibold)).foregroundStyle(Palette.ink(tone))
                        Text(point.text).font(.subheadline).foregroundStyle(Palette.fg1)
                        Text("\(point.count) sources · \(Hosts.list(point.sources))").font(.caption).foregroundStyle(Palette.fg3)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
        }
    }
}

/// Fit: who it suits, age policy, beach and the twelve features (yes / no / unknown / not listed).
struct FitTab: View {
    let resort: Resort
    let derived: ResortDerived
    let labels: Rules.Labels

    var body: some View {
        let confirmed = derived.features.filter { $0.state == "yes" }.count
        VStack(alignment: .leading, spacing: Space.l) {
            Text(
                "\(confirmed) of \(derived.features.count) features confirmed\(derived.travellers.map { " · mostly \($0.mostly.label.lowercased()) (\($0.mostly.share) %)" } ?? "")"
            )
            .font(.subheadline.weight(.semibold))
            SectionCard {
                fact("Mostly visited by", derived.travellers.map { "\($0.mostly.label) (\($0.mostly.share) %)" }, level: nil)
                fact("Rated highest by", derived.travellers?.highest?.label, level: nil)
                fact("Age policy", derived.agePolicy?.label, level: derived.agePolicy?.lvl)
                fact("Beach", resort.decisionTags.beachType.flatMap { labels.beach[$0] }, level: resort.levels.beachType)
            }
            SectionCard("Features") {
                ForEach(derived.features, id: \.key) { feature in
                    HStack(spacing: Space.s) {
                        FeatureStateMark(state: feature.state)
                        Text(feature.label).font(.subheadline)
                        Spacer()
                        if let lvl = feature.lvl { EvidenceBadge(level: lvl) }
                    }
                    .accessibilityElement(children: .combine)
                }
                Text("“Not listed” means HolidayCheck does not mention it — not that the resort lacks it.")
                    .font(.caption).foregroundStyle(Palette.fg3)
            }
        }
    }

    private func fact(_ label: LocalizedStringKey, _ value: String?, level: Evidence?) -> some View {
        HStack {
            Text(label).font(.subheadline).foregroundStyle(Palette.fg2)
            Spacer()
            Text(value ?? "—").font(.subheadline.weight(.semibold))
            if let level { EvidenceBadge(level: level) }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Stay: meal plan, price, rooms, dining, location and size with ranks, map snippet.
struct StayTab: View {
    let resort: Resort
    let derived: ResortDerived
    let labels: Rules.Labels

    var body: some View {
        let facts = resort.research?.facts ?? [:]
        VStack(alignment: .leading, spacing: Space.l) {
            SectionCard {
                row("Meal plan", resort.foodConcept, level: resort.levels.foodConcept)
                row(
                    "Price",
                    resort.priceTier.map {
                        "\(DataFormat.price($0)) \(labels.priceWords[String($0)] ?? "")\(resort.levels.priceTier == .e ? " · estimate" : "")"
                    },
                    level: resort.levels.priceTier)
                row("Rooms", facts["rooms"]?.value.number.map(JSMath.string), level: facts["rooms"]?.level)
                row("Built", facts["year_built"]?.value.number.map(JSMath.string), level: facts["year_built"]?.level)
                row("Renovated", facts["renovation"]?.value.number.map(JSMath.string), level: facts["renovation"]?.level)
            }
            if let dining = facts["dining"]?.value.object {
                SectionCard("Dining") {
                    ForEach(dining.keys.sorted(), id: \.self) { kind in
                        let entry = dining[kind]?.object
                        HStack {
                            Text(labels.dining[kind] ?? kind).font(.subheadline)
                            Spacer()
                            Text(entry?["n"]?.number.map(JSMath.string) ?? "—").font(.subheadline.weight(.semibold))
                            Text(entry?["ai"]?.string.flatMap { labels.mealPlanInclusion[$0] } ?? "").font(.caption).foregroundStyle(Palette.fg3)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
            }
            SectionCard("Location and size") {
                position("Sea", "coast", value: DataFormat.metres(resort.selection.coastDistanceM), closest: true)
                position(
                    "Town", "town", value: resort.distances.townKm.map { "\(DataFormat.km($0))\(resort.distances.town.map { " · \($0)" } ?? "")" },
                    closest: true)
                position("Airport", "airport", value: DataFormat.km(resort.distances.airportKm), closest: true)
                position("Rooms", "rooms", value: facts["rooms"]?.value.number.map(JSMath.string), closest: false)
                position("Site", "size", value: resort.selection.footprintHa.map { "\(DataFormat.one($0)) ha" }, closest: false)
            }
            MapSnippet(resort: resort)
        }
    }

    private func row(_ label: LocalizedStringKey, _ value: String?, level: Evidence?) -> some View {
        HStack {
            Text(label).font(.subheadline).foregroundStyle(Palette.fg2)
            Spacer()
            Text(value ?? "—").font(.subheadline.weight(.semibold))
            if let level { EvidenceBadge(level: level) }
        }
        .accessibilityElement(children: .combine)
    }

    private func position(_ label: LocalizedStringKey, _ metric: String, value: String?, closest: Bool) -> some View {
        let pos = derived.position(metric)
        return HStack {
            Text(label).font(.subheadline).foregroundStyle(Palette.fg2)
            Spacer()
            VStack(alignment: .trailing, spacing: 0) {
                Text(value ?? "—").font(.subheadline.weight(.semibold))
                if let pos {
                    Text("\(Ordinal.text(pos.rank)) \(closest ? "closest" : "largest") of \(pos.of)").font(.caption).foregroundStyle(Palette.fg3)
                }
            }
        }
        .accessibilityElement(children: .combine)
    }
}
