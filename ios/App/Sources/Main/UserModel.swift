import ResortCore
import SwiftUI

/// The owner's lists with persistence, rollback on a failed write and a short-lived undo (plan S-07).
@Observable
final class UserModel {
    private(set) var state = UserState()
    var message: Message?
    private(set) var readOnly = false
    @ObservationIgnored var catalog: ResortCatalog?
    @ObservationIgnored private var store: UserStateStore?

    /// A transient banner with an optional undo.
    struct Message: Identifiable, Equatable {
        let id = UUID()
        let text: String
        let undo: UserState?
    }

    func load(knownIDs: Set<String>, testing: Bool) async {
        let base =
            testing
            ? FileManager.default.temporaryDirectory.appendingPathComponent("uitest-\(UUID().uuidString)")
            : URL.applicationSupportDirectory
        let store = UserStateStore(fileURL: base.appendingPathComponent("UserState.json"))
        self.store = store
        let (loaded, outcome) = await store.load()
        var pruned = loaded
        pruned.prune(knownIDs: knownIDs)
        state = pruned
        switch outcome {
        case .reset, .restoredFromBackup:
            message = Message(text: String(localized: "Saved lists were unreadable and have been reset"), undo: nil)
        case .readOnlyNewerSchema:
            readOnly = true
            message = Message(text: String(localized: "Saved lists come from a newer version and are read-only"), undo: nil)
        case .fresh, .loaded:
            break
        }
    }

    /// Applies a change, persists it, offers undo; a failed write rolls back (web parity).
    func update(undoText: String? = nil, _ change: (inout UserState) -> Void) {
        let previous = state
        change(&state)
        if let undoText { message = Message(text: undoText, undo: previous) }
        let snapshot = state
        Task { await persist(snapshot, previous: previous) }
    }

    private func persist(_ snapshot: UserState, previous: UserState) async {
        guard let store else { return }
        do {
            try await store.save(snapshot, savedAt: Date.now.formatted(.iso8601))
            if let catalog { WidgetSync.write(snapshot, catalog: catalog) }
        } catch {
            if state == snapshot { state = previous }
            message = Message(text: String(localized: "Couldn't save on this device. Storage is full."), undo: nil)
            Diagnostics.shared.log.error("save failed: \(String(describing: error), privacy: .public)")
        }
    }

    func undo(_ message: Message) {
        guard let previous = message.undo else { return }
        self.message = nil
        update { $0 = previous }
    }

    // MARK: - Convenience

    func isSaved(_ id: String) -> Bool { state.shortlist.contains(id) }
    func isComparing(_ id: String) -> Bool { state.compare.contains(id) }

    func toggleSaved(_ id: String, name: String) {
        let removing = isSaved(id)
        update(undoText: removing ? String(localized: "Removed \(name) from shortlist") : nil) { $0.toggleShortlist(id) }
    }

    /// Returns false when compare is full (the caller shows the web's message).
    @discardableResult
    func toggleCompare(_ id: String) -> Bool {
        var probe = state
        guard probe.toggleCompare(id) != .full else {
            message = Message(text: String(localized: "Compare holds 3 resorts. Remove one first."), undo: nil)
            return false
        }
        update { _ = $0.toggleCompare(id) }
        return true
    }

    func recordVisit(_ id: String) { update { $0.recordVisit(id) } }
}
