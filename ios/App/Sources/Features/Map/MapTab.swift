import MapKit
import ResortCore
import ResortDesign
import SwiftUI

/// Full-bleed map sharing the browse state: colour modes, clusters, satellite reef view, selection card (plan S-06).
struct MapTab: View {
    let catalog: ResortCatalog
    @Environment(BrowseModel.self) private var browse
    @Environment(UserModel.self) private var user
    @Environment(Router.self) private var router
    @Environment(Preferences.self) private var preferences
    @State private var position: MapCameraPosition = .automatic
    @State private var span = 1.2
    @State private var selection: String?
    @State private var selectTrigger = 0

    var body: some View {
        @Bindable var router = router
        let results = browse.results(catalog, shortlist: user.state.shortlist).results
        let points = results.map { GeoPoint(id: $0.id, lat: $0.resort.geo.lat, lng: $0.resort.geo.lng) }
        let clusters = Clusterer.cluster(points, cellDegrees: Clusterer.cellSize(forLatitudeSpan: span))
        NavigationStack(path: $router.mapPath) {
            Map(position: $position, selection: $selection) {
                ForEach(clusters) { cluster in
                    if cluster.members.count == 1, let resort = catalog.byID[cluster.id] {
                        Annotation(resort.name, coordinate: CLLocationCoordinate2D(latitude: resort.geo.lat, longitude: resort.geo.lng)) {
                            MapPin(
                                resort: resort, mode: preferences.colourMode, rules: catalog.rules, filled: catalog.derived(resort.id)?.completeness.filled,
                                selected: selection == resort.id)
                        }
                        .tag(resort.id)
                        .annotationTitles(span < 0.15 ? .visible : .hidden)
                    } else {
                        Annotation("\(cluster.members.count) resorts", coordinate: CLLocationCoordinate2D(latitude: cluster.lat, longitude: cluster.lng)) {
                            Text("\(cluster.members.count)")
                                .font(.caption.weight(.bold))
                                .foregroundStyle(Palette.fillInk)
                                .frame(minWidth: 32, minHeight: 32)
                                .background(Palette.accent, in: Circle())
                                .onTapGesture { zoom(to: cluster.members) }
                        }
                        .annotationTitles(.hidden)
                    }
                }
                if browse.sort == .airport || !browse.filters.airport.isEmpty {
                    let airport = CLLocationCoordinate2D(latitude: catalog.rules.airport.lat, longitude: catalog.rules.airport.lng)
                    ForEach([20.0, 40.0, 80.0], id: \.self) { km in
                        MapCircle(center: airport, radius: km * 1000)
                            .foregroundStyle(.clear)
                            .stroke(Palette.accent.opacity(0.6), style: StrokeStyle(lineWidth: 1.5, dash: [6, 4]))
                    }
                    Marker(catalog.rules.airport.name, systemImage: "airplane", coordinate: airport)
                }
            }
            .mapStyle(preferences.satellite ? .hybrid(elevation: .realistic) : .standard(elevation: .realistic, pointsOfInterest: .excludingAll))
            .mapControls {
                MapUserLocationButton()
                MapCompass()
                MapScaleView()
            }
            .onMapCameraChange(frequency: .onEnd) { context in span = context.region.span.latitudeDelta }
            .onChange(of: selection) { _, _ in selectTrigger += 1 }
            .sensoryFeedback(.impact(weight: .light), trigger: selectTrigger) { _, _ in preferences.haptics }
            .safeAreaInset(edge: .bottom) {
                if let id = selection, let resort = catalog.byID[id] {
                    Button {
                        router.open(id)
                    } label: {
                        ResortRow(resort: resort, derived: catalog.derived(id), rules: catalog.rules, compact: true)
                    }
                    .buttonStyle(.plain)
                    .padding(.horizontal, Space.l)
                    .padding(.bottom, Space.s)
                    .accessibilityHint("Opens the resort")
                }
            }
            .overlay(alignment: .topTrailing) { controls }
            .navigationTitle("Map")
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: Route.self) { RouteDestination(route: $0, catalog: catalog) }
            .onAppear(perform: focusIfRequested)
            .onChange(of: router.mapFocus) { _, _ in focusIfRequested() }
        }
    }

    private var controls: some View {
        @Bindable var preferences = preferences
        return GlassEffectContainer(spacing: Space.s) {
            VStack(spacing: Space.s) {
                Menu {
                    Picker("Colour by", selection: $preferences.colourMode) {
                        Text("Score").tag(Preferences.ColourMode.score)
                        Text("Beach").tag(Preferences.ColourMode.beach)
                        Text("Price").tag(Preferences.ColourMode.price)
                        Text("Data").tag(Preferences.ColourMode.data)
                    }
                } label: {
                    Label("Colour by", systemImage: "paintpalette").labelStyle(.iconOnly).frame(width: 44, height: 44)
                }
                .glassEffect(.regular, in: Circle())
                Button {
                    preferences.satellite.toggle()
                } label: {
                    Label(
                        preferences.satellite ? "Standard map" : "Satellite reef view",
                        systemImage: preferences.satellite ? "map" : "globe.europe.africa"
                    )
                    .labelStyle(.iconOnly).frame(width: 44, height: 44)
                }
                .glassEffect(.regular, in: Circle())
                .reefViewTip()
                Button {
                    withAnimation { position = .automatic }
                } label: {
                    Label("Show all", systemImage: "arrow.up.left.and.arrow.down.right").labelStyle(.iconOnly).frame(width: 44, height: 44)
                }
                .glassEffect(.regular, in: Circle())
            }
        }
        .padding(.top, 60)
        .padding(.trailing, Space.l)
    }

    private func zoom(to ids: [String]) {
        let points = ids.compactMap { catalog.byID[$0] }.map { GeoPoint(id: $0.id, lat: $0.geo.lat, lng: $0.geo.lng) }
        guard let box = Clusterer.bounds(points) else { return }
        let center = CLLocationCoordinate2D(latitude: (box.minLat + box.maxLat) / 2, longitude: (box.minLng + box.maxLng) / 2)
        withAnimation {
            position = .region(
                MKCoordinateRegion(
                    center: center,
                    span: MKCoordinateSpan(
                        latitudeDelta: box.maxLat - box.minLat,
                        longitudeDelta: box.maxLng - box.minLng)))
        }
    }

    private func focusIfRequested() {
        guard let id = router.mapFocus, let resort = catalog.byID[id] else { return }
        router.mapFocus = nil
        selection = id
        span = 0.05
        position = .region(
            MKCoordinateRegion(
                center: CLLocationCoordinate2D(latitude: resort.geo.lat, longitude: resort.geo.lng),
                latitudinalMeters: 4000, longitudinalMeters: 4000))
    }
}

