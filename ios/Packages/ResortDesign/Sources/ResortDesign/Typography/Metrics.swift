import SwiftUI

/// Spacing (4-pt grid) and corner radii (plan §4.5).
public enum Space {
    public static let xxs: CGFloat = 2
    public static let xs: CGFloat = 4
    public static let s: CGFloat = 8
    public static let m: CGFloat = 12
    public static let l: CGFloat = 16
    public static let xl: CGFloat = 20
    public static let xxl: CGFloat = 24
    public static let xxxl: CGFloat = 32
}

/// Corner radii.
public enum Radius {
    public static let badge: CGFloat = 6
    public static let card: CGFloat = 16
    public static let chart: CGFloat = 20
}

/// The type ramp: Dynamic Type text styles only (guard rule B-06 bans fixed sizes elsewhere).
public extension Font {
    /// Big rounded score numeral.
    static let scoreLarge = Font.system(.largeTitle, design: .rounded).weight(.bold).monospacedDigit()
    /// Medium rounded numeral.
    static let scoreMedium = Font.system(.title2, design: .rounded).weight(.bold).monospacedDigit()
    /// Small rounded numeral.
    static let scoreSmall = Font.system(.headline, design: .rounded).weight(.semibold).monospacedDigit()
    /// Uppercase micro label ("SCORE").
    static let microLabel = Font.caption2.weight(.semibold)
}

public extension View {
    /// Uppercase tracked label style.
    func microLabelStyle() -> some View {
        font(.microLabel).textCase(.uppercase).tracking(0.8)
    }
}
