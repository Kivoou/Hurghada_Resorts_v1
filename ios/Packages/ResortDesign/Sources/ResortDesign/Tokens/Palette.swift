import ResortCore
import SwiftUI
import UIKit

/// Semantic colours generated from the web tokens (Palette.generated.swift). Light = Sand, dark = Dusk,
/// each with an Increase-Contrast variant. The only place colours are created (guard rule B-06).
public enum Palette {
    public typealias RGB = (Double, Double, Double)

    /// A colour that follows appearance and Increase Contrast.
    static func dynamic(light: RGB, dark: RGB, lightContrast: RGB, darkContrast: RGB) -> Color {
        Color(
            uiColor: UIColor { traits in
                let high = traits.accessibilityContrast == .high
                let rgb = traits.userInterfaceStyle == .dark ? (high ? darkContrast : dark) : (high ? lightContrast : light)
                return UIColor(displayP3Red: rgb.0, green: rgb.1, blue: rgb.2, alpha: 1)
            })
    }

    /// Fill colour of a pastel tone name ("mint", "aqua", …).
    public static func fill(_ tone: Tone) -> Color {
        switch tone {
        case .mint: mint
        case .aqua: aqua
        case .sky: sky
        case .butter: butter
        case .coral: coral
        case .lavender: lavender
        case .sand: sand
        case .peach: peach
        case .neutral: bg3
        }
    }

    /// Text colour of a pastel tone on the canvas.
    public static func ink(_ tone: Tone) -> Color {
        switch tone {
        case .mint: mintInk
        case .aqua: aquaInk
        case .sky: skyInk
        case .butter: butterInk
        case .coral: coralInk
        case .lavender: lavenderInk
        case .sand: sandInk
        case .peach: peachInk
        case .neutral: fg2
        }
    }
}

/// The dashboard's pastel tones (ADR-0008) plus neutral for unknown values.
public enum Tone: String, CaseIterable, Sendable {
    case mint, aqua, sky, butter, coral, lavender, sand, peach, neutral

    /// Score band tone → pastel (web `src/ui/tone.js`: emerald→mint, teal→aqua, sky, amber→butter, rose→coral).
    public static func band(_ tone: String) -> Tone {
        switch tone {
        case "emerald": .mint
        case "teal": .aqua
        case "sky": .sky
        case "amber": .butter
        case "rose": .coral
        default: .neutral
        }
    }

    /// Evidence level tone: A mint · B sky · C neutral · E lavender · X butter.
    public static func evidence(_ level: Evidence?) -> Tone {
        switch level {
        case .a: .mint
        case .b: .sky
        case .e: .lavender
        case .x: .butter
        case .c, nil: .neutral
        }
    }

    /// Zone tone in north → south order (web: aqua, sky, lavender, peach, mint, butter, coral, sand).
    public static func zone(_ zone: Zone) -> Tone {
        let order: [Tone] = [.aqua, .sky, .lavender, .peach, .mint, .butter, .coral, .sand]
        let index = Zone.allCases.firstIndex(of: zone) ?? 0
        return order[index % order.count]
    }
}
