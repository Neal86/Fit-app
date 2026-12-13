import SwiftUI
import WidgetKit
struct QuickEntry: TimelineEntry { let date: Date }
struct QuickProvider: TimelineProvider {
    func placeholder(in context: Context) -> QuickEntry { QuickEntry(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (QuickEntry) -> Void) { completion(QuickEntry(date: .now)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<QuickEntry>) -> Void) { completion(Timeline(entries: [QuickEntry(date: .now)], policy: .never)) }
}
struct QuickWidgetView: View {
    @Environment(\.widgetFamily) private var family
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("OkiFit").font(.headline)
            if family == .systemMedium {
                HStack {
                    shortcut("Today", "sun.max", "today")
                    shortcut("Train", "dumbbell", "train")
                    shortcut("Food", "fork.knife", "food")
                }
            } else { Label("Open OkiFit", systemImage: "figure.strengthtraining.traditional").font(.subheadline) }
        }.padding(12).widgetURL(URL(string: "okifit://today"))
    }
    private func shortcut(_ title: LocalizedStringKey, _ icon: String, _ host: String) -> some View {
        Link(destination: URL(string: "okifit://" + host)!) {
            VStack(spacing: 6) { Image(systemName: icon); Text(title).font(.caption2) }.frame(maxWidth: .infinity)
        }
    }
}
@main struct OkiFitQuickWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "OkiFitQuickWidget", provider: QuickProvider()) { _ in
            if #available(iOSApplicationExtension 17.0, *) {
                QuickWidgetView().containerBackground(Color.green.opacity(0.14), for: .widget)
            } else { QuickWidgetView() }
        }.configurationDisplayName("OkiFit Quick Actions").description("Open your daily dashboard, workout plan or food log.").supportedFamilies([.systemSmall, .systemMedium])
    }
}
