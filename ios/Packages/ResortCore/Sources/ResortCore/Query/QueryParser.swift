import Foundation

/// Result of parsing a natural-language query: understood intents and left-over free text.
public struct ParsedQuery: Hashable, Sendable {
    public var intents: Filters
    public var freeText: String
    public var matchedPhrases: [String]
}

/// Port of `src/domain/queryParser.js`. Works on UTF-16 code units with the web's ASCII word rules:
/// a phrase matches when it is preceded by start/non-`[a-z0-9&]` and followed by end/non-`[a-z0-9&]`.
public struct QueryParser: Sendable {
    private struct Entry: Sendable {
        let phrase: String
        let units: [UInt16]
        let key: FilterKey?
        let values: [String]
    }

    private let entries: [Entry]
    private let stopwords: Set<String>

    public init(rules: Rules) {
        entries = rules.lexicon.map { entry in
            Entry(
                phrase: entry.phrase, units: Array(entry.phrase.utf16), key: FilterKey(rawValue: entry.key),
                values: entry.values.map(\.jsString))
        }
        stopwords = Set(rules.stopwords)
    }

    public func parse(_ query: String) -> ParsedQuery {
        var intents = Filters()
        var matched: [String] = []
        var text: [UInt16] = Array(" \(Self.jsTrim(query.lowercased())) ".utf16)
        for entry in entries {
            guard let replaced = Self.replaceAll(entry.units, in: text) else { continue }
            text = replaced
            matched.append(entry.phrase)
            guard let key = entry.key else { continue }
            for value in entry.values where !intents.contains(key, value) {
                intents.set(key, intents.values(key) + [value])
            }
        }
        return ParsedQuery(intents: intents, freeText: Self.freeText(text, stopwords: stopwords), matchedPhrases: matched)
    }

    // MARK: - Scanner

    private static func isWordUnit(_ unit: UInt16) -> Bool {
        (unit >= 97 && unit <= 122) || (unit >= 48 && unit <= 57) || unit == 38  // a-z 0-9 &
    }

    /// JS `text.replace(/(^|[^a-z0-9&])PHRASE(?=$|[^a-z0-9&])/g, '$1 ')`; nil when nothing matches.
    static func replaceAll(_ phrase: [UInt16], in text: [UInt16]) -> [UInt16]? {
        let n = text.count
        let m = phrase.count
        var output: [UInt16] = []
        var cursor = 0
        var position = 0
        var found = false
        func phraseAt(_ index: Int) -> Bool {
            guard index >= 0, index + m <= n else { return false }
            guard Array(text[index..<index + m]) == phrase else { return false }
            return index + m == n || !isWordUnit(text[index + m])
        }
        while position <= n {
            if position == 0, phraseAt(0) {  // alternative ^
                found = true
                output.append(32)
                position = m
                cursor = m
                continue
            }
            if position < n, !isWordUnit(text[position]), phraseAt(position + 1) {
                found = true
                output.append(contentsOf: text[cursor..<position])
                output.append(text[position])
                output.append(32)
                position += 1 + m
                cursor = position
                continue
            }
            position += 1
        }
        guard found else { return nil }
        if cursor < n { output.append(contentsOf: text[cursor..<n]) }
        return output
    }

    /// Tokens of `[a-z0-9&'-]` minus stopwords, joined by single spaces.
    static func freeText(_ text: [UInt16], stopwords: Set<String>) -> String {
        var tokens: [String] = []
        var current: [UInt16] = []
        func flush() {
            if !current.isEmpty {
                let token = String(decoding: current, as: UTF16.self)
                if !stopwords.contains(token) { tokens.append(token) }
                current.removeAll()
            }
        }
        for unit in text {
            if isWordUnit(unit) || unit == 39 || unit == 45 { current.append(unit) } else { flush() }  // ' -
        }
        flush()
        return tokens.joined(separator: " ")
    }

    /// JS `String.prototype.trim` (whitespace and line terminators, incl. Unicode spaces).
    static func jsTrim(_ string: String) -> String {
        let jsSpace: Set<UInt32> = [9, 10, 11, 12, 13, 32, 160, 0x1680, 0x2028, 0x2029, 0x202F, 0x205F, 0x3000, 0xFEFF]
        func isSpace(_ scalar: Unicode.Scalar) -> Bool {
            jsSpace.contains(scalar.value) || (0x2000...0x200A).contains(scalar.value)
        }
        let scalars = Array(string.unicodeScalars)
        guard let first = scalars.firstIndex(where: { !isSpace($0) }),
            let last = scalars.lastIndex(where: { !isSpace($0) })
        else { return "" }
        var view = String.UnicodeScalarView()
        view.append(contentsOf: scalars[first...last])
        return String(view)
    }
}
