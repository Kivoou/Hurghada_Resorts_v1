import Foundation

/// Decodes and validates the data bundle (Q-D4). Errors carry a user message and a diagnostic detail.
public enum BundleLoader {
    /// Why the bundle could not be used.
    public enum LoadError: Error, Sendable, Equatable {
        case missing
        case unsupportedFormat(Int)
        case invalid(String)
        case countMismatch(expected: Int, actual: Int)
    }

    /// Decodes bundle data and checks format and record count.
    public static func load(_ data: Data) throws(LoadError) -> ResortBundle {
        let bundle: ResortBundle
        do {
            bundle = try JSONDecoder().decode(ResortBundle.self, from: data)
        } catch let error as DecodingError {
            throw .invalid(describe(error))
        } catch {
            throw .invalid(String(describing: error))
        }
        guard bundle.format == ResortBundle.supportedFormat else { throw .unsupportedFormat(bundle.format) }
        guard bundle.resorts.count == bundle.counts.resorts else {
            throw .countMismatch(expected: bundle.counts.resorts, actual: bundle.resorts.count)
        }
        return bundle
    }

    /// Reads and loads the bundle at a URL.
    public static func load(contentsOf url: URL?) throws(LoadError) -> ResortBundle {
        guard let url else { throw .missing }
        let data: Data
        do { data = try Data(contentsOf: url) } catch { throw .missing }
        return try load(data)
    }

    /// A readable path + reason for a decoding failure ("resorts[3].raw.zone: …").
    static func describe(_ error: DecodingError) -> String {
        func path(_ codingPath: [any CodingKey]) -> String {
            codingPath.map { $0.intValue.map { "[\($0)]" } ?? ".\($0.stringValue)" }.joined()
        }
        switch error {
        case .typeMismatch(_, let context), .valueNotFound(_, let context), .dataCorrupted(let context):
            return "\(path(context.codingPath)): \(context.debugDescription)"
        case .keyNotFound(let key, let context):
            return "\(path(context.codingPath)).\(key.stringValue): missing"
        @unknown default:
            return String(describing: error)
        }
    }
}
