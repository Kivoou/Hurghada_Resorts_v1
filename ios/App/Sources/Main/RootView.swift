import ResortCore
import ResortDesign
import SwiftUI

/// Boot states → the tab interface (plan S-01).
struct RootView: View {
    @Environment(AppModel.self) private var model
    @Environment(Preferences.self) private var preferences

    var body: some View {
        Group {
            switch model.phase {
            case .loading:
                ProgressView().controlSize(.large).frame(maxWidth: .infinity, maxHeight: .infinity)
            case .failed(let message):
                ContentUnavailableView {
                    Label("Resort data couldn't be loaded", systemImage: "exclamationmark.triangle")
                } description: {
                    Text(verbatim: message)
                } actions: {
                    Button("Try again") { Task { await model.boot() } }
                }
                .accessibilityIdentifier(AccessibilityID.bootFailure)
            case .ready(let catalog):
                MainTabView(catalog: catalog)
            }
        }
        .background(Palette.bg0)
        .tint(Palette.accent)
        .preferredColorScheme(preferences.theme.scheme)
    }
}
