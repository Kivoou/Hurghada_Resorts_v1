import FoundationModels
import ResortCore
import SwiftUI

/// What the on-device model may propose: only the parser's own vocabulary (plan D-15, WP-5.2).
@Generable
nonisolated struct SearchIntentDraft {
    @Guide(description: "Guest types, only from: family, couples, adults_only, divers, kitesurfers, budget")
    var guestProfiles: [String]
    @Guide(description: "Beach types, only from: sandy, house_reef, lagoon, pontoon, mixed")
    var beachTypes: [String]
    @Guide(description: "Areas, only from: El Gouna, Hurghada North, Hurghada Downtown, Hurghada South, Sahl Hasheesh, Makadi Bay, Soma Bay, Safaga")
    var zones: [String]
    @Guide(description: "Price tiers as numbers: 1 budget, 2 mid-range, 3 upscale, 4 luxury")
    var priceTiers: [Int]
    @Guide(description: "Meal plans, only from: Ultra All Inclusive, All Inclusive, Full Board, Half Board, Bed & Breakfast")
    var foodConcepts: [String]
    @Guide(description: "Required facilities, only from: aqua_park, kids_club, dive_centre, kite_centre")
    var facilities: [String]
}

/// Labs feature: interprets free text into filter *proposals*; never states facts, never applies on its own.
enum SmartSearch {
    static var isAvailable: Bool { SystemLanguageModel.default.availability == .available }

    /// Proposed filters, every value re-validated against the filter options (out-of-vocabulary values dropped).
    static func interpret(_ text: String, rules: Rules) async -> Filters? {
        guard isAvailable else { return nil }
        let session = LanguageModelSession(
            instructions: "Map a holiday-resort search to filter values. Use only the allowed values. Leave a list empty when unsure."
        )
        do {
            let draft = try await session.respond(to: text, generating: SearchIntentDraft.self).content
            var filters = Filters()
            let proposals: [(FilterKey, [String])] = [
                (.guestProfiles, draft.guestProfiles), (.beachTypes, draft.beachTypes), (.zones, draft.zones),
                (.priceTiers, draft.priceTiers.map(String.init)), (.foodConcepts, draft.foodConcepts), (.facilities, draft.facilities),
            ]
            for (key, values) in proposals {
                let allowed = Set(rules.filterGroups.first { $0.key == key.rawValue }?.options.map(\.value) ?? [])
                for value in values where allowed.contains(value) { filters = filters.adding(key, value) }
            }
            return filters.isEmpty ? nil : filters
        } catch {
            Diagnostics.shared.log.notice("smart search failed: \(String(describing: error), privacy: .public)")
            return nil
        }
    }
}

/// "Interpret with Apple Intelligence" suggestion row with a cancellable 1.5 s budget and an explicit Apply.
struct SmartSearchSuggestion: View {
    let text: String
    let catalog: ResortCatalog
    @Environment(BrowseModel.self) private var browse
    @State private var proposal: Filters?
    @State private var running = false

    var body: some View {
        Section("Smart search (Labs)") {
            if let proposal {
                Text(labels(proposal).joined(separator: " · ")).font(.subheadline)
                Button("Apply suggested filters") {
                    browse.filters = browse.filters.merged(with: proposal)
                    browse.query = ""
                    self.proposal = nil
                }
            } else {
                Button {
                    Task { await run() }
                } label: {
                    Label(running ? "Interpreting…" : "Interpret with Apple Intelligence", systemImage: "apple.intelligence")
                }
                .disabled(running)
            }
        }
    }

    private func run() async {
        running = true
        defer { running = false }
        let rules = catalog.rules
        let result = await withTaskGroup(of: Filters?.self) { group in
            group.addTask { await SmartSearch.interpret(text, rules: rules) }
            group.addTask {
                try? await Task.sleep(for: .seconds(1.5))  // guard:allow try? the budget ends either way
                return nil
            }
            let first = await group.next() ?? nil
            group.cancelAll()
            return first
        }
        proposal = result
    }

    private func labels(_ filters: Filters) -> [String] {
        catalog.rules.filterGroups.flatMap { group -> [String] in
            guard let key = FilterKey(rawValue: group.key) else { return [] }
            return filters.values(key).map { value in group.options.first { $0.value == value }?.label ?? value }
        }
    }
}
