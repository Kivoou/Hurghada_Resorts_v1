import AppIntents

/// Makes the app model available to App Intents running in the app process (`@Dependency`).
enum IntentSetup {
    static func register(_ model: AppModel) {
        AppDependencyManager.shared.add(dependency: model)
    }
}
