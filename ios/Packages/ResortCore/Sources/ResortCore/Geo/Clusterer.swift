import Foundation

/// A map point (resort id + position).
public struct GeoPoint: Hashable, Sendable {
    public let id: String
    public let lat: Double
    public let lng: Double

    public init(id: String, lat: Double, lng: Double) {
        self.id = id
        self.lat = lat
        self.lng = lng
    }
}

/// A cluster of points, or a single point when `members.count == 1`.
public struct GeoCluster: Hashable, Sendable, Identifiable {
    public let id: String
    public let lat: Double
    public let lng: Double
    public let members: [String]
}

/// Deterministic grid clustering for the map (plan WP-2.8): cells of `cellDegrees`; cluster id = sorted member ids,
/// so small camera moves inside a cell keep identities stable. Every point lands in exactly one cluster.
public enum Clusterer {
    public static func cluster(_ points: [GeoPoint], cellDegrees: Double) -> [GeoCluster] {
        guard cellDegrees > 0 else {
            return points.map { GeoCluster(id: $0.id, lat: $0.lat, lng: $0.lng, members: [$0.id]) }
        }
        var cells: [String: [GeoPoint]] = [:]
        var order: [String] = []
        for point in points {
            let key = "\(Int((point.lat / cellDegrees).rounded(.down))):\(Int((point.lng / cellDegrees).rounded(.down)))"
            if cells[key] == nil { order.append(key) }
            cells[key, default: []].append(point)
        }
        return order.compactMap { key in
            guard let members = cells[key], !members.isEmpty else { return nil }
            let ids = members.map(\.id).sorted()
            let lat = members.reduce(0) { $0 + $1.lat } / Double(members.count)
            let lng = members.reduce(0) { $0 + $1.lng } / Double(members.count)
            return GeoCluster(id: ids.joined(separator: "+"), lat: lat, lng: lng, members: ids)
        }
    }

    /// Cell size for a visible latitude span: roughly 9 cells across the screen; 0 (no clustering) when zoomed in.
    public static func cellSize(forLatitudeSpan span: Double) -> Double {
        span < 0.12 ? 0 : span / 9
    }

    /// Bounding box (south-west, north-east) of points padded by a fraction; nil for no points.
    public static func bounds(_ points: [GeoPoint], padding: Double = 0.15)
        -> (minLat: Double, minLng: Double, maxLat: Double, maxLng: Double)?
    {
        guard let first = points.first else { return nil }
        var box = (minLat: first.lat, minLng: first.lng, maxLat: first.lat, maxLng: first.lng)
        for p in points {
            box.minLat = min(box.minLat, p.lat)
            box.maxLat = max(box.maxLat, p.lat)
            box.minLng = min(box.minLng, p.lng)
            box.maxLng = max(box.maxLng, p.lng)
        }
        let dLat = max(0.02, box.maxLat - box.minLat) * padding
        let dLng = max(0.02, box.maxLng - box.minLng) * padding
        return (box.minLat - dLat, box.minLng - dLng, box.maxLat + dLat, box.maxLng + dLng)
    }
}
