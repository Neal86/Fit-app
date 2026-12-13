import Foundation
import Capacitor
import WatchConnectivity
@objc(StudioAppleActions)
public class StudioAppleActions: CAPPlugin, CAPBridgedPlugin, WCSessionDelegate {
    public let identifier = "StudioAppleActions"
    public let jsName = "StudioAppleActions"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "publishWorkout", returnType: CAPPluginReturnPromise)]
    private var session: WCSession?
    public override func load() {
        guard WCSession.isSupported() else { return }
        let current = WCSession.default
        session = current
        current.delegate = self
        current.activate()
    }
    @objc func publishWorkout(_ call: CAPPluginCall) {
        guard let session = session, session.activationState == .activated else { call.reject("Watch session unavailable"); return }
        let active = call.getBool("active") ?? false
        var context: [String: Any] = ["active": active]
        if active {
            guard let sessionKey = call.getString("sessionKey"), let exercise = call.getString("exercise"), let exerciseId = call.getString("exerciseId"), let setIndex = call.getInt("setIndex") else { call.reject("Invalid snapshot"); return }
            context["sessionKey"] = sessionKey
            context["exercise"] = String(exercise.prefix(100))
            context["exerciseId"] = exerciseId
            context["setIndex"] = setIndex
            context["done"] = call.getInt("done") ?? 0
            context["total"] = call.getInt("total") ?? 0
            context["restEndsAt"] = call.getDouble("restEndsAt") ?? 0
        }
        do { try session.updateApplicationContext(context); call.resolve() }
        catch { call.reject("Watch update unavailable") }
    }
    public func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        if activationState == .activated { notifyListeners("watchReady", data: [:], retainUntilConsumed: true) }
    }
    public func sessionDidBecomeInactive(_ session: WCSession) {}
    public func sessionDidDeactivate(_ session: WCSession) { session.activate() }
    public func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        guard message["command"] as? String == "completeSet", let sessionKey = message["sessionKey"] as? String, let exerciseId = message["exerciseId"] as? String, let setIndex = message["setIndex"] as? Int else {
            replyHandler(["queued": false]); return
        }
        DispatchQueue.main.async {
            self.notifyListeners("completeSet", data: ["sessionKey": sessionKey, "exerciseId": exerciseId, "setIndex": setIndex])
            replyHandler(["queued": true])
        }
    }
}
final class OkiFitBridgeController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(StudioAppleActions()) }
}
