import Foundation
import ResortCore
import WidgetKit

/// Writes the Shortlist widget snapshot into the App Group and reloads timelines (plan §5.6).
enum WidgetSync {
    static func write(_ state: UserState, catalog: ResortCatalog) {
        guard let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Signature.appGroupID) else {
            Diagnostics.shared.log.notice("App Group \(Signature.appGroupID, privacy: .public) unavailable; widget shows a placeholder")
            return
        }
        let items = state.shortlist.prefix(8).compactMap { id in
            catalog.byID[id].map { WidgetSnapshot.Item(id: $0.id, name: $0.name, zone: $0.zone.rawValue, score: $0.compositeScore) }
        }
        let snapshot = WidgetSnapshot(dataVersion: catalog.bundle.dataVersion, shortlist: Array(items))
        do {
            let data = try JSONEncoder().encode(snapshot)
            try data.write(to: container.appendingPathComponent(WidgetSnapshot.fileName), options: .atomic)
            WidgetCenter.shared.reloadAllTimelines()
        } catch {
            Diagnostics.shared.log.error("widget snapshot failed: \(String(describing: error), privacy: .public)")
        }
    }
}
