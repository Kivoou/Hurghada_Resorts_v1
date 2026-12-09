import Foundation

/// Port of the Fuse.js 7.5 subset the web uses (`FUSE_OPTIONS`: keys with weights, threshold, ignoreLocation;
/// defaults otherwise: location 0, distance 100, case-insensitive, no diacritics folding, field norm on).
/// Operates on UTF-16 code units and 32-bit two's-complement bit arithmetic, exactly like JavaScript.
public struct FuzzyIndex: Sendable {
    /// One hit: resort id, score (0 = perfect, 1 = none) and its position in the collection.
    public struct Hit: Hashable, Sendable {
        public let id: String
        public let score: Double
        public let index: Int
    }

    private struct Field: Sendable {
        let text: [UInt16]
        let raw: String
        let norm: Double
    }

    private struct Record: Sendable {
        let id: String
        let fields: [Field?]  // per key
    }

    private let records: [Record]
    private let weights: [Double]
    private let threshold: Double
    private let ignoreLocation: Bool

    public init(resorts: [Resort], options: Rules.FuseOptions) {
        let total = options.keys.reduce(0.0) { $0 + $1.weight }
        weights = options.keys.map { $0.weight / total }
        threshold = options.threshold
        ignoreLocation = options.ignoreLocation
        records = resorts.map { resort in
            Record(
                id: resort.id,
                fields: options.keys.map { key in
                    let value: String? =
                        switch key.name {
                        case "name": resort.name
                        case "zone": resort.zone.rawValue
                        case "food_concept": resort.foodConcept
                        default: nil
                        }
                    guard let value, !QueryParser.jsTrim(value).isEmpty else { return nil }
                    return Field(text: Array(value.lowercased().utf16), raw: value.lowercased(), norm: Self.norm(value))
                })
        }
    }

    /// Fuse `search(query)`: matching records sorted by score, then collection order.
    public func search(_ query: String) -> [Hit] {
        let pattern = query.lowercased()
        let patternUnits = Array(pattern.utf16)
        guard !QueryParser.jsTrim(query).isEmpty else { return [] }
        let chunks = Self.chunks(patternUnits)
        var hits: [Hit] = []
        for (index, record) in records.enumerated() {
            var total = 1.0
            var matched = false
            for (keyIndex, field) in record.fields.enumerated() {
                guard let field else { continue }
                let result = searchIn(field, pattern: pattern, chunks: chunks)
                guard result.isMatch else { continue }
                matched = true
                let weight = weights[keyIndex]
                let base = result.score == 0 && weight != 0 ? Double.ulpOfOne : result.score
                total *= pow(base, weight * field.norm)
            }
            if matched { hits.append(Hit(id: record.id, score: total, index: index)) }
        }
        return hits.sorted { $0.score == $1.score ? $0.index < $1.index : $0.score < $1.score }
    }

    // MARK: - Bitap

    private struct Chunk: Sendable {
        let pattern: [UInt16]
        let alphabet: [UInt16: Int32]
        let startIndex: Int
    }

    private static func chunks(_ pattern: [UInt16]) -> [Chunk] {
        func make(_ units: ArraySlice<UInt16>, _ start: Int) -> Chunk {
            let p = Array(units)
            var alphabet: [UInt16: Int32] = [:]
            for (i, unit) in p.enumerated() {
                alphabet[unit] = (alphabet[unit] ?? 0) | (Int32(1) &<< Int32(p.count - i - 1))
            }
            return Chunk(pattern: p, alphabet: alphabet, startIndex: start)
        }
        guard !pattern.isEmpty else { return [] }
        let length = pattern.count
        guard length > 32 else { return [make(pattern[...], 0)] }
        var result: [Chunk] = []
        let remainder = length % 32
        let end = length - remainder
        var i = 0
        while i < end {
            result.append(make(pattern[i..<i + 32], i))
            i += 32
        }
        if remainder > 0 { result.append(make(pattern[(length - 32)...], length - 32)) }
        return result
    }

    private func searchIn(_ field: Field, pattern: String, chunks: [Chunk]) -> (isMatch: Bool, score: Double) {
        if pattern == field.raw { return (true, 0) }
        var total = 0.0
        var any = false
        for chunk in chunks {
            let result = bitap(field.text, chunk: chunk)
            if result.isMatch { any = true }
            total += result.score
        }
        return any ? (true, total / Double(chunks.count)) : (false, 1)
    }

