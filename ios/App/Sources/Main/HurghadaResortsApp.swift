import ResortCore
import SwiftUI

@main
struct HurghadaResortsApp: App {
    @State private var model = AppModel()
    @Environment(\.scenePhase) private var scenePhase

    init() {
        TipSetup.configure()
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(model)
                .environment(model.browse)
                .environment(model.user)
                .environment(model.router)
                .environment(model.preferences)
                .task { await model.boot() }
                .onOpenURL { url in model.handle(url) }
        }
        .onChange(of: scenePhase) { _, phase in model.scenePhaseChanged(phase) }
    }
}
