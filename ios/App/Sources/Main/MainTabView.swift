import ResortCore
import ResortDesign
import SwiftUI

/// The five tabs with Liquid Glass tab bar (plan §4.2).
struct MainTabView: View {
    let catalog: ResortCatalog
    @Environment(Router.self) private var router
    @Environment(UserModel.self) private var user

    var body: some View {
        @Bindable var router = router
        TabView(selection: $router.tab) {
            Tab("Resorts", systemImage: "list.number", value: AppTab.resorts) {
                ResortsTab(catalog: catalog).accessibilityIdentifier(AccessibilityID.tabResorts)
            }
            Tab("Map", systemImage: "map", value: AppTab.map) {
                MapTab(catalog: catalog)
            }
            Tab("Saved", systemImage: "heart", value: AppTab.saved) {
                SavedTab(catalog: catalog)
            }
            .badge(user.state.shortlist.count)
            Tab("Insights", systemImage: "chart.bar.xaxis", value: AppTab.insights) {
                InsightsTab(catalog: catalog)
            }
            Tab(value: AppTab.search, role: .search) {
                SearchTab(catalog: catalog)
            }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
        .resortSearch(catalog: catalog)
        .tabViewSearchActivation(.searchTabSelection)
        .tabViewBottomAccessory(isEnabled: !user.state.compare.isEmpty) {
            Button {
                router.sheet = .compare
            } label: {
                Label("\(user.state.compare.count) in compare · Compare", systemImage: "square.split.2x1")
            }
            .accessibilityHint("Opens the side-by-side comparison")
        }
        .sheet(item: $router.sheet) { sheet in
            switch sheet {
            case .filters: FilterSheet(catalog: catalog)
            case .settings: SettingsScreen(catalog: catalog)
            case .compare: CompareScreen(catalog: catalog)
            }
        }
        .overlay(alignment: .bottom) { MessageBanner().padding(.bottom, 96) }
    }
}

/// Routes pushed onto any tab's stack.
struct RouteDestination: View {
    let route: Route
    let catalog: ResortCatalog

    var body: some View {
        switch route {
        case .resort(let id):
            if let resort = catalog.byID[id], let derived = catalog.derived(id) {
                DetailScreen(resort: resort, derived: derived, catalog: catalog)
            } else {
                ContentUnavailableView("Resort not found", systemImage: "questionmark.circle")
            }
        }
    }
}

/// Transient message with optional Undo (web toast parity).
struct MessageBanner: View {
    @Environment(UserModel.self) private var user

    var body: some View {
        if let message = user.message {
            HStack(spacing: Space.m) {
                Text(message.text).font(.subheadline).foregroundStyle(Palette.fg1)
                if message.undo != nil {
                    Button("Undo") { user.undo(message) }.fontWeight(.semibold)
                }
            }
            .padding(.horizontal, Space.l)
            .padding(.vertical, Space.m)
            .glassEffect(.regular, in: Capsule())
            .transition(.move(edge: .bottom).combined(with: .opacity))
            .task(id: message.id) {
                try? await Task.sleep(for: .seconds(5))  // guard:allow try? cancellation ends the wait
                if user.message?.id == message.id { user.message = nil }
            }
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isStaticText)
        }
    }
}
