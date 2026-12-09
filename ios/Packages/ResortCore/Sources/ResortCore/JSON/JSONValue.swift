import Foundation

/// A lossless JSON value for open-ended parts of the dataset (research fact values, rule values).
public enum JSONValue: Codable, Hashable, Sendable {
    case null
    case bool(Bool)
    case number(Double)
    case string(String)
    case array([JSONValue])
    case object([String: JSONValue])

    public init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()
        if container.decodeNil() {
            self = .null
        } else if let value = try? container.decode(Bool.self) {  // guard:allow try? type probing
            self = .bool(value)
        } else if let value = try? container.decode(Double.self) {  // guard:allow try? type probing
            self = .number(value)
        } else if let value = try? container.decode(String.self) {  // guard:allow try? type probing
            self = .string(value)
        } else if let value = try? container.decode([JSONValue].self) {  // guard:allow try? type probing
            self = .array(value)
        } else {
            self = .object(try container.decode([String: JSONValue].self))
        }
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .null: try container.encodeNil()
        case .bool(let value): try container.encode(value)
        case .number(let value): try container.encode(value)
        case .string(let value): try container.encode(value)
        case .array(let value): try container.encode(value)
        case .object(let value): try container.encode(value)
        }
    }

    /// The value as a number, if it is one.
    public var number: Double? { if case .number(let value) = self { value } else { nil } }
    /// The value as a string, if it is one.
    public var string: String? { if case .string(let value) = self { value } else { nil } }
    /// The value as a boolean, if it is one.
    public var bool: Bool? { if case .bool(let value) = self { value } else { nil } }
    /// The value as an object, if it is one.
    public var object: [String: JSONValue]? { if case .object(let value) = self { value } else { nil } }
    /// The value as an array, if it is one.
    public var array: [JSONValue]? { if case .array(let value) = self { value } else { nil } }
    /// True for JSON null.
    public var isNull: Bool { self == .null }

    /// JS `String(value)` for the scalar cases used as filter values ("1", "20", "house_reef").
    public var jsString: String {
        switch self {
        case .null: "null"
        case .bool(let value): value ? "true" : "false"
        case .number(let value): JSMath.string(value)
        case .string(let value): value
        case .array, .object: ""
        }
    }
}