/// A resort pin coloured by the chosen mode; unknown values are neutral with a dashed outline (ADR-0008).
struct MapPin: View {
    let resort: Resort
    let mode: Preferences.ColourMode
    let rules: Rules
    let filled: Int?
    let selected: Bool

    var body: some View {
        let tone = self.tone
        Text(resort.compositeScore.map(DataFormat.wholeScore) ?? "–")
            .font(.caption2.weight(.bold))
            .foregroundStyle(Palette.fillInk)
            .padding(.horizontal, 6)
            .padding(.vertical, 3)
            .background(tone.map(Palette.fill) ?? Palette.bg3, in: Capsule())
            .overlay(
                Capsule().strokeBorder(
                    Palette.fg1.opacity(tone == nil ? 0.6 : 0.25),
                    style: StrokeStyle(lineWidth: 1, dash: tone == nil ? [3, 2] : []))
            )
            .scaleEffect(selected ? 1.3 : 1)
            .accessibilityLabel(
                "\(resort.name), \(resort.compositeScore.map { "score \(DataFormat.wholeScore($0)), \(rules.band(for: $0).label)" } ?? "not yet rated")")
    }

    /// Tone for the colour mode; nil = unknown (never coloured).
    private var tone: Tone? {
        switch mode {
        case .score:
            return resort.compositeScore.map { Tone.band(rules.band(for: $0).tone) }
        case .beach:
            switch resort.decisionTags.beachType {
            case "sandy": return .sand
            case "house_reef": return .coral
            case "lagoon": return .aqua
            case "pontoon": return .lavender
            case "mixed": return .peach
            default: return nil
            }
        case .price:
            switch resort.priceTier {
            case 1: return .mint
            case 2: return .aqua
            case 3: return .lavender
            case 4: return .peach
            default: return nil
            }
        case .data:
            switch filled {
            case 4: return .mint
            case 3: return .sky
            case 2: return .butter
            case 1: return .coral
            default: return nil
            }
        }
    }
}
