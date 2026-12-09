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

    private let defaults = UserDefaults.standard

    var theme: Theme { didSet { defaults.set(theme.rawValue, forKey: "theme") } }
    var density: Density { didSet { defaults.set(density.rawValue, forKey: "density") } }
    var colourMode: ColourMode { didSet { defaults.set(colourMode.rawValue, forKey: "colourMode") } }
    var satellite: Bool { didSet { defaults.set(satellite, forKey: "satellite") } }
    var haptics: Bool { didSet { defaults.set(haptics, forKey: "haptics") } }
    var expiryReminder: Bool { didSet { defaults.set(expiryReminder, forKey: "expiryReminder") } }

    init() {
        theme = Theme(rawValue: defaults.string(forKey: "theme") ?? "") ?? .dusk
        density = Density(rawValue: defaults.string(forKey: "density") ?? "") ?? .comfortable
        colourMode = ColourMode(rawValue: defaults.string(forKey: "colourMode") ?? "") ?? .score
        satellite = defaults.bool(forKey: "satellite")
        haptics = defaults.object(forKey: "haptics") as? Bool ?? true
        expiryReminder = defaults.bool(forKey: "expiryReminder")
    }
}
