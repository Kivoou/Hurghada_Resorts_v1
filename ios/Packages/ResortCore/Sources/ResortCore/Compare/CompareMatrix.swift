import Foundation

/// Side-by-side comparison of up to three resorts over the precomputed compare cells (`src/domain/compare.js`).
public struct CompareMatrix: Sendable {
    /// One compared field.
    public struct Row: Hashable, Sendable, Identifiable {
        public let key: String
        public let label: String
        public let cells: [CompareCell]
        /// True only when the *known* values differ (unknown never counts as a difference).
        public let differs: Bool
        public var id: String { key }
    }

    public let rows: [Row]

    public init(fields: [Rules.Labels.KeyLabel], derived: [ResortDerived]) {
        rows = fields.map { field in
            let cells = derived.map { d in
                d.compare.first { $0.key == field.key } ?? CompareCell(key: field.key, v: nil, lvl: nil, empty: nil)
            }
            let known = Set(cells.compactMap(\.v))
            return Row(key: field.key, label: field.label, cells: cells, differs: known.count > 1)
        }
    }
}
