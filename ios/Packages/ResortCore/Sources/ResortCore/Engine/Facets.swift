import Foundation

/// A "remove this to see more" suggestion for a small or empty result list.
public struct Relaxer: Hashable, Sendable {
    /// What to remove: a filter value, the search text, or the shortlist restriction.
    public enum Target: Hashable, Sendable {
        case filter(FilterKey, String)
        case query
        case shortlist
    }

    public let target: Target
    public let label: String
    public let count: Int
}

/// Facet counts and relaxers (port of `src/domain/facets.js`): every count comes from the same engine as the list.
public struct Facets: Sendable {
    public let engine: Engine
    public let groups: [Rules.FilterGroup]

    public init(engine: Engine, rules: Rules) {
        self.engine = engine
        groups = rules.filterGroups
    }

    /// `[groupKey: [optionValue: count]]` — results if this option is (or stays) on.
    public func counts(_ inputs: BrowseInputs) -> [String: [String: Int]] {
        let stage = engine.textStage(inputs.query)
        var result: [String: [String: Int]] = [:]
        for group in groups {
            guard let key = FilterKey(rawValue: group.key) else { continue }
            var counts: [String: Int] = [:]
            for option in group.options {
                var trial = inputs
                trial.filters = inputs.filters.adding(key, option.value)
                counts[option.value] = engine.count(trial, stage: stage)
            }
            result[group.key] = counts
        }
        return result
    }

    /// Up to `limit` single removals that bring back results, most first (stable).
    public func relaxers(_ inputs: BrowseInputs, current: Int, limit: Int = 3) -> [Relaxer] {
        var out: [Relaxer] = []
        let stage = engine.textStage(inputs.query)
        for group in groups {
            guard let key = FilterKey(rawValue: group.key) else { continue }
            for value in inputs.filters.values(key) {
                var trial = inputs
                trial.filters = inputs.filters.removing(key, value)
                let n = engine.count(trial, stage: stage)
                let label = group.options.first { $0.value == value }?.label ?? value
                if n > current { out.append(Relaxer(target: .filter(key, value), label: label, count: n)) }
            }
        }
        let trimmed = QueryParser.jsTrim(inputs.query)
        if !trimmed.isEmpty {
            var trial = inputs
            trial.query = ""
            let n = engine.count(trial)
            if n > current { out.append(Relaxer(target: .query, label: "\u{201C}\(trimmed)\u{201D}", count: n)) }
        }
        if inputs.onlyIDs != nil {
            var trial = inputs
            trial.onlyIDs = nil
            let n = engine.count(trial, stage: stage)
            if n > current { out.append(Relaxer(target: .shortlist, label: "Shortlist only", count: n)) }
        }
        return out.enumerated()
            .sorted { $0.element.count != $1.element.count ? $0.element.count > $1.element.count : $0.offset < $1.offset }
            .prefix(limit)
            .map(\.element)
    }
}
