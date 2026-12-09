import Foundation

/// Fixed formatting of data values, independent of the device locale and region (plan D-18): units are never
/// converted and decimals never change their separator. Interface text is localised separately.
public enum DataFormat {
    /// "4.5" — one decimal.
    public static func one(_ value: Double) -> String { fixed(value, digits: 1) }

    /// Score "86.4" or "86".
    public static func score(_ value: Double) -> String { fixed(value, digits: 1) }

    /// Whole score "86" (web `Math.round`).
    public static func wholeScore(_ value: Double) -> String { JSMath.string(JSMath.round(value)) }

    /// Kilometres like the web: < 10 → one decimal, else whole ("7.4 km", "23 km").
    public static func km(_ value: Double) -> String {
        value < 10 ? "\(fixed(value, digits: 1)) km" : "\(JSMath.string(JSMath.round(value))) km"
    }

    /// Metres "350 m".
    public static func metres(_ value: Int) -> String { "\(value) m" }

    /// Percent "15 %".
    public static func percent(_ value: Int) -> String { "\(value) %" }

    /// Compact counts like the web (`Intl` compact, one decimal): 950, 1.2K, 12K, 1.5M.
    public static func count(_ value: Int) -> String {
        let v = Double(value)
        switch abs(v) {
        case ..<1000: return String(value)
        case ..<1_000_000: return "\(trimmed(JSMath.round(v / 100) / 10))K"
        default: return "\(trimmed(JSMath.round(v / 100_000) / 10))M"
        }
    }

    /// Integer with thousands separators "4,303".
    public static func grouped(_ value: Int) -> String {
        let digits = String(abs(value))
        var out = ""
        for (i, ch) in digits.reversed().enumerated() {
            if i > 0, i % 3 == 0 { out.append(",") }
            out.append(ch)
        }
        return (value < 0 ? "-" : "") + String(out.reversed())
    }

    /// Price pips "€€€".
    public static func price(_ tier: Int) -> String { String(repeating: "€", count: max(0, tier)) }

    static func fixed(_ value: Double, digits: Int) -> String {
        let factor = pow(10.0, Double(digits))
        let rounded = JSMath.round(value * factor) / factor
        let negative = rounded < 0
        let whole = Int(abs(rounded).rounded(.down))
        let fraction = Int((abs(rounded) - Double(whole)) * factor + 0.5)
        var text = String(whole)
        if digits > 0 { text += "." + String(String(fraction).prefix(digits)).leftPadded(to: digits) }
        return negative ? "-" + text : text
    }

    static func trimmed(_ value: Double) -> String { JSMath.string(value) }
}

private extension String {
    func leftPadded(to length: Int) -> String {
        count >= length ? self : String(repeating: "0", count: length - count) + self
    }
}
