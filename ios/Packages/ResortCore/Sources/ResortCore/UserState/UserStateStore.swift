import Foundation

/// Persists `UserState` atomically with a backup, quarantines corrupt files and never overwrites a newer schema.
public actor UserStateStore {
    /// How the state was loaded.
    public enum LoadOutcome: Equatable, Sendable {
        case fresh
        case loaded
        case restoredFromBackup
        case reset
        case readOnlyNewerSchema(Int)
    }

    /// Why a save did not happen.
    public enum SaveError: Error, Equatable, Sendable {
        case readOnly
        case writeFailed(String)
    }

    private let fileURL: URL
    private var backupURL: URL { fileURL.appendingPathExtension("bak") }
    private(set) var readOnly = false

    public init(fileURL: URL) { self.fileURL = fileURL }

    /// Loads the state. Corrupt → quarantine + restore `.bak` (or reset); newer schema → read-only, untouched.
    public func load() -> (UserState, LoadOutcome) {
        let manager = FileManager.default
        guard manager.fileExists(atPath: fileURL.path) else { return (UserState(), .fresh) }
        switch decode(fileURL) {
        case .success(let envelope):
            if envelope.schemaVersion > UserState.currentSchema {
                readOnly = true
                return (envelope.payload, .readOnlyNewerSchema(envelope.schemaVersion))
            }
            return (envelope.payload, .loaded)
        case .newer(let version):
            readOnly = true
            return (UserState(), .readOnlyNewerSchema(version))
        case .failure:
            quarantine()
            if case .success(let backup) = decode(backupURL), backup.schemaVersion <= UserState.currentSchema {
                return (backup.payload, .restoredFromBackup)
            }
            return (UserState(), .reset)
        }
    }

    /// Writes atomically, then refreshes the backup. Throws without touching the file in read-only mode.
    public func save(_ state: UserState, savedAt: String) throws(SaveError) {
        guard !readOnly else { throw .readOnly }
        let envelope = UserStateEnvelope(savedAt: savedAt, payload: state)
        do {
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.sortedKeys]
            let data = try encoder.encode(envelope)
            try FileManager.default.createDirectory(at: fileURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            try data.write(to: fileURL, options: .atomic)
            try data.write(to: backupURL, options: .atomic)
        } catch {
            throw .writeFailed(String(describing: error))
        }
    }

    private enum Decoded {
        case success(UserStateEnvelope)
        case newer(Int)
        case failure
    }

    private struct VersionProbe: Decodable { let schemaVersion: Int }

    private func decode(_ url: URL) -> Decoded {
        guard let data = FileManager.default.contents(atPath: url.path) else { return .failure }
        let decoder = JSONDecoder()
        do {
            return .success(try decoder.decode(UserStateEnvelope.self, from: data))
        } catch {
            if let probe = try? decoder.decode(VersionProbe.self, from: data),  // guard:allow try? version probe
                probe.schemaVersion > UserState.currentSchema
            {
                return .newer(probe.schemaVersion)
            }
            return .failure
        }
    }

    private func quarantine() {
        let target = fileURL.appendingPathExtension("corrupt")
        let manager = FileManager.default
        if manager.fileExists(atPath: target.path) { _ = try? manager.removeItem(at: target) }  // guard:allow try? best effort
        _ = try? manager.moveItem(at: fileURL, to: target)  // guard:allow try? best effort
    }
}

/// Export / import of the user state (Backup & Restore, plan S-07).
public enum Backup {
    public enum ImportError: Error, Equatable, Sendable {
        case malformed
        case unsupportedVersion(Int)
    }

    public static func export(_ state: UserState, savedAt: String) throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys, .prettyPrinted]
        return try encoder.encode(UserStateEnvelope(savedAt: savedAt, payload: state))
    }

    /// Validates and imports a backup; unknown resort ids are dropped.
    public static func `import`(_ data: Data, knownIDs: Set<String>) throws(ImportError) -> UserState {
        let envelope: UserStateEnvelope
        do { envelope = try JSONDecoder().decode(UserStateEnvelope.self, from: data) } catch { throw .malformed }
        guard envelope.schemaVersion <= UserState.currentSchema else { throw .unsupportedVersion(envelope.schemaVersion) }
        var state = envelope.payload
        state.prune(knownIDs: knownIDs)
        return state
    }
}
