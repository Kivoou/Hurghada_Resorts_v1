import Foundation

/// Accessibility identifiers shared by the app and its UI tests (guard rule B-07: no string literals elsewhere).
public enum AccessibilityID {
    public static let tabResorts = "tab.resorts"
    public static let tabMap = "tab.map"
    public static let tabSaved = "tab.saved"
    public static let tabInsights = "tab.insights"
    public static let tabSearch = "tab.search"
    public static let resortList = "resorts.list"
    public static let resortRowPrefix = "resorts.row."
    public static let sortMenu = "resorts.sort"
    public static let filterButton = "resorts.filters"
    public static let settingsButton = "resorts.settings"
    public static let emptyState = "resorts.empty"
    public static let detailRoot = "detail.root"
    public static let detailTabs = "detail.tabs"
    public static let detailSave = "detail.save"
    public static let detailCompare = "detail.compare"
    public static let settingsRoot = "settings.root"
    public static let settingsDataVersion = "settings.dataVersion"
    public static let settingsDiagnostics = "settings.diagnostics"
    public static let bootFailure = "boot.failure"

    /// Identifier of one resort row.
    public static func row(_ id: String) -> String { resortRowPrefix + id }
}
