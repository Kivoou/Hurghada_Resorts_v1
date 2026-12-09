import ResortCore
import ResortDesign
import SwiftUI
import UniformTypeIdentifiers

/// Shortlist, compare set, recently viewed, saved searches, notes and Backup & Restore (plan S-07).
struct SavedTab: View {
    let catalog: ResortCatalog
    @Environment(UserModel.self) private var user
    @Environment(BrowseModel.self) private var browse
    @Environment(Router.self) private var router
    @State private var importing = false
    @State private var importError: String?

    var body: some View {
        @Bindable var router = router
        NavigationStack(path: $router.savedPath) {
            List {
                Section("Shortlist") {
                    if user.state.shortlist.isEmpty {
                        Text("Swipe right on a resort to save it.").foregroundStyle(Palette.fg3)
                    }
                    ForEach(user.state.shortlist, id: \.self) { id in row(id) }
                        .onMove { from, to in user.update { $0.shortlist.move(fromOffsets: from, toOffset: to) } }
                        .onDelete { offsets in
                            let names = offsets.compactMap { catalog.byID[user.state.shortlist[$0]]?.name }.joined(separator: ", ")
                            user.update(undoText: String(localized: "Removed \(names) from shortlist")) { $0.shortlist.remove(atOffsets: offsets) }
                        }
                }
                if !user.state.compare.isEmpty {
                    Section("Compare (\(user.state.compare.count) of \(UserState.maxCompare))") {
                        ForEach(user.state.compare, id: \.self) { id in row(id) }
                        Button("Open compare") { router.sheet = .compare }
                    }
                }
                if !user.state.savedSearches.isEmpty {
                    Section("Saved searches") {
                        ForEach(user.state.savedSearches) { search in
                            Button {
                                var state = ViewState()
                                state.query = search.query
                                state.filters = search.filters
                                state.sort = search.sort
                                browse.apply(state)
                                router.tab = .resorts
                            } label: {
                                Label(search.name, systemImage: "magnifyingglass")
                            }
                        }
                        .onDelete { offsets in user.update { $0.savedSearches.remove(atOffsets: offsets) } }
                    }
                }
                Section {
                    Button("Save current search") { saveCurrentSearch() }
                        .disabled(browse.query.isEmpty && browse.filters.isEmpty)
                }
                if !user.state.recents.isEmpty {
                    Section("Recently viewed") { ForEach(user.state.recents, id: \.self) { id in row(id) } }
                }
                Section("Backup") {
                    if let data = try? Backup.export(user.state, savedAt: Date.now.formatted(.iso8601)) {  // guard:allow try? encode cannot fail for this type
                        ShareLink(item: BackupFile(data: data), preview: SharePreview("HRG Resorts backup")) {
                            Label("Export backup", systemImage: "square.and.arrow.up")
                        }
                    }
                    Button {
                        importing = true
                    } label: {
                        Label("Restore from backup", systemImage: "square.and.arrow.down")
                    }
                }
            }
            .navigationTitle("Saved")
            .toolbar { EditButton() }
            .navigationDestination(for: Route.self) { RouteDestination(route: $0, catalog: catalog) }
            .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in restore(result) }
            .alert("Backup not restored", isPresented: Binding(get: { importError != nil }, set: { if !$0 { importError = nil } })) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(importError ?? "")
            }
        }
    }

    @ViewBuilder private func row(_ id: String) -> some View {
        if let resort = catalog.byID[id] {
            Button {
                router.open(id)
            } label: {
                HStack(spacing: Space.m) {
                    ScoreBadge(score: resort.compositeScore, band: catalog.rules.band(for: resort.compositeScore))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(resort.name).foregroundStyle(Palette.fg1)
                        Text(resort.zone.rawValue).font(.caption).foregroundStyle(Palette.fg2)
                        if let note = user.state.notes[id] {
                            Label(note, systemImage: "note.text").font(.caption).foregroundStyle(Palette.fg3).lineLimit(1)
                        }
                    }
                }
            }
            .buttonStyle(.plain)
        }
    }

    private func saveCurrentSearch() {
        let name = browse.query.isEmpty ? String(localized: "Search \(user.state.savedSearches.count + 1)") : browse.query
        let search = UserState.SavedSearch(id: UUID(), name: name, query: browse.query, filters: browse.filters, sort: browse.sort)
        user.update { $0.savedSearches.append(search) }
    }

    private func restore(_ result: Result<URL, any Error>) {
        guard case .success(let url) = result else { return }
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        guard let data = FileManager.default.contents(atPath: url.path) else {
            importError = String(localized: "The file could not be read.")
            return
        }
        do {
            let state = try Backup.import(data, knownIDs: Set(catalog.byID.keys))
            user.update { $0 = state }
        } catch {
            importError = String(localized: "This is not a valid HRG Resorts backup.")
        }
    }
}

/// The exported backup as a shareable JSON file.
nonisolated struct BackupFile: Transferable {
    let data: Data

    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .json) { $0.data }
            .suggestedFileName("HRG-Resorts-backup.json")
    }
}
