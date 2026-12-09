import Foundation

/// Shareable browse state ⇄ URL query string — port of `src/domain/viewState.js` (invariant I3:
/// parse(serialize(s)) == s). Uses WHATWG `URLSearchParams` encoding so iOS links equal web links byte for byte.
public struct ViewState: Hashable, Sendable {
    public var query = ""
    public var filters = Filters()
    public var sort = SortKey.match
    public var viewMode = "rows"
    public var selectedID: String?
    public var onlyShortlist = false

    public init() {}

    public static let viewModes = ["rows", "table"]

    /// Serialises to `?q=…&zones=…` in the web's parameter order (empty state → "").
    public func serialized(groups: [Rules.FilterGroup]) -> String {
        var pairs: [(String, String)] = []
        if !query.isEmpty { pairs.append(("q", query)) }
        for group in groups {
            guard let key = FilterKey(rawValue: group.key) else { continue }
            let values = filters.values(key)
            if !values.isEmpty { pairs.append((group.key, values.joined(separator: ","))) }
        }
        if sort != .match { pairs.append(("sort", sort.rawValue)) }
        if viewMode != "rows" { pairs.append(("view", viewMode)) }
        if onlyShortlist { pairs.append(("saved", "1")) }
        if let selectedID { pairs.append(("id", selectedID)) }
        let body = pairs.map { "\(FormEncoding.encode($0.0))=\(FormEncoding.encode($0.1))" }.joined(separator: "&")
        return body.isEmpty ? "" : "?\(body)"
    }

    /// Parses a query string; unknown keys and invalid values are dropped, never trusted.
    public static func parse(_ search: String, groups: [Rules.FilterGroup], knownIDs: Set<String>?) -> ViewState {
        let params = FormEncoding.parse(search)
        func get(_ name: String) -> String? { params.first { $0.0 == name }?.1 }
        var state = ViewState()
        state.query = get("q") ?? ""
        for group in groups {
            guard let key = FilterKey(rawValue: group.key), let raw = get(group.key), !raw.isEmpty else { continue }
            let valid = Set(group.options.map(\.value))
            var values: [String] = []
            for value in raw.split(separator: ",", omittingEmptySubsequences: false).map(String.init)
            where valid.contains(value) && !values.contains(value) { values.append(value) }
            state.filters.set(key, values)
        }
        if let sort = get("sort"), let key = SortKey(rawValue: sort) { state.sort = key }
        if let view = get("view"), viewModes.contains(view) { state.viewMode = view }
        state.onlyShortlist = get("saved") == "1"
        if let id = get("id"), !id.isEmpty, knownIDs?.contains(id) ?? true { state.selectedID = id }
        return state
    }
}

/// `application/x-www-form-urlencoded` exactly as WHATWG `URLSearchParams` does it.
public enum FormEncoding {
    /// Serialise: ASCII alphanumerics and `*-._` stay, space → `+`, everything else `%XX` (UTF-8, upper case).
    public static func encode(_ string: String) -> String {
        var out = ""
        for byte in string.utf8 {
            switch byte {
            case 0x30...0x39, 0x41...0x5A, 0x61...0x7A, 0x2A, 0x2D, 0x2E, 0x5F: out.append(Character(Unicode.Scalar(byte)))
            case 0x20: out.append("+")
            default: out.append(String(format: "%%%02X", byte))
            }
        }
        return out
    }

    /// Parse: strip a leading `?`, split on `&`, first `=` separates name and value, `+` → space, percent-decode
    /// (invalid UTF-8 becomes U+FFFD, malformed escapes stay literal).
    public static func parse(_ search: String) -> [(String, String)] {
        var input = Substring(search)
        if input.hasPrefix("?") { input = input.dropFirst() }
        var result: [(String, String)] = []
        for part in input.split(separator: "&", omittingEmptySubsequences: true) {
            let name: Substring
            let value: Substring
            if let eq = part.firstIndex(of: "=") {
                name = part[..<eq]
                value = part[part.index(after: eq)...]
            } else {
                name = part
                value = ""
            }
            result.append((decode(name), decode(value)))
        }
        return result
    }

    static func decode(_ text: Substring) -> String {
        var bytes: [UInt8] = []
        let utf8 = Array(text.utf8)
        var i = 0
        func hex(_ byte: UInt8) -> UInt8? {
            switch byte {
            case 0x30...0x39: byte - 0x30
            case 0x41...0x46: byte - 0x41 + 10
            case 0x61...0x66: byte - 0x61 + 10
            default: nil
            }
        }
        while i < utf8.count {
            let byte = utf8[i]
            if byte == 0x2B {
                bytes.append(0x20)
            } else if byte == 0x25, i + 2 < utf8.count, let high = hex(utf8[i + 1]), let low = hex(utf8[i + 2]) {
                bytes.append(high << 4 | low)
                i += 2
            } else {
                bytes.append(byte)
            }
            i += 1
        }
        return String(decoding: bytes, as: UTF8.self)
    }
}
