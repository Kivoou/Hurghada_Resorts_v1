import SwiftUI

/// Device preferences (plan §5.3). Keys live here only (guard rule B-08: UserDefaults nowhere else).
@Observable
final class Preferences {
    enum Theme: String, CaseIterable, Identifiable {
        case dusk, sand, system
        var id: String { rawValue }
        var label: LocalizedStringKey {
            switch self {
            case .dusk: "Dusk"
            case .sand: "Sand"
            case .system: "System"
            }
        }
        var scheme: ColorScheme? {
            switch self {
            case .dusk: .dark
            case .sand: .light
            case .system: nil
            }
        }
    }

    enum Density: String, CaseIterable, Identifiable {
        case comfortable, compact
        var id: String { rawValue }
    }

    enum ColourMode: String, CaseIterable, Identifiable {
        case score, beach, price, data
        var id: String { rawValue }
    }

    @ObservationIgnored private let defaults = UserDefaults.standard
    @ObservationIgnored private var storedTheme: Theme
    @ObservationIgnored private var storedDensity: Density
    @ObservationIgnored private var storedColourMode: ColourMode
    @ObservationIgnored private var storedSatellite: Bool
    @ObservationIgnored private var storedHaptics: Bool
    @ObservationIgnored private var storedExpiryReminder: Bool

    /// Labs: Smart search with the on-device model (off by default).
    var smartSearch: Bool {
        get {
            access(keyPath: \.smartSearch)
            return defaults.bool(forKey: "smartSearch")
        }
        set {
            withMutation(keyPath: \.smartSearch) { defaults.set(newValue, forKey: "smartSearch") }
        }
    }

    /// Data version last indexed in Spotlight (not observed by views).
    var indexedDataVersion: String? {
        get { defaults.string(forKey: "indexedDataVersion") }
        set { defaults.set(newValue, forKey: "indexedDataVersion") }
    }

    var theme: Theme {
        get {
            access(keyPath: \.theme)
            return storedTheme
        }
        set {
            withMutation(keyPath: \.theme) { storedTheme = newValue }
            defaults.set(newValue.rawValue, forKey: "theme")
        }
    }

    var density: Density {
        get {
            access(keyPath: \.density)
            return storedDensity
        }
        set {
            withMutation(keyPath: \.density) { storedDensity = newValue }
            defaults.set(newValue.rawValue, forKey: "density")
        }
    }

    var colourMode: ColourMode {
        get {
            access(keyPath: \.colourMode)
            return storedColourMode
        }
        set {
            withMutation(keyPath: \.colourMode) { storedColourMode = newValue }
            defaults.set(newValue.rawValue, forKey: "colourMode")
        }
    }

    var satellite: Bool {
        get {
            access(keyPath: \.satellite)
            return storedSatellite
        }
        set {
            withMutation(keyPath: \.satellite) { storedSatellite = newValue }
            defaults.set(newValue, forKey: "satellite")
        }
    }

    var haptics: Bool {
        get {
            access(keyPath: \.haptics)
            return storedHaptics
        }
        set {
            withMutation(keyPath: \.haptics) { storedHaptics = newValue }
            defaults.set(newValue, forKey: "haptics")
        }
    }

    var expiryReminder: Bool {
        get {
            access(keyPath: \.expiryReminder)
            return storedExpiryReminder
        }
        set {
            withMutation(keyPath: \.expiryReminder) { storedExpiryReminder = newValue }
            defaults.set(newValue, forKey: "expiryReminder")
        }
    }

    init() {
        storedTheme = Theme(rawValue: defaults.string(forKey: "theme") ?? "") ?? .dusk
        storedDensity = Density(rawValue: defaults.string(forKey: "density") ?? "") ?? .comfortable
        storedColourMode = ColourMode(rawValue: defaults.string(forKey: "colourMode") ?? "") ?? .score
        storedSatellite = defaults.bool(forKey: "satellite")
        storedHaptics = defaults.object(forKey: "haptics") as? Bool ?? true
        storedExpiryReminder = defaults.bool(forKey: "expiryReminder")
    }
}
