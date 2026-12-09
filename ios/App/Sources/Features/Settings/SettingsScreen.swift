import ResortCore
import ResortDesign
import SwiftUI

/// Appearance, data provenance, attribution, privacy, signature and diagnostics (plan S-10).
struct SettingsScreen: View {
    let catalog: ResortCatalog
    @Environment(Preferences.self) private var preferences
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        @Bindable var preferences = preferences
        NavigationStack {
            Form {
                Section("Appearance") {
                    Picker("Theme", selection: $preferences.theme) {
                        ForEach(Preferences.Theme.allCases) { Text($0.label).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    Picker("Rows", selection: $preferences.density) {
                        Text("Comfortable").tag(Preferences.Density.comfortable)
                        Text("Compact").tag(Preferences.Density.compact)
                    }
                    Toggle("Haptics", isOn: $preferences.haptics)
                }
                Section {
                    Toggle("Smart search (Apple Intelligence)", isOn: $preferences.smartSearch)
                } header: {
                    Text("Labs")
                } footer: {
                    Text(
                        "Turns free text into suggested filters on this iPhone. Suggestions are only applied when you tap them; nothing about a resort is ever generated."
                    )
                }
                Section("Data") {
                    LabeledContent("Data version", value: catalog.bundle.dataVersion)
                        .accessibilityIdentifier(AccessibilityID.settingsDataVersion)
                    LabeledContent(
                        "Resorts",
                        value: "\(catalog.bundle.counts.resorts) · \(catalog.bundle.counts.rated) rated · \(catalog.bundle.counts.researched) researched")
                    LabeledContent("Bundle", value: String(catalog.bundle.generatedFrom.master.prefix(12)))
                    DisclosureGroup("How resorts are chosen") {
                        Text(
                            "Beachfront resorts from OpenStreetMap (≤ 300 m from the coast), the largest per area, plus pinned additions. Ratings come from Tripadvisor, HolidayCheck and Google; the score blends verified platforms on one 0–100 scale and pulls thin samples towards the average. Nothing missing is guessed."
                        )
                        .font(.footnote)
                    }
                    DisclosureGroup("Evidence levels") {
                        ForEach(["A", "B", "C", "E", "X"], id: \.self) { key in
                            if let level = Evidence(rawValue: key), let label = catalog.rules.labels.evidence[key] {
                                HStack(alignment: .top) {
                                    EvidenceBadge(level: level)
                                    Text("\(label.label): \(label.hint)").font(.footnote)
                                }
                            }
                        }
                    }
                }
                Section("Signature") {
                    if let profile = Signature.profile, let expiration = profile.expiration {
                        LabeledContent("Expires", value: expiration.formatted(date: .abbreviated, time: .shortened))
                        Toggle("Remind me a day before", isOn: $preferences.expiryReminder)
                            .onChange(of: preferences.expiryReminder) { _, on in
                                Task {
                                    if on { _ = await ExpiryReminder.requestPermission() }
                                    ExpiryReminder.reschedule()
                                }
                            }
                    } else {
                        Text("Not signed with a personal profile (CI or simulator build).").font(.footnote).foregroundStyle(Palette.fg3)
                    }
                    LabeledContent("Version", value: Self.version)
                }
                Section("About") {
                    Text(
                        "Map data © OpenStreetMap contributors (ODbL). Maps by Apple. Ratings: Google, Tripadvisor, HolidayCheck — shown with attribution, not endorsed by them."
                    )
                    .font(.footnote)
                    Text("Privacy: nothing leaves this iPhone. No accounts, no tracking, no analytics.").font(.footnote)
                    NavigationLink("Diagnostics") { DiagnosticsScreen() }
                        .accessibilityIdentifier(AccessibilityID.settingsDiagnostics)
                }
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
            .accessibilityIdentifier(AccessibilityID.settingsRoot)
        }
    }

    static var version: String {
        let info = Bundle.main.infoDictionary
        let short = info?["CFBundleShortVersionString"] as? String ?? "?"
        let build = info?["CFBundleVersion"] as? String ?? "?"
        return "\(short) (\(build))"
    }
}

/// Logs, MetricKit payloads and the unclean-exit marker; shareable as one text file (plan S-11).
struct DiagnosticsScreen: View {
    @State private var lines: [String] = []

    var body: some View {
        List {
            Section("Session") {
                LabeledContent("Previous session ended unexpectedly", value: Diagnostics.shared.previousSessionEndedUnexpectedly ? "Yes" : "No")
                LabeledContent("Crash / hang reports", value: String(Diagnostics.shared.payloadFiles().count))
                LabeledContent("App Group", value: Signature.appGroupID).font(.caption)
                ShareLink(item: report) { Label("Share report", systemImage: "square.and.arrow.up") }
            }
            Section("Recent log") {
                ForEach(Array(lines.suffix(200).enumerated()), id: \.offset) { _, line in
                    Text(verbatim: line).font(.caption2.monospaced())
                }
            }
        }
        .navigationTitle("Diagnostics")
        .task { lines = Diagnostics.shared.recentLog() }
    }

    private var report: String {
        var text = "HRG Resorts \(SettingsScreen.version)\n"
        text += "Unclean previous exit: \(Diagnostics.shared.previousSessionEndedUnexpectedly)\n"
        text += "App Group: \(Signature.appGroupID)\n"
        text += "Expires: \(Signature.profile?.expiration.map { $0.formatted(.iso8601) } ?? "n/a")\n\n"
        for file in Diagnostics.shared.payloadFiles().prefix(3) {
            text += "== \(file.lastPathComponent)\n"
            text += (FileManager.default.contents(atPath: file.path).flatMap { String(data: $0, encoding: .utf8) } ?? "") + "\n"
        }
        text += "\n== log\n" + lines.joined(separator: "\n")
        return text
    }
}
