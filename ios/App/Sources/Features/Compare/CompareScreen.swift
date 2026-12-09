import ResortCore
import ResortDesign
import SwiftUI

/// Up to three resorts side by side; highlighted rows differ in their known values (plan S-08).
struct CompareScreen: View {
    let catalog: ResortCatalog
    @Environment(UserModel.self) private var user
    @Environment(Router.self) private var router
    @Environment(\.dismiss) private var dismiss
    @State private var differencesOnly = false

    var body: some View {
        let ids = user.state.compare.filter { catalog.byID[$0] != nil }
        let matrix = CompareMatrix(fields: catalog.rules.labels.compareFields, derived: ids.compactMap { catalog.derived($0) })
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.m) {
                    Text("\(ids.count) of \(UserState.maxCompare) · highlighted rows differ").font(.subheadline).foregroundStyle(Palette.fg2)
                    Toggle("Differences only", isOn: $differencesOnly)
                    HStack(alignment: .top, spacing: Space.s) {
                        Color.clear.frame(width: 92, height: 1)
                        ForEach(ids, id: \.self) { id in header(id).frame(maxWidth: .infinity, alignment: .leading) }
                    }
                    ForEach(matrix.rows.filter { !differencesOnly || $0.differs }) { row in
                        HStack(alignment: .top, spacing: Space.s) {
                            HStack(spacing: 2) {
                                if row.differs { Text("●").foregroundStyle(Palette.lavenderInk).accessibilityHidden(true) }
                                Text(row.label).font(.caption.weight(.semibold)).foregroundStyle(Palette.fg2)
                            }
                            .frame(width: 92, alignment: .leading)
                            ForEach(Array(row.cells.enumerated()), id: \.offset) { _, cell in
                                HStack(spacing: 2) {
                                    Text(cell.v ?? cell.empty ?? "Unknown").font(.footnote)
                                        .foregroundStyle(cell.v == nil ? Palette.fg3 : Palette.fg1)
                                    if let lvl = cell.lvl { EvidenceBadge(level: lvl) }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                            }
                        }
                        .padding(.vertical, Space.xs)
                        .padding(.horizontal, Space.xs)
                        .background(row.differs ? Palette.lavender.opacity(0.18) : Color.clear, in: RoundedRectangle(cornerRadius: Radius.badge))
                        .accessibilityElement(children: .combine)
                        .accessibilityHint(row.differs ? "Values differ" : "")
                    }
                    if !ids.isEmpty {
                        Button("Clear compare", role: .destructive) {
                            user.update(undoText: String(localized: "Compare cleared")) { $0.compare.removeAll() }
                        }
                    }
                }
                .padding(Space.l)
            }
            .background(Palette.bg0)
            .navigationTitle("Compare")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
            .overlay {
                if ids.isEmpty {
                    ContentUnavailableView(
                        "Nothing to compare", systemImage: "square.split.2x1",
                        description: Text("Swipe left on a resort to add it."))
                }
            }
        }
    }

    private func header(_ id: String) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            if let resort = catalog.byID[id] {
                ScoreBadge(score: resort.compositeScore, band: catalog.rules.band(for: resort.compositeScore))
                Button(resort.name) {
                    dismiss()
                    router.open(id)
                }
                .font(.caption.weight(.semibold))
                .lineLimit(2)
                Button {
                    user.toggleCompare(id)
                } label: {
                    Label("Remove", systemImage: "xmark.circle")
                }
                .labelStyle(.iconOnly)
                .font(.caption)
            }
        }
    }
}
