import ResortCore
import ResortDesign
import SwiftUI

/// The five question-led tabs (web E2+).
enum DetailTab: String, CaseIterable, Identifiable {
    case ratings, guests, fit, stay, data
    var id: String { rawValue }
    var title: LocalizedStringKey {
        switch self {
        case .ratings: "Ratings"
        case .guests: "Guests"
        case .fit: "Fit"
        case .stay: "Stay"
        case .data: "Data"
        }
    }
}

/// Resort detail (plan S-04): header, wide score stub, key grid, verdict, pinned tab picker, tab content.
struct DetailScreen: View {
    let resort: Resort
    let derived: ResortDerived
    let catalog: ResortCatalog
    @SceneStorage("detail.tab") private var tab: DetailTab = .ratings
    @Environment(UserModel.self) private var user
    @Environment(Preferences.self) private var preferences
    @State private var link: IdentifiedURL?
    @State private var savedTrigger = 0

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: Space.l, pinnedViews: [.sectionHeaders]) {
                header
                Section {
                    content.padding(.horizontal, Space.l)
                    SourcesLine(resort: resort, derived: derived) { tab = .data }.padding(.horizontal, Space.l)
                } header: {
                    Picker("Section", selection: $tab) {
                        ForEach(DetailTab.allCases) { Text($0.title).tag($0) }
                    }
                    .pickerStyle(.tabs)
                    .padding(.horizontal, Space.l)
                    .padding(.vertical, Space.s)
                    .background(Palette.bg0)
                    .accessibilityIdentifier(AccessibilityID.detailTabs)
                }
            }
            .padding(.bottom, Space.xxxl)
        }
        .background(Palette.bg0)
        .navigationTitle(resort.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { toolbar }
        .sheet(item: $link) { SafariView(url: $0.url).ignoresSafeArea() }
        .sensoryFeedback(.success, trigger: savedTrigger) { _, _ in preferences.haptics }
        .accessibilityIdentifier(AccessibilityID.detailRoot)
        .task { user.recordVisit(resort.id) }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            VStack(alignment: .leading, spacing: Space.s) {
                Text(resort.name).font(.title2.weight(.bold)).foregroundStyle(Palette.fg1)
                HStack(spacing: Space.s) {
                    StarChip(stars: resort.stars)
                    Text(resort.zone.rawValue).font(.subheadline).foregroundStyle(Palette.fg2)
                    Label(DataFormat.km(resort.distances.airportKm), systemImage: "airplane").font(.subheadline).foregroundStyle(Palette.fg2)
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityAddTraits(.isHeader)
            .accessibilityLabel(
                "\(resort.name), \(resort.stars.map { "\($0) of 5 stars" } ?? "Stars unknown"), \(resort.zone.rawValue), \(DataFormat.km(resort.distances.airportKm)) to the airport"
            )
            ScoreStubView(
                score: resort.compositeScore, band: catalog.rules.band(for: resort.compositeScore),
                position: derived.position("score"), platforms: derived.platformRows, wide: true)
            KeyGridView(facts: KeyFacts.cells(resort, derived, labels: catalog.rules.labels))
            TopFlopView(prosCons: derived.prosCons)
        }
        .padding(.horizontal, Space.l)
        .padding(.top, Space.s)
    }

    @ViewBuilder private var content: some View {
        switch tab {
        case .ratings: RatingsTab(resort: resort, derived: derived)
        case .guests: GuestsTab(derived: derived)
        case .fit: FitTab(resort: resort, derived: derived, labels: catalog.rules.labels)
        case .stay: StayTab(resort: resort, derived: derived, labels: catalog.rules.labels)
        case .data: DataTab(resort: resort, derived: derived, open: { link = IdentifiedURL(url: $0) })
        }
    }

    @ToolbarContentBuilder private var toolbar: some ToolbarContent {
        ToolbarItemGroup(placement: .topBarTrailing) {
            let saved = user.isSaved(resort.id)
            Button {
                user.toggleSaved(resort.id, name: resort.name)
                savedTrigger += 1
            } label: {
                Label(saved ? "Remove from shortlist" : "Add to shortlist", systemImage: saved ? "heart.fill" : "heart")
            }
            .symbolEffect(.bounce, value: savedTrigger)
            .accessibilityIdentifier(AccessibilityID.detailSave)
            Button {
                user.toggleCompare(resort.id)
            } label: {
                Label(
                    user.isComparing(resort.id) ? "Remove from compare" : "Add to compare",
                    systemImage: user.isComparing(resort.id) ? "square.split.2x1.fill" : "square.split.2x1")
            }
            .accessibilityIdentifier(AccessibilityID.detailCompare)
            if let url = DeepLinkRouter.webURL(resort: resort.id) {
                ShareLink(item: url, subject: Text(resort.name)) { Label("Share", systemImage: "square.and.arrow.up") }
            }
        }
    }
}

/// "Sources: Google · HolidayCheck · Tripadvisor · N fact sources · OpenStreetMap" → Data tab.
struct SourcesLine: View {
    let resort: Resort
    let derived: ResortDerived
    let openData: () -> Void

    var body: some View {
        let facts = Set((resort.research?.facts.values.flatMap(\.sources) ?? [])).count
        Button(action: openData) {
            Text("Sources: Google · HolidayCheck · Tripadvisor · ^[\(facts) fact source](inflect: true) · OpenStreetMap")
                .font(.caption)
                .foregroundStyle(Palette.fg3)
                .multilineTextAlignment(.leading)
        }
        .buttonStyle(.plain)
        .accessibilityHint("Opens the Data section")
    }
}
