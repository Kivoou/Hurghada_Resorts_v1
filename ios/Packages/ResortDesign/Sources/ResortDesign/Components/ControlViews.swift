import SwiftUI

/// A filter chip with its live count; 0-count chips are dimmed but stay tappable (web rule).
public struct FilterChip: View {
    let label: String
    let count: Int?
    let selected: Bool
    let action: () -> Void

    public init(label: String, count: Int?, selected: Bool, action: @escaping () -> Void) {
        self.label = label
        self.count = count
        self.selected = selected
        self.action = action
    }

    public var body: some View {
        Button(action: action) {
            HStack(spacing: Space.xs) {
                Text(label)
                if let count { Text(String(count)).monospacedDigit().foregroundStyle(selected ? Palette.accentInk : Palette.fg3) }
            }
            .font(.subheadline)
            .padding(.horizontal, Space.m)
            .padding(.vertical, Space.s)
            .frame(minHeight: 44)
            .foregroundStyle(selected ? Palette.accentInk : Palette.fg1)
            .background(selected ? Palette.accent : Palette.bg2, in: Capsule())
            .opacity(count == 0 && !selected ? 0.45 : 1)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityValue(count.map { "\($0) resorts" } ?? "")
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// A titled card on a solid surface (content is never glass).
public struct SectionCard<Content: View>: View {
    let title: String?
    let content: Content

    public init(_ title: String? = nil, @ViewBuilder content: () -> Content) {
        self.title = title
        self.content = content()
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            if let title {
                Text(title).font(.headline).foregroundStyle(Palette.fg1).accessibilityAddTraits(.isHeader)
            }
            content
        }
        .padding(Space.l)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.bg1, in: RoundedRectangle(cornerRadius: Radius.card))
    }
}

/// A small statistic tile.
public struct StatTile: View {
    let title: String
    let value: String
    let caption: String?

    public init(title: String, value: String, caption: String? = nil) {
        self.title = title
        self.value = value
        self.caption = caption
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).microLabelStyle().foregroundStyle(Palette.fg3)
            Text(value).font(.scoreMedium).foregroundStyle(Palette.fg1)
            if let caption { Text(caption).font(.caption2).foregroundStyle(Palette.fg2) }
        }
        .padding(Space.m)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.bg1, in: RoundedRectangle(cornerRadius: Radius.card))
        .accessibilityElement(children: .combine)
    }
}
