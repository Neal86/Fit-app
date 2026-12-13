import SwiftUI
import WatchConnectivity
final class WorkoutCompanion: NSObject, ObservableObject, WCSessionDelegate {
    @Published var active = false
    @Published var exercise = ""
    @Published var done = 0
    @Published var total = 0
    @Published var restEndsAt = Date.distantPast
    @Published var reachable = false
    @Published var pending = false
    @Published var message = ""
    private var sessionKey = ""
    private var exerciseId = ""
    private var setIndex = 0
    override init() {
        super.init()
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        receive(session.receivedApplicationContext)
        DispatchQueue.main.async { self.reachable = session.isReachable }
    }
    func sessionReachabilityDidChange(_ session: WCSession) { DispatchQueue.main.async { self.reachable = session.isReachable } }
    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) { receive(applicationContext) }
    private func receive(_ payload: [String: Any]) {
        DispatchQueue.main.async {
            self.active = payload["active"] as? Bool ?? false
            self.exercise = payload["exercise"] as? String ?? ""
            self.sessionKey = payload["sessionKey"] as? String ?? ""
            self.exerciseId = payload["exerciseId"] as? String ?? ""
            self.setIndex = payload["setIndex"] as? Int ?? 0
            self.done = payload["done"] as? Int ?? 0
            self.total = payload["total"] as? Int ?? 0
            self.restEndsAt = Date(timeIntervalSince1970: (payload["restEndsAt"] as? Double ?? 0)/1000)
            self.pending = false; self.message = ""
        }
    }
    func complete() {
        guard active, reachable, !pending, done < total else { return }
        pending = true; message = "Waiting for iPhone confirmation"
        WCSession.default.sendMessage(["command": "completeSet", "sessionKey": sessionKey, "exerciseId": exerciseId, "setIndex": setIndex], replyHandler: { response in
            DispatchQueue.main.async { if response["queued"] as? Bool != true { self.pending = false; self.message = "Not accepted" } }
        }, errorHandler: { _ in DispatchQueue.main.async { self.pending = false; self.message = "Open OkiFit on iPhone and try again" } })
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { if self.pending { self.pending = false; self.message = "Check your iPhone" } }
    }
}
@main struct OkiFitWatch: App {
    @StateObject private var model = WorkoutCompanion()
    var body: some Scene {
        WindowGroup {
            ScrollView {
                VStack(spacing: 10) {
                    Text("OkiFit").font(.headline)
                    if model.active {
                        Text(model.exercise).font(.title3).multilineTextAlignment(.center)
                        Text("\(model.done)/\(model.total) sets").font(.caption)
                        TimelineView(.periodic(from: .now, by: 1)) { tick in
                            Text("\(max(0, Int(model.restEndsAt.timeIntervalSince(tick.date)))) s").monospacedDigit()
                        }
                        Button("Complete set") { model.complete() }.buttonStyle(.borderedProminent).disabled(!model.reachable || model.pending || model.done >= model.total)
                        if !model.reachable { Text("Open OkiFit on iPhone").font(.caption2) }
                        if !model.message.isEmpty { Text(model.message).font(.caption2) }
                    } else { Text("Start a workout on iPhone and enable the Watch companion.").font(.caption).multilineTextAlignment(.center) }
                }
            }
        }
    }
}
