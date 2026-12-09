import ResortCore
import ResortDesign
import SwiftUI

/// Header: "N resorts · sorted by X" and removable chips (query, filters, understood intents, shortlist).
struct ActiveFilterBar: View {
    let catalog: ResortCatalog
    let derived: DerivedResults
    @Environment(BrowseModel.self) private var browse

    var body: some View {
        VStack(alignment: .leading, spacing: Space.s) {
            Text("\(derived.results.count) resorts · \(sortLabel)")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Palette.fg2)
                .accessibilityAddTraits(.isHeader)
            if hasChips {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: Space.s) { chips }.padding(.vertical, 2)
                }
            }
        }
        .padding(.horizontal, Space.l)
        .padding(.vertical, Space.s)
    }

    private var sortLabel: String {
        catalog.rules.sortOptions.first { $0.key == browse.sort }?.label ?? browse.sort.rawValue
    }

    private var hasChips: Bool { !browse.query.isEmpty || !derived.active.isEmpty || browse.onlyShortlist }

    @ViewBuilder private var chips: some View {
        if browse.onlyShortlist {
            chip("Shortlist", symbol: "heart.fill") { browse.onlyShortlist = false }
        }
        if !browse.query.isEmpty {
            chip("\u{201C}\(browse.query)\u{201D}", symbol: "magnifyingglass") { browse.query = "" }
        }
        ForEach(activeValues, id: \.self) { item in
            chip(item.label, symbol: item.inferred ? "sparkles" : nil) { remove(item) }
        }
    }

    private struct Item: Hashable {
        let key: FilterKey
        let value: String
        let label: String
        let inferred: Bool
    }

    private var activeValues: [Item] {
        catalog.rules.filterGroups.flatMap { group -> [Item] in
            guard let key = FilterKey(rawValue: group.key) else { return [] }
            return derived.active.values(key).map { value in
                Item(
                    key: key, value: value, label: group.options.first { $0.value == value }?.label ?? value,
                    inferred: !browse.filters.contains(key, value))
            }
        }
    }

    /// Explicit values are removed from the filters; understood ones by removing the phrase's value from the
    /// query's intents — implemented by committing the query into explicit filters first, then removing.
    private func remove(_ item: Item) {
        if item.inferred { browse.commitQuery(using: catalog.engine.parser) }
        browse.filters = browse.filters.removing(item.key, item.value)
    }

    private func chip(_ text: String, symbol: String?, remove: @escaping () -> Void) -> some View {
        Button(action: remove) {
            HStack(spacing: Space.xs) {
                if let symbol { Image(systemName: symbol) }
                Text(text)
                Image(systemName: "xmark").font(.caption2.weight(.bold))
            }
            .font(.footnote)
            .padding(.horizontal, Space.m)
            .padding(.vertical, Space.xs + 2)
            .foregroundStyle(Palette.accentInk)
            .background(Palette.accent, in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(text)
        .accessibilityHint("Removes this filter")
    }
}

/// Empty results with up to three relaxers ("Remove X → N") and Clear filters (web parity).
struct EmptyResultsView: View {
    let catalog: ResortCatalog
    @Environment(BrowseModel.self) private var browse
    @Environment(UserModel.self) private var user

    var body: some View {
        let inputs = browse.inputs(shortlist: user.state.shortlist)
        let relaxers = Facets(engine: catalog.engine, rules: catalog.rules).relaxers(inputs, current: 0)
        ContentUnavailableView {
            Label("No resorts match this combination.", systemImage: "line.3.horizontal.decrease.circle")
        } actions: {
            ForEach(relaxers, id: \.self) { relaxer in
                Button("Remove \(relaxer.label) → \(relaxer.count)") { apply(relaxer) }
            }
            Button("Clear filters") { browse.reset() }.buttonStyle(.borderedProminent)
        }
        .accessibilityIdentifier(AccessibilityID.emptyState)
    }

    private func apply(_ relaxer: Relaxer) {
        switch relaxer.target {
        case .filter(let key, let value): browse.filters = browse.filters.removing(key, value)
        case .query: browse.query = ""
        case .shortlist: browse.onlyShortlist = false
        }
    }
}
