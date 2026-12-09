import BackgroundTasks
import WidgetKit

/// Background refresh (plan WP-9.4, IOS-007): stores re-sign the app without launching it, so the expiry reminder
/// and widgets are re-armed by a periodic `BGAppRefreshTask` (Background Modes is available to free teams).
enum BackgroundRefresh {
    static let identifier = "io.github.kivoou.hurghadaresorts.refresh"

    static func schedule() {
        let request = BGAppRefreshTaskRequest(identifier: identifier)
        request.earliestBeginDate = Date.now.addingTimeInterval(12 * 3600)
        Task {
            do {
                try await BGTaskScheduler.shared.submitTaskRequest(request)
            } catch {
                Diagnostics.shared.log.notice("background refresh not scheduled: \(String(describing: error), privacy: .public)")
            }
        }
    }

    static func run() async {
        ExpiryReminder.reschedule()
        WidgetCenter.shared.reloadAllTimelines()
        schedule()
    }
}
