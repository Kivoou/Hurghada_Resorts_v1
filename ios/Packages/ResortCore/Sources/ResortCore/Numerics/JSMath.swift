import Foundation

/// JavaScript number semantics the web engine relies on, reproduced exactly (parity, plan §6.4).
public enum JSMath {
    /// `Math.round`: nearest integer, ties toward +∞ (0.49999999999999994 → 0, −2.5 → −2).
    public static func round(_ value: Double) -> Double {
        let floor = value.rounded(.down)
        let result = value - floor >= 0.5 ? floor + 1 : floor
        return result == 0 ? 0 : result  // never −0
    }

    /// `Math.round(value * 10) / 10`.
    public static func round1(_ value: Double) -> Double { round(value * 10) / 10 }

    /// `String(number)` for the integers and one-decimal values the data uses.
    public static func string(_ value: Double) -> String {
        if value == value.rounded(), abs(value) < 1e15 { return String(Int(value)) }
        return String(value)
    }
}
