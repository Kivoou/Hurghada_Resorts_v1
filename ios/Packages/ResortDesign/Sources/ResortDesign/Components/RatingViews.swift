import ResortCore
import SwiftUI

/// Five stars, own stars gold, the rest dimmed; "Stars unknown" without a value.
public struct StarChip: View {
    let stars: Int?

    public init(stars: Int?) { self.stars = stars }

    public var body: some View {
        let n = max(0, min(5, stars ?? 0))
        HStack(spacing: 0) {
            Text(String(repeating: "★", count: n)).foregroundStyle(Palette.butterInk)
            Text(String(repeating: "★", count: 5 - n)).foregroundStyle(Palette.fg3.opacity(0.35))
        }
        .font(.caption2)
        .padding(.horizontal, Space.xs)
        .padding(.vertical, 1)
        .background(Palette.butter.opacity(0.18), in: RoundedRectangle(cornerRadius: Radius.badge))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(stars.map { "\($0) of 5 stars" } ?? "Stars unknown")
    }
}

/// One segment per scale point, filled up to the rating (web `Segments`).
public struct SegmentBar: View {
    let value: Double?
    let max: Int
    let tint: Color

    public init(value: Double?, max: Int, tint: Color) {
        self.value = value
        self.max = max
        self.tint = tint
    }

    public var body: some View {
        HStack(spacing: 2) {
            ForEach(0..<max, id: \.self) { index in
                Capsule()
                    .fill(segmentFill(index))
                    .frame(height: 4)
            }
        }
        .accessibilityHidden(true)
    }

    private func segmentFill(_ index: Int) -> Color {
        guard let value else { return tint.opacity(0.15) }
        let filled = value - Double(index)
        if filled >= 1 { return tint }
        if filled > 0 { return tint.opacity(0.55) }
        return tint.opacity(0.15)
    }
}

/// A platform line inside the score stub: label, value /max, segments, note.
public struct PlatformLineView: View {
    let row: PlatformRow

    public init(row: PlatformRow) { self.row = row }

    public var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack {
                ViewThatFits(in: .horizontal) {
                    Text(row.label)
                    Text(row.shortLabel)
                }
                .font(.caption2.weight(.semibold))
                Spacer(minLength: Space.xs)
                Text(row.rating.map(DataFormat.one) ?? "—").font(.caption.weight(.bold)).monospacedDigit()
            }
            SegmentBar(value: row.rating, max: row.max, tint: Palette.fillInk)
                .opacity(row.unverified ? 0.5 : 1)
            Text(KeyFacts.platformNote(row)).font(.caption2).opacity(0.8)
        }
        .opacity(row.unverified ? 0.6 : 1)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(row.label)
        .accessibilityValue("\(row.rating.map { "\(DataFormat.one($0)) of \(row.max)" } ?? "no rating"), \(KeyFacts.platformNote(row))")
    }
}

/// Score stub: band-coloured panel with score, band, rank and the three platforms (web K2 `ScoreStub`).
public struct ScoreStubView: View {
    let score: Double?
    let band: Rules.Band
    let position: Position?
    let platforms: [PlatformRow]
    let wide: Bool

    public init(score: Double?, band: Rules.Band, position: Position?, platforms: [PlatformRow], wide: Bool = false) {
        self.score = score
        self.band = band
        self.position = position
        self.platforms = platforms
        self.wide = wide
    }

    public var body: some View {
        let tone = Tone.band(band.tone)
        let layout = wide ? AnyLayout(HStackLayout(alignment: .top, spacing: Space.l)) : AnyLayout(VStackLayout(alignment: .leading, spacing: Space.s))
        layout {
            headline
            VStack(alignment: .leading, spacing: Space.s) {
                ForEach(platforms, id: \.key) { PlatformLineView(row: $0) }
                Divider().overlay(Palette.fillInk.opacity(0.2))
                let total = KeyFacts.ratingsInScore(platforms)
                Text(total > 0 ? "\(DataFormat.grouped(total)) ratings in the score" : "No ratings in the score yet")
                    .font(.caption2)
            }
        }
        .foregroundStyle(Palette.fillInk)
        .padding(Space.m)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(score == nil ? Palette.bg3 : Palette.fill(tone), in: RoundedRectangle(cornerRadius: Radius.card - 4))
    }

    private var headline: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("Score").microLabelStyle().opacity(0.8)
            Text(score.map(DataFormat.score) ?? "–").font(wide ? .scoreLarge : .scoreMedium)
            Text(band.label).font(.caption.weight(.semibold))
            Text(position.map { "#\($0.rank) of \($0.of)" } ?? "Not ranked").font(.caption2).opacity(0.8)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Score")
        .accessibilityValue(
            score.map { "\(DataFormat.score($0)), \(band.label), \(position.map { "rank \($0.rank) of \($0.of)" } ?? "not ranked")" } ?? band.label)
    }
}

/// Compact score badge (pill) with band colour and a text equivalent.
public struct ScoreBadge: View {
    let score: Double?
    let band: Rules.Band

    public init(score: Double?, band: Rules.Band) {
        self.score = score
        self.band = band
    }

    public var body: some View {
        Text(score.map(DataFormat.wholeScore) ?? "–")
            .font(.scoreSmall)
            .foregroundStyle(Palette.fillInk)
            .padding(.horizontal, Space.s)
            .padding(.vertical, Space.xs)
            .background(score == nil ? Palette.bg3 : Palette.fill(Tone.band(band.tone)), in: Capsule())
            .accessibilityLabel(score.map { "Score \(DataFormat.score($0)), \(band.label)" } ?? band.label)
    }
}

extension PlatformRow {
    /// Short platform name for narrow layouts (VoiceOver always reads the full name).
    public var shortLabel: String {
        switch key {
        case .google: "Google"
        case .hc: "HC"
        case .ta: "TA"
        }
    }
}
