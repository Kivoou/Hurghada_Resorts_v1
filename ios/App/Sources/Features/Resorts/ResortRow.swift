import ResortCore
import ResortDesign
import SwiftUI

/// The K2 "boarding pass" row, native (plan S-02): score stub | name, stars, zone, key grid, tags; Top / Flop.
struct ResortRow: View {
    let resort: Resort
    let derived: ResortDerived?
    let rules: Rules
    let compact: Bool
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(UserModel.self) private var user

    var body: some View {
        Group {
            if let derived {
                if compact { compactRow(derived) } else { fullRow(derived) }
            } else {
                Text(resort.name)
            }
        }
        .padding(Space.m)
        .background(Palette.bg1, in: RoundedRectangle(cornerRadius: Radius.card))
        .overlay(alignment: .topTrailing) { marks }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier(AccessibilityID.row(resort.id))
    }

    private var band: Rules.Band { rules.band(for: resort.compositeScore) }

    private func fullRow(_ derived: ResortDerived) -> some View {
        VStack(alignment: .leading, spacing: Space.m) {
            let stub = ScoreStubView(
                score: resort.compositeScore, band: band, position: derived.position("score"),
                platforms: derived.platformRows)
            if typeSize.isAccessibilitySize {
                header
                stub
                KeyGridView(facts: KeyFacts.cells(resort, derived, labels: rules.labels))
            } else {
                HStack(alignment: .top, spacing: Space.m) {
                    stub.frame(width: 118)
                    VStack(alignment: .leading, spacing: Space.s) {
                        header
                        KeyGridView(facts: KeyFacts.cells(resort, derived, labels: rules.labels))
                        TagPills(tags: KeyFacts.tags(resort, labels: rules.labels))
                    }
                }
            }
            TopFlopView(prosCons: derived.prosCons)
        }
    }

    private func compactRow(_ derived: ResortDerived) -> some View {
        HStack(alignment: .center, spacing: Space.m) {
            ScoreBadge(score: resort.compositeScore, band: band)
            VStack(alignment: .leading, spacing: 2) {
                header
                if let top = derived.prosCons.pros.first {
                    Text(top.short ?? top.text).font(.caption).foregroundStyle(Palette.mintInk).lineLimit(1)
                }
            }
            Spacer(minLength: 0)
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(resort.name).font(.headline).foregroundStyle(Palette.fg1).lineLimit(3)
            HStack(spacing: Space.s) {
                StarChip(stars: resort.stars)
                Text(resort.zone.rawValue).font(.caption).foregroundStyle(Palette.fg2)
                Label(DataFormat.km(resort.distances.airportKm), systemImage: "airplane")
                    .font(.caption).foregroundStyle(Palette.fg2).labelStyle(.titleAndIcon)
                    .accessibilityLabel("\(DataFormat.km(resort.distances.airportKm)) to the airport")
            }
        }
    }

    @ViewBuilder private var marks: some View {
        let saved = user.isSaved(resort.id)
        let comparing = user.isComparing(resort.id)
        if saved || comparing {
            HStack(spacing: Space.xs) {
                if comparing { Image(systemName: "square.split.2x1.fill").accessibilityLabel("In compare") }
                if saved { Image(systemName: "heart.fill").accessibilityLabel("On shortlist") }
            }
            .font(.caption)
            .foregroundStyle(Palette.coralInk)
            .padding(Space.s)
        }
    }
}
