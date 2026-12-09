import Charts
import ResortCore
import ResortDesign
import SwiftUI

/// Charts over the full dataset, computed by the generator (plan S-09). Tapping filters the Resorts tab.
struct InsightsTab: View {
    let catalog: ResortCatalog
    @Environment(BrowseModel.self) private var browse
    @Environment(Router.self) private var router

    var body: some View {
        @Bindable var router = router
        let stats = catalog.bundle.stats
        NavigationStack(path: $router.insightsPath) {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.l) {
                    overview(stats.summary)
                    bands(stats.bands)
                    zones(stats.zones)
                    agreement(stats.agreement)
                    price(stats.priceVsScore)
                    coverage(stats.factCoverage, total: stats.summary.total)
                }
                .padding(Space.l)
            }
            .background(Palette.bg0)
            .navigationTitle("Insights")
            .navigationDestination(for: Route.self) { RouteDestination(route: $0, catalog: catalog) }
        }
    }

    private func overview(_ s: InsightStats.Summary) -> some View {
        Grid(horizontalSpacing: Space.s, verticalSpacing: Space.s) {
            GridRow {
                StatTile(title: "Resorts", value: String(s.total))
                StatTile(title: "Rated", value: String(s.rated))
            }
            GridRow {
                StatTile(title: "Researched", value: String(s.researched))
                StatTile(title: "Data", value: String(catalog.bundle.dataVersion.prefix(10)), caption: "version")
            }
        }
    }

    private func bands(_ bands: [InsightStats.BandCount]) -> some View {
        SectionCard("Score bands") {
            Text("Most resorts rate Exceptional or Excellent; tap a band to list its resorts.").font(.caption).foregroundStyle(Palette.fg3)
            Chart(bands, id: \.label) { band in
                BarMark(x: .value("Resorts", band.count), y: .value("Band", band.label))
                    .foregroundStyle(Palette.fill(tone(forBand: band.label)))
                    .annotation(position: .trailing) { Text("\(band.count)").font(.caption2) }
            }
            .chartXAxis(.hidden)
            .chartYAxis { AxisMarks(position: .leading) { _ in AxisValueLabel() } }
            .frame(height: 230)
            .accessibilityChartDescriptor(BarDescriptor(title: "Resorts per score band", items: bands.map { ($0.label, Double($0.count)) }))
            HStack {
                ForEach([90, 80, 70], id: \.self) { minimum in
                    Button("\(minimum)+") { show { $0.filters = Filters().adding(.minRating, String(minimum)) } }
                        .buttonStyle(.bordered)
                }
            }
        }
    }

    private func zones(_ zones: [InsightStats.ZoneStat]) -> some View {
        SectionCard("By area (north → south)") {
            Chart(zones, id: \.zone) { zone in
                BarMark(x: .value("Resorts", zone.count), y: .value("Area", zone.zone))
                    .foregroundStyle(Palette.fill(Tone.zone(Zone(rawValue: zone.zone) ?? .elGouna)))
                    .annotation(position: .trailing) { Text("\(zone.count)").font(.caption2) }
            }
            .chartXAxis(.hidden)
            .chartYAxis { AxisMarks(position: .leading) { _ in AxisValueLabel() } }
            .frame(height: 280)
            .accessibilityChartDescriptor(BarDescriptor(title: "Resorts per area", items: zones.map { ($0.zone, Double($0.count)) }))
            ForEach(zones, id: \.zone) { zone in
                Button {
                    show { $0.filters = Filters().adding(.zones, zone.zone) }
                } label: {
                    HStack {
                        Text(zone.zone)
                        Spacer()
                        Text("\(zone.count) · median \(zone.median.map(DataFormat.score) ?? "—")").foregroundStyle(Palette.fg2).monospacedDigit()
                    }
                    .font(.subheadline)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func agreement(_ pairs: [InsightStats.Agreement]) -> some View {
        SectionCard("Do the platforms agree?") {
            Text("Pearson r between platforms (verified matches only; 1 = perfect agreement).").font(.caption).foregroundStyle(Palette.fg3)
            ForEach(pairs, id: \.x) { pair in
                HStack {
                    Text("\(name(pair.x)) – \(name(pair.y))").font(.subheadline)
                    Spacer()
                    Text(pair.r.map { String(format: "r = %.2f", $0) } ?? "—").font(.subheadline.weight(.semibold)).monospacedDigit()
                    Text("n \(pair.n)").font(.caption).foregroundStyle(Palette.fg3)
                }
            }
            if let first = pairs.first {
                Chart(first.points, id: \.id) { point in
                    PointMark(x: .value(name(first.x), point.x), y: .value(name(first.y), point.y))
                        .foregroundStyle(Palette.accent)
                        .symbolSize(24)
                }
                .chartXAxisLabel(name(first.x))
                .chartYAxisLabel(name(first.y))
                .frame(height: 220)
                .accessibilityLabel("Scatter of \(name(first.x)) against \(name(first.y)) ratings")
            }
        }
    }

    private func price(_ tiers: [InsightStats.PriceStat]) -> some View {
        SectionCard("Price vs score") {
            Chart(tiers, id: \.tier) { tier in
                if let low = tier.min, let high = tier.max {
                    BarMark(x: .value("Price", DataFormat.price(tier.tier)), yStart: .value("Min", low), yEnd: .value("Max", high), width: .fixed(18))
                        .foregroundStyle(Palette.lavender.opacity(0.5))
                }
                if let median = tier.median {
                    PointMark(x: .value("Price", DataFormat.price(tier.tier)), y: .value("Median", median)).foregroundStyle(Palette.lavenderInk)
                }
            }
            .chartYScale(domain: 40...100)
            .frame(height: 200)
            .accessibilityChartDescriptor(
                BarDescriptor(
                    title: "Median score per price tier",
                    items: tiers.map { (DataFormat.price($0.tier), $0.median ?? 0) }))
        }
    }

    private func coverage(_ facts: [InsightStats.FactCoverage], total: Int) -> some View {
        SectionCard("Data health") {
            Text("How many resorts have a researched value. Unknown is shown as unknown, never guessed.").font(.caption).foregroundStyle(Palette.fg3)
            ForEach(facts, id: \.key) { fact in
                HStack {
                    Text(fact.key.replacingOccurrences(of: "_", with: " ").capitalized).font(.subheadline)
                    Spacer()
                    Gauge(value: Double(fact.known), in: 0...Double(max(total, 1))) { EmptyView() }
                        .gaugeStyle(.accessoryLinearCapacity)
                        .tint(Palette.accent)
                        .frame(width: 120)
                    Text("\(fact.known)/\(total)").font(.caption).monospacedDigit().frame(width: 60, alignment: .trailing)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func show(_ change: (BrowseModel) -> Void) {
        browse.reset()
        change(browse)
        router.tab = .resorts
    }

    private func name(_ key: String) -> String { Platform(rawValue: key)?.label ?? key }

    private func tone(forBand label: String) -> Tone {
        catalog.rules.scoreBands.first { $0.label == label }.map { Tone.band($0.tone) } ?? .neutral
    }
}

/// Audio Graph description for a simple category chart.
nonisolated struct BarDescriptor: AXChartDescriptorRepresentable {
    let title: String
    let items: [(String, Double)]

    func makeChartDescriptor() -> AXChartDescriptor {
        let x = AXCategoricalDataAxisDescriptor(title: "Category", categoryOrder: items.map(\.0))
        let maximum = items.map(\.1).max() ?? 1
        let y = AXNumericDataAxisDescriptor(title: "Value", range: 0...max(maximum, 1), gridlinePositions: []) { "\($0)" }
        let series = AXDataSeriesDescriptor(
            name: title, isContinuous: false,
            dataPoints: items.map { AXDataPoint(x: $0.0, y: $0.1) })
        return AXChartDescriptor(title: title, summary: nil, xAxis: x, yAxis: y, additionalAxes: [], series: [series])
    }
}
