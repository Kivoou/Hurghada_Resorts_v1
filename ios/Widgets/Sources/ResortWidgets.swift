import ResortCore
import ResortDesign
import SwiftUI
import WidgetKit

/// Widget bundle: Top resorts (build-time data, never stale) and Shortlist (App Group snapshot).
@main
struct ResortWidgets: WidgetBundle {
    var body: some Widget {
        TopResortsWidget()
        ShortlistWidget()
    }
}

/// Reads the top lists generated into this extension's bundle.
enum WidgetStore {
    static let data: WidgetData? = {
        guard let url = Bundle.main.url(forResource: "WidgetData", withExtension: "json"),
            let bytes = FileManager.default.contents(atPath: url.path)
        else { return nil }
        return try? JSONDecoder().decode(WidgetData.self, from: bytes)  // guard:allow try? placeholder on failure
    }()

    /// The Shortlist snapshot, only if written for the same data version as this build.
    static func snapshot() -> WidgetSnapshot? {
        let profile = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision")
            .flatMap { FileManager.default.contents(atPath: $0.path) }
            .flatMap(ProvisioningProfile.parse)
        let group = GroupContainer.resolve(
            profileGroups: profile?.appGroups ?? [],
            altAppGroups: Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String])
        guard let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group),
            let bytes = FileManager.default.contents(atPath: container.appendingPathComponent(WidgetSnapshot.fileName).path),
            let snapshot = try? JSONDecoder().decode(WidgetSnapshot.self, from: bytes),  // guard:allow try? placeholder on failure
            snapshot.isCurrent(for: data?.dataVersion ?? "")
        else { return nil }
        return snapshot
    }

    static func url(_ id: String) -> URL? { URL(string: "hurghadaresorts://open?id=\(FormEncoding.encode(id))") }
}

struct ResortEntry: TimelineEntry {
    let date: Date
    let title: String
    let items: [WidgetSnapshot.Item]
    let placeholder: String?
}

struct TopProvider: TimelineProvider {
    func placeholder(in context: Context) -> ResortEntry { ResortEntry(date: .now, title: "Top resorts", items: [], placeholder: nil) }

    func getSnapshot(in context: Context, completion: @escaping @Sendable (ResortEntry) -> Void) { completion(entry()) }

    func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<ResortEntry>) -> Void) {
        completion(Timeline(entries: [entry()], policy: .never))
    }

    private func entry() -> ResortEntry {
        guard let data = WidgetStore.data else {
            return ResortEntry(date: .now, title: "Top resorts", items: [], placeholder: "Open HRG Resorts once")
        }
        let items = data.overall.prefix(5).map { WidgetSnapshot.Item(id: $0.id, name: $0.name, zone: $0.zone, score: $0.score) }
        return ResortEntry(date: .now, title: "Top resorts", items: Array(items), placeholder: nil)
    }
}

struct ShortlistProvider: TimelineProvider {
    func placeholder(in context: Context) -> ResortEntry { ResortEntry(date: .now, title: "Shortlist", items: [], placeholder: nil) }

    func getSnapshot(in context: Context, completion: @escaping @Sendable (ResortEntry) -> Void) { completion(entry()) }

    func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<ResortEntry>) -> Void) {
        completion(Timeline(entries: [entry()], policy: .never))
    }

    private func entry() -> ResortEntry {
        guard let snapshot = WidgetStore.snapshot() else {
            return ResortEntry(date: .now, title: "Shortlist", items: [], placeholder: "Open HRG Resorts to sync your shortlist")
        }
        if snapshot.shortlist.isEmpty {
            return ResortEntry(date: .now, title: "Shortlist", items: [], placeholder: "Swipe right on a resort to save it")
        }
        return ResortEntry(date: .now, title: "Shortlist", items: Array(snapshot.shortlist.prefix(5)), placeholder: nil)
    }
}

struct ResortListWidgetView: View {
    let entry: ResortEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(entry.title).font(.caption.weight(.semibold)).foregroundStyle(Palette.accent)
            if let placeholder = entry.placeholder {
                Text(placeholder).font(.caption).foregroundStyle(Palette.fg2)
            }
            ForEach(entry.items.prefix(family == .systemSmall ? 3 : 5)) { item in
                Link(destination: WidgetStore.url(item.id) ?? URL(fileURLWithPath: "/")) {
                    HStack(spacing: 6) {
                        Text(item.score.map(DataFormat.wholeScore) ?? "–")
                            .font(.caption.weight(.bold)).monospacedDigit()
                            .frame(width: 26)
                            .foregroundStyle(Palette.fillInk)
                            .background(Palette.mint, in: Capsule())
                        Text(item.name).font(.caption).lineLimit(1).foregroundStyle(Palette.fg1)
                    }
                }
            }
            Spacer(minLength: 0)
        }
        .containerBackground(Palette.bg0, for: .widget)
    }
}

struct TopResortsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "TopResorts", provider: TopProvider()) { ResortListWidgetView(entry: $0) }
            .configurationDisplayName("Top resorts")
            .description("The highest-scored resorts on the coast.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct ShortlistWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Shortlist", provider: ShortlistProvider()) { ResortListWidgetView(entry: $0) }
            .configurationDisplayName("Shortlist")
            .description("Your saved resorts.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}
