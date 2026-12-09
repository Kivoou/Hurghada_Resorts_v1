import ResortCore
import ResortDesign
import SwiftUI

/// A search token = one explicit filter value (understood phrases become tokens on submit; plan S-05).
struct FilterToken: Identifiable, Hashable {
    let key: FilterKey
    let value: String
    let label: String
    var id: String { "\(key.rawValue)=\(value)" }
}

/// Natural-language search with removable tokens, suggestions and recent searches.
struct SearchTab: View {
    let catalog: ResortCatalog
    @Environment(BrowseModel.self) private var browse
    @Environment(Router.self) private var router
    @Environment(Preferences.self) private var preferences
    @Namespace private var zoom
    @State private var recents: [String] = []

    var body: some View {
        @Bindable var browse = browse
        @Bindable var router = router
        NavigationStack(path: $router.searchPath) {
            ResortListScreen(catalog: catalog, zoom: zoom)
                .navigationTitle("Search")
                .navigationDestination(for: Route.self) { route in
                    RouteDestination(route: route, catalog: catalog).navigationTransition(.zoom(sourceID: route, in: zoom))
                }
                .searchable(text: $browse.query, tokens: tokensBinding, prompt: Text("Try “family reef makadi cheap”")) { token in
                    Text(token.label)
                }
                .searchSuggestions { suggestions }
                .onSubmit(of: .search) {
                    let text = browse.query.trimmingCharacters(in: .whitespaces)
                    if !text.isEmpty { recents = ([text] + recents.filter { $0 != text }).prefix(8).map { $0 } }
                    browse.commitQuery(using: catalog.engine.parser)
                }
        }
    }

    private var tokensBinding: Binding<[FilterToken]> {
        Binding {
            catalog.rules.filterGroups.flatMap { group -> [FilterToken] in
                guard let key = FilterKey(rawValue: group.key) else { return [] }
                return browse.filters.values(key).map { value in
                    FilterToken(key: key, value: value, label: group.options.first { $0.value == value }?.label ?? value)
                }
            }
        } set: { tokens in
            var filters = Filters()
            for token in tokens { filters = filters.adding(token.key, token.value) }
            browse.filters = filters
        }
    }

    @ViewBuilder private var suggestions: some View {
        let parsed = catalog.engine.parser.parse(browse.query)
        if !parsed.matchedPhrases.isEmpty {
            Section("Understood") {
                ForEach(understood(parsed), id: \.self) { label in
                    Label(label, systemImage: "sparkles")
                }
            }
        }
        if browse.query.isEmpty, !recents.isEmpty {
            Section("Recent") {
                ForEach(recents, id: \.self) { text in
                    Label(text, systemImage: "clock").searchCompletion(text)
                }
            }
        }
        if preferences.smartSearch, SmartSearch.isAvailable, parsed.freeText.split(separator: " ").count >= 2 {
            SmartSearchSuggestion(text: parsed.freeText, catalog: catalog)
        }
        if !parsed.freeText.isEmpty {
            let hits = catalog.engine.fuzzy.search(parsed.freeText).prefix(5)
            Section("Resorts") {
                ForEach(Array(hits), id: \.id) { hit in
                    if let resort = catalog.byID[hit.id] {
                        Button {
                            router.open(resort.id)
                        } label: {
                            Label(resort.name, systemImage: "building.2")
                        }
                    }
                }
            }
        }
    }

    private func understood(_ parsed: ParsedQuery) -> [String] {
        catalog.rules.filterGroups.flatMap { group -> [String] in
            guard let key = FilterKey(rawValue: group.key) else { return [] }
            return parsed.intents.values(key).map { value in group.options.first { $0.value == value }?.label ?? value }
        }
    }
}
