import ResortCore
import ResortDesign
import SwiftUI

/// Resorts tab: ranked list with sort, filters and the zoom transition into the detail (plan S-02).
struct ResortsTab: View {
    let catalog: ResortCatalog
    @Environment(Router.self) private var router
    @Namespace private var zoom

    var body: some View {
        @Bindable var router = router
        NavigationStack(path: $router.resortsPath) {
            ResortListScreen(catalog: catalog, zoom: zoom)
                .navigationTitle("Resorts")
                .toolbar { ResortsToolbar(catalog: catalog) }
                .navigationDestination(for: Route.self) { route in
                    RouteDestination(route: route, catalog: catalog)
                        .navigationTransition(.zoom(sourceID: route, in: zoom))
                }
        }
    }
}

/// The ranked list shared by the Resorts and Search tabs.
struct ResortListScreen: View {
    let catalog: ResortCatalog
    let zoom: Namespace.ID
    @Environment(BrowseModel.self) private var browse
    @Environment(UserModel.self) private var user
    @Environment(Router.self) private var router
    @Environment(Preferences.self) private var preferences

    var body: some View {
        let derived = browse.results(catalog, shortlist: user.state.shortlist)
        List {
            Section {
                SwipeToSaveTipRow().listRowBackground(Color.clear).listRowSeparator(.hidden)
                ActiveFilterBar(catalog: catalog, derived: derived)
                    .listRowInsets(EdgeInsets())
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
            if derived.results.isEmpty {
                EmptyResultsView(catalog: catalog)
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
            ForEach(derived.results) { ranked in
                ResortRow(
                    resort: ranked.resort, derived: catalog.derived(ranked.id), rules: catalog.rules,
                    compact: preferences.density == .compact
                )
                .matchedTransitionSource(id: Route.resort(ranked.id), in: zoom)
                .contentShape(Rectangle())
                .onTapGesture { router.open(ranked.id) }
                .accessibilityAddTraits(.isButton)
                .accessibilityAction { router.open(ranked.id) }
                .resortActions(ranked.resort, catalog: catalog)
                .listRowInsets(EdgeInsets(top: Space.xs, leading: Space.l, bottom: Space.xs, trailing: Space.l))
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .background(Palette.bg0)
        .accessibilityIdentifier(AccessibilityID.resortList)
    }
}

/// Settings, sort, filters and compare in the Resorts navigation bar.
struct ResortsToolbar: ToolbarContent {
    let catalog: ResortCatalog
    @Environment(BrowseModel.self) private var browse
    @Environment(UserModel.self) private var user
    @Environment(Router.self) private var router

    var body: some ToolbarContent {
        @Bindable var browse = browse
        ToolbarItem(placement: .topBarLeading) {
            Button {
                router.sheet = .settings
            } label: {
                Label("Settings", systemImage: "gearshape")
            }
            .accessibilityIdentifier(AccessibilityID.settingsButton)
        }
        ToolbarItemGroup(placement: .topBarTrailing) {
            Menu {
                Picker("Sort", selection: $browse.sort) {
                    ForEach(catalog.rules.sortOptions, id: \.key) { option in
                        Text(option.label).tag(option.key)
                    }
                }
            } label: {
                Label("Sort", systemImage: "arrow.up.arrow.down")
            }
            .accessibilityIdentifier(AccessibilityID.sortMenu)
            Button {
                router.sheet = .filters
            } label: {
                Label("Filters", systemImage: browse.activeCount > 0 ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease")
            }
            .badge(browse.activeCount)
            .accessibilityIdentifier(AccessibilityID.filterButton)
            .accessibilityValue(browse.activeCount > 0 ? "\(browse.activeCount) active" : "")
            if !user.state.compare.isEmpty {
                Button {
                    router.sheet = .compare
                } label: {
                    Label("Compare", systemImage: "square.split.2x1")
                }
                .badge(user.state.compare.count)
            }
        }
    }
}

/// Row actions: swipe save / compare, context menu with preview.
extension View {
    func resortActions(_ resort: Resort, catalog: ResortCatalog) -> some View {
        modifier(ResortActions(resort: resort, catalog: catalog))
    }
}

private struct ResortActions: ViewModifier {
    let resort: Resort
    let catalog: ResortCatalog
    @Environment(UserModel.self) private var user
    @Environment(Router.self) private var router
    @Environment(Preferences.self) private var preferences
    @State private var savedTrigger = 0
    @State private var fullTrigger = 0

    func body(content: Content) -> some View {
        let saved = user.isSaved(resort.id)
        let comparing = user.isComparing(resort.id)
        content
            .swipeActions(edge: .leading) {
                Button {
                    toggleSave()
                } label: {
                    Label(saved ? "Unsave" : "Save", systemImage: saved ? "heart.slash" : "heart")
                }
                .tint(Palette.coral)
            }
            .swipeActions(edge: .trailing) {
                Button {
                    toggleCompare()
                } label: {
                    Label(comparing ? "Remove from compare" : "Compare", systemImage: "square.split.2x1")
                }
                .tint(Palette.lavender)
            }
            .contextMenu {
                Button {
                    router.open(resort.id)
                } label: {
                    Label("Open", systemImage: "arrow.up.right")
                }
                Button {
                    toggleSave()
                } label: {
                    Label(saved ? "Remove from shortlist" : "Add to shortlist", systemImage: "heart")
                }
                Button {
                    toggleCompare()
                } label: {
                    Label(comparing ? "Remove from compare" : "Add to compare", systemImage: "square.split.2x1")
                }
                Button {
                    router.tab = .map
                    router.mapFocus = resort.id
                } label: {
                    Label("Show on map", systemImage: "map")
                }
                if let url = DeepLinkRouter.webURL(resort: resort.id) {
                    ShareLink(item: url, subject: Text(resort.name)) { Label("Share", systemImage: "square.and.arrow.up") }
                }
            } preview: {
                if let derived = catalog.derived(resort.id) {
                    ResortRow(resort: resort, derived: derived, rules: catalog.rules, compact: false)
                        .padding()
                        .frame(width: 400)
                        .background(Palette.bg0)
                }
            }
            .accessibilityAction(named: saved ? "Remove from shortlist" : "Add to shortlist") { toggleSave() }
            .accessibilityAction(named: comparing ? "Remove from compare" : "Add to compare") { toggleCompare() }
            .sensoryFeedback(.success, trigger: savedTrigger) { _, _ in preferences.haptics }
            .sensoryFeedback(.warning, trigger: fullTrigger) { _, _ in preferences.haptics }
    }

    private func toggleSave() {
        user.toggleSaved(resort.id, name: resort.name)
        savedTrigger += 1
    }

    private func toggleCompare() {
        if !user.toggleCompare(resort.id) { fullTrigger += 1 }
    }
}