    /// Fuse `search()` (bitap) for one chunk, location = startIndex, distance 100.
    private func bitap(_ text: [UInt16], chunk: Chunk) -> (isMatch: Bool, score: Double) {
        let pattern = chunk.pattern
        let patternLen = pattern.count
        let textLen = text.count
        let distance = 100.0
        let expectedLocation = max(0, min(chunk.startIndex, textLen))
        var currentThreshold = threshold
        var bestLocation = expectedLocation

        func calcScore(_ errors: Int, _ location: Int) -> Double {
            let accuracy = Double(errors) / Double(patternLen)
            if ignoreLocation { return accuracy }
            let proximity = Double(abs(expectedLocation - location))
            return accuracy + proximity / distance
        }

        // Exact occurrences tighten the threshold.
        var from = bestLocation
        while let index = Self.indexOf(pattern, in: text, from: from) {
            currentThreshold = min(calcScore(0, index), currentThreshold)
            bestLocation = index + patternLen
            from = bestLocation
        }

        bestLocation = -1
        var lastBits: [Int32] = []
        var finalScore = 1.0
        var binMax = patternLen + textLen
        let mask = Int32(1) &<< Int32(patternLen - 1)

        func at(_ array: [Int32], _ index: Int) -> Int32 { index >= 0 && index < array.count ? array[index] : 0 }

        for i in 0..<patternLen {
            var binMin = 0
            var binMid = binMax
            while binMin < binMid {
                if calcScore(i, expectedLocation + binMid) <= currentThreshold { binMin = binMid } else { binMax = binMid }
                binMid = (binMax - binMin) / 2 + binMin
            }
            binMax = binMid
            var start = max(1, expectedLocation - binMid + 1)
            let finish = min(expectedLocation + binMid, textLen) + patternLen
            var bits = [Int32](repeating: 0, count: finish + 2)
            bits[finish + 1] = (Int32(1) &<< Int32(i)) &- 1
            var j = finish
            while j >= start {
                let location = j - 1
                let charMatch: Int32 = location >= 0 && location < textLen ? (chunk.alphabet[text[location]] ?? 0) : 0
                bits[j] = ((bits[j + 1] &<< 1) | 1) & charMatch
                if i > 0 {
                    bits[j] |= ((at(lastBits, j + 1) | at(lastBits, j)) &<< 1) | 1 | at(lastBits, j + 1)
                }
                if bits[j] & mask != 0 {
                    finalScore = calcScore(i, location)
                    if finalScore <= currentThreshold {
                        currentThreshold = finalScore
                        bestLocation = location
                        if bestLocation <= expectedLocation { break }
                        start = max(1, 2 * expectedLocation - bestLocation)
                    }
                }
                j -= 1
            }
            if calcScore(i + 1, expectedLocation) > currentThreshold { break }
            lastBits = bits
        }
        return (bestLocation >= 0, max(0.001, finalScore))
    }

    /// JS `String.prototype.indexOf` on code units.
    private static func indexOf(_ needle: [UInt16], in haystack: [UInt16], from: Int) -> Int? {
        let n = haystack.count
        let m = needle.count
        guard m > 0 else { return from <= n ? max(0, from) : n }
        var i = max(0, from)
        while i + m <= n {
            if haystack[i] == needle[0], Array(haystack[i..<i + m]) == needle { return i }
            i += 1
        }
        return nil
    }

    /// Fuse field-length norm: round(1000 / √tokens) / 1000, tokens split on ASCII/NBSP whitespace.
    static func norm(_ value: String) -> Double {
        var tokens = 0
        var inWord = false
        for unit in value.utf16 {
            let separator = (unit >= 9 && unit <= 13) || unit == 32 || unit == 160
            if !separator {
                if !inWord {
                    tokens += 1
                    inWord = true
                }
            } else {
                inWord = false
            }
        }
        if tokens == 0 { tokens = 1 }
        return JSMath.round(1000 / pow(Double(tokens), 0.5)) / 1000
    }
}
