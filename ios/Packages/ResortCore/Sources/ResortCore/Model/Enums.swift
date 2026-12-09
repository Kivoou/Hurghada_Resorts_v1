import Foundation

/// Review platforms in the dataset.
public enum Platform: String, Codable, CaseIterable, Hashable, Sendable {
    case google, hc, ta
}

/// Evidence levels (docs/data/RUBRICS.md): A verified · B sourced · C single source · E estimate · X conflict.
public enum Evidence: String, Codable, CaseIterable, Hashable, Sendable {
    case a = "A", b = "B", c = "C", e = "E", x = "X"
}

/// The six list orders of the web app (`SORT_OPTIONS`).
public enum SortKey: String, Codable, CaseIterable, Hashable, Sendable {
    case match, score, price, popular, airport, renovated
}

/// Coastal zones, north → south (closed set in the schema).
public enum Zone: String, Codable, CaseIterable, Hashable, Sendable {
    case elGouna = "El Gouna"
    case hurghadaNorth = "Hurghada North"
    case hurghadaDowntown = "Hurghada Downtown"
    case hurghadaSouth = "Hurghada South"
    case sahlHasheesh = "Sahl Hasheesh"
    case makadiBay = "Makadi Bay"
    case somaBay = "Soma Bay"
    case safaga = "Safaga"
}
