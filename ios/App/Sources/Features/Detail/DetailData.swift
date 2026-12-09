import MapKit
import ResortCore
import ResortDesign
import SwiftUI

/// Non-interactive map with "Open in Maps" (directions are Apple Maps' job; no routing entitlement needed).
struct MapSnippet: View {
    let resort: Resort

    var body: some View {
        let coordinate = CLLocationCoordinate2D(latitude: resort.geo.lat, longitude: resort.geo.lng)
        VStack(alignment: .leading, spacing: Space.s) {
            Map(
                initialPosition: .region(MKCoordinateRegion(center: coordinate, latitudinalMeters: 2500, longitudinalMeters: 2500)),
                interactionModes: []
            ) {
                Marker(resort.name, coordinate: coordinate)
            }
            .mapStyle(.hybrid(elevation: .realistic))
            .frame(height: 180)
            .clipShape(RoundedRectangle(cornerRadius: Radius.card))
            .accessibilityLabel("Satellite map of \(resort.name)")
            Button {
                let item = MKMapItem(location: CLLocation(latitude: coordinate.latitude, longitude: coordinate.longitude), address: nil)
                item.name = resort.name
                _ = item.openInMaps()
            } label: {
                Label("Open in Maps", systemImage: "map")
            }
            .buttonStyle(.glass)
        }
    }
}

/// Data: rating sources with dates, fact sources by host, website, method.
struct DataTab: View {
    let resort: Resort
    let derived: ResortDerived
    let open: (URL) -> Void

    var body: some View {
        let factSources = Hosts.grouped(resort.research?.facts ?? [:])
        VStack(alignment: .leading, spacing: Space.l) {
            let ratingCount = [resort.googleURL, resort.hcDetail?.url, resort.taURL].compactMap { $0 }.count
            Text("^[\(ratingCount) rating source](inflect: true) · ^[\(factSources.count) fact source](inflect: true)").font(.subheadline.weight(.semibold))
            SectionCard("Ratings from") {
                link("Google Maps", resort.googleURL, date: resort.googleFetchedAt)
                link("HolidayCheck", resort.hcDetail?.url, date: resort.hcDetail?.scrapedAt)
                link("Tripadvisor", resort.taURL, date: resort.ratingsUpdated)
                if !resort.matchUnverified.isEmpty {
                    Text("Unverified match: \(resort.matchUnverified.map(\.label).joined(separator: ", ")) — shown, but not in the score.")
                        .font(.caption).foregroundStyle(Palette.coralInk)
                }
            }
            if !factSources.isEmpty {
                SectionCard("Facts from") {
                    ForEach(factSources, id: \.host) { source in
                        Button {
                            if let url = URL(string: source.url) { open(url) }
                        } label: {
                            VStack(alignment: .leading, spacing: 0) {
                                Text(source.host).font(.subheadline.weight(.semibold))
                                Text(source.fields.prefix(3).joined(separator: ", ") + (source.fields.count > 3 ? " +\(source.fields.count - 3)" : ""))
                                    .font(.caption).foregroundStyle(Palette.fg3)
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            if let website = resort.website, let url = URL(string: website) {
                Button {
                    open(url)
                } label: {
                    Label("Official website", systemImage: "safari")
                }.buttonStyle(.glass)
            }
            Text(
                "Score: verified platforms on one 0–100 scale, weighted by review volume; thin samples are pulled towards the average. Research checked \(resort.research?.checkedAt ?? "—")."
            )
            .font(.caption).foregroundStyle(Palette.fg3)
        }
    }

    @ViewBuilder private func link(_ name: String, _ urlString: String?, date: String?) -> some View {
        if let urlString, let url = URL(string: urlString) {
            Button {
                open(url)
            } label: {
                HStack {
                    Text(name).font(.subheadline.weight(.semibold))
                    Spacer()
                    if let date { Text("read \(String(date.prefix(10)))").font(.caption).foregroundStyle(Palette.fg3) }
                    Image(systemName: "arrow.up.right.square").foregroundStyle(Palette.fg3)
                }
            }
            .buttonStyle(.plain)
        } else {
            HStack {
                Text(name).font(.subheadline)
                Spacer()
                Text("—").foregroundStyle(Palette.fg3)
            }
        }
    }
}

extension Platform {
    var label: String {
        switch self {
        case .google: "Google"
        case .hc: "HolidayCheck"
        case .ta: "Tripadvisor"
        }
    }
}

/// Source hosts for display ("tripadvisor.com, wanderlog.com").
enum Hosts {
    static func host(_ url: String) -> String {
        URL(string: url)?.host.map { $0.hasPrefix("www.") ? String($0.dropFirst(4)) : $0 } ?? url
    }

    static func list(_ urls: [String]) -> String {
        var seen: [String] = []
        for host in urls.map(host) where !seen.contains(host) { seen.append(host) }
        return seen.joined(separator: ", ")
    }

    /// A source host with the fact keys it supports.
    struct Source: Hashable {
        let host: String
        let url: String
        var fields: [String]
    }

    /// One entry per host with the fact keys it supports.
    static func grouped(_ facts: [String: Fact]) -> [Source] {
        var sources: [Source] = []
        for key in facts.keys.sorted() {
            for url in facts[key]?.sources ?? [] {
                let h = host(url)
                if let index = sources.firstIndex(where: { $0.host == h }) {
                    if !sources[index].fields.contains(key) { sources[index].fields.append(key) }
                } else {
                    sources.append(Source(host: h, url: url, fields: [key]))
                }
            }
        }
        return sources
    }
}

/// English ordinals ("1st", "2nd", "3rd", "11th").
enum Ordinal {
    static func text(_ n: Int) -> String {
        let suffix: String
        switch (n % 10, n % 100) {
        case (1, let t) where t != 11: suffix = "st"
        case (2, let t) where t != 12: suffix = "nd"
        case (3, let t) where t != 13: suffix = "rd"
        default: suffix = "th"
        }
        return "\(n)\(suffix)"
    }
}
