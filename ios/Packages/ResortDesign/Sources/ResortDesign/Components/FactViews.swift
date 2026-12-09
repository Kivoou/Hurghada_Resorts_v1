import ResortCore
import SwiftUI

/// The 3 × 3 key grid; one column at accessibility text sizes. Unknown values read "—".
public struct KeyGridView: View {
    let facts: [KeyFact]
    @Environment(\.dynamicTypeSize) private var typeSize

    public init(facts: [KeyFact]) { self.facts = facts }

    public var body: some View {
        let columns = Array(
            repeating: GridItem(.flexible(), spacing: Space.s, alignment: .topLeading),
            count: typeSize.isAccessibilitySize ? 1 : 3)
        LazyVGrid(columns: columns, alignment: .leading, spacing: Space.s) {
            ForEach(facts) { fact in
                VStack(alignment: .leading, spacing: 1) {
                    Text(fact.label).microLabelStyle().foregroundStyle(Palette.fg3)
                    value(fact).font(.footnote.weight(.semibold)).foregroundStyle(Palette.fg1)
                    if let detail = fact.detail {
                        Text(detail).font(.caption2).foregroundStyle(Palette.fg2)
                    }
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(fact.label)
                .accessibilityValue([fact.value ?? "unknown", fact.detail].compactMap { $0 }.joined(separator: ", "))
            }
        }
    }

    @ViewBuilder private func value(_ fact: KeyFact) -> some View {
        if let tier = fact.priceTier {
            let filled = Text(DataFormat.price(tier)).foregroundStyle(Palette.lavenderInk)
            let rest = Text(DataFormat.price(4 - tier)).foregroundStyle(Palette.fg3.opacity(0.4))
            Text("\(filled)\(rest)")
        } else {
            Text(fact.value ?? "—")
        }
    }
}

/// Outline tag pills (guest types, beach).
public struct TagPills: View {
    let tags: [String]

    public init(tags: [String]) { self.tags = tags }

    public var body: some View {
        if !tags.isEmpty {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Space.xs) { pills }
                VStack(alignment: .leading, spacing: Space.xs) { pills }
            }
        }
    }

    private var pills: some View {
        ForEach(tags, id: \.self) { tag in
            Text(tag)
                .font(.caption2)
                .foregroundStyle(Palette.fg2)
                .padding(.horizontal, Space.s)
                .padding(.vertical, 2)
                .overlay(Capsule().strokeBorder(Palette.fg3.opacity(0.35)))
        }
    }
}

/// Top (mint) and Flop (coral), one line each, short headlines; honest empty states.
public struct TopFlopView: View {
    let prosCons: ProsCons
    let limit: Int

    public init(prosCons: ProsCons, limit: Int = 3) {
        self.prosCons = prosCons
        self.limit = limit
    }

    public var body: some View {
        if !prosCons.researched {
            Text("Guest comments not researched yet").font(.caption).foregroundStyle(Palette.fg3)
        } else {
            HStack(alignment: .top, spacing: Space.m) {
                column("Top", prosCons.pros, tone: .mint)
                column("Flop", prosCons.cons, tone: .coral)
            }
        }
    }

    private func column(_ title: String, _ points: [GuestPoint], tone: Tone) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).microLabelStyle().foregroundStyle(Palette.ink(tone))
            if points.isEmpty {
                Text("None reported").font(.caption).foregroundStyle(Palette.fg3)
            } else {
                ForEach(Array(points.prefix(limit).enumerated()), id: \.offset) { _, point in
                    Text(point.short ?? point.text)
                        .font(.caption)
                        .foregroundStyle(Palette.fg1)
                        .lineLimit(1)
                        .accessibilityLabel(point.text)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// Evidence badge: letter + word, tone and border style carry the level (ADR-0008).
public struct EvidenceBadge: View {
    let level: Evidence

    public init(level: Evidence) { self.level = level }

    private var word: String {
        switch level {
        case .a: "Verified"
        case .b: "Sourced"
        case .c: "Single source"
        case .e: "Estimate"
        case .x: "Conflict"
        }
    }

    public var body: some View {
        Text(level.rawValue)
            .font(.caption2.weight(.bold))
            .foregroundStyle(Palette.fillInk)
            .frame(minWidth: 18)
            .padding(.horizontal, 3)
            .background(level == .c ? Color.clear : Palette.fill(Tone.evidence(level)), in: RoundedRectangle(cornerRadius: 4))
            .overlay(
                RoundedRectangle(cornerRadius: 4)
                    .strokeBorder(Palette.fg3, style: StrokeStyle(lineWidth: 1, dash: level == .c ? [2, 2] : level == .e ? [4, 2] : []))
            )
            .accessibilityLabel("Evidence: \(word)")
    }
}

/// yes ✓ / no ✗ / unknown ? / not listed · — always with a text equivalent.
public struct FeatureStateMark: View {
    let state: String

    public init(state: String) { self.state = state }

    public var body: some View {
        Image(systemName: symbol)
            .font(.caption.weight(.bold))
            .foregroundStyle(color)
            .frame(width: 20, height: 20)
            .accessibilityLabel(word)
    }

    private var symbol: String {
        switch state {
        case "yes": "checkmark"
        case "no": "xmark"
        case "not_listed": "minus"
        default: "questionmark"
        }
    }

    private var color: Color {
        switch state {
        case "yes": Palette.mintInk
        case "no": Palette.coralInk
        default: Palette.fg3
        }
    }

    public var word: String {
        switch state {
        case "yes": "Yes"
        case "no": "No"
        case "not_listed": "Not listed"
        default: "Unknown"
        }
    }
}
