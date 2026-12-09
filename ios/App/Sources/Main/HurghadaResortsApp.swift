import ResortCore
import SwiftUI

@main
struct HurghadaResortsApp: App {
    @State private var model: AppModel
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var scenePhase

    init() {
        let model = AppModel()
        _model = State(initialValue: model)
        IntentSetup.register(model)
        AppDelegate.model = model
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
        .backgroundTask(.appRefresh(BackgroundRefresh.identifier)) { await BackgroundRefresh.run() }
    }
}
