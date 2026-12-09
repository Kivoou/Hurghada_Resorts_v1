import ResortCore
import ResortDesign
import SwiftUI

/// Filter groups with live counts; groups under 80 % coverage say so (plan S-03).
struct FilterSheet: View {
    let catalog: ResortCatalog
    @Environment(BrowseModel.self) private var browse
    @Environment(UserModel.self) private var user
    @Environment(Preferences.self) private var preferences
    @Environment(\.dismiss) private var dismiss
    @State private var toggles = 0

    var body: some View {
        let inputs = browse.inputs(shortlist: user.state.shortlist)
        let counts = Facets(engine: catalog.engine, rules: catalog.rules).counts(inputs)
        let total = catalog.engine.count(inputs)
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.xl) {
                    ForEach(catalog.rules.filterGroups, id: \.key) { group in
                        groupView(group, counts: counts[group.key] ?? [:])
                    }
                }
                .padding(Space.l)
            }
            .background(Palette.bg0)
            .navigationTitle("Filters")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Reset") {
                        browse.filters = Filters()
                        browse.onlyShortlist = false
                    }
                }
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
            .safeAreaInset(edge: .bottom) {
                Button {
                    dismiss()
                } label: {
                    Text("Show \(total) resorts").frame(maxWidth: .infinity).padding(.vertical, Space.s)
                }
                .buttonStyle(.glassProminent)
                .padding(Space.l)
            }
        }
        .presentationDetents([.medium, .large])
        .sensoryFeedback(.selection, trigger: toggles) { _, _ in preferences.haptics }
    }

    private func groupView(_ group: Rules.FilterGroup, counts: [String: Int]) -> some View {
        VStack(alignment: .leading, spacing: Space.s) {
            HStack(alignment: .firstTextBaseline) {
                Text(group.title).font(.headline).foregroundStyle(Palette.fg1).accessibilityAddTraits(.isHeader)
                if let note = coverageNote(group) {
                    Text(note).font(.caption).foregroundStyle(Palette.fg3)
                }
            }
            FlowLayout(spacing: Space.s) {
                ForEach(group.options, id: \.value) { option in
                    let key = FilterKey(rawValue: group.key)
                    let selected = key.map { browse.filters.contains($0, option.value) } ?? false
                    FilterChip(label: option.label, count: counts[option.value], selected: selected) {
                        guard let key else { return }
                        browse.filters = browse.filters.toggling(key, option.value)
                        toggles += 1
                    }
                }
            }
        }
    }

    /// Web `coverageNote`: below 80 % coverage → "researched 37/135".
    private func coverageNote(_ group: Rules.FilterGroup) -> String? {
        guard let needs = group.needs, let unit = group.unit else { return nil }
        let total = catalog.bundle.coverage["total"] ?? catalog.resorts.count
        let count = catalog.bundle.coverage[needs] ?? 0
        guard total > 0, Double(count) / Double(total) < 0.8 else { return nil }
        return "\(unit) \(count)/\(total)"
    }
}

/// Wrapping layout for chips.
struct FlowLayout: Layout {
    var spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        var maxX: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0, x + size.width > width {
                x = 0
                y += rowHeight + spacing
                rowHeight = 0
            }
            x += size.width + spacing
            maxX = max(maxX, x - spacing)
            rowHeight = max(rowHeight, size.height)
        }
        return CGSize(width: min(maxX, width), height: y + rowHeight)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX
        var y = bounds.minY
        var rowHeight: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > bounds.minX, x + size.width > bounds.maxX {
                x = bounds.minX
                y += rowHeight + spacing
                rowHeight = 0
            }
            subview.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
        }
    }
}
